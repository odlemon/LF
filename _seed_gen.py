#!/usr/bin/env python3
"""Generates the full seed SQL for Harrington Sloane LLP. Writes to _seed.sql."""
import random
import string
from datetime import date, datetime, timedelta

random.seed(42)
FIRM = "firm_lysp"
ADMIN_UID = "0R7WFFHPR61RS"
OUT = []

def sql_str(s):
    if s is None:
        return "NULL"
    return "'" + str(s).replace("'", "''") + "'"

def sql_num(n):
    return "NULL" if n is None else str(n)

def sql_bool(b):
    return "TRUE" if b else "FALSE"

def sql_date(d):
    return "NULL" if d is None else f"'{d.isoformat()}'"

def sql_ts(d):
    return "NULL" if d is None else f"'{d.isoformat(sep=' ')}'"

_seq = [0]
def uid(prefix="0S"):
    _seq[0] += 1
    rand = ''.join(random.choices(string.ascii_uppercase + string.digits, k=9))
    return f"{prefix}{_seq[0]:04d}{rand}"[:20]

def rand_dt(start: date, end: date):
    delta = (end - start).days
    d = start + timedelta(days=random.randint(0, max(delta, 0)))
    return datetime(d.year, d.month, d.day, random.randint(8, 19), random.randint(0, 59))

TODAY = date(2026, 9, 15)

# ---------------------------------------------------------------------------
# Reference pools
# ---------------------------------------------------------------------------
OFFICES = ["NYC", "DC", "CHI", "LA", "SF", "HOU", "BOS"]
OFFICE_NAMES = {"NYC": "New York, NY", "DC": "Washington, D.C.", "CHI": "Chicago, IL",
                "LA": "Los Angeles, CA", "SF": "San Francisco, CA", "HOU": "Houston, TX", "BOS": "Boston, MA"}

PRACTICE_AREAS = [
    ("Mergers & Acquisitions", "MA", 32),
    ("Private Equity", "PE", 30),
    ("Capital Markets", "CM", 28),
    ("Banking & Finance", "BF", 27),
    ("Antitrust & Competition", "AT", 30),
    ("Litigation & Dispute Resolution", "LIT", 26),
    ("Restructuring & Insolvency", "RES", 29),
    ("Real Estate", "RE", 24),
    ("Employment & Labor", "EMP", 25),
    ("Intellectual Property", "IP", 27),
    ("Tax", "TAX", 28),
    ("Regulatory & Compliance", "REG", 26),
    ("Energy & Infrastructure", "ENR", 27),
    ("Technology Transactions", "TECH", 25),
]

FEE_LEVELS = [
    ("Partner", "PARTNER", 1, (1150, 1950)),
    ("Senior Counsel", "SR_COUNSEL", 2, (1050, 1400)),
    ("Counsel", "COUNSEL", 3, (950, 1250)),
    ("Senior Associate", "SR_ASSOC", 4, (850, 1100)),
    ("Associate", "ASSOC", 5, (650, 950)),
    ("Junior Associate", "JR_ASSOC", 6, (550, 750)),
    ("Paralegal", "PARALEGAL", 7, (350, 500)),
    ("Trainee / Law Clerk", "TRAINEE", 8, (250, 350)),
]

FIRST_NAMES_M = ["James","Robert","Michael","David","William","Richard","Thomas","Charles","Daniel","Matthew",
                  "Anthony","Mark","Steven","Paul","Andrew","Joshua","Kenneth","Kevin","Brian","George",
                  "Edward","Ronald","Jason","Jeffrey","Ryan","Gregory","Eric","Stephen","Patrick","Nathan"]
FIRST_NAMES_F = ["Mary","Patricia","Jennifer","Linda","Elizabeth","Barbara","Susan","Jessica","Sarah","Karen",
                  "Lisa","Nancy","Betty","Margaret","Sandra","Ashley","Emily","Michelle","Amanda","Melissa",
                  "Deborah","Laura","Stephanie","Rebecca","Sharon","Cynthia","Kathleen","Amy","Angela","Victoria"]
LAST_NAMES = ["Harrington","Sloane","Whitfield","Marshall","Bennett","Callahan","Donovan","Ashford","Prescott",
              "Winslow","Carrington","Delacroix","Fairweather","Grantham","Hawthorne","Ingram","Kensington",
              "Lockhart","Mercer","Norwood","Ogilvie","Pemberton","Quincy","Radcliffe","Sinclair","Thackeray",
              "Underwood","Vance","Wexford","Yarrow","Blackwood","Chandler","Dunmore","Ellsworth","Fitzgerald",
              "Gallagher","Hensley","Ivarsson","Jansen","Kowalski","Lindqvist","Monroe","Nakamura","O'Brien",
              "Patel","Reyes","Santoro","Tran","Vasquez","Whitmore","Xiong","Yates","Zimmerman"]

def rand_name():
    first = random.choice(FIRST_NAMES_M + FIRST_NAMES_F)
    last = random.choice(LAST_NAMES)
    return first, last

CLIENT_NAMES = [
    ("Meridian Holdings Inc.", "CORPORATE"), ("Calderon Capital Partners", "FINANCIAL_INSTITUTION"),
    ("Northbridge Energy Corp.", "CORPORATE"), ("Vantage Technologies Inc.", "CORPORATE"),
    ("Sterling Financial Group", "FINANCIAL_INSTITUTION"), ("Aldridge Pharmaceuticals", "CORPORATE"),
    ("Corbin Industrial LLC", "CORPORATE"), ("Halcyon Retail Group", "CORPORATE"),
    ("Pinnacle Ventures LP", "FINANCIAL_INSTITUTION"), ("Ashcombe Biosciences", "CORPORATE"),
    ("Redwood Infrastructure Partners", "FINANCIAL_INSTITUTION"), ("Ferrous Metals Corp.", "CORPORATE"),
    ("Blue Harbor Logistics", "CORPORATE"), ("Solstice Renewable Power", "CORPORATE"),
    ("Granite Peak Capital", "FINANCIAL_INSTITUTION"), ("Emberline Media Holdings", "CORPORATE"),
    ("Cascade Health Systems", "CORPORATE"), ("Ironwood Consumer Brands", "CORPORATE"),
    ("Continental Grain & Foods", "CORPORATE"), ("Beacon Semiconductor Inc.", "CORPORATE"),
    ("Harborview Insurance Group", "FINANCIAL_INSTITUTION"), ("Westfield Aerospace Corp.", "CORPORATE"),
    ("Silverline Data Systems", "CORPORATE"), ("Crestwood Hospitality Group", "CORPORATE"),
    ("Anchor Point Capital", "FINANCIAL_INSTITUTION"), ("Delmarva Utilities Corp.", "CORPORATE"),
    ("Fenwick Automotive Group", "CORPORATE"), ("Highgate Real Estate Partners", "FINANCIAL_INSTITUTION"),
    ("Juniper Ridge Biotech", "CORPORATE"), ("Kestrel Defense Systems", "CORPORATE"),
    ("Lumen Financial Services", "FINANCIAL_INSTITUTION"), ("Marlowe Consumer Goods", "CORPORATE"),
    ("Novagate Software Inc.", "CORPORATE"), ("Overland Mining Corp.", "CORPORATE"),
    ("Prairie State Agriculture", "CORPORATE"), ("Quarrystone Materials", "CORPORATE"),
]
US_STATES = ["NY","CA","IL","TX","MA","FL","GA","PA","OH","NC","WA","CO","AZ","NJ","VA"]
INTL = ["United Kingdom", "Canada", "Germany"]

MATTER_CODES = ["Meridian","Northstar","Atlas","Sequoia","Ironclad","Harbor","Falcon","Everest","Zenith",
                 "Compass","Beacon","Vanguard","Odyssey","Pinnacle","Horizon","Catalyst","Summit","Keystone",
                 "Frontier","Anchor","Traverse","Pathfinder","Bastion","Sentinel","Meridian II","Crossroads"]
MATTER_TYPES = [
    ("Acquisition", "MA"), ("Buyout", "PE"), ("IPO", "CM"), ("Debt Financing", "BF"),
    ("Merger Clearance", "AT"), ("Commercial Litigation", "LIT"), ("Chapter 11 Restructuring", "RES"),
    ("Portfolio Acquisition", "RE"), ("Executive Separation", "EMP"), ("Patent Licensing", "IP"),
    ("Cross-Border Tax Structuring", "TAX"), ("Regulatory Investigation", "REG"),
    ("Project Finance", "ENR"), ("SaaS Platform Acquisition", "TECH"),
]

print(f"Loaded {len(PRACTICE_AREAS)} practice areas, {len(FEE_LEVELS)} fee levels, {len(CLIENT_NAMES)} client names")

NOW = datetime(2026, 9, 15, 12, 0, 0)
SYS = "system"

def insert(table, cols, rows):
    if not rows:
        return
    OUT.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES")
    lines = []
    for row in rows:
        lines.append("  (" + ", ".join(row) + ")")
    OUT.append(",\n".join(lines) + ";\n")

# ---------------------------------------------------------------------------
# Practice areas
# ---------------------------------------------------------------------------
pa_uid = {}
rows = []
for name, code, target in PRACTICE_AREAS:
    u = uid("0PA")
    pa_uid[code] = u
    rows.append([sql_str(u), sql_str(FIRM), sql_str(name), sql_str(code), sql_str(f"{name} practice group."),
                 sql_bool(True), sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0",
                 sql_num(target)])
