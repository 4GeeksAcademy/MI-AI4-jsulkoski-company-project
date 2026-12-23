# Containerization submission evidence

## Local production smoke test

The corrected production Compose stack was built and launched locally with an
isolated Compose project name and loopback preview port `18080`. The UI image is
one service containing both the static public website on port `3000` and the
integrated Next.js backoffice on port `3001` (mounted at `/backoffice/` by
Caddy). The backend and UI images built successfully. Browser checks confirmed
the website at `http://127.0.0.1:18080/` and the Next.js sign-in page at
`http://127.0.0.1:18080/backoffice/`. The backoffice page rendered the sign-in
form. This is a visual smoke check only; local Compose `ps` output and complete
asset/API status checks have not been captured in this revision. Temporary
validation-only secrets were used locally and were not production credentials.

The previously captured `screenshots/container-stack-local.txt` and HTML summary
predate these changes; they do not prove the corrected topology and must not be
used as current evidence. Capture fresh `docker compose ps` and HTTP checks after
the corrected run, and retain direct output or screenshots.

## VPS deployment status

Deployed on 2026-12-23 to the Ubuntu 22.04.5 LTS VPS `bc-vps-446`
(`206.189.184.89`) using the pull-only server Compose stack and the published
images `jsulkoski/nexova-ui:v1` and `jsulkoski/nexova-backend:v1`. The VPS
`docker compose ps` output showed PostgreSQL and the backend healthy, the
combined UI healthy, and Caddy running. Direct HTTP checks from the VPS
returned 200 for the public website and 200 for `/backoffice/` after following
the app's canonical redirect. Caddy's explicit backoffice slash redirect was
removed to resolve the initial redirect loop; the workspace `Caddyfile`
reflects that correction.

The preview port is bound to `127.0.0.1:8080` on the VPS, so this is a
private-loopback deployment, not a publicly exposed website. Use an SSH tunnel
for browser access. The VPS has only about 957 MiB RAM and had limited free
memory before deployment; successful startup and health checks are verified,
but long-term stability on this host is not guaranteed.

Production secrets were generated on the VPS and stored in `/root/.env` with
restricted permissions. Secret values are intentionally omitted from this
evidence.

## Required final proof

The genuine VPS `docker compose ps` output showed PostgreSQL and the backend
healthy, the combined UI healthy, and Caddy running. Direct VPS HTTP checks
returned 200 for the website and 200 for `/backoffice/` after following its
canonical redirect. The deployment is loopback-only on port 8080; browser
access requires an SSH tunnel.