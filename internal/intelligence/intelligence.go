package intelligence

import (
	"context"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"io"
	"log"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/PuerkitoBio/goquery"
)

const (
	scratchAPI   = "https://api.scratch.mit.edu"
	scratchForum = "https://scratch.mit.edu/discuss"
)

var (
	httpClient  = &http.Client{Timeout: 18 * time.Second}
	topicIDRE   = regexp.MustCompile("/discuss/topic/([0-9]+)(?:/|$|[?#])")
	postIDRE    = regexp.MustCompile("^p?([0-9]+)$")
	usernameRE  = regexp.MustCompile("/users/([^/?#]+)")
)

type Snapshot struct {
	Type      string           `json:"type"`
	ID        string           `json:"id"`
	Name      string           `json:"name"`
	CapturedAt time.Time       `json:"captured_at"`
	Metrics   map[string]int64 `json:"metrics"`
}

type ForumDocument struct {
	TopicID   string    `json:"topic_id"`
	PostID    string    `json:"post_id"`
	Title     string    `json:"title"`
	Category  string    `json:"category"`
	Author    string    `json:"author"`
	Content   string    `json:"content"`
	CreatedAt string    `json:"created_at"`
	IndexedAt time.Time `json:"indexed_at"`
	URL       string    `json:"url"`
}

type diskStore struct {
	mu        sync.RWMutex
	dir       string
	snapshots []Snapshot
	forumDocs []ForumDocument
}

var store = &diskStore{}

type projectAuthor struct {
	ID       int64  `json:"id"`
	Username string `json:"username"`
}

func (a *projectAuthor) UnmarshalJSON(data []byte) error {
	var username string
	if err := json.Unmarshal(data, &username); err == nil {
		a.Username = username
		return nil
	}
	type plain projectAuthor
	var decoded plain
	if err := json.Unmarshal(data, &decoded); err != nil { return err }
	*a = projectAuthor(decoded)
	return nil
}

type projectPayload struct {
	ID     int64         `json:"id"`
	Title  string        `json:"title"`
	Author projectAuthor `json:"author"`
	Stats  struct {
		Views     int64 `json:"views"`
		Loves     int64 `json:"loves"`
		Favorites int64 `json:"favorites"`
		Remixes   int64 `json:"remixes"`
	} `json:"stats"`
	History struct {
		Shared string `json:"shared"`
	} `json:"history"`
}

type ProjectInsight struct {
	ProjectPayload projectPayload `json:"project"`
	DeltaViews     int64           `json:"delta_views"`
	DeltaLoves     int64           `json:"delta_loves"`
	DeltaFavorites int64           `json:"delta_favorites"`
	TrendScore     float64         `json:"trend_score"`
	HasBaseline    bool            `json:"has_baseline"`
}

type ActivityItem struct {
	Type      string    `json:"type"`
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Author    string    `json:"author"`
	CreatedAt string    `json:"created_at"`
	URL       string    `json:"url"`
	Summary   string    `json:"summary,omitempty"`
}

