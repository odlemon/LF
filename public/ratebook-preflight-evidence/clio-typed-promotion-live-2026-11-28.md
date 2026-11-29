# Clio typed promotion, live check (2026-11-28)

Synthetic Clio trial data: 2 matters, 3 time entries, 2 issued bills (one paid £450, one £100 with £40 paid), 1 payment allocation set.

Promotion runs after each successful Clio sync into two datasets the Clio connection owns (created automatically):
- Clio Manage matters (PAST_MATTERS): 805 rows firm-wide, of which 2 are Clio matters.
- Clio Manage billing history (BILLING_HISTORY): 55 rows firm-wide, of which 2 are Clio bills.

Checks:
- Matter 00002-LYSP TEST CLIENT: client LYSP TEST CLIENT, fee 100.00 (the issued bill), hours 1, start and end date 2026-11-23, title LYSP TEST MATTER B - CLOSED.
- Invoice 1: total 450.00, paid 450.00, outstanding 0.00, status PAID, days to payment 0.
- Invoice 2: total 100.00, paid 40.00, outstanding 60.00, status PART_PAID, days to payment blank (not fully paid).
- Two consecutive syncs left both counts unchanged (805 and 55). The first live run had duplicated them, which led to the snapshot design below.
- Currency is blank in these rows: Clio returned no currency code for these records (the time entries have none either). Not invented.

Snapshot design (D-87, revised 29 Nov 2026): each sync submits a complete snapshot per table. The earlier snapshots of the same Clio connection are retired only after the new snapshot has processed successfully, so a failed snapshot keeps the last good one in place.

Re-verified on 29 Nov 2026 after the change (backend restarted on the new build, two syncs via sync-now): counts stayed at 805 and 55; the backend log shows, for each sync and each table, `published document ...; retired 2 superseded rows` (the two Clio rows per table), and no retirement errors. The 803 and 53 non-Clio rows in the same datasets were not touched.
