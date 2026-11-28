#!/usr/bin/env bash
# Starts the real backend and runs the frontend's client against it. No browser is involved.
set -u
(cd backend && go build -o /tmp/eshop-server .) || exit 1
PORT=8099 /tmp/eshop-server & server=$!
for _ in $(seq 1 50); do curl -fs http://127.0.0.1:8099/api/products >/dev/null && break; sleep 0.2; done
(cd frontend && BACKEND_URL=http://127.0.0.1:8099 node --test e2e/*.test.js); code=$?
kill $server
exit $code
