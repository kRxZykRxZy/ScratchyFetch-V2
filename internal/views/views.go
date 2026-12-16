package views

import (
	"encoding/json"
	"log"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
)

var (
	mu      sync.Mutex
	views   = make(map[string]int) // projectID -> view count
	viewRe  = regexp.MustCompile(`^/api/views/([^/]+)/?$`)
)

// Init initializes the views store
func Init() {
	views = make(map[string]int)
}

// ViewHandler handles POST /api/views/:projectID to increment view count
func ViewHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	matches := viewRe.FindStringSubmatch(r.URL.Path)
	if len(matches) < 2 {
		http.Error(w, "invalid project ID", http.StatusBadRequest)
		return
	}
	projectID := matches[1]

	mu.Lock()
	views[projectID]++
	count := views[projectID]
	mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"project_id": projectID,
		"views":      count,
	})
}

// GetViewCount returns the current view count for a project
func GetViewCount(projectID string) int {
	mu.Lock()
	defer mu.Unlock()
	return views[projectID]
}

// IncrementView increments and returns the new count
func IncrementView(projectID string) int {
	mu.Lock()
	defer mu.Unlock()
	views[projectID]++
	return views[projectID]
}

// AllViews returns all view counts (for debugging)
func AllViews() map[string]int {
	mu.Lock()
	defer mu.Unlock()
	result := make(map[string]int, len(views))
	for k, v := range views {
		result[k] = v
	}
	return result
}

// String converts view count to string
func String(count int) string {
	return strconv.Itoa(count)
}

// Ensure views package is imported for side effects
var _ = log.Printf
var _ = strings.TrimSpace
