import pytest

from api.incidents.analysis import (
    ValidationError,
    analyze_csv_data,
    format_percentage,
    generate_csv_export,
    validate_agent_id,
    validate_email,
    validate_record,
)


def sign_in(client, email="backoffice@example.com"):
    assert client.post("/users", json={"email": email, "password": "safe-password-123"}).status_code == 201
    result = client.post("/auth/login", data={"username": email, "password": "safe-password-123"})
    return {"Authorization": f"Bearer {result.json()['access_token']}"}


def test_supplier_not_found_paths_and_product_category_alias(client):
    headers = sign_in(client)
    assert client.get("/suppliers/999", headers=headers).status_code == 404
    assert client.patch("/suppliers/999/rate", headers=headers, json={"monthly_rate": 100}).status_code == 404
    assert client.patch("/suppliers/999/status", headers=headers, json={"status": "active"}).status_code == 404
    assert client.delete("/suppliers/999", headers=headers).status_code == 404
    assert client.get("/suppliers?product_category=ats_software", headers=headers).status_code == 200
    assert client.get("/suppliers?country=NotACountry", headers=headers).status_code == 422


def test_incident_analysis_helpers_handle_edges():
    assert not validate_email("")
    assert validate_email("not-an-email@")  # Intentionally basic: rule is presence of @.
    assert validate_agent_id(" AGT-12 ")
    assert not validate_agent_id("AGT-1")

    valid = {
        "client_company": "Acme",
        "category": "TECHNICAL",
        "customer_email": "client@example.com",
        "description": "Cannot sign in",
        "agent_id": "AGT-12",
        "status": "CLOSED",
        "satisfaction_score": "5",
    }
    assert validate_record(valid) == (True, None, [])
    invalid = {**valid, "client_company": "", "category": "UNKNOWN", "satisfaction_score": "7"}
    is_valid, first_error, all_errors = validate_record(invalid)
    assert not is_valid
    assert first_error == ValidationError.MISSING_CLIENT_COMPANY
    assert ValidationError.INVALID_CATEGORY in all_errors
    assert ValidationError.INVALID_SATISFACTION in all_errors

    assert analyze_csv_data("") == (None, "File is empty")
    assert analyze_csv_data("header\n") == (None, "No records found in CSV")
    assert format_percentage(0, 0) == "0.0%"
    assert format_percentage(1, 4) == "25.0%"


def test_incident_analysis_calculates_metrics_and_export():
    csv_data = (
        "client_company,category,customer_email,description,agent_id,status,satisfaction_score\n"
        "Acme,TECHNICAL,client@example.com,Good response,AGT-12,CLOSED,4\n"
        "BadCo,UNKNOWN,no-at,short,AGT-1,CLOSED,0\n"
    )
    metrics, error = analyze_csv_data(csv_data)
    assert error is None
    assert metrics["total_records"] == 2
    assert metrics["valid_records"] == 1
    assert metrics["invalid_records"] == 1
    assert metrics["avg_satisfaction"] == 4.0
    exported = generate_csv_export(metrics)
    assert "TOTAL RECORDS,2" in exported
    assert "Average score,4.00" in exported
    assert "client@example.com" not in exported
