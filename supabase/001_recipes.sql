-- Family recipes: only people listed in public.members can read or change anything.
create schema if not exists private;

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  color text not null default '#1F4FA3' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort int not null default 0
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  owner_id uuid references public.members (user_id) on delete set null, -- null: belongs to both
  servings int not null default 4 check (servings between 1 and 99),
  minutes int check (minutes between 1 and 6000),
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array'),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array'), -- [{"text", "photo"}]
  notes text not null default '',
  source text not null default 'typed' check (source in ('typed', 'text', 'onenote', 'web', 'photo', 'file')),
  source_url text not null default '' check (source_url = '' or source_url ~* '^https?://'),
  video_url text not null default '' check (video_url = '' or video_url ~ '^https://youtu\.be/[A-Za-z0-9_-]{11}(\?t=[0-9]+)?$'),
  onenote_id text unique,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipes_owner on public.recipes (owner_id);

create table public.ratings (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null references public.members (user_id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  primary key (recipe_id, user_id)
);
create index ratings_user on public.ratings (user_id);

-- Dutch names you corrected or added yourselves; these win over the built-in list.
create table public.ingredient_names (
  en text primary key check (length(en) between 1 and 80 and en = lower(en)),
  nl text not null check (length(nl) between 1 and 80)
);

create function private.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members m where m.user_id = (select auth.uid())) $$;
revoke all on function private.is_member() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_member() to authenticated;

create function private.touch() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;
create trigger recipes_touch before update on public.recipes for each row execute function private.touch();

alter table public.members enable row level security;
alter table public.recipes enable row level security;
alter table public.ratings enable row level security;
alter table public.ingredient_names enable row level security;

revoke all on public.members, public.recipes, public.ratings, public.ingredient_names from anon, authenticated;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.recipes, public.ratings, public.ingredient_names to authenticated;

create policy "members read members" on public.members for select to authenticated using ((select private.is_member()));
create policy "members use recipes" on public.recipes for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
create policy "members use names" on public.ingredient_names for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
create policy "members read ratings" on public.ratings for select to authenticated using ((select private.is_member()));
create policy "add own rating" on public.ratings for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member()));
create policy "change own rating" on public.ratings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select private.is_member()));
create policy "remove own rating" on public.ratings for delete to authenticated using (user_id = (select auth.uid()));

-- Private photo storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg']);
create policy "members see photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.is_member()));
create policy "members add photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select private.is_member()));
create policy "members remove photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select private.is_member()));
