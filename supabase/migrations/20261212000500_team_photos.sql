insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('atelier-team', 'atelier-team', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "team photos: admin insert" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'atelier-team' and public.can_manage_site()
  );
create policy "team photos: public read" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'atelier-team'
  );
create policy "team photos: admin update" on storage.objects
  for update to authenticated using (
    bucket_id = 'atelier-team' and public.can_manage_site()
  ) with check (
    bucket_id = 'atelier-team' and public.can_manage_site()
  );
create policy "team photos: admin delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'atelier-team' and public.can_manage_site()
  );

