-- ============================================================
--  VIZIA — Security hardening migration
--  STATUS: PREPARED, NOT APPLIED. Review, then run in the Supabase
--  SQL editor (or `supabase db push`). Run audit_verify_security.sql
--  first and keep its output for comparison.
--
--  Why: all database and storage access in the application goes through
--  server-side code using the service-role key, which bypasses RLS. Policies
--  granting anon/public write access are therefore not needed by the app
--  and let anyone holding the public anon key modify data and files.
--
--  What it does (no data is deleted, no table is dropped):
--   1. Defines site_content (used by the app but missing from schema files)
--      with RLS enabled and no public policies.
--   2. Removes anonymous write/delete policies on hero_slides, team_members.
--   3. Removes anonymous upload/delete on the vizia-media bucket and sets
--      a size limit and allowed file types on the bucket.
--   4. Removes the public INSERT policy on consultations (the API inserts
--      with the service role after validation and rate limiting).
--  Rollback: 20261203000000_security_hardening.rollback.sql
-- ============================================================

begin;

-- 1. site_content ------------------------------------------------------------
create table if not exists public.site_content (
  id          integer     primary key default 1 check (id = 1),
  content     jsonb       not null,
  updated_at  timestamptz not null default now()
);
alter table public.site_content enable row level security;
-- No policies: only the service role (server) may read or write.

-- 2. Content tables: keep public read, drop anonymous full access -------------
do $$ begin
  if to_regclass('public.hero_slides') is not null then
    drop policy if exists "Admin all hero_slides" on public.hero_slides;
  end if;
  if to_regclass('public.team_members') is not null then
    drop policy if exists "Admin all team_members" on public.team_members;
  end if;
end $$;

-- 3. Storage: public read stays; writes only via the server -------------------
drop policy if exists "Admin upload vizia-media" on storage.objects;
drop policy if exists "Admin delete vizia-media" on storage.objects;

update storage.buckets
set file_size_limit    = 104857600,  -- 100 MB, matches /api/upload's video limit
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif',
                               'video/mp4','video/webm','video/ogg','video/quicktime']
where id = 'vizia-media';

-- 4. Consultations: no direct public inserts ----------------------------------
do $$ begin
  if to_regclass('public.consultations') is not null then
    drop policy if exists "consultations_insert_public" on public.consultations;
  end if;
end $$;

commit;

-- Verify afterwards: re-run audit_verify_security.sql. Expected:
--  • no INSERT/UPDATE/DELETE/ALL policy with qual/with_check = true for anon/public
--  • storage.objects: only "Public read vizia-media" for vizia-media
--  • site_content.rls_enabled = true
