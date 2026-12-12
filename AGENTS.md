# FieldMind project instructions

FieldMind is an AI-native opportunity intelligence tool for B2B energy acquisition field reps working Duke EnergyWise Business MIMO lists. It gives reps available public data to understand a business's operation — the brains of the operation — before they walk in.

## Product center

The rep is the expert. FieldMind arms them with signal — not scripts or scores. Research surfaces what's publicly findable about a business; the rep decides what it means and what to do next.

The app is one self-contained HTML page (`index.html`). It runs in any browser, offline or online. The research engine (`research/`) runs locally or as a hosted service and is called from the app or from the Claude research skill.

## Data rules (non-negotiable)

**The line is the source.** Anything from Duke Energy or Itron internal systems (MIMO/approved lists, account, premise, meter or device data, usage, rates, internal contacts) stays out. Public data is fine: business listings, websites, state and county records, permits, owner and manager names, public phones and emails, and anything the rep learns in the field. Don't restrict, hide or strip public data out of caution.

- **No real prospect records, premise IDs, or account numbers in this repo.** Ever.
- Test data is synthetic. Public businesses may be used as research examples.
- Research sends only a business name and address to external sources.
- Research imports must never auto-approve prospects or remove suppression flags.
- Do not open, process, or commit real MIMO lists or customer data.
- Do not print secrets, tokens, or customer identifiers to logs or test output.
- **FieldMind itself never stores utility identifiers** (see `docs/data-boundary.md`). It keeps only business names and addresses, contact holds (do-not-contact, eligible-again date), the rep's visit and follow-up log, public research with sources, and public contact details (listings, websites, cards, records) and anything the rep learns in the field. Account, premise, meter and device numbers, usage, rates, and contacts from a list are dropped at import and stripped from anything arriving from outside, including a WiseGuy handoff.
- Stops are keyed by business name + address. Never derive any key or code from an account or premise number.
- Never write a real tech's name or a real town, county or ZIP tied to the rep in code, tests or docs. Use Raleigh / Wake / 27601 / "Sampletown".
- Never show or store an owner's mailing address. No automated NC Secretary of State searches (a manual link only).
- No race-based targeting.
- **Zero run cost.** Free public sources and free tiers only; no API keys in the repo; no paid services.

## Working rules

