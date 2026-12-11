# Test plan and instructions

This plan was written before adding or changing tests. Tests focus on application decisions and persisted business state rather than framework serialization details.

## Python API (FastAPI)

Run from the API project directory (`services/api/`):

```bash
uv sync
uv run pytest
uv run pytest --cov=api --cov-report=term-missing
```

Tests use an isolated TinyDB fixture and exercise the auth, profile, user, password recovery, supplier, incident, and application workflows.

### Planned cases by endpoint

| Endpoint | Happy path | Edge cases | Failure modes |
|---|---|---|---|
| `POST /users` | Creates account, stores a bcrypt hash, links profile | Mixed-case duplicate, password at bcrypt byte boundary, optional profile fields | Invalid email, empty/short password, extra role field, duplicate account |
| `POST /auth/login` | Correct credentials return a valid access token | Case-insensitive email and inactive account | Wrong password, unknown email, empty or over-72-byte password |
| `GET /auth/me` | Authenticated identity and profile | User with no profile | Missing, malformed, expired, bad-subject, or inactive-user token |
| `POST /auth/forgot-password` | Generic response and sends reset link for known account | Email normalization and per-email request limit | Provider error/unconfigured provider must not reveal account existence |
| `POST /auth/reset-password` | Valid reset token updates password once | Single-use token | Expired, tampered, wrong-purpose, unknown, or reused token |
| `POST /auth/change-password` | Valid current password changes credentials | Password byte boundary | Missing auth, wrong current password, invalid new password |
| `GET /users` | Authorized account list | Empty/list privacy (no hashes) | Missing or invalid token |
| `GET /users/{user_id}` | Self lookup; admin lookup | Unknown ID | Non-admin cross-account lookup; unauthenticated request |
| `PUT /users/{user_id}` | Self update; admin role update | Empty update and same email | Duplicate email, forbidden role change, missing target, invalid fields |
| `DELETE /users/{user_id}` | Self delete and admin delete | Verify linked profile is removed | Non-admin cross-account delete, missing target, revoked token after deletion |
| `GET /profiles/me` | Read linked profile | Partial/optional profile fields | Missing profile or invalid/missing token |
| `PUT /profiles/me` | Partial profile update | Empty patch | Null/empty invalid fields, missing profile, invalid token |
| `GET /system/status`, `/system/identity`, `/health`, `/` | Valid session reports identity/status | Role/identity consistency | Missing, malformed, or expired token |
| `POST /suppliers` | Create valid supplier | Minimum valid values | Invalid currency/category/rate; missing auth |
| `GET /suppliers`, `/suppliers/{id}` | List/get seeded supplier | Country/category filters and empty result | Missing auth and unknown ID |
| `PATCH /suppliers/{id}/rate` | Valid rate update | Boundary rate | Invalid/nonpositive rate and unknown supplier |
| `PATCH /suppliers/{id}/status` | Valid status transition | Repeated valid transition | Invalid status and unknown supplier |
| `DELETE /suppliers/{id}` | Delete existing supplier | Confirm deleted record cannot be fetched | Unknown supplier and missing auth |
| `POST /api/incidents/analyze` | Valid CSV yields expected metrics | UTF-8 BOM, one-row input, maximum upload size | Wrong extension, empty/oversize/non-UTF8/missing columns or invalid records |
| `GET /api/incidents/results/export` | Export current user's analysis | CSV contains aggregate values, not customer email | No prior analysis and missing auth |
| `GET /api/health` | Reports whether current user has results | Isolated result state by user | Missing/invalid auth |
| `POST /applications` | Valid form and allowed CV send application email | Optional comments and accepted CV formats | Invalid fields/email, unsupported/empty/oversize CV, provider unavailable/error |

The integrated backoffice UI has two API groups: supplier management and incident analysis. These are API route groups, not distinct backoffice HTTP namespaces. Unit tests should assert resulting supplier state and analysis/export decisions.

## Frontend Jest utilities

From `uis/talent-pipeline-tracker/`:

```bash
npm ci
npm test -- --coverage
```

The frontend is type-checked with `npx tsc --noEmit` from the UI directory.

Planned utilities: `formatDate` (valid and malformed dates), `formatExperience` (singular/plural and zero), `getErrorMessage` (useful Error, blank Error, and non-Error input), `getStatusLabel` and `getStageLabel` (known and unknown values). Authentication helpers in `src/lib/auth.ts` will also be tested for valid, expired, malformed tokens and API failures where practical.

The backoffice itself currently has no standalone utility module; its API behavior is covered in pytest. No Jest setup will be duplicated for React component rendering.

## AI-assisted test design notes

Additional cases identified during code review: password limits are measured in UTF-8 bytes for bcrypt; disabled accounts should not authenticate; reset requests are normalized and rate-limited; malformed JWT subjects must be rejected; incident analyses are isolated per user; and user deletion must revoke access and remove profiles. Tests will confirm behavior rather than assume these conditions are bugs.

## Coverage results

Coverage targets: at least 70% for authentication/security modules and at least 60% for two backoffice-related API groups (suppliers and incidents). Verified with the expanded suite: `auth.py` 95%, `security.py` 95%, and `services.py` 82%; supplier router 100%, incident router 96%, and incident analysis 89%. Overall API coverage is 92%. The full suite has 58 passing tests with no deprecation warning. Jest: 12 passing tests; aggregate utility/auth coverage 84.16% statements, 74.73% branches, 95% functions, and 91.08% lines. `format.ts` and `constants.ts` are each 100% covered; `auth.ts` is 81.55% statements, 71.08% branches, 93.33% functions, and 89.53% lines.
