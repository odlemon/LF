"""Seed the acknowledged-engagement fixture for the disposable Windows QA stack."""

import argparse
import http.client
import json
import os
import secrets
import tempfile
from pathlib import Path

import bcrypt
import psycopg


HOST = "127.0.0.1"
DB_PORT = 55432
API_PORT = 8080
DB_NAME = "postgres"
DB_USER = "lysp_local"
FIRM_UID = "firm_lysp"
DISPOSABLE_ROOT = Path(tempfile.gettempdir()) / "lysp-commercial-billing-pg"
EDITOR_PERMISSIONS = {
    "CLIENT_READ", "NEGOTIATION_READ", "RATEBOOK_READ", "RATEBOOK_WRITE", "RATEBOOK_ACTIVATE",
    "PREFLIGHT_READ", "PREFLIGHT_WRITE", "PREFLIGHT_PUBLISH",
}
REVIEWER_PERMISSIONS = {"CLIENT_READ", "RATEBOOK_READ", "RATEBOOK_ACTIVATE", "PREFLIGHT_READ", "PREFLIGHT_PUBLISH"}


def api(method, path, data=None, token=None):
    connection = http.client.HTTPConnection(HOST, API_PORT, timeout=10)
    headers = {"Content-Type": "application/json"} if data is not None else {}
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    try:
        connection.request(method, path, json.dumps(data) if data is not None else None, headers)
        response = connection.getresponse()
        if response.status != 200:
            raise RuntimeError(f"Local API {method} {path} returned HTTP {response.status}; expected 200.")
        return json.loads(response.read())
    finally:
        connection.close()


def seed_user(db, run, kind, permissions, permission_ids):
    uid = f"qa_rb_{kind}_{run}"
    email = f"qa.rb.{kind}.{run}@lysp-test.invalid"
    password = secrets.token_urlsafe(24)
    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()
    user_id = db.execute(
        """INSERT INTO users (uid, firm_uid, email, password, first_name, last_name, active,
                              status, password_changed_at, created_at, updated_at, is_deleted, version)
           VALUES (%s, %s, %s, %s, 'QA Ratebook', %s, true, 'ACTIVE', timezone('UTC', now()) - interval '1 second', now(), now(), false, 0)
           RETURNING id""",
        (uid, FIRM_UID, email, hashed, kind.title()),
    ).fetchone()[0]
    role_id = db.execute(
        """INSERT INTO roles (uid, firm_uid, name, description, created_at, updated_at, is_deleted, version)
           VALUES (%s, %s, %s, 'Disposable Ratebook QA', now(), now(), false, 0) RETURNING id""",
        (f"qa_rb_r_{kind}_{run}", FIRM_UID, f"QA_RB_{kind.upper()}_{run}"),
    ).fetchone()[0]
    for name in sorted(permissions):
        db.execute("INSERT INTO role_permissions (role_id, permission_id) VALUES (%s, %s)",
                   (role_id, permission_ids[name]))
    db.execute("INSERT INTO user_roles (user_id, role_id) VALUES (%s, %s)", (user_id, role_id))
    return {"uid": uid, "email": email, "password": password}


