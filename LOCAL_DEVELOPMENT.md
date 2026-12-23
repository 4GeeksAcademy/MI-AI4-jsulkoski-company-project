# Local development and Codespaces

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
| People & Operations back office | 3001 in combined container; 3002 standalone | `/` (standalone) or `/backoffice/` (production behind Caddy) |
| Supplier Directory | 3001 in combined container; 3002 standalone | `/suppliers` (standalone) or `/backoffice/suppliers` (production behind Caddy) |
| Integrated Incident Analysis | 3001 in combined container; 3002 standalone | `/incidents` (standalone) or `/backoffice/incidents` (production behind Caddy) |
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
