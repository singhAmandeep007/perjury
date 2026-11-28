package main

import (
	"crypto/sha256"
	"encoding/hex"
)

const iterations = 1_000

// hash stretches a salted password.
func hash(password, salt string) string {
	sum := sha256.Sum256([]byte(salt + password))
	for range iterations {
		sum = sha256.Sum256(sum[:])
	}
	return hex.EncodeToString(sum[:])
}

// One demo account; a real shop would read these from a database.
var users = map[string]string{"demo": hash("demo1234", "pepper")}

// verify reports whether the password matches the stored hash.
func verify(user, password string) bool {
	stored, ok := users[user]
	return ok && hash(password, "pepper") == stored
}
