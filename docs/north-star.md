# FieldMind North Star and handoff (December 9, 2026)

The rep's own words, turned into the plan. Read with `docs/archive/audit-2026-12-09.md` (what's done), `docs/teams-and-managers.md` (roles) and `docs/job-profiles.md` (FieldMind for any rep).

## Day one in the field worked

First real day: it tracked mileage, dispositions and stats, and held the stops. Better than what the team used before. Some bugs: keep collecting them from real use.

## The North Star: a day spoken, not tapped

1. **Morning.** "FieldMind, hit up my list today. I'm in these 3 ZIPs" or "pick my Clinton territory." → "About 30 on the route." *(Built: multi-ZIP, route planning, Ask commands. To build: saved named territories.)*
2. **Car.** "I'm driving." → tracker switches, miles count. *(Built, typed. To build: voice, see below.)*
3. **Field.** "I'm in the field." *(Built, typed.)*
4. **Door outcomes by voice.**
   - "Nobody's here." → pin dispositioned DM unavailable, no follow-up. **(Built December 9: said into the map search's mic.)**
   - "No decision-maker, the manager says they're usually here at 3, no need to schedule." → DM unavailable plus a note and best time 3 PM, no commitment. **(Built December 9: saves the note and best time, sets no follow-up.)**
   - Enrollment: "I need to call one in." → **(Built December 9: opens the enrollment step from the card's Say it mic.)** Next: opens the call, and the rep says what happened. Then FieldMind sends the recap, puts it on the install calendar, and moves on. *(Built: card flow, text recap, calendar file. To build: spoken entry.)*
5. **End of day.** It tracks the drive home, then a briefing and recap. *(Built: day recap, stats. To build: spoken recap.)*
6. **Next morning, no app open.** A widget says "You've got 3 installs today. Add them to your route?" *(Built in app: install ask mode. To build: Home Screen widget, see limits.)*

### Voice: good / better / best / out of reach
- **Good (zero cost):** the phone's own dictation into Ask, which already parses commands. Works today if the rep taps the mic on the keyboard.
- **Better (zero cost):** a mic button on Ask using the browser's speech recognition where the phone supports it, with outcome phrases ("nobody's here", "usually here at 3") mapped to the card.
- **Best:** "Hey Siri, tell FieldMind…" through an iOS Shortcut that opens the app with the phrase (free; the rep sets it up once). **Built December 9:** `?say=` link, setup steps in Settings → Hey Siri. Limit: Shortcuts opens Safari, whose data is separate from the Home Screen icon on iPhone until sync is on.
- **Out of reach at zero cost:** always-listening wake word, and a true Home Screen widget. Both need a native app (App Store developer account, $99/yr) or a paid voice service.

## Paid by the hour: value without micromanaging

- **Built:** pay rate on the You tab (hours × rate vs actual checks), take-home per hour after job costs and gas, and the rep's time per enrollment.
- **Principle:** the rep is paid for hours, not kW. Hitting the day's goal is not the end of the day. Enrollments and kW per paid hour are what make the rep valuable to the company.
- **Encourage efficiency, don't police it:**
  - When the daily goal is hit with hours left: "Goal hit, nice. 2h 40m left: here are the 6 nearest stops worth it." (Next stops, not a scold.)
  - Routes already skip stops not worth the drive and say what they cost in gas.
  - No per-stop timers shown to anyone. Time on site stays optional.
- **Discourage clock stealing by design:**
  - Tracker entries are real-time taps. Edits to past entries show as edited in the hours export.
  - Long drives with no stops get flagged to the rep themself first ("Forgot to switch to Field?"; built).
  - Breaks are logged as breaks. The day total counts work only.
  - Managers see day totals and outcomes, not a GPS trail. *(Teams doc: confirm.)*
- **To build next:** the goal-hit nudge with hours left; the "edited" marker in the export.

## The manager (admin) replaces the Excel tracker

- Sees all reps' data and tracking. Gets their own API key for a secured version, to test that nothing from Itron leaks, then hooks up their own systems.
- **Boundary:** FieldMind never stores Itron or Duke internal data (`docs/data-boundary.md`). The manager's systems can join on business name and address on the manager's side. FieldMind supplies outcomes, enrollments, installs, hours and miles. Itron data stays in Itron.
- Needs accounts and teams (Supabase migration go-ahead) first.

## Standing preferences from the rep

- Every screen has a way back or to the next action. *(Built: Back handling.)*
- Questions to the rep come as clickable this-or-that options.
- Present good / better / best plus what's out of reach (paid).
- Zero run cost. Public and open-source resources are fine. Connectors (Figma etc.) are approved if free: say when one is used.
- Consolidate without losing first-time comprehension. No redundancy: nothing entered twice.
- FieldMind is general. The rep's setup is a preset (`docs/job-profiles.md`).
- Don't copy competitors (Enzy). Learn why features exist, then build our own.

## Answered December 9
- Merge to main: **yes** (PR opened).
- Next build: **voice mic on Ask**, with door phrases mapped to outcomes.
- Gas: **the rep pays and mileage is reimbursed later.** Keep the gas estimate in take-home; the reimbursement arrives in the check.

## Still open
- The 5 teams questions in `docs/teams-and-managers.md`.
