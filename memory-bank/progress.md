# Error-handling audit (2026-12-09)
# Error-handling audit (2026-12-09)

## Monorepo containerization — current session

- Corrected the existing `feature/infra-40-containerization` implementation to run `uis/website` on port 3000 and the Vite `uis/backoffice` on port 3001 in one UI container; the separate Next.js `uis/application` remains outside this ticket's UI container.
- Local Compose validation: UI and backend are running, UI-to-backend service DNS resolves, and ports 3000, 3001, and 8000 returned HTTP 200. Backoffice lint and production build passed. Backend test suite previously passed (76 tests); the latest repeated pytest output did not render its final summary in the terminal capture.
- The UI launcher now uses POSIX `sh` for Alpine compatibility. Compose binds published ports to loopback by default; this is local-development configuration, not public production routing.
- The confirmed VPS (`206.189.184.89`, `bc-vps-446`) has no Docker/Compose or active reverse proxy. No VPS changes or deployment have been performed. A production deployment remains blocked on safe Docker/proxy/HTTPS configuration and verification of resource headroom.
- The correction and supporting files are still uncommitted locally. The remote feature branch has an earlier incorrect implementation; reconcile by normal history-preserving integration, never force-push. PR and local/VPS screenshots remain pending.

# Centralized incident manager — 2026-12-19

- Work is on the `centralized-incident-manager` branch; the root inventory brief
  remains unchanged because inventory is a separate project.
- Added a shared Python validation package used by both the historical CSV analyzer
  and seed importer. Added SQLModel incident records, a private source-key ledger,
  authenticated CRUD/filter/summary/status endpoints, and an idempotent CSV seed
  script. Incident state is persisted alongside inventory via `DATABASE_URL`;
  source ticket IDs are not stored on incident records.
- Added a separate authenticated `/incident-manager` application route with incident
  registration, branch-aware location control, summary breakdowns, status/origin/
  branch filters, status lifecycle controls, retry/error states, and optimistic
  update rollback. Existing `/incidents` CSV analysis remains separate.
- Installed uv 0.14.0 and Node.js 24 LTS in the user-local environment to validate
  both projects; frontend package dependencies were installed and `package-lock.json`
  was generated. `services/api/uv.lock` was refreshed for the local shared package.
- Validation on 2026-12-19: API tests 76 passed; Ruff passed on changed Python files
  with `EXE001` excluded (both script files have shebangs but are non-executable, a
  repository file-mode issue); application ESLint, TypeScript no-emit check, and
  production build passed. The provided CSV yielded 96 valid rows (33 open, 51
  resolved, 12 discarded; categories 49/35/12), which conflicts with the requested
  status expectation of 27/56/13 while matching valid/category counts. Do not change
  source data or status mapping to force the conflicting totals; confirm whether the
  brief's status totals came from another CSV revision.
- No live Supabase connection or seed was attempted. Tests use isolated SQLite.
- Work remains uncommitted; no PR, merge, or deployment was requested or performed.

