package proxy

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/PuerkitoBio/goquery"
)

// scratchAPI is the base URL for the Scratch API
const scratchAPI = "https://api.scratch.mit.edu"

// scratchDiscuss is the base URL for Scratch forums
const scratchDiscuss = "https://scratch.mit.edu/discuss"

// Handler returns an http.Handler that proxies requests to the Scratch API.
// Incoming path /api/proxy/... is forwarded to https://api.scratch.mit.edu/...
// Forum routes (/api/proxy/forums/*) are scraped from scratch.mit.edu/discuss/
func Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/api/proxy/")

		// Handle forum routes specially (HTML scraping from discuss)
		if strings.HasPrefix(path, "forums") {
			// Remove leading slash for consistent handling
			path = strings.TrimPrefix(path, "/")
			handleForumRoutes(w, r, path)
			return
		}

		// Regular API proxy to api.scratch.mit.edu
		targetURL := scratchAPI + "/" + path
		if r.URL.RawQuery != "" {
			targetURL += "?" + r.URL.RawQuery
		}

		req, err := http.NewRequestWithContext(r.Context(), r.Method, targetURL, r.Body)
		if err != nil {
			http.Error(w, "failed to create request", http.StatusInternalServerError)
			return
		}

		// Copy headers
		for k, vv := range r.Header {
			for _, v := range vv {
				req.Header.Add(k, v)
			}
		}
		req.Host = "api.scratch.mit.edu"
		req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; ScratchyFetch/1.0)")

		client := &http.Client{}
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("proxy error: %v", err)
			http.Error(w, "upstream error", http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		// Copy response headers
		for k, vv := range resp.Header {
			for _, v := range vv {
				w.Header().Add(k, v)
			}
		}

		w.WriteHeader(resp.StatusCode)
		if _, err := io.Copy(w, resp.Body); err != nil {
			log.Printf("proxy copy error: %v", err)
		}
	})
}

// ProxyURL returns the full Scratch API URL for a given path
func ProxyURL(path string) string {
	u, _ := url.JoinPath(scratchAPI, path)
	return u
}

// -----------------------------------------------------------
// Forum scraping from scratch.mit.edu/discuss/
// -----------------------------------------------------------

type forumCategory struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	TopicCount  int    `json:"topic_count"`
	PostCount   int    `json:"post_count"`
}

type forumTopic struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Author     string `json:"author"`
	AuthorID   int    `json:"author_id"`
	PostCount  int    `json:"post_count"`
	ViewCount  int    `json:"view_count"`
	DateCreated string `json:"date_created"`
	Category   string `json:"category"`
}

type forumPost struct {
	ID         int    `json:"id"`
	Author     string `json:"author"`
	AuthorID   int    `json:"author_id"`
	Content    string `json:"content"`
	DateCreated string `json:"date_created"`
	PostNumber int    `json:"post_number"`
}

type forumTopicDetail struct {
	ID           string      `json:"id"`
	Title        string      `json:"title"`
	Author       string      `json:"author"`
	AuthorID     int         `json:"author_id"`
	Posts        []forumPost `json:"posts"`
	Page         int         `json:"page"`
	TotalPages   int         `json:"total_pages"`
	HasMore      bool        `json:"has_more"`
}

var (
	topicIDRe = regexp.MustCompile(`/discuss/topic/(\d+)/`)
	postIDRe  = regexp.MustCompile(`/discuss/post/(\d+)/`)
	forumIDRe = regexp.MustCompile(`/discuss/(\d+)/`)
)

// handleForumRoutes routes forum requests to the appropriate scraper
func handleForumRoutes(w http.ResponseWriter, r *http.Request, path string) {
	rest := strings.TrimPrefix(path, "forums")
	rest = strings.TrimPrefix(rest, "/")
	parts := strings.Split(strings.TrimRight(rest, "/"), "/")

	// Filter out empty parts
	var filtered []string
	for _, p := range parts {
		if p != "" {
			filtered = append(filtered, p)
		}
	}
	parts = filtered

	switch len(parts) {
	case 0:
		handleGetCategories(w, r)
	case 1:
		handleGetTopics(w, r, parts[0])
	case 2:
		handleGetTopicPosts(w, r, parts[0], parts[1])
	default:
		http.NotFound(w, r)
	}
}

// defaultCategories returns fallback categories when scraping fails
func defaultCategories() []forumCategory {
	return []forumCategory{
		{ID: "1", Name: "Discussion Forums", Description: "General discussion about Scratch and the community"},
		{ID: "2", Name: "Help with Scripts", Description: "Get help with coding and scripting in Scratch"},
		{ID: "3", Name: "Help with Blocks", Description: "Questions about specific Scratch blocks"},
		{ID: "4", Name: "Suggestions", Description: "Suggest new features for Scratch"},
		{ID: "5", Name: "Bugs and Glitches", Description: "Report bugs and glitches in Scratch"},
		{ID: "6", Name: "Show and Tell", Description: "Share your Scratch projects with the community"},
		{ID: "7", Name: "Collaborations", Description: "Find people to collaborate on projects"},
	}
}

