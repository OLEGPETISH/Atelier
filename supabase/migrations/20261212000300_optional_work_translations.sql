-- Work submissions require only Russian source text. Other locales are added
-- after the translation provider is configured; until then, clients fall back
-- to Russian rather than showing an empty page.
create or replace function public.create_work_draft(
  p_category_id uuid,
  p_team_member_id uuid,
  p_translations jsonb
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

  if not exists (
    select 1 from public.categories c
    where c.id = p_category_id and c.is_active
  ) then
    raise exception using errcode = '23503', message = 'Active category required';
  end if;

  if p_team_member_id is not null and not exists (
    select 1 from public.team_members t
    where t.id = p_team_member_id and t.is_active
  ) then
    raise exception using errcode = '23503', message = 'Active team member required';
  end if;

  if jsonb_typeof(p_translations) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Translations must be a JSON array';
  end if;

  if jsonb_array_length(p_translations) not between 1 and 3
    or not exists (
      select 1 from jsonb_array_elements(p_translations) item(value)
      where item.value ->> 'locale' = 'ru'
        and nullif(btrim(item.value ->> 'title'), '') is not null
    )
    or (
      select count(distinct item.value ->> 'locale')
      from jsonb_array_elements(p_translations) item(value)
    ) <> jsonb_array_length(p_translations)
    or exists (
      select 1 from jsonb_array_elements(p_translations) item(value)
      where item.value ->> 'locale' not in ('ru', 'ro', 'en')
        or nullif(btrim(item.value ->> 'title'), '') is null
    ) then
    raise exception using errcode = '22023', message = 'Russian title is required; other supported translations are optional';
  end if;

  insert into public.works (created_by)
  values (v_user_id)
  returning id into v_work_id;

  insert into public.work_versions (
    work_id, version_number, category_id, team_member_id, status, created_by
  )
  values (v_work_id, 1, p_category_id, p_team_member_id, 'draft', v_user_id)
  returning id into v_version_id;

  for v_translation in
    select item.value from jsonb_array_elements(p_translations) item(value)
  loop
    insert into public.work_translations (version_id, locale, slug, title, description)
    values (
      v_version_id,
      v_translation ->> 'locale',
      v_translation ->> 'slug',
      v_translation ->> 'title',
      coalesce(v_translation ->> 'description', '')
    );
  end loop;

  return query select v_work_id, v_version_id;
end;
$$;

revoke all on function public.create_work_draft(uuid, uuid, jsonb) from public, anon;
grant execute on function public.create_work_draft(uuid, uuid, jsonb) to authenticated;
