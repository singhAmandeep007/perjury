package main

import "testing"

func TestUnitTotal(t *testing.T) {
	total, err := Total([]Item{{ID: "mug", Qty: 2}, {ID: "tee", Qty: 1}})
	if err != nil || total != 4900 {
		t.Fatalf("got %d, %v; want 4900", total, err)
	}
}

func TestUnitUnknownProduct(t *testing.T) {
	if _, err := Total([]Item{{ID: "nope", Qty: 1}}); err == nil {
		t.Fatal("want an error")
	}
}

func TestUnitVerify(t *testing.T) {
	if !verify("demo", "demo1234") || verify("demo", "wrong") {
		t.Fatal("password check is wrong")
	}
}
