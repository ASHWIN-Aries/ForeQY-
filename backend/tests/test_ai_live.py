import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.database.db import db_session
from app.database.schema import init_schema
from app.database.seed import seed_demo_data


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


@pytest.mark.skipif(not settings.GROQ_API_KEY, reason="GROQ_API_KEY not configured")
def test_live_rag_supported_conflicting_and_insufficient(client: TestClient):
    token = _login(client, "investigator", "Investigator@123")
    headers = {"Authorization": f"Bearer {token}"}

    cases = client.get("/api/cases", headers=headers).json()
    case_001 = next(c for c in cases if c["case_code"] == "CASE-001")

    # 1. Supported factual question
    r1 = client.post(
        "/api/ai/query",
        headers=headers,
        json={"case_id": case_001["id"], "question": "When was the laptop FQ-LT-409 last seen?"},
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert ("11:15" in d1["answer"] or "11:55" in d1["answer"])
    assert len(d1["citations"]) >= 1
    assert d1["evidence_status"] in ("Supported by evidence", "Partially supported")
    conv_id = d1["conversation_id"]

    # 2. Multi-turn follow-up + conflicting witness statements
    r2 = client.post(
        "/api/ai/query",
        headers=headers,
        json={
            "case_id": case_001["id"],
            "question": "Are there any differences between the witness statements regarding Victor Hale?",
            "conversation_id": conv_id,
        },
    )
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["conversation_id"] == conv_id
    assert len(d2["citations"]) >= 1

    # 3. Insufficient evidence question
    r3 = client.post(
        "/api/ai/query",
        headers=headers,
        json={
            "case_id": case_001["id"],
            "question": "What is the suspect vehicle license plate number?",
        },
    )
    assert r3.status_code == 200
    d3 = r3.json()
    assert d3["evidence_status"] == "Insufficient evidence"
    assert "Insufficient evidence" in d3["answer"]

    # 4. Timeline
    tl = client.get(f"/api/cases/{case_001['id']}/timeline", headers=headers)
    assert tl.status_code == 200
    assert len(tl.json()) >= 5

    # 5. Case Summary
    summ = client.post("/api/ai/summary", headers=headers, json={"case_id": case_001["id"]})
    assert summ.status_code == 200
    assert "case_overview" in summ.json()

    # 6. Contradiction Finder
    comp = client.post("/api/ai/compare", headers=headers, json={"case_id": case_001["id"]})
    assert comp.status_code == 200
    assert "inconsistencies" in comp.json()

    # 7. Evidence Gap Detection
    gaps = client.post("/api/ai/gaps", headers=headers, json={"case_id": case_001["id"]})
    assert gaps.status_code == 200
    assert "missing_elements" in gaps.json()

    # 8. Evidence Relationship Map
    graph = client.post("/api/ai/graph", headers=headers, json={"case_id": case_001["id"]})
    assert graph.status_code == 200
    assert "nodes" in graph.json() and "edges" in graph.json()

    # 9. Notes & Bookmarks
    note = client.post(
        f"/api/cases/{case_001['id']}/notes",
        headers=headers,
        json={"title": "Key Observation", "content": "Verify MNT-03 card holder.", "note_type": "note"},
    )
    assert note.status_code == 201
    notes_list = client.get(f"/api/cases/{case_001['id']}/notes", headers=headers)
    assert notes_list.status_code == 200
    assert len(notes_list.json()) >= 1

    # 10. Admin Realtime Overview
    admin_token = _login(client, "admin", "Admin@123")
    adm = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {admin_token}"})
    assert adm.status_code == 200
    assert "metrics" in adm.json() and "recent_activity" in adm.json()

    # 11. Casual greeting + contextual follow-up + conversation rename/pin/delete
    greet = client.post(
        "/api/ai/query",
        headers=headers,
        json={"case_id": case_001["id"], "question": "hello"},
    )
    assert greet.status_code == 200
    g_conv_id = greet.json()["conversation_id"]
    assert "ForeQY" in greet.json()["answer"] or "investigate" in greet.json()["answer"].lower()

    patch_conv = client.patch(
        f"/api/conversations/{g_conv_id}",
        headers=headers,
        json={"title": "Pinned Greeting Chat", "is_pinned": True},
    )
    assert patch_conv.status_code == 200
    assert patch_conv.json()["title"] == "Pinned Greeting Chat"
    assert patch_conv.json()["is_pinned"] == 1

    del_conv = client.delete(f"/api/conversations/{g_conv_id}", headers=headers)
    assert del_conv.status_code == 200
