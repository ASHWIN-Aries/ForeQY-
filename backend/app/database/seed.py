import sqlite3
from pathlib import Path
from app.config import settings
from app.services.auth_service import hash_password
from app.services.evidence_service import process_and_index_evidence

DEMO_USERS = [
    {
        "name": "Elena Vance",
        "email": "admin@foreqy.local",
        "username": "admin",
        "password": "Admin@123",
        "role": "Administrator",
    },
    {
        "name": "Marcus Cole",
        "email": "investigator@foreqy.local",
        "username": "investigator",
        "password": "Investigator@123",
        "role": "Investigator",
    },
    {
        "name": "Priya Nair",
        "email": "analyst@foreqy.local",
        "username": "analyst",
        "password": "Analyst@123",
        "role": "Evidence Analyst",
    },
]

DEMO_CASES = [
    {
        "case_code": "CASE-001",
        "title": "Missing Laptop Incident",
        "description": (
            "Investigation into the disappearance of a Dell Latitude 7440 forensic workstation "
            "(Asset Tag: FQ-LT-409) from Lab Room 3B at Veridian Analytics Corp on November 14, 2026."
        ),
        "category": "Corporate Asset Theft",
        "status": "Open",
        "folder": "case_001",
        "evidence": [
            ("01_initial_incident_report.txt", "Incident Report"),
            ("02_witness_statement_alex_mercer.txt", "Witness Statement"),
            ("03_witness_statement_nina_patel.txt", "Witness Statement"),
            ("04_office_entry_register.txt", "Activity Log"),
            ("05_investigation_notes_and_comms.txt", "Communication Record"),
        ],
        "timeline": [
            ("2026-11-14", "09:00 AM", "Lab Room 3B unlocked and office opened by Security Officer Ray Thomas.", "04_office_entry_register.txt", 0),
            ("2026-11-14", "10:45 AM", "Junior Analyst Alex Mercer badged into Lab Room 3B.", "04_office_entry_register.txt", 0),
            ("2026-11-14", "11:15 AM", "Laptop FQ-LT-409 last confirmed present on Desk 4 (network telemetry & witness).", "01_initial_incident_report.txt", 0),
            ("2026-11-14", "11:28 AM", "Visitor Badge #VIS-14 (Victor Hale) accessed 3rd Floor Corridor Door.", "04_office_entry_register.txt", 0),
            ("2026-11-14", "11:30 AM", "Conflicting accounts: Alex Mercer reports Victor Hale entering Lab 3B; Nina Patel reports meeting Victor Hale in 2nd-floor cafeteria (11:30–11:50 AM).", "02_witness_statement_alex_mercer.txt", 1),
            ("2026-11-14", "12:14 PM", "Maintenance Pool Card #MNT-03 entered Lab Room 3B; individual in grey jacket seen near stairwell at ~12:15 PM.", "04_office_entry_register.txt", 1),
            ("2026-11-14", "01:30 PM", "Sarah Jenkins discovered laptop FQ-LT-409 missing and reported the incident.", "01_initial_incident_report.txt", 0),
            ("2026-11-14", "02:00 PM", "Witness statement recorded from Alex Mercer.", "02_witness_statement_alex_mercer.txt", 0),
        ],
    },
    {
        "case_code": "CASE-002",
        "title": "Office Equipment Disappearance",
        "description": (
            "Disappearance of a Zebra ZT411 thermal label printer and two encrypted IronKey USB tokens "
            "from Bay 7 Dispatch Office at Meridian Logistics Hub."
        ),
        "category": "Equipment Disappearance",
        "status": "Under Review",
        "folder": "case_002",
        "evidence": [
            ("01_incident_report.txt", "Incident Report"),
            ("02_employee_statement.txt", "Witness Statement"),
            ("03_equipment_register.txt", "Supporting Document"),
            ("04_activity_log.txt", "Activity Log"),
        ],
        "timeline": [
            ("2026-10-21", "08:00 AM", "Thermal printer ML-PRT-204 checked out to Bay 7 Dispatch.", "03_equipment_register.txt", 0),
            ("2026-10-21", "08:00 PM", "Evening shift handoff completed; printer and tokens confirmed inside cabinet.", "02_employee_statement.txt", 0),
            ("2026-10-21", "09:18 PM", "Loading Dock Gate 7 opened via manual override.", "04_activity_log.txt", 0),
            ("2026-10-22", "07:15 AM", "Morning dispatch staff discovered printer and IronKey tokens missing.", "01_incident_report.txt", 0),
        ],
    },
    {
        "case_code": "CASE-003",
        "title": "Document Misplacement Incident",
        "description": (
            "Chain-of-custody investigation into misplaced sealed audit binder AUD-2026-88 "
            "at Northbridge Legal Partners."
        ),
        "category": "Chain of Custody",
        "status": "Open",
        "folder": "case_003",
        "evidence": [
            ("01_case_report.txt", "Investigation Report"),
            ("02_interview_transcript.txt", "Interview Transcript"),
            ("03_document_movement_log.txt", "Activity Log"),
            ("04_investigator_notes.txt", "Investigation Report"),
        ],
        "timeline": [
            ("2026-12-02", "02:10 PM", "Binder AUD-2026-88 signed out from 4th Floor Records Vault by Claire Bennett.", "03_document_movement_log.txt", 0),
            ("2026-12-02", "03:35 PM", "Claire Bennett left Conference Room B leaving binder on table at Julian Cross's request.", "02_interview_transcript.txt", 0),
            ("2026-12-02", "03:45 PM", "Conference Room B cleared by Facilities Staff; no vault return scan recorded.", "03_document_movement_log.txt", 1),
            ("2026-12-02", "04:30 PM", "Binder confirmed missing during afternoon audit check.", "01_case_report.txt", 0),
        ],
    },
]


