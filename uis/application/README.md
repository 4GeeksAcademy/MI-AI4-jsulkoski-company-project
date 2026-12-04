# Integration startup (2026-12-04)

Run the combined API using services/api/README.md, then npm run dev here at http://localhost:3002. Sign in or create an account. Browser requests use /api; Next rewrites them to SUPPLIER_API_INTERNAL_URL (default http://127.0.0.1:8000). NEXT_PUBLIC_API_URL is not used by this app. Tokens stay in memory; reload signs out. Keep this UI separate from the incident UI (3001) and existing talent tracker (3000).

The original assignment instructions below describe its pre-integration setup.

---

# Nexova Supplier Directory UI

Next.js supplier-management interface backed by `services/api`.

## Run

Start the API in one terminal using the instructions in `services/api/README.md`. In another terminal:

```sh
cd uis/application
npm install
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run dev
```

Open `http://localhost:3000`. `NEXT_PUBLIC_API_URL` is optional and defaults to `http://127.0.0.1:8000`; configure it to the reachable API origin if the API runs elsewhere. The API must allow browser requests from the UI origin (CORS).

## Included

- Supplier list with search by name/contact email.
- Country and product-category filters using the API query endpoints.
- Supplier registration, rate edits, and activate/suspend controls.
- Status badges and update-date display.
