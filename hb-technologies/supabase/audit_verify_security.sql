-- ============================================================
--  VIZIA — READ-ONLY security check. Safe to run at any time.
--  Supabase Dashboard → SQL Editor → paste → Run.
--  Changes nothing; it only reports the live configuration.
-- ============================================================

-- 1. RLS status of every table the application uses
select c.relname                         as table_name,
       c.relrowsecurity                  as rls_enabled,
       c.relforcerowsecurity             as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('site_content','consultations','users','audit_logs',
                    'services','blog_posts','hero_slides','team_members')
order by 1;

-- 2. Every policy on those tables. Look for INSERT/UPDATE/DELETE/ALL policies
--    whose qual / with_check is "true" and whose roles include anon/public.
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3. Storage policies for the media bucket (anon INSERT/DELETE is a finding)
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;

-- 4. Bucket configuration
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'vizia-media';

-- 5. Table privileges granted to the public API roles
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon','authenticated')
group by table_name, grantee
order by table_name, grantee;

-- 6. SECURITY DEFINER functions in public (each needs a fixed search_path)
select p.proname as function_name, p.prosecdef as security_definer, p.proconfig as settings
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef;

-- 7. Expected columns for the tables the code queries
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('site_content','consultations','users','audit_logs')
order by table_name, ordinal_position;
