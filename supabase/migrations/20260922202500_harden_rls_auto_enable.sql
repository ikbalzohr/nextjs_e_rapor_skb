-- E-Rapor SKB Buol - harden legacy RLS helper function
-- The function is SECURITY DEFINER and is not referenced by E-Rapor source,
-- triggers, or RLS policies. Restrict execution to server-side service_role.

revoke all on function public.rls_auto_enable() from public, anon, authenticated;
grant execute on function public.rls_auto_enable() to service_role;

comment on function public.rls_auto_enable() is
  'Privileged RLS helper. Server-side service_role only; not executable by public API roles.';
