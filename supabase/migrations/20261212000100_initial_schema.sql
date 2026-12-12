-- Atelier: multilingual portfolio and role based moderation.
-- Apply this migration to a new Supabase project before enabling the app's data clients.

create type public.app_role as enum ('admin', 'editor');
create type public.work_status as enum ('draft', 'pending', 'published', 'rejected', 'archived');
create type public.review_decision as enum ('approved', 'rejected');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null default '' check (char_length(full_name) <= 160),
  role public.app_role not null default 'editor',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references public.profiles (id) on delete set null,
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.team_member_translations (
  team_member_id uuid not null references public.team_members (id) on delete cascade,
  locale text not null check (locale in ('ru', 'ro', 'en')),
  name text not null check (char_length(name) between 1 and 160),
  specialization text not null default '' check (char_length(specialization) <= 240),
  description text not null default '' check (char_length(description) <= 2000),
  primary key (team_member_id, locale)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.category_translations (
  category_id uuid not null references public.categories (id) on delete cascade,
  locale text not null check (locale in ('ru', 'ro', 'en')),
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  primary key (category_id, locale)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_translations (
  service_id uuid not null references public.services (id) on delete cascade,
  locale text not null check (locale in ('ru', 'ro', 'en')),
  title text not null check (char_length(title) between 1 and 180),
  description text not null default '' check (char_length(description) <= 3000),
  primary key (service_id, locale)
);

-- A work has one stable identity and multiple versions. An editor's new version can
-- be reviewed while the last approved version remains the one visitors can see.
create table public.works (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete restrict,
  published_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.work_versions (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works (id) on delete restrict,
  version_number integer not null check (version_number > 0),
  category_id uuid not null references public.categories (id) on delete restrict,
  team_member_id uuid references public.team_members (id) on delete set null,
  status public.work_status not null default 'draft',
  created_by uuid not null references public.profiles (id) on delete restrict,
  submitted_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (work_id, version_number),
  unique (id, work_id)
);

alter table public.works
  add constraint works_published_version_belongs_to_work
  foreign key (published_version_id, id)
  references public.work_versions (id, work_id)
  on delete restrict;

create table public.work_translations (
  version_id uuid not null references public.work_versions (id) on delete cascade,
  locale text not null check (locale in ('ru', 'ro', 'en')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 180),
  description text not null default '' check (char_length(description) <= 10000),
  primary key (version_id, locale),
  unique (locale, slug)
);

create table public.work_images (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.work_versions (id) on delete cascade,
  draft_path text not null unique,
  published_path text unique,
  is_cover boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);

create unique index work_images_one_cover_per_version
  on public.work_images (version_id) where is_cover;

create table public.work_image_translations (
  image_id uuid not null references public.work_images (id) on delete cascade,
  locale text not null check (locale in ('ru', 'ro', 'en')),
  alt_text text not null default '' check (char_length(alt_text) <= 300),
  primary key (image_id, locale)
);

create table public.work_reviews (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.work_versions (id) on delete restrict,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  decision public.review_decision not null,
  comment text check (comment is null or char_length(comment) <= 3000),
  created_at timestamptz not null default now(),
  constraint rejected_review_requires_comment
    check (decision <> 'rejected' or nullif(trim(comment), '') is not null)
);

create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique check (setting_key ~ '^[a-z][a-z0-9_]*$'),
  setting_value jsonb not null default 'null'::jsonb,
  is_public boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index works_created_by_idx on public.works (created_by);
create index work_versions_work_status_idx on public.work_versions (work_id, status, version_number desc);
create index work_versions_category_idx on public.work_versions (category_id);
create index work_versions_created_by_idx on public.work_versions (created_by);
create index work_reviews_version_created_idx on public.work_reviews (version_id, created_at desc);
create index team_members_active_order_idx on public.team_members (is_active, sort_order);
create index categories_active_order_idx on public.categories (is_active, sort_order);
create index services_active_order_idx on public.services (is_active, sort_order);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger team_members_touch_updated_at before update on public.team_members
  for each row execute function public.touch_updated_at();
create trigger categories_touch_updated_at before update on public.categories
  for each row execute function public.touch_updated_at();
create trigger services_touch_updated_at before update on public.services
  for each row execute function public.touch_updated_at();
create trigger works_touch_updated_at before update on public.works
  for each row execute function public.touch_updated_at();
create trigger work_versions_touch_updated_at before update on public.work_versions
  for each row execute function public.touch_updated_at();
create trigger site_settings_touch_updated_at before update on public.site_settings
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, is_active)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'editor', false)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- These SECURITY DEFINER helpers avoid recursive RLS policies without trusting
-- user-editable auth metadata for access decisions.
create or replace function public.can_manage_site()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.is_active
  );
