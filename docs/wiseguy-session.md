# FieldMind side of a WiseGuy session · December 4

Built on territory-prep PR #11 at 54a47e6. Changed index.html and tests/wiseguy-session.test.cjs. The integration is dormant in standalone FieldMind. A synthetic host exercised the complete FieldMind workflow. The separate WiseGuy application, its approved speech, deployment and runtime storage were untouched.

## Host contract

A trusted embedding host can expose fieldMindWiseGuy with schema fieldmind.wiseguy.v1 and two asynchronous methods. authorize(packet) returns a grant scoped to conversation:recap with stable opaque workspaceRef and actorRef, or denies the request. exchange(packet, grant) returns a matching recap or no result while an interaction is pending. The host must authenticate the user and workspace, authorize both directions, and deduplicate by sessionRef. These methods are an integration contract. JavaScript object fields alone do not authenticate a host or an operator.

The packet contains the schema, scope, opaque recordRef and opaque sessionRef only. Each account gets a stable alias in its own notes. Starting another interaction gives it a new session reference. Resuming uses the same pair. FieldMind persists the open session before exchange and retains the actor and workspace aliases for comparison. The grant itself is transient. Suppression or lockout blocks starting and resuming. A failure before the first save prevents exchange. If the acknowledgement is lost, the host must replay the same interaction for the same references.

The versioned response contains schema, recordRef, sessionRef and recap. The recap accepts only authority, authorityBasis, thermostats, equipmentBasis and nextStep. Authority and equipment distinguish reported, observed and unknown. Zero thermostats is distinct from unknown. Suggestions are limited to verify equipment, arrange a callback, arrange an appointment or none. FieldMind rejects unknown fields, mismatched references and unsupported values. It stores the returned recap pending rep review. The same authorized actor and workspace are required to review and save or discard it. Accepted summaries appear in account history. A rep can use a suggested next step to populate the existing follow-up form and confirm it separately. The resulting commitment references the session. Reopening a recap cannot create a second linked commitment after the first has been recorded.

## Verification

152 synthetic Node and Chromium tests passed in 5.92 seconds. New regressions cover missing or denied capability, failed initial save, interruption and reload, changed actor, incorrect session reference, strict recap shape, evidence basis, review after reload, failed acceptance and retry, and explicit callback planning. The adapter received no raw business or contact identifiers.

A 1,000-account local workspace took 7.4 ms median and 8.4 ms p95 from starting a session through recap-review layout over 30 warm samples after five warmups, in Chromium at 4× CPU throttling. This included the local open and pending-review saves. The host authorization and exchange were in-process fixtures. Live authentication, network and physical-device latency remain unmeasured.

## Remaining work

Pairing requires an approved host identity and authorization model, receiver-side idempotency and an agreed data-retention policy. A trusted host must enforce session isolation across workspaces and operators, including device reassignment and restored backups. No customer details, external transfer or deployment were used in verification. Additional context fields require explicit approval and versioning. FieldMind's current per-note persistence still needs multi-device conflict verification. Independent handoff work remains on map pin dropping, verified center membership, and field usability.
