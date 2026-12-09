# FieldMind: a five-year simulation

This plays FieldMind forward from December 2026 to see what breaks, what it costs, and how the design has to grow. The numbers are assumptions, written down so they can be checked against what really happens. Every year runs on the same work loop: plan the day, walk in informed, log in one tap, come back when it counts.

## Assumptions

- **Start:** one rep (the author), then a small pilot team. Zero run cost is a hard rule until revenue exists.
- **Rep load:** about 60 doors a day and 2 to 4 enrollments a day, 200 workdays a year, so roughly 12,000 visits per rep per year.
- **Data per rep per year:** about 3,000 stops and 12,000 visits, around 15 to 25 MB of JSON. That fits on a phone for years.
- **Programs:** summer thermostat cycling plus winter BYOK. Program words live in the job profile, so a second utility or a solar or HVAC team can reuse the app.

## Year 1 (2027): one rep, then a pilot of 5–10

**Operation.** Daily use proves the loops. The pain points will be map panels covering the map (now foldable), ZIP planning (now stackable), and BYOK wording (now yes or no). Imports grow to 500–2,000 stops per rep.

**What breaks first.**
1. **Address lookup limits.** Nominatim allows one request a second. A 2,000-stop import takes about 37 minutes of trickle geocoding. *Fix:* move bulk geocoding to the U.S. Census batch geocoder (free, public domain, up to 10,000 addresses per file), keeping Nominatim for one-off lookups.
2. **Single-file size.** `index.html` passes 1 MB. Parse time on older phones becomes noticeable. *Fix:* keep one file for offline use, but cut historical CSS layers (the redesign layer already overrides most of them) and lazy-build sheets.
3. **Sync conflicts** when two devices edit the same stop. *Fix:* per-field last-write-wins already exists; add a "changed on your other phone" note.

**Design growth.** Delete the stacked old CSS layers so the redesign layer becomes the only layer. Add motion (count-up numbers, dock spring) with Reduce Motion respected. Run an accessibility audit.

**Legal.** Fill the Terms and Privacy placeholders, get a lawyer review, and do a trademark search before inviting the pilot (see `docs/legal-precautions.md`).

**Cost.** $0. GitHub Pages, the Supabase free tier, and free map and lookup services.

## Year 2 (2028): 25–50 reps, a team lead

**Operation.** Teams, regions and admin levels (planned in `docs/teams-and-managers.md`) go live. Leads want territory views and comeback compliance, not scores. The rule holds: FieldMind shows signal, the rep decides.

**What breaks.**
1. **The Supabase free tier** (500 MB database, limited egress) gets tight at about 40 active reps. *Decision point:* $25 a month Pro, paid by the team. This is the first end to zero run cost, and it needs to be your call.
2. **Map tiles.** OpenFreeMap is free with no key, but a company team should not depend on goodwill. *Fix:* a self-hosted vector tile file (PMTiles on a static host) covering NC and SC, about 1 to 2 GB, updated quarterly.
3. **Support load.** "How do I…" questions repeat. Ask FieldMind already answers most; log unanswered questions as content gaps.

**Design growth.** A team view on wide screens (two columns already exist). Trend lines on You: thin, nearly colorless, with one citron point. A dark Ops look for leads planning at night.

**Legal.** A data processing agreement with Supabase, an incident plan, and the program administrator's written OK for rep tools. Possibly an LLC to hold the app and limit personal liability.

## Year 3 (2029): a second program or utility

**Operation.** The job profile turns on new program words (for example, another utility's demand response, or solar canvassing). Research sources expand state by state through county records adapters.

**What breaks.**
1. **Hard-coded program rules.** Cycling levels, credits and BYOK are coded for one program. *Fix:* move them into the job profile data (levels, credits, required fields), tested per profile.
2. **State differences** in public records. *Fix:* the adapters in `worker/adapters/` grow one per county or state, behind the same name-and-address-only boundary.
3. **The data boundary under pressure.** A new partner will ask to "just import account numbers." The answer stays no. The boundary is the product's trust, and it's enforced in code and tests.

**Design growth.** The brand system splits into the core (brain mark, ink, citron, pink, Urbanist, FieldMind Dots) plus a program accent that lives only in program-specific chips. The floor checklist in `design-system/inspiration-rules.md` is applied to every profile.

**Legal.** Per-state solicitation and privacy checks. Trademark registration if the name is cleared and the product is sold.

## Year 4 (2030): 200+ reps, paid plans

**Operation.** Revenue pays for infrastructure. A per-seat price for teams; solo reps stay free.

**What breaks.**
1. **Offline sync at scale.** Large teams create many concurrent edits. *Fix:* change logs per stop instead of whole-record writes.
2. **Security expectations.** Buyers send security questionnaires. *Fix:* a Content-Security-Policy, audit logs, SSO for teams, a yearly external penetration test, and a written security overview.
3. **State privacy laws** may now apply (user counts, revenue). *Fix:* a records inventory, data retention limits, and a privacy request process. Export and delete already exist.

**Design growth.** A native shell (the PWA wrapped for the app stores) only if Home Screen limits hurt. The single HTML app stays the source. Push notifications for comebacks due, opt-in.

**Legal.** Proper contracts (MSA, DPA), insurance (tech errors and omissions, cyber), accessibility conformance report.

## Year 5 (2031): the platform question

**Operation.** Either FieldMind stays a sharp tool for energy field reps, or it becomes a field intelligence platform for any B2B door-to-door team. The simulation favors staying sharp: the product's edge is knowing this one job better than generic CRMs.

**What breaks.** Feature sprawl. Every team wants its own fields. *Fix:* the job profile and a strict "does this help the rep at the door?" test for every feature.

**Design growth.** By now the floor is the 2026 redesign plus five years of tightening: fewer layers, real motion, measured accessibility, and the brain mark still in the corner. The ceiling work is a public case-study page with original staging (our own photos, synthetic data), never borrowed imagery.

## Decisions this simulation puts in front of you

| When | Decision | Default if nobody decides |
|---|---|---|
| Before the pilot | Fill the legal placeholders and get a lawyer review | Don't invite reps yet |
| ~40 reps | Pay $25 a month for Supabase Pro, or cap the team size | Cap the team size |
| Big imports | Census geocoder for bulk lookups | Trickle geocoding at 1 a second |
| A second program | Move program rules into job profiles | Hard-coded rules stay, one program only |
| Revenue | Form an LLC, buy insurance, sign DPAs | No paid plans |

## How to use this

Revisit it each December. Replace guesses with real numbers (reps, imports, database size, support questions), and move each "what breaks" item to done or to the next year.
