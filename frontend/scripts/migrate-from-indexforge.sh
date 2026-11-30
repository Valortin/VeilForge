#!/usr/bin/env bash
# Run once from indexforge/frontend in Git Bash.
# Back up your working tree or commit first; only old files are removed.
set -euo pipefail
rm -rf src/app/api/indices
rm -f src/lib/sosovalue.ts src/components/indexforge-app.tsx public/indexforge-logo.png
rm -rf .next
echo "Removed obsolete SoSoValue/IndexForge files. Now run: npm install && npm run dev"
