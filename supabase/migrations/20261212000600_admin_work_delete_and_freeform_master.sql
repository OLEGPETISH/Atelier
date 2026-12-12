alter table public.work_versions
  add column if not exists master_name text check (master_name is null or char_length(master_name) <= 120);

-- Work masters can be entered as free text without requiring an account in the team directory.
drop function if exists public.create_work_draft(uuid, uuid, jsonb);
create function public.create_work_draft(
  p_category_id uuid,
  p_team_member_id uuid,
  p_translations jsonb,
  p_master_name text default null
)
returns table (work_id uuid, version_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_work_id uuid;
  v_version_id uuid;
  v_translation jsonb;
begin
  if v_user_id is null or not public.is_active_editor() then
    raise exception using errcode = '42501', message = 'Active Atelier profile required';
  end if;
  if not exists (select 1 from public.categories c where c.id = p_category_id and c.is_active) then
    raise exception using errcode = '23503', message = 'Active category required';
  end if;
  if p_team_member_id is not null and not exists (
    select 1 from public.team_members t where t.id = p_team_member_id and t.is_active
  ) then
    raise exception using errcode = '23503', message = 'Active team member required';
  end if;
  if p_master_name is not null and char_length(btrim(p_master_name)) > 120 then
    raise exception using errcode = '22023', message = 'Master name is too long';
  end if;
  if jsonb_typeof(p_translations) is distinct from 'array'
    or jsonb_array_length(p_translations) not between 1 and 3
    or not exists (select 1 from jsonb_array_elements(p_translations) as item(value)
      where item.value ->> 'locale' = 'ru' and nullif(btrim(item.value ->> 'title'), '') is not null)
    or (select count(distinct item.value ->> 'locale') from jsonb_array_elements(p_translations) as item(value)) <> jsonb_array_length(p_translations)
    or exists (select 1 from jsonb_array_elements(p_translations) as item(value)
      where item.value ->> 'locale' not in ('ru', 'ro', 'en') or nullif(btrim(item.value ->> 'title'), '') is null) then
    raise exception using errcode = '22023', message = 'Russian title is required; other supported translations are optional';
  end if;

  insert into public.works (created_by) values (v_user_id) returning id into v_work_id;
  insert into public.work_versions (
    work_id, version_number, category_id, team_member_id, master_name, status, created_by
  ) values (
    v_work_id, 1, p_category_id, p_team_member_id, nullif(btrim(p_master_name), ''), 'draft', v_user_id
  ) returning id into v_version_id;

  for v_translation in select item.value from jsonb_array_elements(p_translations) as item(value) loop
    insert into public.work_translations (version_id, locale, slug, title, description)
    values (v_version_id, v_translation ->> 'locale', v_translation ->> 'slug',
      v_translation ->> 'title', coalesce(v_translation ->> 'description', ''));
  end loop;
  return query select v_work_id, v_version_id;
end;
$$;
revoke all on function public.create_work_draft(uuid, uuid, jsonb, text) from public, anon;
grant execute on function public.create_work_draft(uuid, uuid, jsonb, text) to authenticated;

create policy "work reviews: admin delete" on public.work_reviews
  for delete to authenticated using (public.can_manage_site());

-- Delete every version, review, translation, image row and finally the work in one DB transaction.
-- The server action removes the returned files from Storage after this transaction succeeds.
create function public.admin_delete_work(p_work_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_paths jsonb;
begin
  if auth.uid() is null or not public.can_manage_site() then
    raise exception using errcode = '42501', message = 'Active Atelier admin required';
  end if;
  if not exists (select 1 from public.works w where w.id = p_work_id) then
    raise exception using errcode = 'P0002', message = 'Work not found';
  end if;

  select jsonb_build_object(
    'draft_paths', coalesce(jsonb_agg(i.draft_path) filter (where i.draft_path is not null), '[]'::jsonb),
    'published_paths', coalesce(jsonb_agg(i.published_path) filter (where i.published_path is not null), '[]'::jsonb)
  ) into v_paths
  from public.work_images i
  join public.work_versions v on v.id = i.version_id
  where v.work_id = p_work_id;

  delete from public.work_reviews r using public.work_versions v
    where r.version_id = v.id and v.work_id = p_work_id;
  update public.works set published_version_id = null where id = p_work_id;
  delete from public.work_versions where work_id = p_work_id;
  delete from public.works where id = p_work_id;
  return v_paths;
end;
$$;
revoke all on function public.admin_delete_work(uuid) from public, anon;
grant execute on function public.admin_delete_work(uuid) to authenticated;
