# Local development and Codespaces

## Docker Desktop (Windows / macOS / Linux)

From the repository root, copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`; macOS/Linux: `cp .env.example .env`) and start the development stack, which has one UI container and one API container:

```sh
docker compose up --build
```

Open the public site at <http://localhost:3000>, the integrated back office at
<http://localhost:3001>, the legacy incident UI at <http://localhost:3002>,
the talent tracker at <http://localhost:3003>, and API docs at
<http://localhost:8000/docs>. The single `ui` container hosts all four existing
frontends; the primary website/admin ports match the brief, while the repository's
two additional UIs remain available on 3002 and 3003.
The API should be reached from containerized server-side code via
`http://backend:8000`; the public static site uses same-origin proxy paths.

The `.env.example` key is deliberately a development-only placeholder, sufficient
only to start the local API. Replace it with a private random value before using
local accounts, and never reuse it on a public host. `DATABASE_URL` can stay empty
for local development that does not need the optional Supabase-backed
inventory/incidents database. Do not commit `.env`.

The UI/API source folders are bind-mounted for hot reload, while node modules,
Next caches, and API JSON data use named volumes. To stop the stack, press
`Ctrl+C`; to remove containers but retain data, run `docker compose down`. Use
`docker compose down -v` only if you intentionally want to erase the local
container data.

> The current VS Code workspace may be connected to a remote Linux host. Docker
> Desktop on Windows can only run this Compose project when the repository is
> opened from a Windows-local workspace (or Docker Desktop is otherwise
> explicitly bridged into that remote environment).

## One-command startup

From the repository root, after Codespace setup has finished:

```bash
./start-local.sh
```

The command starts and checks each service, writes logs and process IDs under
`.local-servers/` (ignored by Git), and prints browser URLs. Stop the services with:

```bash
./stop-local.sh
```

The launcher creates `services/api/.env` with a random local `SECRET_KEY` only
when that file is absent. The file is ignored by Git and persists across ordinary
Codespace restarts. It does not alter existing credentials or environment files.

| Service | Port | Path |
|---|---:|---|
| Talent Pipeline | 3000 | `/` |
| Legacy incident redirect | 3001 | `/` |
| People & Operations back office | 3002 | `/` |
| Supplier Directory | 3002 | `/suppliers` |
| Integrated Incident Analysis | 3002 | `/incidents` |
| Nexova API | 8000 | `/docs` |
| Public website | 8080 | `/` |

In Codespaces, use the URLs printed by the launcher or the VS Code **Ports** panel.
Ports are configured for forwarding in `.devcontainer/devcontainer.json`.

## Codespace rebuild setup

The devcontainer features provide Node.js 22, Python 3.12, and `uv`. Its post-create
script installs the locked API environment with `uv sync --locked` and uses each
frontend's npm lockfile with `npm ci`. A rebuild runs that setup; after it completes,
run `./start-local.sh` to start the actual servers. If the setup exits early, check
its Codespaces creation log and fix the reported missing runtime or dependency
before launching.

## Troubleshooting

- If the launcher says `npm` or `uv` is missing, wait for the Codespace rebuild and
  post-create setup to finish, then open a **new terminal** and check `npm --version`
  and `uv --version`.
- If frontend dependencies are missing, run `npm ci` inside the named `uis/...`
  directory after Node/npm are available.
- If the API fails, inspect `.local-servers/api.log`; if an app fails, inspect its
  corresponding `.local-servers/<service>.log`.
- If a port is already in use by a process not started by the launcher, stop that
  process or close its existing service before launching again.
- If a forwarded link is unavailable, confirm its port is visible in the Ports
  panel and marked **Forwarded**.
- This launcher is for a Linux Codespace/local Linux shell with Bash, `setsid`,
  `curl`, `openssl`, Node/npm, and `uv`. It does not keep services running after a
  Codespace is stopped or suspended; rerun it when you resume the Codespace.
