#!/usr/bin/env bash
# Copies the court's code to its Sprite and (re)starts the web page. Saved trials are kept.
# Usage: SPRITE_ORG=my-org PERJURY_REPOS=me/eshop ./deploy.sh
# PERJURY_REPOS (comma separated) turns on the GitHub webhook for those repositories.
set -euo pipefail
cd "$(dirname "$0")"
org=${SPRITE_ORG:?set SPRITE_ORG}
court=${COURT_SPRITE:-perjury-court}

COPYFILE_DISABLE=1 tar --no-xattrs -cf - package.json trials.json src public demo-shop docs/diagrams/architecture.png |
  sprite exec -o "$org" -s "$court" --stdin -- bash -c 'mkdir -p ~/perjury && cd ~/perjury && rm -rf src public demo-shop docs && tar -xf -'

if [ -n "${PERJURY_REPOS:-}" ]; then
  url=$(sprite info -o "$org" -s "$court" | awk '/^URL:/ {print $2}')
  node -e 'const [org, repos, url] = process.argv.slice(1); process.stdout.write(JSON.stringify({ org, repos: repos.split(","), url }))' "$org" "$PERJURY_REPOS" "$url" |
    sprite exec -o "$org" -s "$court" --stdin -- bash -c 'cat > ~/perjury/court.json'
fi

sprite exec -o "$org" -s "$court" --no-stdin -- bash -c '
  if sprite-env services get court >/dev/null 2>&1; then
    sprite-env services restart court >/dev/null
  else
    sprite-env services create court --cmd "$(command -v node)" --args src/server.ts --dir /home/sprite/perjury --http-port 8080
  fi
  for i in 1 2 3 4 5 6 7 8; do curl -fs localhost:8080/api/live >/dev/null && echo "court is serving" && exit 0; sleep 1; done
  echo "court is not serving" >&2; tail -n 20 /.sprite/logs/services/court.log >&2; exit 1'