func Init() {
	dir := strings.TrimSpace(os.Getenv("SCRATCHYFETCH_DATA_DIR"))
	if dir == "" {
		dir = "./data"
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		log.Printf("intelligence data directory unavailable (%s): %v", dir, err)
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	store.dir = dir
	store.snapshots = loadJSON[[]Snapshot](filepath.Join(dir, "snapshots.json"))
	store.forumDocs = loadJSON[[]ForumDocument](filepath.Join(dir, "forum-index.json"))
	if store.snapshots == nil {
		store.snapshots = []Snapshot{}
	}
	if store.forumDocs == nil {
		store.forumDocs = []ForumDocument{}
	}
	log.Printf("ScratchyFetch intelligence store loaded: %d snapshots, %d forum posts (%s)", len(store.snapshots), len(store.forumDocs), dir)
	go func() {
		collectPopularSnapshots()
		ticker := time.NewTicker(6 * time.Hour)
		defer ticker.Stop()
		for range ticker.C { collectPopularSnapshots() }
	}()
}

func collectPopularSnapshots() {
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	projects, err := fetchProjects(ctx, "popular", 30)
	if err != nil {
		log.Printf("background trending snapshot failed: %v", err)
		return
	}
	for _, project := range projects {
		store.recordSnapshot(Snapshot{
			Type:"project", ID:strconv.FormatInt(project.ID, 10), Name:project.Title,
			CapturedAt:time.Now().UTC(), Metrics:projectMetrics(project),
		})
	}
	log.Printf("background trending snapshot captured %d projects", len(projects))
}

func loadJSON[T any](path string) T {
	var value T
	data, err := os.ReadFile(path)
	if err != nil {
		return value
	}
	if err := json.Unmarshal(data, &value); err != nil {
		log.Printf("could not read intelligence store %s: %v", path, err)
	}
	return value
}

func persistJSON(path string, value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

func (s *diskStore) saveSnapshotsLocked() error {
	if s.dir == "" {
		return fmt.Errorf("data directory has not been initialised")
	}
	return persistJSON(filepath.Join(s.dir, "snapshots.json"), s.snapshots)
}

func (s *diskStore) saveForumLocked() error {
	if s.dir == "" {
		return fmt.Errorf("data directory has not been initialised")
	}
	return persistJSON(filepath.Join(s.dir, "forum-index.json"), s.forumDocs)
}

func (s *diskStore) latestSnapshot(kind, id string) (Snapshot, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for i := len(s.snapshots) - 1; i >= 0; i-- {
		item := s.snapshots[i]
		if item.Type == kind && item.ID == id {
			return item, true
		}
	}
	return Snapshot{}, false
}

func (s *diskStore) recordSnapshot(item Snapshot) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.snapshots) > 0 {
		last := -1
		for i := len(s.snapshots) - 1; i >= 0; i-- {
			if s.snapshots[i].Type == item.Type && s.snapshots[i].ID == item.ID {
				last = i
				break
			}
		}
		if last >= 0 {
			old := s.snapshots[last]
			if equalMetrics(old.Metrics, item.Metrics) && time.Since(old.CapturedAt) < 6*time.Hour {
				return
			}
		}
	}
	s.snapshots = append(s.snapshots, item)
	if len(s.snapshots) > 100000 {
		s.snapshots = append([]Snapshot(nil), s.snapshots[len(s.snapshots)-100000:]...)
	}
	if err := s.saveSnapshotsLocked(); err != nil {
		log.Printf("could not persist snapshot: %v", err)
	}
}

func equalMetrics(a, b map[string]int64) bool {
	if len(a) != len(b) {
		return false
	}
	for key, value := range a {
		if b[key] != value {
			return false
		}
	}
	return true
}

func (s *diskStore) history(kind, id string) []Snapshot {
	s.mu.RLock()
	defer s.mu.RUnlock()
	result := make([]Snapshot, 0, 32)
	for _, item := range s.snapshots {
		if item.Type == kind && item.ID == id {
			result = append(result, item)
		}
	}
	sort.Slice(result, func(i, j int) bool { return result[i].CapturedAt.Before(result[j].CapturedAt) })
	return result
}

func (s *diskStore) indexForum(doc ForumDocument) {
	s.indexForumBatch([]ForumDocument{doc})
}

func (s *diskStore) indexForumBatch(docs []ForumDocument) int {
	if len(docs) == 0 { return 0 }
	s.mu.Lock()
	defer s.mu.Unlock()
	positions := make(map[string]int, len(s.forumDocs)+len(docs))
	for index, old := range s.forumDocs {
		positions[old.TopicID+":"+old.PostID] = index
	}
	indexed := 0
	for _, doc := range docs {
		if doc.TopicID == "" || doc.PostID == "" || strings.TrimSpace(doc.Content) == "" { continue }
		if len(doc.Content) > 20000 { doc.Content = doc.Content[:20000] }
		key := doc.TopicID+":"+doc.PostID
		if position, ok := positions[key]; ok {
			s.forumDocs[position] = doc
		} else {
			s.forumDocs = append(s.forumDocs, doc)
			positions[key] = len(s.forumDocs)-1
		}
		indexed++
	}
	if len(s.forumDocs) > 50000 {
		s.forumDocs = append([]ForumDocument(nil), s.forumDocs[len(s.forumDocs)-50000:]...)
	}
	if indexed > 0 {
		if err := s.saveForumLocked(); err != nil { log.Printf("could not persist forum index: %v", err) }
	}
	return indexed
}

