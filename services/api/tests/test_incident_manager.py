from datetime import UTC, datetime

from scripts.seed_incidents import DEFAULT_CSV, seed, transform_row
from sqlmodel import Session, SQLModel, create_engine, select

from api.database import get_database
from api.incident_manager import router
from api.incident_models import Incident, IncidentSeedKey
from api.schemas import UserCreate
from api.security import create_access_token
from api.services import create_user


def _headers():
    user = create_user(
        get_database(),
        UserCreate(email="incident-manager@example.com", password="safe-password-123"),
    )
    return {"Authorization": f"Bearer {create_access_token(user['id'])}"}


def test_manager_router_uses_expected_prefix():
    assert router.prefix == "/api/incidents"


def test_create_list_filters_detail_and_summary(client):
    headers = _headers()
    payload = {
        "title": "ATS unavailable",
        "description": "Recruiting system is unavailable for the operations team.",
        "category": "technical_failure",
        "origin": "branch",
        "branch": "valencia_operations",
    }
    created = client.post("/api/incidents", headers=headers, json=payload)
    assert created.status_code == 201, created.text
    incident = created.json()
    assert incident["status"] == "open"
    assert incident["branch"] == "valencia_operations"
    assert client.get("/api/incidents", headers=headers, params={"origin": "branch"}).json()[0]["id"] == incident["id"]
    assert client.get(f"/api/incidents/{incident['id']}", headers=headers).status_code == 200
    assert client.get("/api/incidents/99999", headers=headers).status_code == 404

    summary = client.get("/api/incidents/summary", headers=headers).json()
    assert summary["total"] == 1
    assert summary["by_status"] == {"open": 1}
    assert summary["by_category"] == {"technical_failure": 1}
    assert summary["by_origin"] == {"branch": 1}
    assert summary["by_branch"] == {"valencia_operations": 1}


def test_manager_required_fields_and_invalid_values_return_field_specific_400(client):
    headers = _headers()
    missing = client.post("/api/incidents", headers=headers, json={"title": ""})
    assert missing.status_code == 400
    assert "field" in missing.json() and "message" in missing.json()

    invalid = client.post(
        "/api/incidents",
        headers=headers,
        json={"title": "Test", "description": "Details", "category": "bad", "origin": "branch", "branch": "central"},
    )
    assert invalid.status_code == 400
    assert invalid.json()["field"] == "category"


def test_status_lifecycle_and_final_states(client):
    headers = _headers()
    created = client.post(
        "/api/incidents",
        headers=headers,
        json={"title": "Client complaint", "description": "Service issue reported by client", "category": "client_complaint", "origin": "customer", "branch": "central"},
    ).json()
    path = f"/api/incidents/{created['id']}/status"
    assert client.patch(path, headers=headers, json={"status": "resolved"}).status_code == 400
    assert client.patch(path, headers=headers, json={"status": "in_progress"}).status_code == 200
    assert client.patch(path, headers=headers, json={"status": "resolved"}).status_code == 200
    assert client.patch(path, headers=headers, json={"status": "discarded"}).status_code == 400


def test_empty_summary_and_list(client):
    headers = _headers()
    assert client.get("/api/incidents", headers=headers).json() == []
    assert client.get("/api/incidents/summary", headers=headers).json() == {
        "total": 0,
        "by_status": {},
        "by_category": {},
        "by_origin": {},
        "by_branch": {},
    }


def test_seed_row_transformation_uses_company_mapping():
    row = {
        "ticket_id": "NXV-123456",
        "date": "2025-01-02",
        "client_company": "Example Corp",
        "category": "ACCESS",
        "description": "   Access outage for customer agents   ",
        "agent_id": "AGT-01",
        "status": "CLOSED",
        "customer_email": "support@example.com",
        "satisfaction_score": "5",
    }
    payload, error, source_key = transform_row(row)
    assert error is None
    assert source_key == "NXV-123456"
    assert payload == {
        "title": "Access outage for customer agents",
        "description": row["description"],
        "category": "technical_failure",
        "status": "resolved",
        "origin": "customer",
        "branch": "central",
        "created_at": datetime(2025, 1, 2, tzinfo=UTC),
        "updated_at": datetime(2025, 1, 2, tzinfo=UTC),
    }


def test_seed_csv_transform_counts_match_expected_brief():
    import csv
    from collections import Counter

    with DEFAULT_CSV.open(newline="", encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file))
    statuses: Counter[str] = Counter()
    categories: Counter[str] = Counter()
    valid = 0
    for row in rows:
        payload, error, _ = transform_row(row)
        if error:
            continue
        valid += 1
        statuses[str(payload["status"])] += 1
        categories[str(payload["category"])] += 1
    assert valid == 96
    # The supplied CSV contains 36 OPEN, 52 CLOSED, and 12 DISCARDED rows;
    # validation removes three OPEN and one CLOSED record.
    assert statuses == {"open": 33, "resolved": 51, "discarded": 12}
    assert categories == {"technical_failure": 49, "process_error": 35, "client_complaint": 12}


def test_seed_idempotency_with_isolated_database(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'incidents.db'}")
    SQLModel.metadata.create_all(engine)
    monkeypatch.setattr("scripts.seed_incidents._database_url", lambda: "sqlite://")
    monkeypatch.setattr("scripts.seed_incidents.get_engine", lambda: engine)
    monkeypatch.setattr("scripts.seed_incidents.DEFAULT_CSV", DEFAULT_CSV)

    inserted, _ = seed(DEFAULT_CSV)
    inserted_again, skipped = seed(DEFAULT_CSV)
    assert inserted == 96
    assert inserted_again == 0
    assert skipped["duplicate"] == 96
    with Session(engine) as session:
        assert len(session.exec(select(Incident)).all()) == 96
        assert len(session.exec(select(IncidentSeedKey)).all()) == 96
    engine.dispose()


def test_manager_requires_authentication(client):
    assert client.get("/api/incidents").status_code == 401
    assert client.post("/api/incidents", json={}).status_code == 401
