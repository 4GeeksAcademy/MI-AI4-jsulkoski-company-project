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
