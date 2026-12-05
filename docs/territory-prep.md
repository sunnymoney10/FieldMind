# Local territory preparation · December 4

Map → list (tap the summary at the bottom) → Prepare territory scopes a route to all saved businesses or an imported batch. A batch includes premises carrying one of its source rows and off-list discoveries explicitly linked to its anchors. Independent discoveries remain available in All saved businesses. This is a planning scope, with territory ownership and reassignment still open.

Choose a route date to review incomplete identities, ambiguous addresses, current-occupant conflicts, missing daily closing times, unknown decision-makers and existing contact restrictions. Review shows the research date when available. Address comparison flags possible conflicts within the selected scope and leaves the records separate. The review paginates at 25 stops and links to each original record.

A rep can set a stop aside for one date with a reason and restore it from the review. The account note retains both actions and their timestamps. The route list, map inputs and route-hours research request use the active scope and date. Restoring the stop preserves its suppression and deactivation state. Local session state retains the batch and route date across reloads.

## Verification

- Changed index.html and tests/territory-prep.test.cjs. Built on commitment PR #10 at f9a8dcd.
- 150 synthetic tests passed in Node and headless Chromium (5.31 seconds). Added coverage for assignment membership, anchor attribution, distinct suites, identity and hours flags, original-record navigation, a failed save and retry, scope restoration after reload, date-limited deferral, and restoration of a restricted stop.
- With 2,000 synthetic accounts in one batch, opening the review through first-page layout took 57.4 ms median and 108.2 ms p95 over 30 warm samples after five warmups. Chromium ran at 4× CPU throttling with a 390 × 844 viewport. This includes classification of all 2,000 accounts and layout of 25 cards. Physical-device paint and storage latency remain unmeasured.

## Remaining dependencies

The prep view uses saved workspace data. Finding omitted tenants, confirming shopping-center membership, resolving cross-territory ownership and testing provider coverage require additional work. Licensed external enrichment and field validation remain separate. The next independent workflow is the permission-scoped WiseGuy session with interruption recovery and a structured recap.
