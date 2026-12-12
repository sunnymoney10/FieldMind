# FieldMind handoff for Claude Code (Dec 5, 2026)

## Repo and deploy
- GitHub `sunnymoney10/FieldMind` (public). One-file vanilla JS app: `index.html`. Tests: `tests/*.cjs` (harness `tests/harness.cjs`), run `npm test` (489 passing on Dec 9).
- Push to `main` → CI "Validate FieldMind" (npm test) → GitHub Pages: https://sunnymoney10.github.io/FieldMind/
- **Several Claude sessions push to this repo in parallel.** Before any change: `git fetch origin && git checkout -B work origin/main`. Before pushing: fetch again, rebase or merge onto `origin/main`, run `npm test`, and keep everything other sessions shipped. Never force-push, never reset `main`.
- Working style: "Do it, don't offer it." Ask only before deletions, irreversible steps, or when you need real data.

## Hard rules (public repo)
- No real prospect records, premise IDs, account numbers, MIMO lists or customer data. Ever. Test data is synthetic.
- Never write the tech's name or the real town, county or ZIP in code, tests or docs. Use Raleigh / Wake / 27601 / "Sampletown".
- Research sends only a business name and address. Imports never auto-approve prospects or clear suppression.
- Never show or store an owner's mailing address. No automated NC SOS searches (manual link only).
- No race-based targeting. A "Results by area" report is waiting on the owner's yes.
- Zero run cost only: free public sources, no API keys in the repo.

## What's built
- **Map:**
  - Apple-style UI.
  - Search icon.
  - Satellite (USGS + NC OneMap).
  - ZIP and town outlines.
  - Business finder (Overpass with mirrors) with filters: local only, energy-heavy, open now, skip rush, in DEP, LMI, not on my list, categories.
  - Duke Energy Progress territory layer.
  - HUD LMI tracts.
  - Tap-and-hold property card (NC OneMap parcels).
- **Enrollment lifecycle:** agreed → submitted → confirmed → install scheduled → installed → credit verified. Installs go to the calendar (.ics), print labels, recap by text or email, credit check.
- **Shopping-center sheet:** counts, each tenant's status (`tenantStatus`), Property owner, and "Other tenants here".
- **Duke outages:** public ArcGIS feed `Duke_Energy_Distribution_Outages_Public/FeatureServer/0`. Shown as a map layer, a warning card on a stop's overview (within ¾ mile), and a line on the property card.
- **Power provider:** NC Commerce `Electric_Utility_Service_Areas_V2` layers 3 (municipal) and 2 (co-op). Inside one, the card says "not a Duke customer". Data is from 2018, so it's approximate.
- **Paste a directory:** `parseDirectoryText`, reached from List → "Paste directory". It adds public businesses as `origin:"rep", source:"directory"`, skips duplicates, and pins each one automatically like every other stop (`placeAllStops`).
- **Data sources and credits** in Settings (`DATA_CREDITS`). The OSM credit also shows on satellite.

## Next up
- `docs/zero-cost-backlog.md` is the working list (#16 is waiting on the owner's yes).
- Live-site check of the outage layer, the property card's Power and Outage lines, and the center sheet.
- Ideas not started: an outage-aware route (skip stops with no power); a Census ZIP business-count option if the user supplies their own key, stored locally only.

## Testing tips
- Local: `python3 -m http.server 8765` plus Playwright. The app's globals (`S`, `UI`, functions) can be reached from `page.evaluate`.
