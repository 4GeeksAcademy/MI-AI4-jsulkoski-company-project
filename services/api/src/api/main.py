import logging
from collections import OrderedDict
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.config import get_settings
from api.incident_manager import router as incident_manager_router
from api.incidents.router import router as incidents_router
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
        initialize_inventory_database()
        if get_settings().database_url is not None:
            from sqlmodel import SQLModel

            from api import incident_models  # noqa: F401

            SQLModel.metadata.create_all(get_engine())
    except Exception:
        logger.exception("Application data initialization failed")
        raise
    app.state.incident_results = OrderedDict()
    try:
        yield
    finally:
        app.state.incident_results.clear()
        get_engine().dispose()


app = FastAPI(title="Nexova API", version="0.1.0", lifespan=lifespan)


@app.exception_handler(Exception)
async def unexpected_error_handler(_request, _exc: Exception) -> JSONResponse:
    logger.exception("Unhandled API error")
    if _request.url.path.startswith("/api/incidents") and not _request.url.path.endswith(("/analyze", "/results/export")):
        return JSONResponse(status_code=500, content={"message": "We could not complete that incident request. Please try again."})
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again or contact support."},
    )


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(_request: Request, _exc: RequestValidationError) -> JSONResponse:
    if _request.url.path.startswith("/api/incidents") and not _request.url.path.endswith(("/analyze", "/results/export")):
        errors = _exc.errors()
        field = str(errors[0]["loc"][-1]) if errors else "request"
        return JSONResponse(
            status_code=400,
            content={"field": field, "message": f"Please provide a valid value for {field.replace('_', ' ')}."},
        )
    return JSONResponse(
        status_code=422,
        content={"detail": "Some submitted information is missing or invalid. Review the fields and try again."},
    )


@app.exception_handler(HTTPException)
async def http_error_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    if _request.url.path.startswith("/api/incidents") and not _request.url.path.endswith(("/analyze", "/results/export")):
        if isinstance(exc.detail, dict) and "field" in exc.detail:
            content = {"field": exc.detail["field"], "message": exc.detail["message"]}
        else:
            content = {"message": str(exc.detail)}
        return JSONResponse(status_code=exc.status_code, content=content, headers=exc.headers)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail}, headers=exc.headers)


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
app.include_router(incident_manager_router)
app.include_router(inventory.router)


@app.get("/health", tags=["system"])
def health(current_user: dict = Depends(get_current_user)) -> dict[str, str]:
    return {"status": "ok", "user_uuid": current_user["id"]}


@app.get("/", tags=["system"])
def root(current_user: dict = Depends(get_current_user)) -> dict[str, str]:
    return {"status": "ok", "service": "Nexova API", "version": "0.1.0"}
