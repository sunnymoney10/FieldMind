# Next session plan

Weekly credit is nearly used until Wednesday 3pm, so after the 8pm daily reset do only small, high-value items, in this order. Stop after any step if credit runs low; each step ships on its own.

## Tonight after 8pm (small)

1. **Phone check fixes.** Fix whatever the rep found checking the new map, the "Who owns it" sheet and the Sampson building-details link on the phone. Highest priority.
2. **Sign-in smoke test.** Once the Supabase Site URL, Redirect URL and `{{ .Token }}` email templates are set, send one code to a test inbox and confirm sign-in and sync work on the live site.
3. **Owner names on the card.** Where the county parcel owner is a person or LLC, show it on the business card itself (not only in the "Who owns it" sheet), with the NC SOS link. Public records, so show it plainly.

## After the Wednesday 3pm weekly reset (larger)

4. **Manager and owner names from public sources.** Pull officer and registered-agent names from NC SOS business records into research, with sources.
5. **More counties.** Add building-details links like Sampson's for the rep's other counties (Duplin, Cumberland, Johnston, Wayne, Harnett), after checking each county's records site.
6. **Permits.** When the Sampson records request comes back, load the permit list (mechanical, HVAC, new commercial) as public research. Owner and contractor names are public, so they can show on cards.
7. **Route polish.** Let the rep drag to reorder a planned route and see the total drive time.

## Rules to keep

- Duke and Itron internal data stays out. Public data is fine; don't strip it out of caution.
- Run `npm test` (and the Python tests for Python changes) before every push; push to `main` and `claude/charming-cori-57w4v3`.
