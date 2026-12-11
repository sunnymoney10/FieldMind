# Participation outcomes · December 4

Built on discovery PR #8 (cf2b88d). This increment adds independent, dated participation records to account notes. Notes → Record outcome records a standalone event. Notes → Visits → Add outcome links it to a visit. Review outcome corrects the existing event in place. Recording an outcome never changes visit disposition, list membership or eligibility.

The options cover a new enrollment, existing participation confirmed, a cycling upgrade, a BYOK addition and a completed installation. One visit can result in several events. For visit-linked entries the acquisition source comes from the visit's original snapshot. A legacy visit with no source stays unrecorded. Standalone entries capture the account's source when entered.

More shows counts and three separate kW totals by outcome month. A rep enters gross estimated, verified incremental and credited capacity independently. Each entered verified or credited value requires its own source description. Blank means unrecorded. Zero is a recorded amount. The legacy visit-kW meter and visit export retain their existing inputs. A second CSV exports one row per participation event with stable event and optional visit IDs.

## Verification

- Files changed: index.html, tests/participation.test.cjs and this record.
- All 139 synthetic Node and Chromium tests passed (3.63 seconds). Coverage includes two outcomes linked to one visit, source preservation, explicit zero, missing evidence, failed save and retry, correction without duplication, reload, CSV formula protection and historical visit kW.
- With 2,000 synthetic events on 1,000 accounts, a selected month's event collection and summary took 2.3 ms median and 4.8 ms p95 over 30 samples after five warm-ups in headless Chromium with 4× CPU throttling. Page layout, cloud sync and physical phone latency are outside that timing.
- Capacity is manually attributed to each event. The software does not reconcile a statement, infer program eligibility, automatically deduplicate the same equipment across events or move kW between reporting categories. Monthly capacity uses the outcome date. A correction may update a prior month's report. Authorized reconciliation and cross-device conflict resolution remain open.

## Next accepted work

Preserve availability windows, firm appointments, attempts, completion and rescheduling in commitment history. Territory preparation, remaining map interactions, scoped WiseGuy session recovery and physical-device testing remain open.

## Monthly capacity trace, contract v1 (issue #23)

Stats opens a read-only list behind each monthly capacity total. The observation month is the prefix of the recorded outcome date. The cohort contains the current recognized participation events attached to existing businesses. The coverage denominator is the number of outcome records in that cohort. A finite, nonnegative numeric value for the selected measure contributes once, including an explicit zero. Missing, negative and nonnumeric values do not contribute. With no recorded values the total is unrecorded. Presentation rounds the summed value to three decimals. Outcome IDs are scoped to their business.

Each row identifies the business, outcome kind, effective date, event ID, linked visit if present, and the selected measure. Incremental and credited rows display the stored source description when available. A historical value without a description stays in its historical total and is marked “Source unrecorded.” Gross estimates remain separate. Current totals use the effective event even when correction snapshots are present. This is a current-state report and does not establish an official statement match, retention window, or a kW-per-hour denominator.

Files changed are `index.html`, `tests/capacity-records.browser.test.cjs`, and this record. The synthetic mobile regression opens Stats, checks a stated source, a missing source, zero, invalid and missing amounts, month exclusion, event and visit identifiers, pagination and return navigation. It also checks an entirely unrecorded measure. The CSV and stored event format are unchanged.

A 390 × 844 Chromium fixture with 4× CPU throttling rendered the first 25 rows from 1,000 current events at 100 synthetic businesses in 8.4 ms median and 12.6 ms p95. Timing is from opening the evidence sheet through forced layout, over 30 samples after five warmups. Live sync, hardware and authorized reconciliation remain separate dependencies.
