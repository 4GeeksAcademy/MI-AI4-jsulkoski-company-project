# Nexova FastAPI backend

One API serves authentication, users/profiles, suppliers, incident analysis, and
inventory management. Authentication/users/profiles and suppliers remain in
separate TinyDB files; Nexova inventory is persisted separately with SQLModel in
Supabase PostgreSQL. No user records are copied to Supabase.
The original submission READMEs are archived in `docs/integration/submissions/`.

## Setup

Python 3.12+ and uv:

```sh
cd services/api
# Copy .env.example to .env and replace SECRET_KEY with a random secret.
# Add DATABASE_URL=<Supabase PostgreSQL connection URI> for inventory.
uv sync --locked
uv run seed
uv run uvicorn api.main:app --reload
uv run pytest
```

From the repository root, an alternative is `python -m pip install -e ./services/api`
and `python -m uvicorn services.api.main:app --reload`. The old `main:app` launch
from services/api also re-exports the same app. `uv run api` starts it on port 8000.
`pyproject.toml` and `uv.lock` are authoritative; the requirements file is a root-level
compatibility installer for the original setup script.

## Routes and authentication

Register at `POST /users` (role defaults to user); obtain a JWT at `POST /auth/login`
using OAuth2 form fields `username` (email) and `password`. Use Swagger `/docs` or the
sign-in/create-account screens in both business UIs. All business and system
routes require `Authorization: Bearer <token>`. `/docs`, `/redoc` and `/openapi.json`
remain public for exploration and infrastructure probes; they contain no stored records.

- `/auth/me`, `/profiles/me`: identity/profile access and profile update.
- `/users`: authenticated list; detail/update is owner or admin. Only admins can
  change roles or delete other users. Self-deletion remains supported, deletes the
  profile, and invalidates that user's tokens because the user no longer exists.
- `/suppliers`: register/list; `?country=Spain`, `?category=ats_software` and the
  original `product_category` alias work. Detail/delete at `/{id}`; rate/status
  updates at `/{id}/rate` and `/{id}/status`. Existing validation rules are retained.
- `POST /api/incidents/analyze`: upload a UTF-8 CSV, maximum 5 MiB.
- `GET /api/incidents/results/export`: download the caller's latest result as CSV.
- `/health`, `/`, `/system/status`, `/system/identity`, `/api/health`: authenticated
  health/identity routes. `/api/health` reports whether the caller has a cached analysis.
- `/inventory/products`: list/create inventory assets; GET responses include
  computed `current_stock` (entries minus exits), which is never persisted.
- `/inventory/products/{id}`: read one asset and its computed stock.
- `/inventory/orders/inbound` and `/inventory/orders/outbound`: record receipts,
  allocations, or consumption. Outbound orders are rejected with HTTP 400 if they
  exceed stock; allocations require `assigned_to`, while consumption requires null.
- `/inventory/orders`: list inbound and outbound history with the related asset,
  SKU, and TinyDB user UUID. All inventory routes require a valid bearer token.

## Persistence and configuration

Auth users/profiles use TinyDB at `DATABASE_PATH` (default `data/auth.json`). Suppliers
use a separate TinyDB file at `SUPPLIER_DB_PATH` (default the student's existing
`services/api/suppliers.json`). Relative paths resolve from services/api. Startup
and the `seed` command insert only missing briefing supplier names. Tests isolate
both databases in temporary directories and do not change the committed seed data.

Incident metrics are held separately per user in memory, capped at 256 users.
A restart or cache eviction clears results; use one API worker for this scaffold.
No uploaded CSV or customer email is persisted by this cache. Durable multi-worker
result storage is follow-up work. Auth and supplier TinyDB also assume a single
process for this scaffold.

Configure `SECRET_KEY` (at least 32 random characters), `ACCESS_TOKEN_EXPIRE_MINUTES`,
`ALGORITHM`, and `CORS_ORIGINS`. API/root .env files are supported; process environment
wins. `CORS_ORIGINS` is a comma-separated allowlist. Do not use one database file for
both auth and supplier data. See `docs/integration/reconciliation.md` for validation
results, retained contracts and known limitations.

`DATABASE_URL` is optional for the rest of the API but required to use inventory
endpoints. On startup, configured inventory storage creates the SQLModel tables and
inserts the six briefing assets plus initial entry/exit history if those tables are
empty. Keep the URL private and never commit `.env` files. Inventory tests override
the database dependency with isolated in-memory SQLite and do not connect to Supabase.

Password recovery emails link to `RESET_PASSWORD_URL` (default `http://127.0.0.1:3002/reset-password`), the reset form hosted by the integrated back office. Set this variable to the public HTTPS URL of the back-office `/reset-password` route in deployed environments.
