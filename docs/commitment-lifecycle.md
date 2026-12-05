# Follow-up commitments · December 4

Today's Come back section lists every active follow-up, soonest first (`followUps(filter)` can narrow it to firm appointments or flexible callbacks). Flexible callbacks include open calls with a flexible date or an availability window. A window can carry a start and end time. Account Notes supports planning, recording an attempt, rescheduling, completing and cancelling a follow-up. Recording an attempt leaves the commitment active. Completing or cancelling removes it from the active queue.

Each transition keeps a snapshot of the date, time, method, reason, notes and attempt count under the same commitment ID. A later visit that schedules a new follow-up preserves the plan it replaced. A closing visit disposition records a separate closure reason in the history through its transition type and visit reference. Legacy plans acquire an ID at their first transition and keep the prior attempt count. Earlier individual attempt dates cannot be recovered from a count.

## Review and verification

Changed index.html and tests/commitment-history.test.cjs. The increment builds on PR #9, after reconciling PR #8 with main at 5a3ed84. This retains main’s tab restoration, styling and optional online street map. The offline map reads both rep-confirmed and cached lookup coordinates. Address lookup is per stop and requires explicit confirmation.

148 synthetic app tests passed in headless Chromium and Node (5.34 seconds). Regression coverage includes invalid window boundaries, failed save and retry, callback filtering, conversion to a firm appointment, rescheduling, completion, reload, legacy commitments and visit-driven replacement. Earlier regressions also exercise opt-in address lookup against an intercepted synthetic response, map pins, discovery attribution and independent outcome reporting. No live address or provider request was used for these tests.

Sorting 2,000 active synthetic commitments and selecting 1,000 flexible callbacks took 0.99 ms median and 2.52 ms p95 across 50 warm Node samples after five warmups. The measurement excludes card rendering, storage and phone interaction.

## Remaining work

Territory preparation still needs local review of assignment scope, unresolved identities, missing hours, evidence freshness and reversible exclusion reasons. Further map work includes pin dropping, confirmed center membership and physical-device checks. Authorized WiseGuy session transfer and recovery remain open. Cross-device acknowledgement and customer communications require separate verification and permissions.
