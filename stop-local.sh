#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT_DIR/.local-servers"

if [[ ! -d "$RUN_DIR" ]]; then
  printf 'No local Nexova service records found.\n'
  exit 0
fi

for pid_file in "$RUN_DIR"/*.pid; do
  [[ -f "$pid_file" ]] || continue
  name="$(basename "$pid_file" .pid)"
  pid="$(<"$pid_file")"
  if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null; then
    kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
    printf 'Stopped %s (pid %s)\n' "$name" "$pid"
  else
    printf '%s was already stopped.\n' "$name"
  fi
  rm -f "$pid_file"
done
