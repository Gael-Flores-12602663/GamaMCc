#!/usr/bin/env bash
set -euo pipefail
mkdir -p dist/_worker.js
while IFS= read -r -d '' file; do
  case "$file" in
    .*|*/.*|cloudflare/*|*test*|*spec*) continue ;;
    *.html|*.css|*.js|*.svg|*.png|*.webp|*.jpg|*.jpeg|*.gif|*.ico|*.woff|*.woff2|*.mp4|robots.txt|sitemap.xml)
      install -D -m 644 "$file" "dist/$file" ;;
  esac
done < <(git ls-files -z)
cp cloudflare/index.js dist/_worker.js/index.js
cp cloudflare/vercel-routes.js dist/_worker.js/vercel-routes.js
cp cloudflare/_routes.json cloudflare/_headers dist/
test -s dist/index.html
