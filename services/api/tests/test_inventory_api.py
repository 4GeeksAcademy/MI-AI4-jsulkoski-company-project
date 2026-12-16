from sqlmodel import Session, SQLModel, create_engine, select

from api.database import get_database
from api.inventory_models import Asset, AssetEntry, AssetExit
from api.inventory_seed import seed_inventory
from api.routers.inventory import router
from api.schemas import UserCreate
from api.security import create_access_token
from api.services import create_user


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def _authenticated(client):
    user = create_user(
        get_database(),
        UserCreate(email="inventory@example.com", password="safe-password-123"),
    )
    return auth(create_access_token(user["id"]))


def _asset(client, headers, **overrides):
    payload = {
        "name": "Inventory test laptop",
        "sku": "TEST-IT-001",
        "category": "hardware",
        "office": "Valencia",
        **overrides,
    }
    response = client.post("/inventory/products", headers=headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_inventory_routes_are_registered_under_prefix():
    assert router.prefix == "/inventory"


def test_seed_inventory_creates_minimum_briefing_data_once(client):
    test_engine = create_engine("sqlite://")
    SQLModel.metadata.create_all(test_engine)
    with Session(test_engine) as session:
        assert seed_inventory(session) == 13
        assert seed_inventory(session) == 0
        assert len(session.exec(select(Asset)).all()) >= 6
        assert len(session.exec(select(AssetEntry)).all()) >= 4
        assert len(session.exec(select(AssetExit)).all()) >= 3
    test_engine.dispose()


def test_product_stock_is_derived_from_entries_and_exits(client):
    headers = _authenticated(client)
    asset = _asset(client, headers)
    assert "current_stock" not in asset or asset["current_stock"] == 0

    inbound = client.post(
        "/inventory/orders/inbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 7, "supplier": "Test Supplier", "office": "Valencia"},
    )
    assert inbound.status_code == 201, inbound.text
    outbound = client.post(
        "/inventory/orders/outbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 2, "exit_type": "allocation", "assigned_to": "Taylor", "office": "Valencia"},
    )
    assert outbound.status_code == 201, outbound.text

    listed = client.get("/inventory/products", headers=headers)
    assert listed.status_code == 200
    assert next(item for item in listed.json() if item["id"] == asset["id"])["current_stock"] == 5
    detail = client.get(f"/inventory/products/{asset['id']}", headers=headers)
    assert detail.json()["current_stock"] == 5
    assert detail.json()["office"] == "Valencia"


def test_outbound_rejects_overdraw_without_writing(client):
    headers = _authenticated(client)
    asset = _asset(client, headers, name="Test mouse", sku="TEST-PER-001", category="peripherals")
    client.post(
        "/inventory/orders/inbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 2, "supplier": "Test Supplier", "office": "Valencia"},
    )
    response = client.post(
        "/inventory/orders/outbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 3, "exit_type": "consumption", "assigned_to": None, "office": "Valencia"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Insufficient stock for asset 'Test mouse'. Available: 2, requested: 3."
    orders = client.get("/inventory/orders", headers=headers).json()
    assert len(orders) == 1
    assert orders[0]["order_type"] == "inbound"


def test_order_office_must_match_asset_office(client):
    headers = _authenticated(client)
    asset = _asset(client, headers)
    inbound = client.post(
        "/inventory/orders/inbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 5, "supplier": "Test Supplier", "office": "Miami"},
    )
    assert inbound.status_code == 400
    outbound = client.post(
        "/inventory/orders/outbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 1, "exit_type": "consumption", "assigned_to": None, "office": "Miami"},
    )
    assert outbound.status_code == 400


def test_exit_assignment_rules_and_positive_quantities(client):
    headers = _authenticated(client)
    asset = _asset(client, headers, sku="TEST-RULES-001")
    missing_assignee = client.post(
        "/inventory/orders/outbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 1, "exit_type": "allocation", "office": "Valencia"},
    )
    assert missing_assignee.status_code == 422
    consumption_with_assignee = client.post(
        "/inventory/orders/outbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 1, "exit_type": "consumption", "assigned_to": "Taylor", "office": "Valencia"},
    )
    assert consumption_with_assignee.status_code == 422
    assert client.post(
        "/inventory/orders/inbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 0, "supplier": "Test", "office": "Valencia"},
    ).status_code == 422


def test_inventory_orders_include_asset_and_tinydb_user_uuid(client):
    headers = _authenticated(client)
    asset = _asset(client, headers, sku="TEST-ORDER-001")
    client.post(
        "/inventory/orders/inbound",
        headers=headers,
        json={"asset_id": asset["id"], "quantity": 4, "supplier": "Test Supplier", "office": "Valencia"},
    )
    orders = client.get("/inventory/orders", headers=headers)
    assert orders.status_code == 200
    assert orders.json()[0]["asset_name"] == "Inventory test laptop"
    assert orders.json()[0]["sku"] == "TEST-ORDER-001"
    assert orders.json()[0]["user_uuid"]


def test_inventory_requires_authentication(client):
    assert client.get("/inventory/products").status_code == 401
    assert client.post(
        "/inventory/products",
        json={"name": "No auth", "sku": "NO-AUTH", "category": "hardware", "office": "Valencia"},
    ).status_code == 401