# Scheduled operating-hours filters · December 4

Built on PR #13. For today's route, the Map's list view offers Scheduled open, Closes within 60 min, Hours to verify and All stops. The active route date, import scope and dated set-aside decisions still apply. The filtered stop IDs feed the offline pins, street map, route list and hours research request. The view shows the device time used for the snapshot and provides Refresh. Future route dates show all scoped stops and retain the existing route-fit grouping.

A continuous same-day interval can come from the business's confirmed schedule or a linked, structured posted schedule. The app takes opening and closing times from one source. A confirmed closing time alone remains usable for route fit, while current availability stays unknown. Closing-soon covers the last 60 minutes of that interval. A confirmed all-day closure is closed. Split, overnight, conflicting or insufficiently documented intervals need review; the feature does not independently detect exceptional closures or track live occupancy. The threshold is a planning choice. Route fit, contact restrictions and program eligibility remain separate.

## Verification

Changed index.html, tests/availability.test.cjs and this record. All 156 synthetic Node and Chromium tests passed. Cases include the exact opening and closing boundaries, partial records, source conflicts, overnight hours, one-hour threshold, weekday form entry and save, reload, refresh and future-date behavior. No real place records, provider data or communications were used.

Filtering 2,000 synthetic stops with mixed known, closed and unknown hours selected 667 closing-soon stops in 0.98 ms median and 1.23 ms p95 across 50 warm Node samples after five warmups. This measures classification, excluding map rendering and physical-device latency.

Remaining work includes broader indexed search, operational milestones, source reconciliation, authorized multi-device recovery and field validation. The synthetic tests do not establish real opening hours or customer comfort.
