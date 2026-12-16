# Assignment reconciliation - 2026-12-04

## Destination and preservation

Original repository: https://github.com/4GeeksAcademy/MI-AI4-jsulkoski-company-project

- Base snapshot: `b62cd43453d5b1f7dbc1501ca9188dfc55fc5f93` (`origin/main`).
- Working/source branch: `integration/assignment-reconciliation`.
- PR target branch: `integration/assignment-review`, created from that base snapshot.
- Main and the original student branches are unchanged. Do not merge this PR to main.
- Existing remotes retained: origin is 4GeeksAcademy; upstream is jsulkoski/company-project.
- A verified, complete Git bundle was saved beside the checkout at
  `../assignment-preservation-2026-12-04.bundle` before integration began.
- Normal merge commits retain original commit identities and authors. PR #3 includes
  PR #2's exact infrastructure commit; it is not cherry-picked or duplicated.
- The milestone2 branch is already contained in main. The architecture proposal
  had no PR and is preserved as a documentation assignment.

| Submission | Original branch | Preserved tip |
|---|---|---|
| PR #1 | `feature/domain-models` | `a39b89fe7e92bb766c83e1ae2b0bea8e2db7b445` |
| PR #2 | `feat/nexova-agent-infrastructure` | `debca845cd25536190609e473a86ab6540d787a5` |
| PR #3 | `feature/agent-memory-bank` | `6e2f5de9d5d2c0e37b948859b336fab115edc7b0` |
| Architecture | `feat/nexova-backend-architecture` | `7efdff55d0548dbf997338d222ec3f3a46452c2c` |
| PR #4 | `feature/nexova-incident-analysis` | `f09f8c3af6ca7ee195bebf7a65e225e7893c248e` |
| PR #5 | `feat/nexova-supplier-directory` | `f03ba02269cd161bf6ec6116fa7d601439f09507` |
| PR #6 | `feature/auth-api` | `3c899fd2efbdadba3c6dad70c15c5f36446f17b1` |
| Milestone 2 | `feature/milestone2` | `db05de7f1930319ce318cc34afe184b676615ef4` |

## Conflict resolutions and retained behavior

1. `services/api/main.py`: incident/supplier add-add conflict resolved by combining
   domains; it now re-exports the single canonical `api.main:app`. The original
   incident and supplier imports are migrated into `src/api/incidents` and
   `src/api/suppliers`. This also fixes cwd-dependent flat imports.
2. `services/api/README.md`: combined instructions replace competing run guides.
   All three original backend READMEs remain under `submissions/` as historical
   evidence; use the current backend README to run the integrated application.
3. `services/api/pyproject.toml` and `uv.lock`: retain the auth project's Python 3.12+
   source-package layout and dependency set, which includes supplier/incident
   requirements, add the supplier seed script, and regenerate the lock with uv.
   No framework or database downgrade was made to accommodate offline testing.
4. Root/API ignore files are combined. Committed incident bytecode is removed;
   it remains in the preserved source history. Text whitespace/CSV line endings
   are normalized without altering the CSV fields or supplied supplier records.
5. Existing business URLs remain `/suppliers*` and `/api/incidents/*`. Auth, users,
   profiles and protected health routes retain their existing URLs. All business
   routes require the same JWT dependency. The existing tracker still uses its
   course API and has no source or contract changes in this integration.
6. Supplier CRUD, validation rules, field names, the original seed dataset and
   idempotent seeding remain. Auth and supplier stores stay separate. Tests point
   both stores at temporary paths. Existing supplier JSON remains byte-for-byte unchanged.
7. Both business UIs receive small sign-in/create-account gates. JWTs stay in
   React memory and are sent as bearer headers; reload/sign-out clears access.
   Supplier Next rewrites remain intact. Incident requests use Vite's same-origin
   proxy instead of browser-inaccessible Docker hostnames. Ports are tracker 3000,
   incidents 3001, suppliers 3002.
8. Incident CSV export returns a CSV Response rather than a FileResponse pointed
   at an iterator. Latest metrics are isolated by authenticated user and bounded
   to 256 users per process. Uploads are capped at 5 MiB and checked for UTF-8 and
   required columns. Original record validation/aggregation rules are retained.
9. Self-deletion is preserved, matching the auth implementation; the current
   README now accurately states owner/admin deletion instead of admin-only.
10. Docker uses the canonical installed API, Python 3.12 and a persistent data
    volume. Health probes use public schema metadata rather than protected
    business health routes. Compose is local development infrastructure, not a
    production deployment. No deployment or GitHub settings were changed.

## Validation evidence and limits

