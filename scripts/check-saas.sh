#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build:auth
node_modules/.bin/playwright test --config playwright.saas.config.ts pwa.spec web-capture.spec save.spec
dist=$(mktemp -d)
trap 'rm -rf -- "$dist"' EXIT
node_modules/.bin/vite build apps/auth --mode emulator --outDir "$dist"
RECALL_TEST_DIST="$dist" node_modules/.bin/playwright test --config playwright.saas.config.ts account.spec firestore.spec
