# Hisaab progress

This file records verified status only. The detailed phase sequence and release gates are in [PRODUCTION_PLAN.md](./PRODUCTION_PLAN.md).

## Current status

**Not production-ready yet.** The app has an MVP frontend, Vercel API handlers, Supabase Auth/data integration, and mocked automated tests. Live Supabase, deployment, load, and backup-restore checks are still outstanding.

## Verified in this work

- Added the production-readiness plan and its verify-before-continuing gates.
- Added design-system documentation and repository instructions.
- Extracted the visual source files: `design-system/tokens.js` and `design-system/components.css`.
- Automated test result: `npm test` passed (17/17).
- Browser check confirmed the extracted stylesheet loaded, the welcome screen rendered, and reduced-motion styling remained available.

## Remaining release blockers

- No live Supabase project/environment is configured in this workspace.
- No Git remote or Vercel project is connected here.
- Live Auth, RLS, migration, sync, backup restoration, browser accessibility, and load testing have not been verified.
- The existing cloud JSON snapshot has a 1 MB limit and needs a tested migration path before it is treated as a long-term storage model.

## Next phase

Expand behavior-parity and browser coverage across people, entries, accounts, spending, authentication, and sync before beginning the incremental frontend modularization described in `PRODUCTION_PLAN.md`. Do not start a data migration until a backup/restore path and staging project are available.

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
