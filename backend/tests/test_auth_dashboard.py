import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database.db import db_session
from app.database.schema import init_schema
from app.database.seed import seed_users


@pytest.fixture(scope="module")
def client():
    with db_session() as conn:
        init_schema(conn)
        seed_users(conn)
    with TestClient(app) as c:
        yield c


def test_health(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_login_and_me_and_logout(client: TestClient):
    # Invalid login
    bad = client.post("/api/auth/login", json={"identifier": "investigator", "password": "wrong"})
    assert bad.status_code == 401

    # Valid login by username
    res = client.post("/api/auth/login", json={"identifier": "investigator", "password": "Investigator@123"})
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["role"] == "Investigator"
    token = data["access_token"]

    # /api/auth/me
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "investigator"

    # /api/dashboard
    dash = client.get("/api/dashboard", headers={"Authorization": f"Bearer {token}"})
    assert dash.status_code == 200
    assert "stats" in dash.json()

    # Logout revokes token
    out = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert out.status_code == 200

    me_after = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401
