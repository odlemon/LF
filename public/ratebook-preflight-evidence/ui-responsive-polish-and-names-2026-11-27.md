# Responsive and premium UI pass, plus names instead of user IDs (27 Nov 2026)

## Problem reported by the product owner
Rounded components showed abnormal sizes when squeezed: pills wrapped into ovals, date pills ran onto three lines, dropdown labels wrapped, badges became lozenges, and invoice references broke across lines. The UI also needed a premium polish.

## Fixes
- **Shared components (`src/components/ui`):**
  - **Badge:** never wraps, fixed `h-6`/`h-7`, title prop.
  - **Button:** fixed `h-9`/`h-10`, focus-visible ring.
  - **Select:** `h-9` trigger that truncates with a tooltip; `rounded-2xl` dropdown.
  - **DatePicker:** `h-9`, at least 9.5rem wide, tabular figures, never wraps.
  - **Tabs:** `h-8`, no wrap; the container becomes a rounded rectangle, never an oval.
  - **Input:** `h-9`; textareas `rounded-2xl`.
- **Conventions:**
  - **Radius:** `rounded-full` only for single-line, fixed-height, no-wrap elements; cards `rounded-[2rem]`; insets, tables and popovers `rounded-2xl`.
  - **Filter bars:** `flex-wrap`, with bounded field widths.
  - **Tables:** inside `TableCard` with an explicit min-width; numbers tabular and right-aligned; status badges stacked; row hover.
  - **Long identifiers:** `wrap-anywhere` / `min-w-0`, never page overflow.
- **Page-level horizontal scroll removed.**
  - *Root cause 1:* unbroken source references in timelines.
  - *Root cause 2 (found in this verification):* an absolutely positioned screen-reader-only table header escaped its scroll container and widened the page by 24px. `TableCard`'s scroller is now `relative`.
- **View switcher:** the scrollbar is hidden and the active view scrolls into sight on phones.
- **Names instead of user IDs:** "Agreed by", "Rates confirmed by", the agreement history, coverage "Recorded"/"Confirmed by", identity "Confirmed by" and outcome "Recorded by" used to show IDs such as `0SBWR84EZGBPC`. They now show names, via a new firm-scoped `GET /api/v1/commercial-billing/people?uids=`:
  - Requires RATEBOOK_READ or PREFLIGHT_READ; client-portal users get 403.
  - A user from another firm resolves to "Former firm user".
  - Limit of 100 uids per request.
  - Security test: `PreflightPeopleControllerSecurityTest`.
  - On the frontend, `<PersonName>` batches and caches lookups.

## Browser verification (in-app browser, signed in as the seeded billing user)
| Width | Ratebook agreement | Preflight | Clients & coverage (QA client) | Reports |
|---|---|---|---|---|
| 375px | no overflow (375/375), no ovals | no overflow, no ovals | no overflow, no ovals | no overflow, no ovals, active tab scrolled into view |
| Desktop (1112px pane) | no overflow (1097/1097) after the `relative` fix; names shown ("Super Admin", "Priya Raman") | badges stacked, references on one line | — | filters on one line, even control heights |

The polish agent also checked 768px. The remaining raw IDs on Clients & coverage are client IDs, shown deliberately as small reference text under each client name.

**Screenshots:** `ui-polish-01..04`.