def seed_engagement(db, run, fixture, firm_name, editor):
    client = f"qa_rb_client_{run}"
    negotiation = f"qa_rb_deal_{run}"
    pack = f"qa_rb_pack_{run}"
    contact = f"qa.rb.client.{run}@lysp-test.invalid"
    suffix = run.upper()
    title = f"{fixture['matterTitle']} · {suffix}"
    client_name = f"{fixture['clientName']} · {suffix}"
    external_client_number = f"QA-RB-C-{suffix}"
    matter_reference = f"QA-RB-M-{suffix}"
    currency = fixture["currency"]
    scope = "Synthetic due diligence and transaction support for an energy storage acquisition."
    schedule = [
        {"feeEarnerLevelCode": grade, "feeEarnerLevelName": name, "description": description,
         "phaseName": "Transaction support", "hours": hours, "hourlyRate": fixture["gradeRates"][grade],
         "amount": hours * fixture["gradeRates"][grade]}
        for grade, name, description, hours in [
            ("ASSOC", "Associate", "Due diligence and document review", 12),
            ("PARTNER", "Partner", "Transaction oversight", 4),
        ]
    ]
    agreed_fees = sum(line["amount"] for line in schedule)
    db.execute(
        """INSERT INTO client_profiles (uid, firm_uid, name, type, tier, contact_email, contact_name,
                                         country, created_at, updated_at, created_by, updated_by)
           VALUES (%s, %s, %s, 'CORPORATE', 'STANDARD', %s, 'QA Client Reviewer',
                   'United Kingdom', now(), now(), %s, %s)""",
        (client, FIRM_UID, client_name, contact, editor["uid"], editor["uid"]),
    )
    db.execute(
        """INSERT INTO negotiations (uid, firm_uid, client_profile_uid, subject, matter_title, client_name,
                                     currency, scope_summary, status, current_round, started_at, ended_at,
                                     sent_at, closed_at, sent_by_email, portal_user_email, latest_gross_fees,
                                     updated_at, created_by, updated_by)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'CLIENT_APPROVED', 1, now(), now(), now(), now(),
                   %s, %s, %s, now(), %s, %s)""",
        (negotiation, FIRM_UID, client, title, title, client_name, currency, scope, editor["email"], contact,
         agreed_fees, editor["uid"], editor["uid"]),
    )
    db.execute(
        """INSERT INTO engagement_packs (uid, firm_uid, negotiation_uid, client_profile_uid, status,
                                          matter_title, client_name, firm_name, currency, agreed_gross_fees,
                                          scope_summary, governing_law, rate_schedule_json, letter_body_html,
                                          generated_at, generated_by_email, sent_at, sent_by_email,
                                          acknowledged_at, acknowledged_by_email, updated_at, created_by, updated_by)
           VALUES (%s, %s, %s, %s, 'ACKNOWLEDGED', %s, %s, %s, %s, %s, %s, 'England and Wales', %s,
                   '<p>Synthetic QA engagement for acquisition support.</p>', now(), %s, now(), %s,
                   now(), %s, now(), %s, %s)""",
        (pack, FIRM_UID, negotiation, client, title, client_name, firm_name, currency, agreed_fees, scope,
         json.dumps(schedule), editor["email"], editor["email"], contact, editor["uid"], editor["uid"]),
    )
    return client, negotiation, pack, client_name, title, external_client_number, matter_reference


def seed_database(run, fixture):
    password = (DISPOSABLE_ROOT / "local-check-password.txt").read_text(encoding="utf-8-sig").strip()
    with psycopg.connect(host=HOST, hostaddr=HOST, port=DB_PORT, dbname=DB_NAME, user=DB_USER, password=password,
                         connect_timeout=5, sslmode="disable", options="-c search_path=public") as db:
        database, address, port, data_directory = db.execute(
            "SELECT current_database(), host(inet_server_addr()), inet_server_port(), current_setting('data_directory')"
        ).fetchone()
        if (database, address, port) != (DB_NAME, HOST, DB_PORT) or (
            Path(data_directory).resolve() != (DISPOSABLE_ROOT / "cluster").resolve()
        ):
            raise RuntimeError("Database identity does not match the agreed disposable Lysp cluster.")
        required_tables = ("users", "roles", "permissions", "role_permissions", "user_roles", "firms",
                           "client_profiles", "negotiations", "engagement_packs", "ratebook_agreements")
        missing = [name for name in required_tables if db.execute("SELECT to_regclass(%s)", (name,)).fetchone()[0] is None]
        if missing:
            raise RuntimeError("Waiting for Liquibase tables: " + ", ".join(missing))
        firm = db.execute("SELECT name FROM firms WHERE uid = %s AND is_deleted = false", (FIRM_UID,)).fetchone()
        if firm is None:
            raise RuntimeError("Waiting for the local firm bootstrap (firm_lysp).")
        permission_ids = dict(db.execute(
            "SELECT name, id FROM permissions WHERE name = ANY(%s) AND is_deleted = false",
            (sorted(EDITOR_PERMISSIONS | REVIEWER_PERMISSIONS),),
        ).fetchall())
        missing_permissions = (EDITOR_PERMISSIONS | REVIEWER_PERMISSIONS) - permission_ids.keys()
        if missing_permissions:
            raise RuntimeError("Waiting for permission registration: " + ", ".join(sorted(missing_permissions)))

        editor = seed_user(db, run, "editor", EDITOR_PERMISSIONS, permission_ids)
        reviewer = seed_user(db, run, "reviewer", REVIEWER_PERMISSIONS, permission_ids)
        return editor, reviewer, *seed_engagement(db, run, fixture, firm[0], editor)


