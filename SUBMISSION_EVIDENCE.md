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
`/backoffice/`, and `/openapi.json` on `127.0.0.1:8080`. See
[`screenshots/container-stack-local.txt`](screenshots/container-stack-local.txt)
for the captured `docker compose ps` output. The protected inventory endpoint
returned the expected `401` without credentials. Temporary validation-only
environment variables were used; these are not production credentials.

## VPS / public PR evidence

Not captured yet. Read-only SSH checks for the `deploy@206.189.184.89` account
failed with `Permission denied (publickey,password)`. Opening an SSH session in
VS Code does not automatically make its authentication available to this
workspace's PowerShell SSH client. Therefore this document does not claim that
Docker was installed, that the stack is running on the VPS, or that a VPS
screenshot exists. Add actual `docker compose ps` output over SSH and a
screenshot only after successful authorized deployment.

The GitHub feature branch is pushed. GitHub requires an authenticated session to
create the PR; the browser is currently redirected to its sign-in page. Open the
compare/new-pull-request link in an authenticated GitHub session and include this
evidence file and the VPS evidence once collected.