| Check | Result |
|---|---|
| Backup bundle verification | Passed; complete history recorded |
| Candidate `npm ci --offline`, typecheck, build | Passed |
| Incident CLI on supplied CSV | Passed with UTF-8 output on Windows |
| `uv lock --offline --python ...3.12... --project services/api` | Passed; 47 packages resolved |
| `uv sync --frozen --offline` | Blocked: exact locked pydantic-core 2.50.5 is not cached; network disabled |
| Direct compatibility tests | 6 passed using cached Python packages; not the locked runtime |
| Backend ruff | Passed using cached ruff 0.16.6; locked ruff 0.17.6 still pending |
| Frontend TypeScript syntax | 13 source files transpiled; no syntax errors (not full typecheck/build) |
| Tracker and supplier `npm ci --offline` | Blocked by uncached npm packages |
| Incident `npm install --offline` | Blocked by uncached npm metadata; submission has no lockfile |
| HTTP TestClient suite | Blocked: sandbox socket restriction stalls Windows asyncio socketpair; timeout captured |
| Docker Compose config | Passed with a validation-only secret |
| Docker build/start | Blocked: Docker engine access denied in this session |
| PowerShell helper syntax | Passed parser checks |
| Remote refresh/push/PR | Blocked: terminal cannot resolve github.com |

The compatibility checks used Python 3.14.6, FastAPI 0.116.2, Starlette 0.48.0,
Pydantic 2.13.4, pydantic-settings 2.10.1, libpass 1.9.3, bcrypt 5.0.0,
TinyDB 4.9.0, python-jose 3.5.0, httpx 0.28.1 and pytest 9.2.0 from the local
cache. These checks are useful evidence, but do not establish compatibility with
all versions in the committed uv.lock. No local cache paths are needed by the code.

The six direct tests cover supplier seed/filter/CRUD, auth hashing/login/profile
cleanup, source CSV metrics/export, one combined authenticated OpenAPI contract,
non-admin deletion denial, and direct incident upload/export/validation plus
per-user result isolation. The full HTTP suite also covers missing/malformed
credentials, CRUD validation, self-deletion and authenticated system routes.
Run it before approving the integration PR.

## Existing discrepancies retained for review

- The actual supplied CSV has 100 total / 96 valid / 4 invalid records, but statuses
  are OPEN 33, CLOSED 51, DISCARDED 12, average satisfaction 3.82. Historical docs
  claim 27 / 56 / 13 and 3.84. Tests reflect the actual supplied CSV. The records
  were not rewritten to manufacture the documentation's expected results.
- Both incident PNGs under screenshots/ are 1x1 pixels (70 bytes), not usable
  submission evidence. They are retained; authentic evidence should be supplied
  after a successful run. Supplier screenshots are preserved separately.
- The incident CLI and packaged shared analysis still have independently authored
  implementations. Both are preserved; consolidating their business rules is a
  separate refactor. Invalid incident status/date/ID validation has existing gaps;
  this merge does not claim to repair the full assignment rubric.
- The original incident lint script references eslint, which is not declared or
  configured in that app. The validation helper builds that UI and reports the
  remaining build/HTTP checks; it does not claim incident lint passed.
- Tokens have no refresh flow; users sign in again when they expire. Auth/supplier
  TinyDB and the in-memory incident cache are single-process scaffold choices.
  Incident results disappear after restart/eviction; do not deploy multiple API
  workers expecting a shared cache.
- Registration and default user access follow the submitted assignment. A
  production invitation/role policy or database migration is outside this merge.

## Finish validation and publish from an unrestricted local terminal

From the checkout root (configure an API secret as described in services/api/README.md):

```powershell
$env:SECRET_KEY = '<a random value of at least 32 characters>'
.\scripts\validate-integration.ps1
```

Use a safe disposable database for additional manual API/UI smoke tests. In
separate terminals run the API, `npm run dev` in uis/backoffice and uis/application,
and confirm login, supplier changes, upload/export and cross-user isolation.
Docker runtime checks require a running accessible Docker engine.

After inspecting the commits, publish a DRAFT PR while checks remain outstanding:

```powershell
.\scripts\publish-integration.ps1
```

The helper verifies a clean source branch and the original remote, fetches origin,
stops if main changed from the audited snapshot, creates the review branch only
if absent, never overwrites a differing existing review branch, pushes the source
without force, and opens/reuses a PR with the explicit review base. It requires
write permission to create branches in the original repository. If permission is
unavailable, publish the source to a fork and have a maintainer create the target
branch, then use the same explicit base. Do not retarget to main.

Only after completing checks, updating this report and the PR description, use
`-ChecksCompleted` to create a ready-for-review PR instead of a draft. Existing
PRs #1-#6 are left untouched for the maintainer to reconcile after review.
