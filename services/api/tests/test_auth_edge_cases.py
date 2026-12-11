from datetime import UTC, datetime, timedelta

from jose import jwt

from api.config import get_settings
from api.database import get_database


def register(client, email="edge@example.com", password="safe-password-123"):
    return client.post("/users", json={"email": email, "password": password})


def login(client, email="edge@example.com", password="safe-password-123"):
    return client.post("/auth/login", data={"username": email, "password": password})


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def reset_claims(*, subject="edge", purpose="password_reset", expires=None):
    settings = get_settings()
    return jwt.encode(
        {
            "sub": subject,
            "purpose": purpose,
            "iat": datetime.now(UTC),
            "exp": expires or datetime.now(UTC) + timedelta(minutes=10),
            "jti": "test-reset-token",
        },
        settings.secret_key.get_secret_value(),
        algorithm=settings.algorithm,
    )


def test_email_normalization_and_inactive_account_policy(client):
    created = register(client, email="  EDGE@example.com  ")
    # Pydantic normalizes whitespace and case in email inputs.
    assert created.status_code == 201
    assert created.json()["email"] == "edge@example.com"
    assert register(client).status_code == 409

    database = get_database()
    database.users.update({"is_active": False})
    assert login(client).status_code == 401
    issued = jwt.encode(
        {"sub": database.users.all()[0]["id"], "exp": datetime.now(UTC) + timedelta(minutes=10)},
        get_settings().secret_key.get_secret_value(),
        algorithm=get_settings().algorithm,
    )
    assert client.get("/auth/me", headers=auth(issued)).status_code == 401


def test_bcrypt_password_limit_uses_utf8_bytes(client):
    valid = "é" * 36  # 72 UTF-8 bytes
    over_limit = "é" * 37
    assert register(client, password=valid).status_code == 201
    assert login(client, password=valid).status_code == 200
    assert login(client, password=over_limit).status_code == 401
    assert register(client, email="too-long@example.com", password=over_limit).status_code == 422


def test_auth_me_without_profile_and_user_not_found_paths(client):
    registration = register(client)
    assert registration.status_code == 201
    user = registration.json()
    token = login(client).json()["access_token"]
    database = get_database()
    database.profiles.truncate()
    assert client.get("/auth/me", headers=auth(token)).json()["profile"] is None
    assert client.get("/profiles/me", headers=auth(token)).status_code == 404
    assert client.get("/users/not-a-user", headers=auth(token)).status_code == 403

    # An administrator can distinguish an absent target from an unauthorized target.
    database.users.update({"role": "admin"}, doc_ids=[database.users.all()[0].doc_id])
    admin_token = login(client).json()["access_token"]
    assert client.get("/users/missing-user", headers=auth(admin_token)).status_code == 404
    assert client.put("/users/missing-user", headers=auth(admin_token), json={"email": "x@example.com"}).status_code == 404
    assert client.delete("/users/missing-user", headers=auth(admin_token)).status_code == 404
    assert user["id"]


def test_access_token_rejects_empty_and_non_string_subjects(client):
    register(client)
    settings = get_settings()
    for subject in (None, ""):
        token = jwt.encode(
            {"sub": subject, "exp": datetime.now(UTC) + timedelta(minutes=10)},
            settings.secret_key.get_secret_value(),
            algorithm=settings.algorithm,
        )
        assert client.get("/auth/me", headers=auth(token)).status_code == 401


def test_reset_rejects_wrong_purpose_and_expired_record(client):
    register(client)
    wrong_purpose = reset_claims(purpose="access")
    assert client.post(
        "/auth/reset-password", json={"token": wrong_purpose, "new_password": "new-safe-password-234"}
    ).status_code == 400

    expired = reset_claims()
    import hashlib

    database = get_database()
    user_id = database.users.all()[0]["id"]
    database.password_reset_tokens.insert(
        {
            "token_hash": hashlib.sha256(expired.encode()).hexdigest(),
            "user_id": user_id,
            "expires_at": (datetime.now(UTC) - timedelta(minutes=1)).isoformat(),
            "used": False,
        }
    )
    response = client.post(
        "/auth/reset-password", json={"token": expired, "new_password": "new-safe-password-234"}
    )
    assert response.status_code == 400
    assert database.password_reset_audit.all()[-1]["outcome"] == "rejected"
