"""Direct domain checks also usable on hosts that block asyncio socket pairs."""
from pathlib import Path

import pytest
from api.database import AuthDatabase
from api.incidents.analysis import analyze_csv_data, generate_csv_export
from api.main import app
from api.schemas import UserCreate
from api.security import authenticate_user
from api.services import create_user, delete_user, get_profile_by_user_id
from api.suppliers import database as supplier_database
from api.suppliers.models import (
    Country,
    SupplierCreate,
    SupplierRateUpdate,
    SupplierStatusUpdate,
)
from api.suppliers.router import (
    create_supplier,
    delete_supplier,
    list_suppliers,
    update_rate,
    update_status,
)
from api.suppliers.seed import seed
from fastapi import HTTPException


def test_original_csv_metrics_and_export():
    source = Path(__file__).resolve().parents[3] / "scripts" / "incidents-nexova.csv"
    metrics, error = analyze_csv_data(source.read_text(encoding="utf-8"))
    assert error is None
    assert (metrics["total_records"], metrics["valid_records"], metrics["invalid_records"]) == (100, 96, 4)
    assert metrics["status_breakdown"] == {"OPEN": 33, "CLOSED": 51, "DISCARDED": 12}
    exported = generate_csv_export(metrics)
    assert "TOTAL RECORDS,100" in exported
    assert "@" not in exported


def test_supplier_seed_and_crud_remain_available(tmp_path, monkeypatch):
    monkeypatch.setattr(supplier_database, "DATABASE_PATH", tmp_path / "suppliers.json")
    assert seed() == 15
    assert seed() == 0
    assert len(list_suppliers(country=Country.SPAIN, category=None, product_category=None)) == 8
    supplier = create_supplier(SupplierCreate(name="Local test", country="Spain", categories=["ats_software"], monthly_rate=50, currency="EUR", status="active"))
    assert update_rate(supplier.id, SupplierRateUpdate(monthly_rate=75)).monthly_rate == 75
    assert update_status(supplier.id, SupplierStatusUpdate(status="suspended")).status.value == "suspended"
    assert delete_supplier(supplier.id).status_code == 204


def test_original_auth_hashing_login_and_deletion(tmp_path):
    database = AuthDatabase(str(tmp_path / "auth.json"))
    try:
        user = create_user(database, UserCreate(email="domain@example.com", password="safe-password-123"))
        assert "hashed_password" not in user
        assert authenticate_user(database, "domain@example.com", "safe-password-123")["id"] == user["id"]
        assert authenticate_user(database, "domain@example.com", "wrong") is None
        assert get_profile_by_user_id(database, user["id"]) is not None
        assert delete_user(database, user["id"])
        assert get_profile_by_user_id(database, user["id"]) is None
        assert authenticate_user(database, "domain@example.com", "safe-password-123") is None
    finally:
        database.close()


def test_one_openapi_contract_contains_every_assignment():
    paths = app.openapi()["paths"]
    for path in ["/suppliers", "/api/incidents/analyze", "/api/incidents/results/export", "/auth/me", "/profiles/me", "/health"]:
        for operation in paths[path].values():
            assert operation.get("security") == [{"OAuth2PasswordBearer": []}]
    assert "/auth/login" in paths and "/users" in paths


def test_non_admin_cannot_delete_other_user():
    from api.routers.users import remove_user
    with pytest.raises(HTTPException) as error:
        remove_user("other-id", current_user={"id": "own-id", "role": "user"}, database=None)
    assert error.value.status_code == 403


def test_incident_router_upload_export_and_user_isolation_without_network(request):
    from collections import OrderedDict
    from contextlib import ExitStack
    from tempfile import SpooledTemporaryFile
    from types import SimpleNamespace

    from api.incidents.router import analyze_incidents, export_results, health_check
    from fastapi import UploadFile

    # These handlers only await in-memory UploadFile.read(); drive them directly.
    def completed(coroutine):
        try:
            coroutine.send(None)
        except StopIteration as result:
            return result.value
        finally:
            coroutine.close()
        raise AssertionError("Handler unexpectedly required an event loop")

    resources = ExitStack()
    request.addfinalizer(resources.close)

    def upload(filename, content):
        file = resources.enter_context(SpooledTemporaryFile(max_size=6 * 1024 * 1024))  # noqa: SIM115 -- closed by ExitStack finalizer
        file.write(content)
        file.seek(0)
        return UploadFile(filename=filename, file=file)

    api_request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(incident_results=OrderedDict())))
    first, second = {"id": "first"}, {"id": "second"}
    source = Path(__file__).resolve().parents[3] / "scripts" / "incidents-nexova.csv"
    result = completed(analyze_incidents(api_request, first, upload("sample.csv", source.read_bytes())))
    assert result.valid_records == 96
    assert completed(health_check(api_request, first))["has_results"] is True
    assert completed(health_check(api_request, second))["has_results"] is False
    exported = completed(export_results(api_request, first))
    assert exported.media_type == "text/csv"
    assert b"TOTAL RECORDS,100" in exported.body
    with pytest.raises(HTTPException) as missing:
        completed(export_results(api_request, second))
    assert missing.value.status_code == 404
    for filename, content, status in [("x.txt", b"x", 400), ("x.csv", b"", 400), ("x.csv", b"\xff", 400), ("x.csv", b"x" * (5 * 1024 * 1024 + 1), 413), ("x.csv", b"wrong,headers\n1,2\n", 400)]:
        with pytest.raises(HTTPException) as invalid:
            completed(analyze_incidents(api_request, first, upload(filename, content)))
        assert invalid.value.status_code == status
