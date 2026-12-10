# Data boundary

FieldMind holds what a rep can say out loud in a parking lot: who the business is, where it is, when to go back, and what's publicly known about it. Nothing from a utility list beyond that.

## What FieldMind keeps

| Kept | Where it comes from |
|---|---|
| Business name and address (street, city, state, ZIP) | The list, the rep, or public research |
| List membership (which import, MIMO or approved) | The list |
| Contact holds: do-not-contact, and the date a stop is eligible again | Derived from the list's status and date columns at import. Only the status text and date are stored. |
| Visit log, outcomes, follow-up dates and notes | The rep |
| Research findings, each with its public source and date | Public sources (Google listing, website, state records, permits). Everything FieldMind finds publicly may be kept, shown on the business's card, and shared, including with WiseGuy. |
| Phone, email and contact name | Anything public (Google listing, website, card, state records, research) or that the rep learned in the field (`publicContact: true`). Only contacts from a Duke or Itron list or system are excluded. A business added from the map brings the phone, email and website it publishes on OpenStreetMap. |
| The rep's own number for a business (`myPhone`, `myPhoneFrom: card \| owner`) | Typed by the rep from the business's card, or given to the rep by the owner or manager at the door. Shown first on the card with Call. Never from a list: `redactAccount` drops it unless the rep confirmed it (`publicContact: true`). |
| Planned routes (`meta.route`, `meta.planned[date]`) | Stop ids only, for today and for later days. A later day's plan becomes that morning's route. |
| What's on site after install (`notes.equip`: thermostats, AC units, system, heat, tons, approximate year, brand, where the thermostats are, a note) | Seen by the rep or installer in the field. No model, serial or device numbers. |
| Posted hours, phone, website, email filled in from OpenStreetMap (`notes.postedHours`, `notes.osmMatch`, `notes.osmAt`) | Public listings. Only a map area is sent; a stop is matched by name within about 200 m and checked at most monthly. Never overwrites what the rep or research has. |
| Installer name and base town | The rep's own settings. Never in code. |

## What FieldMind never keeps

- Account, premise, service-point, meter, device or serial numbers
- Usage, demand, rates, tariffs, bill amounts or balances
- Phone numbers, emails or names that came from a utility list or another system and aren't confirmed public
- Any other column from a list file

## Where it's enforced (index.html, "Data boundary")

| Path | What happens |
|---|---|
| List import | The column picker offers only name, address, city, ZIP and business type. Each row is reduced to `{Company, Status, Created, _batch}` (`redactRow`). Phone and contact columns are never mapped. |
| Record keys | `accountId` = `n-` + hash(name, address, ZIP). Never an account or premise number. A new tenant at an address is a separate stop; a hold at that address carries to it (`holdFrom: "address"`). |
| Saved data from before this rule | `redactWorkspace` runs on every load: drops disallowed fields, re-keys stops that were keyed by an account number, merges two numbers for one business into one stop, blanks those numbers anywhere they were typed (`[redacted]`), and deletes storage entries named after them. Running it again changes nothing. |
| Research files | `validateResearch` passes everything through `redactInbound` first. Research matches by its `ref` code or by name + address, never by account number. |
| WiseGuy session (`fieldmind.wiseguy.v1`, docs/wiseguy-session.md) | Out: schema, scope and two opaque references only (no name, address or number). In: a strict allowlist of five recap fields (authority, authorityBasis, thermostats, equipmentBasis, nextStep); any other field rejects the whole response. Stored only after the rep reviews it. Any future field must stay inside this boundary: names, addresses, follow-ups and public contacts only. |
| Exports | The visit CSV has no account column. Install runs share name, address, kW and level only. |
| Your lists (CSV, Excel, PDF) | Only lists you built from public business searches and stops you added yourself. Imported approved and MIMO stops never export, no column says whether a business is on one, and every cell is checked: long digit runs outside the phone column and cells naming a utility identifier are blanked. |
| Is Duke the provider here? | A link to Duke's public provider lookup, shown only on businesses you found or added. FieldMind sends nothing: it copies the address for you to paste on Duke's page, and the answer stays with you. Not shown on imported list stops. |
| Python pilot | Reads the list on the rep's computer; groups rows in memory and writes only ref, name and address. `ref_of` is built from name + address exactly as the app builds it. |

Tests: `tests/data-boundary.test.cjs`, plus the import, re-import and reload tests in `tests/baseline.test.cjs` and `tests/import-history.browser.test.cjs`, and `worker/tests/test_pilot.py`.

## Synced accounts (optional sign-in)

A rep who signs in (email code) syncs the same workspace to their own rows in FieldMind's Supabase project (`docs/accounts.md`). Nothing new is collected: the synced records are exactly what this page lists as kept, plus the rep's email, their device list (type, browser, first and last seen) and the date they accepted the Terms and Privacy Policy. The table `workspace_items` has a check constraint, `no_utility_identifiers`, that refuses any record with an account, premise, meter, device, serial, service-point, customer, SSN or tax-ID key at any depth. Signed out, the app sends nothing to that project.

## Known follow-ups

- `domain/` (not yet wired into the app) models a `utilityAccount` with a `reference`. That conflicts with this rule and must be removed or reduced to a hold before `domain/` is connected.
- Research requests copied before this change carry codes made from the old keys. Results for them stay unresolved on import, by design, so stale research is never attached to the wrong stop. Re-copy the request.
