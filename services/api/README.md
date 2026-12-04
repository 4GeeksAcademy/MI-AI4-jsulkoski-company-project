# Nexova combined API

Incident analysis and suppliers share one FastAPI application. Authentication
will be integrated in the next stage. Original assignment instructions are
preserved under `docs/integration/submissions/`.

From the repository root, install the API dependencies and run:

```sh
python -m uvicorn services.api.main:app --reload
```

Routes retain `/api/incidents/*` and `/suppliers*`. Supplier startup seeding
is idempotent; set `SUPPLIER_DB_PATH` to select an isolated database.