func (s *diskStore) searchForum(query, author, category string) []ForumDocument {
	terms := strings.Fields(strings.ToLower(strings.TrimSpace(query)))
	author = strings.ToLower(strings.TrimSpace(author))
	category = strings.TrimSpace(category)
	if len(terms) == 0 && author == "" && category == "" {
		return []ForumDocument{}
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	matches := make([]ForumDocument, 0, 30)
	for _, doc := range s.forumDocs {
		if author != "" && !strings.Contains(strings.ToLower(doc.Author), author) { continue }
		if category != "" && doc.Category != category { continue }
		haystack := strings.ToLower(doc.Title + " " + doc.Author + " " + doc.Content)
		all := true
		for _, term := range terms {
			if !strings.Contains(haystack, term) {
				all = false
				break
			}
		}
		if all {
			matches = append(matches, doc)
		}
	}
	sort.Slice(matches, func(i, j int) bool { return matches[i].IndexedAt.After(matches[j].IndexedAt) })
	if len(matches) > 50 {
		matches = matches[:50]
	}
	return matches
}

func (s *diskStore) recentForum(limit int) []ForumDocument {
	s.mu.RLock()
	defer s.mu.RUnlock()
	items := append([]ForumDocument(nil), s.forumDocs...)
	sort.Slice(items, func(i, j int) bool { return items[i].IndexedAt.After(items[j].IndexedAt) })
	if len(items) > limit {
		items = items[:limit]
	}
	return items
}

func Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/intelligence/health", healthHandler)
	mux.HandleFunc("/api/intelligence/catalog", catalogHandler)
	mux.HandleFunc("/api/intelligence/trending", trendingHandler)
	mux.HandleFunc("/api/intelligence/discoveries", discoveriesHandler)
	mux.HandleFunc("/api/intelligence/activity", activityHandler)
	mux.HandleFunc("/api/intelligence/snapshot", snapshotHandler)
	mux.HandleFunc("/api/intelligence/snapshot-user", snapshotUserHandler)
	mux.HandleFunc("/api/intelligence/history", historyHandler)
	mux.HandleFunc("/api/intelligence/history-user", historyUserHandler)
	mux.HandleFunc("/api/intelligence/compare", compareHandler)
	mux.HandleFunc("/api/intelligence/compare-users", compareUsersHandler)
	mux.HandleFunc("/api/intelligence/graph", graphHandler)
	mux.HandleFunc("/api/intelligence/forum-search", forumSearchHandler)
	mux.HandleFunc("/api/intelligence/forum-index", forumIndexHandler)
	return mux
}

func method(w http.ResponseWriter, r *http.Request, allowed string) bool {
	if r.Method != allowed {
		w.Header().Set("Allow", allowed)
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("intelligence JSON response error: %v", err)
	}
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	store.mu.RLock()
	snapshots, posts := len(store.snapshots), len(store.forumDocs)
	store.mu.RUnlock()
	writeJSON(w, http.StatusOK, map[string]any{
		"status": "ok", "snapshots": snapshots, "indexed_forum_posts": posts,
		"persistent_storage_configured": store.dir != "", "history_note": "History begins when ScratchyFetch first captures a project. Use a persistent disk for history across redeploys.",
	})
}

func catalogHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	writeJSON(w, http.StatusOK, map[string]any{
		"name": "ScratchyFetch Intelligence API", "version": "1.0",
		"endpoints": []map[string]string{
			{"method":"GET","path":"/api/intelligence/trending","description":"Popular projects with measured changes since the previous stored snapshot."},
			{"method":"GET","path":"/api/intelligence/discoveries","description":"A daily rotation of recently shared and popular public projects."},
			{"method":"GET","path":"/api/intelligence/activity","description":"Recent public projects plus recently indexed public forum posts."},
			{"method":"GET","path":"/api/intelligence/snapshot?id=PROJECT_ID","description":"Capture the current public project statistics."},
			{"method":"GET","path":"/api/intelligence/snapshot-user?username=USERNAME","description":"Capture sampled public follower, following and project counts for a user."},
			{"method":"GET","path":"/api/intelligence/history-user?username=USERNAME","description":"Read a user’s sampled public metric history."},
			{"method":"GET","path":"/api/intelligence/history?id=PROJECT_ID","description":"Read historical snapshots for a project."},
			{"method":"GET","path":"/api/intelligence/compare?ids=ID1,ID2","description":"Compare two to five public Scratch projects."},
			{"method":"GET","path":"/api/intelligence/compare-users?usernames=USER1,USER2","description":"Compare a sample of public profile, followers, following and projects for two to five users."},
			{"method":"GET","path":"/api/intelligence/graph?username=USERNAME","description":"Build a small public follower/following graph for a Scratcher."},
			{"method":"GET","path":"/api/intelligence/forum-search?q=QUERY&author=USERNAME&category=ID","description":"Search indexed public forum posts by keywords, author and category."},
			{"method":"POST","path":"/api/intelligence/forum-index?category=1&page=1&topic_page=1","description":"Index up to three topics from a category page and a selected topic post page."},
			{"method":"GET","path":"/api/intelligence/health","description":"Show data-store health and index coverage."},
		},
	})
}

func fetchJSON(ctx context.Context, target string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil { return err }
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; ScratchyFetch/2.0)")
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil { return err }
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("Scratch API returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(out)
}

func projectMetrics(project projectPayload) map[string]int64 {
	return map[string]int64{
		"views": project.Stats.Views, "loves": project.Stats.Loves,
		"favorites": project.Stats.Favorites, "remixes": project.Stats.Remixes,
	}
}

func insightFor(project projectPayload) ProjectInsight {
	previous, exists := store.latestSnapshot("project", strconv.FormatInt(project.ID, 10))
	current := Snapshot{
		Type: "project", ID: strconv.FormatInt(project.ID, 10), Name: project.Title,
		CapturedAt: time.Now().UTC(), Metrics: projectMetrics(project),
	}
	store.recordSnapshot(current)
	result := ProjectInsight{ProjectPayload: project, HasBaseline: exists}
	if exists {
		result.DeltaViews = project.Stats.Views - previous.Metrics["views"]
		result.DeltaLoves = project.Stats.Loves - previous.Metrics["loves"]
		result.DeltaFavorites = project.Stats.Favorites - previous.Metrics["favorites"]
		result.TrendScore = math.Max(0, float64(result.DeltaViews)) +
			math.Max(0, float64(result.DeltaLoves))*25 +
			math.Max(0, float64(result.DeltaFavorites))*35
	}
	return result
}

func fetchProjects(ctx context.Context, mode string, limit int) ([]projectPayload, error) {
	var projects []projectPayload
	target := fmt.Sprintf("%s/explore/projects?mode=%s&limit=%d&offset=0", scratchAPI, url.QueryEscape(mode), limit)
	if err := fetchJSON(ctx, target, &projects); err != nil { return nil, err }
	return projects, nil
}

func trendingHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	projects, err := fetchProjects(r.Context(), "popular", 30)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load popular Scratch projects right now."})
		return
	}
	items := make([]ProjectInsight, 0, len(projects))
	for _, project := range projects { items = append(items, insightFor(project)) }
	sort.SliceStable(items, func(i, j int) bool { return items[i].TrendScore > items[j].TrendScore })
	writeJSON(w, http.StatusOK, map[string]any{
		"projects": items, "captured_at": time.Now().UTC(),
		"note": "Growth scores compare with the most recent earlier snapshot. A baseline appears after the next meaningful change or six-hour capture interval.",
	})
}

type Discovery struct {
	Project projectPayload `json:"project"`
	Source  string         `json:"source"`
	Reason  string         `json:"reason"`
}

func discoveriesHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	type result struct {
		items []projectPayload
		mode  string
		err   error
	}
	results := make(chan result, 2)
	for _, mode := range []string{"recent", "popular"} {
		go func(mode string) {
			items, err := fetchProjects(r.Context(), mode, 30)
			results <- result{items:items, mode:mode, err:err}
		}(mode)
	}
	var recent, popular []projectPayload
	day := time.Now().UTC().Format("2006-01-02")
	failures := 0
	for range 2 {
		result := <-results
		if result.err != nil {
			failures++
			log.Printf("daily discovery source %s failed: %v", result.mode, result.err)
			continue
		}
		if result.mode == "recent" { recent = result.items } else { popular = result.items }
	}
	if failures == 2 {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not load today's Scratch discoveries."})
		return
	}
	type candidate struct {
		item Discovery
		key  string
	}
	candidates := make([]candidate, 0, len(recent)+len(popular))
	seen := make(map[int64]bool)
	for _, item := range recent {
		if item.ID <= 0 || seen[item.ID] { continue }
		seen[item.ID] = true
		candidates = append(candidates, candidate{item:Discovery{
			Project:item, Source:"recent", Reason:"Recently shared on Scratch",
		}, key:dailyDiscoveryKey(day, item.ID)})
	}
	for _, item := range popular {
		if item.ID <= 0 || seen[item.ID] { continue }
		seen[item.ID] = true
		candidates = append(candidates, candidate{item:Discovery{
			Project:item, Source:"popular", Reason:"Currently popular on Scratch",
		}, key:dailyDiscoveryKey(day, item.ID)})
	}
	sort.Slice(candidates, func(i, j int) bool { return candidates[i].key < candidates[j].key })
	if len(candidates) > 16 { candidates = candidates[:16] }
	items := make([]Discovery, 0, len(candidates))
	for _, item := range candidates { items = append(items, item.item) }
	writeJSON(w, http.StatusOK, map[string]any{
		"date":day,
		"discoveries":items,
		"note":"A daily rotation of live Scratch recent and popular project results. The list is not a personalised or editorial endorsement.",
	})
}

func dailyDiscoveryKey(day string, id int64) string {
	hash := fnv.New64a()
	_, _ = hash.Write([]byte(day + ":" + strconv.FormatInt(id, 10)))
	return fmt.Sprintf("%020d", hash.Sum64())
}

func activityHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	projects, err := fetchProjects(r.Context(), "recent", 20)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load recent Scratch projects right now."})
		return
	}
	items := make([]ActivityItem, 0, len(projects)+10)
	for _, project := range projects {
		items = append(items, ActivityItem{
			Type: "project", ID: strconv.FormatInt(project.ID, 10), Title: project.Title,
			Author: project.Author.Username, CreatedAt: project.History.Shared,
			URL: "https://scratch.mit.edu/projects/" + strconv.FormatInt(project.ID, 10) + "/",
		})
	}
	for _, doc := range store.recentForum(10) {
		items = append(items, ActivityItem{
			Type: "forum_post", ID: doc.TopicID, Title: doc.Title, Author: doc.Author,
			CreatedAt: doc.CreatedAt, URL: doc.URL, Summary: doc.Content,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "captured_at": time.Now().UTC()})
}

func getProject(ctx context.Context, id string) (projectPayload, error) {
	var project projectPayload
	if _, err := strconv.ParseInt(id, 10, 64); err != nil || len(id) > 20 {
		return project, fmt.Errorf("project id must be numeric")
	}
	target := scratchAPI + "/projects/" + url.PathEscape(id)
	err := fetchJSON(ctx, target, &project)
	if err != nil { return project, err }
	if project.ID == 0 { return project, fmt.Errorf("Scratch returned an empty project") }
	return project, nil
}

func snapshotHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"id is required"}); return }
	project, err := getProject(r.Context(), id)
	if err != nil { writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not capture this project. Check the project ID and try again."}); return }
	insight := insightFor(project)
	writeJSON(w, http.StatusOK, map[string]any{"snapshot": Snapshot{
		Type:"project", ID:id, Name:project.Title, CapturedAt:time.Now().UTC(), Metrics:projectMetrics(project),
	}, "project": project, "insight": insight})
}

func historyHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"id is required"}); return }
	if _, err := strconv.ParseInt(id, 10, 64); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error":"id must be numeric"}); return
	}
	project, err := getProject(r.Context(), id)
	if err == nil { insightFor(project) }
	items := store.history("project", id)
	writeJSON(w, http.StatusOK, map[string]any{"id":id, "snapshots":items, "count":len(items), "captured_now":err==nil})
}

