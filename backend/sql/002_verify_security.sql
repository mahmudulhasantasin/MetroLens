-- CivicEye AI — Post-Migration Security Verification Queries
-- Execute in Supabase SQL Editor after running 001_schema_and_rls.sql.

-- 1. Verify RLS is enabled on all three application tables.
-- Expected: rowsecurity = true for profiles, reports, detection_logs.
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'reports', 'detection_logs')
order by tablename;

-- 2. Verify anon has ZERO privileges (no SELECT/INSERT/UPDATE/DELETE) on all three tables.
-- Expected: all columns return FALSE for anon.
select
    t.table_name,
    has_table_privilege('anon', format('public.%I', t.table_name), 'SELECT') as anon_select,
    has_table_privilege('anon', format('public.%I', t.table_name), 'INSERT') as anon_insert,
    has_table_privilege('anon', format('public.%I', t.table_name), 'UPDATE') as anon_update,
    has_table_privilege('anon', format('public.%I', t.table_name), 'DELETE') as anon_delete
from information_schema.tables t
where t.table_schema = 'public'
  and t.table_name in ('profiles', 'reports', 'detection_logs')
order by t.table_name;

-- 3. Verify authenticated has SELECT only (no INSERT/UPDATE/DELETE) on all three tables.
-- Expected: auth_select = TRUE, auth_insert/auth_update/auth_delete = FALSE.
select
    t.table_name,
    has_table_privilege('authenticated', format('public.%I', t.table_name), 'SELECT') as auth_select,
    has_table_privilege('authenticated', format('public.%I', t.table_name), 'INSERT') as auth_insert,
    has_table_privilege('authenticated', format('public.%I', t.table_name), 'UPDATE') as auth_update,
    has_table_privilege('authenticated', format('public.%I', t.table_name), 'DELETE') as auth_delete
from information_schema.tables t
where t.table_schema = 'public'
  and t.table_name in ('profiles', 'reports', 'detection_logs')
order by t.table_name;

-- 4. Verify postgres (FastAPI DATABASE_URL role) retains full CRUD privileges.
-- Expected: all TRUE.
select
    t.table_name,
    has_table_privilege('postgres', format('public.%I', t.table_name), 'SELECT') as pg_select,
    has_table_privilege('postgres', format('public.%I', t.table_name), 'INSERT') as pg_insert,
    has_table_privilege('postgres', format('public.%I', t.table_name), 'UPDATE') as pg_update,
    has_table_privilege('postgres', format('public.%I', t.table_name), 'DELETE') as pg_delete
from information_schema.tables t
where t.table_schema = 'public'
  and t.table_name in ('profiles', 'reports', 'detection_logs')
order by t.table_name;

-- 5. Verify active RLS policies (SELECT-only policies; zero write policies for PostgREST).
-- Expected: 3 SELECT policies (profiles_select_own_or_admin, reports_select_own_or_admin, detection_logs_select_own_or_admin).
select tablename, policyname, cmd, permissive, roles
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles', 'reports', 'detection_logs')
order by tablename, policyname;

-- 6. Verify Storage bucket is private (public = false).
-- Expected: id = 'report-images', public = false.
select id, name, public
from storage.buckets
where id = 'report-images';
