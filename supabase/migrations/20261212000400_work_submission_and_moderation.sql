-- Editors can submit only their own drafts through the existing work-version
-- policy. Public-bucket writes are limited to authenticated site admins.
create policy "published uploads: admin insert" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'atelier-published' and public.can_manage_site()
  );
create policy "published uploads: admin cleanup" on storage.objects
  for delete to authenticated using (
    bucket_id = 'atelier-published' and public.can_manage_site()
  );

create or replace function public.set_work_cover(p_version_id uuid, p_image_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    public.can_manage_site()
    or (public.can_edit_work_version(p_version_id) and exists (
      select 1 from public.work_versions v
      where v.id = p_version_id and public.owns_work(v.work_id)
    ))
  ) then
    raise exception using errcode = '42501', message = 'Editable Atelier work required';
  end if;
  if not exists (
    select 1 from public.work_images i where i.id = p_image_id and i.version_id = p_version_id
  ) then
    raise exception using errcode = '22023', message = 'Image does not belong to this work';
  end if;

  update public.work_images set is_cover = false where version_id = p_version_id and is_cover;
  update public.work_images set is_cover = true where id = p_image_id;
end;
$$;

revoke all on function public.set_work_cover(uuid, uuid) from public, anon;
grant execute on function public.set_work_cover(uuid, uuid) to authenticated;

-- Apply a review decision and update the public version pointer in one database
-- transaction. The file copies are staged first and removed if this RPC fails.
create or replace function public.review_work(
  p_version_id uuid,
  p_decision text,
  p_comment text default null,
  p_image_paths jsonb default '[]'::jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reviewer_id uuid := auth.uid();
  v_work_id uuid;
  v_status public.work_status;
  v_image_count integer;
  v_cover_count integer;
begin
  if v_reviewer_id is null or not public.can_manage_site() then
    raise exception using errcode = '42501', message = 'Active Atelier admin required';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception using errcode = '22023', message = 'Unknown review decision';
  end if;

  select v.work_id, v.status into v_work_id, v_status
  from public.work_versions v where v.id = p_version_id for update;
  if not found or v_status <> 'pending' then
    raise exception using errcode = '22023', message = 'Only pending work can be reviewed';
  end if;

  if p_decision = 'rejected' then
    if nullif(btrim(coalesce(p_comment, '')), '') is null or char_length(p_comment) > 3000 then
      raise exception using errcode = '22023', message = 'A rejection comment is required';
    end if;
    update public.work_versions set status = 'rejected' where id = p_version_id;
    insert into public.work_reviews (version_id, reviewer_id, decision, comment)
    values (p_version_id, v_reviewer_id, 'rejected', btrim(p_comment));
    return;
  end if;

  if jsonb_typeof(p_image_paths) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Image paths must be an array';
  end if;
  select count(*), count(*) filter (where i.is_cover)
  into v_image_count, v_cover_count
  from public.work_images i where i.version_id = p_version_id;
  if v_image_count = 0 or v_cover_count <> 1
    or jsonb_array_length(p_image_paths) <> v_image_count then
    raise exception using errcode = '22023', message = 'At least one image and exactly one cover are required';
  end if;
  if not exists (
    select 1 from public.work_translations t
    where t.version_id = p_version_id and t.locale = 'ru'
  ) then
    raise exception using errcode = '22023', message = 'Russian work text is required';
  end if;

  if (select count(distinct item.value ->> 'image_id')
      from jsonb_array_elements(p_image_paths) as item(value)) <> v_image_count
    or exists (
      select 1 from jsonb_array_elements(p_image_paths) as item(value)
      where jsonb_typeof(item.value) <> 'object'
        or coalesce(item.value ->> 'image_id', '') !~* '^[0-9a-f-]{36}$'
        or coalesce(item.value ->> 'published_path', '') !~ format(
          '^works/%s/%s/[0-9a-f-]{36}[.](jpg|png|webp|avif)$', v_work_id, p_version_id
        )
        or not exists (
          select 1 from public.work_images i
          where i.id::text = item.value ->> 'image_id'
            and i.version_id = p_version_id and i.published_path is null
        )
    ) then
    raise exception using errcode = '22023', message = 'Published image mapping is invalid';
  end if;

  update public.work_images i
  set published_path = item.value ->> 'published_path'
  from jsonb_array_elements(p_image_paths) as item(value)
  where i.id::text = item.value ->> 'image_id' and i.version_id = p_version_id;

  update public.work_versions set status = 'published', published_at = now()
  where id = p_version_id;
  update public.works set published_version_id = p_version_id
  where id = v_work_id;
  insert into public.work_reviews (version_id, reviewer_id, decision, comment)
  values (p_version_id, v_reviewer_id, 'approved', nullif(btrim(coalesce(p_comment, '')), ''));
end;
$$;

revoke all on function public.review_work(uuid, text, text, jsonb) from public, anon;
grant execute on function public.review_work(uuid, text, text, jsonb) to authenticated;