$$;

create or replace function public.is_active_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active
      and p.role in ('admin', 'editor')
  );
$$;

create or replace function public.owns_work(target_work_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.works w
    join public.profiles p on p.id = w.created_by
    where w.id = target_work_id and p.id = (select auth.uid()) and p.is_active
  );
$$;

create or replace function public.can_edit_work_version(target_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.work_versions v
    join public.works w on w.id = v.work_id
    join public.profiles p on p.id = w.created_by
    where v.id = target_version_id and p.id = (select auth.uid()) and p.is_active
      and v.status in ('draft', 'rejected')
  );
$$;

create or replace function public.can_read_work_version(target_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.work_versions v
    join public.works w on w.id = v.work_id
    where v.id = target_version_id
      and (
        (w.published_version_id = v.id and v.status = 'published')
        or public.can_manage_site()
        or public.owns_work(w.id)
      )
  );
$$;

create or replace function public.guard_editor_work_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.can_manage_site() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'draft' or new.published_at is not null or new.submitted_at is not null then
      raise exception 'Editors can only create draft work versions';
    end if;
    return new;
  end if;

  if new.work_id <> old.work_id
    or new.version_number <> old.version_number
    or new.created_by <> old.created_by
    or new.published_at is distinct from old.published_at
    or old.status not in ('draft', 'rejected')
    or new.status not in ('draft', 'pending', 'rejected') then
    raise exception 'Invalid editor work version change';
  end if;

  if new.status = 'pending' and old.status <> 'pending' then
    new.submitted_at := now();
  elsif new.status <> 'pending' then
    new.submitted_at := null;
  end if;
  return new;
end;
$$;

create trigger work_versions_guard_editor
  before insert or update on public.work_versions
  for each row execute function public.guard_editor_work_version();

create or replace function public.guard_editor_published_image_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.can_manage_site() then
    if tg_op = 'INSERT' and new.published_path is not null then
      raise exception 'Editors cannot publish image paths';
    end if;
    if tg_op = 'UPDATE' and new.published_path is distinct from old.published_path then
      raise exception 'Editors cannot publish image paths';
    end if;
  end if;
  return new;
end;
$$;

create trigger work_images_guard_editor_path
  before insert or update on public.work_images
  for each row execute function public.guard_editor_published_image_path();

revoke all on function public.can_manage_site() from public, anon;
revoke all on function public.is_active_editor() from public, anon;
revoke all on function public.owns_work(uuid) from public, anon;
revoke all on function public.can_edit_work_version(uuid) from public, anon;
revoke all on function public.can_read_work_version(uuid) from public, anon;
grant execute on function public.can_manage_site() to authenticated;
grant execute on function public.is_active_editor() to authenticated;
grant execute on function public.owns_work(uuid) to authenticated;
grant execute on function public.can_edit_work_version(uuid) to authenticated;
grant execute on function public.can_read_work_version(uuid) to authenticated;
grant execute on function public.can_manage_site() to anon;
grant execute on function public.owns_work(uuid) to anon;
grant execute on function public.can_edit_work_version(uuid) to anon;
grant execute on function public.can_read_work_version(uuid) to anon;

alter table public.profiles enable row level security;
alter table public.team_members enable row level security;
alter table public.team_member_translations enable row level security;
alter table public.categories enable row level security;
alter table public.category_translations enable row level security;
alter table public.services enable row level security;
alter table public.service_translations enable row level security;
alter table public.works enable row level security;
alter table public.work_versions enable row level security;
alter table public.work_translations enable row level security;
alter table public.work_images enable row level security;
alter table public.work_image_translations enable row level security;
alter table public.work_reviews enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.profiles, public.team_members, public.team_member_translations,
  public.categories, public.category_translations, public.services, public.service_translations,
  public.works, public.work_versions, public.work_translations, public.work_images,
  public.work_image_translations, public.work_reviews, public.site_settings
from anon, authenticated;

grant select on public.team_members, public.team_member_translations,
  public.categories, public.category_translations, public.services, public.service_translations,
  public.works, public.work_versions, public.work_translations, public.work_images,
  public.work_image_translations, public.site_settings to anon;
grant select, insert, update, delete on public.profiles, public.team_members,
  public.team_member_translations, public.categories, public.category_translations,
  public.services, public.service_translations, public.works, public.work_versions,
  public.work_translations, public.work_images, public.work_image_translations,
  public.work_reviews, public.site_settings to authenticated;

create policy "profiles: self or admin read" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.can_manage_site());
create policy "profiles: admin manage" on public.profiles
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

create policy "team: public active read" on public.team_members
  for select to anon, authenticated using (is_active or public.can_manage_site());
