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
