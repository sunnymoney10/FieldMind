# The route skip rule: miles against thermostats

*Dec 10 2026. Asked by the rep: "skipping a church because it adds 5 miles may not be smart, because that church can provide 2-15 devices… and it's important that it's open; if it's not open it doesn't even matter."*

## What the old rule did

`pruneDetours` dropped, one at a time, the stop that added the most road miles to the planned order, while that stop added more than the "Skip stops adding over (mi)" setting (default 4). Nothing else was weighed.

## What it got wrong, on the route

1. **Distance was the only test.** A church 5 miles out (2–15 thermostats) was dropped exactly like a one-unit nail salon 5 miles out. The rule could quietly cut the stops most likely to move the numbers.
2. **Hours were not checked against arrival.** The candidate filter drops places closed all day or already past closing, but a stop that closes at 3 PM could sit 12th on a route you'd reach at 4:10 PM. It counted as a stop, and as potential, when it was a closed door.
3. **No reason per stop.** The route said "left off 3 not worth the drive (+14 mi)" and nothing else. You couldn't see which stops, how far each one was, or what each one might have held.
4. **Skips weren't saved.** `saveRoute` kept the stops but not the skips, so after a reload "Add back" had nothing to add back.
5. **Counts can run high.** Pruning runs on up to 60 candidates before the day is fitted to your hours, so a stop that the day would have cut for time anyway can still count as "left off for the drive". (Still true. See "Still open".)
6. **Add back ignores hours and the day's length.** It puts the skipped stops back and re-orders by distance only, so the route can run longer than the day. (Still true. Add back is your call, made knowingly.)

## What made the code confusing

- The default of 4 lived in two places (`pruneDetours` and the Settings field). Now it's in `detourMiles()`.
- A detour is measured against the stop's neighbors **in the order given**. On a well-planned order that's right. On a zig-zag order, a nearby stop next to a far one looks like a detour too. Planned routes go through `planRoute` or `planTimedRoute` first, so this only bites when someone calls `pruneDetours` on a hand-made order (the new test does it the right way).
- The setting says "miles", and those are road miles (straight line × 1.3), the same as the fuel line.
- `skipped` was a list of ids, and `skipMi` was a sum of each stop's detour at the moment it was removed, not "miles saved against the first route". That's close, but not exact.
- The goal-hit nudge (`goalNudge`) uses the same rule, so any change here changes the nudge too. That's intended.

## The new rule

- **Skip for distance only when both are true:** the stop adds more than *X* road miles (the setting, default 4) **and** it may hold fewer than 3 thermostats (`BIG_STOP`).
- **What a stop may hold** (`devicePotential`), from the best evidence there is:
  1. The rep's own count on site (equipment, "Thermostats").
  2. The research estimate (inferred, a low and high).
  3. A rough guess by type: church 2–15 (the rep's figure), community or rec center 2–6. Marked "guessed by type".
  4. Otherwise not known. A not-known stop can still be skipped for distance, as before, and its line says "thermostats not known".
  Device data from a list is never used (data boundary).
  The high end decides: a church that may hold 15 stays.
- **Closed when you'd get there: always left off** (`fitDay` with a start time). It walks the route in order with your pace. A stop whose known closing time comes before you'd finish at the door is left off. So is one that isn't open yet and won't open within 30 minutes. One opening within 30 minutes is waited for. Unknown hours fit anywhere. Go-backs and installs always stay. Before 9 AM a route plans from 9; after the day ends there's no arrival time to check.
- **Closed doors never count as potential.** "Left on the table" adds up only the stops skipped for distance.
- **Every skip shows why** in the route sheet, under "Why each was left off": "Adds 7.2 mi · thermostats not known", "Adds 9.4 mi · 1 thermostat counted", "Closes 3:00 PM · you'd get there about 4:10 PM". The skips are saved with the day's route.

## Still open

- Item 5 above: count distance skips only among stops the day would have reached.
- Type guesses beyond churches and community centers need the rep's numbers, not ours.
- The 3-thermostat line and the 30-minute wait are constants, not settings. Move them to Settings only if a rep asks.