create policy "team: admin manage" on public.team_members
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());
create policy "team translations: public active read" on public.team_member_translations
  for select to anon, authenticated using (
    exists (select 1 from public.team_members t where t.id = team_member_id and t.is_active)
    or public.can_manage_site()
  );
create policy "team translations: admin manage" on public.team_member_translations
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

create policy "categories: public active read" on public.categories
  for select to anon, authenticated using (is_active or public.can_manage_site());
create policy "categories: admin manage" on public.categories
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());
create policy "category translations: public active read" on public.category_translations
  for select to anon, authenticated using (
    exists (select 1 from public.categories c where c.id = category_id and c.is_active)
    or public.can_manage_site()
  );
create policy "category translations: admin manage" on public.category_translations
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

create policy "services: public active read" on public.services
  for select to anon, authenticated using (is_active or public.can_manage_site());
create policy "services: admin manage" on public.services
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());
create policy "service translations: public active read" on public.service_translations
  for select to anon, authenticated using (
    exists (select 1 from public.services s where s.id = service_id and s.is_active)
    or public.can_manage_site()
  );
create policy "service translations: admin manage" on public.service_translations
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

create policy "works: public or owner or admin read" on public.works
  for select to anon, authenticated using (
    public.can_read_work_version(published_version_id)
    or public.owns_work(id) or public.can_manage_site()
  );
create policy "works: active editor create own" on public.works
  for insert to authenticated with check (
    created_by = (select auth.uid()) and published_version_id is null
    and public.is_active_editor()
  );
create policy "works: admin manage" on public.works
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

create policy "work versions: public published or owner or admin read" on public.work_versions
  for select to anon, authenticated using (
    public.can_read_work_version(id) or (status = 'published' and exists (
      select 1 from public.works w where w.id = work_id and w.published_version_id = id
    ))
  );
create policy "work versions: editor create draft" on public.work_versions
  for insert to authenticated with check (
    status = 'draft' and created_by = (select auth.uid()) and public.owns_work(work_id)
    and public.is_active_editor()
  );
create policy "work versions: owner edit draft or rejected" on public.work_versions
  for update to authenticated using (
    public.can_edit_work_version(id) and public.owns_work(work_id)
  ) with check (
    public.owns_work(work_id) and created_by = (select auth.uid())
    and status in ('draft', 'rejected', 'pending') and public.is_active_editor()
  );
create policy "work versions: admin manage" on public.work_versions
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

create policy "work translations: readable version" on public.work_translations
  for select to anon, authenticated using (public.can_read_work_version(version_id));
create policy "work translations: editor manage draft" on public.work_translations
  for all to authenticated using (
    public.can_edit_work_version(version_id) or public.can_manage_site()
  ) with check (
    public.can_edit_work_version(version_id) or public.can_manage_site()
  );

create policy "work images: published or owner or admin read" on public.work_images
  for select to anon, authenticated using (
    (published_path is not null and public.can_read_work_version(version_id))
    or public.can_edit_work_version(version_id) or public.can_manage_site()
  );
create policy "work images: editor manage draft" on public.work_images
  for all to authenticated using (
    public.can_edit_work_version(version_id) or public.can_manage_site()
  ) with check (
    public.can_edit_work_version(version_id) or public.can_manage_site()
  );
create policy "work image translations: readable image" on public.work_image_translations
  for select to anon, authenticated using (
    exists (select 1 from public.work_images i where i.id = image_id and (
      (i.published_path is not null and public.can_read_work_version(i.version_id))
      or public.can_edit_work_version(i.version_id) or public.can_manage_site()
    ))
  );
create policy "work image translations: editor manage draft" on public.work_image_translations
  for all to authenticated using (
    exists (select 1 from public.work_images i where i.id = image_id and (
      public.can_edit_work_version(i.version_id) or public.can_manage_site()
    ))
  ) with check (
    exists (select 1 from public.work_images i where i.id = image_id and (
      public.can_edit_work_version(i.version_id) or public.can_manage_site()
    ))
  );

create policy "work reviews: owner history or admin" on public.work_reviews
  for select to authenticated using (
    exists (select 1 from public.work_versions v where v.id = version_id and (
      public.owns_work(v.work_id) or public.can_manage_site()
    ))
  );
create policy "work reviews: admin create" on public.work_reviews
  for insert to authenticated with check (
    reviewer_id = (select auth.uid()) and public.can_manage_site()
  );
create policy "site settings: public settings or admin read" on public.site_settings
  for select to anon, authenticated using (
    (is_public and setting_key in ('business_name', 'phone', 'whatsapp', 'telegram', 'address', 'hours', 'email'))
    or public.can_manage_site()
  );