- Created branch `feature/error-handling-audit` for this work.
- Applied consistent, user-safe errors and recovery/pending feedback across candidate tracker, supplier workspace, incident-analysis UIs, and authentication/recovery pages.
- Added sanitized structured FastAPI validation/unexpected-error responses, tightened handling around application email delivery, ensured supplier DB closure, and enabled API lifespan initialization.
- Hardened CLI CSV/file failures in `scripts/analyze.py`, `scripts/generate_csv.py`, and `scripts/generate_test_data.py` with stderr output and nonzero failure exits.
- Validation: tracker and application `npm ci`, lint, and production builds passed; legacy backoffice `npm ci`, lint, TypeScript no-emit check, and Vite production build passed. Backend pytest passed (50 tests), and Ruff passed for changed Python files with known baseline exceptions excluded. `git diff --check` passed. Local HTTP smoke checks returned 200 for the API docs, application root and suppliers route, tracker login, and legacy app; unauthenticated API health returned the expected 401 JSON.
- Build notes: both Next configs now set `turbopack.root` explicitly, and the workspace-root warning is resolved. ESLint was upgraded to 10.16.0; Next's bundled ESLint plugins still declare peers only through ESLint 9. Next app clean installs pass with `npm ci --legacy-peer-deps`; plain `npm ci` succeeds but emits npm peer override warnings.
- Browser validation update: Alpine Chromium and Playwright now run with an explicit temporary Fontconfig configuration (`/tmp/nexova-fonts.conf`); no browser/runtime artifacts were added to the repository. Interactive tests used isolated `/tmp` auth and supplier databases and the throwaway `e2e@nexova.example.com` account. The People & Operations app login, authenticated supplier directory, country/search filtering, rate update, status change, and supplier creation all passed against the local API. Incident analysis file-extension validation, sanitized API-error feedback, and recovery to rendered metrics passed using Playwright interception for its analysis route. Tracker login passed; candidate error sanitization, retry recovery, and status filtering passed with a Playwright-only `/records` mock because the local Nexova API does not implement the separate tracker records contract. Legacy backoffice redirect/auth gate rendered. The only browser console error found was a missing `http://localhost:3002/favicon.ico` (404); no uncaught page errors occurred. These are browser UI/contract tests, not a single end-to-end workflow backed by a shared candidate API. Docker/Podman remain unavailable.
- Scope review: changes are limited to error-state handling, scoped exception behavior, required ESLint validation setup, and lint/type fixes needed for frontend checks. Changes remain uncommitted; no PR, merge, or deployment was requested or performed.

# Progress

## Monorepo containerization — in progress

- Production deployment artifacts are now drafted separately from development:
  non-root production API and UI Dockerfiles, a production-only Compose stack,
  static website/backoffice serving, and a Caddy reverse proxy bound to VPS
  loopback on port 8080. The deployment guide requires a dedicated non-root
  deploy account and SSH tunnel and includes layer-by-layer diagnostics.
- Production Compose has no source bind mounts, dev reload, or public app/API
  port publishing. Docker build/run, Compose parsing, Caddy validation, live VPS
  deployment, and tunnel checks are not yet verified; the terminal command tool
  returned empty output, so current Git/VPS access and local Docker availability
  remain unknown. Do not claim a VPS deployment until these are confirmed.
- Follow-up validation in an active PowerShell session: production Compose
  config and both production image builds passed. Started the stack locally;
  database, backend, and UI healthchecks passed. Caddy returned HTTP 200 for the
  website, `/backoffice/`, and `/openapi.json`; internal API and both UI static
  servers returned 200. Unauthenticated `/inventory/products` correctly returned
  401. Production images run without source binds/reload; VPS rollout remains
  unverified and still requires the user's secure deploy credentials and access.
- Commit `b3ef548` contains the production artifacts and local validation log;
  it was pushed and verified as the remote feature branch tip. The local dev
  stack still returns 200 on the website, backoffice, and API docs. The VPS
  private production deployment and its evidence remain outstanding.
- VPS follow-up: operator confirmed Ubuntu 22.04 host `bc-vps-446`; `deploy`
  account was created, but Docker/Compose are absent. Observed host has 957 MiB
  RAM, 66 MiB available, 2 GiB swap with 1.7 GiB used, and 13 GiB disk free.
  User lacks provider dashboard access to resize. Deployment was deliberately
  not attempted because building/running four services with PostgreSQL under
  that memory pressure risks an unresponsive host. `SUBMISSION_EVIDENCE.md`
  now documents VPS evidence as blocked, not complete; runbook recommends
  arranging at least 2 GiB RAM before deployment. Never include the exposed
  root password in files, logs, commits, or evidence.

- Started a fresh local `feature/infra-40-containerization` branch from the public
  `main` checkout; this does not recover or alter any prior agent's uncommitted
  work.
- Added a two-service development Compose stack (FastAPI `backend` plus one `ui`
  container), explicit `nexova-dev-network`, source bind mounts, persistent
  dependency/cache/data volumes, health checks, and development-only environment
  examples. The UI container starts all four existing frontends; the public site
  and integrated admin use assignment ports 3000/3001, with the additional apps
  on 3002/3003.
- Added Python and Node development Dockerfiles, API hot reload, and a static-site
  same-origin API proxy. The browser-facing website does not need to resolve the
  Compose-only hostname `backend`.
