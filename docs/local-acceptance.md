# Local acceptance record

This distinguishes actual integration evidence from simulated tests. It does not authorize a hosted release.

## Verified

| Area | Evidence |
| --- | --- |
| Original identity | Seeded avatar SVGs match the preserved prototype byte for byte; Bricolage Grotesque is self-hosted with its license. |
| Finance compatibility | Representative records reconcile to Rs 612.84 owed by person 1, Rs 400 owed to person 2, and Rs 29,676.05 across accounts. Transfers do not count as spending. |
| Device durability | Tests cover malformed bytes, rejected saves, another tab changing records, exact previous-copy preservation, replacement failure, demo isolation and draft retry. |
| Auth/API | `npm run test:local`: 15 real local checks, including signup confirmation through the local mail inbox, sign-in, token refresh, password recovery, owner isolation, revision conflicts and reauthenticated owner-only deletion. Disposable synthetic users are removed. |
| Normalized database | `npm run test:database`: 8 real checks for lossless/idempotent import, source order/unknown fields, counts, integer balances, RLS on every new table, anonymous/cross-owner denial, transactional rollback, concurrent saves and restoration through the legacy API. |
| Migration application | `npm run test:migrations`: fresh and populated disposable databases pass. These use a minimal Auth schema contract; the separate integration suites use the real running Supabase services. |
| Database advisors | Local Supabase security/performance advisors reported no issues at warning level. No hosted project was checked. |
| PWA build contract | Manifest, 192/512 icons, generated precache asset existence, self-hosted font, navigation fallback and API exclusion pass. No local environment keys are present in the client bundle. This does not prove browser installation or offline reload. |
| Dependency audit | Package installation/audit reported zero known vulnerabilities after replacing the vulnerable transitive build glob dependency with a patched override. This is not a security audit of the product. |
| Contrast | The normal ink, muted, financial direction and accent text tokens meet 4.5:1 on background, card and soft surfaces in both themes. Illustration purple remains separate from accent text. |

The earlier browser review observed the rendered landing page, mobile Overview/People navigation, accounts, spending, auth layouts, light/dark themes, a character’s happy tap reaction, partial/full repayment and Undo, and Escape returning focus from the Add dialog. Desktop and phone views were inspected. Later auth/sync wiring, final contrast refinements and the latest build still need a repeat browser pass.

## Required before the local checkpoint closes

Browser access became unavailable in the chat before the final pass. Resume these checks on the built app at `http://127.0.0.1:4173` (`npm run preview`), and use port 5173 for actual local API flows.

1. Inspect 320, 390, 768 and 1440 CSS-pixel widths with long names and large/decimal amounts. Verify every bottom destination, keyboard-open forms, safe-area spacing and no horizontal overflow.
2. Exercise add/edit/delete/Undo for entries, repayments, transfers, spending, people and accounts. Check empty filters, the last matching person, failed writes and rejected cloud saves. Confirm no duplicate write on rapid taps.
3. Verify signup → email confirmation → sign-in, recovery, session renewal and sign-out through rendered screens. Check wrong/expired links and keep device records after sign-out/deletion.
4. Use two synthetic accounts/devices to review differing copies. Recheck stale choices, restoration while sync is pending, account switching, offline changes and reconnect. Reconcile counts and balances after each decision.
5. Load the built app, confirm its worker is controlling it, save synthetic records, stop only the Hisaab preview server, reload and edit. Restart the server and verify persistence. Do not stop any unrelated Docker project or erase existing device records.
6. Install on Android Chrome and iPhone Safari. Check standalone launch and app icons. Check sound at the user’s existing volume and haptics only where supported. Sound recording was unavailable to the assistant; audible quality is not verified.
7. Open a dirty draft, introduce a new build, and verify the update prompt waits for the draft. Confirm failed/partial updates keep a working version and records.
8. Check keyboard navigation, native dialog focus/return, a screen reader, 200% text zoom and reduced motion. Reduced motion must bypass flips, travel, reveals and sparkles; values and actions remain available.

After those pass, record the observations in `PROGRESS.md`. Hosted staging, release load, email delivery, monitoring, rate/abuse controls, and backup/restore gates in `PRODUCTION_PLAN.md` still follow afterward.
