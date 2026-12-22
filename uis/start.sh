#!/bin/sh
set -u

# The public website and Vite backoffice run in one UI container with host-mounted source.
cd /app/website
npm run container:dev &
website_pid=$!

cd /app/backoffice
API_INTERNAL_URL="${API_INTERNAL_URL:-http://backend:8000}" \
npm run dev -- --host 0.0.0.0 --port 3001 &
backoffice_pid=$!

cleanup() {
  trap - EXIT INT TERM
  kill "$website_pid" "$backoffice_pid" 2>/dev/null || true
  wait "$website_pid" "$backoffice_pid" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# Stop the container if either process exits so Compose can restart both.
while :; do
  if ! kill -0 "$website_pid" 2>/dev/null; then
    wait "$website_pid"
    status=$?
    exit "$status"
  fi
  if ! kill -0 "$backoffice_pid" 2>/dev/null; then
    wait "$backoffice_pid"
    status=$?
    exit "$status"
  fi
  sleep 1
done