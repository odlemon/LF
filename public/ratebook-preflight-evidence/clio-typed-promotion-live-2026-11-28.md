# Clio typed promotion, live check (2026-11-28)

Synthetic Clio trial data: 2 matters, 3 time entries, 2 issued bills (one paid £450, one £100 with £40 paid), 1 payment allocation set.

Promotion runs after each successful Clio sync into two datasets the Clio connection owns (created automatically):
- Clio Manage matters (PAST_MATTERS): 805 rows firm-wide, of which 2 are Clio matters.
- Clio Manage billing history (BILLING_HISTORY): 55 rows firm-wide, of which 2 are Clio bills.

Checks:
- Matter 00002-LYSP TEST CLIENT: client LYSP TEST CLIENT, fee 100.00 (the issued bill), hours 1, start and end date 2026-11-23, title LYSP TEST MATTER B - CLOSED.
- Invoice 1: total 450.00, paid 450.00, outstanding 0.00, status PAID, days to payment 0.
- Invoice 2: total 100.00, paid 40.00, outstanding 60.00, status PART_PAID, days to payment blank (not fully paid).
- Two consecutive syncs left both counts unchanged (805 and 55). The first live run had duplicated them, which led to the snapshot replace.
- Currency is blank in these rows: Clio returned no currency code for these records (the time entries have none either). Not invented.

Known limitation (D-87): each sync clears the dataset's typed rows before the snapshot is processed. A failed snapshot leaves those datasets empty until the next successful sync.
