# Compliance review · December 9, 2026

What was checked, what was fixed, and what only the owner can do. This is an engineering review against published rules and recent enforcement, not legal advice. Have a lawyer read the Privacy Policy and Terms before inviting reps.

FieldMind ships as a web app (GitHub Pages, installable to the Home Screen) and as an app inside Claude. It is not in the App Store, so Apple's App Review Guidelines don't bind it today. They are used here as the bar because they are the strictest current, published rules for apps that handle personal data and AI, and because they apply the moment FieldMind is wrapped for the App Store.

## What the 2026 record says about AI-built apps

| Source | What happened | What it means for FieldMind |
|---|---|---|
| Apple, Guideline 2.5.2 (March 2026) | Apple blocked updates to vibe-coding builders (Replit, Vibecode) for running code that changes the app after review. Apple said it has no rule against vibe coding as such. | Doesn't apply: FieldMind downloads no code that changes what it does. The one outside script (Leaflet fallback) is now locked to the exact audited release. |
| Apple, Guidelines 2.1, 4.2, 4.3, 5.1.1 | The usual reasons AI-built apps get rejected: incomplete, too thin (a website in a wrapper), copycat, privacy. | If wrapped: FieldMind works offline, uses location and has a real workflow. Review notes should say so. |
| Apple, Guideline 5.1.2(i) (November 13, 2025) | Apps must say what personal data goes to a third-party AI, to whom, and get permission first. A privacy-policy paragraph alone has been rejected. | **Fixed:** in-app consent before any research request goes to Claude (below). |
| Apple, Guideline 5.1.1(v) | Apps with sign-up must offer account deletion inside the app; deactivation isn't enough. | Already met: Settings → Backup and data → Delete account removes the sign-in and, by cascade, every synced row. |
| Tea app breach and class actions | An app built by a founder who doesn't code left a cloud bucket open; about 72,000 images, including IDs, leaked. Class actions followed in California. | The database is designed correctly (row-level security on every table, anonymous access revoked). **Owner must confirm the live project matches** (below). |
| RedAccess / WIRED scan of vibe-coded apps | More than 5,000 apps built with AI tools had essentially no authentication; close to 2,000 exposed personal or corporate data. | Same check as above. No secrets in the repo (scanned); the key in the page is Supabase's publishable key, which is meant to be public when row-level security is on. |
| FTC, "AI washing" (Operation AI Comply and 2026 cases) | The FTC's AI focus is overstated AI claims, plus data security under Section 5. | Describe AI accurately: the research engine is rule-based (`model: none`); AI is used only when the rep hands research to Claude. Keep marketing to what's true. |
| ADA / WCAG lawsuits | Web accessibility suits continue at record pace; courts use WCAG 2.1 AA as the benchmark, and 2.2 AA is the safer target. DOJ's Title II deadline (governments) moved to April 2027. | **Fixed:** zero automated WCAG 2.2 AA violations on 11 screens in light and dark. |

## Fixed in this pass

