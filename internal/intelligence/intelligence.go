package intelligence

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const (
	scratchAPI  = "https://api.scratch.mit.edu"
	scrabaseAPI = "https://scrabase.weredime.dev/v1"
)

var httpClient = &http.Client{Timeout: 20 * time.Second}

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
	if err := json.Unmarshal(data, &decoded); err != nil {
		return err
	}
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

type scratchUserPayload struct {
	ID       int64          `json:"id"`
	Username string         `json:"username"`
	Profile  map[string]any `json:"profile"`
}

type UserComparison struct {
	User                  scratchUserPayload `json:"user"`
	FollowersSampled      int                `json:"followers_sampled"`
	FollowingSampled      int                `json:"following_sampled"`
	PublicProjectsSampled int                `json:"public_projects_sampled"`
	SamplingLimit         int                `json:"sampling_limit"`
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

type ActivityItem struct {
	Type      string `json:"type"`
	ID        string `json:"id"`
	Title     string `json:"title"`
	Author    string `json:"author"`
	CreatedAt string `json:"created_at"`
	URL       string `json:"url"`
}

type Discovery struct {
	Project projectPayload `json:"project"`
	Source  string          `json:"source"`
	Reason  string          `json:"reason"`
}

func Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/intelligence/health", healthHandler)
	mux.HandleFunc("/api/intelligence/catalog", catalogHandler)
	mux.HandleFunc("/api/intelligence/trending", trendingHandler)
	mux.HandleFunc("/api/intelligence/discoveries", discoveriesHandler)
	mux.HandleFunc("/api/intelligence/activity", activityHandler)
	mux.HandleFunc("/api/intelligence/snapshot", snapshotHandler)
	mux.HandleFunc("/api/intelligence/history", historyHandler)
	mux.HandleFunc("/api/intelligence/history-user", historyUserHandler)
	mux.HandleFunc("/api/intelligence/project-stats", projectStatsHistoryHandler)
	mux.HandleFunc("/api/intelligence/compare", compareHandler)
	mux.HandleFunc("/api/intelligence/compare-users", compareUsersHandler)
	mux.HandleFunc("/api/intelligence/graph", graphHandler)
	mux.HandleFunc("/api/intelligence/forum-search", forumSearchHandler)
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

func fetchJSON(ctx context.Context, target string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; ScratchyFetch/2.0)")
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("upstream returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(out)
}

// proxyScrabase forwards a single allow-listed Scrabase API path. It does not
// crawl, index, cache or persist any upstream records.
func proxyScrabase(w http.ResponseWriter, r *http.Request, path string) {
	target, err := url.Parse(scrabaseAPI + path)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Invalid Scrabase API path."})
		return
	}
	query := r.URL.Query()
	query.Del("id")
	query.Del("username")
	target.RawQuery = query.Encode()
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, target.String(), nil)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Could not create Scrabase request."})
		return
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "ScratchyFetch-v2")
	resp, err := httpClient.Do(req)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Scrabase is currently unreachable. Please try again."})
		return
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20+1))
	if err != nil || len(body) > 8<<20 {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Scrabase returned an unreadable or oversized response."})
		return
	}
	contentType := resp.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "application/json; charset=utf-8"
	}
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Cache-Control", "public, max-age=30")
	w.WriteHeader(resp.StatusCode)
	_, _ = w.Write(body)
}

func validPageParams(r *http.Request) bool {
	limit := r.URL.Query().Get("limit")
	offset := r.URL.Query().Get("offset")
	if limit != "" {
		n, err := strconv.Atoi(limit)
		if err != nil || n < 1 || n > 100 {
			return false
		}
	}
	if offset != "" {
		n, err := strconv.Atoi(offset)
		if err != nil || n < 0 || n > 1000000 {
			return false
		}
	}
	return true
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status": "ok",
		"historical_data_provider": "Scrabase",
		"local_indexing_enabled": false,
		"local_persistence_enabled": false,
		"history_note": "Historical versions and statistics are read from Scrabase. ScratchyFetch does not collect or store its own archive.",
	})
}

func catalogHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"name": "ScratchyFetch Intelligence API",
		"version": "2.0",
		"historical_provider": "https://scrabase.weredime.dev",
		"local_indexing": false,
		"endpoints": []map[string]string{
			{"method": "GET", "path": "/api/intelligence/history?id=PROJECT_ID&limit=20&offset=0", "description": "Read archived project edit history from Scrabase."},
			{"method": "GET", "path": "/api/intelligence/project-stats?id=PROJECT_ID&limit=100&offset=0", "description": "Read historical project statistics samples from Scrabase."},
			{"method": "GET", "path": "/api/intelligence/history-user?username=USERNAME&limit=20&offset=0", "description": "Read archived user profile versions from Scrabase."},
			{"method": "GET", "path": "/api/intelligence/forum-search?q=QUERY&sort=relevance", "description": "Search Scrabase's existing public forum archive."},
			{"method": "GET", "path": "/api/intelligence/trending", "description": "Fetch current popular projects from Scratch without saving snapshots."},
			{"method": "GET", "path": "/api/intelligence/discoveries", "description": "Fetch current recent and popular Scratch projects without saving them."},
			{"method": "GET", "path": "/api/intelligence/compare?ids=ID1,ID2", "description": "Compare current project statistics without recording history."},
			{"method": "GET", "path": "/api/intelligence/graph?username=USERNAME", "description": "Build a live sample of public follower/following connections."},
			{"method": "GET", "path": "/api/intelligence/health", "description": "Confirm that local indexing and persistence are disabled."},
		},
	})
}

