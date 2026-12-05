# Persistence assessment and proposed resolution — no replacement in Stage A

Current adapter: Claude capability-backed document collections (`chunks`, `notes`, workspace metadata), otherwise one localStorage JSON value. Repository contains no server authorization rules. Current privacy claims cannot be verified from client code alone.

| Risk | Current behavior | Proposed acceptance gate |
|---|---|---|
| Startup race | 10-second fallback may load local state before a late cloud response replaces it; app permits edits during initialization | Explicit loading/ready/degraded state machine; one selected store per session, no replacement of dirty state; delay/failure tests preserve edits |
| Save acknowledgement | In-memory mutation precedes write; saveLocal catches quota errors without failing caller | Stage validated change, commit, then acknowledge; quota/network failure preserves recoverable draft and reports unsaved |
| Partial operations | Account chunks, metadata, notes, wipe and restore use multiple independent writes | Transaction or versioned snapshot with final atomic active-version pointer; injected failures at every boundary leave old state readable |
| Concurrent writers | Per-key queues coordinate one client only; whole-document writes overwrite other devices | Expected-revision checks and actionable conflict recovery; two-client tests show no silent lost update |
| Sync indicator | Any successful write can show Synced despite another failed/pending operation | Track pending/failed operations globally; show Synced only after all durable acknowledgements |
| Validation | Loaded state and backups have minimal structural validation; empty workspace handling is inconsistent | Versioned schema validation before activation; invalid/empty/orphan fixtures handled intentionally |
| Storage size | 60-account chunks do not bound bytes; growing notes/source history may exceed limits | Validate provider limits, enforce byte budgets, avoid unbounded history per document; retain full history in normalized storage |
| Authorization | Client path includes user ID, but access policy is not in repository | Prove cross-workspace denial with authenticated integration tests before trusting cloud isolation |
| Recovery | Clipboard backup is plaintext; failures can leave partial delete/restore | Deliberate export, strict restore preview, pre-restore backup and atomic commit; test exact recovery |

## Recommended approach after identity-model approval

Keep one repository API (`loadWorkspace`, `commitChange(expectedRevision)`, `exportSnapshot`, `validateRestore`, `commitRestore`) and explicit result types. Domain operations own integrity; storage must enforce the approved relationships rather than perpetuate account-as-premise keys.

For an intentional local-only release, IndexedDB transactions are adequate, with explicit local-only status and export recovery. For a cloud/shared release, prefer a single authenticated service and relational store with workspace-scoped constraints, transactions and optimistic revisions. Do not introduce both new paths at once. First verify whether current capability storage supports equivalent transactions, revisions, size limits and tenant isolation; retaining it is acceptable only if guarantees can be demonstrated. IndexedDB should not silently become a competing cloud authority.

Select one canonical store and migration plan after reviewing the entity model and intended hosting environment. No service selection, new credentials, backend implementation or production deployment is authorized by Stage A.

## Test plan for Stage B

Fault injection: timeout then late cloud success; edit before startup completes; local quota exceeded; permission denial; failure on every chunk/note/meta step; out-of-order completion; concurrent edits; restore empty workspace; malformed backup; interrupted migration and rollback. Model review and explicit implementation approval precede these persistence changes.

## Cloud migration recovery on the field-history branch

The previous startup path could replace legacy account chunks before their visit and outcome notes had been re-keyed. If the connection failed then, the next load could see the new account keys alongside notes under the old keys. A delayed cloud read could also replace a device workspace after the rep had begun editing.

The new startup path stages the cleaned account chunks and notes in a temporary workspace subcollection named `migrationV1`. A marker in workspace metadata becomes durable after staging completes. During the copy phase a restart can replay the same replacements and deletions. A second marker permits cleanup after all canonical writes succeed. Clearing the final marker returns the workspace to its ordinary format. An unmatched legacy note pauses recovery before any source write. Normal startup with an already migrated workspace performs zero migration writes.

While startup selects or recovers the workspace, editing is unavailable. A device fallback becomes writable when selected and remains selected for that session. When cloud migration pauses, the rep can retry from the recovery screen. Startup recovery uses the app's existing document capability. Backup restores remove reserved checkpoint metadata before saving.

**Files.** `index.html` implements startup selection, staging, recovery and the retry screen. `tests/cloud-recovery.test.cjs` exercises the production startup path with synthetic document snapshots and a mobile browser.

**Regression results.** All 194 JavaScript tests passed. The synthetic fixture has 14 durable write boundaries. Failure immediately before each write and loss of acknowledgement after each write produced 28 interrupted runs. Every restart converged to the same clean workspace as uninterrupted migration. Tests also cover an incomplete checkpoint, an unmatched note, a late cloud response after a local edit, and tapping Retry in mobile Chromium before reopening a migrated MIMO-assisted business.

**Performance.** In Node 24.22.3, 250 synthetic anchors and 250 discoveries with one note each took 32.2 ms median and 58.6 ms p95 to boot and migrate through an in-memory document adapter over 20 measurements after five warmups. This includes the app harness and document cloning. The fixture issued 1,780 mock writes and deletes. Live provider latency, quotas and permissions for the temporary collection need verification before a cloud rollout.

**Scope.** This increment covers interrupted single-writer startup migrations. Simultaneous devices and older clients writing during migration still require provider-backed concurrency control. Ordinary multi-document imports, backup replacement and wipe still require separate recovery tests. Production access and hardware were outside this verification.

## Device backup replacement

On main at `cf67038`, a local storage quota failure could leave the previous records on disk while the screen showed the replacement workspace and reported success. The device restore now writes the candidate workspace first. A failed write keeps the previous workspace active and the pasted backup available for retry. The confirmation shows how many business records the backup contains, including zero for an empty backup.

`index.html` implements the candidate write and checks the top-level backup structure, record collections and note-to-business references before replacement. Legacy backups without a format version remain supported. Store-specific migration metadata is stripped. `tests/restore.browser.test.cjs` covers rejected inputs, empty and unversioned backups, and an offline mobile failure, retry and reload. The failed write preserved the original callback and exact stored workspace. The successful retry restored the MIMO anchor and participation outcome.

All 207 synthetic JavaScript tests passed. With 500 synthetic businesses and one visit each, validation, cleanup and local persistence of a 107,388-byte ASCII backup took 13.4 ms median and 22.3 ms p95 in mobile Chromium at 4× CPU throttling. The measurement uses 20 iterations after five warmups, excluding user confirmation and rendering.

Interrupted multi-document cloud restores and list imports still require recovery coverage. This measurement covers browser device storage. Live provider latency and physical-device limits remain unmeasured.
