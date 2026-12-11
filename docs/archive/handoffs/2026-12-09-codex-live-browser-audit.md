# FieldMind — Codex engineering handoff: live browser audit
Date: 2026-12-09 (America/New_York)
Status: Ready for implementation; findings are not fixes.
Owner: Codex / FieldMind engineering

## 0. Start here
- Repository: https://github.com/sunnymoney10/FieldMind
- Live app: https://sunnymoney10.github.io/FieldMind/
- Independent TinyFish audit: https://agent.tinyfish.ai/runs/d0cf50d5-dcad-455a-80bb-f480c9a21b96
- Audited baseline: main commit `4f0d45f3476fc495e140d372ae17a2f2f4e900a5` (PR #73, map outcome/last knock filters; shell cache v41).
- Baseline GitHub Pages deployment #142 and Validate FieldMind #256 succeeded.
- Relevant merged PRs: #65 incidents, #66 multi-location attribution, #67 map resilience, #73 outcome filters, #74 outcome labels, #75 splash branding.

**Always fetch the latest main before starting.** The repository is under active parallel development. Reconcile this handoff against current code and prior accepted handoffs; skip already-fixed work only with regression evidence. Preserve existing design system, data semantics and behavior. Do not rewrite the app or introduce another state store. Do not overwrite concurrent changes. No real prospect data, customer identifiers, credentials, or production enrollment submissions in tests, commits, logs, screenshots or fixtures.

## 1. Evidence and scope
TinyFish completed 37 browser steps in 269 seconds, fresh anonymous session, desktop browser with responsive elements (not a physical iPhone). It created one fictional local business, SynthTest Corner Store, with unknown hours, and logged one DM-unavailable visit. No sign-in, cloud writes or real enrollments. Manual creation, visit save, updated outcome label, map filter menus, search, and Today/workday/incident form opening were observed. The incident form was not submitted. Filter counts were observed initially; combined populated filters were not independently validated. List import, profile, cloud sync, route planning, multi-location enrollment, exports, real research and persistence across reload were not exercised. Do not infer those require authentication just because they were not tested. The browser report incorrectly suspected a date bug: Dec 9 Eastern is correct despite Dec 10 UTC. It also described DM unavailable as Revisit; source code differentiates `dm_absent` from `followup`. Verify actual stored events; do not collapse these outcomes.

## 2. P1 — Availability filters hide existing stops without a clear explanation
Observed: after creating an unknown-hours stop and logging DM unavailable, Stops showed "1 stop · 0 to knock", All (1), Open now (0), Hours to verify (1), and "No stops match." Selecting All revealed the record. Open now appeared selected. This is a usability problem; shared filter state/default selection is a hypothesis, not a confirmed root cause.

Reproduce with a fresh local workspace: add one business with no hours, log DM unavailable, navigate between Map and Stops, inspect active filter, then choose All. Also reproduce after intentionally enabling Open now on Map. Inspect UI.availabilityFilter, pinVisible, stop list selectors, hours classification, and filter reset/empty states.

Acceptance:
- All includes every applicable stored stop; unknown hours never imply confirmed closed or confirmed open.
- Fresh default should not silently hide newly added records. If an explicitly selected availability filter is shared across tabs, show that state and its reason clearly; preserve deliberate choices unless changed by user.
- Empty copy is contextual (e.g. "No confirmed-open stops. 1 stop has hours to verify.") with a one-tap Show all / Hours to verify path.
- Counts are computed consistently from the appropriate base set; disclose scope (all/filtered, viewport/territory).
- Provide visible clear-all action when filters are active, not only on empty map. Define what clearing does to geographic scope separately.
- Verify new, returning, enrolled, closed, missing-location and unknown-hours records, including combinations with Today, outcome and territory.
- Clarify "0 to knock": distinguish never visited from follow-ups due; avoid suggesting a DM-absent record is permanently completed.
- Add browser regression coverage with a mobile viewport, accessible active states, navigation and reload.

## 3. P2 — Research/discovery resilience
Observed: address entry returned "Business listings are busy. Type the details, or try again in a minute." Manual save worked. The fictional address or a transient provider failure may explain this; outage not proven.
- Inspect discovery/geocoding adapters, response handling and request debouncing. Use deterministic mocked responses to distinguish empty result, ambiguous address, timeout, offline, rate limit, and upstream failure; respect provider policies and backoff.
- Keep manual add available, preserve typed fields, provide explicit retry and no-result copy, label uncertain coordinates, never silently attach a mismatched business.
- Validate with mocked success/no-result/429/timeout/offline, reconnection and cancellation; no live customer lookups in CI.

## 4. P2 — Field-first business detail ergonomics
Observed: detail sheet combines hero, directions, quick log, eligibility and hours, who to ask, program accordion, four tabs and research controls. Long scroll is a UX risk, not a verified clipping bug.
- Preserve brand and established visual language. No redesign.
- Use existing controls to surface context-sensitive primary actions: prepare (evidence, who/when), approach (directions, hours), conversation (program/eligibility), finish (outcome, follow-up).
- Keep quick log, back/close and save accessible; progressive disclosure for secondary details, never hide mandatory eligibility checks.
- Validate 320/375/390/430px viewports, safe areas, keyboard open, dynamic text/zoom, dark mode, long business names and scrolling. Check actual iOS Safari/PWA separately if available.

## 5. P3 — Map onboarding footprint
Observed: No stops yet card occupies a substantial map area. Recent #67 already added persistent collapse and launch stability; verify before changing.
- Check first-run map at small viewports, collapsed state after reload, ability to search/import/add/sign in, GPS first fix, and no card/toolbar overlap.
- Do not remove essential first-run guidance. Add regression if gaps remain.

## 6. P1 validation gate — performance integrity
This is a verification requirement, not a claim of live audit failure. Preserve #66 distinction between physical visits and other-location enrollments (via other_location / isDoor). Review all aggregation call sites, including periodStats, funnel, timeline, map Last knock/Outcome, return scheduling, exports and any assistant/stat answers. Confirm physical-visit filters do not treat a remotely enrolled other location as physically knocked; a location may be enrolled without a physical visit. Define separate participation and last-physical-visit status rather than conflating them.

Fixture A: one physical visit, one decision-maker conversation, three enrolled locations (one direct, two other_location). Expect 1 visit, 1 DM conversation, 3 enrollments, device totals based on actual entered data only; no extra route stops, mileage or work time. A visit conversion rate uses distinct qualifying physical visits with at least one enrollment as numerator; a per-visit enrollment yield may exceed 1 and must be labeled separately. Do not clamp or disguise bad calculations.
Fixture B: DM absent -> follow-up -> enrollment at same stop across days. Verify history, last knock/outcome, unique vs total visits, follow-up due/overdue and date-bounded analytics.
Fixture C: edits, undo/delete, duplicate imports, replay/retry, offline queue/reconnection, timezone boundaries and unknown kW. Ensure deterministic totals and no double counting.
Fixture D: workday incident (kept going/stopped/ended), time edits and overlaps. Verify duration categories, stop/start boundaries, persistence and export totals. Do not infer productivity from unrecorded time.
Add invariants and browser/unit tests; preserve legacy records and documented definitions. Report any unresolved semantic decisions rather than inventing data.

## 7. Isolated QA workspace and continuous verification (proposed)
Build a repeatable local/demo QA mode using existing demo architecture where possible. It must be deterministic, resettable, explicit ("Synthetic QA"), isolated from cloud auth and real workspace IDs. No personal/business customer data; fixed mock locations and fake provider responses; no live submissions, contact actions or paid research. Seed unknown/open/closed hours, geocoded/ungeocoded stops, same-owner locations, duplicate records, all visit outcomes, revisit dates, enrollment/device/kW examples, incidents and edited workdays. Separate fixtures from production defaults.

Add a documented test manifest: expected counts, routes, event IDs, current date/time zone, expected UI results. Support re-seeding and safe teardown. For anonymous deployed smoke tests, prefer read-only or isolated local fixtures; never allow QA mode to write to real cloud or external systems. If a real cloud-sync test is needed, use separate test project/tenant with synthetic data and scoped credentials outside the repo.

Pipeline:
1. Fetch latest main, implement narrowly scoped change.
2. Unit + browser tests with deterministic fixtures.
3. CI validation, deploy preview/main through existing workflow.
4. TinyFish live browser smoke audit (manual/approved metered run initially; no credentials in prompts).
5. Compare deployed behavior with exact commit and expected results; log reproduction, screenshots/links where available, severity and regressions.
6. Reopen failed tickets; don't declare ready on deployment success alone.
Automate external browser runs only when permissions, secrets, spend limits, trigger policy and isolation have been explicitly approved. Do not add paid recurring automation or alter deployment permissions unilaterally.

## 8. Later roadmap (not authorized implementation in this bug-fix pass)
Territory intelligence, decision-maker accessibility patterns, opportunity-aware routing, next-best-action, adaptive coaching, market memory and evidence-backed recommendations. Validate event integrity and establish privacy/authorization boundaries before predictive or team-wide features. Avoid inventing probability scores or inferring verified hours/eligibility without evidence.

## 9. Definition of done / deliverable
- Address P1 filter issue and performance validation gate first; then verified P2/P3 gaps, and isolated QA foundation in separately reviewable commits.
- Follow current README and CI commands. At audited baseline:
  ```sh
  npm install
  FIELDMIND_CHROMIUM=/path/to/chrome node --test --experimental-test-isolation=none tests/*.test.cjs
  cd research && python3 -m unittest discover -s tests
  ```
  Run research end-to-end replay/phone tests if touched, using correct repo-relative paths and approved fixtures. Inspect CI workflow for actual current requirements. Update service-worker cache version if shipped shell assets change; reconcile current version on latest main.
- Provide commit/PR links, changed files, exact tests and pass/fail evidence, before/after reproduction, live verification if performed, migration/backward-compatibility notes, remaining blockers and any decisions requiring creator approval.
- No claim of iPhone, sync, routing, multi-location or incident persistence verification without corresponding evidence. Do not silently implement unrelated roadmap items.

End of handoff.
