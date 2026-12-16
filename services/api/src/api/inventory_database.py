"""SQLModel engine and per-request session for inventory data in Supabase."""

from collections.abc import Generator
from functools import lru_cache

from fastapi import HTTPException
from sqlalchemy.engine import make_url
from sqlmodel import Session, SQLModel, create_engine

from api.config import get_settings


def _database_url() -> str:
    configured = get_settings().database_url
    if configured is None or not configured.get_secret_value().strip():
        raise RuntimeError("DATABASE_URL must be configured to use inventory endpoints")
    url = make_url(configured.get_secret_value())
    if url.drivername in {"postgres", "postgresql"}:
        url = url.set(drivername="postgresql+psycopg2")
    return url.render_as_string(hide_password=False)


def _configured_database_url() -> str | None:
    configured = get_settings().database_url
    if configured is None or not configured.get_secret_value().strip():
        return None
    return _database_url()


@lru_cache(maxsize=1)
def get_engine():
    """Create one engine for the configured inventory database URL."""
    return create_engine(
        _configured_database_url() or "sqlite://",
        pool_pre_ping=True,
    )


def initialize_inventory_database() -> None:
    """Create inventory tables when a Supabase connection is configured."""
    if _configured_database_url() is None:
        return
    # Import registers all SQLModel table metadata before create_all.
    from api import inventory_models  # noqa: F401

    inventory_engine = get_engine()
    SQLModel.metadata.create_all(inventory_engine)
    from api.inventory_seed import seed_inventory

    with Session(inventory_engine) as session:
        seed_inventory(session)


def get_db() -> Generator[Session, None, None]:
    """Yield a request-scoped SQLModel session; fail clearly if unconfigured."""
    try:
        _database_url()
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail="Inventory database is not configured") from error
    with Session(get_engine()) as session:
        yield session