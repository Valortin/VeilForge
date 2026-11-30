#!/usr/bin/env bash
# Run from the VeilForge frontend directory after backing up or committing.
set -euo pipefail
if [[ ! -f package.json ]] || [[ ! -f src/components/veilforge-app.tsx ]]; then
  echo "Run this inside veilforge/frontend" >&2
  exit 1
fi
backup="../veilforge-legacy-backup-$(date +%Y%m%d-%H%M%S)"
legacy=(
  "src/components/indexforge-app.tsx"
  "src/app/api/indices"
  "src/lib/sosovalue.ts"
  "src/components/ui"
  "src/lib/utils.ts"
  "public/indexforge-logo.png"
)
count=0
for old in "${legacy[@]}"; do
  if [[ -e "$old" ]]; then
    mkdir -p "$backup/$(dirname "$old")"
    mv "$old" "$backup/$old"
    echo "Archived $old"
    ((count+=1))
  fi
done
rm -rf .next
if [[ $count -gt 0 ]]; then
  echo "Archived $count old items outside the frontend folder: $backup"
else
  echo "No obsolete IndexForge files found."
fi
echo 'Run: npm run typecheck && npm run lint && npm run build'
