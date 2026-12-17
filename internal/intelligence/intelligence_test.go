package intelligence

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealthReportsNoLocalIndexing(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/intelligence/health", nil)
	res := httptest.NewRecorder()
	Handler().ServeHTTP(res, req)
	if res.Code != http.StatusOK {
		t.Fatalf("health status = %d, want %d", res.Code, http.StatusOK)
	}
	var body map[string]any
	if err := json.Unmarshal(res.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode health response: %v", err)
	}
	if body["local_indexing_enabled"] != false {
		t.Fatalf("local_indexing_enabled = %v, want false", body["local_indexing_enabled"])
	}
	if body["local_persistence_enabled"] != false {
		t.Fatalf("local_persistence_enabled = %v, want false", body["local_persistence_enabled"])
	}
	if body["historical_data_provider"] != "Scrabase" {
		t.Fatalf("historical_data_provider = %v, want Scrabase", body["historical_data_provider"])
	}
}

func TestForumIndexerRouteIsRemoved(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/intelligence/forum-index?category=1&page=1", nil)
	res := httptest.NewRecorder()
	Handler().ServeHTTP(res, req)
	if res.Code != http.StatusNotFound {
		t.Fatalf("forum index status = %d, want %d", res.Code, http.StatusNotFound)
	}
}

func TestProjectHistoryRejectsNonNumericID(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/intelligence/history?id=not-a-project", nil)
	res := httptest.NewRecorder()
	Handler().ServeHTTP(res, req)
	if res.Code != http.StatusBadRequest {
		t.Fatalf("history status = %d, want %d", res.Code, http.StatusBadRequest)
	}
}

func TestPageParameterValidation(t *testing.T) {
	for _, test := range []struct {
		query string
		want  bool
	}{
		{"limit=50&offset=0", true},
		{"limit=100&offset=1000000", true},
		{"limit=0", false},
		{"limit=101", false},
		{"offset=-1", false},
		{"offset=not-a-number", false},
	} {
		req := httptest.NewRequest(http.MethodGet, "/?"+test.query, nil)
		if got := validPageParams(req); got != test.want {
			t.Errorf("validPageParams(%q) = %v, want %v", test.query, got, test.want)
		}
	}
}
