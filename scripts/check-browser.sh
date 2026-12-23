#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run extension:build
cargo build --locked -p recall-preview
test_dir=$(mktemp -d)
cleanup() {
  if [[ -n ${vite_pid:-} ]]; then kill "$vite_pid" 2>/dev/null || true; fi
  if [[ -n ${core_pid:-} ]]; then kill "$core_pid" 2>/dev/null || true; fi
  wait 2>/dev/null || true
  rm -rf -- "$test_dir"
}
trap cleanup EXIT
RECALL_DEV_VAULT="$test_dir/vault.sqlite" target/debug/recall-preview >"$test_dir/core.log" 2>&1 &
core_pid=$!
node node_modules/vite/bin/vite.js >"$test_dir/vite.log" 2>&1 &
vite_pid=$!
for _ in $(seq 1 60); do
  if ! kill -0 "$core_pid" "$vite_pid" 2>/dev/null; then cat "$test_dir"/*.log; exit 1; fi
  if curl --silent --fail --max-time 1 --noproxy 127.0.0.1 -H 'content-type: application/json' \
    -d '{"op":"status"}' http://127.0.0.1:5173/api/call >/dev/null; then
    npm run test:e2e -- "$@"
    exit
  fi
  sleep 0.2
done
cat "$test_dir"/*.log
exit 1
