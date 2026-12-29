# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Hosted Hisaab project

Project reference: `ewthbptoecknoyzfuzra` (EU West). The local CLI is linked with:

```powershell
npx supabase link --project-ref ewthbptoecknoyzfuzra
```

The hosted project has the two migrations in `migrations/` applied. Its seven Hisaab tables have RLS and owner policies tied to `auth.uid()`. No app records were imported. The app's `.env.local` remains pointed at the local `hisaab_local` stack.

To register the project-scoped Supabase MCP in Codex:

```powershell
codex mcp add supabase --url "https://mcp.supabase.com/mcp?project_ref=ewthbptoecknoyzfuzra&features=docs%2Caccount%2Cdatabase%2Cdebugging%2Cdevelopment%2Cfunctions%2Cbranching%2Cfeedback%2Cnotebooks"
```

Use `npx supabase db push --remote` only for an intentional hosted migration after reviewing the release and rollback gates.