insert("practice_areas", ["uid","firm_uid","name","code","description","active","created_at","updated_at",
                            "created_by","updated_by","is_deleted","version","target_margin_pct"], rows)

# ---------------------------------------------------------------------------
# Fee earner levels
# ---------------------------------------------------------------------------
fel_uid = {}
rows = []
for name, code, sort_order, (lo, hi) in FEE_LEVELS:
    u = uid("0FE")
    fel_uid[code] = u
    cost_rate = round(lo * 0.42, 2)  # internal cost basis well under billed rate
    rows.append([sql_str(u), sql_str(FIRM), sql_str(name), sql_str(code), str(sort_order),
                 sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0", sql_num(cost_rate)])
insert("fee_earner_levels", ["uid","firm_uid","name","code","sort_order","created_at","updated_at",
                               "created_by","updated_by","is_deleted","version","cost_rate"], rows)

# ---------------------------------------------------------------------------
# Rate cards + entries (2024 archived, 2025 active, 2026 draft)
# ---------------------------------------------------------------------------
def level_rate(code, year):
    lo, hi = dict((c, r) for _, c, _, r in FEE_LEVELS)[code]
    base = lo + (hi - lo) * 0.55
    # ~4.2%/year compounding off the 2025 active card, so any year 2021-2026 resolves.
    factor = 1.042 ** (year - 2025)
    return round(base * factor, -1) + 5  # end in a believable non-round number

rate_card_uid = {}
rc_rows = []
for year, status, eff, exp in [
    (2024, "ARCHIVED", date(2024,1,1), date(2024,12,31)),
    (2025, "ACTIVE", date(2025,1,1), None),
    (2026, "DRAFT", date(2026,1,1), None),
]:
    u = uid("0RC")
    rate_card_uid[year] = u
    rc_rows.append([sql_str(u), sql_str(FIRM), sql_str(f"Standard {year} US Rate Card"), sql_str("USD"),
                     sql_date(eff), sql_date(exp), sql_str(status), sql_ts(NOW), sql_ts(NOW),
                     sql_str(SYS), sql_str(SYS), sql_bool(False), "0", "NULL"])
insert("rate_cards", ["uid","firm_uid","name","currency","effective_date","expiry_date","status",
                        "created_at","updated_at","created_by","updated_by","is_deleted","version","office_code"], rc_rows)

rce_rows = []
PREMIUM_PAS = ["MA", "PE", "RE"]
for year in (2024, 2025, 2026):
    rc = rate_card_uid[year]
    for name, code, _, _ in FEE_LEVELS:
        rate = level_rate(code, year)
        rce_rows.append([sql_str(uid("0RE")), sql_str(rc), sql_str(fel_uid[code]), "NULL",
                          sql_num(rate), sql_str("USD"), sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS),
                          sql_bool(False), "0"])
    if year == 2025:
        # practice-area-specific overrides for premium practices, Partner & Senior Associate only
        for pcode in PREMIUM_PAS:
            for lvl_code, mult in (("PARTNER", 1.18), ("SR_ASSOC", 1.12)):
                base = level_rate(lvl_code, year)
                rce_rows.append([sql_str(uid("0RE")), sql_str(rc), sql_str(fel_uid[lvl_code]), sql_str(pa_uid[pcode]),
                                  sql_num(round(base*mult, -1)+5), sql_str("USD"), sql_ts(NOW), sql_ts(NOW),
                                  sql_str(SYS), sql_str(SYS), sql_bool(False), "0"])
insert("rate_card_entries", ["uid","rate_card_uid","fee_earner_level_uid","practice_area_uid","hourly_rate",
                               "currency","created_at","updated_at","created_by","updated_by","is_deleted","version"], rce_rows)

# ---------------------------------------------------------------------------
# FX rates
# ---------------------------------------------------------------------------
fx_rows = []
for quote, rate in [("GBP", 0.7912), ("EUR", 0.9234), ("CAD", 1.3567), ("AUD", 1.5321), ("CHF", 0.8845)]:
    fx_rows.append([sql_str(uid("0FX")), sql_str(FIRM), sql_str("USD"), sql_str(quote), sql_num(rate),
                     sql_date(TODAY), sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False),
                     "0", sql_str("ECB")])
insert("exchange_rates", ["uid","firm_uid","base_currency","quote_currency","rate","as_of_date","created_at",
                            "updated_at","created_by","updated_by","is_deleted","version","source"], fx_rows)

# ---------------------------------------------------------------------------
# Guardrails
# ---------------------------------------------------------------------------
insert("firm_guardrails", ["uid","firm_uid","min_margin_pct","discount_auto_max_pct","discount_partner_max_pct",
                             "discount_above_partner_approver","created_at","updated_at","created_by","updated_by",
                             "is_deleted","version","default_cost_ratio_pct"],
       [[sql_str(uid("0GD")), sql_str(FIRM), "32.00", "5.00", "15.00", sql_str("COMMITTEE"), sql_ts(NOW), sql_ts(NOW),
         sql_str(SYS), sql_str(SYS), sql_bool(False), "0", "58.00"]])

