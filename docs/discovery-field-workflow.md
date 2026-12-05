# December 3 field workflow increment

Based on c202c80, after route hours, Fast Access, commitment metadata and expanded search.

- Explore draws a local north-up stop map from rep-confirmed coordinates entered on the business form. Nearby points share a selectable marker. Businesses without coordinates remain in the route list. A pin group expresses display proximity only.
- From a MIMO record, Add nearby business records the separate prospect with its anchor ID. Add business also supports independent prospecting. A manual prospect stays off-list. Existing imported list membership supplies the assigned source for new visits where there is no stored discovery classification.
- Each new visit captures discovery attribution. Monthly visit and opt-in counts and the appended CSV columns use the event snapshot. Prior visits retain unrecorded attribution. A failed local visit save restores the form's original record and supports retry.
- Changed index.html and tests/discovery.browser.test.cjs. Full Node suite passed 137/137 in 3.08 seconds using headless Chromium 158. Synthetic tests cover assisted creation, save failure and retry, reload, distinct anchor and prospect histories, assigned and independent sources, re-import, legacy outcomes and pin grouping.
- With 2,000 synthetic pinned stops, offline map markup generation took 4.1 ms median and 4.6 ms p95 across 50 warm Node samples. This measures only generating the map markup. Full-route rendering, phone paint and field task latency require separate measurements.

## Continued work

Next test multiple participation outcomes at a single visit and distinguish gross estimated, verified incremental and credited kW. Map viewport restoration, pin dropping, hours filters, confirmed shopping-center membership and territory prep remain open. Inspect main's commitment work before extending it. WiseGuy needs permission-scoped session handoff and recovery. Provider lookup, licensed caching, real-device performance and field pilots have separate dependencies. This increment uses manual coordinates and device-local synthetic verification.

## One-tap visit attribution and callback history

On main at `09c63be`, the map pin and business record shared a quick visit handler that omitted the discovery snapshot. A decline also cleared an active callback without recording its closure. This change makes both entry points record the discovery source at visit time and links a callback closure to its visit. The enrollment shortcut opens the existing form with the outcome selected. The rep still confirms the visit.

A repeated tap during the save records one visit. Undo restores a closed commitment only while its history is unchanged. It preserves an outcome linked to the visit and retains a later callback. If the undo write fails, the visit stays in the record and the rep can retry. A route stop is restored only if the remaining route still matches. These changes apply to newly recorded visits. Older visits without attribution keep their unrecorded status.

Changes are in `index.html`, `tests/map.test.cjs` and `tests/discovery.browser.test.cjs`. The full suite passed 199 synthetic tests, including failed undo and retry, double tap, commitment history, independent and assisted discovery, mobile reload, and opening the enrollment form without creating a visit.

With 500 synthetic accounts, a local one-tap visit took 14.7 ms median and 21.6 ms p95 in Chromium with a 390 × 844 viewport and 4× CPU throttling. Timing spans the visit handler through local persistence and layout of the filtered Search view after the business sheet closes. There were 20 timed iterations after five warmups. Physical-device and cloud latency remain unmeasured. Interrupted list imports and backup replacement remain separate persistence work.
