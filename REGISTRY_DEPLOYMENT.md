# Deploying prebuilt images to the VPS

This approach builds the project images on a development machine or CI, then
lets the VPS pull them. It avoids compiling the images on the VPS, but it does
not reduce the memory needed while the services run. The VPS was last measured
at about 957 MiB RAM with only 56 MiB available, so do not start the full stack
until its RAM capacity is addressed or an instructor/provider confirms the
server is suitable.

## Files

- `docker-compose.prod.yml` builds and tags the two project images locally
	(combined UI and backend).
- `docker-compose.server.yml` pulls those images and contains no build steps.
- Caddy and PostgreSQL use their published upstream images directly.

## Publish images from Windows PowerShell

Use a Docker Hub namespace you control. Do not put an access token in a command,
file, or chat. Sign in interactively with `docker login` and enter the token at
Docker's prompt.

```powershell
$env:REGISTRY_PREFIX = "YOUR_DOCKERHUB_USERNAME"
$env:IMAGE_TAG = "v1"
docker login --username YOUR_DOCKERHUB_USERNAME
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml push
```

The build file requires the regular project `.env` values for validation. Keep
that file private and do not copy workstation secrets to the VPS. The images
are tagged `YOUR_DOCKERHUB_USERNAME/nexova-ui:v1`,
`YOUR_DOCKERHUB_USERNAME/nexova-backend:v1`.

The VPS must be able to authenticate to Docker Hub if the repositories are
private. Prefer a read-only token for VPS pulls. Public images do not require
registry login on the VPS.

## On the VPS

Put `docker-compose.server.yml` (named `docker-compose.yml` if desired) and the
`Caddyfile` in the deployment directory. Create a private VPS-only `.env` with
the image settings and strong, unique app/database secrets. Do not paste secret
values into chat or commit `.env`.

```dotenv
REGISTRY_PREFIX=YOUR_DOCKERHUB_USERNAME
IMAGE_TAG=v1
PREVIEW_PORT=8080
# Add SECRET_KEY, POSTGRES_PASSWORD, and any other environment values required
# by docker-compose.server.yml. Generate fresh values for this VPS.
```

Then, as the deployment account:

```sh
docker compose -f docker-compose.server.yml config --quiet
docker compose -f docker-compose.server.yml pull
docker compose -f docker-compose.server.yml up -d
docker compose -f docker-compose.server.yml ps
```

Keep the existing loopback-only port bindings. Access the private preview using
an SSH tunnel as documented in `VPS_DEPLOYMENT.md`. Do not run `down -v`; that
would delete persistent project data.

## Architecture note

Build for the VPS architecture. The earlier host information did not include
`uname -m`, so do not force `linux/amd64` until that is checked. Docker's normal
build output can be built for a matching platform using `--platform` if needed.

## Resource note

Prebuilt images reduce the VPS's build-time memory demand only. The full stack
still runs one combined website/Next.js UI service, API, PostgreSQL, and Caddy. Check
that the VPS has adequate RAM before starting it; more swap is not equivalent
to physical RAM.