#!/bin/sh
set -eu

cd /workspace

# Match the containerization brief for the primary apps: public site 3000 and
# integrated back office 3001. Preserve the two additional apps on 3002/3003.
children=""
start() {
  name="$1"
  shift
  echo "Starting ${name}: $*"
  "$@" &
  children="$children $!"
}

start "Public Website" npm run container:dev --prefix website
start "People & Operations Backoffice" sh -c 'cd /workspace/application && ./node_modules/.bin/next dev --hostname 0.0.0.0 --port 3001'
start "Incident Backoffice" npm run dev --prefix backoffice -- --host 0.0.0.0 --port 3002
start "Talent Pipeline Tracker" npm run dev --prefix talent-pipeline-tracker -- --hostname 0.0.0.0 --port 3003

# Stop the full group if any foreground lifecycle signal reaches this script.
trap 'kill $children 2>/dev/null || true; exit 0' INT TERM
while :; do
  for child in $children; do
    if ! kill -0 "$child" 2>/dev/null; then
      echo "A UI process exited; stopping the container."
      kill $children 2>/dev/null || true
      exit 1
    fi
  done
  sleep 2
done