def write_run_env(editor, reviewer, client, negotiation, client_name, matter_title, external_client_number, matter_reference):
    output = Path(tempfile.mkdtemp(prefix="lysp-ratebook-qa-")) / "playwright.env"
    env = {
        "LYSP_QA_LOCAL_ONLY": "1",
        "PLAYWRIGHT_BASE_URL": "http://localhost:3001",
        "LYSP_QA_BACKEND_ORIGIN": f"http://{HOST}:{API_PORT}",
        "NEXT_PUBLIC_API_URL": f"http://localhost:{API_PORT}",
        "BACKEND_API_URL": f"http://{HOST}:{API_PORT}/api",
        "LYSP_QA_EDITOR_EMAIL": editor["email"],
        "LYSP_QA_EDITOR_PASSWORD": editor["password"],
        "LYSP_QA_REVIEWER_EMAIL": reviewer["email"],
        "LYSP_QA_REVIEWER_PASSWORD": reviewer["password"],
        "LYSP_QA_CLIENT_PROFILE_UID": client,
        "LYSP_QA_NEGOTIATION_UID": negotiation,
        "LYSP_QA_CLIENT_NAME": client_name,
        "LYSP_QA_MATTER_TITLE": matter_title,
        "LYSP_QA_EXTERNAL_CLIENT_NUMBER": external_client_number,
        "LYSP_QA_MATTER_REFERENCE": matter_reference,
    }
    with os.fdopen(os.open(output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w", encoding="utf-8") as handle:
        handle.writelines(f"{key}={value}\n" for key, value in env.items())
    return output


def verify_login(actor, permissions):
    login = api("POST", "/api/v1/auth/login", {"email": actor["email"], "password": actor["password"]})
    token = login.get("token")
    if not token:
        raise RuntimeError("The local login did not return a firm token.")
    me = api("GET", "/api/v1/auth/me", token=token)
    granted = {permission["name"] for role in me.get("roles", []) for permission in role.get("permissions", [])}
    if me.get("uid") != actor["uid"] or not permissions <= granted:
        raise RuntimeError("The signed-in QA user or permission set differs from the seeded fixture.")
    return token


def verify_engagement(token, fixture, client, negotiation, pack, client_name, matter_title):
    confirmed = api("GET", f"/api/v1/negotiations/{negotiation}/engagement-pack", token=token)
    expected = {"id": pack, "clientProfileUid": client, "status": "ACKNOWLEDGED",
                "clientName": client_name, "matterTitle": matter_title, "currency": fixture["currency"]}
    grades = {line["feeEarnerLevelCode"]: line["hourlyRate"] for line in confirmed.get("rateSchedule", [])}
    if any(confirmed.get(key) != value for key, value in expected.items()) or grades != fixture["gradeRates"]:
        raise RuntimeError("The acknowledged engagement returned by the local API differs from the fixture.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed-disposable-local", action="store_true", required=True)
    parser.parse_args()
    fixture = json.loads(Path(__file__).with_name("engagement.json").read_text(encoding="utf-8"))
    run = secrets.token_hex(5)
    editor, reviewer, client, negotiation, pack, client_name, matter_title, external_client_number, matter_reference = seed_database(run, fixture)
    output = write_run_env(editor, reviewer, client, negotiation, client_name, matter_title, external_client_number, matter_reference)
    print(f"Seeded synthetic client {client}, negotiation {negotiation}, and pack {pack}.", flush=True)
    print(f"Playwright env file (credentials kept local): {output}", flush=True)
    editor_token = verify_login(editor, EDITOR_PERMISSIONS)
    verify_login(reviewer, REVIEWER_PERMISSIONS)
    verify_engagement(editor_token, fixture, client, negotiation, pack, client_name, matter_title)
    print("Verified both local firm logins, permissions, acknowledged pack, and accepted GBP rate schedule.")


if __name__ == "__main__":
    try:
        main()
    except psycopg.Error as error:
        raise SystemExit(f"Local seed database error: {type(error).__name__}; SQLSTATE={error.sqlstate}; "
                         f"table={error.diag.table_name}; column={error.diag.column_name}") from None
    except (OSError, http.client.HTTPException) as error:
        raise SystemExit(f"Local seed could not reach a required file or service: {type(error).__name__}") from None
    except RuntimeError as error:
        raise SystemExit(str(error)) from None