- Static checks passed for the proxy JavaScript, startup shell syntax, Compose
  YAML parsing, and `git diff --check`. Docker build/run, hot reload, and HTTP
  smoke tests are not verified: the active VS Code shell is remote Linux and has
  no Docker CLI/engine connection to the user's Windows Docker Desktop.
- Remaining: validate from a Windows-local workspace with Docker Desktop, resolve
  any runtime/build issues, and only then consider VPS rollout. No deployment,
  commit, or push has occurred.

## Backend inventory milestone — in progress

- Root `BRIEFING.md` now contains the Nexova inventory assignment requirements.
- Added optional `DATABASE_URL` settings, SQLModel inventory tables/session handling,
  Pydantic request/response schemas, idempotent briefing seed data, and the protected
  `/inventory` router. Stock is calculated from entries minus exits; there is no
  stored stock field or Supabase user table. FastAPI startup initializes tables and
  seeds when a database URL is configured.
- Added SQLModel and psycopg2-binary dependencies and refreshed `services/api/uv.lock`.
- Added in-memory SQLite test fixture isolation and inventory endpoint tests. Validation
  passed: `uv run pytest` (66 tests), Ruff on changed backend files, `uv lock --check`,
  and `git diff --check`. The tests do not use or contact Supabase. No live Supabase
  connection has been attempted. Keep the root `.env` secret and preserve the pre-existing
  `.vscode/settings.json` change.
- Final review confirmed only the intended inventory/backend documentation files,
  the already-modified root briefing, and the pre-existing `.vscode/settings.json`
  change appear in `git status`. No `.env` file is tracked or added. Live Supabase
  connectivity remains unverified.

## Inventory implementation audit — 2026-12-16

- Re-read the milestone brief and audited the current inventory models, schemas,
  router, database setup, seed data, app lifespan, auth dependency, and tests.
- Confirmed the requested Asset/AssetEntry/AssetExit fields and foreign keys,
  no stored current_stock or Supabase user table, separate Pydantic schemas,
  authenticated `/inventory` routes, TinyDB user UUID assignment, aggregate-based
  stock calculations, exact overdraw rejection, and bounded-query order/product
  listing (no per-order/product N+1 lookup).
- Re-ran validation: API tests 66 passed; Ruff passed; `uv lock --check` and
  `git diff --check` passed; editor diagnostics found no errors in audited Python
  files. `.env` is ignored by the repository and was not added to Git.
- Initial connection attempts used a URI for a different project. After the user
  supplied the intended project's public reference and updated the saved root
  `.env`, the read-only PostgreSQL `SELECT 1` succeeded. Credentials and URI were
  not printed or added to Git.
- Initialized the confirmed empty target with the three SQLModel tables and brief
  seed (6 assets, 4 entries, 3 exits). A second seed run inserted 0 rows.
- Live PostgreSQL queries confirmed net stock: NXV-IT-001=13, NXV-IT-002=7,
  NXV-PER-001=17, remaining seeded assets=0. All seven orders have `user_uuid`.
  PostgreSQL rejected an invalid AssetEntry foreign key; the test transaction was
  rolled back and seed counts remained unchanged.
- Live FastAPI GET products/orders returned 200 with 6 products and 7 movements.
  A deliberately excessive outbound request returned 400 and did not add an exit.
  No successful test order was persisted; only the intended schema and seed data
  remain in the new project.

## Current state

- Company selected: Nexova (confirmed in `company-choice.md` and established in root `CONTEXT.md`).
- Nexova Talent Pipeline Tracker already exists under `uis/talent-pipeline-tracker/`; it is an internal candidate-management UI for the Executive Assistant search.
- The root `BRIEFING.md` now contains the company-specific milestone briefing. Its original source remains under `uis/talent-pipeline-tracker/nexova-BRIEFING.en.md`.
- Initial agent context and operating guidance are established in this memory bank, root `AGENTS.md`, `.agents/rules/`, and `.agents/skills/`.
- No new application or API is part of this infrastructure setup.
- Infrastructure setup is committed on `feature/agent-memory-bank` as `debca84` (`Add Nexova agent infrastructure context`).

## Next steps

