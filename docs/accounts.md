# Accounts, sync and devices

Signing in is optional. The phone stays the working copy, so FieldMind works offline; signed in, changes sync to the rep's own rows and every device they use pulls them.

| Piece | How it works |
|---|---|
| Sign-in | Email code (no passwords). `Cloud.sendCode` → `/auth/v1/otp`; `Cloud.verify` → `/auth/v1/verify`. Six digits sign in as soon as they're typed or filled from the email. |
| Client | No library: `Cloud` in `index.html` calls Supabase Auth and PostgREST with `fetch`. The session (access and refresh token) is kept in `localStorage["fieldmind.auth"]`. |
| Database | Supabase project `fieldmind` (us-east-1). Schema in `supabase/migrations/20261205_fieldmind_sync.sql`: `profiles` (terms and privacy versions accepted), `devices`, `workspace_items` (one row per stop, note and the settings). Row-level security: each user reads and writes only their own rows. `delete_my_account()` deletes the sign-in and, by cascade, every row. |
| Sync | `Cloud.sync`: pull rows changed since the last pull (server clock), then push local records whose hash changed, and tombstone ones deleted here. Runs 1.5 s after each save, on opening the app, on reconnect and every minute while visible. |
| Conflicts | A record changed only elsewhere takes the server's copy. Changed on both: this device's fields win, visit and history lists keep entries from both, and a do-not-contact hold from either side stays. |
| Devices | Each device checks in on every sync. You → your email lists them. Remove marks a device removed: it signs itself out at its next check-in. Sign out all other devices also revokes their sign-in tokens on the server. |
| Data boundary | Only what `docs/data-boundary.md` allows. The server refuses identifier keys (`no_utility_identifiers`). |
| Tests | `tests/cloud-sync.browser.test.cjs` runs two devices against a fake Supabase: wrong code, sign-in, push, pull, merge, delete, device removal, identifier rejection, account deletion, and no requests while signed out. |

## Dashboard settings (one time, in Supabase)

1. **Authentication → URL Configuration:** Site URL `https://sunnymoney10.github.io/FieldMind/`, and add the same URL to Redirect URLs.
2. **Authentication → Email Templates:** in both *Magic Link* and *Confirm signup*, include the code, for example `Your FieldMind code is {{ .Token }}`. Without `{{ .Token }}` the email has only a link.
3. **Bot protection (before inviting other reps):** in Cloudflare (free), Turnstile → Add widget for `sunnymoney10.github.io`, mode Managed. Copy the **site key** into `CLOUD.captcha` in `index.html`. In Supabase, **Authentication → Attack Protection → Enable CAPTCHA protection**, provider Turnstile, paste the **secret key**. Do both together: with only the Supabase side on, sign-in fails; with only the app side on, bots can still skip it. Supabase's built-in rate limits on sign-in emails stay on as well.
3. **Authentication → SMTP (before inviting many reps):** the built-in email sender is rate-limited and meant for testing. Add a custom SMTP sender (for example Resend or Postmark) so codes arrive reliably.

## Legal pages

`privacy.html` and `terms.html`, version `2026-12-09` (`LEGAL` in `index.html`). Bump the version when either changes in a way that matters; sign-in records the accepted versions in `profiles`. Highlighted placeholders (publisher name, contact email, governing state) must be filled before inviting other reps.

## Home Screen

`manifest.webmanifest` and `icons/` (180 px Apple touch icon, 192 and 512 px, maskable 512 px, favicon). iPhone has no install prompt, so You shows three steps (Share → Add to Home Screen → Add) until the rep taps Done or opens FieldMind from the Home Screen.

## Device checkpoint after a pull

Sync writes pulled changes to the device before pushing outbound records or advancing the saved cursor and hashes. If browser storage rejects the write, sync reports an error and keeps the previous checkpoint. A same-session retry still owes the device write even when the in-memory rows already match the server. After reload, the device pulls again from the last saved checkpoint.

The changed files are `index.html`, `tests/cloud-sync.browser.test.cjs` and this document. Synthetic browser coverage checks a failed save, retry and restart against a local test server, including a single copy of each enrollment visit after recovery. A 500-account initial pull through the production sync function in the Node 24 app harness took 13.9 ms median and 16.6 ms p95 over 30 samples after five warmups. That benchmark includes sanitization, serialization and checkpointing with in-memory request and storage adapters.

## Paging through synced records

Each pull continues after the last consumed (server update time, record kind, item ID), including matching records and deletions. The three values use the server's sort order and retain timestamp precision. A timestamp-only checkpoint triggers a one-time replay with its existing hashes so earlier omitted rows can be recovered. After 50 nonempty pages the device saves its progress and schedules the next pull. Outbound edits wait until an empty page confirms the pull has caught up.

Changes are in `index.html`, `tests/cloud-sync.browser.test.cjs` and this document. Synthetic regressions cover recovery beyond 1,000 matching rows, shared timestamps, a shorter server page limit, deletion, interrupted continuation, and a later record arriving between pulls. In a disposable PostgreSQL 19 and PostgREST 13.0.7 fixture, the production query retrieved 1,002 distinct tied records across three requests. The page-boundary ID contained punctuation, a quote, a backslash and Unicode. Reading and decoding the pages on loopback took 9.0 ms median and 17.9 ms p95 over 30 runs after one warmup. This benchmark excludes device persistence and rendering.

A write whose transaction commits late with a timestamp behind an already-consumed cursor still needs server-side change tracking for guaranteed delivery. This client change uses the existing schema.
