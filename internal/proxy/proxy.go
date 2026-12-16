package proxy

import (
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
)

// scratchAPI is the base URL for the Scratch API
const scratchAPI = "https://api.scratch.mit.edu"

// Handler returns an http.Handler that proxies requests to the Scratch API.
// Incoming path /api/proxy/... is forwarded to https://api.scratch.mit.edu/...
func Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Extract the path after /api/proxy/
		path := strings.TrimPrefix(r.URL.Path, "/api/proxy/")

		// Build the target URL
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
		// Set proper host header for Scratch API
		req.Host = "api.scratch.mit.edu"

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
