# Hisaab

Mobile-first personal finance: what you’re owed, what you owe, accounts, transfers, and spending. The redesign keeps the original characters, seesaw, Bricolage Grotesque, and lilac/plum identity.

**First hosted version is live at https://hisaab-v2-five.vercel.app; release gates remain open.** Vercel deploys `main` and its API uses the hosted Hisaab Supabase project. Local development still defaults to the local stack. See [PROGRESS.md](./PROGRESS.md) for evidence and [PRODUCTION_PLAN.md](./PRODUCTION_PLAN.md) for the release requirements.

## Run

Use Node 22.12 or later (verified here on Node 26).

```powershell
npm ci
npm run dev
```

Open [Hisaab](http://127.0.0.1:5173/). Vite serves the React/TypeScript frontend and the actual local API handlers. The app works on device without an account. **Try the demo** uses memory only; it resets on reload and never syncs sample records.

The protected reference app is still [index.html](./index.html); serve the repository with a local HTTP server to inspect it. `file://` is unsupported because it uses ES modules. [design-review/](./design-review/) is an isolated sample specification, not the finished app or backend evidence.

## Local Auth and Postgres

Docker Desktop must be running. Hisaab uses its own project `hisaab_local` and ports 55430–55439 to avoid other local projects.

```powershell
npx supabase start --exclude realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
node scripts/local-env.mjs --write
```

The environment helper refuses to overwrite an existing `.env.local` and never prints keys. Restart `npm run dev` after configuring it. To enable and test account deletion locally, run `node scripts/local-env.mjs --enable-deletion`. Its privileged key stays in the server environment. All ordinary data requests use the authenticated user’s token and RLS.

The local mail inbox is at port 55434. Signup requires email confirmation. No real email delivery or hosted project is used by local tests.

## Checks

| Command | Evidence |
| --- | --- |
| `npm test` | Legacy compatibility, mocked API, domain, storage, sync and React behavior |
| `npm run typecheck` | Strict TypeScript, including unused imports/parameters |
| `npm run build` | Frontend bundle, manifest and generated service worker |
| `npm run test:build` | Cached assets exist, offline navigation policy excludes API, client secret checks |
| `npm run test:local` | Actual local Auth/API/RLS lifecycle, recovery and account deletion |
| `npm run test:database` | Actual local normalized-record import, isolation, rollback and concurrency |
| `npm run test:migrations` | Disposable fresh/existing Postgres migration checks with a minimal Auth schema contract |
| `npm run format:check` | Formatting of the new typed frontend and support scripts |

Run the local integration scripts sequentially; they create and remove only disposable synthetic users. They refuse hosted API URLs. The migration script uses only disposable databases inside `supabase_db_hisaab_local`. Browser installation, offline reload, screen-reader and real-phone checks are separate gates; generated-worker checks do not replace them.

## Structure

- `frontend/src/screens/`: landing, authentication, Overview, People, person, accounts, spending, settings.
- `frontend/src/components/`: reusable controls, record forms, characters, charts/activity, native dialogs, PIN and PWA UI.
- `frontend/src/domain/`: exact paisa calculations and validated record changes; no UI or network dependencies.
- `frontend/src/data/`: durable device adapter, demo data, auth, sync and optional local sound/haptic feedback.
- `shared/backup.js`: lossless format validation shared by the reference app, API and typed app.
- `design-system/`: tokens, shared component CSS, original avatar generator and accessible chart renderer.
- `api/`: Vercel-compatible server handlers; `scripts/local-api.ts` runs those same handlers locally.
- `supabase/migrations/`: preserved legacy snapshots plus normalized, owner-scoped records.

## Data safety

The new UI reads the existing `hisaab-final.v1` format without writing at startup. It preserves unknown fields and full text. Invalid data stays behind recovery; failed saves keep the draft. Restore and clear preserve the previous exact bytes and pause sync. Recovery copies are not automatically pruned. Export JSON for a lossless backup; CSV is for viewing in spreadsheets.

An account is optional. Signing in on a device that was never connected turns cloud saving on; a device that was paused, restored a copy or belonged to another account waits for Connect. Saves are revision checked. When only one side has records, or this device has nothing unsynced, the newer copy is taken. Two different sets of records still require review, and the other copy is preserved before replacement. It does not merge records automatically. The compatibility transport still has a 1 MB limit even though database records are normalized. Local storage is browser scoped and is not encrypted by the PIN privacy screen. See [data format](./docs/data-format.md), [migration/rollback](./docs/database-migration.md) and [local acceptance](./docs/local-acceptance.md).

## Design and development

Follow [DESIGN.md](./DESIGN.md) and [AGENTS.md](./AGENTS.md). Shared visual sources are [tokens.js](./design-system/tokens.js) and [components.css](./design-system/components.css); screen layout lives in `frontend/src/styles.css`. The retained `review-` CSS prefix is a compatibility bridge shared with the visual specification.

The original source is preserved at tag `prototype-baseline`. No remote or deployment is required for local work. Follow the release plan when the local acceptance gates are complete.
