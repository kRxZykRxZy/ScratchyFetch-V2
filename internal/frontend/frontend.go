package frontend

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

// Handler returns an http.Handler that serves the built React frontend.
// It looks for the dist directory relative to the working directory.
// All non-API routes fall back to index.html for SPA client-side routing.
func Handler() http.Handler {
	// Determine the dist directory path
	distDir := os.Getenv("FRONTEND_DIST_DIR")
	if distDir == "" {
		// Default: look for web/dist relative to the working directory
		wd, err := os.Getwd()
		if err != nil {
			log.Fatalf("failed to get working directory: %v", err)
		}
		distDir = filepath.Join(wd, "web", "dist")
	}

	log.Printf("Serving frontend from: %s", distDir)

	fileServer := http.FileServer(http.Dir(distDir))

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path

		// Check if the file exists on disk
		fullPath := filepath.Join(distDir, path)
		if _, err := os.Stat(fullPath); err == nil {
			fileServer.ServeHTTP(w, r)
			return
		}

		// Also try with index.html for directory requests
		indexPath := filepath.Join(distDir, path, "index.html")
		if _, err := os.Stat(indexPath); err == nil {
			http.ServeFile(w, r, indexPath)
			return
		}

		// Not an API route - serve index.html for SPA routing
		if !strings.HasPrefix(path, "/api/") {
			indexFile := filepath.Join(distDir, "index.html")
			if _, err := os.Stat(indexFile); err == nil {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				http.ServeFile(w, r, indexFile)
				return
			}
			http.Error(w, "frontend not built", http.StatusInternalServerError)
			return
		}

		http.NotFound(w, r)
	})
}