def seed_users(conn: sqlite3.Connection) -> None:
    for u in DEMO_USERS:
        existing = conn.execute(
            "SELECT id FROM Users WHERE username = ? OR email = ?",
            (u["username"], u["email"]),
        ).fetchone()
        if not existing:
            conn.execute(
                """
                INSERT INTO Users (name, email, username, password_hash, role)
                VALUES (?, ?, ?, ?, ?)
                """,
                (u["name"], u["email"], u["username"], hash_password(u["password"]), u["role"]),
            )
    conn.commit()


def seed_demo_data(conn: sqlite3.Connection) -> None:
    seed_users(conn)

    user_rows = conn.execute("SELECT id, username FROM Users").fetchall()
    user_map = {r["username"]: r["id"] for r in user_rows}

    for c_def in DEMO_CASES:
        existing_case = conn.execute(
            "SELECT id FROM Cases WHERE case_code = ?", (c_def["case_code"],)
        ).fetchone()

        if existing_case:
            case_id = existing_case["id"]
        else:
            cur = conn.execute(
                """
                INSERT INTO Cases (case_code, title, description, category, status)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    c_def["case_code"],
                    c_def["title"],
                    c_def["description"],
                    c_def["category"],
                    c_def["status"],
                ),
            )
            case_id = cur.lastrowid

        # Ensure demo investigator and analyst are assigned
        for uname in ("admin", "investigator", "analyst"):
            if uname in user_map:
                conn.execute(
                    "INSERT OR IGNORE INTO CaseAssignments (case_id, user_id) VALUES (?, ?)",
                    (case_id, user_map[uname]),
                )

        # Seed evidence files if not yet present
        case_folder = settings.DEMO_DATA_DIR / c_def["folder"]
        ev_id_by_name: dict[str, int] = {}

        for idx, (fname, category) in enumerate(c_def["evidence"], start=1):
            file_path = (case_folder / fname).resolve()
            if not file_path.exists():
                continue

            existing_ev = conn.execute(
                "SELECT id, evidence_code, processing_status FROM Evidence WHERE case_id = ? AND filename = ?",
                (case_id, fname),
            ).fetchone()

            if existing_ev:
                ev_id = existing_ev["id"]
                ev_code = existing_ev["evidence_code"]
                status_val = existing_ev["processing_status"]
            else:
                ev_code = f"EV-{case_id:03d}-{idx:04d}"
                cur = conn.execute(
                    """
                    INSERT INTO Evidence (
                        evidence_code, case_id, filename, category, file_path,
                        file_size, processing_status, uploaded_by
                    )
                    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
                    """,
                    (
                        ev_code,
                        case_id,
                        fname,
                        category,
                        str(file_path),
                        file_path.stat().st_size,
                        user_map.get("investigator"),
                    ),
                )
                ev_id = cur.lastrowid
                status_val = "pending"

            ev_id_by_name[fname] = ev_id

            if status_val != "indexed":
                process_and_index_evidence(
                    db=conn,
                    evidence_id=ev_id,
                    evidence_code=ev_code,
                    case_id=case_id,
                    filename=fname,
                    category=category,
                    file_path=file_path,
                )

        # Seed timeline events if empty for this case
        existing_tl = conn.execute(
            "SELECT COUNT(*) AS cnt FROM TimelineEvents WHERE case_id = ?", (case_id,)
        ).fetchone()["cnt"]
        if existing_tl == 0:
            for ev_date, ev_time, desc, src_fname, is_uncertain in c_def["timeline"]:
                ev_id = ev_id_by_name.get(src_fname)
                if ev_id:
                    conn.execute(
                        """
                        INSERT INTO TimelineEvents (case_id, event_date, event_time, description, evidence_id, is_uncertain)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (case_id, ev_date, ev_time, desc, ev_id, is_uncertain),
                    )
    conn.commit()
