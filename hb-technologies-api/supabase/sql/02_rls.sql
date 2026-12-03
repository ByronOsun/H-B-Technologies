-- Enable Row Level Security (RLS)
-- The API accesses every table with the service-role key (bypasses RLS), so
-- only public READ policies are defined. No anon write policies.

alter table public.services enable row level security;
alter table public.blog_posts enable row level security;
alter table public.consultations enable row level security;
alter table public.users enable row level security;
alter table public.audit_logs enable row level security;

-- Postgres has no CREATE POLICY IF NOT EXISTS; drop-and-create is idempotent.
drop policy if exists "services_read_public" on public.services;
create policy "services_read_public"
  on public.services for select
  using (true);

drop policy if exists "blog_read_public" on public.blog_posts;
create policy "blog_read_public"
  on public.blog_posts for select
  using (true);

-- Consultations: inserts happen only through the API (validation + rate limits).
drop policy if exists "consultations_insert_public" on public.consultations;

-- Users and audit_logs: no policies, no public access.
