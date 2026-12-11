# December 3 field workflow increment

Based on c202c80, after route hours, Fast Access, commitment metadata and expanded search.

- Explore draws a local north-up stop map from rep-confirmed coordinates entered on the business form. Nearby points share a selectable marker. Businesses without coordinates remain in the route list. A pin group expresses display proximity only.
- From a MIMO record, Add nearby business records the separate prospect with its anchor ID. Add business also supports independent prospecting. A manual prospect stays off-list. Existing imported list membership supplies the assigned source for new visits where there is no stored discovery classification.
- Each new visit captures discovery attribution. Monthly visit and opt-in counts and the appended CSV columns use the event snapshot. Prior visits retain unrecorded attribution. A failed local visit save restores the form's original record and supports retry.
- Changed index.html and tests/discovery.browser.test.cjs. Full Node suite passed 137/137 in 3.08 seconds using headless Chromium 158. Synthetic tests cover assisted creation, save failure and retry, reload, distinct anchor and prospect histories, assigned and independent sources, re-import, legacy outcomes and pin grouping.
- With 2,000 synthetic pinned stops, offline map markup generation took 4.1 ms median and 4.6 ms p95 across 50 warm Node samples. This measures only generating the map markup. Full-route rendering, phone paint and field task latency require separate measurements.

## Continued work

Next test multiple participation outcomes at a single visit and distinguish gross estimated, verified incremental and credited kW. Map viewport restoration, pin dropping, hours filters, confirmed shopping-center membership and territory prep remain open. Inspect main's commitment work before extending it. WiseGuy needs permission-scoped session handoff and recovery. Provider lookup, licensed caching, real-device performance and field pilots have separate dependencies. This increment uses manual coordinates and device-local synthetic verification.

## Monthly discovery evidence export v1

In the monthly Stats breakdown, Export discovery records downloads one CSV row per visit record for the selected local calendar month. Group by `stats_source` and sum `visits` and `enrollments` to reproduce the discovery totals. A linked other-location opt-in contributes one enrollment and zero doors. An assisted stop contributes only to assisted, with its recorded anchor ID when available. Missing visit IDs stay empty.

`stored_source` is the value currently on the visit. The `visit_record` basis does not establish when that value was first entered. For visits without a usable source, `account_correction` identifies a fixed account source and `rep_origin_inference` identifies the historical assumption for rep-added accounts. `unrecorded` has neither. The export reads current records and does not reconstruct a past month's state before later edits. Historical visits and participation exports retain their original columns.

Changed files are `index.html`, `tests/discovery-evidence.test.cjs` and this document. A Node 24 synthetic fixture with 100 rep-added businesses and 1,000 same-month visits generated the CSV in 4.5 ms median and 6.3 ms p95 over 30 runs after five warmups. This measures serialization in the app harness through the production function, excluding file download. Correction chronology and referral capture need separate event-level evidence.