- Run `npm test` before pushing any JS change to main. `npm run regress` prints one line per feature reps rely on (`tests/regression/features.json`); add an entry with every new feature.
- Run `cd research && python3 -m unittest discover -s tests` before pushing any Python change.
- The app must work fully offline (no CDN dependency for core function).
- Keep synthetic and real data paths clearly separated in code and in tests.
- Security and policy tests (`tests/security.test.cjs`, `tests/policy-b2a.test.cjs`) must always pass.
- **No slipping.** Never remove, replace or hide something reps already use (see `tests/keep-features.test.cjs`) without the owner's explicit yes; say it in the PR under "Removes or changes". Rules in `docs/release-guardrails.md`.
- **No outdated builds.** Bring a branch up to date with main before it merges (CI's up-to-date check). Keep `sw.js`'s `fieldmind-shell-dev` placeholder: the deploy stamps the commit, publishes only the tip of main, and refuses anything older than the live app. Never hand-bump a version. Details in `docs/release-guardrails.md`.

## Working alongside other agents

Several agents (Claude and ChatGPT) push to this repository at the same time.

- **Start from the latest `main` and check the open pull requests first.** If another agent's PR already covers the work, build on it or say so; don't open a second PR for the same change.
- **Review all the work, not just your own.** When asked to check or audit, cover what every agent has pushed: `main`, open PRs and their CI.
- **Offer a quick archive when a session is done.** Once its work is merged or handed off, offer the user the option to archive the session.

## Keeping what reps use (no slippage)

Most regressions so far were not bugs: a later pass removed or restyled something reps relied on (business pin colors, readable counts) or fixed one thing by quietly breaking a hidden dependency (the satellite layer order).

- **Never remove or restyle a user-visible feature on your own.** Removing a control, a color meaning, a screen element or a behavior needs the owner's yes. Say what goes in the PR under a **Removed** heading.
- **Protected behaviors have tests; keep them green, never loosen them.** `tests/map-feel.browser.test.cjs` (map layer order, sharpness, smoothness, count bar), `tests/biz-pins.browser.test.cjs` (business pins by kind, with their colors), `tests/surfaces-2027.browser.test.cjs` (solid reading surfaces, glass only on floating controls, readable numerals), `tests/feel.browser.test.cjs` (haptics, motion, gestures), `tests/regression-sequence.browser.test.cjs` (a full rep day), plus the security and policy tests. If a protected test must change, the PR says why.
- **Don't rely on side effects.** If a layer, style or rule should win, make it win on purpose and test it. Never depend on another piece's gaps, holes or load order.
- **Don't bump the offline cache version.** The deploy stamps the commit into `sw.js` (`fieldmind-shell-dev`); hand bumps were the line every parallel branch collided on.
- **Merge `main` into long-lived branches before asking for review,** and run `npm test` after the merge, not just before it.
- **Living docs, not dated ones.** Update the living doc for the area (`docs/README.md` lists them). Dated audits and handoffs go in `docs/archive/`.

## Design floor, ceiling and borrowing

- **The December 2026 redesign is the floor.** No screen, feature or later project ships below it: layered surfaces, ink/citron/pink signal system, Urbanist and FieldMind Dots, the floating dock, checked in light and dark at 390 and 820 px. Each change should raise the ceiling, not just hold the floor.
- **Read `design-system/lessons.md` before changing a screen.** It records what reps taught us: read top-down and act bottom-up, one screen with no expected scroll, no filler or showcase copy, color as information, two-step destructive gestures, and weak signal as the normal case. Add to it when a new lesson is learned.
- **Borrow principles, never expression** (the stricter 3% rule in `design-system/inspiration-rules.md`): no outside assets, layouts, copy, icons or studio names in the repo or the app.
- **Fonts and assets are self-hosted and licensed for redistribution** (OFL or similar, license file alongside). Never load fonts from Google's or any third-party CDN.
- **Respect third-party service rules:** Nominatim goes through `nominatimFetch` (1 request a second, cached); attribution stays on the map; links rather than scraping for Google and Apple.
- **Legal risks are tracked in `docs/legal-precautions.md`.** Bump `LEGAL` in `index.html` with the version date whenever `terms.html` or `privacy.html` changes in a way that matters.
- **If the user's request is simple, keep the solution simple.** Say so when a plan is overbuilding.

## Key paths

| Path | What it is |
|---|---|
| `index.html` | The app |
| `research/` | Research engine: source retrieval, brief generation, tests |
| `worker/` | Merged research worker and pilot tools |
| `tests/` | App tests (Node) |
| `design-system/` | Brand book, tokens, logos (brain mark, app icon, favicon) |
| `design-system/lessons.md` | Design lessons from the field: layout and reach, restraint, color, touch, field reality |
| `design-system/direction-2027.md` | Where the design is heading: solid reading surfaces, glass only for floating controls, color as information |
| `docs/README.md` | Index of living docs; `docs/archive/` holds dated and finished material |
| `archive/` | Finished November benchmark preparation, kept for the record |
| `skills/fieldmind-research/` | Claude skill for phone-based research flow |
| `supabase/migrations/` | Accounts and sync schema (row-level security, identifier guard); see `docs/accounts.md` |
| `privacy.html`, `terms.html` | Privacy Policy and Terms of Use (versioned; placeholders to fill before inviting reps) |
| `docs/release-guardrails.md` | Precautions against regressions and outdated builds; the must-keep features test |
| `docs/legal-precautions.md` | Legal risk register: IP, privacy, third-party terms, field-work law |
| `docs/five-year-simulation.md` | Five-year operation and design-growth simulation, revisited each December |
| `manifest.webmanifest`, `icons/` | Home Screen app icon and install manifest |

## Brand

The mark is a bold continuous brain line with a citron beacon pulsing out from it — "the brains of the operation." Colors: Daylight (`#F1EBDF` background, `#1C2022` ink, `#FF3D8C` accent, `#DCEF55` citron). Type: Urbanist for the interface, FieldMind Dots (our own round-dot numerals, built by `design-system/numerals-build.py`) for live numbers. Full system in `design-system/README.md`; the Dec 2026 redesign is in `design-system/case-study-2026-12.md`.
