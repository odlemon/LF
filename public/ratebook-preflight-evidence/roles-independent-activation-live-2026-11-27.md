# Roles and independent rate-load confirmation — live API run, 27 November 2026

**Evidence type: LIVE (API).** Rebuilt backend on 8080, local PostgreSQL, seeded local-only demo users
`billing@` (BILLING role) and `pricing@` (PRICING_DIRECTOR role). Calls made with real logins; no mocks.
This is API-level evidence, not a browser journey.

| Actor (role) | Action | Result |
|---|---|---|
| Billing | List Ratebook agreements | 200 |
| Billing | Activate imported agreement (lacks RATEBOOK_ACTIVATE) | 403 |
| Billing | List reviewers (PREFLIGHT_READ) | 200 |
| Billing | Open partner review queue (lacks PREFLIGHT_REVIEW) | 403 |
| Partner | Activate agreement (lacks RATEBOOK_ACTIVATE) | 403 |
| Partner | Withdraw a review request (lacks PREFLIGHT_WRITE) | 403 |
| Super Admin (importer and agreer) | Activate own import | 409, drafter/agreer cannot attest (earlier run, browser) |
| Pricing Director (independent) | Activate the imported, agreed agreement | 200 |

Agreement `7c160482…` after the run: status ACTIVE, created and agreed by the Super Admin, activated by the
Pricing Director — three recorded steps, with the attestation by a different person.

Not covered: per-client access restrictions, cross-firm denial against PostgreSQL (single-firm dev database),
OIDC, and role seeding for newly provisioned firms.