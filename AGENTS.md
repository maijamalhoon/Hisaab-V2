# Repository instructions

## Product and architecture

- Hisaab is a mobile-first personal finance app for balances owed, accounts, transfers, and spending. Do not add shop or shared-ledger behavior unless explicitly requested.
- Preserve local/offline use and existing user data. Treat migrations and sync changes as data-safety work.
- Vercel hosts the frontend/API; Supabase provides Auth and Postgres; GitHub is the source and CI system.
- Keep user data private and scoped to the authenticated user. Enforce ownership in Postgres RLS and API validation. Never put a Supabase service-role key in browser code.
- `design-system/tokens.js` and `design-system/components.css` are the visual source of truth. Follow `DESIGN.md`.

## Design work

- The original `index.html` at tag `prototype-baseline` is the visual benchmark. Preserve Bricolage Grotesque, lilac/plum, seeded characters, and the balance seesaw.
- Keep labels short and remove filler. Prefer a clear amount, character, or useful graphic to another explanatory panel. Retain necessary financial and recovery warnings.
- Apply the installed `design-taste-frontend` skill before major screens, with its relevant workspace, typography, character, and data-picture guidance. Record actual decisions in `DESIGN.md`.
- Current Taste directions: worktop for the app (work first, controls beside results), stage for the landing page (one interactive subject). Keep Hisaab’s existing identity.
- Navigation has four destinations: Overview, People, Accounts, Spending. Mobile places Add in the centre. Overview summarizes money; People contains only the people list and its filters.
- Characters may flip or chuckle on a tap. Sound and haptics are optional and off by default; never play audio on load. Keep the meaningful action independent of feedback, and disable spatial motion under reduced motion.
- Inspect actual mobile and desktop renders and fix the weakest view. Check keyboard return, failed saves, empty states, dark mode, and reduced motion.
- `design-review/` is an in-memory specification. The typed app is being built in `frontend/`; retain the original app until behavior and data compatibility are verified.

## Frontend and local checks

- Keep screens in `frontend/src/screens/`, reusable UI in `components/`, pure finance rules in `domain/`, and storage/network adapters in `data/`. Do not add a state library or another UI framework without a concrete need.
- Run `npm test`, `npm run typecheck` and `npm run build` for a checkpoint. Use focused Vitest or Node test files during iteration. `npm run format:check` checks the new typed code.
- The actual local API is served by `npm run dev`; its middleware runs the same `api/` handlers used by Vercel. A static preview alone does not provide Auth APIs.
- Local Supabase is `hisaab_local` (API 55431, database 55432). Never stop/reset another local project. Integration scripts reject hosted URLs and clean up only their disposable users/databases.
- `test:local` exercises real local Auth/API/RLS, `test:database` exercises normalized storage, and `test:migrations` compiles fresh/existing SQL with a minimal Auth contract. These scopes are different; report them accurately.
- `test:build` verifies generated PWA contracts and client secret exclusion. It is not browser installation/offline evidence. See `docs/local-acceptance.md` for remaining device checks.
- The legacy `hisaab_data` table/API remain a rollback route. Normalized tables preserve full source records and order. Do not delete the legacy copy or claim incremental sync; the compatibility transport still has a 1 MB limit.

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