// handleGetCategories scrapes the forum index page and returns categories
func handleGetCategories(w http.ResponseWriter, r *http.Request) {
	categories, err := scrapeCategories()
	if err != nil {
		log.Printf("forum categories scrape failed, using defaults: %v", err)
		categories = defaultCategories()
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(categories)
}

func scrapeCategories() ([]forumCategory, error) {
	resp, err := http.Get(scratchDiscuss + "/")
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("unexpected status: %d", resp.StatusCode)
	}

	doc, err := goquery.NewDocumentFromReader(resp.Body)
	if err != nil {
		return nil, err
	}

	var categories []forumCategory
	seen := make(map[string]bool)

	doc.Find("a").Each(func(_ int, a *goquery.Selection) {
		href, exists := a.Attr("href")
		if !exists {
			return
		}
		matches := forumIDRe.FindStringSubmatch(href)
		if len(matches) < 2 {
			return
		}

		name := strings.TrimSpace(a.Text())
		if name == "" || seen[matches[1]] {
			return
		}
		seen[matches[1]] = true

		desc := ""
		parent := a.Parent()
		if parent != nil {
			next := parent.Next()
			if next.Length() > 0 {
				desc = strings.TrimSpace(next.Text())
			}
		}

		categories = append(categories, forumCategory{
			ID:          matches[1],
			Name:        name,
			Description: desc,
		})
	})

	if len(categories) == 0 {
		return nil, fmt.Errorf("no categories found")
	}

	return categories, nil
}

// handleGetTopics scrapes a forum page and returns topics with pagination
func handleGetTopics(w http.ResponseWriter, r *http.Request, categoryID string) {
	page := 1
	if p := r.URL.Query().Get("page"); p != "" {
		if n, err := strconv.Atoi(p); err == nil && n > 0 {
			page = n
		}
	}

	topics, err := scrapeTopics(categoryID, page)
	if err != nil {
		log.Printf("forum topics scrape failed: %v", err)
		topics = []forumTopic{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(topics)
}

func scrapeTopics(categoryID string, page int) ([]forumTopic, error) {
	topicURL := fmt.Sprintf("%s/%s/?page=%d", scratchDiscuss, categoryID, page)
	resp, err := http.Get(topicURL)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("unexpected status: %d", resp.StatusCode)
	}

	doc, err := goquery.NewDocumentFromReader(resp.Body)
	if err != nil {
		return nil, err
	}

	var topics []forumTopic
	seen := make(map[string]bool)

	doc.Find("a").Each(func(_ int, a *goquery.Selection) {
		href, exists := a.Attr("href")
		if !exists {
			return
		}
		matches := topicIDRe.FindStringSubmatch(href)
		if len(matches) < 2 {
			return
		}

		title := strings.TrimSpace(a.Text())
		if title == "" || seen[matches[1]] {
			return
		}
		seen[matches[1]] = true

		topics = append(topics, forumTopic{
			ID:          matches[1],
			Title:       title,
			Author:      "unknown",
			PostCount:   0,
			Category:    categoryID,
		})
	})

	sort.Slice(topics, func(i, j int) bool {
		idI, _ := strconv.Atoi(topics[i].ID)
		idJ, _ := strconv.Atoi(topics[j].ID)
		return idI > idJ
	})

	return topics, nil
}

// handleGetTopicPosts scrapes a topic page and returns posts with pagination
func handleGetTopicPosts(w http.ResponseWriter, r *http.Request, categoryID string, topicID string) {
	page := 1
	if p := r.URL.Query().Get("page"); p != "" {
		if n, err := strconv.Atoi(p); err == nil && n > 0 {
			page = n
		}
	}

	detail, err := scrapeTopic(topicID, page)
	if err != nil {
		log.Printf("forum topic scrape failed: %v", err)
		detail = forumTopicDetail{
			ID:      topicID,
			Title:   "Topic",
			Posts:   []forumPost{},
			Page:    page,
			HasMore: false,
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(detail)
}

func scrapeTopic(topicID string, page int) (forumTopicDetail, error) {
	topicURL := fmt.Sprintf("%s/topic/%s/?page=%d", scratchDiscuss, topicID, page)
	resp, err := http.Get(topicURL)
	if err != nil {
		return forumTopicDetail{}, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return forumTopicDetail{}, fmt.Errorf("unexpected status: %d", resp.StatusCode)
	}

	doc, err := goquery.NewDocumentFromReader(resp.Body)
	if err != nil {
		return forumTopicDetail{}, err
	}

	topicTitle := strings.TrimSpace(strings.Replace(doc.Find("title").Text(), " - Scratch Forums", "", 1))

	var posts []forumPost
	postNum := (page - 1) * 20

	doc.Find("a").Each(func(_ int, a *goquery.Selection) {
		href, _ := a.Attr("href")
		if strings.Contains(href, "/users/") {
			// This is likely an author link, skip it
		}
	})

	// Look for post content containers
	doc.Find(".postbody, .post-content, .content, .post").Each(func(_ int, s *goquery.Selection) {
		content := strings.TrimSpace(s.Text())
		if content == "" {
			return
		}
		postNum++
		posts = append(posts, forumPost{
			ID:         postNum,
			Author:     "unknown",
			Content:    content,
			PostNumber: postNum,
		})
	})

	hasMore := false
	doc.Find("a").Each(func(_ int, a *goquery.Selection) {
		text := strings.TrimSpace(a.Text())
		if text == "Next" || strings.HasPrefix(text, ">") {
			hasMore = true
		}
	})

	return forumTopicDetail{
		ID:        topicID,
		Title:     topicTitle,
		Author:    "unknown",
		Posts:     posts,
		Page:      page,
		HasMore:   hasMore,
	}, nil
}

// Ensure unused imports are referenced
var _ = fmt.Sprintf
