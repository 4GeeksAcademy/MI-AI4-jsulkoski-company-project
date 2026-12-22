# Private VPS deployment (class project)

This is a private preview, not a public production launch. It uses a non-root
`deploy` account, production images (no source bind mounts or hot reload), a
Caddy reverse proxy, and loopback-only port publishing. No domain is needed.
Reach it from a workstation with an SSH local forward; do not expose the app or
proxy ports to the public internet.

## 1. Prepare the VPS account and Docker

Use the provider console or the current administrator session for the one-time
setup. First check resources (`free -h; df -h /`) and keep the current SSH port
reachable. The target project VPS was observed with about 957 MiB RAM, only 66
MiB available, and 2 GiB swap with about 1.7 GiB used. Docker builds and this
four-service runtime should not be started in that state. Arrange at least a 2
GiB VPS (more memory is preferable) or another suitably sized host before
continuing. Do not try to compensate by turning on extra swap or blindly
building under memory pressure. Do not reboot or enable UFW as part of this
procedure. Add your authorized public SSH key to the `deploy` account using the
provider's trusted console/credential channel; never paste private keys into
chat or the repo.

Install Docker Engine and the Compose plugin using Docker's official Ubuntu
repository instructions for the VPS's Ubuntu release. Create a dedicated
unprivileged account and grant it Docker access (Docker group membership is
effectively root-equivalent, so use this account only for deployment):

```sh
sudo adduser --disabled-password --gecos '' deploy
sudo usermod -aG docker deploy
```

Ensure `deploy` can log in with its own authorized SSH key before continuing.
Then connect as `deploy` and verify:

```sh
id
docker version
docker compose version
```

Do not proceed as root for normal deployment commands.

## 2. Fetch the project and create a VPS-only secret

Run as `deploy`:

```sh
sudo install -d -o deploy -g deploy -m 0750 /opt/nexova
git clone --branch feature/infra-40-containerization --depth 1 \
  https://github.com/4GeeksAcademy/MI-AI4-jsulkoski-company-project.git \
  /opt/nexova/app
cd /opt/nexova/app
umask 077
```

If repository access requires GitHub authentication, configure an approved
deploy key or narrowly-scoped credential on the VPS through a trusted channel;
never put a token in the clone URL or paste secrets into chat.

Create a private `.env` file with a new random signing key. Never copy the
development `.env` from a workstation and never commit this file:

```sh
SECRET_KEY="$(openssl rand -hex 48)"
cat > .env <<EOF
SECRET_KEY=$SECRET_KEY
POSTGRES_PASSWORD=$(openssl rand -hex 32)
POSTGRES_DB=nexova
POSTGRES_USER=nexova
ACCESS_TOKEN_EXPIRE_MINUTES=30
ALGORITHM=HS256
CORS_ORIGINS=http://localhost:8080,http://127.0.0.1:8080
RESEND_API_KEY=
RESEND_FROM_EMAIL=onboarding@resend.dev
RESEND_TO_EMAIL=
RESET_PASSWORD_URL=http://127.0.0.1:8080/reset-password
PREVIEW_PORT=8080
EOF
unset SECRET_KEY
chmod 600 .env
```

The production Compose stack includes a private persistent PostgreSQL database
for inventory/incident SQLModel data. Email delivery is not configured. Auth
and supplier JSON data persist in a separate named Docker volume; protect and
back up both volumes if you create real records.

## 3. Build and start with Compose

Inspect the resolved configuration without printing the `.env` contents, then
build and launch the production stack:

```sh
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

Only Caddy publishes a host port, and it is bound to `127.0.0.1:8080`. The UI
and API are reachable only over the private Compose network. The site is served
at `/`; the backoffice is served at `/backoffice/`.

## 4. Access through an SSH tunnel

From the workstation (not inside the VPS), open a terminal and keep this
connection running:

```sh
ssh -N -L 8080:127.0.0.1:8080 deploy@206.189.184.89
```

Then browse to <http://localhost:8080> or <http://localhost:8080/backoffice/>.
The HTTP hop is local to the workstation/VPS; SSH encrypts the network tunnel.
Do not share the tunnel URL as a public link.

## 5. Troubleshoot by layers

Run these as `deploy`, in order:

```sh
# Host and daemon
id; docker info >/dev/null && echo docker-daemon-ok
df -h /; free -h

# Compose/build and container health
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs --tail 100 backend ui caddy

# App services from inside their network namespace
docker compose -f docker-compose.prod.yml exec -T backend \
  python -c 'import urllib.request; print(urllib.request.urlopen("http://127.0.0.1:8000/openapi.json").status)'
docker compose -f docker-compose.prod.yml exec -T ui \
  node -e 'Promise.all([fetch("http://127.0.0.1:3000/"),fetch("http://127.0.0.1:3001/")]).then(rs=>console.log(rs.map(r=>r.status)))'

# Proxy and host loopback listener
docker compose -f docker-compose.prod.yml exec -T caddy \
  wget -qO- http://ui:3000/ >/dev/null && echo caddy-to-ui-network-ok
curl -fsS http://127.0.0.1:8080/ >/dev/null && echo host-to-proxy-ok
curl -fsS http://127.0.0.1:8080/backoffice/ >/dev/null && echo backoffice-route-ok
```

If the host check works but the SSH-tunneled browser does not, verify the tunnel
command and local port availability. If a container is unhealthy, inspect its
logs before restarting. Do not delete volumes (`down -v`), seed a live database,
change firewall rules, or reboot the VPS to troubleshoot this demo.

## Stop / update

```sh
cd /opt/nexova/app
docker compose -f docker-compose.prod.yml down
```

This preserves the data volume. To update after a reviewed push, fetch the
intended branch, inspect the commit, then rebuild with `up -d --build`. Avoid
blind `git pull` in a production checkout.

## HTTPS later

A domain is not required for this private class preview. If a public HTTPS demo
is later required, first obtain a domain and point its DNS at the VPS, then
explicitly plan Caddy's public listener, firewall rules, CORS origins, password
reset URL, HTTPS, and authentication/data protections. This private configuration
intentionally does not do that.