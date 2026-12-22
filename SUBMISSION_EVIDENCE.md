# Containerization submission evidence

## Local development stack

Verified on Windows with Docker Desktop and the feature branch before the
production artifacts were committed:

```text
NAME                                         SERVICE   STATUS                       PORTS
mi-ai4-jsulkoski-company-project-backend-1   backend   Up (healthy)                 127.0.0.1:8000->8000/tcp
mi-ai4-jsulkoski-company-project-ui-1        ui        Up                            127.0.0.1:3000-3001->3000-3001/tcp
```

HTTP smoke checks returned `200` for website `http://localhost:3000/`,
backoffice `http://localhost:3001/`, and API docs `http://localhost:8000/docs`.

The production Compose configuration was also locally built and launched for
smoke testing. At evidence capture time, PostgreSQL, backend, and UI
healthchecks passed; the private Caddy listener returned `200` at `/`,
`/backoffice/`, and `/openapi.json` on `127.0.0.1:8080`. The image
[`screenshots/container-stack-local-docker-compose.png`](screenshots/container-stack-local-docker-compose.png)
is a rendered summary page based on the saved Compose output; it is **not** a
direct screenshot of a terminal. The underlying `docker compose ps` output is in
[`screenshots/container-stack-local.txt`](screenshots/container-stack-local.txt).
The protected inventory endpoint
returned the expected `401` without credentials. Temporary validation-only
environment variables were used; these are not production credentials.

## VPS deployment limitation

**The VPS deployment and VPS screenshot are not complete.** The VPS was
identified as Ubuntu 22.04 (`bc-vps-446`) with approximately 957 MiB total RAM,
only 66 MiB available at the initial check, 2 GiB swap with about 1.7 GiB used,
and 13 GiB free disk. Docker and the Compose plugin were not installed. The
`deploy` Linux account was created, but the production stack was not started.

The project images have a multi-service build and the stack includes PostgreSQL,
FastAPI, Node static UI, and Caddy. Building and running this on the observed
1 GiB VPS while swap was nearly exhausted risked making the host unresponsive.
The account owner reported no access to the DigitalOcean control panel to resize
the server. No memory upgrade or alternative VPS was authorized or available in
this task, so we stopped before installing Docker or launching the stack. This is
a documented infrastructure/resource limitation, **not successful deployment**.

Do not report VPS health, public availability, or VPS `docker compose ps` proof.
To complete this requirement later, arrange a VPS with more memory (recommended
at least 2 GiB for this build; more comfortable headroom is preferable), install
Docker/Compose, configure authorized non-root deploy access, deploy using
[`VPS_DEPLOYMENT.md`](VPS_DEPLOYMENT.md), verify services/routes, then attach
genuine VPS output and screenshots.

## PR

The feature branch is pushed and PR #21 is open. Local production Compose output
is captured in [`screenshots/container-stack-local.txt`](screenshots/container-stack-local.txt).
The required VPS proof is explicitly outstanding, as described above.