#!/usr/bin/env bash
# Copies the court's code to its Sprite and (re)starts the webhook service.
# Usage: SPRITE_ORG=my-org PERJURY_REPOS=me/eshop[,me/other] ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
org=${SPRITE_ORG:?set SPRITE_ORG}
repos=${PERJURY_REPOS:?set PERJURY_REPOS}
court=${COURT_SPRITE:-perjury-court}

COPYFILE_DISABLE=1 tar --no-xattrs -cf - package.json src |
  sprite exec -o "$org" -s "$court" --stdin -- bash -c 'mkdir -p ~/perjury && cd ~/perjury && rm -rf src && tar -xf -'

node -e 'const [org, repos] = process.argv.slice(1); process.stdout.write(JSON.stringify({ org, repos: repos.split(",") }))' "$org" "$repos" |
  sprite exec -o "$org" -s "$court" --stdin -- bash -c 'cat > ~/perjury/court.json'

sprite exec -o "$org" -s "$court" --no-stdin -- bash -c '
  if sprite-env services get court >/dev/null 2>&1; then
    sprite-env services restart court >/dev/null
  else
    sprite-env services create court --cmd "$(command -v node)" --args src/server.ts --dir /home/sprite/perjury --http-port 8080
  fi
  for i in 1 2 3 4 5 6 7 8; do curl -fs localhost:8080/ >/dev/null && echo "court is in session" && exit 0; sleep 1; done
  echo "court is not serving" >&2; tail -n 20 /.sprite/logs/services/court.log >&2; exit 1'
