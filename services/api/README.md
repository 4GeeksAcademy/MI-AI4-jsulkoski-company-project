# Nexova FastAPI backend

This backend currently implements stateless JWT authentication and stores authentication data in TinyDB. User and profile records are **not** stored in SQL/PostgreSQL. Future business/inventory records should reference the TinyDB user ID as `user_uuid`.

## Setup

```bash
cd services/api
# Configure SECRET_KEY in services/api/.env or the repository-root .env
uv sync
uv run uvicorn api.main:app --reload
```

Keep `.env` out of source control. `SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` configure JWT signing and expiry. `DATABASE_PATH` selects the local TinyDB JSON file; do not use the same file for business data. The app checks `services/api/.env` and then the repository-root `.env`; environment variables override both. Do not use session or cookie authentication.

Open `http://127.0.0.1:8000/docs` to explore the API. Register with `POST /users`, authorize via the `OAuth2PasswordBearer` button using the user's email and password, then call protected routes. OAuth2's password flow sends the email as the form `username` field to `POST /auth/login`.

## Routes

- `POST /users` — register (role always defaults to `user`); accepts optional name, phone, and address for the linked profile.
- `GET /users`, `GET /users/{user_id}` — authenticated user listing and self lookup; a user may look up another user only as an admin.
- `PUT /users/{user_id}` — update own email/password; role changes require admin. Admins can update other users.
- `DELETE /users/{user_id}` — users may delete their own account; only admins may delete another user. Deletion also removes the linked profile.
- `POST /auth/login` — validate credentials and return a signed JWT.
- `GET /auth/me` — authenticated email, role, and linked profile.
- `GET /profiles/me`, `PUT /profiles/me` — authenticated user's profile.
- `GET /health`, `GET /system/status`, `GET /system/identity` — protected system endpoints, illustrating how non-auth routes require bearer tokens.

Passwords are bcrypt hashes using `from passlib.hash import bcrypt` from the requested libpass compatibility package; plain-text passwords are never persisted or returned.

## Tests

```bash
uv run pytest
```

Tests use an isolated temporary TinyDB file. Before deployment, configure a high-entropy secret and persist/backup the TinyDB auth file securely. TinyDB is suitable for this project scaffold but is not a substitute for a transactional database at high concurrency or multi-process scale.
