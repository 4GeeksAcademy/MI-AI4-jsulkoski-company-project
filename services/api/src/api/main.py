from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.inventory_database import get_engine, initialize_inventory_database
from api.routers import applications, auth, inventory, profiles, system, users
from api.security import get_current_user
from api.suppliers.router import router as suppliers_router
from api.suppliers.seed import seed

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        seed()
    except Exception:
        logger.exception("Supplier data initialization failed")
        raise
    app.state.incident_results = OrderedDict()
    yield
    app.state.incident_results.clear()

app = FastAPI(title="Nexova API", version="0.1.0", lifespan=lifespan)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    initialize_inventory_database()
    try:
        yield
    finally:
        get_engine().dispose()


app = FastAPI(title="Nexova API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
app.include_router(applications.router)
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(users.protected_router)
app.include_router(profiles.router)
app.include_router(system.router)
app.include_router(suppliers_router, dependencies=[Depends(get_current_user)])
app.include_router(incidents_router)


@app.get("/health", tags=["system"])
def health(current_user: dict = Depends(get_current_user)) -> dict[str, str]:
    return {"status": "ok", "user_uuid": current_user["id"]}


app.include_router(inventory.router)
