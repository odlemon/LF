# R30: synthetic fixtures for hierarchy, rates, guidelines, AI policy and outcomes (2026-11-28)

**Evidence type:** CODE and TEST.
- The fixtures are in the backend repository and run against real PostgreSQL 16 (R28 harness, fresh database per run).
- A design-partner dataset is not available. That is tracked under R32, which is blocked on an external party. All fixtures below are synthetic and marked as such.

## Fixtures
| Fixture | What it covers |
|---|---|
| `ScenarioACleanPathLifecycleTest` | Seeded portal client from pitch to engagement pack. Ratebook import, then four-eyes activation. Clean WIP, then a READY LEDES bill. Submission, acceptance and payment, through to measured outcomes. Unknown AI policy, so deterministic fallback. |
| `ScenarioBHoldCorrectedGroupTierLifecycleTest` | A sub-entity in a client group with e-billing on a platform. A portal counter-offer. A timekeeper approved via the portal. A missing discount causes a HOLD, which a corrected revision clears. A client reduction, a net payment, and group-tier spend. |
| `ScenarioCDeclinedExceptionRejectedWalledLifecycleTest` | A walled client. A rate cap breach is flagged BLOCKER. A rate the client declined causes a HOLD, which a partner exception overrides. Platform rejection, then resubmission and payment. A learned suggestion becomes a draft rule only. |
| `Stage1And2…` to `Stage6…UatTest` | Stage-by-stage UAT cases covering every requirement. Totals are in `UAT_RESULTS.md`: 26 of 26 lifecycle and stage tests pass. |
| `PilotOperationalSeeder` | Three years of priced matters, approvals and negotiations, consistent with the simulated PMS archive. Every row is tagged `[PILOT]`, and the seeder refuses to run twice. |
| `DemoPhase2Seeder` | A second office with its own concurrently active rate card in another currency (FX). A multi-practice matter split by phase. |
| `ClientCoverageRepositoryPostgresTest` and the `I01` live checks | A client hierarchy with effective dates: groups and subsidiaries, plus refused cycles. Identifiers and coverage. Duplicates and merge. |

## Not covered
- Realistic volumes from a real firm, and a real firm's guideline documents. Both need a design partner (R32).
