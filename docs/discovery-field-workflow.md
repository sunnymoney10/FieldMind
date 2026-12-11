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
### Saving a discovery-source correction

Missing source saves a device workspace once. A rejected write restores missing and explicitly unknown values and leaves the correction available for retry. The monthly discovery CSV labels these rows `visit_correction`. Each newly corrected current-visit snapshot records its prior source state, the correction ID and UTC correction time. A future visit snapshots the current source without inheriting the earlier correction. Existing sourced visits keep their values. Historical corrections without a recorded time remain undated.

For hosted workspace storage, the account records the prior account source, selected answer and operation before the note is saved. If the note write is interrupted, Missing source recognizes unresolved current visits dated through the correction time and offers the original answer again. Reload, validated backup restore and list re-import preserve the account marker. A repeated tap on the same device cannot start a second in-flight write. The host still writes whole note documents. Simultaneous edits from different devices need conflict-aware persistence.

Files: `index.html`, `tests/discovery-save.browser.test.cjs`, and this document. The synthetic mobile test covers a rejected device write, retry, duplicate input, reload and backup validation. The hosted-storage fixture interrupts the note write, opens a fresh workspace, and checks that retry preserves the correction ID, CSV and Stats. In the Node 24 app harness, correcting and serializing 1,000 synthetic visits for one account took 1.6 ms median and 5.2 ms p95 across 30 samples after five warmups. The harness uses in-memory storage and omits rendering and physical storage latency.

### A corrected source meeting its earlier value on another device

Sync preserves a dated discovery correction when another copy still contains its recorded prior source. Visits match by stable visit ID and timestamp within the same stop. For an account with an assisted prior source, the anchor also has to match. Concurrent note edits and ordinary server replacements both use this rule. Other fields follow the existing sync behavior, including newer note text, business names and remote deletions.

Changed files are `index.html`, `tests/cloud-sync.browser.test.cjs` and this document. Two isolated Chromium sessions with a synthetic server test a stale device editing the business and visit, followed by a stale server replacement. The monthly evidence export still counts one visit and one enrollment. The regression also covers reversed arrival order, a different visit date, missing visit IDs and a different source. Merging two synthetic copies of a 1,000-visit note with 1,000 corrections took 1.3 ms median and 3.4 ms p95 across 30 Node 24 samples after five warmups. The measurement excludes storage and network time.

Two genuinely different source assertions still require a resolution workflow. A visit without a stable ID requires additional identity evidence before edited copies can be deduplicated.
