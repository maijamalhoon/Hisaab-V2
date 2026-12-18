# Hisaab

Hisaab is an offline-first personal IOU and spending tracker. The existing browser app keeps working locally; optional Supabase sign-in enables a private cloud backup and sync between devices. Vercel hosts the frontend and serverless API.

## Stack

- Frontend: the existing responsive HTML/CSS/JavaScript app in `index.html`, with shared visual styles and tokens in `design-system/`
- Backend: Vercel serverless functions under `api/`
- Database and authentication: Supabase Auth and Postgres
- Privacy: the API uses only the Supabase anon/publishable key; row-level security scopes records to the signed-in user. No service-role key is needed.

## Design and project workflow

- [`design.md`](./design.md) documents the visual language, tokens, components, accessibility, and motion.
- [`design-system/tokens.js`](./design-system/tokens.js) is the source for semantic colors, spacing, typography, radius, elevation, motion, and shared icons.
- [`design-system/components.css`](./design-system/components.css) contains the shared component and layout styles.
- [`AGENTS.md`](./AGENTS.md) gives repository-specific implementation and verification guidance.
- [`PROGRESS.md`](./PROGRESS.md) records verified status and blockers; [`PRODUCTION_PLAN.md`](./PRODUCTION_PLAN.md) defines the staged readiness plan.

Work in small increments: run the relevant checks after each change and do not claim live integration or production readiness based only on mocked tests.

## Supabase setup

1. Create a Supabase project.
2. In **SQL Editor**, run [`supabase/migrations/20261218000000_hisaab_data.sql`](./supabase/migrations/20261218000000_hisaab_data.sql).
3. Keep Supabase email/password authentication enabled. Set the project **Site URL** and allowed redirect URLs to the deployed Hisaab origin so email confirmation and password-reset links return to the app.
4. Copy the project URL and anon/publishable key. Never use or expose a service-role key.

The migration creates a private per-user JSONB backup table, row-level security policies, and a revision-checked save function. A stale write returns a conflict rather than silently overwriting a newer backup.

## Run locally

Use Node.js 20 or later and the Vercel CLI:

1. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
2. Start the app with `vercel dev`.
3. Open the local URL printed by Vercel.

Local-only preview via `file://` still supports the existing device-local app, but cloud sign-in requires the Vercel API routes. `.env.local` is ignored by Git; do not commit credentials.

## Deploy with GitHub and Vercel

1. Create a private GitHub repository named `hisaab` (without a README or license), then from this project folder run:

   ```powershell
   git init
   git add .
   git commit -m "Initial Hisaab full-stack app"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_NAME/hisaab.git
   git push -u origin main
   ```

   Replace `YOUR_GITHUB_NAME` with your GitHub username. The `.gitignore` excludes local environment files.
2. In Vercel, **Add New → Project**, import that GitHub repository, and deploy with the detected defaults.
3. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as Vercel environment variables for Preview and Production, then redeploy.
4. Add the final Vercel domain to Supabase Auth's Site URL and redirect URL allow-list.
5. In Hisaab, open **Settings → Cloud sync**, create an account or sign in, and choose which copy to keep if both this device and the cloud already have data.

Cloud sync is opt-in. Before connecting, data stays in this browser. Once connected, changes sync while online; offline changes remain local until a later sync. If the cloud revision changed elsewhere, automatic sync pauses and asks you to resolve the conflict from **Cloud sync**.

## API

- `GET /api/config` — reports whether Supabase environment variables are configured.
- `POST /api/auth` — email sign-up/sign-in, session refresh, confirmation, password reset/update, and sign-out.
- `GET /api/data` — fetches the authenticated user's backup.
- `PUT /api/data` — saves a backup using the expected revision.

Run the built-in API tests with `npm test`.
