# Supabase Migration - E-Rapor SKB Buol

## Status

Migration and local cutover completed on 2026-09-22.

- `DATABASE_PROVIDER=supabase` is now the active local database provider.
- Google Drive credentials remain configured temporarily as rollback/fallback during stabilization.
- Schema migration is applied in Supabase.
- Data migration completed successfully for all valid rows.
- 12 legacy `NILAI` rows referencing one missing `PESERTA_DIDIK` master were not invented or forced into PostgreSQL; they are preserved locally in `.migration/orphans.json`.
- Post-cutover production build passes and the login/account APIs read successfully from Supabase.

Provider behavior remains:

- `DATABASE_PROVIDER=supabase` uses the legacy Google Drive database only when explicitly selected for rollback.
- `DATABASE_PROVIDER=supabase` uses Supabase PostgreSQL and is the default when the variable is omitted.

## Required environment variables

```env
DATABASE_PROVIDER=google-drive

SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
SESSION_SECRET=<long-random-secret>

GOOGLE_DRIVE_DB_URL=<existing-apps-script-url>
GOOGLE_DRIVE_DB_API_KEY=<existing-key>
```

`SUPABASE_SERVICE_ROLE_KEY` is accepted only as a legacy fallback.

## Apply schema

Use the migration in:

`supabase/migrations/20260921105000_initial_erapor_schema.sql`

Recommended Supabase CLI flow:

```bash
supabase login
supabase link
supabase db push
```

## Copy existing data

With both Google Drive and Supabase credentials present:

```bash
npm run migrate:supabase
```

Optional period selection:

```bash
MIGRATION_PERIODS="2026/2027:1,2026/2027:2" npm run migrate:supabase
```

The migration script is idempotent: it uses upsert keys and can be run again.

## Cutover

After row counts and application regression checks pass:

```env
DATABASE_PROVIDER=supabase
```

Keep the Google Drive variables temporarily for rollback. Once Supabase is stable, the old provider can be retired in a separate change.

## Security follow-up

The first database migration keeps the legacy `kata_sandi` field only for compatibility with the existing login flow. The next hardening migration should:

1. Populate `password_hash`.
2. Change login verification to hashes.
3. Clear `kata_sandi`.
4. Remove plaintext password from all API responses.
