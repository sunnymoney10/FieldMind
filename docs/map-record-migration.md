# Saved pins and discovery attribution

This compatibility change applies to the current map and storage implementation on main. Field workflow PRs #8–14 use account pins and discovery snapshots. A workspace saved by those branches could lose pins and account-level attribution on load. A duplicate-account merge could also discard participation outcomes on the second account.

## Behavior

- A valid confirmed pin takes priority over cached coordinates in Explore, route calculations and directions. Persistence retains its numeric latitude and longitude only.
- Account, visit and outcome discovery records keep the recorded category. Assisted records map a legacy anchor reference to the business key even when the anchor loads later. A missing anchor retains assisted attribution without a dangling identifier.
- When old records for one business merge, participation events with distinct IDs survive. Repeated IDs count once, with the first stored copy retained. The existing contact hold remains in force.

## Verification

The full JavaScript suite passed 169 of 169 tests on main at f1af56d with this change. Changes are in `index.html`, `tests/data-boundary.test.cjs` and `tests/browser.test.cjs`. A mobile Chromium regression boots from synthetic local storage, checks that the old key is removed, reloads the migrated workspace, and opens the business to verify its directions link.

For 500 synthetic legacy anchors and 500 assisted discoveries, each with a visit and participation snapshot, the in-memory migration took 40.0 ms median and 76.3 ms p95 in Node 24.22.3. The measurement excludes fixture construction, browser rendering and storage writes. It uses 20 timed iterations following five warmups.

## Remaining integration

The stacked PRs still need reconciliation with the current map controls and current import rules. Duplicate-stop migration for commitment, prep, shopping-center and scoped session histories needs separate coverage. Cloud interruption recovery and physical field-device performance have not been verified.
