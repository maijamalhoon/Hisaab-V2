# Hisaab progress

This file records verified status only. The detailed phase sequence and release gates are in [PRODUCTION_PLAN.md](./PRODUCTION_PLAN.md).

## Current status

**Not production-ready yet.** A first hosted version is live for the owner’s own testing. Hosted Auth flows, email delivery, staging acceptance and release gates remain open. The repository is published at [Hisaab-V2](https://github.com/maijamalhoon/Hisaab-V2).

## Part 1: writing money down in one gesture — 1 January 2027 (not live)

- Built on `feature/note-phenko`: thrown notes on the home screen, one plain line, income (`inc`), savings accounts (`gullak`), names and amounts on the seesaw, a first-note hint, adding a person without money, and larger small print and touch targets. See `DESIGN.md`.
- No migration. Income travels in the cloud metadata and `gullak` inside the account record, both of which the hosted functions already store unchanged by their source. This was read from the SQL, not exercised against the hosted project.
- `npm test`: 37 legacy/API/design and 82 typed app checks pass; type check and build pass.
- Rendered from a Vercel preview at 390x844, 390x664, 360x640 and 1440x860 with sample data, and an empty device at 390x664: no horizontal overflow. Dark theme seen at 390x844. Drag and two-tap entry, one line, reason sheet, new person, pocket correction, income, savings and undo were used there.
- Not checked: a real phone, sound, screen readers, Safari or Firefox, and cloud saving of income from a signed-in account.

## Hosted account and automatic cloud saving — 1 January 2027

- Hosted signup works: the owner’s account was created, its email confirmed and its session verified through the Vercel API against the hosted project.
- Hosted database check with two synthetic users inside one transaction that was rolled back: save and re-save returned revisions 1 and 2, the record set came back identical, a stale save was refused, the second user saw no rows, a forged owner was refused by RLS, and anonymous reads were denied. No synthetic rows remain.
- Signing in now turns cloud saving on by itself (see README, Data safety). Connected devices also catch up when opened.
- `npm test` typed checks: 49 pass, with new coverage for first sign-in, a blank new device, a blank cloud copy, two different sets, a second account on the same device and catching up.
- Two simulated phones on one account exchanged records both ways in Chromium, including edits made offline, using the real API handlers and a stand-in for Supabase.
- Not checked: cloud saving from a real phone through the hosted API, hosted password recovery, and email to people outside the Supabase team.

## First hosted version and playful redesign — 1 January 2027

- Vercel project `hisaab-v2` deploys `main`. The first production deployment built and answers at https://hisaab-v2-five.vercel.app; `/api/config` reports Supabase configured and account deletion off (no service-role key is set). `APP_URL` is set for production.
- Migration `20270101112940_lock_rls_auto_enable` removed API access to `public.rls_auto_enable()` on the hosted project. The `ensure_rls` event trigger is still enabled and the hosted security advisor now reports no findings.
- Built the playful layer described in `DESIGN.md`: playground seesaw with real people, pockets, payback path, spending bars, tap-first record form, settled celebration and a playable landing page.
- `npm test`: 37 legacy/API/design and 43 typed app checks pass; build, generated-worker and format checks pass.
- Rendered in Chromium at 320, 390 and 1440 px, light and dark, day and night sky, with an empty device, ten people, long names and amounts up to Rs 46,73,427.93: no horizontal overflow or console errors. Reduced motion leaves no running animation. A rider works from the keyboard and keeps focus. An offline reload of the built app works in Chromium.
- Not checked: real phones, Safari or Firefox, screen readers, and the hosted signup, confirmation, recovery and sync flows.

## Verified in this work

- Added project-scoped Supabase MCP for `ewthbptoecknoyzfuzra`, completed OAuth, and linked the local Supabase CLI to the Hisaab project.
- Confirmed the hosted project had no public tables or recorded Hisaab migrations. Applied the two committed migrations after a dry-run; then verified both migration versions, seven public Hisaab tables with RLS enabled, and owner policies using `auth.uid()`. No app records were imported.
- `npm run test:database`: **8/8** real local normalized-database checks passed. `npm run test:migrations`: fresh and existing migration checks passed using disposable local databases.
- The hosted Supabase advisor still reports a pre-existing warning for `public.rls_auto_enable()` because it is a `SECURITY DEFINER` event-trigger function executable by `anon` and `authenticated`. Its body enables RLS on new public tables and its search path is restricted. It was not changed; review this warning before public release.

- Added the production-readiness plan and its verify-before-continuing gates.
- Added design-system documentation and repository instructions.
- Extracted the visual source files: `design-system/tokens.js` and `design-system/components.css`.
- Automated test result: `npm test` passed (17/17).
- Browser check confirmed the extracted stylesheet loaded, the welcome screen rendered, and reduced-motion styling remained available.

## Remaining release blockers

- Hosted password recovery has not been tested. Supabase’s built-in email reaches only the project team, so public signup needs an email service.
- There is no separate staging environment. Staging acceptance, browser/device accessibility, PWA installation/update/offline behavior, backup/restore and launch-load checks remain required.
- Normalized records now have a verified local import/rollback path. The compatibility sync transport still has a 1 MB API limit and is not a proven large-ledger sync model.

## Next phase

Complete the browser/device checklist in `docs/local-acceptance.md`, review the hosted Supabase advisor warning, then add a dedicated staging environment and complete the hosted release gates. Do not import or transform user data without staged backup/restore evidence.

## Redesign phase 0 — verified 18 December 2026

- Preserved the original source in Git commit `ef3bffb`, tag `prototype-baseline`. No remote or deployment was configured.
- Added non-destructive backup validation and a recovery screen. Malformed or partially invalid saved records remain untouched.
- Local write failures stop success feedback and restore the last durable state; form drafts stay open.
- Accounts-only devices now require an explicit cloud-copy decision.
- Demo mode operates in memory and cannot overwrite real records or sync sample changes.
- Restore validates/reviews first, preserves the previous bytes, and pauses sync. Device clear preserves a previous copy and leaves the cloud copy unchanged. Forgotten-PIN help no longer deletes finance data; actual PIN reset remains unavailable pending verified recovery.
- Added synthetic backup/finance fixtures and documented the existing format in `docs/data-format.md`.
- `npm test`: 28/28 passed. The suite still uses mocked API requests and simulated DOM checks.
- Local browser checks: sample mode disappears on reload; synthetic JSON restore review and reload work; the restored account total is Rs 29,676.05; a downloaded backup contains 2 people, 5 entries, 2 accounts, 1 transfer and 1 spending record; a previous device copy is available.
- OS metadata files are ignored and removed from tracking; no user data, credentials or test downloads are staged.

The next approved checkpoint is the responsive design specification and interactive sample preview. Broad frontend migration follows its visual review. Live security, PWA and release gates remain open.

## Mobile redesign — verified local checkpoint

- Built the typed frontend in `frontend/`, retaining the original reference app and its baseline Git tag. Screens, shared controls, finance rules and persistence/network adapters are separated. Strict type checking and formatting are configured.
- Added an interactive landing page and signup/sign-in, confirmation, recovery and password-update states. Updated navigation to **Overview, People, Add, Accounts, Spending** following the user’s correction. Overview summarizes receivables/payables, account balances and spending; People stays focused on people.
- Preserved seeded characters and the seesaw. Added tap flips/happy expressions, navigation/page feedback, scroll reveals, a repayment celebration with Undo, optional local synthesized sounds and optional haptics. Audio quality and actual-phone vibration are not verified.
- Added a manifest, generated icons, bundled service worker, draft-aware update prompt and installation guidance. Compressed the licensed variable font from 408,496-byte TTF to 205,224-byte WOFF2. Actual installation, offline reload and update recovery remain unverified.
- Shared text roles now pass 4.5:1 on background/card/soft surfaces in both themes; purple illustration/chart color remains distinct from text purple.
- Added durable typed storage using the existing key/format. Startup does not rewrite records. Tests cover invalid bytes, failed writes/draft retry, previous copies, multi-tab protection, demo isolation, exact repayments and CSV safety.
- Added normalized owner-scoped records with RLS, composite ownership references, exact paisa and full source JSON/order preservation. The legacy table/API remain intact. Local SQL backup is ignored; no user/cloud data was migrated.
- Actual local Supabase (`hisaab_local`, API 55431/DB 55432) passed **15 Auth/API checks**, **8 normalized-database checks**, and **2 fresh/existing migration checks**. The migration checks use disposable databases with a minimal Auth contract; the integration checks use real local Auth/Postgres. Synthetic test users were cleaned up. Another project’s containers were left alone.
- Verified opt-in sync copy review, rejected/stale saves, account switching safeguards, restoration pausing sync, session refresh and preservation before replacement in automated behavior tests. The new API also passed actual local owner/privacy/conflict checks.
- Account deletion reauthenticates the verified owner, revokes sessions, requires UI backup acknowledgement/typed confirmation, and preserves device records. Local API tests confirm a spoofed owner is ignored and wrong credentials cannot delete an account. The privileged key stays server-side.
- `npm test`: **69/69 passed** (37 legacy/API/design checks, 32 typed app checks). `npm run build` passed, including strict TypeScript and the PWA build. Generated-worker/client-key checks passed for 12 cached assets. New source formatting passed. Dependency audit reported zero known vulnerabilities.
- Earlier actual browser reviews observed the landing page, light/dark themes, phone/desktop layouts, character reactions, partial/full repayment and Undo, separate Overview/People navigation, and Escape returning focus. Browser access became unavailable before the final pass after later auth/sync/contrast refinements. Do not treat the earlier screenshots or generated-worker tests as final PWA/device acceptance.

Remaining local checks and exact test scope: [docs/local-acceptance.md](./docs/local-acceptance.md). Hosted release gates are unchanged.
