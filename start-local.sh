#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT_DIR/.local-servers"

# Codespaces can sometimes resume in a recovery container where the devcontainer
# feature paths are absent. Reuse the user-local npm/uv tools and VS Code's Node.
export PATH="$HOME/.local/bin:$PATH"
if ! command -v node >/dev/null 2>&1 && [[ -d /vscode/bin/linux-alpine ]]; then
  for candidate in /vscode/bin/linux-alpine/*/node; do
    if [[ -x "$candidate" ]]; then
      export PATH="$(dirname "$candidate"):$PATH"
      break
    fi
  done
fi

fail() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

for tool in npm uv curl setsid; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool is missing. Rebuild the Codespace and wait for post-create setup to finish."
done

for app in uis/talent-pipeline-tracker uis/application uis/backoffice uis/website; do
  [[ -x "$ROOT_DIR/$app/node_modules/.bin/next" || -x "$ROOT_DIR/$app/node_modules/.bin/vite" || -x "$ROOT_DIR/$app/node_modules/.bin/serve" ]] || fail "Dependencies for $app are missing. Run: (cd '$ROOT_DIR/$app' && npm ci)"
done
[[ -f "$ROOT_DIR/services/api/uv.lock" ]] || fail "services/api/uv.lock is missing."

mkdir -p "$RUN_DIR"

# The API requires a local signing key. Keep it out of Git and stable between starts.
if [[ ! -f "$ROOT_DIR/services/api/.env" ]]; then
  if command -v openssl >/dev/null 2>&1; then
    secret="$(openssl rand -hex 32)"
  else
    secret="$(python -c 'import secrets; print(secrets.token_hex(32))')" || fail "Python is required to create services/api/.env."
  fi
  (umask 077; printf 'SECRET_KEY=%s\n' "$secret" > "$ROOT_DIR/services/api/.env")
  printf 'Created a local API signing key in services/api/.env (ignored by Git).\n'
fi

port_responds() {
  curl --max-time 2 -sS -o /dev/null "http://127.0.0.1:$1" >/dev/null 2>&1
}

start_service() {
  local name="$1" port="$2" workdir="$3"
  shift 3
  local pid_file="$RUN_DIR/$name.pid" log_file="$RUN_DIR/$name.log"

  if port_responds "$port"; then
    printf '%-22s already responding on %s\n' "$name" "$port"
    return
  fi

  if [[ -f "$pid_file" ]]; then
    local old_pid
    old_pid="$(<"$pid_file")"
    kill -- "-$old_pid" 2>/dev/null || true
    rm -f "$pid_file"
  fi

  (cd "$workdir" && setsid "$@" > "$log_file" 2>&1) &
  local pid=$!
  printf '%s\n' "$pid" > "$pid_file"
  printf 'Starting %-17s port %s (log: .local-servers/%s.log)\n' "$name" "$port" "$name"
}

wait_for_service() {
  local name="$1" port="$2" pid_file="$RUN_DIR/$1.pid" log_file="$RUN_DIR/$1.log"
  for _ in $(seq 1 45); do
    if port_responds "$port"; then
      printf 'Ready: %-25s http://127.0.0.1:%s\n' "$name" "$port"
      return
    fi
    if [[ -f "$pid_file" ]] && ! kill -0 "$(<"$pid_file")" 2>/dev/null; then
      printf '\n%s failed to start. Recent log output:\n' "$name" >&2
      tail -n 40 "$log_file" >&2 2>/dev/null || true
      exit 1
    fi
    sleep 1
  done
  printf '\nTimed out waiting for %s on port %s. Recent log output:\n' "$name" "$port" >&2
  tail -n 40 "$log_file" >&2 2>/dev/null || true
  exit 1
}

printf 'Starting Nexova local services...\n'
start_service api 8000 "$ROOT_DIR" uv run --project "$ROOT_DIR/services/api" --locked uvicorn api.main:app --app-dir "$ROOT_DIR/services/api/src" --host 0.0.0.0 --port 8000
start_service talent-pipeline 3000 "$ROOT_DIR/uis/talent-pipeline-tracker" npm run dev -- --hostname 0.0.0.0 --port 3000
start_service legacy-incidents 3001 "$ROOT_DIR/uis/backoffice" npm run dev -- --host 0.0.0.0 --port 3001
start_service backoffice 3002 "$ROOT_DIR/uis/application" npm run dev -- --hostname 0.0.0.0
start_service website 8080 "$ROOT_DIR/uis/website" npm run dev

wait_for_service API 8000
wait_for_service 'Talent Pipeline' 3000
wait_for_service 'Legacy incident redirect' 3001
wait_for_service Backoffice 3002
wait_for_service Website 8080

printf '\nAll services are responding.\n'
if [[ -n "${CODESPACE_NAME:-}" ]]; then
  domain="${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
  host="$CODESPACE_NAME"
  printf '\nCodespaces links (open forwarded ports if prompted):\n'
  printf '  Public website:       https://%s-8080.%s/\n' "$host" "$domain"
  printf '  Talent Pipeline:      https://%s-3000.%s/\n' "$host" "$domain"
  printf '  Legacy incident app:  https://%s-3001.%s/\n' "$host" "$domain"
  printf '  Back-office overview: https://%s-3002.%s/\n' "$host" "$domain"
  printf '  Supplier Directory:   https://%s-3002.%s/suppliers\n' "$host" "$domain"
  printf '  Incident Analysis:    https://%s-3002.%s/incidents\n' "$host" "$domain"
  printf '  API documentation:    https://%s-8000.%s/docs\n' "$host" "$domain"
else
  printf '\nLocal links:\n'
  printf '  Public website:       http://localhost:8080/\n'
  printf '  Talent Pipeline:      http://localhost:3000/\n'
  printf '  Legacy incident app:  http://localhost:3001/\n'
  printf '  Back-office overview: http://localhost:3002/\n'
  printf '  Supplier Directory:   http://localhost:3002/suppliers\n'
  printf '  Incident Analysis:    http://localhost:3002/incidents\n'
  printf '  API documentation:    http://localhost:8000/docs\n'
fi
printf '\nRun ./stop-local.sh to stop the services. Logs are in .local-servers/.\n'
