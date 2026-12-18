# Repository instructions

## Product and architecture

- Hisaab is a mobile-first personal finance app for balances owed, accounts, transfers, and spending. Do not add shop or shared-ledger behavior unless explicitly requested.
- Preserve local/offline use and existing user data. Treat migrations and sync changes as data-safety work.
- Vercel hosts the frontend/API; Supabase provides Auth and Postgres; GitHub is the source and CI system.
- Keep user data private and scoped to the authenticated user. Enforce ownership in Postgres RLS and API validation. Never put a Supabase service-role key in browser code.
- `design-system/tokens.js` and `design-system/components.css` are the visual source of truth. Follow `design.md`.

## Verify before continuing

1. Read the relevant code and tests before editing; preserve unrelated user changes.
2. Make one small, coherent change at a time.
3. Run the smallest relevant test or check after that change and inspect its output.
4. Fix failures before proceeding to another phase. Do not describe a mocked test as live integration evidence.
5. Update `PROGRESS.md` only with work and results that have actually been verified.
6. Never call the app production-ready until staging and production release gates in `PRODUCTION_PLAN.md` have evidence.

## Engineering standards

- Prefer existing helpers and patterns; keep changes focused and type-safe.
- Surface actionable errors. Avoid silent fallbacks and broad catches.
- Validate API inputs and authorization on the server. Keep secrets in environment configuration.
- Database changes require reviewed migrations, RLS coverage, ownership tests, and a backup/rollback strategy.
- Do not remove or transform local/cloud data without a tested export, import, and reconciliation path.
- Maintain keyboard access, focus visibility, reduced motion, contrast, and responsive layouts.
- Add focused tests for behavior changed; do not expand scope to unrelated issues.
- Do not commit credentials, user data, generated backups, or temporary test output.
