package main

import "fmt"

// Product is something the shop sells. Price is in cents.
type Product struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Price int    `json:"price"`
}

// Item is a line in the cart.
type Item struct {
	ID  string `json:"id"`
	Qty int    `json:"qty"`
}

var products = []Product{
	{ID: "mug", Name: "Mug", Price: 1250},
	{ID: "tee", Name: "T-shirt", Price: 2400},
}

// Total adds up a cart, in cents.
//
//	Total([]Item{{ID: "mug", Qty: 2}}) // 2500, nil
func Total(items []Item) (int, error) {
	sum := 0
	for _, item := range items {
		price := -1
		for _, p := range products {
			if p.ID == item.ID {
				price = p.Price
			}
		}
		if price < 0 {
			return 0, fmt.Errorf("unknown product %q", item.ID)
		}
		sum += price * item.Qty
	}
	return sum, nil
}
