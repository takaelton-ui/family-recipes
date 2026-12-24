-- Who sees which app. Safe to run again: it keeps the choices already made.
-- Run after 001_recipes.sql and library.sql. Extra links that should stay out of this public folder
-- are added in the SQL Editor: insert into public.family_apps (id, name, about, url, color, ink, sort) values (...);

alter table public.members add column if not exists admin boolean not null default false;
-- The first person in the list starts as the one who decides.
update public.members set admin = true
where user_id = (select user_id from public.members order by sort, name limit 1) and not exists (select 1 from public.members where admin);

create table if not exists public.family_apps (
  id text primary key check (id ~ '^[a-z0-9-]{1,30}$'),
  name text not null check (length(name) between 1 and 60),
  about text not null default '' check (length(about) <= 120),
  url text not null check (url ~ '^(/[^/]|https://)' and length(url) <= 500 and url !~ '["''<> ]'),
  color text not null default '#171112' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  ink text not null default '#ffffff' check (ink ~ '^#[0-9A-Fa-f]{6}$'),
  sort int not null default 100
);
do $$
declare first_time boolean := to_regclass('public.app_access') is null;
begin
  insert into public.family_apps (id, name, about, url, color, ink, sort) values
    ('recipes', 'Our Recipes', 'Recipes, meals for the week, groceries', '/family-recipes/', '#14342B', '#ffffff', 1),
    ('library', 'Our Library', 'Books and games at home, and who has them', '/family-recipes/library/', '#6B1428', '#ffffff', 2),
    ('labels', 'Home label printer', 'Labels for jars, cables and shelves', '/home-label-printer/', '#3D461E', '#ffffff', 3)
  on conflict (id) do nothing;
  if first_time then
    create table public.app_access (
      user_id uuid not null references public.members (user_id) on delete cascade,
      app text not null references public.family_apps (id) on delete cascade,
      primary key (user_id, app)
    );
    -- Everyone who is in the family list today keeps what they have.
    insert into public.app_access select m.user_id, a.id from public.members m cross join public.family_apps a where a.id in ('recipes', 'library', 'labels');
  end if;
end $$;

-- No policies on purpose: these two tables are only reached through the functions below.
alter table public.family_apps enable row level security;
alter table public.app_access enable row level security;
revoke all on public.family_apps, public.app_access from anon, authenticated;
-- Nobody can make themselves the one who decides.
revoke insert, update, delete on public.members from anon, authenticated;

create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members m where m.user_id = (select auth.uid()) and m.admin) $$;
create or replace function private.can_use(what text) returns boolean language sql stable security definer set search_path = ''
as $$ select private.is_admin() or exists (select 1 from public.app_access a where a.user_id = (select auth.uid()) and a.app = what) $$;
-- Everything of Our Recipes (recipes, groceries, planner, oven) already asks is_member(), so it now means: may use Our Recipes.
create or replace function private.is_member() returns boolean language sql stable security definer set search_path = ''
as $$ select private.can_use('recipes') $$;
revoke all on function private.is_admin(), private.can_use(text) from public;
grant execute on function private.is_admin(), private.can_use(text) to authenticated;

-- Our Library
do $$
declare p record; rule text := '(select private.can_use(''library''))'; own text := 'user_id = (select auth.uid())';
begin
  for p in select tablename t, policyname n, cmd from pg_policies where schemaname = 'public' and tablename in ('library_shelves', 'library_items', 'library_authors', 'library_marks') loop
    execute format('alter policy %I on public.%I', p.n, p.t)
      || case when p.cmd in ('SELECT', 'UPDATE', 'DELETE', 'ALL') then ' using (' || rule || case when p.t = 'library_marks' and p.cmd <> 'SELECT' then ' and ' || own else '' end || ')' else '' end
      || case when p.cmd in ('INSERT', 'UPDATE', 'ALL') then ' with check (' || rule || case when p.t = 'library_marks' then ' and ' || own else '' end || ')' else '' end;
  end loop;
end $$;
-- Someone with only the library sees book covers and their own photos, not the recipe photos.
drop policy if exists "library sees covers" on storage.objects;
create policy "library sees covers" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.can_use('library')) and (owner_id = (select auth.uid())::text or exists (select 1 from public.library_items i where i.cover_url = 'photo:' || name)));
drop policy if exists "library adds covers" on storage.objects;
create policy "library adds covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select private.can_use('library')));

-- What the apps ask
create or replace function public.my_apps() returns json language sql stable security definer set search_path = ''
as $$ select json_build_object('admin', private.is_admin(), 'apps', coalesce((select json_agg(json_build_object('id', a.id, 'name', a.name, 'about', a.about, 'url', a.url, 'color', a.color, 'ink', a.ink) order by a.sort, a.name) from public.family_apps a where private.can_use(a.id)), '[]')) $$;
create or replace function public.library_people() returns table (user_id uuid, name text, color text, sort int) language sql stable security definer set search_path = ''
as $$ select m.user_id, m.name, m.color, m.sort from public.members m where private.can_use('library') order by m.sort, m.name $$;

-- Only for the one who decides
create or replace function public.family_access() returns json language plpgsql stable security definer set search_path = ''
as $$ begin
  if not private.is_admin() then raise exception 'Only the person who manages the family can see this.'; end if;
  return json_build_object(
    'apps', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'about', a.about, 'url', a.url) order by a.sort, a.name), '[]') from public.family_apps a),
    'people', (select json_agg(json_build_object('id', m.user_id, 'name', m.name, 'email', u.email, 'admin', m.admin, 'apps', (select coalesce(json_agg(x.app), '[]') from public.app_access x where x.user_id = m.user_id)) order by m.sort, m.name) from public.members m join auth.users u on u.id = m.user_id));
end $$;
create or replace function public.family_set(person uuid, what text, allowed boolean) returns void language plpgsql security definer set search_path = ''
as $$ begin
  if not private.is_admin() then raise exception 'Only the person who manages the family can change this.'; end if;
  if allowed then insert into public.app_access (user_id, app) values (person, what) on conflict do nothing;
  else delete from public.app_access where user_id = person and app = what; end if;
end $$;
create or replace function public.family_add(mail text, called text) returns uuid language plpgsql security definer set search_path = ''
as $$ declare who uuid; n int; begin
  if not private.is_admin() then raise exception 'Only the person who manages the family can change this.'; end if;
  if length(trim(called)) not between 1 and 40 then raise exception 'Give a name of at most 40 letters.'; end if;
  select id into who from auth.users where lower(email) = lower(trim(mail));
  if who is null then raise exception 'NO_ACCOUNT'; end if;
  select count(*) into n from public.members;
  insert into public.members (user_id, name, color, sort) values (who, trim(called), (array['#1F4FA3', '#8A2F6B', '#0E6B5C', '#B4470F', '#5B3FA0', '#6B5A12'])[n % 6 + 1], n + 1) on conflict (user_id) do nothing;
  return who; -- sees no app until you choose one
end $$;
revoke all on function public.my_apps(), public.library_people(), public.family_access(), public.family_set(uuid, text, boolean), public.family_add(text, text) from public, anon;
grant execute on function public.my_apps(), public.library_people(), public.family_access(), public.family_set(uuid, text, boolean), public.family_add(text, text) to authenticated;
notify pgrst, 'reload schema';
