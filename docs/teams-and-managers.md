# Teams, regions and manager accounts: plan

Status: proposal, not built. Today every sign-in sees only its own rows (`docs/accounts.md`). This plan adds an admin (manager) login without changing that default for reps. Building it means new database tables and row-level security in Supabase, which is a migration and a production change: it waits for the go-ahead.

## How the team works today (December 9)

- One manager. Four reps, each in a region: Raleigh (Duke Energy Progress), South Carolina (Duke Energy Carolinas), Duke Energy Indiana, and a fourth region to confirm. More reps and regions are planned.
- The manager tracks the team in Excel sheets, alongside the Itron tracker.
- The builder (you) needs to see everything.
- Team leads and regional managers aren't needed yet. The schema keeps room for them, so adding them later is a setting, not a rebuild.

## Roles

| Role | Who | Sees | Can change |
|---|---|---|---|
| Owner | The builder | Everything in every project, including settings and the audit log. | Everything an admin can, plus create projects and admins. |
| Admin | The manager | Every rep and region in the project: pins, knocks, visits, enrollments, tracker status, workday totals. | Invite and remove reps, set a rep's region, assign stops or beacon lists, fix a mistaken entry (logged, with who and when). Their own integration keys. |
| Rep | Field reps | Own stops, visits, routes, enrollments. Teammates' pins and knocks when the rep turns that layer on. | Own records only. |

One person can hold different roles in different projects. The app shows a project picker only to people with more than one.

Regions are a label on a rep, not a wall: an admin sees all of them, and a rep sees their own work plus the team layer if they turn it on.

## What the admin gets (replacing the Excel sheets)

- **Board:** today, this week or this month, by rep and by region. Doors, decision-maker contacts, enrollments, BYOK, units, installs by window, called in, and in the tracker. The "not in tracker yet" count is the column a manager chases.
- **Installs:** every scheduled install by date and window (8–11, 11–2, 2–5), so two installs don't land in one window for the same tech.
- **Map:** everyone's pins colored by status, with a "Whose" filter (a rep, a region, everyone).
- **Person view:** one rep's day as they see it, read-only.
- **Export:** the board as a spreadsheet, so the Excel workflow keeps working during the switch.

## Integration keys (the manager's own)

- A key the manager enters (for an AI service or a spreadsheet connection) is stored server-side, encrypted, per project: a Supabase secret read only by a server function. It never sits in the browser, in synced rows, in exports or in logs.
- The page shows only that a key is set and when, never the key.
- **Itron and the Excel tracker: decision needed.** Itron data comes from Itron's internal systems, and the data rules keep that out of FieldMind. What can work without crossing that line:
  - FieldMind exports what it knows (business name, address, enrollment date, units, window, "in tracker" yes or no) for the manager to paste into the tracker.
  - A manager imports a sheet that has only business name, address and a status column. FieldMind matches on name and address and drops every other column, the same as a list import does today.
  - A live connection into Itron is out unless Duke or Itron approves it in writing.

## What stays private

- No live location. Managers see the tracker's miles and the "at the door" check (a distance, never coordinates).
- The data boundary doesn't change for anyone at any level: no account, premise or meter numbers, no usage or rates, no list contacts (`docs/data-boundary.md`).

## Rep-side filter: teammates' pins

Under the map's layers there's a "Team" switch, off by default. Turned on, it shows teammates' stops and their knocks, with the same last-knock filter reps already have (last 30 days, 30+, 60+, 90+, a year+, never). Tapping a teammate's pin shows the outcome and when. It never opens their record to edit.

## Schema sketch (Supabase)

```
projects(id, name)
regions(id, project_id, name, utility)          -- e.g. 'DEP', 'DEC', 'Duke Energy Indiana'
memberships(user_id, project_id, role check in ('owner','admin','rep'), region_id null)
workspace_items(... existing ..., project_id, private bool default false)
assignments(id, project_id, to_user, item_key, by_user, at)
project_secrets -- server-only, never selectable by clients
audit_log(id, project_id, actor, action, item_key, at)
```

Row-level security through a `security definer` function `can_see(owner, project)`: the owner of the row; an admin or owner of that project. Writes stay owner-only, except assignments (admins write, reps read) and admin corrections, which go through a server function that writes `audit_log`. The identifier guard (`no_utility_identifiers`) covers the new tables. `team_lead` and `regional_manager` can be added to the role check later without moving data.

## Build order

1. Memberships, invites and the owner/admin/rep check (owner invites the admin; the admin invites reps).
2. RLS with `can_see`, with tests in the fake-Supabase harness: an admin sees every rep, a rep sees only themself, plus team pins when shared.
3. Admin board, installs by window, and the board export.
4. Rep "Team" layer on the map.
5. Assignments, then server-held integration keys.

## Still to answer

1. Where is the fourth rep?
2. Should a rep see teammates' knocks by default, or only when they turn the layer on?
3. Should the admin see field notes, or only outcomes and counts?
4. Does the manager ever log visits on a ride-along? If so, they also get a rep role.
5. What are the column headings in the manager's sheets? Only the headings, not the rows, so the export can match them.

## Personal folder stays personal

A rep's Personal folder (pay, take-home, job costs) is never visible to an admin or owner, and never in a team export. On the phone it sits in its own folder off the You tab, with amounts blurred until the rep taps Show amounts and blurred again when the app goes to the background. When sync ships, it is stored only under the rep's own account (row-level security), never in shared team tables.
