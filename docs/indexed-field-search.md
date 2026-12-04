# Local field-record search

The Search tab matches normalized phrases across business names and aliases, addresses, visit notes, contacts, evidence and follow-ups. Results identify the matching record type. Tapping a visit-note match opens Notes. Search initially shows 40 matches, with a control to show more. The index is built in memory on demand and invalidated after edits or a workspace change.

The index uses explicitly selected fields. Utility identifier fields, unconfirmed list contact fields, draft recaps and opaque session references are excluded. Optional search sections read participation, discovery, shopping center, route decision, commitment and accepted recap records when present.

## Files and regression checks

- `index.html` implements indexing, invalidation and the Search tab changes.
- `tests/field-search.test.cjs` covers partial phrases, address normalization, field exclusions, workspace replacement, pagination, opening Notes, saving edits and reloading from local storage.
- On main at `f1af56d` with this change, all 168 tests passed. On a separate local integration with the PR #14 stack, all 158 tests passed after resolving overlapping Search rendering edits.

## Browser measurement

Chromium at 390 × 844 with 4× CPU throttling used 2,000 synthetic accounts, each with an address and one evidence claim. The query matched one evidence record. After three warm-up iterations, 12 rebuild-and-query samples took 43.4 ms at the median and 98.6 ms at p95. After five warm-up iterations, 30 warm renders through DOM layout took 4.5 ms at the median and 5.6 ms at p95. These measure the synthetic browser fixture. Field-device latency remains unmeasured.

## Integration dependency

Before merging the field-workflow stack, reconcile the older map changes with the current map and persistence code. Current main filters persisted account fields and has migration rules for older note arrays. Verify that saved pin placement, discovery attribution and newer history survive save, reload and migration while preserving the current utility-data restrictions. The PR #14 regression run exercised search alongside that stack on its own base.
