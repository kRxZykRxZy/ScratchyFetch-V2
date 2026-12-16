package main

import (
	"log"
	"net/http"
	"os"

	"scratchyfetch/internal/frontend"
	"scratchyfetch/internal/proxy"
	"scratchyfetch/internal/views"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	// Initialize view tracker
	views.Init()

	mux := http.NewServeMux()

	// API proxy routes - all Scratch API calls go through /api/proxy/*
	mux.Handle("/api/proxy/", proxy.Handler())

	// View increment endpoint (POST /api/views/:projectID)
	mux.HandleFunc("/api/views/", views.ViewHandler)

	// Serve frontend for all other routes (SPA fallback)
	mux.Handle("/", frontend.Handler())

	log.Printf("ScratchyFetch server starting on :%s", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatal(err)
	}
}
