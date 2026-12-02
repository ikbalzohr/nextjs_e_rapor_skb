# E-Rapor SKB Buol — Production Runbook

## Current architecture

- Next.js 16.3.6 App Router
- Local development uses `next dev --webpack`; Turbopack dev is disabled because it reproducibly failed client hydration in this Windows environment. Production `next build` remains supported and passes with Next.js 16.3.6.
- Supabase PostgreSQL as the active database provider
- Server-only database access through `SUPABASE_SECRET_KEY`
- Browser/public Supabase configuration is separated from the server secret
- Signed application sessions use `SESSION_SECRET`
- Google Drive/Apps Script remains only as a temporary rollback source during stabilization
- `POST /api/bootstrap` is a thin dispatcher; domain writes are separated into grading, administrator/master-data, and student/attendance services
- Report-period locking is persisted in `KUNCI_RAPOR`; when locked, score, attendance/note, and Paket C elective writes are rejected server-side

## Required production environment

Use `.env.example` as the canonical variable list. Never commit real values.

Mandatory:

- `DATABASE_PROVIDER=supabase`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`
- `SESSION_SECRET` (minimum 32 characters)

Temporary rollback variables:

- `GOOGLE_DRIVE_DB_URL`
- `GOOGLE_DRIVE_DB_API_KEY`

## Database migration order

Apply migrations in chronological order:

1. `20260921105000_initial_erapor_schema.sql`
2. `20260922184000_auth_hardening.sql`
3. `20260922185000_atomic_operations.sql`
4. `20260922202500_harden_rls_auto_enable.sql`

After applying migrations run:

```powershell
npm run verify:supabase
npm run verify:production
npm run supabase:advisors
```

Expected security state:

- 21 PTK have valid `password_hash`
- `kata_sandi` contains no plaintext values
- publishable key cannot read protected E-Rapor tables
- `erapor_apply_operations` RPC is available after atomic migration

## Release preflight

```powershell
npm run preflight:production
npm run lint
npm run build
npm run verify:supabase
npm run verify:production
npm run supabase:advisors
```

For a local regression pass:

```powershell
npm run dev
npm run test:regression
npm run test:auth-regression
npm run test:persistence-regression
npm run test:ui-regression
npm run test:restore-regression
```

`test:ui-regression` launches the installed Windows Chrome in headless mode through `playwright-core`, verifies a 390x844 mobile viewport, mobile navigation, report rendering, and A4 PDF generation.

Stop the dev server after testing.

The persistence regression creates isolated `[TEST]` master/transaction rows, verifies write/read-back and report-lock enforcement, and removes all test rows in a `finally` cleanup. After the test, verify that no `TEST-*`, `RG-*`, or `TST-*` fixtures remain.

## Health check

Production health endpoint:

`/api/health`

A healthy deployment must report HTTP 200 and Supabase connectivity.

## Rollback

During the stabilization window only, rollback can be performed by setting:

`DATABASE_PROVIDER=google-drive`

Then restart/redeploy the application. This fallback must be retired only after:

- Supabase backups are verified
- production soak is stable
- regression tests pass
- no database parity issue remains

Do not delete the Google Drive source until the retirement checkpoint is explicitly approved.

## Backup and incident procedure

Create a logical backup before every schema migration and before a production release:

```powershell
npm run backup:supabase
```

The command snapshots all 18 E-Rapor tables, paginates tables larger than 1000 rows, compresses the payload as `.json.gz`, and writes a SHA-256/count manifest under `.migration/backups`. That directory contains sensitive application data and must remain local/private.

Verify restore capability with:

```powershell
npm run test:restore-regression
```

The restore regression creates isolated synthetic rows across the main FK chains, reads them back as a backup set, deletes them, restores them in dependency order, verifies an identical SHA-256 digest, then cleans every synthetic row in `finally`.

Before every schema migration:

1. Run `npm run backup:supabase`.
2. Record the backup manifest, migration filename, and timestamp.
3. Run `npm run test:restore-regression`.
4. Apply the migration.
5. Run `npm run verify:supabase`.
6. Run role-based and persistence regression.
7. If verification fails, stop writes and restore/rollback before continuing.

## Vercel deployment without Git

This project may be deployed from the local folder with Vercel CLI; Git is not required.

Required sequence:

1. Authenticate Vercel CLI on the workstation.
2. Link this folder to the existing `e-rapor-skb-buol` Vercel project.
3. Verify the Production environment contains the mandatory variables listed above.
4. Run the release preflight and backup/restore checks.
5. Deploy production from the local folder.
6. Verify `/api/health`, login/role regression, and a mobile/report smoke test against the deployed URL.
7. Keep Google Drive rollback enabled during the soak window.

Do not deploy if Vercel authentication/project linkage or required Production environment variables are missing.

## Version-control note

Version-control operations for this local E-Rapor project are currently disabled by explicit user request. Do not initialize, commit, tag, push, or configure a Git remote until Git is explicitly enabled again.