func captureUserSnapshot(ctx context.Context, username string) (Snapshot, scratchUserPayload, error) {
	var user scratchUserPayload
	var followers, following []graphUser
	var projects []json.RawMessage
	base := scratchAPI + "/users/" + url.PathEscape(username)
	if err := fetchJSON(ctx, base, &user); err != nil { return Snapshot{}, user, err }
	if err := fetchJSON(ctx, base+"/followers?limit=25", &followers); err != nil { followers = []graphUser{} }
	if err := fetchJSON(ctx, base+"/following?limit=25", &following); err != nil { following = []graphUser{} }
	if err := fetchJSON(ctx, base+"/projects?limit=40&offset=0", &projects); err != nil { projects = []json.RawMessage{} }
	item := Snapshot{Type:"user", ID:username, Name:username, CapturedAt:time.Now().UTC(), Metrics:map[string]int64{"followers_sampled":int64(len(followers)), "following_sampled":int64(len(following)), "projects_sampled":int64(len(projects))}}
	store.recordSnapshot(item)
	return item, user, nil
}

func snapshotUserHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	username := strings.TrimSpace(r.URL.Query().Get("username"))
	if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"a valid username is required"}); return }
	item, user, err := captureUserSnapshot(r.Context(), username)
	if err != nil { writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not capture this user's public statistics."}); return }
	writeJSON(w, http.StatusOK, map[string]any{"user":user, "snapshot":item})
}

func historyUserHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	username := strings.TrimSpace(r.URL.Query().Get("username"))
	if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"a valid username is required"}); return }
	_, _, err := captureUserSnapshot(r.Context(), username)
	items := store.history("user", username)
	writeJSON(w, http.StatusOK, map[string]any{"username":username, "snapshots":items, "count":len(items), "captured_now":err==nil, "note":"Follower and following values are samples capped at 25; public project samples are capped at 40."})
}

func compareHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	raw := strings.TrimSpace(r.URL.Query().Get("ids"))
	ids := strings.FieldsFunc(raw, func(ch rune) bool { return ch == ',' || ch == ' ' })
	if len(ids) < 2 || len(ids) > 5 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error":"provide between two and five comma-separated project IDs"}); return
	}
	items := make([]ProjectInsight, 0, len(ids))
	for _, id := range ids {
		project, err := getProject(r.Context(), id)
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not load every project in this comparison. Check the IDs and retry."})
			return
		}
		items = append(items, insightFor(project))
	}
	writeJSON(w, http.StatusOK, map[string]any{"projects":items})
}

type scratchUserPayload struct {
	ID       int64          `json:"id"`
	Username string         `json:"username"`
	Profile  map[string]any `json:"profile"`
}

type UserComparison struct {
	User                    scratchUserPayload `json:"user"`
	FollowersSampled        int                `json:"followers_sampled"`
	FollowingSampled        int                `json:"following_sampled"`
	PublicProjectsSampled   int                `json:"public_projects_sampled"`
	SamplingLimit           int                `json:"sampling_limit"`
}

func compareUsersHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	raw := strings.TrimSpace(r.URL.Query().Get("usernames"))
	usernames := strings.FieldsFunc(raw, func(ch rune) bool { return ch == ',' || ch == ' ' })
	if len(usernames) < 2 || len(usernames) > 5 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error":"provide between two and five comma-separated usernames"}); return
	}
	results := make([]UserComparison, 0, len(usernames))
	for _, username := range usernames {
		username = strings.TrimSpace(username)
		if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error":"each username must be a valid Scratch username"}); return
		}
		var user scratchUserPayload
		var followers, following []graphUser
		var projects []json.RawMessage
		base := scratchAPI + "/users/" + url.PathEscape(username)
		if err := fetchJSON(r.Context(), base, &user); err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not load every user in this comparison."}); return
		}
		if err := fetchJSON(r.Context(), base+"/followers?limit=25", &followers); err != nil { followers = []graphUser{} }
		if err := fetchJSON(r.Context(), base+"/following?limit=25", &following); err != nil { following = []graphUser{} }
		if err := fetchJSON(r.Context(), base+"/projects?limit=40&offset=0", &projects); err != nil { projects = []json.RawMessage{} }
		results = append(results, UserComparison{
			User:user, FollowersSampled:len(followers), FollowingSampled:len(following),
			PublicProjectsSampled:len(projects), SamplingLimit:40,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"users":results,
		"note":"Follower and following figures are samples capped at 25. Public projects are capped at 40; these are not claimed to be account-wide totals.",
	})
}

