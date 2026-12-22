# Run the project with Docker Desktop (Windows)

This Compose setup runs the public website and the Vite incident backoffice
(`uis/backoffice`) together in one UI container, plus the FastAPI backend in a
separate container. The distinct Next.js People & Operations application in
`uis/application` is not part of this ticket's UI container. Run these commands
in PowerShell from the repository root.

## 1. Check the branch and preserve current work

The containerization work is already on `feature/infra-40-containerization`.
The Docker-related files currently include local, uncommitted changes; keep
working on this branch and don't switch/reset it before saving or reviewing
those changes.

```powershell
git status --short --branch
```

## 2. Start Docker Desktop

Install Docker Desktop for Windows if it isn't installed. Start it and wait
until its status says **Engine running**. Use the Linux container engine (the
usual WSL 2 backend). In a new PowerShell window, verify the CLI is available:

```powershell
docker version
docker compose version
```

Both commands should show client/server or Compose version information. If the
Docker command is not found, restart the terminal after installing Docker
Desktop and ensure its CLI is on `PATH`. If the client works but cannot connect
to the server, wait for Docker Desktop to finish starting before continuing.

## 3. Create the local environment file

Compose reads the API signing key from a root-level `.env` file. The `.env`
file is ignored by Git; do not commit it or share its contents. The example is
only a template; Compose requires a real random `SECRET_KEY`.

If you do not already have a `.env`, copy the example and replace its placeholder
with a newly generated key. This block only creates/updates a missing `.env`; it
leaves an existing file untouched:

```powershell
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
  $bytes = New-Object byte[] 48
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $secret = [Convert]::ToBase64String($bytes)
  (Get-Content .env) -replace '^SECRET_KEY=.*$', "SECRET_KEY=$secret" |
    Set-Content -Encoding ASCII .env
}
```

If `.env` already exists, preserve it. Check that it has a `SECRET_KEY` value at
least 32 characters long without printing the value:

```powershell
$line = Get-Content .env | Where-Object { $_ -match '^SECRET_KEY=' } | Select-Object -First 1
if (-not $line -or $line.Substring('SECRET_KEY='.Length).Length -lt 32) {
  throw 'Set SECRET_KEY in .env to a random value of at least 32 characters.'
}
```

The optional email and database settings in the example can remain placeholders
or blank for a local container smoke test. Password-reset email delivery needs
valid email-provider configuration and is not required to start the stack.

## 4. Validate and start the stack

```powershell
docker compose config --quiet
docker compose up --build
```

The first build downloads base images and dependencies, so it can take a while.
Leave this terminal running. In Docker Desktop, open **Containers** and check
that `backend` is healthy and `ui` is running. Or use a second PowerShell window:

```powershell
docker compose ps
docker compose logs --tail 100 backend ui
```

Open these local URLs:

- Public website: <http://localhost:3000>
- Internal back office: <http://localhost:3001>
- API documentation: <http://localhost:8000/docs>
- Vite backoffice API paths are proxied internally to `http://backend:8000`
  on the Compose network. Static-site browser forms use the host-published API
  at port 8000 by default; production should configure their public API origin.

Published container ports bind to `127.0.0.1` by default. This keeps the
development servers off the public internet on a VPS; a host-level HTTPS proxy
can still reach them. Do not change the bind address to `0.0.0.0` on a public
server unless you intentionally want those ports reachable from the internet.

The API is exposed for local development; don't treat this Compose configuration
as a production deployment. The frontend uses the Compose-only hostname
`backend` to reach the API internally.

## 5. Stop the stack

Press **Ctrl+C** in the `up` terminal, then run:

```powershell
docker compose down
```

This stops and removes the containers but preserves the named `backend_data`
volume. To intentionally reset the local persisted data as well, use
`docker compose down --volumes`; this deletes the database volume.

## Troubleshooting

- **`env file ... .env not found`:** complete step 3 in the repository root.
- **Backend unhealthy:** run `docker compose logs --tail 200 backend`. Check that
  the `.env` key is present and at least 32 characters, and that the image build
  completed. The UI waits for the backend health check.
- **Port already allocated:** stop the other service using ports 3000, 3001, or
  8000, or change the host-side port in `docker-compose.yml`.
- **Build/network failure:** Docker needs registry access to download its base
  images and packages. Retry after connectivity is restored.
- **Bind-mount or engine errors:** confirm Docker Desktop is running with the
  WSL 2/Linux engine, then retry `docker compose up --build`.

## VPS deployment status

Production deployment has not been performed. Before changing a VPS, identify
its provider, public IP/hostname, Linux distribution, SSH port, existing
services/reverse proxy, and intended domain/HTTPS routing. Find these in the
provider dashboard under the VPS/compute instance details; do not put a root
password, SSH private key, or LLM/API key in this repository or chat. An LLM
API key is not VPS login information. For production, use a dedicated deploy
account with SSH keys, keep the production `.env` only on the VPS, and put the
stack behind the existing HTTPS reverse proxy rather than exposing development
ports directly. Website browser API settings must use the public API origin,
not the Docker-only hostname `backend`.
