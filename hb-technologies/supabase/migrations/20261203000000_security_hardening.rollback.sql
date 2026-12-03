-- Restores the policies removed by 20261203000000_security_hardening.sql.
-- WARNING: this re-opens anonymous write/delete access. Use only if the
-- hardening breaks something, and fix forward as soon as possible.
begin;

do $$ begin
  if to_regclass('public.hero_slides') is not null then
    create policy "Admin all hero_slides" on public.hero_slides for all using (true) with check (true);
  end if;
  if to_regclass('public.team_members') is not null then
    create policy "Admin all team_members" on public.team_members for all using (true) with check (true);
  end if;
end $$;

create policy "Admin upload vizia-media" on storage.objects for insert with check (bucket_id = 'vizia-media');
create policy "Admin delete vizia-media" on storage.objects for delete using (bucket_id = 'vizia-media');
update storage.buckets set file_size_limit = null, allowed_mime_types = null where id = 'vizia-media';

do $$ begin
  if to_regclass('public.consultations') is not null then
    create policy "consultations_insert_public" on public.consultations for insert with check (true);
  end if;
end $$;

-- site_content is left in place (it holds live content).
commit;