type graphUser struct {
	ID       int64  `json:"id"`
	Username string `json:"username"`
}

type graphNode struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	Kind     string `json:"kind"`
}

type graphEdge struct {
	Source string `json:"source"`
	Target string `json:"target"`
	Kind   string `json:"kind"`
}

func graphHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	username := strings.TrimSpace(r.URL.Query().Get("username"))
	if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error":"a valid username is required"}); return
	}
	var following, followers []graphUser
	followURL := scratchAPI + "/users/" + url.PathEscape(username) + "/following?limit=25"
	followerURL := scratchAPI + "/users/" + url.PathEscape(username) + "/followers?limit=25"
	err1 := fetchJSON(r.Context(), followURL, &following)
	err2 := fetchJSON(r.Context(), followerURL, &followers)
	if err1 != nil && err2 != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not load this user's public connections."}); return
	}
	nodes := []graphNode{{ID:username, Username:username, Kind:"profile"}}
	edges := make([]graphEdge, 0, len(following)+len(followers))
	seen := map[string]bool{strings.ToLower(username):true}
	add := func(user graphUser, kind string) {
		name := strings.TrimSpace(user.Username)
		if name == "" { return }
		key := strings.ToLower(name)
		if !seen[key] {
			seen[key] = true
			nodes = append(nodes, graphNode{ID:name, Username:name, Kind:"user"})
		}
		if kind == "following" { edges = append(edges, graphEdge{Source:username, Target:name, Kind:kind}) } else {
			edges = append(edges, graphEdge{Source:name, Target:username, Kind:kind})
		}
	}
	for _, user := range following { add(user, "following") }
	for _, user := range followers { add(user, "follower") }
	writeJSON(w, http.StatusOK, map[string]any{
		"username":username, "nodes":nodes, "edges":edges,
		"following_count":len(following), "followers_count":len(followers),
		"note":"Only the first 25 public followers and following accounts are included in this graph.",
	})
}

func forumSearchHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) { return }
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	author := strings.TrimSpace(r.URL.Query().Get("author"))
	category := strings.TrimSpace(r.URL.Query().Get("category"))
	if (len(query) > 0 && len(query) < 2) || len(query) > 120 || len(author) > 30 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error":"search must be between 2 and 120 characters"}); return
	}
	if category != "" { if _, err := strconv.Atoi(category); err != nil || len(category) > 6 { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"category must be a numeric Scratch forum category ID"}); return } }
	results := store.searchForum(query, author, category)
	store.mu.RLock()
	indexed := len(store.forumDocs)
	store.mu.RUnlock()
	writeJSON(w, http.StatusOK, map[string]any{
		"query":query, "author":author, "category":category, "results":results, "count":len(results), "indexed_posts":indexed,
		"note":"Results cover posts indexed by ScratchyFetch. Index more forum category pages to expand coverage.",
	})
}

func fetchHTML(ctx context.Context, target string) (*goquery.Document, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil { return nil, err }
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; ScratchyFetch/2.0)")
	req.Header.Set("Accept", "text/html,application/xhtml+xml")
	resp, err := httpClient.Do(req)
	if err != nil { return nil, err }
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("forum returned HTTP %d", resp.StatusCode)
	}
	return goquery.NewDocumentFromReader(io.LimitReader(resp.Body, 8<<20))
}

func forumIndexHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodPost) { return }
	category := strings.TrimSpace(r.URL.Query().Get("category"))
	if category == "" { category = "1" }
	if _, err := strconv.Atoi(category); err != nil || len(category) > 6 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error":"category must be a numeric Scratch forum category ID"}); return
	}
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 { page = 1 }
	if page > 10000 { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"category page is out of range"}); return }
	topicPage, _ := strconv.Atoi(r.URL.Query().Get("topic_page"))
	if topicPage < 1 { topicPage = 1 }
	if topicPage > 10000 { writeJSON(w, http.StatusBadRequest, map[string]string{"error":"topic page is out of range"}); return }
	indexed, topics, err := indexForumPage(r.Context(), category, page, topicPage)
	if err != nil {
		log.Printf("forum index failed for category %s page %d topic page %d: %v", category, page, topicPage, err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error":"Could not index this forum page. Scratch may be temporarily unavailable."})
		return
	}
	store.mu.RLock()
	total := len(store.forumDocs)
	store.mu.RUnlock()
	writeJSON(w, http.StatusOK, map[string]any{
		"category":category, "page":page, "topic_page":topicPage, "topics_indexed":topics,
		"posts_indexed":indexed, "total_indexed_posts":total,
		"note":"Each request indexes up to three topics from the selected category page and the requested page within each topic. Repeat for more pages to expand coverage.",
	})
}

func indexForumPage(ctx context.Context, category string, page, topicPage int) (int, int, error) {
	target := fmt.Sprintf("%s/%s/?page=%d", scratchForum, url.PathEscape(category), page)
	doc, err := fetchHTML(ctx, target)
	if err != nil { return 0, 0, err }
	type topicRef struct { id, title string }
	topics := make([]topicRef, 0, 3)
	seen := make(map[string]bool)
	doc.Find("a[href*='/discuss/topic/']").Each(func(_ int, link *goquery.Selection) {
		href, _ := link.Attr("href")
		match := topicIDRE.FindStringSubmatch(href)
		if len(match) != 2 || seen[match[1]] { return }
		title := strings.TrimSpace(link.Text())
		if title == "" { return }
		seen[match[1]] = true
		topics = append(topics, topicRef{id:match[1], title:title})
	})
	if len(topics) == 0 { return 0, 0, fmt.Errorf("no topic links found on category page") }
	if len(topics) > 3 { topics = topics[:3] }
	indexedDocs := make([]ForumDocument, 0, 60)
	for _, topic := range topics {
		topicURL := scratchForum + "/topic/" + url.PathEscape(topic.id) + "/?page=" + strconv.Itoa(topicPage)
		topicDoc, fetchErr := fetchHTML(ctx, topicURL)
		if fetchErr != nil { continue }
		topicDoc.Find("div.blockpost").Each(func(index int, post *goquery.Selection) {
			body := post.Find("div.post_body_html, .postmsg, .postbody, .post-content").First()
			content := strings.TrimSpace(body.Text())
			if content == "" { return }
			author := ""
			authorLink := post.Find("a[href*='/users/']").First()
			if authorLink.Length() > 0 {
				href, _ := authorLink.Attr("href")
				if match := usernameRE.FindStringSubmatch(href); len(match) == 2 { author = match[1] }
				if author == "" { author = strings.TrimSpace(authorLink.Text()) }
			}
			postID := strconv.Itoa((topicPage-1)*20 + index + 1)
			if rawID, ok := post.Attr("id"); ok {
				if match := postIDRE.FindStringSubmatch(rawID); len(match) == 2 { postID = match[1] }
			}
			created := ""
			if value, ok := post.Find("time[datetime]").First().Attr("datetime"); ok { created = value }
			indexedDocs = append(indexedDocs, ForumDocument{
				TopicID:topic.id, PostID:postID, Title:topicsTitle(topicDoc, topic.title),
				Category:category, Author:author, Content:content, CreatedAt:created,
				IndexedAt:time.Now().UTC(), URL:"https://scratch.mit.edu/discuss/topic/" + topic.id + "/",
			})
		})
	}
	indexed := store.indexForumBatch(indexedDocs)
	return indexed, len(topics), nil
}

func topicsTitle(doc *goquery.Document, fallback string) string {
	title := strings.TrimSpace(doc.Find(".djangobb h3, .djangobb h1, h3").First().Text())
	if title == "" { return fallback }
	return title
}
