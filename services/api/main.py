from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from services.api.routes.suppliers import router as suppliers_router
from services.api.seed import seed
from services.api.incident_routes import router as incident_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    inserted = seed()
    print(f"Supplier startup seeding complete: {inserted} record(s) inserted.")
    yield


app = FastAPI(title="Nexova Supplier Directory API", version="1.0.0", lifespan=lifespan)
allowed_origins = os.getenv("SUPPLIER_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins.split(",") if origin.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(suppliers_router)
app.include_router(incident_router)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