# ---------------------------------------------------------------------------
# Approval stage definitions (kept: Partner, then Finance)
# ---------------------------------------------------------------------------
insert("approval_stage_definitions", ["uid","firm_uid","sequence_no","stage_name","approver_permission",
                                        "trigger_min_discount_pct","trigger_min_amount","created_at","updated_at",
                                        "created_by","updated_by","is_deleted","version"],
       [[sql_str(uid("0AS")), sql_str(FIRM), "1", sql_str("Partner"), sql_str("SCENARIO_APPROVE"), "NULL", "NULL",
         sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0"],
        [sql_str(uid("0AS")), sql_str(FIRM), "2", sql_str("Finance"), sql_str("SCENARIO_APPROVE_FINANCE"), "10.00",
         "NULL", sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0"]])

print(f"rate_card_entries={len(rce_rows)}  fx={len(fx_rows)}")

# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------
# Bcrypt hash for 'Harrington2026!' (all seeded users share this password, admin's own login
# was already changed separately and is left untouched here).
DEFAULT_PW_HASH = "$2b$10$eImiTXuWVxfM37uY4JANjQ==REPLACED=="  # placeholder, replaced below
import bcrypt
DEFAULT_PW_HASH = bcrypt.hashpw(b"Harrington2026!", bcrypt.gensalt(rounds=10)).decode()

user_uid = {}
user_roles_links = []  # (user_uid, role_name)
users_rows = []

def add_user(first, last, email, role_name, office, active=True):
    u = uid("0US")
    user_uid[email] = u
    users_rows.append([sql_str(u), sql_str(FIRM), sql_str(email), sql_str(DEFAULT_PW_HASH), sql_str(first),
                        sql_str(last), "NULL", sql_str("ACTIVE" if active else "INACTIVE"), sql_bool(active),
                        "NULL", sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0", "NULL"])
    user_roles_links.append((email, role_name))
    return u

used_names = set()
def unique_name():
    while True:
        f, l = rand_name()
        if (f, l) not in used_names:
            used_names.add((f, l))
            return f, l

def email_for(first, last):
    return f"{first.lower()}.{last.lower().replace(chr(39),'')}@harringtonsloane.com"

# The app has no separate "Firm Admin" role distinct from SUPER_ADMIN -- admin@lysp.ai (kept from
# cleanup) already covers that persona ("sees and can do everything"), so no redundant admin
# logins are created here. Billing role covers the operations/billing back office instead.
def add_role_user(role, office, count):
    created = []
    for _ in range(count):
        f, l = unique_name()
        email = email_for(f, l)
        add_user(f, l, email, role, office)
        created.append((f, l, email))
    return created

# Operations lead(s) -- BILLING role covers firm ops in this app's model; use PRICING_DIRECTOR /
# BILLING / AUDITOR for the operational back-office, PARTNER for practice leadership.
billing_team = add_role_user("BILLING", "NYC", 4)
partners = add_role_user("PARTNER", None, 8)
bdms = add_role_user("BDM", None, 5)
crms = add_role_user("CRM", None, 5)
finance_team = add_role_user("FINANCE", "NYC", 4)
pricing_team = add_role_user("PRICING_DIRECTOR", "NYC", 4)
auditors = add_role_user("AUDITOR", "NYC", 2)

insert("users", ["uid","firm_uid","email","password","first_name","last_name","phone_number","status","active",
                   "last_login_at","created_at","updated_at","created_by","updated_by","is_deleted","version",
                   "password_changed_at"], users_rows)

# user_roles: look up role.id via a correlated subquery on (firm_uid, name) -- roles already exist
# (AdminUserSeeder created them). Written as INSERT ... SELECT so we don't need the numeric ids.
OUT.append("-- user_roles: link each seeded user to their firm role by name")
for email, role_name in user_roles_links:
    OUT.append(
        f"INSERT INTO user_roles (user_id, role_id) "
        f"SELECT u.id, r.id FROM users u, roles r "
        f"WHERE u.email = {sql_str(email)} AND r.firm_uid = {sql_str(FIRM)} AND r.name = {sql_str(role_name)};"
    )

print(f"users={len(users_rows)}")

# ---------------------------------------------------------------------------
# Clients
# ---------------------------------------------------------------------------
client_uid = {}
client_tier = {}
clients_rows = []
CONTACT_TITLES = ["General Counsel", "Deputy General Counsel", "VP Legal", "Chief Financial Officer",
                   "Head of Corporate Development", "Associate General Counsel"]

tiers = (["STRATEGIC"] * 5) + (["PREFERRED"] * 13) + (["STANDARD"] * (len(CLIENT_NAMES) - 18))
random.shuffle(tiers)

clients_rows = []
for i, (name, ctype) in enumerate(CLIENT_NAMES):
    u = uid("0CL")
    client_uid[name] = u
    tier = tiers[i]
    client_tier[name] = tier
    country = "United States" if random.random() > 0.12 else random.choice(INTL)
    cf, cl = unique_name()
    contact_name = f"{cf} {cl}"
    domain = name.lower().split(" ")[0].replace(",", "").replace(".", "")
    contact_email = f"{cf.lower()}.{cl.lower()}@{domain}.com"
    clients_rows.append([sql_str(u), sql_str(FIRM), sql_str(name), sql_str(ctype), sql_str(tier),
                          sql_str(contact_email), sql_str(contact_name), sql_str(country),
                          sql_ts(rand_dt(date(2022,1,1), date(2024,6,30))), sql_ts(NOW),
                          sql_str(SYS), sql_str(SYS), sql_bool(False), "0"])
insert("client_profiles", ["uid","firm_uid","name","type","tier","contact_email","contact_name","country",
                             "created_at","updated_at","created_by","updated_by","is_deleted","version"], clients_rows)

print(f"clients={len(clients_rows)}  strategic={sum(1 for t in client_tier.values() if t=='STRATEGIC')}  "
      f"preferred={sum(1 for t in client_tier.values() if t=='PREFERRED')}")

# ---------------------------------------------------------------------------
# Client portal users (6 clients get portal access)
# ---------------------------------------------------------------------------
portal_clients = random.sample(list(CLIENT_NAMES), 6)
cpu_rows = []
for name, _ in portal_clients:
    cf, cl = unique_name()
    domain = name.lower().split(" ")[0].replace(",", "").replace(".", "")
    email = f"{cf.lower()}.{cl.lower()}@{domain}.com"
    cpu_rows.append([sql_str(uid("0CP")), sql_str(client_uid[name]), sql_str(FIRM), sql_str(email),
                      sql_str(f"{cf} {cl}"), "NULL", "NULL", sql_bool(True), sql_ts(NOW), sql_ts(NOW),
                      sql_str(SYS), sql_str(SYS), sql_bool(False), "0",
                      sql_str(DEFAULT_PW_HASH), sql_bool(False), sql_ts(NOW)])
insert("client_portal_users", ["uid","client_profile_uid","firm_uid","email","name","invite_token",
                                 "invite_expiry","active","created_at","updated_at","created_by","updated_by",
                                 "is_deleted","version","password_hash","must_change_password","password_changed_at"],
       cpu_rows)
print(f"client_portal_users={len(cpu_rows)}: {[n for n,_ in portal_clients]}")

# ---------------------------------------------------------------------------
# Data Room: datasets + documents, then the five record-type tables
# ---------------------------------------------------------------------------
def new_dataset(name, category, status, total, processed, failed, skipped, total_records, source, pstart, pend):
    u = uid("0DS")
    completed = status in ("COMPLETE", "PARTIAL")
    rows = [[sql_str(u), sql_str(FIRM), sql_str(name), sql_str(category), sql_str(f"{name} ingested from {source}."),
             sql_str(status), str(total), str(processed), str(failed), str(skipped), str(total_records),
             sql_str(source), sql_date(pstart), sql_date(pend),
             sql_ts(rand_dt(date(2026,6,1), date(2026,8,20))) if completed else "NULL",
             sql_ts(rand_dt(date(2026,6,1), date(2026,8,25))) if completed else "NULL",
             sql_bool(False), sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), "0"]]
    insert("data_room_datasets", ["uid","firm_uid","name","category","description","status","total_documents",
                                    "processed_documents","failed_documents","skipped_documents","total_records",
                                    "source_system","period_start","period_end","processing_started_at",
                                    "processing_completed_at","is_deleted","created_at","updated_at","created_by",
                                    "updated_by","version"], rows)
    return u

def new_document(dataset_u, category, filename, ftype, status, extracted, attempted, failed_n):
    u = uid("0DD")
    file_u = uid("0FM")
    insert("data_room_documents", ["uid","dataset_uid","firm_uid","category","file_uid","original_filename",
                                     "file_type","file_size_bytes","status","records_extracted","rows_attempted",
                                     "rows_failed","column_mapping_status","processed_at","retry_count",
                                     "is_deleted","created_at","updated_at","created_by","updated_by","version"],
           [[sql_str(u), sql_str(dataset_u), sql_str(FIRM), sql_str(category), sql_str(file_u), sql_str(filename),
             sql_str(ftype), str(random.randint(80_000, 4_200_000)), sql_str(status), str(extracted),
             str(attempted), str(failed_n), sql_str("MAPPED" if status == "PROCESSED" else "PARTIAL"),
             sql_ts(rand_dt(date(2026,6,1), date(2026,8,25))), "0", sql_bool(False), sql_ts(NOW), sql_ts(NOW),
             sql_str(SYS), sql_str(SYS), "0"]])
    return u

YEARS = [2021, 2022, 2023, 2024, 2025]
PA_LIST = [c for _, c, _ in PRACTICE_AREAS]

# --- Past Matters dataset(s): ~260 records across 3 datasets/years ---
pm_rows = []
matter_ref_seq = 1000
for ds_i, (yr_lo, yr_hi, n) in enumerate([(2021,2022,90), (2023,2024,95), (2025,2025,55)]):
    ds = new_dataset(f"Past Matters {yr_lo}-{yr_hi}", "PAST_MATTERS", "COMPLETE", 1, 1, 0, 0, n,
                      "Intapp", date(yr_lo,1,1), date(yr_hi,12,31))
    doc = new_document(ds, "PAST_MATTERS", f"past_matters_{yr_lo}_{yr_hi}.csv", "CSV", "PROCESSED", n, n, 0)
    for _ in range(n):
        matter_ref_seq += 1
        pa_code = random.choice(PA_LIST)
        pa_name = dict((c, n_) for n_, c, _ in PRACTICE_AREAS)[pa_code]
        cname, ctype = random.choice(CLIENT_NAMES)
        year = random.randint(yr_lo, yr_hi)
        start = rand_dt(date(year,1,1), date(year,10,1)).date()
        dur = random.randint(30, 420)
        end = start + timedelta(days=dur)
        est_hours = round(random.uniform(120, 3200), 1)
        variance = random.uniform(-0.12, 0.28)
        actual_hours = round(est_hours * (1 + variance), 1)
        blended_rate = level_rate("SR_ASSOC", min(year, 2025)) * 0.8
        total_fee = round(actual_hours * blended_rate, 2)
        est_fee = round(est_hours * blended_rate, 2)
        margin = round(random.uniform(24, 44), 2)
        model = random.choice(["FIXED_FEE","HOURLY","HOURLY_WITH_CAP","HYBRID","BLENDED"])
        outcome = random.choices(["WON","LOST","SETTLED","ONGOING"], weights=[55,10,20,15])[0]
        complexity = random.choices(["LOW","MEDIUM","HIGH"], weights=[25,50,25])[0]
        partner_h = round(actual_hours*random.uniform(0.05,0.12),1)
        sr_h = round(actual_hours*random.uniform(0.15,0.25),1)
        assoc_h = round(actual_hours*random.uniform(0.35,0.50),1)
        para_h = round(max(actual_hours - partner_h - sr_h - assoc_h, 0),1)
        pm_rows.append([sql_str(uid("0PM")), sql_str(FIRM), sql_str(doc), sql_str(ds),
                         sql_str(f"HS-{year}-{matter_ref_seq}"),
                         sql_str(f"{random.choice(MATTER_CODES)} - {dict((c,t) for t,c in MATTER_TYPES).get(pa_code,'Advisory')}"),
                         sql_str(pa_code), sql_str(pa_name), sql_str(cname), sql_str(ctype), sql_str("United States"),
                         sql_num(total_fee), sql_str("USD"), sql_num(est_fee),
                         sql_num(round((total_fee-est_fee)/est_fee*100,2)), sql_num(est_hours), sql_num(actual_hours),
                         sql_num(round((actual_hours-est_hours)/est_hours*100,2)), sql_str(model), sql_str(outcome),
                         sql_str(complexity), sql_date(start), sql_date(end), str(dur), sql_num(partner_h),
                         sql_num(sr_h), sql_num(assoc_h), sql_num(para_h), sql_num(margin),
                         sql_str("Ingested matter history record."), "NULL", sql_bool(False), sql_ts(NOW), sql_ts(NOW),
                         "0", sql_str(SYS), sql_str(SYS)])
insert("past_matter_records", ["uid","firm_uid","document_uid","dataset_uid","matter_reference","matter_title",
        "practice_area_code","practice_area_name","client_name","client_type","jurisdiction","total_fee","currency",
        "estimated_fee","fee_variance_pct","estimated_hours","actual_hours","hours_variance_pct","pricing_model",
        "outcome","complexity","matter_start_date","matter_end_date","duration_days","partner_hours",
        "senior_associate_hours","associate_hours","paralegal_hours","margin_pct","notes","raw_row_data",
        "is_deleted","created_at","updated_at","version","created_by","updated_by"], pm_rows)
print(f"past_matter_records={len(pm_rows)}")

# --- Time Entries dataset: ~160 records ---
te_rows = []
ds_te = new_dataset("Time Entries 2025-2026", "TIME_ENTRIES", "COMPLETE", 1, 1, 0, 0, 160, "Aderant",
                     date(2025,1,1), date(2026,8,31))
doc_te = new_document(ds_te, "TIME_ENTRIES", "time_entries_export.csv", "CSV", "PROCESSED", 160, 160, 0)
TASK_DESCS = ["Diligence review", "Draft and revise agreement", "Client call", "Regulatory research",
              "Negotiation prep", "Closing mechanics", "Internal strategy discussion", "Document review",
              "Court filing preparation", "Term sheet drafting"]
for _ in range(160):
    fcode = random.choices(["PARTNER","SR_COUNSEL","COUNSEL","SR_ASSOC","ASSOC","JR_ASSOC","PARALEGAL"],
                            weights=[10,8,10,18,25,17,12])[0]
    f, l = unique_name()
    rate = level_rate(fcode, 2026)
    hours = round(random.uniform(0.5, 9.5), 1)
    billed = random.random() > 0.08
    written_off = (not billed) and random.random() > 0.4
    amt = round(hours*rate,2) if billed else 0
    entry_date = rand_dt(date(2025,6,1), date(2026,8,31)).date()
    te_rows.append([sql_str(uid("0TE")), sql_str(FIRM), sql_str(doc_te), sql_str(ds_te),
                     sql_str(f"HS-{entry_date.year}-{random.randint(1000,1999)}"), sql_str(f"{f} {l}"),
                     sql_str(fcode), sql_num(hours), sql_str(random.choice(TASK_DESCS)),
                     sql_str(random.choice(["Diligence","Drafting","Advisory","Negotiation","Filing"])),
                     sql_date(entry_date), sql_num(rate), sql_num(amt), sql_str("USD"), sql_bool(billed),
                     sql_bool(written_off), sql_str(random.choice(PA_LIST)), "NULL", sql_bool(False),
                     sql_ts(NOW), sql_ts(NOW), "0", sql_str(SYS), sql_str(SYS)])
insert("time_entry_records", ["uid","firm_uid","document_uid","dataset_uid","matter_reference","fee_earner_name",
        "fee_earner_level_code","hours_logged","task_description","task_category","entry_date","billed_rate",
        "billed_amount","currency","is_billed","is_written_off","practice_area_code","raw_row_data","is_deleted",
        "created_at","updated_at","version","created_by","updated_by"], te_rows)
print(f"time_entry_records={len(te_rows)}")

# --- Billing History dataset: ~70 invoices ---
bh_rows = []
ds_bh = new_dataset("Billing History 2024-2026", "BILLING_HISTORY", "COMPLETE", 1, 1, 0, 0, 70, "Aderant",
                     date(2024,1,1), date(2026,8,31))
doc_bh = new_document(ds_bh, "BILLING_HISTORY", "billing_history_export.csv", "CSV", "PROCESSED", 70, 70, 0)
for i in range(70):
    cname, ctype = random.choice(CLIENT_NAMES)
    inv_date = rand_dt(date(2024,1,1), date(2026,8,15)).date()
    total = round(random.uniform(45_000, 2_450_000), 2)
    status = random.choices(["PAID","PARTIALLY_PAID","OUTSTANDING","OVERDUE"], weights=[62,12,16,10])[0]
    paid = total if status == "PAID" else round(total*random.uniform(0.2,0.8),2) if status=="PARTIALLY_PAID" else 0
    outstanding = round(total - paid, 2)
    due = inv_date + timedelta(days=30)
    days_to_pay = (due - inv_date).days + random.randint(-5, 25) if status == "PAID" else None
    bh_rows.append([sql_str(uid("0BH")), sql_str(FIRM), sql_str(doc_bh), sql_str(ds_bh),
                     sql_str(f"HS-{inv_date.year}-{1000+i}"), sql_str(cname), sql_str(ctype),
                     sql_str(f"INV-{inv_date.year}-{4000+i}"), sql_date(inv_date), sql_date(due),
                     sql_num(total), sql_num(paid), sql_num(outstanding), sql_str("USD"),
                     sql_str(random.choice(PA_LIST)), sql_str(status),
                     sql_num(days_to_pay) if days_to_pay is not None else "NULL", "NULL", sql_bool(False),
                     sql_ts(NOW), sql_ts(NOW), "0", sql_str(SYS), sql_str(SYS)])
insert("billing_history_records", ["uid","firm_uid","document_uid","dataset_uid","matter_reference","client_name",
        "client_type","invoice_number","invoice_date","due_date","total_amount","paid_amount","outstanding_amount",
        "currency","practice_area_code","payment_status","days_to_payment","raw_row_data","is_deleted",
        "created_at","updated_at","version","created_by","updated_by"], bh_rows)
print(f"billing_history_records={len(bh_rows)}")

# --- Rate Card History dataset: progression 2021-2025 across all levels ---
rch_rows = []
ds_rch = new_dataset("Rate Card History 2021-2025", "RATE_CARD_HISTORY", "COMPLETE", 1, 1, 0, 0,
                      len(FEE_LEVELS)*5, "Manual export", date(2021,1,1), date(2025,12,31))
doc_rch = new_document(ds_rch, "RATE_CARD_HISTORY", "rate_history_2021_2025.csv", "CSV", "PROCESSED",
                        len(FEE_LEVELS)*5, len(FEE_LEVELS)*5, 0)
for yr in range(2021, 2026):
    for name, code, _, _ in FEE_LEVELS:
        rch_rows.append([sql_str(uid("0RH")), sql_str(FIRM), sql_str(doc_rch), sql_str(ds_rch),
                          sql_str(f"Standard {yr} US Rate Card"), sql_str(code), sql_str(name), "NULL",
                          sql_num(level_rate(code, yr)), sql_str("USD"), str(yr), "NULL", "NULL", "NULL",
                          sql_bool(False), sql_ts(NOW), sql_ts(NOW), "0", sql_str(SYS), sql_str(SYS)])
insert("rate_card_history_records", ["uid","firm_uid","document_uid","dataset_uid","rate_card_name",
        "fee_earner_level_code","fee_earner_level_name","practice_area_code","hourly_rate","currency",
        "effective_year","client_name","client_type","raw_row_data","is_deleted","created_at","updated_at",
        "version","created_by","updated_by"], rch_rows)
print(f"rate_card_history_records={len(rch_rows)}")

# --- Market Benchmarks dataset: ~32 rows across practice areas + levels ---
mb_rows = []
ds_mb = new_dataset("Market Benchmarks 2025", "MARKET_BENCHMARKS", "COMPLETE", 1, 1, 0, 0, 32,
                     "Above the Law Salary/Rate Survey", date(2025,1,1), date(2025,12,31))
doc_mb = new_document(ds_mb, "MARKET_BENCHMARKS", "market_benchmarks_2025.csv", "CSV", "PROCESSED", 32, 32, 0)
for pcode in PA_LIST:
    pname = dict((c, n_) for n_, c, _ in PRACTICE_AREAS)[pcode]
    for lvl_code in ("PARTNER", "SR_ASSOC"):
        lvl_name = dict((c, n_) for n_, c, _, _ in FEE_LEVELS)[lvl_code]
        base = level_rate(lvl_code, 2025)
        low, med, high = round(base*0.85,-1), round(base*1.0,-1), round(base*1.22,-1)
        mb_rows.append([sql_str(uid("0MB")), sql_str(FIRM), sql_str(doc_mb), sql_str(ds_mb),
                         sql_str("Am Law 100 Rate Survey"), sql_str(pcode), sql_str(pname),
                         sql_str("United States"), sql_str(lvl_code), sql_str(lvl_name), sql_num(low),
                         sql_num(med), sql_num(high), sql_str("USD"), "2025", sql_str("AM_LAW_100"), "NULL",
                         sql_bool(False), sql_ts(NOW), sql_ts(NOW), "0", sql_str(SYS), sql_str(SYS)])
insert("market_benchmark_records", ["uid","firm_uid","document_uid","dataset_uid","source_name",
        "practice_area_code","practice_area_name","jurisdiction","fee_earner_level_code","fee_earner_level_name",
        "low_rate","median_rate","high_rate","currency","survey_year","firm_size","raw_row_data","is_deleted",
        "created_at","updated_at","version","created_by","updated_by"], mb_rows)
print(f"market_benchmark_records={len(mb_rows)}")

# --- One PARTIAL dataset to show the failure/mapping-issue handling realistically ---
ds_partial = new_dataset("Legacy Time Entries (pre-2024 system)", "TIME_ENTRIES", "PARTIAL", 1, 0, 1, 0, 0,
                          "Legacy Carpe Diem export", date(2019,1,1), date(2020,12,31))
new_document(ds_partial, "TIME_ENTRIES", "legacy_carpe_diem_export.xlsx", "XLSX", "PROCESSING_FAILED", 0, 340, 340)

# ---------------------------------------------------------------------------
# Pricing requests + full downstream chain
# ---------------------------------------------------------------------------
PHASE_TEMPLATES = {
    "MA": ["Diligence", "SPA & Negotiation", "Regulatory", "Closing"],
    "PE": ["Diligence", "Fund Documents & Negotiation", "Regulatory", "Closing"],
    "CM": ["Structuring", "Drafting & Due Diligence", "Regulatory Filings", "Pricing & Closing"],
    "BF": ["Term Sheet", "Documentation", "Due Diligence", "Closing"],
    "AT": ["Filing Preparation", "Regulatory Engagement", "Clearance"],
    "LIT": ["Case Assessment", "Discovery", "Motion Practice", "Trial Prep"],
    "RES": ["Assessment", "Plan Negotiation", "Court Process", "Emergence"],
    "RE": ["Diligence", "Documentation", "Closing"],
    "EMP": ["Investigation", "Negotiation", "Documentation"],
    "IP": ["Portfolio Review", "Drafting", "Prosecution"],
    "TAX": ["Structuring Analysis", "Documentation", "Filing"],
    "REG": ["Scoping", "Investigation Response", "Remediation"],
    "ENR": ["Diligence", "Project Documents", "Regulatory", "Financial Close"],
    "TECH": ["Diligence", "Agreement Drafting", "Closing"],
}
LEVEL_MIX = {  # typical share of hours by fee-earner level for a mid-size deal team
    "PARTNER": 0.06, "SR_COUNSEL": 0.04, "COUNSEL": 0.08, "SR_ASSOC": 0.20,
    "ASSOC": 0.32, "JR_ASSOC": 0.20, "PARALEGAL": 0.10,
}

pr_uid = {}
pricing_requests_rows = []
conflict_checks_rows = []
matter_scopes_rows = []
matter_phases_rows = []
phase_tasks_rows = []
scope_assumptions_rows = []
pricing_scenarios_rows = []
pricing_scenario_lines_rows = []
matter_meta = []  # (pr_uid, title, client, pa_code, office, scenario_uid_or_None, status_bucket)

REQUESTORS = [e for e in [em for em in user_uid] if any(rn==e for rn in [])]  # placeholder unused

def build_scope_and_scenario(pr_u, pa_code, matter_fee_target, office, currency, status,
                               assigned_partner_email, assigned_partner_name, submitted_at,
                               decision_comment, decided_at, decided_by_email):
    """Creates matter_scope + phases + tasks + assumptions + one scenario + lines.
    Returns (scenario_uid, gross_fees, margin_pct)."""
    scope_u = uid("0MS")
    matter_scopes_rows.append([sql_str(scope_u), sql_str(pr_u), sql_str(FIRM),
                                sql_ts(rand_dt(date(2026,1,1), date(2026,9,1))), sql_str(ADMIN_UID), "88",
                                sql_str("Scope generated from intake conversation and firm comparables."),
                                sql_bool(False), sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), "0"])
    phases = PHASE_TEMPLATES.get(pa_code, ["Scoping", "Execution", "Closing"])
    total_hours = matter_fee_target / (level_rate("SR_ASSOC", 2026) * 0.72)
    per_phase = total_hours / len(phases)
    scenario_lines = []
    gross_fees = 0.0
    for seq, pname in enumerate(phases, start=1):
        phase_u = uid("0MP")
        matter_phases_rows.append([sql_str(phase_u), sql_str(scope_u), sql_str(FIRM), sql_str(pname),
                                     sql_str(f"{pname} workstream."), str(seq), sql_bool(False), sql_ts(NOW),
                                     sql_ts(NOW), "0", sql_str(SYS), sql_str(SYS), sql_str(pa_uid[pa_code])])
        for lvl_code, share in LEVEL_MIX.items():
            hrs = round(per_phase * share * random.uniform(0.8, 1.2), 1)
            if hrs <= 0:
                continue
            task_u = uid("0PT")
            phase_tasks_rows.append([sql_str(task_u), sql_str(phase_u), sql_str(FIRM),
                                       sql_str(f"{pname}: {random.choice(TASK_DESCS)}"), sql_str(fel_uid[lvl_code]),
                                       sql_str(lvl_code), sql_num(hrs), sql_bool(False), sql_ts(NOW), sql_ts(NOW),
                                       "0", sql_str(SYS), sql_str(SYS)])
            rate = level_rate(lvl_code, 2026)
            amount = round(hrs * rate, 2)
            gross_fees += amount
            lvl_name = dict((c, n_) for n_, c, _, _ in FEE_LEVELS)[lvl_code]
            scenario_lines.append((pname, lvl_code, lvl_name, hrs, rate, amount))
    for i, atype in enumerate(["SCOPE_BOUNDARY", "PRICING_BASIS"]):
        scope_assumptions_rows.append([sql_str(uid("0SA")), sql_str(scope_u), sql_str(FIRM),
                                         sql_str(random.choice([
                                             "Assumes no material change in deal structure post-signing.",
                                             "Excludes antitrust filings outside the United States.",
                                             "Assumes client provides financial due diligence reports.",
                                             "Excludes post-closing integration advice.",
                                             "Assumes a single-jurisdiction regulatory review."])),
                                         sql_str(atype), str(i+1), sql_bool(False), sql_ts(NOW), sql_ts(NOW), "0",
                                         sql_str(SYS), sql_str(SYS)])
    cost = round(gross_fees * 0.60, 2)
    margin = round((gross_fees - cost) / gross_fees * 100, 2) if gross_fees else 0
    scenario_u = uid("0PS")
    assigned_partner_uid = user_uid.get(assigned_partner_email)
    pricing_scenarios_rows.append([sql_str(scenario_u), sql_str(FIRM), sql_str(pr_u), sql_str(scope_u),
                                     sql_str("Recommended scenario"), sql_str(random.choice(["FIXED_FEE","HYBRID","HOURLY_WITH_CAP"])),
                                     sql_str(status), sql_str(currency), sql_num(round(gross_fees,2)), sql_num(cost),
                                     sql_num(margin), "NULL", "1.0000", "0.00", "84",
                                     sql_str("Priced from firm comparables and current rate card."), sql_bool(True),
                                     sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0",
                                     sql_str(assigned_partner_uid) if assigned_partner_uid else "NULL",
                                     sql_str(assigned_partner_email), sql_str(assigned_partner_name),
                                     sql_str(ADMIN_UID), sql_str("admin@lysp.ai"), sql_ts(submitted_at),
                                     sql_str(decision_comment) if decision_comment else "NULL",
                                     sql_ts(decided_at) if decided_at else "NULL",
                                     sql_str(decided_by_email) if decided_by_email else "NULL", "NULL", "NULL",
                                     "NULL", "NULL", sql_str("standard"), "NULL", "1", sql_str("BLENDED")])
    for so, (pname, lvl_code, lvl_name, hrs, rate, amount) in enumerate(scenario_lines):
        pricing_scenario_lines_rows.append([sql_str(uid("0PL")), sql_str(FIRM), sql_str(scenario_u), "NULL",
                                              sql_str(pname), sql_str(fel_uid[lvl_code]), sql_str(lvl_code),
                                              sql_str(lvl_name), sql_str(f"{pname} - {lvl_name}"), sql_num(hrs),
                                              sql_num(rate), sql_num(amount), str(so), sql_ts(NOW), sql_ts(NOW),
                                              sql_str(SYS), sql_str(SYS), sql_bool(False), "0"])
    return scenario_u, round(gross_fees, 2), margin

print("scope builder ready")

partner_emails = [e for e, r in user_roles_links if r == "PARTNER"]
partner_names_by_email = {}
for row_email, role in user_roles_links:
    pass
# rebuild name lookup from users_rows isn't convenient; use a side dict populated in add_user
name_by_email = {}
def _capture_names():
    pass

# Simpler: re-derive from the partners list captured earlier (list of (first,last,email))
partner_lookup = {email: f"{f} {l}" for f, l, email in partners}
bdm_lookup = {email: f"{f} {l}" for f, l, email in bdms}

INTAKE_OPENERS = [
    "We've been engaged to advise on {matter}. Client wants a fixed-fee proposal if we can get comfortable with scope.",
    "New instruction from {client} on {matter}. Deal value is significant and timeline is tight.",
    "{client} has asked us to scope {matter}. They'll want the proposal within the week.",
]

STATUS_PLAN = (
    [("DRAFT", None)] * 5 +
    [("SCOPE_CONFIRMED", None)] * 4 +
    [("SCOPE_CONFIRMED", "PENDING_PARTNER")] * 4 +
    [("SCOPE_CONFIRMED", "PENDING_FINANCE")] * 3 +
    [("SCOPE_CONFIRMED", "APPROVED")] * 6 +
    [("SCOPE_CONFIRMED", "REJECTED")] * 3
)
random.shuffle(STATUS_PLAN)

matter_pool = list(MATTER_CODES)
random.shuffle(matter_pool)
type_pool = list(MATTER_TYPES) * 3
random.shuffle(type_pool)

pr_seq = 0
for req_status, scenario_status in STATUS_PLAN:
    pr_seq += 1
    cname, ctype = random.choice(CLIENT_NAMES)
    mtype, pa_code = type_pool[pr_seq % len(type_pool)]
    code_name = matter_pool[pr_seq % len(matter_pool)]
    title = f"Project {code_name} - {mtype} - {cname}"
    office = random.choices(OFFICES, weights=[35,15,15,10,10,8,7])[0]
    bdm_email = random.choice(bdms)[2]
    pr_u = uid("0PR")
    pr_uid[title] = pr_u
    created = rand_dt(date(2026,1,15), date(2026,9,5))
    chat_mode = {"DRAFT": random.choice(["GENERAL","SCOPING"])}.get(req_status, "SCOPE_CONFIRMED")
    pricing_requests_rows.append([sql_str(pr_u), sql_str(FIRM), sql_str(client_uid[cname]),
                                    sql_str(pa_uid[pa_code]), sql_str(title), sql_str(req_status),
                                    sql_str(bdm_email), sql_bool(False), sql_ts(created), sql_ts(created),
                                    sql_str(bdm_email), sql_str(bdm_email), "0", sql_str(chat_mode), sql_str(office)])

    # conflicts check: CLEARED for every request (ToolExecutor gates scope generation on this)
    conflict_checks_rows.append([sql_str(uid("0CC")), sql_str(FIRM), sql_str(pr_u), sql_str(client_uid[cname]),
                                   sql_str("CLEARED"), sql_str(bdm_email), sql_ts(created), sql_str(bdm_email),
                                   sql_ts(created), sql_str("No matching parties found in firm register."),
                                   sql_ts(created), sql_ts(created), sql_str(bdm_email), sql_str(bdm_email),
                                   sql_bool(False), "0"])

    # intake messages: opener + AI ack for every request
    msg1 = INTAKE_OPENERS[pr_seq % len(INTAKE_OPENERS)].format(matter=mtype.lower(), client=cname)
    insert("intake_messages", ["uid","pricing_request_uid","firm_uid","role","content","sequence","created_at"],
           [[sql_str(uid("0IM")), sql_str(pr_u), sql_str(FIRM), sql_str("USER"), sql_str(msg1), "1", sql_ts(created)],
            [sql_str(uid("0IM")), sql_str(pr_u), sql_str(FIRM), sql_str("AI"),
             sql_str("Understood. I've reviewed comparable matters and drafted a scope below for your confirmation."),
             "2", sql_ts(created + timedelta(minutes=2))]])

    matter_meta.append((pr_u, title, cname, pa_code, office, None, req_status, scenario_status))

    if req_status == "SCOPE_CONFIRMED":
        fee_target = random.uniform(180_000, 2_600_000)
        partner_email = random.choice(partner_emails)
        submitted_at = created + timedelta(days=random.randint(1,4))
        decided_at = submitted_at + timedelta(days=random.randint(1,6)) if scenario_status in ("APPROVED","REJECTED") else None
        decision_comment = None
        decided_email = None
        eff_status = scenario_status or "PENDING_PARTNER"
        if scenario_status == "APPROVED":
            decision_comment = "Approved - margin and scope are in line with guardrails."
            decided_email = partner_email
        elif scenario_status == "REJECTED":
            decision_comment = "Returned - discount exceeds partner authority for this matter size."
            decided_email = partner_email
        scen_u, gross, margin = build_scope_and_scenario(
            pr_u, pa_code, fee_target, office, "USD", eff_status, partner_email,
            partner_lookup[partner_email], submitted_at, decision_comment, decided_at, decided_email)
        matter_meta[-1] = (pr_u, title, cname, pa_code, office, scen_u, req_status, eff_status)

insert("pricing_requests", ["uid","firm_uid","client_profile_uid","practice_area_uid","title","status",
        "requested_by_uid","is_deleted","created_at","updated_at","created_by","updated_by","version",
        "chat_mode","office_code"], pricing_requests_rows)
insert("conflict_checks", ["uid","firm_uid","pricing_request_uid","client_profile_uid","status",
        "initiated_by_uid","initiated_at","cleared_by_uid","cleared_at","clearance_note","created_at",
        "updated_at","created_by","updated_by","is_deleted","version"], conflict_checks_rows)
insert("matter_scopes", ["uid","pricing_request_uid","firm_uid","confirmed_at","confirmed_by_uid",
        "ai_confidence","ai_reasoning","is_deleted","created_at","updated_at","created_by","updated_by",
        "version"], matter_scopes_rows)
insert("matter_phases", ["uid","matter_scope_uid","firm_uid","name","description","sequence","is_deleted",
        "created_at","updated_at","version","created_by","updated_by","practice_area_uid"], matter_phases_rows)
insert("phase_tasks", ["uid","matter_phase_uid","firm_uid","description","fee_earner_level_uid",
        "fee_earner_level_code","estimated_hours","is_deleted","created_at","updated_at","version",
        "created_by","updated_by"], phase_tasks_rows)
insert("scope_assumptions", ["uid","matter_scope_uid","firm_uid","description","assumption_type","sequence",
        "is_deleted","created_at","updated_at","version","created_by","updated_by"], scope_assumptions_rows)
insert("pricing_scenarios", ["uid","firm_uid","pricing_request_uid","matter_scope_uid","name","pricing_model",
        "status","currency","gross_fees","estimated_cost","margin_pct","cap_amount","hours_multiplier",
        "discount_pct","ai_confidence","ai_reasoning","is_preferred","created_at","updated_at","created_by",
        "updated_by","is_deleted","version","assigned_partner_user_uid","assigned_partner_email",
        "assigned_partner_name","submitted_by_user_uid","submitted_by_email","submitted_at","decision_comment",
        "decided_at","decided_by_email","return_comment","return_snapshot_json","change_summary_json",
        "confidence_drivers","confidence_method","generation_note","current_stage_sequence","cost_basis"],
       pricing_scenarios_rows)
insert("pricing_scenario_lines", ["uid","firm_uid","scenario_uid","phase_uid","phase_name",
        "fee_earner_level_uid","fee_earner_level_code","fee_earner_level_name","description","hours",
        "hourly_rate","amount","sort_order","created_at","updated_at","created_by","updated_by","is_deleted",
        "version"], pricing_scenario_lines_rows)

print(f"pricing_requests={len(pricing_requests_rows)}  scenarios={len(pricing_scenarios_rows)}  "
      f"phases={len(matter_phases_rows)}  tasks={len(phase_tasks_rows)}  scenario_lines={len(pricing_scenario_lines_rows)}")

# ---------------------------------------------------------------------------
# Negotiations (built from the APPROVED-scenario matters)
# ---------------------------------------------------------------------------
approved_matters = [m for m in matter_meta if m[7] == "APPROVED" and m[5]]
random.shuffle(approved_matters)
neg_rows = []
neg_round_rows = []
neg_rate_line_rows = []
neg_chat_rows = []

def find_scenario_row(scen_u):
    for r in pricing_scenarios_rows:
        if r[0] == sql_str(scen_u):
            return r
    return None

def scenario_lines_for(scen_u):
    return [r for r in pricing_scenario_lines_rows if r[2] == sql_str(scen_u)]

plan = ["SENT", "SENT", "NEGOTIATING", "NEGOTIATING", "CLIENT_APPROVED", "CLIENT_REJECTED"]
for i, (pr_u, title, cname, pa_code, office, scen_u, req_status, scenario_status) in enumerate(approved_matters[:6]):
    status = plan[i % len(plan)]
    srow = find_scenario_row(scen_u)
    gross = srow[8].strip("'") if isinstance(srow[8], str) else srow[8]
    gross_val = float(srow[8]) if srow[8] != "NULL" else 0
    margin_val = float(srow[10]) if srow[10] != "NULL" else 0
    cost_val = float(srow[9]) if srow[9] != "NULL" else 0
    partner_email = srow[24].strip("'")
    n_u = uid("0NG")
    sent_at = rand_dt(date(2026,6,1), date(2026,8,20))
    closed_at = sent_at + timedelta(days=random.randint(3,12)) if status in ("CLIENT_APPROVED","CLIENT_REJECTED") else None
    portal_email = None
    for pname, _ in portal_clients:
        if pname == cname:
            portal_email = f"portal-contact@{cname.lower().split()[0]}.com"
    neg_rows.append([sql_str(n_u), sql_str(f"NEG-{2026}-{1000+i}"), "NULL", sql_str(title),
                      sql_ts(sent_at), sql_ts(closed_at) if closed_at else "NULL", sql_str(status), sql_ts(sent_at),
                      sql_ts(NOW), sql_str(partner_email), sql_str(partner_email), sql_bool(False), "0",
                      sql_str(FIRM), sql_str(pr_u), sql_str(scen_u), sql_str(client_uid[cname]), sql_str(title),
                      sql_str(cname), sql_str("USD"),
                      sql_str("Pleased to share our proposal - happy to discuss scope on a call this week."),
                      sql_str("Full scope as confirmed during intake."), sql_ts(sent_at + timedelta(days=14)),
                      str(1 if status in ("SENT",) else 2), sql_ts(sent_at), sql_ts(closed_at) if closed_at else "NULL",
                      sql_str(partner_email), sql_str(portal_email) if portal_email else "NULL",
                      sql_num(round(gross_val,2))])

    # Round 1: opening offer (firm)
    r1_u = uid("0NR")
    neg_round_rows.append([sql_str(r1_u), sql_str(FIRM), sql_str(n_u), "1", sql_str("FIRM"),
                             sql_str("OPENING_OFFER"), sql_str("Initial proposal per confirmed scope."),
                             sql_str("USD"), sql_num(round(gross_val,2)), sql_num(round(cost_val,2)),
                             sql_num(margin_val), "0.00", sql_str(partner_email), sql_ts(sent_at), sql_ts(sent_at),
                             sql_str(partner_email), sql_str(partner_email), sql_bool(False), "0"])
    for so, ln in enumerate(scenario_lines_for(scen_u)):
        neg_rate_line_rows.append([sql_str(uid("0NL")), sql_str(FIRM), sql_str(n_u), sql_str(r1_u), ln[4], ln[6],
                                     ln[7], ln[8], ln[9], ln[10], ln[11], ln[12], str(so), sql_ts(sent_at),
                                     sql_ts(sent_at), sql_str(partner_email), sql_str(partner_email),
                                     sql_bool(False), "0"])
    neg_chat_rows.append([sql_str(uid("0NC")), sql_str(n_u), sql_str(FIRM), sql_str("FIRM"), sql_str("USER"),
                            sql_str("Proposal sent - let us know if you'd like to discuss."), "1", sql_ts(sent_at),
                            sql_ts(sent_at), sql_str(partner_email), sql_str(partner_email), sql_bool(False), "0"])

    if status in ("NEGOTIATING", "CLIENT_APPROVED", "CLIENT_REJECTED"):
        # Round 2: client counter
        r2_at = sent_at + timedelta(days=random.randint(2,5))
        counter_fees = round(gross_val * random.uniform(0.88, 0.96), 2)
        counter_discount = round((1 - counter_fees/gross_val) * 100, 2) if gross_val else 0
        r2_u = uid("0NR")
        neg_round_rows.append([sql_str(r2_u), sql_str(FIRM), sql_str(n_u), "2", sql_str("CLIENT"),
                                 sql_str("COUNTER"), sql_str("Could we get this closer to budget with a modest discount?"),
                                 sql_str("USD"), sql_num(counter_fees), sql_num(round(cost_val,2)),
                                 sql_num(round((counter_fees-cost_val)/counter_fees*100,2)),
                                 sql_num(counter_discount), "NULL", sql_ts(r2_at), sql_ts(r2_at), "NULL", "NULL",
                                 sql_bool(False), "0"])
        neg_chat_rows.append([sql_str(uid("0NC")), sql_str(n_u), sql_str(FIRM), sql_str("CLIENT"), sql_str("USER"),
                                sql_str("Appreciate the proposal - could we discuss a small discount given volume?"),
                                "2", sql_ts(r2_at), sql_ts(r2_at), sql_str(portal_email or "client"),
                                sql_str(portal_email or "client"), sql_bool(False), "0"])

        if status in ("CLIENT_APPROVED", "CLIENT_REJECTED"):
            r3_at = r2_at + timedelta(days=random.randint(1,4))
            final_action = "ACCEPT" if status == "CLIENT_APPROVED" else "REJECT"
            final_fees = counter_fees if status == "CLIENT_APPROVED" else gross_val
            r3_u = uid("0NR")
            neg_round_rows.append([sql_str(r3_u), sql_str(FIRM), sql_str(n_u), "3",
                                     sql_str("FIRM" if status=="CLIENT_APPROVED" else "CLIENT"),
                                     sql_str(final_action),
                                     sql_str("Agreed - we can accommodate that." if status=="CLIENT_APPROVED"
                                             else "Budget does not allow us to proceed at this time."),
                                     sql_str("USD"), sql_num(round(final_fees,2)), sql_num(round(cost_val,2)),
                                     sql_num(round((final_fees-cost_val)/final_fees*100,2)) if final_fees else "0",
                                     sql_num(counter_discount if status=="CLIENT_APPROVED" else 0),
                                     sql_str(partner_email) if status=="CLIENT_APPROVED" else "NULL", sql_ts(r3_at),
                                     sql_ts(r3_at), sql_str(partner_email) if status=="CLIENT_APPROVED" else "NULL",
                                     sql_str(partner_email) if status=="CLIENT_APPROVED" else "NULL",
                                     sql_bool(False), "0"])

insert("negotiations", ["uid","reference_id","party_one_id","subject","started_at","ended_at","status",
        "created_at","updated_at","created_by","updated_by","is_deleted","version","firm_uid","pricing_request_uid",
        "scenario_uid","client_profile_uid","matter_title","client_name","currency","cover_message","scope_summary",
        "response_deadline","current_round","sent_at","closed_at","sent_by_email","portal_user_email",
        "latest_gross_fees"], neg_rows)
insert("negotiation_rounds", ["uid","firm_uid","negotiation_uid","round_number","party","action","comment",
        "currency","gross_fees","estimated_cost","margin_pct","discount_pct","created_by_email","created_at",
        "updated_at","created_by","updated_by","is_deleted","version"], neg_round_rows)
insert("negotiation_rate_lines", ["uid","firm_uid","negotiation_uid","round_uid","phase_name",
        "fee_earner_level_uid","fee_earner_level_code","fee_earner_level_name","description","hours",
        "hourly_rate","amount","sort_order","created_at","updated_at","created_by","updated_by","is_deleted",
        "version"], neg_rate_line_rows)
insert("negotiation_chat_messages", ["uid","negotiation_uid","firm_uid","side","role","content","sequence",
        "created_at","updated_at","created_by","updated_by","is_deleted","version"], neg_chat_rows)

print(f"negotiations={len(neg_rows)}  rounds={len(neg_round_rows)}  rate_lines={len(neg_rate_line_rows)}")

# ---------------------------------------------------------------------------
# Volume discount programs
# ---------------------------------------------------------------------------
vip_clients = [n for n, _ in CLIENT_NAMES if client_tier[n] in ("STRATEGIC", "PREFERRED")]
random.shuffle(vip_clients)
vdp_clients = vip_clients[:8]

vdp_rows, tier_rows, spend_rows, tce_rows, adj_rows = [], [], [], [], []
for i, cname in enumerate(vdp_clients):
    prog_u = uid("0VP")
    period_start, period_end = date(2026,1,1), date(2026,12,31)
    vdp_rows.append([sql_str(prog_u), sql_str(FIRM), sql_str(client_uid[cname]), sql_str("USD"),
                      sql_date(period_start), sql_date(period_end), sql_ts(NOW), sql_ts(NOW), sql_str(SYS),
                      sql_str(SYS), sql_bool(False), "0", sql_str("ACTIVE")])
    thresholds = [(500_000, 3.0), (1_500_000, 6.0), (3_000_000, 10.0)]
    tier_uids = []
    for (thresh, pct), tname in zip(thresholds, ("BRONZE","SILVER","GOLD")):
        t_u = uid("0VT")
        tier_uids.append((t_u, tname, thresh, pct))
        tier_rows.append([sql_str(t_u), sql_str(prog_u), sql_str(tname), sql_num(thresh), sql_num(pct),
                            str(["BRONZE","SILVER","GOLD"].index(tname)), sql_ts(NOW), sql_ts(NOW), sql_str(SYS),
                            sql_str(SYS), sql_bool(False), "0"])

    # Spend progression: most clients mid-tier progressing; client 0 crosses a threshold (upgrade + adjustment)
    n_invoices = random.randint(4, 9)
    cumulative = 0.0
    crossing_done = False
    is_crosser = (i == 0)
    target_cumulative = 1_650_000 if is_crosser else random.uniform(300_000, 2_800_000)
    per_invoice = target_cumulative / n_invoices
    spend_date = date(2026, 1, 15)
    old_tier_u = None
    for k in range(n_invoices):
        amt = round(per_invoice * random.uniform(0.7, 1.3), 2)
        cumulative += amt
        spend_date = spend_date + timedelta(days=random.randint(18, 40))
        if spend_date > TODAY:
            spend_date = TODAY
        spend_rows.append([sql_str(uid("0SR")), sql_str(prog_u), sql_str(f"INV-2026-{5000+i*10+k}"), sql_num(amt),
                             sql_str("USD"), sql_date(spend_date), sql_str("INVOICE"), sql_ts(NOW), sql_ts(NOW),
                             sql_str(SYS), sql_str(SYS), sql_bool(False), "0"])
        # Determine current tier for this cumulative spend
        current_tier = None
        for t_u, tname, thresh, pct in tier_uids:
            if cumulative >= thresh:
                current_tier = (t_u, tname, thresh, pct)
        if is_crosser and current_tier and current_tier[1] == "SILVER" and not crossing_done:
            crossing_done = True
            retro_amount = round(cumulative * (current_tier[3] - thresholds[0][1]) / 100, 2)
            tce_u = uid("0TC")
            tce_rows.append([sql_str(tce_u), sql_str(prog_u), sql_str(client_uid[cname]),
                               sql_str(tier_uids[0][0]), sql_str(current_tier[0]), "NULL",
                               sql_num(round(cumulative,2)), sql_num(retro_amount), sql_ts(NOW), sql_str(SYS),
                               sql_bool(False), "0", sql_ts(NOW), sql_str(SYS)])
            adj_rows.append([sql_str(uid("0DA")), sql_str(prog_u), sql_str(client_uid[cname]), sql_str(tce_u),
                               sql_num(retro_amount), sql_str("USD"), sql_str("ISSUED"), sql_ts(NOW), sql_ts(NOW),
                               sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0"])

insert("volume_discount_programs", ["uid","firm_uid","client_profile_uid","currency","period_start","period_end",
        "created_at","updated_at","created_by","updated_by","is_deleted","version","status"], vdp_rows)
insert("discount_tiers", ["uid","program_uid","tier_name","spend_threshold","discount_pct","sort_order",
        "created_at","updated_at","created_by","updated_by","is_deleted","version"], tier_rows)
insert("client_spend_records", ["uid","program_uid","invoice_reference","amount","currency","spend_date","source",
        "created_at","updated_at","created_by","updated_by","is_deleted","version"], spend_rows)
insert("tier_change_events", ["uid","program_uid","client_profile_uid","old_tier_uid","new_tier_uid",
        "triggered_by_spend_uid","cumulative_spend_at_change","retroactive_adjustment_amount","created_at",
        "created_by","is_deleted","version","updated_at","updated_by"], tce_rows)
insert("discount_adjustments", ["uid","program_uid","client_profile_uid","tier_change_event_uid","amount",
        "currency","status","issued_at","created_at","updated_at","created_by","updated_by","is_deleted",
        "version"], adj_rows)

print(f"volume_discount_programs={len(vdp_rows)}  tiers={len(tier_rows)}  spend={len(spend_rows)}  "
      f"tier_crossings={len(tce_rows)}  adjustments={len(adj_rows)}")

# ---------------------------------------------------------------------------
# Audit events -- representative set covering the seeded lifecycle actions
# ---------------------------------------------------------------------------
audit_rows = []
def audit(actor_email, actor_name, action, resource_name, resource_desc, entity_uid, entity_type, when):
    audit_rows.append([sql_str(uid("0AE")), sql_str(FIRM), sql_str(actor_email), sql_str(actor_name),
                         sql_str(action), sql_str(resource_name), sql_str(resource_desc),
                         sql_str(entity_uid) if entity_uid else "NULL",
                         sql_str(entity_type) if entity_type else "NULL", sql_ts(when)])

for pr_u, title, cname, pa_code, office, scen_u, req_status, scenario_status in matter_meta:
    audit("bdm@harringtonsloane.com", "Business Development", "CREATE", "Pricing Request",
          f"Created pricing request for {title}", pr_u, "PRICING_REQUEST",
          rand_dt(date(2026,1,15), date(2026,9,1)))
    if scen_u:
        audit("admin@lysp.ai", "System", "CREATE", "Pricing Scenario", f"Generated scenario for {title}",
              scen_u, "PRICING_SCENARIO", rand_dt(date(2026,1,20), date(2026,9,1)))
        if scenario_status == "APPROVED":
            audit("partner@harringtonsloane.com", "Partner", "APPROVE", "Pricing Scenario",
                  f"Approved scenario for {title}", scen_u, "PRICING_SCENARIO",
                  rand_dt(date(2026,2,1), date(2026,9,5)))
        elif scenario_status == "REJECTED":
            audit("partner@harringtonsloane.com", "Partner", "REJECT", "Pricing Scenario",
                  f"Returned scenario for {title}", scen_u, "PRICING_SCENARIO",
                  rand_dt(date(2026,2,1), date(2026,9,5)))
for n_u, ref, *_ in [(r[0].strip("'"), r[1].strip("'")) for r in []]:
    pass
for row in neg_rows:
    n_u = row[0].strip("'")
    title = row[3].strip("'")
    audit("partner@harringtonsloane.com", "Partner", "SEND", "Negotiation", f"Sent proposal for {title}",
          n_u, "NEGOTIATION", rand_dt(date(2026,6,1), date(2026,8,25)))
for cname in vdp_clients:
    audit("billing@harringtonsloane.com", "Billing", "CREATE", "Volume Discount Program",
          f"Created volume discount programme for {cname}", None, "VOLUME_DISCOUNT_PROGRAM",
          rand_dt(date(2026,1,1), date(2026,3,1)))
for u, email, first, last in [(user_uid[e], e, f, l) for f, l, e in (partners+bdms+crms+finance_team+pricing_team+auditors+billing_team)][:12]:
    audit(email, f"{first} {last}", "LOGIN", "Session", "User signed in", None, "SESSION",
          rand_dt(date(2026,8,20), date(2026,9,14)))

insert("audit_events", ["uid","firm_uid","actor_uid","actor_name","action_type","resource_name",
        "resource_description","entity_uid","entity_type","created_at"], audit_rows)
print(f"audit_events={len(audit_rows)}")

# ---------------------------------------------------------------------------
# Billing / usage: contract, credit account, usage events, period aggregate
# ---------------------------------------------------------------------------
insert("firm_contracts", ["uid","firm_uid","contract_reference","contract_type","billable","currency",
        "period_start","period_end","renewal_date","seat_entitlement","ai_credit_entitlement",
        "storage_entitlement_gb","hard_ceiling_multiplier","active","created_at","updated_at","created_by",
        "updated_by","is_deleted","version"],
       [[sql_str(uid("0FC")), sql_str(FIRM), sql_str("HS-2026-ENT-01"), sql_str("ENTERPRISE"), sql_bool(True),
         sql_str("USD"), sql_date(date(2026,1,1)), sql_date(date(2026,12,31)), sql_date(date(2026,12,1)), "50",
         "25000", "500", "1.5", sql_bool(True), sql_ts(NOW), sql_ts(NOW), sql_str(SYS), sql_str(SYS),
         sql_bool(False), "0"]])
insert("firm_credit_accounts", ["uid","firm_uid","balance","currency","credit_unit_price","is_active",
        "created_at","updated_at","created_by","updated_by","is_deleted","version"],
       [[sql_str(uid("0FA")), sql_str(FIRM), "18240.00", sql_str("USD"), "1.00", sql_bool(True), sql_ts(NOW),
         sql_ts(NOW), sql_str(SYS), sql_str(SYS), sql_bool(False), "0"]])

usage_rows = []
all_user_tuples = partners+bdms+crms+finance_team+pricing_team+auditors+billing_team
for _ in range(220):
    f, l, email = random.choice(all_user_tuples)
    period = f"2026-{random.randint(6,9):02d}"
    occurred = rand_dt(date(2026,6,1), date(2026,9,14))
    event_type = random.choice(["AI_CALL","PRICING_REQUEST_CREATED","SCOPE_GENERATED","SCENARIO_GENERATED",
                                  "NEGOTIATION_OPENED","USER_LOGIN"])
    in_tok = random.randint(400, 4200) if event_type == "AI_CALL" else None
    out_tok = random.randint(200, 2600) if event_type == "AI_CALL" else None
    qty = (in_tok or 0) + (out_tok or 0) if event_type == "AI_CALL" else 1
    usage_rows.append([sql_str(uid("0UE")), sql_str(FIRM), sql_str(user_uid.get(email, ADMIN_UID)),
                         sql_str(random.choice(OFFICES)), "NULL", "NULL", "NULL", "NULL", sql_str(event_type),
                         sql_str("AI_TOKENS" if event_type=="AI_CALL" else "OPERATION"), sql_num(qty),
                         sql_str("intake") if event_type=="AI_CALL" else "NULL",
                         sql_str("anthropic") if event_type=="AI_CALL" else "NULL",
                         sql_str("claude-sonnet-5") if event_type=="AI_CALL" else "NULL",
                         sql_num(in_tok) if in_tok else "NULL", sql_num(out_tok) if out_tok else "NULL", "NULL",
                         sql_num(random.randint(300,4000)) if event_type=="AI_CALL" else "NULL", "NULL",
                         sql_str(period), sql_ts(occurred)])
insert("usage_events", ["uid","firm_uid","user_uid","office_code","practice_area_uid","client_profile_uid",
        "matter_uid","cost_centre","event_type","unit","quantity","feature","provider","model","input_tokens",
        "output_tokens","loop_iteration","latency_ms","reference_uid","billing_period","occurred_at"], usage_rows)

for period in ("2026-07","2026-08","2026-09"):
    period_events = [r for r in usage_rows if r[-2] == sql_str(period)]
    ai_calls = sum(1 for r in period_events if r[8] == sql_str("AI_CALL"))
    in_sum = sum(int(r[14].strip("'")) for r in period_events if r[14] != "NULL")
    out_sum = sum(int(r[15].strip("'")) for r in period_events if r[15] != "NULL")
    insert("usage_period_aggregates", ["uid","firm_uid","billing_period","ai_input_tokens","ai_output_tokens",
            "ai_calls","operations","documents_processed","records_imported","bytes_stored","logins",
            "ai_credits","threshold_notified_pct","last_event_at","created_at","updated_at","created_by",
            "updated_by","is_deleted","version"],
           [[sql_str(uid("0UA")), sql_str(FIRM), sql_str(period), str(in_sum), str(out_sum), str(ai_calls),
             str(len(period_events)), str(random.randint(5,40)), str(random.randint(100,900)),
             str(random.randint(200_000_000,900_000_000)), str(random.randint(30,90)),
             str(round((in_sum+out_sum)/1000,2)), "NULL", sql_ts(NOW), sql_ts(NOW), sql_ts(NOW), sql_str(SYS),
             sql_str(SYS), sql_bool(False), "0"]])

print(f"usage_events={len(usage_rows)}")

# ---------------------------------------------------------------------------
# Write final SQL
# ---------------------------------------------------------------------------
with open("_seed.sql", "w", encoding="utf-8") as f:
    f.write("BEGIN;\n\n")
    f.write("\n".join(OUT))
    f.write("\n\nCOMMIT;\n")
print(f"\nTotal statements written: {len(OUT)}")
print("Wrote _seed.sql")
