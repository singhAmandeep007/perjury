package main

import (
	"testing"
	"time"
)

// The login budget agreed with the shop: five logins within 250ms.
func TestPerfLogin(t *testing.T) {
	start := time.Now()
	for range 5 {
		verify("demo", "demo1234")
	}
	if took := time.Since(start); took > 250*time.Millisecond {
		t.Fatalf("5 logins took %s, budget is 250ms", took.Round(time.Millisecond))
	}
}
