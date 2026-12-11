# Field moments: the next move, and what FieldMind does in it · December 9, 2026

Speed is the product. For every moment in a rep's day, this is the one next move, how many taps it takes now, and what's still slow. Taps are counted from the screen the rep is already on.

## A day

| Moment | Next move | FieldMind now | Still slow / next |
|---|---|---|---|
| Before the car | Know where to start and who's due back | Today: visits, due back, kW; Come back list; event-weather heads-up | Start-of-day card should lead with "first stop" when nothing is booked |
| Get in the car | Start the clock, go | Workday: Driving (GPS miles total only); Directions on every card | — |
| Park, get out | Which door is this, is it open, who to ask for | Tap the pin: hours now, insight, who to ask for, one-tap outcomes | — |
| At the door, no decision-maker | Log it, set a return | DM unavailable → who you reached (Ask for follows it, e.g. Owner off-site → Owner) → return time from their hours → Save. 2nd/3rd tries are counted and suggest another time of day or a call | — |
| Enrollment | Log it with what matters, nothing else | **Enrolled on the card**: level (credit shown), thermostats (1–5 or a number), who enrolled (name and role fill from records), install date if set → Save. Full form one tap away for kW and checks | — |
| Call it in | Mark it submitted | **Called it in** on the done card; text or email recap; install to calendar | — |
| Declined / closed / not eligible | Reason, then move | One question, then Save; a no can schedule a check-back in 3, 6 or 12 months | — |
| Done at this door | The next door, not the next route stop | **Next door**: the 3 closest open businesses not done today, on your list or not (map listings marked "not on your list"); next route stop listed after them | — |
| Forgot to set a return | One tap | Done card: Tomorrow / In 3 days / Next week | — |
| Mistake | Fix it where you are | Undo on the done card; **Delete stop** on the card for stops you added (dropped pins) | — |
| New business not on the map | Add it in seconds | Add business fills from the name (nearby listings) or a pasted Google Maps share | — |
| Leave the area | Next block | Map search; Next door says when nothing nearby is left | Suggest the nearest unworked block |

## A week

| Moment | FieldMind now | Next |
|---|---|---|
| Follow-ups coming due | Come back on Today, calendar files with reminders | Weekly view of due-backs by day |
| Installs | Upcoming installs on Today and Pipeline; Add all to calendar | — |
| Plan the week's areas | Saved territories, planned days | Suggest days by area and hours |

## A month

| Moment | FieldMind now | Next |
|---|---|---|
| How am I doing | Results: outcomes with reasons, discovery source, participation; **tap any term for a plain answer with your numbers** | — |
| Credits | First bill credit check 60 days after install, reminders every 30 | — |

## UI rules for this pass

- One row of equal actions on a record (Directions, Call, Street View, Owner, Copy), like a place card in Maps.
- Say a thing once: the follow-up card is the follow-up; no duplicate pills or "who to ask for" twice.
- Lead with the next commitment; reference material (program summary, research tabs) below.
- Chips are 44 pt, wrap in rows, never one per line.
- Words a rep wouldn't know get a "?" that explains them in place; Search and the map search answer "what does … mean".

## Field day feedback (December 9)

| Moment | FieldMind now |
|---|---|
| Walk in after a store you already logged today | Shows "Logged today" and what you logged; a go-back pin due today still asks |
| Enroll | Thermostats (BYOK on every unit by default, remembered) or BYOK only (30→50, 30→75, 50→75, or refused Duke's thermostat). Can't save without a level and a unit count |
| Same owner, another location | Add its address in the same log: it's pinned, counts as its own enrollment, and stays off today's route and the map's enrolled count |
| After enrolling | "Called it in" (Duke) and "In my tracker" (Itron) are separate. Today lists enrollments not in the tracker until they are, even when an install date skipped Submitted |
| Chain or local | Brand stores are tagged owner-operated, corporate, or ask-who-owns-it. "Local only" keeps owner-operated brands. Add business asks "Kind of business" and "Who owns it" as two dropdowns |
| Working the list | Beacons (default): work the strip around each stop, then the next. Route: hit exactly these. Switch it in Edit route |
| Accidental route | Edit route: take stops off, clear with Undo, and take back the businesses it added to your list |
| Type an address | Drops the pin and zooms straight to it |
| Driving left on | The tracker asks when miles and time don't add up, and offers Field from when you stopped moving |
| Stop for gas | Gas stop under the Driving timer, or tap Driving again: the drive clock keeps running, the stop is labeled on the day and in the export, and "Back on the road" offers to log the fill-up. Past 30 minutes it offers a break instead |
| Slow day, too much driving | Find a strip (map chip, or say "find a strip"): the nearest tight run of mostly local businesses open or usually open now; Go, Next strip, Route these |
| No posted hours | Open now falls back to what that kind of place usually keeps, and says "usually" |
| Navigating in Maps while Driving | The last GPS fix stays on the phone, so miles driven while FieldMind was in the background still count (as an estimate) |
| Pin on the street, Owner finds nothing | The property lookup checks 25 m around the pin and picks the parcel matching the address, or labels the nearest one |
| New rep taps Save too early | Save stays dimmed until the one needed answer is there (who you reached, why follow up, why not, the reason it is closed or ineligible, the enrollment basics). A tap marks the question "Needed" and scrolls to it. Ask-for, notes and install details fold under "More detail". The press-and-hold slide still logs in one move and records the detail as unknown |
| Add a business without an address | Save marks Street address "Needed" unless the stop has a map pin |
| Review the day | Visit log: any day, by outcome, then by reason |
| Teams | Plan in `docs/teams-and-managers.md` |
