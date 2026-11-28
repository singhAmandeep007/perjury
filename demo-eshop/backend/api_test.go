package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func call(method, path, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func TestAPIProducts(t *testing.T) {
	if rec := call("GET", "/api/products", ""); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "mug") {
		t.Fatalf("got %d %s", rec.Code, rec.Body)
	}
}

func TestAPILogin(t *testing.T) {
	if rec := call("POST", "/api/login", `{"user":"demo","password":"demo1234"}`); rec.Code != http.StatusOK {
		t.Fatalf("got %d", rec.Code)
	}
	if rec := call("POST", "/api/login", `{"user":"demo","password":"no"}`); rec.Code != http.StatusUnauthorized {
		t.Fatalf("got %d", rec.Code)
	}
}
