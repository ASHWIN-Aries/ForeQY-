import io
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database.db import db_session
from app.database.schema import init_schema
from app.database.seed import seed_demo_data
from app.rag.vector_store import query_case_evidence


@pytest.fixture(scope="module")
def client():
    with db_session() as conn:
        init_schema(conn)
        seed_demo_data(conn)
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, username: str, password: str) -> str:
    r = client.post("/api/auth/login", json={"identifier": username, "password": password})
    assert r.status_code == 200
    return r.json()["access_token"]


def test_demo_cases_and_evidence_seeded(client: TestClient):
    token = _login(client, "investigator", "Investigator@123")
    headers = {"Authorization": f"Bearer {token}"}

    cases_resp = client.get("/api/cases", headers=headers)
    assert cases_resp.status_code == 200
    cases = cases_resp.json()
    codes = {c["case_code"] for c in cases}
    assert {"CASE-001", "CASE-002", "CASE-003"}.issubset(codes)

    case_001 = next(c for c in cases if c["case_code"] == "CASE-001")
    ev_resp = client.get(f"/api/cases/{case_001['id']}/evidence", headers=headers)
    assert ev_resp.status_code == 200
    ev_list = ev_resp.json()
    assert len(ev_list) >= 5
    assert all(e["processing_status"] == "indexed" for e in ev_list)


def test_rbac_and_case_isolation(client: TestClient):
    admin_token = _login(client, "admin", "Admin@123")
    analyst_token = _login(client, "analyst", "Analyst@123")
    inv_token = _login(client, "investigator", "Investigator@123")

    # Analyst cannot create a case
    r_forbidden = client.post(
        "/api/cases",
        headers={"Authorization": f"Bearer {analyst_token}"},
        json={"title": "Unauthorized Case", "description": "Should fail"},
    )
    assert r_forbidden.status_code == 403

    # Admin creates a restricted case assigned ONLY to admin
    r_create = client.post(
        "/api/cases",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "title": "Admin Only Restricted Case",
            "description": "Isolated case",
            "assigned_user_ids": [],
        },
    )
    assert r_create.status_code == 201
    restricted_id = r_create.json()["id"]

    # Investigator is NOT assigned -> 403
    r_inv_get = client.get(
        f"/api/cases/{restricted_id}",
        headers={"Authorization": f"Bearer {inv_token}"},
    )
    assert r_inv_get.status_code == 403


def test_upload_index_and_delete_evidence(client: TestClient):
    inv_token = _login(client, "investigator", "Investigator@123")
    headers = {"Authorization": f"Bearer {inv_token}"}

    cases = client.get("/api/cases", headers=headers).json()
    case_002 = next(c for c in cases if c["case_code"] == "CASE-002")

    sample_txt = b"Supplemental ForeQY note: Bay 7 keycard reader calibrated at 06:45 PM."
    files = {"file": ("supplemental_note.txt", io.BytesIO(sample_txt), "text/plain")}
    data = {"category": "Supporting Document"}

    up_resp = client.post(
        f"/api/cases/{case_002['id']}/evidence",
        headers=headers,
        files=files,
        data=data,
    )
    assert up_resp.status_code == 201
    created = up_resp.json()
    assert created["processing_status"] == "indexed"

    # Detail endpoint returns extracted text
    det = client.get(f"/api/evidence/{created['id']}", headers=headers)
    assert det.status_code == 200
    assert "Bay 7 keycard reader calibrated" in det.json()["extracted_text"]

    # Delete removes evidence & vectors
    del_resp = client.delete(f"/api/evidence/{created['id']}", headers=headers)
    assert del_resp.status_code == 200

    after = client.get(f"/api/evidence/{created['id']}", headers=headers)
    assert after.status_code == 404


def test_vector_retrieval_case_isolation(client: TestClient):
    inv_token = _login(client, "investigator", "Investigator@123")
    headers = {"Authorization": f"Bearer {inv_token}"}
    cases = client.get("/api/cases", headers=headers).json()

    case_001 = next(c for c in cases if c["case_code"] == "CASE-001")
    case_002 = next(c for c in cases if c["case_code"] == "CASE-002")

    hits_1 = query_case_evidence(case_001["id"], "When was laptop FQ-LT-409 last seen?", top_k=4)
    assert len(hits_1) > 0
    assert all(h["case_id"] == case_001["id"] for h in hits_1)

    hits_2 = query_case_evidence(case_002["id"], "laptop FQ-LT-409", top_k=4)
    assert all(h["case_id"] == case_002["id"] for h in hits_2)
