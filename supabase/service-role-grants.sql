-- ============================================================================
-- Restore server-role privileges used by the Next.js service-role client.
--
-- Background:
--   The hardened migrations revoke table access from public/anon/authenticated
--   and route most reads through SECURITY DEFINER RPCs. On the upgraded
--   Supabase project the server-only `service_role` also ended up without
--   direct table/function privileges, which made privileged API routes fail
--   with Postgres 42501 "permission denied for table orders".
--
--   The browser-facing roles (anon/authenticated) stay locked down; this only
--   restores the trusted server role that holds SUPABASE_SECRET_KEY /
--   SUPABASE_SERVICE_ROLE_KEY and bypasses RLS. Safe + idempotent.
--
-- Run once in the Supabase SQL Editor after the other migrations.
-- ============================================================================

grant usage on schema public to service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Keep privileges correct for objects created by the migration role later.
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
alter default privileges in schema public
  grant execute on functions to service_role;

notify pgrst, 'reload schema';
