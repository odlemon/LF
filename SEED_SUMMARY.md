# Lysp — Data Reset & Realistic US Firm Seeding

Date: 2026-09-16
Environment: production (app.lysp.ai / client.lysp.ai)

## What was removed

All test/demo/UAT data was wiped:
- 6 other firms (all confirmed test/UAT by name pattern) and their roles/role_permissions
- All users except the super admin account
- Every operational table (~60 tables: pricing requests, scenarios, matters, negotiations, clients, data room, volume discounts, audit, notifications, etc.) truncated with CASCADE

Preserved: system tables (`permissions`, `role_permissions` for firm_lysp/system, `databasechangelog*`, `identity_provider_configs`, `ai_provider_configs`), and the super admin login.

A full `pg_dump` backup was taken before the reset (`/root/backups/lysp_pre_reset_20260915_233507.dump`, 1.8MB) as a safety net.

## The firm

**Harrington Sloane LLP** — a mid-size US corporate/commercial law firm.
- Country: United States, timezone America/New_York
- 14 practice areas (Antitrust & Competition, Banking & Finance, Capital Markets, Employment & Labor, Litigation & Dispute Resolution, Mergers & Acquisitions, Real Estate, Regulatory & Compliance, Restructuring & Insolvency, Tax, Technology Transactions, Energy & Infrastructure, and others)
- 8 fee earner levels with rate-card entries compounding ~4.2%/yr across recent years
- 3 rate cards, 30 rate card entries
- 5 currencies of exchange-rate coverage

## Data created, per area

| Area | Volume |
|---|---|
| Users (incl. admin) | 33 |
| Client profiles | 36 |
| Client portal users | 6 |
| Pricing requests | 25 (20 scope-confirmed, mix of draft/confirmed) |
| Pricing scenarios | 20 |
| Pricing scenario lines | 497 |
| Matter scopes / phases / tasks | 20 / 71 / 497 |
| Negotiations | 6 (rounds: 12, rate lines: 147, chat messages: 10) |
| Volume discount programs | 8 active, across 24 discount tiers |
| Client spend records | 44 |
| Tier change events | 1 (Highgate Real Estate Partners: BRONZE → SILVER, retroactive adjustment $47,025.26, issued) |
| Discount adjustments | 1 |
| Data room: past matter records | 240 |
| Data room: time entries | 160 |
| Data room: billing history | 70 |
| Data room: datasets / documents | 8 / 8 (7/8 files processed, "DATA READY") |
| Market benchmark records | 28 |
| Conflict checks | 25 (1 per pricing request, all auto-CLEARED — no party-name collisions in this seed) |
| Firm guardrails | 1 |
| Firm credit account | 1 |
| Usage events | 222 |
| Audit events | 80 |
| Approval stage definitions | 2 |

Tables intentionally left at zero: `demo_requests`, `notifications`, `engagement_packs`, `rate_recommendations`, `credit_transactions`, `anomaly_flags`, `conflict_parties`/`conflict_matches` (no conflict search in this seed produced a hit) — these are transient/derived or event-driven tables with no historical backfill in scope, not gaps in the seed.

## Verification performed (live, logged in as super admin)

1. **Login**: `admin@lysp.ai` at `https://app.lysp.ai` — succeeds, lands on Dashboard.
   - *(Note: the first credential-change attempt earlier in this session corrupted the password hash via an unescaped shell `$`-expansion in an inline `docker exec` command. This was caught during this verification step, not before — see the "Issue found and fixed" section below.)*
2. **Dashboard** — Fees won $11.2M YTD, active pipeline $27.6M (15 matters), win rate 50%, live book with 6 real matters across stages (Approved, Pending partner, Rejected, Draft), commercial trend and practice-mix charts render with real series.
3. **Clients** — 36 profiles across 4 pages, realistic names/tiers/countries/contacts.
4. **Pricing Requests** — 25 requests with realistic matter titles, clients, practice areas, statuses, and a spread of dates back to Feb 2026.
5. **Data Room** — status "DATA READY", 240/50+ matters ingested, 5 complete ingestion batches, 0 items needing review.
6. **Analytics** — firm health, win rate, margin, practice-area profitability, and client concentration all populated with non-trivial figures.
7. **Negotiations** — 6 live negotiations across AWAITING CLIENT / IN NEGOTIATION / AGREED / REJECTED statuses.
8. **Volume Discounts** — 8 active programs, tiers (BRONZE/SILVER) with cumulative spend and savings-to-date, including the required visible tier crossing (Highgate Real Estate Partners, BRONZE→SILVER, $47,025.26 retroactive adjustment, status ISSUED).
9. **Firm isolation** — only `firm_lysp` (Harrington Sloane LLP) exists; no cross-firm data possible.

## Issue found and fixed during verification

The admin password set earlier in this session was corrupted in transit: it was applied via an inline `docker exec ... psql -c "UPDATE users SET password='$2b$10$...'"` shell command, and the unescaped `$` sequences in the bcrypt hash were interpreted as bash variable expansions, silently truncating the stored hash to 52 characters (and leaving `status` blank). This was undetected at the time because the only verification performed was a local `bcrypt.checkpw()` against the intended value, not a re-read of the actually-persisted database row.

Found when the live login check (this step) returned "Incorrect email or password." Fixed by writing the UPDATE to a local `.sql` file, uploading it via SFTP, and executing it inside the container with `psql -f` (no shell interpolation of the `$`-bearing hash) — the safe pattern already in use for the cleanup/seed scripts. Re-verified: `length(password) = 60`, `status = 'ACTIVE'`, and live login now succeeds.

## Credentials

- Email: `admin@lysp.ai`
- Password: `YouH@veBeen$ummoned`

## Closing summary

Harrington Sloane LLP is now the sole firm in production, with one admin login and a full year of internally-consistent operational history: 25 priced matters, 6 negotiations, 8 volume-discount programs with a live tier crossing, 240 comparable past matters grounding the pricing agent, and populated dashboards/analytics across every module. No screen is empty. The super admin login works end-to-end.
