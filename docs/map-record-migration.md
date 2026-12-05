# Saved pins and discovery attribution

This compatibility change applies to the current map and storage implementation on main. Field workflow PRs #8–14 use account pins and discovery snapshots. A workspace saved by those branches could lose pins and account-level attribution on load. A duplicate-account merge could also discard participation outcomes on the second account.

## Behavior

- A valid confirmed pin takes priority over cached coordinates in Explore, route calculations and directions. Persistence retains its numeric latitude and longitude only.
- Account, visit and outcome discovery records keep the recorded category. Assisted records map a legacy anchor reference to the business key even when the anchor loads later. A missing anchor retains assisted attribution without a dangling identifier.
- When old records for one business merge, participation events with distinct IDs survive. Repeated IDs count once, with the first stored copy retained. The existing contact hold remains in force.

## Verification

The full JavaScript suite passed 169 of 169 tests on main at f1af56d with this change. Changes are in `index.html`, `tests/data-boundary.test.cjs` and `tests/browser.test.cjs`. A mobile Chromium regression boots from synthetic local storage, checks that the old key is removed, reloads the migrated workspace, and opens the business to verify its directions link.

For 500 synthetic legacy anchors and 500 assisted discoveries, each with a visit and participation snapshot, the in-memory migration took 40.0 ms median and 76.3 ms p95 in Node 24.22.3. The measurement excludes fixture construction, browser rendering and storage writes. It uses 20 timed iterations following five warmups.

## Duplicate-stop field history on integrated main

Main at `78f5cd0` includes the field workflow stack. Duplicate notes for one business could still drop the second record’s callback, territory decision, center history or WiseGuy interaction. This increment changes `index.html`, `tests/data-boundary.test.cjs` and `tests/wiseguy-session.test.cjs`.

Matching business records now combine dated actions in chronological order, coalescing exact copies. The active return queue still has one slot per stop. It selects the most recently updated surviving plan across the merged records. Completed, cancelled, closed and superseded plans are excluded. A dated restore or center removal takes precedence over the corresponding earlier action.

WiseGuy sessions retain their original record, session, workspace and actor references. Each pending session can be selected separately. For copies of the same scoped session, a completed decision takes precedence over an earlier pending state, and a discarded copy takes precedence over an accepted copy. When a session reference is ambiguous across scopes, the rep can still review the authorized recap and enter a follow-up manually.

All 189 synthetic JavaScript tests passed. Regressions cover reversed input order, a three-record merge, local save and reload, and a mobile Chromium session review with an unauthorized operator followed by the authorized operator. The fixture blocks external requests.

For 1,000 synthetic legacy records merging into 500 stops, the in-memory migration took 142.6 ms median and 158.7 ms p95 in Node 24.22.3. Each pair had a callback, territory decision, center action and session snapshot on each record. Timing covers 20 runs after five warmups and excludes fixture cloning and storage writes.

Cloud interruption recovery and physical-device performance remain unverified. Live WiseGuy pairing still requires an approved host and receiver-side authorization.
