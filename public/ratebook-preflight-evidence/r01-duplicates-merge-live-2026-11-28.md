# R01: duplicate detection, merge decisions and source of truth, live (2026-11-28)

**Evidence type:** LIVE. Checked against the local backend (rebuilt and restarted locally, not a deploy) and PostgreSQL 16 on port 5434, as `pricing@lysp.io` in the in-app browser plus the API.

**Rules (D-77):**
- The PMS client ID is the source of truth for client identity, and e-billing identifiers map to it.
- Lysp lists possible duplicates (same name after normalising, or a shared current identifier) and never merges on its own.
- A person records a final decision with a reason.
- Nothing is deleted.

| Step | Result |
|---|---|
| Created the client "HELIX THERAPEUTICS LTD" next to the existing "Helix Therapeutics Inc." | It is listed under "Possible duplicate clients" with the reason SAME NAME. |
| Recorded a decision in the UI (screenshot `r01-live-duplicate-decision-modal-2026-11-28.jpg`): "Same organisation – merge", survivor Helix Therapeutics Inc., reason typed in | The modal requires a reason ("A reason is required" until one is entered), then confirms "HELIX THERAPEUTICS LTD is now merged into Helix Therapeutics Inc. (Nov 28, 2026)". The pair leaves the list. |
| Add an identifier to the merged client | 409, "This client was merged into Helix Therapeutics Inc. (client_seed_techco); use that client instead" |
| New Ratebook agreement on the merged client | 409, same message |
| Decide the same pair again | 409, decisions are final |
| Read the merged client's record | 200, history stays readable |
| Client user calls the duplicates endpoint | 403 |

**Found and fixed during the run:**
- The merged client still appeared as a guideline coverage gap.
- New guideline requests for a merged client were not refused.

Both now exclude or refuse merged clients, the same way agreements and checks do. Tests cover both.

**Tests:** 37 commercial-billing tests and 5 app tests from the R01 agent (including a PostgreSQL test with a concurrent-decision race), plus the guideline request tests listed in the commit.
