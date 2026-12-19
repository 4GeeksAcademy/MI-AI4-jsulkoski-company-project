# Nexova FastAPI backend

One API serves authentication, users/profiles, suppliers, incident analysis,
centralized incident management, and inventory management. Authentication/users/profiles
and suppliers remain in separate TinyDB files; incidents and inventory are persisted
separately with SQLModel in Supabase PostgreSQL. No user records are copied to Supabase.
The original submission READMEs are archived in `docs/integration/submissions/`.

## Setup

Python 3.12+ and uv:

```sh
cd services/api
# Copy .env.example to .env and replace SECRET_KEY with a random secret.
# Add DATABASE_URL=<Supabase PostgreSQL connection URI> for incidents and inventory.
uv sync --locked
uv run seed
uv run uvicorn api.main:app --reload
```

Keep `.env` out of source control. `SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` configure JWT signing and expiry. `DATABASE_PATH` selects the local TinyDB JSON file; do not use the same file for business data. `RESEND_API_KEY` configures application email delivery; optionally set `RESEND_FROM_EMAIL` and `RESEND_TO_EMAIL`. The app checks `services/api/.env` and then the repository-root `.env`; environment variables override both. Do not use session or cookie authentication.

The public `POST /applications` endpoint sends the applicant's form fields and CV attachment to the configured recruiting inbox. The Resend key stays on the API server. The default sender `onboarding@resend.dev` is for testing; verify a sending domain and configure `RESEND_FROM_EMAIL` before production. The static website calls `http://127.0.0.1:8000` by default; set `window.NEXOVA_API_URL` before `js/validation.js` to change the backend URL.

Open `http://127.0.0.1:8000/docs` to explore the API. Register with `POST /users`, authorize via the `OAuth2PasswordBearer` button using the user's email and password, then call protected routes. OAuth2's password flow sends the email as the form `username` field to `POST /auth/login`.

## Routes

- `POST /users` — register (role always defaults to `user`); accepts optional name, phone, and address for the linked profile.
- `GET /users`, `GET /users/{user_id}` — authenticated user listing and self lookup; a user may look up another user only as an admin.
- `PUT /users/{user_id}` — update own email/password; role changes require admin. Admins can update other users.
- `DELETE /users/{user_id}` — users may delete their own account; only admins may delete another user. Deletion also removes the linked profile.
- `POST /auth/login` — validate credentials and return a signed JWT.
- `POST /auth/forgot-password`, `POST /auth/reset-password` — email a 30-minute, single-use reset link and complete the reset.
- `POST /auth/change-password` — authenticated password change; requires the current password.
- `GET /auth/me` — authenticated email, role, and linked profile.
- `GET /profiles/me`, `PUT /profiles/me` — authenticated user's profile.
- `GET /health`, `GET /system/status`, `GET /system/identity` — protected system endpoints.
- `GET /profiles/me`, `PUT /profiles/me`, user-management routes other than `POST /users`, and `/auth/me` and `/auth/change-password` — protected by the same JWT dependency. Protected routers apply authentication at router level so new endpoints added to those routers are protected by default.

Supplier and incident-manager routers require the same bearer token as other internal business routes. Public entry points such as `POST /users`, login/password-recovery routes, and `POST /applications` remain unauthenticated by design.

## Inventory milestone (Nexova)

Inventory extends this same FastAPI service and keeps its two persistence responsibilities separate: TinyDB continues to store users/authentication, while SQLModel stores assets and their inbound/outbound history in Supabase PostgreSQL. Set `DATABASE_URL` to the PostgreSQL URI from your Supabase project's **Connect** screen; inventory routes return 503 when it is not configured. Startup creates the SQLModel tables and inserts the six briefing assets plus initial movement history. `.env` remains local-only and is ignored by Git.

The authenticated `/inventory` router exposes product listing/creation/detail and inbound/outbound/order history. Product stock is calculated from movement sums, not stored. Outbound orders cannot exceed stock; each order records the authenticated TinyDB user ID in `user_uuid`. See the root `BRIEFING.md` for the Nexova entity fields and seed requirements. Tests use isolated in-memory SQLite and do not connect to Supabase.

Passwords are bcrypt hashes using `from passlib.hash import bcrypt` from the requested libpass compatibility package; plain-text passwords are never persisted or returned.

### Password recovery safeguards

`POST /auth/forgot-password` uses the same generic response for registered, unknown, and rate-limited addresses. Requests are limited to **3 per normalized email address per rolling hour**. The limiter stores only an HMAC of the normalized email and request timestamps in the `password_reset_requests` TinyDB table, and its state persists across application restarts. The reset audit trail is stored in `password_reset_audit`; each valid reset attempt is recorded with a UTC timestamp, the outcome (`succeeded` or `rejected`), and the request's direct client IP (`Request.client.host`). Forwarded-IP headers are not trusted by this endpoint.

Password reset delivery uses the repository-root `.env` variables `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (defaults to `onboarding@resend.dev`), and `RESET_PASSWORD_URL` (defaults to `http://127.0.0.1:8080/reset-password/`). `RESEND_TO_EMAIL` is used for recruiting application mail and does not affect password reset delivery, which goes to the account's email. The generic forgot-password response is returned even when email delivery is unconfigured or fails. Configure a verified Resend sender domain and a public HTTPS `RESET_PASSWORD_URL` for deployment.

## Tests

```bash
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
- `/api/incidents`: authenticated incident registration, filtered listing, detail, summary, and status lifecycle operations backed by SQLModel. `DATABASE_URL` is required; rows are shared across authorized users. Status transitions are open → in progress/discarded and in progress → resolved/discarded; resolved and discarded are final.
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

Incident-analysis metrics are held separately per user in memory, capped at 256 users.
A restart or cache eviction clears results; use one API worker for this scaffold.
No uploaded CSV or customer email is persisted by this cache. Durable multi-worker
result storage is follow-up work. Auth and supplier TinyDB also assume a single
process for this scaffold.

Centralized incident records are durable SQLModel rows in the same configured
`DATABASE_URL` database. The historical importer is safe to rerun because it keeps
CSV ticket identifiers in a separate private idempotency ledger rather than on the
incident records. Run `uv run python ../../scripts/seed_incidents.py` from
`services/api` after configuring `DATABASE_URL`; use the optional CSV path to seed
another validated file. Invalid rows are reported and skipped. The supplied CSV
validates to 96 rows: 33 open, 51 resolved, and 12 discarded; category totals are
49 technical failures, 35 process errors, and 12 client complaints.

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
