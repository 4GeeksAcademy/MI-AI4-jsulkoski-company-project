from pathlib import Path

import pytest


def sign_in(client, email="integration@example.com"):
    assert client.post("/users", json={"email": email, "password": "safe-password-123"}).status_code == 201
    response = client.post("/auth/login", data={"username": email, "password": "safe-password-123"})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.mark.parametrize("method,path", [
    ("GET", "/suppliers"), ("GET", "/suppliers/1"), ("POST", "/suppliers"),
    ("PATCH", "/suppliers/1/rate"), ("PATCH", "/suppliers/1/status"), ("DELETE", "/suppliers/1"),
    ("POST", "/api/incidents/analyze"), ("GET", "/api/incidents/results/export"),
    ("GET", "/api/health"), ("GET", "/"),
])
@pytest.mark.parametrize("token", [None, "bad-token"])
def test_all_business_endpoints_reject_missing_and_malformed_tokens(client, method, path, token):
    headers = {} if token is None else {"Authorization": f"Bearer {token}"}
    assert client.request(method, path, headers=headers).status_code == 401


def test_supplier_seed_filters_crud_and_validation(client):
    from api.suppliers.seed import seed

    headers = sign_in(client)
    assert seed() == 0
    assert len(client.get("/suppliers", headers=headers).json()) == 15
    assert len(client.get("/suppliers?country=Spain", headers=headers).json()) == 8
    assert all("ats_software" in row["categories"] for row in client.get("/suppliers?category=ats_software", headers=headers).json())
    payload = {"name": "Integration fixture", "country": "Spain", "categories": ["ats_software"], "monthly_rate": 100, "currency": "EUR", "status": "active"}
    assert client.post("/suppliers", headers=headers, json={**payload, "currency": "USD"}).status_code == 422
    created = client.post("/suppliers", headers=headers, json=payload)
    assert created.status_code == 201
    supplier_id = created.json()["id"]
    assert client.get(f"/suppliers/{supplier_id}", headers=headers).json()["name"] == payload["name"]
    assert client.patch(f"/suppliers/{supplier_id}/rate", headers=headers, json={"monthly_rate": 0}).status_code == 422
    assert client.patch(f"/suppliers/{supplier_id}/rate", headers=headers, json={"monthly_rate": 150}).json()["monthly_rate"] == 150
    assert client.patch(f"/suppliers/{supplier_id}/status", headers=headers, json={"status": "suspended"}).json()["status"] == "suspended"
    assert client.patch(f"/suppliers/{supplier_id}/status", headers=headers, json={"status": "active"}).json()["status"] == "active"
    assert client.delete(f"/suppliers/{supplier_id}", headers=headers).status_code == 204
    assert client.get(f"/suppliers/{supplier_id}", headers=headers).status_code == 404


def test_incident_upload_export_and_user_isolation(client):
    first = sign_in(client)
    second = sign_in(client, "second@example.com")
    source = Path(__file__).resolve().parents[3] / "scripts" / "incidents-nexova.csv"
    response = client.post("/api/incidents/analyze", headers=first, files={"file": ("incidents.csv", source.read_bytes(), "text/csv")})
    assert response.status_code == 200
    metrics = response.json()
    assert (metrics["total_records"], metrics["valid_records"], metrics["invalid_records"]) == (100, 96, 4)
    assert metrics["status_breakdown"] == {"OPEN": 33, "CLOSED": 51, "DISCARDED": 12}
    assert client.get("/api/health", headers=first).json()["has_results"] is True
    assert client.get("/api/health", headers=second).json()["has_results"] is False
    exported = client.get("/api/incidents/results/export", headers=first)
    assert exported.status_code == 200
    assert exported.headers["content-type"].startswith("text/csv")
    assert "TOTAL RECORDS,100" in exported.text
    assert "@" not in exported.text
    assert client.get("/api/incidents/results/export", headers=second).status_code == 404


@pytest.mark.parametrize("filename,content,status", [
    ("wrong.txt", b"hello", 400), ("empty.csv", b"", 400),
    ("invalid.csv", b"\xff", 400), ("huge.csv", b"x" * (5 * 1024 * 1024 + 1), 413),
    ("missing.csv", b"wrong,columns\n1,2\n", 400),
])
def test_incident_bad_uploads(client, filename, content, status):
    headers = sign_in(client)
    assert client.post("/api/incidents/analyze", headers=headers, files={"file": (filename, content)}).status_code == status


def test_self_deletion_revokes_access_and_removes_profile(client):
    headers = sign_in(client)
    identity = client.get("/health", headers=headers).json()["user_uuid"]
    assert client.delete(f"/users/{identity}", headers=headers).status_code == 204
    assert client.get("/suppliers", headers=headers).status_code == 401
    from api.database import get_database
    assert get_database().profiles.all() == []
