# Supabase migration status

Status: **COMPLETED — 2026-09-22**

The remote project `e-rapor-v1` is linked to Supabase CLI and its migration history now matches the local project.

Applied migrations:

1. `20260921105000_initial_erapor_schema.sql`
2. `20260922184000_auth_hardening.sql`
3. `20260922185000_atomic_operations.sql`
4. `20260922202500_harden_rls_auto_enable.sql`

Verified state:

- All 21 PTK have valid PBKDF2 password hashes.
- Plaintext `kata_sandi` values are cleared.
- `password_hash` is enforced as NOT NULL.
- The retired plaintext column is constrained to remain NULL.
- `erapor_apply_operations` is available and verified as atomic.
- Failed atomic transactions roll back completely.
- Successful multi-operation transactions complete without residual test data.
- Publishable-key access to protected E-Rapor tables is denied.
- Supabase Security Advisor: 0 WARN/ERROR findings after hardening.
- Supabase Performance Advisor: 0 WARN/ERROR findings.

Current production checks:

```powershell
npm run verify:production
npm run verify:all
npm run supabase:advisors
```

All three should pass before a production deployment.
