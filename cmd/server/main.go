package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"scratchyfetch/internal/frontend"
	"scratchyfetch/internal/intelligence"
	"scratchyfetch/internal/proxy"
	"scratchyfetch/internal/views"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	views.Init()
	intelligence.Init()

	mux := http.NewServeMux()
	mux.Handle("/api/proxy/", proxy.Handler())
	mux.Handle("/api/intelligence/", intelligence.Handler())
	mux.HandleFunc("/api/views/", views.ViewHandler)
	mux.Handle("/", frontend.Handler())

	server := &http.Server{
		Addr:              ":" + port,
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	log.Printf("ScratchyFetch server starting on :%s", port)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
