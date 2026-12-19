import os
import sys
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

os.environ.setdefault("SECRET_KEY", "test-only-secret-key-that-is-long-enough")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
os.environ.setdefault("DATABASE_PATH", ":memory:")

import pytest
from fastapi.testclient import TestClient

from api.database import get_database, reset_database
from api.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    from sqlalchemy.pool import StaticPool
    from sqlmodel import SQLModel, create_engine

    from api import inventory_models  # noqa: F401
    from api.incident_database import get_incident_db
    from api.inventory_database import get_db
    from api.suppliers import database as supplier_database

    monkeypatch.setattr(supplier_database, "DATABASE_PATH", tmp_path / "suppliers.json")
    database = reset_database(str(tmp_path / "auth.json"))
    inventory_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(inventory_engine)

    def override_inventory_db():
        from sqlmodel import Session

        with Session(inventory_engine) as session:
            yield session

    def override_incident_db():
        from sqlmodel import Session

        with Session(inventory_engine) as session:
            yield session

    app.dependency_overrides[get_database] = lambda: database
    app.dependency_overrides[get_db] = override_inventory_db
    app.dependency_overrides[get_incident_db] = override_incident_db
    monkeypatch.setattr("api.main.initialize_inventory_database", lambda: None)
    monkeypatch.setattr("api.main.get_engine", lambda: inventory_engine)
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    database.close()
    inventory_engine.dispose()
