# Supabase CLI setup for E-Rapor

This flow avoids browser automation and CAPTCHA.

Local secret file (Git ignored):

`.env.supabase-cli.local`

Required values:

- `SUPABASE_ACCESS_TOKEN`: Supabase Personal Access Token (PAT), created from your Supabase account access-token page.
- `SUPABASE_DB_PASSWORD`: the remote Postgres database password for project `e-rapor-v1`.
- `SUPABASE_PROJECT_REF`: already set to `rkrniqhgdkdlpftlpaxk`.

Do not put the PAT or database password in chat.

After filling the local file, use:

```powershell
npm run supabase:cli:check
npm run supabase:cli:projects
npm run supabase:cli:link
npm run supabase:cli:migrations
npm run supabase:cli:dry-run
```

Important: the initial schema was applied before CLI migration history was introduced. Do not run `supabase:cli:push` until migration history has been inspected. If the initial migration `20260921105000` appears pending while the schema already exists, mark only that migration as applied:

```powershell
npm run supabase:cli:repair-initial
```

Then run `supabase:cli:migrations` and `supabase:cli:dry-run` again. The expected pending migrations are only:

- `20260922184000_auth_hardening.sql`
- `20260922185000_atomic_operations.sql`

Only then run:

```powershell
npm run supabase:cli:push
npm run verify:production
npm run verify:all
```
