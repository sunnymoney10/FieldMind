# Release guardrails: no slipping, no outdated builds

In December 2026 three "improvements" shipped that made the field app worse:

- The satellite turned pixelated. The coarse USGS layer was drawn over the sharp NC aerials.
- Business search started failing with "No answer". One area became up to nine requests, and OpenStreetMap's free servers refused them.
- Business pins lost their color by kind of business in a restraint pass.

None of these broke a test. Every one was visible on a rep's phone within a day. These rules exist so that doesn't happen again.

## 1. What reps already use is protected

- `tests/keep-features.test.cjs` lists the features reps depend on. It runs with `npm test` on every pull request and before every deploy. Examples: pin colors and name labels, sharp satellite with road and town names, one-request business search, Open now, Find a strip, Come back, the power check and Check with Duke, address search, workday and Days, payroll, and the enrollment flow.
- A change that removes, replaces or hides one of these must:
  - say so in the pull request, in plain words, under **Removes or changes**;
  - wait for the owner's explicit yes before merging.
- Only after that yes may the matching test be edited.
- "Cleaner", "restraint" and "fewer requests" are not reasons on their own. Simpler is good only when nothing the rep reads or does is lost.
- When a new feature proves itself in the field, add it to the list.

## 2. Outdated builds can't reach the live app

- Pull requests run an **up-to-date** check (`.github/workflows/ci.yml`). It fails when:
  - the branch is missing anything already on main. An old branch merged as-is can bring back what main already fixed. Merge the latest main into the branch, run the tests, then merge.
  - `sw.js` no longer carries the `fieldmind-shell-dev` placeholder. The deploy stamps the commit into it, so every release is new to phones and nobody bumps a number by hand (hand bumps collided between agents and let old copies back in).
- The deploy publishes only the current tip of main, and only if the commit stamped in the live app is an ancestor of it. An older run, a stale branch or a rewritten history can't overwrite a newer app.
- Owner setting, required for the above to hold: Settings → Pages → Source → **GitHub Actions**. The legacy "Deploy from a branch" build publishes the raw repo with no checks and no stamp.
- Open branches from other sessions (Claude or Codex) get the same checks. A branch that has sat while main moved must be brought up to date and retested before it can merge.
- Owner setting, recommended: in GitHub, open Settings → Branches → main. Mark **test** and **up-to-date** as required checks, and turn on "Require branches to be up to date before merging". Then no merge can skip them, by a person or an agent.

## 3. Before a change goes to main

1. Read `design-system/lessons.md`, and check what the screen does today on a phone. Screenshots from the owner win over assumptions.
2. Run `npm test`. That includes keep-features, security and policy.
3. Screenshot each visible change in light and dark at 390 and 820 px. For map changes, also check satellite at street zoom (17–19), where the sharp NC aerials must show.
4. For changes to network behavior (search, tiles, geocoding), count the requests one rep action makes. It must not go up without a reason, and it must stay within each service's rules (Nominatim 1/s through `nominatimFetch`).
5. In the PR description, list what is **added**, **changed** and **removed**. Anything removed waits for the owner.
6. Merge only with the owner's go-ahead. Afterward, confirm the live `sw.js` shows the new version.

## 4. When the field says it got worse

- Undo first, improve second. Find the commit, revert or fix the regression, and add a test or a keep-features line that would have caught it.
- Write the lesson in `design-system/lessons.md`. If a lesson recorded the change that turned out wrong, correct that lesson.