func fetchProjects(ctx context.Context, mode string, limit int) ([]projectPayload, error) {
	var projects []projectPayload
	target := fmt.Sprintf("%s/explore/projects?mode=%s&limit=%d&offset=0", scratchAPI, url.QueryEscape(mode), limit)
	if err := fetchJSON(ctx, target, &projects); err != nil {
		return nil, err
	}
	return projects, nil
}

func trendingHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	projects, err := fetchProjects(r.Context(), "popular", 30)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load popular Scratch projects right now."})
		return
	}
	items := make([]map[string]any, 0, len(projects))
	for _, project := range projects {
		items = append(items, map[string]any{"project": project, "has_baseline": false})
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"projects": items,
		"source": "Scratch live explore API",
		"note": "Sorted by Scratch's current popular feed. No local snapshots or growth estimates are collected.",
	})
}

func discoveriesHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	recent, recentErr := fetchProjects(r.Context(), "recent", 20)
	popular, popularErr := fetchProjects(r.Context(), "popular", 20)
	if recentErr != nil && popularErr != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load Scratch discoveries right now."})
		return
	}
	items := make([]Discovery, 0, 16)
	seen := make(map[int64]bool)
	for _, group := range []struct {
		projects []projectPayload
		source string
		reason string
	}{{recent, "recent", "Recently shared"}, {popular, "popular", "Currently popular"}} {
		for _, project := range group.projects {
			if project.ID == 0 || seen[project.ID] {
				continue
			}
			seen[project.ID] = true
			items = append(items, Discovery{Project: project, Source: group.source, Reason: group.reason})
			if len(items) == 16 {
				break
			}
		}
		if len(items) == 16 {
			break
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"date": time.Now().UTC().Format("2006-01-02"),
		"discoveries": items,
		"note": "Live Scratch recent and popular results. Nothing is archived by ScratchyFetch.",
	})
}

func activityHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	projects, err := fetchProjects(r.Context(), "recent", 20)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load recent Scratch projects right now."})
		return
	}
	items := make([]ActivityItem, 0, len(projects))
	for _, project := range projects {
		items = append(items, ActivityItem{
			Type: "project",
			ID: strconv.FormatInt(project.ID, 10),
			Title: project.Title,
			Author: project.Author.Username,
			CreatedAt: project.History.Shared,
			URL: "https://scratch.mit.edu/projects/" + strconv.FormatInt(project.ID, 10) + "/",
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "source": "Scratch live explore API"})
}

func getProject(ctx context.Context, id string) (projectPayload, error) {
	var project projectPayload
	if _, err := strconv.ParseInt(id, 10, 64); err != nil || len(id) > 20 {
		return project, fmt.Errorf("project ID must be numeric")
	}
	target := scratchAPI + "/projects/" + url.PathEscape(id)
	if err := fetchJSON(ctx, target, &project); err != nil {
		return project, err
	}
	if project.ID == 0 {
		return project, fmt.Errorf("Scratch returned an empty project")
	}
	return project, nil
}

func snapshotHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	project, err := getProject(r.Context(), id)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load this project. Check the project ID and try again."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"project": project,
		"insight": map[string]any{"has_baseline": false, "note": "Current live statistics only. Historical values are available from Scrabase."},
	})
}

func historyHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if _, err := strconv.ParseInt(id, 10, 64); err != nil || len(id) > 20 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "A numeric Scratch project ID is required."})
		return
	}
	if !validPageParams(r) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limit must be 1–100 and offset must be a non-negative integer."})
		return
	}
	proxyScrabase(w, r, "/projects/"+url.PathEscape(id)+"/history")
}

func projectStatsHistoryHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if _, err := strconv.ParseInt(id, 10, 64); err != nil || len(id) > 20 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "A numeric Scratch project ID is required."})
		return
	}
	if !validPageParams(r) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limit must be 1–100 and offset must be a non-negative integer."})
		return
	}
	proxyScrabase(w, r, "/projects/"+url.PathEscape(id)+"/stats")
}

func historyUserHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	username := strings.TrimSpace(r.URL.Query().Get("username"))
	if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "A valid Scratch username is required."})
		return
	}
	if !validPageParams(r) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limit must be 1–100 and offset must be a non-negative integer."})
		return
	}
	proxyScrabase(w, r, "/users/"+url.PathEscape(username)+"/history")
}

func compareHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	raw := strings.TrimSpace(r.URL.Query().Get("ids"))
	ids := strings.FieldsFunc(raw, func(ch rune) bool { return ch == ',' || ch == ' ' })
	if len(ids) < 2 || len(ids) > 5 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Provide between two and five comma-separated project IDs."})
		return
	}
	items := make([]map[string]any, 0, len(ids))
	for _, id := range ids {
		project, err := getProject(r.Context(), id)
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load every project in this comparison. Check the IDs and retry."})
			return
		}
		items = append(items, map[string]any{"project": project, "has_baseline": false})
	}
	writeJSON(w, http.StatusOK, map[string]any{"projects": items, "note": "Live statistics only; no local snapshots are recorded."})
}

func compareUsersHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	raw := strings.TrimSpace(r.URL.Query().Get("usernames"))
	usernames := strings.FieldsFunc(raw, func(ch rune) bool { return ch == ',' || ch == ' ' })
	if len(usernames) < 2 || len(usernames) > 5 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Provide between two and five comma-separated usernames."})
		return
	}
	results := make([]UserComparison, 0, len(usernames))
	for _, username := range usernames {
		username = strings.TrimSpace(username)
		if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Each username must be a valid Scratch username."})
			return
		}
		var user scratchUserPayload
		var followers, following []graphUser
		var projects []json.RawMessage
		base := scratchAPI + "/users/" + url.PathEscape(username)
		if err := fetchJSON(r.Context(), base, &user); err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load every user in this comparison."})
			return
		}
		if err := fetchJSON(r.Context(), base+"/followers?limit=25", &followers); err != nil {
			followers = []graphUser{}
		}
		if err := fetchJSON(r.Context(), base+"/following?limit=25", &following); err != nil {
			following = []graphUser{}
		}
		if err := fetchJSON(r.Context(), base+"/projects?limit=40&offset=0", &projects); err != nil {
			projects = []json.RawMessage{}
		}
		results = append(results, UserComparison{
			User: user, FollowersSampled: len(followers), FollowingSampled: len(following),
			PublicProjectsSampled: len(projects), SamplingLimit: 40,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"users": results,
		"note": "Follower and following figures are live samples capped at 25. Public projects are capped at 40.",
	})
}

func graphHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	username := strings.TrimSpace(r.URL.Query().Get("username"))
	if username == "" || len(username) > 30 || strings.ContainsAny(username, "/?#") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "A valid Scratch username is required."})
		return
	}
	var following, followers []graphUser
	followURL := scratchAPI + "/users/" + url.PathEscape(username) + "/following?limit=25"
	followerURL := scratchAPI + "/users/" + url.PathEscape(username) + "/followers?limit=25"
	err1 := fetchJSON(r.Context(), followURL, &following)
	err2 := fetchJSON(r.Context(), followerURL, &followers)
	if err1 != nil && err2 != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Could not load this user's public connections."})
		return
	}
	nodes := []graphNode{{ID: username, Username: username, Kind: "profile"}}
	edges := make([]graphEdge, 0, len(following)+len(followers))
	seen := map[string]bool{strings.ToLower(username): true}
	add := func(user graphUser, kind string) {
		name := strings.TrimSpace(user.Username)
		if name == "" {
			return
		}
		key := strings.ToLower(name)
		if !seen[key] {
			seen[key] = true
			nodes = append(nodes, graphNode{ID: name, Username: name, Kind: "user"})
		}
		if kind == "following" {
			edges = append(edges, graphEdge{Source: username, Target: name, Kind: kind})
		} else {
			edges = append(edges, graphEdge{Source: name, Target: username, Kind: kind})
		}
	}
	for _, user := range following {
		add(user, "following")
	}
	for _, user := range followers {
		add(user, "follower")
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"username": username, "nodes": nodes, "edges": edges,
		"following_count": len(following), "followers_count": len(followers),
		"note": "Only the first 25 public followers and following accounts are included in this live graph.",
	})
}

func forumSearchHandler(w http.ResponseWriter, r *http.Request) {
	if !method(w, r, http.MethodGet) {
		return
	}
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if len(query) < 2 || len(query) > 200 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Search terms must be between 2 and 200 characters."})
		return
	}
	if !validPageParams(r) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limit must be 1–100 and offset must be a non-negative integer."})
		return
	}
	queryParams := r.URL.Query()
	if queryParams.Get("sort") == "" {
		queryParams.Set("sort", "relevance")
		r.URL.RawQuery = queryParams.Encode()
	}
	proxyScrabase(w, r, "/forums/search")
}
