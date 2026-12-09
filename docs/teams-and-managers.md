# Teams, regions and manager accounts: plan

Status: proposal, not built. Today every sign-in sees only its own rows (`docs/accounts.md`). This plan adds managers without changing that default for reps.

## Who's who

| Role | Sees | Can change |
|---|---|---|
| Rep | Own stops, visits, routes, enrollments. Teammates' pins and knocks when the rep turns that layer on. | Own records only. |
| Team lead (group manager) | Everyone on their team: pins, knocks, enrollments, tracker status, workday totals. | Assign stops or a beacon list to a rep. Nothing in a rep's visit log. |
| Regional manager | Every team in their region, one team, or one person. | Same as a team lead, across the region. Create teams and move reps between them. |
| Project admin | Every region in a project (for example Duke EnergyWise Business, North Carolina). Can switch to another project they belong to. | Create regions and projects, invite managers, set roles. |

One person can hold different roles in different projects, for example a rep in one project and a team lead in another. The app shows a project and scope picker only to people with more than one.

## What managers see

- **Map:** team pins colored by status, with a "Whose" filter (me, a person, my team, a team, the region). Knocks today show as small dots, so two reps don't knock the same strip.
- **Board:** today, this week or this month by person. Doors, decision-maker contacts, enrollments, BYOK, units, called in, and in the tracker (Itron). The "not in tracker" count is the column a lead chases.
- **Person view:** one rep's day as the rep sees it (visit log, route, workday tracker), read-only.

## What stays private

- No live location. The tracker's miles and the "at the door" check (a distance, never coordinates) are what a manager sees. Live team location would be a separate opt-in, and it isn't in this plan.
- Field notes are shared with the team by default. A rep can mark a note private (for example personal reminders).
- The data boundary doesn't change: no account, premise or meter numbers, no usage or rates, and no list contacts, for anyone at any level (`docs/data-boundary.md`). A manager's view is built from the same rows the rep syncs.

## Rep-side filter: teammates' pins

Under the map's layers there's a "Team" switch, off by default. Turned on, it shows:
- teammates' stops (hollow pins, in the teammate's initials color);
- teammates' knocks from the last 30 days, with the outcome and how long ago;
- whether a teammate has it on their route today.

Tapping a teammate's pin shows the outcome and when. It never opens their record to edit.

## Schema sketch (Supabase)

```
projects(id, name)
regions(id, project_id, name)
teams(id, region_id, name)
memberships(user_id, project_id, role check in ('rep','team_lead','regional_manager','project_admin'),
            region_id null, team_id null)           -- scope of the role
workspace_items(... existing ..., project_id, team_id, private bool default false)
```

Row-level security, using a `security definer` function `can_see(owner uuid, project uuid, team uuid)`:
- the owner always;
- a team lead whose membership has the same `team_id`;
- a regional manager whose region contains that team;
- a project admin of that project.

Writes stay owner-only, except assignments: a new `assignments(id, project_id, to_user, item_key, by_user, at)` table that leads write and reps read. The identifier guard (`no_utility_identifiers`) covers the new tables too. Manager dashboards read a view that aggregates visits per person and day, so the board doesn't pull every row.

## Build order

1. Memberships and invites. A project admin invites by email with a role and scope.
2. RLS with `can_see`, plus tests in the existing fake-Supabase harness (a lead sees the team and not another team; a rep sees only themself, plus team pins when shared).
3. Rep "Team" layer on the map (read-only).
4. Manager board and person view.
5. Assignments (lead → rep beacon lists).

## Questions for you

1. Under a regional manager, is a "group" the same as a team (one lead, several reps), or is there another level between them?
2. Should reps see teammates' knocks by default, or only when they turn the layer on?
3. Should managers see field notes, or only outcomes and counts?
4. Who invites reps: you as project admin, or each team lead?
5. Does a manager ever log visits themself (ride-alongs)? If so, they're also a rep in that project.