create policy "site settings: admin manage" on public.site_settings
  for all to authenticated using (public.can_manage_site()) with check (public.can_manage_site());

-- Draft uploads are private. A server-only moderation action copies approved assets
-- into the public bucket and then fills work_images.published_path.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('atelier-drafts', 'atelier-drafts', false, 8388608,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('atelier-published', 'atelier-published', true, 8388608,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "draft uploads: owner or admin read" on storage.objects
  for select to authenticated using (
    bucket_id = 'atelier-drafts'
    and (public.can_manage_site() or public.can_edit_work_version((storage.foldername(name))[2]::uuid))
  );
create policy "draft uploads: owner can upload to editable version" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'atelier-drafts' and public.is_active_editor()
    and public.can_edit_work_version((storage.foldername(name))[2]::uuid)
    and public.owns_work((storage.foldername(name))[1]::uuid)
  );
create policy "draft uploads: owner can delete editable version" on storage.objects
  for delete to authenticated using (
    bucket_id = 'atelier-drafts'
    and (public.can_manage_site() or (
      public.can_edit_work_version((storage.foldername(name))[2]::uuid)
      and public.owns_work((storage.foldername(name))[1]::uuid)
    ))
  );

-- Initial editable categories and services, with one translation per supported locale.
insert into public.categories (id, slug, sort_order) values
  ('10000000-0000-4000-8000-000000000001', 'made-to-measure', 1),
  ('10000000-0000-4000-8000-000000000002', 'repairs-alterations', 2),
  ('10000000-0000-4000-8000-000000000003', 'clothing-remake', 3);
insert into public.category_translations (category_id, locale, name, description) values
  ('10000000-0000-4000-8000-000000000001', 'ru', 'Пошив одежды', 'Индивидуальный пошив одежды.'),
  ('10000000-0000-4000-8000-000000000001', 'ro', 'Croitorie la comandă', 'Haine create la comandă.'),
  ('10000000-0000-4000-8000-000000000001', 'en', 'Made-to-measure', 'Clothing made to your measurements.'),
  ('10000000-0000-4000-8000-000000000002', 'ru', 'Ремонт и подгонка одежды', 'Ремонт и точная подгонка одежды.'),
  ('10000000-0000-4000-8000-000000000002', 'ro', 'Reparații și ajustări', 'Reparații și ajustări de haine.'),
  ('10000000-0000-4000-8000-000000000002', 'en', 'Repairs and alterations', 'Clothing repairs and precise alterations.'),
  ('10000000-0000-4000-8000-000000000003', 'ru', 'Переделка одежды', 'Обновление и переделка готовой одежды.'),
  ('10000000-0000-4000-8000-000000000003', 'ro', 'Transformarea hainelor', 'Reînnoirea și transformarea hainelor existente.'),
  ('10000000-0000-4000-8000-000000000003', 'en', 'Clothing remade', 'Refreshing and transforming existing garments.');

insert into public.services (id, slug, sort_order) values
  ('20000000-0000-4000-8000-000000000001', 'made-to-measure', 1),
  ('20000000-0000-4000-8000-000000000002', 'repairs-alterations', 2),
  ('20000000-0000-4000-8000-000000000003', 'clothing-remake', 3);
insert into public.service_translations (service_id, locale, title, description) values
  ('20000000-0000-4000-8000-000000000001', 'ru', 'Пошив одежды', 'Индивидуальный пошив по вашим меркам и пожеланиям.'),
  ('20000000-0000-4000-8000-000000000001', 'ro', 'Croitorie la comandă', 'Croitorie după măsurile și preferințele tale.'),
  ('20000000-0000-4000-8000-000000000001', 'en', 'Made-to-measure', 'Custom tailoring shaped around your measurements and ideas.'),
  ('20000000-0000-4000-8000-000000000002', 'ru', 'Ремонт и подгонка одежды', 'Ремонт и подгонка одежды для точной посадки.'),
  ('20000000-0000-4000-8000-000000000002', 'ro', 'Reparații și ajustări', 'Repararea și ajustarea hainelor pentru o croială potrivită.'),
  ('20000000-0000-4000-8000-000000000002', 'en', 'Repairs and alterations', 'Clothing repairs and alterations for a considered fit.'),
  ('20000000-0000-4000-8000-000000000003', 'ru', 'Переделка одежды', 'Новая форма и детали для вещей, которые хочется носить дальше.'),
  ('20000000-0000-4000-8000-000000000003', 'ro', 'Transformarea hainelor', 'O formă nouă pentru hainele pe care vrei să le porți în continuare.'),
  ('20000000-0000-4000-8000-000000000003', 'en', 'Clothing remade', 'A new shape for garments you want to keep wearing.');