1. **AI consent (Apple 5.1.2(i)).** The first time a rep sends research to Claude, a dialog says what's sent (business names and addresses only), to whom (Claude, an AI assistant made by Anthropic), that AI can be wrong, and asks Allow or Not now. Nothing leaves before the answer. The choice is remembered and can be withdrawn in Settings → Research with Claude. Covered by `tests/compliance.browser.test.cjs`.
2. **Undisclosed recipient removed.** The nearby-business lookup also went to an Overpass mirror run by Mail.ru (VK, Russia), which the policy didn't name. Removed. The two remaining community mirrors are now named in the policy.
3. **Third-party code locked down.** If the bundled map library fails to load, the CDN copy from unpkg.com now carries Subresource Integrity hashes; the browser runs it only if it is byte-for-byte the `leaflet@1.9.4` release (hashes taken from the published npm package; the code matches the audited vendored copy).
4. **Accessibility (WCAG 2.2 AA).** Contrast fixed on outcome buttons (separate colors for light and dark, all at least 4.5:1), status pills (text color chosen by contrast with the fill), link buttons, and the knock card's links in dark mode. Invalid ARIA fixed on the Today page switcher and the record's section buttons. The mic button's spoken name now includes its visible label.
5. **Privacy Policy matches what the app does.** Added: running inside Claude (data in Claude's storage), Overpass mirrors, Esri ArcGIS layers and what each receives, PNNL territories (utility name only), the integrity-checked unpkg fallback, and the AI consent. Terms section 6 now says some research is done by AI. Both documents are version 2026-12-09, so signed-in reps are asked to review them.
6. **Drift guard.** A test fails if `index.html` gains an outside host that the Privacy Policy doesn't name.

## Owner actions before inviting reps

1. **Fill the placeholders** in `privacy.html` and `terms.html`: publisher's full name, privacy contact email, and governing-law state. A policy with `[privacy contact email]` in it isn't a working policy.
2. ~~Confirm the live database is locked.~~ **Done December 9** with the page's public key, as an attacker would: all three tables refuse anonymous reads ("permission denied"), the delete-account function refuses anonymous calls, there are no storage buckets, the schema listing needs the secret key, and sign-up requires email confirmation (email is the only provider). Still worth a look: Supabase → Advisors → Security.
3. **Duke Energy.** Draft message in `docs/archive/owner-requests-2026-12-09.md`. The app says it is independent of Duke, and shows Duke's program terms, outage map and name. Confirm with your employer or Duke that reps may use an independent tool for this work, and that program wording is current. Trademark use should stay descriptive, never Duke's logo or a look that suggests Duke made it.
4. **Lawyer review** (draft request in `docs/archive/owner-requests-2026-12-09.md`) of the Privacy Policy and Terms, especially the $100 liability cap and the governing-law choice.
5. **If FieldMind goes to the App Store:** fill the privacy "nutrition label" from the Privacy Policy, state the Claude handoff and the consent in App Review notes, and keep in-app account deletion visible.
6. **At team scale:** the app geocodes through OpenStreetMap's free Nominatim at one request per 1.1 seconds, which fits one rep's list. Hundreds of reps importing lists would break its usage policy; use a paid or self-hosted geocoder then.

## How this was checked

- axe-core 4 (WCAG 2.0/2.1/2.2 A and AA rules) on Map, Today, Stops, You, knock card, record, Settings (with the AI section), Import, Add business and the consent dialog, in light and dark at iPhone size.
- Outside hosts listed from `index.html` and matched to the policy; secrets scan over the whole repo (API keys, tokens, private keys, service-role keys): none.
- Supabase migration read: row-level security on all three tables, `anon` revoked, deletion cascades. Live project probed anonymously: locked (see owner action 2).
- `npm test`: 332 of 332 pass, including the new compliance tests.

## Sources

- Apple, App Review: [5.1.1(v) Account deletion](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion), [Offering account deletion in your app](https://developer.apple.com/support/offering-account-deletion-in-your-app)
- Third-party AI rule, November 2025: [TechCrunch](https://techcrunch.com/2025/11/13/apples-new-app-review-guidelines-clamp-down-on-apps-sharing-personal-data-with-third-party-ai), [Apple Developer Forums 5.1.2(i) rejection](https://developer.apple.com/forums/thread/815109)
- Vibe-coding apps and 2.5.2: [Adalo](https://www.adalo.com/posts/apple-app-store-vibe-coding-guideline-2-5-2/), [Modall](https://modall.ca/blog/apple-rejecting-vibe-coded-apps)
- Breaches and exposure: [vibe-coded apps exposing data (PPC Land)](https://ppc.land/vibe-coded-apps-are-exposing-corporate-and-personal-data-to-the-open-web/), [RedAccess 380,000-app scan](https://vibegraveyard.ai/story/redaccess-vibe-coded-apps-380k-data-exposure-study/)
- FTC: [Operation AI Comply two years later (Holland & Knight)](https://www.hklaw.com/en/insights/publications/2026/08/operation-ai-comply-2-years-later-continued-enforcement)
- Accessibility: [ADA lawsuit tracker 2026](https://accessibility.build/research/accessibility-lawsuits), [Title II deadline moved to April 2027](https://seemeplease.com/knowledge/blog/us-digital-accessibility-laws)

Several of these are secondary reports; the Tea app's user count and breach dates differ between sources. Check Apple's current guideline text and the court dockets before relying on a detail.
