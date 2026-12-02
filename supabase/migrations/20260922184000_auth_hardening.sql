-- E-Rapor SKB Buol - credential hardening
-- Safe to apply after scripts/migrate-password-hashes.mjs reports HASH_MISSING=0.

update public.ptk
set kata_sandi = null
where kata_sandi is not null;

do $$
begin
  if exists (
    select 1 from public.ptk
    where password_hash is null or btrim(password_hash) = ''
  ) then
    raise exception 'Cannot enforce password_hash NOT NULL: PTK rows without password hash still exist';
  end if;
end $$;

alter table public.ptk
  alter column password_hash set not null;

alter table public.ptk
  drop constraint if exists ptk_password_hash_format_check;

alter table public.ptk
  add constraint ptk_password_hash_format_check
  check (password_hash like 'pbkdf2$%');

alter table public.ptk
  drop constraint if exists ptk_kata_sandi_retired_check;

alter table public.ptk
  add constraint ptk_kata_sandi_retired_check
  check (kata_sandi is null);

comment on column public.ptk.kata_sandi is
  'Retired legacy column. Must remain NULL; retained temporarily only for rollback/schema compatibility.';

comment on column public.ptk.password_hash is
  'Required PBKDF2 credential hash. Plaintext passwords must never be stored.';
