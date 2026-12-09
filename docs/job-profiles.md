# Job profiles: FieldMind for any field rep

Status: design. One piece is built: the tracker name (Settings → Enrollment → Your own tracker). The rest is the plan.

## The idea

Today FieldMind talks like one job: a Duke EnergyWise Business rep who enrolls thermostats, calls it in, logs it in Itron, and books installs in three windows. That job becomes a **preset**. Anyone else answers a few questions at setup, and the app uses their words, their outcomes and their steps. Nothing a new user sees should need someone else's job to make sense ("Not in my tracker (Itron)" means nothing to a pest-control rep).

## What a profile holds

| Part | This rep's preset | A generic default |
|---|---|---|
| What you're signing people up for | EnergyWise Business (thermostats) | "the program" or the product name they type |
| What a win is called | Enrolled | Signed up / Sold / Booked (pick one) |
| Units on a win | Thermostats, 50% / 75%, BYOK | Optional number ("units", "seats", "visits") or none |
| Who you report a win to | "Called it in" to Duke | Optional step with their wording, or none |
| Your own tracker | Itron (**built**) | Blank: no step |
| Install or service visit | Yes: 8–11, 11–2, 2–5 windows, installer start point | Optional: their own windows, or none |
| Outcomes on the door | DM unavailable, Follow-up, Not interested, Enrolled, Closed or vacant, Not eligible | Same four plus their win word; the two "more" kept |
| List words | Approved list, MIMO, suppression | "Your list", "do not contact" |
| Goal | kW per month | Wins per week / month, or none |
| Money | Paycheck vs hours (built, already generic) | Same |

## Setup: five taps, not a form

Asked once, as this-or-that buttons, each answer changing what the app shows:

1. What do you sell or sign people up for? *(Energy program · Solar · Pest / lawn · Telecom · Other: type it)*
2. What do you call a win? *(Enrolled · Sold · Signed · Booked)*
3. After a win, is there a visit from someone else? *(Yes, in time windows · Yes, a set time · No)*
4. Do you log wins somewhere else too? *(Type its name · No)*
5. Do you have a goal? *(Wins a week · Wins a month · A number like kW · No goal)*

"Use my setup" (this rep's preset) is one button at the top, so the owner's app never asks.

## How the app reads it

- One `S.meta.job` object; `jobWord(key)` returns the label; features with no profile entry hide (no tracker → no tracker reminder; no install → no install windows, route asks, installer).
- Presets live in the app as data, not code paths. A team can share one preset (see `docs/teams-and-managers.md`: an admin sets the team's preset).
- Data rules don't change with the profile: names and addresses only go out for research; no utility or account identifiers are stored in any preset.

## Order to build

1. ✅ Tracker name, blank = off.
2. Win word and the outcome labels (`KC_OUT`, `OUTCOMES` read from the profile).
3. Install visit on/off and custom windows (`INSTALL_WINDOWS` from the profile).
4. Units and goal (thermostats/kW → profile).
5. Setup questions on first open, with "Use my setup".
6. Team presets once accounts and teams ship.

## Out of reach at zero cost

- Pulling a company's own CRM (Itron, Salesforce) automatically: needs their API access and approval. Export → import of names, addresses and status is the zero-cost path.
