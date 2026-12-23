# Integration startup (2026-12-04)

Run the combined API using services/api/README.md, then `npm run dev` here at http://localhost:3001 (port 3002 when run with the standalone local scripts). In production, the combined UI image serves this app at `/backoffice/`. Sign in or create an account. Forgot-password and reset-password flows are hosted in this back office at `/forgot-password` and `/reset-password`. Configure API `RESET_PASSWORD_URL` to the deployed back-office reset URL so recovery emails return here. Browser requests use /api; Next rewrites them to SUPPLIER_API_INTERNAL_URL (default http://127.0.0.1:8000). NEXT_PUBLIC_API_URL is not used by this app. Tokens stay in local storage scoped to this back-office origin.

## Back-office structure

This Next.js application is the Nexova back office. It provides an authenticated shared shell, overview, supplier directory at `/suppliers`, and incident analysis at `/incidents`. The desktop sidebar links directly between the internal modules; at mobile widths those destinations remain labeled in a bottom navigation bar. The shell shows the current module and provides sign-out. Both internal modules use the same session and combined FastAPI API, so users sign in once for supplier and incident workflows. The bearer token is stored in local storage scoped to this back-office origin so it survives reloads/new tabs, and sign-out is synchronized between back-office tabs. The Talent Pipeline Tracker remains a separate app because it uses a different API contract and origin, so opening it launches a new tab and its initial transition may require sign-in.

The talent tracker link can be overridden with `NEXT_PUBLIC_TALENT_URL`; its default is `http://localhost:3000` for local development. The former incident Vite app remains available as a standalone legacy frontend when run independently, but it is not part of the combined production UI container.

The back office and API follow a modular-monolith approach: supplier and incident capabilities remain domain-separated in the API and are exposed through one deployable service. The public website remains separate from the authenticated internal back office.

The original assignment instructions below describe its pre-integration setup.

---

# Nexova People & Operations Back Office

Next.js back-office shell and supplier-management interface backed by `services/api`.

## Run

Start the API in one terminal using the instructions in `services/api/README.md`. In another terminal:

```sh
cd uis/application
npm install
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run dev
```

Open `http://localhost:3001` in the combined dev container (or `http://localhost:3002` when using the standalone local scripts). Configure `SUPPLIER_API_INTERNAL_URL` if the API is not reachable at `http://127.0.0.1:8000` from the Next.js server. The frontend uses the same-origin `/api` rewrite; do not put secrets in `NEXT_PUBLIC_*` variables.

## Included

- Supplier list with search by name/contact email.
- Country and product-category filters using the API query endpoints.
- Supplier registration, rate edits, and activate/suspend controls.
- Status badges and update-date display.
- Incident CSV analysis, metrics and breakdowns, and results export at `/incidents`.
- Shared navigation shell, overview page, and a link to the separate talent tracker.
