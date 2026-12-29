-- The files of the home plans (Excel orders and PDFs), shown on the family home page under Files.
-- The files themselves are locked and stand in files/ of this public folder. The keys are only here, for people who may use "files".
-- Safe to run again.
create table if not exists public.house_files (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  room text not null check (length(room) between 1 and 60),
  name text not null check (length(name) between 1 and 120 and name !~ '[/\\]'),
  about text not null default '' check (length(about) <= 160),
  path text not null check (path ~ '^[0-9a-f]{24}\.bin$'),
  key text not null check (key ~ '^[A-Za-z0-9+/]{43}=$'),
  size integer not null default 0,
  sort integer not null default 0,
  changed_at timestamptz not null default now()
);
alter table public.house_files enable row level security;
revoke all on public.house_files from anon, authenticated;
grant select on public.house_files to authenticated;
drop policy if exists "files people see" on public.house_files;
create policy "files people see" on public.house_files for select to authenticated using ((select private.can_use('files')));
insert into public.family_apps (id, name, about, url, color, ink, sort)
values ('files', 'Files', 'Panel orders, shopping lists and building manuals, as Excel and PDF', '/family-recipes/home/#files', '#3B2A4A', '#ffffff', 5)
on conflict (id) do nothing;