1. Review PR #2 at https://github.com/4GeeksAcademy/MI-AI4-jsulkoski-company-project/pull/2 for approval and merge by the repository owner/maintainer.
2. After merge or future architecture changes, update this progress file and relevant memory-bank context so future sessions start from the current state.

## Session update policy

Update this file when work starts or finishes, when a decision changes, and when a validation result or blocker changes the next steps. Keep completed work separate from planned work and never claim a PR was created or merged without confirmation.

## Assignment reconciliation - 2026-12-04

- Integration branch: integration/assignment-reconciliation, based on origin/main b62cd43.
- Original branch histories are preserved in ../assignment-preservation-2026-12-04.bundle (verified).
- PR #3 incorporates PR #2; infrastructure staged and git diff --cached --check passed.
- Destination PR base: integration/assignment-review in the 4GeeksAcademy repository; main stays unchanged.
- Next: merge candidate utilities, architecture proposal, incident analysis, suppliers, and authentication; validate combined behavior before publishing.

- Candidate utilities integrated; npm ci --offline, npm run typecheck, and npm run build passed.
- Architecture proposal integrated as documentation; database and path suggestions remain proposals. Markdown whitespace normalized.
- Incident assignment preserved unchanged before consolidation. CLI passed on supplied 100-row CSV (UTF-8 output required on Windows). Existing trailing whitespace in submission files recorded; frontend install blocked by missing offline npm cache entries.
- Supplier merge resolves competing main.py into one app with both routers; original API READMEs archived. Package imports made explicit. Runtime validation pending dependencies.

## Consolidated assignment state

- All selected branches are preserved through ordinary merges on integration/assignment-reconciliation.
- One src/api backend now serves auth, suppliers and incidents with existing URLs; both business UIs have JWT sign-in.
- Candidate build/typecheck and incident CLI passed. Six cached-runtime direct checks, backend lint, frontend syntax and Compose config passed.
- Full HTTP and locked-environment verification remains blocked by session networking/socket restrictions; frontend package caches are incomplete and Docker engine is inaccessible.
- Original CSV/documented metrics differ and incident evidence PNGs are 1x1 placeholders; preserved and disclosed in docs/integration/reconciliation.md.
- PR must target integration/assignment-review in the original 4GeeksAcademy repo. Publishing remains pending network access.
- See scripts/validate-integration.ps1 and scripts/publish-integration.ps1 for remaining local validation and draft publication.

## Interactive startup attempt

- Website and candidate static preview servers reported listening on 127.0.0.1:3003 and :3004; their URLs were sent to the default browser. HTTP/page rendering cannot be verified from this session (socket access denied and browser control unavailable).
- Dynamic frontend/API installs remain blocked by npm/PyPI DNS errors and missing cache packages. The cached-runtime API attempt was stopped after failing to become ready.
- scripts/start-local.ps1 installs, launches and opens all apps from a normal local terminal. PowerShell parsing and git diff --check passed; end-to-end execution remains unverified.

## New repository publication

- User approved the integration and requested a new GitHub repository instead of the original-repository PR workflow.
- Planned destination: Zioraan/nexova-integration (private), with the current integrated history published as main.
- Added the incident frontend package-lock.json generated during local testing; its root dependency ranges match package.json (142 packages, lockfile v3), and registry URLs contain no embedded credentials.
- Remote creation/push is pending: this session cannot reach GitHub and browser control is unavailable. Existing origin/upstream mappings are retained.

## Cross-app navigation update - 2026-12-04

- The supplier/incident back office now uses client-side links between its authenticated routes so navigation does not reload and discard its in-memory session.
- The Talent Pipeline Tracker now has a persistent, responsive Nexova workspace bar with links to its own dashboard and the back-office supplier and incident routes. Back-office links open in a new tab; local/Codespaces hostnames are resolved at click time.
- Tracker lint and production build pass after this navigation update.
- Back-office auth now restores its JWT from origin-scoped local storage and synchronizes logout across tabs, so repeat visits to the supplier/incident app do not prompt for sign-in again. This does not establish cross-origin SSO with the tracker; the first transition may still require a back-office sign-in.
- Back-office production build and diagnostics pass after the session persistence update.
