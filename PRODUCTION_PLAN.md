# Hisaab production-readiness plan

## Goal and scope

Prepare Hisaab for a safe public launch as a mobile-first personal finance app for tracking money owed, accounts, transfers, and spending. Preserve its friendly visual identity, offline-friendly behavior, and existing user data.

The approved redesign also includes a premium interactive landing page, complete email/password authentication screens, optional character sounds/haptics, and an installable PWA. Mobile is the first priority. Overview, People, Accounts and Spending are separate destinations. Keep labels short and preserve the original characters, seesaw and typography. Complete and verify local work before live Supabase integration, GitHub remote setup or Vercel deployment.

This plan does not add shops, shared ledgers, or multi-user collaboration. It does not claim a specific capacity or scale limit until load testing has been run against the intended Supabase and Vercel projects.

## Architecture decisions

- Keep Vercel as the web and API host, Supabase Auth and Postgres as the cloud platform, and GitHub as the source and CI system.
- Keep each user's data private and scoped by their authenticated Supabase identity. Enforce access in Postgres RLS as well as in API validation. Never expose a service-role key to the browser.
- Keep local data usable when a user is offline. Cloud sync remains opt-in until sync and recovery behavior have been verified against a real staging project.
- Extract the visual tokens and component styles into `design-system/` first. Migrate the current single-file frontend incrementally toward Vite, TypeScript, and reusable UI components only after behavior-parity tests are in place; do not replace the app in one unverified rewrite.
- Replace the single JSON snapshot as a long-term storage model with normalized, user-owned records. Design and test a lossless import and rollback path before cutover.
- Treat an actual Vercel/Supabase staging deployment as a required release gate. Passing mocked tests alone is not production evidence.

## Phases and verification gates

### 0. Baseline and data safety

- Keep a clean copy of the current application and document the existing local-data and cloud-snapshot formats.
- Run the current automated tests and record the result.
- Verify that the export/backup path can preserve a representative local data set before any schema change.

**Gate:** Existing behavior and data formats are documented; baseline tests pass. Do not start a migration without a tested backup and restore path.

### 1. Editable design system and project guidance

- Keep design tokens in `design-system/tokens.js` and static UI/component styling in `design-system/components.css`.
- Document token, component, accessibility, and motion conventions in `DESIGN.md`.
- Add repository instructions in `AGENTS.md` and keep verified work and blockers in `PROGRESS.md`.
- Preserve the current app's visuals and behavior while extracting; avoid unrelated visual redesign during the structural change.

**Gate:** Tests pass, the HTML loads the extracted files, both themes still receive their tokens, and reduced-motion behavior remains present.

### 2. Frontend maintainability

- Establish automated behavior tests around onboarding, people, entries, accounts, spending, backup, authentication, and sync.
- Migrate from inline markup and application code in `index.html` in small, reversible steps toward Vite, TypeScript, and reusable components.
- Keep the extracted design system as the single source of truth; build visual components for buttons, fields, chips, cards, rows, sheets, navigation, feedback, charts, and empty/loading/error states.
- Verify mobile, tablet, and desktop layouts and keyboard/screen-reader behavior as each surface moves.

**Gate:** No migrated flow regresses its behavior; type-check, tests, and production build pass before the next flow is migrated.

### 3. Database and sync foundations

- Design normalized Postgres tables for the app's personal records, accounts, entries, transfers, spending, and settings, with ownership, constraints, indexes, and timestamps.
- Write RLS policies and migration tests for both allowed owner access and denied cross-user access.
- Build an idempotent importer from the current JSON snapshot and local backup format. Validate record counts, totals, dates, and representative edge cases.
- Define offline-write queuing, retry behavior, duplicate prevention, stale-write conflicts, and recovery from partial sync.
- Keep a tested rollback route until the new storage path has passed staging verification.

**Gate:** Migrations apply cleanly to a fresh and existing staging database; RLS tests pass; imports reconcile totals and records; retry/conflict tests pass.

### 4. Authentication, security, and privacy

- Verify signup, email confirmation, sign-in, session refresh, sign-out, password recovery, and account deletion with real Supabase Auth.
- Review input validation, authorization, error responses, rate limiting, secret handling, CORS/cache headers, and abuse cases for every API route.
- Minimize sensitive data in logs and analytics. Document data export, deletion, retention, and support/recovery expectations.
- Keep secrets in Vercel/Supabase project settings; confirm no service-role key or user secret is bundled into client assets.

**Gate:** Staging tests prove unauthenticated and cross-user requests are denied; auth lifecycle and deletion/export flows work end to end; secret scan is clean.

### 5. Quality, accessibility, and operational readiness

- Run unit/API tests, database/RLS tests, browser end-to-end flows, and responsive visual checks.
- Check keyboard navigation, focus visibility, labels, contrast, reduced motion, and useful error/empty/loading states.
- Measure production bundle and key user journeys; run load tests against agreed launch assumptions rather than claiming scale from architecture alone.
- Add actionable error monitoring, health checks, deployment checks, database backup/restore verification, and a rollback runbook.

**Gate:** All blocking checks pass, there are no known data-loss or authorization defects, and backup restoration has been demonstrated.

### 6. Staging and production release

- Connect the intended GitHub repository to Vercel; use preview deployments for pull requests and a separate staging environment for integration tests.
- Apply reviewed Supabase migrations to staging first. Verify environment variables, auth redirect URLs, domains, email delivery, and backup settings.
- Release to production only after a staged acceptance run using test accounts and representative data.
- Monitor the first release, keep rollback instructions ready, and update `PROGRESS.md` with deployment evidence.

**Gate:** A real production deployment, production smoke test, monitoring check, and tested rollback path are required before calling Hisaab production-ready.

## Working rule

Use a verify-before-continue loop: make one bounded change, run the smallest relevant checks, inspect the result, update `PROGRESS.md`, and only then begin the next phase. If a gate fails, fix or clearly record the blocker before moving on.

## Current known blockers

- An isolated local Supabase stack has actual Auth/API/RLS verification. The hosted Hisaab project has the two reviewed schema migrations, but hosted Auth/ownership behavior and staging verification remain required.
- GitHub is connected to Hisaab-V2. No Vercel project or hosted app environment is connected; hosted CI, deployment, monitoring and release evidence remain absent.
- The normalized database preserves each source record, order and unknown fields, with typed generated columns, owner-scoped foreign keys and RLS. The compatibility sync transport still sends bounded snapshots with a 1 MB API limit; large-ledger/incremental sync performance remains unproven.
- Actual PWA installation, offline reload with the server stopped, service-worker update recovery, real-phone sound/haptics and screen-reader acceptance are open. Local browser access became unavailable before that final pass.
- Hosted email delivery, abuse/rate controls, production backup/restore, privacy/retention review and agreed launch-load testing remain release gates.
- The initial schema was applied to the new Hisaab project's production branch after confirming the public schema had no tables and no Hisaab migrations. No app records were imported. This does not satisfy the staging-first release gate; establish staging before a public launch.
- Supabase advisors flag the pre-existing `public.rls_auto_enable()` SECURITY DEFINER event trigger for anon/authenticated execution. Its definition was inspected and left unchanged; review it as part of hosted security acceptance.
