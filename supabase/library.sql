-- Our Library: books and games at home. Uses the same family list (public.members) as the recipes.
-- Safe to run more than once. Run 001_recipes.sql first.
-- 010_family_access.sql decides per person; until it has run, everyone in the family list may use the library.
do $$ begin
  if to_regprocedure('private.can_use(text)') is null then
    execute 'create function private.can_use(what text) returns boolean language sql stable security definer set search_path = '''' as ''select private.is_member()''';
    revoke all on function private.can_use(text) from public;
    grant execute on function private.can_use(text) to authenticated;
  end if;
end $$;

create table if not exists public.library_shelves (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  sort int not null default 0,
  removed_at timestamptz
);

create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'book' check (kind in ('book', 'game')),
  title text not null check (length(trim(title)) between 1 and 200),
  authors text not null default '' check (length(authors) <= 200),
  series text not null default '' check (length(series) <= 200),
  series_no text not null default '' check (length(series_no) <= 10),
  publisher text not null default '' check (length(publisher) <= 200),
  year text not null default '' check (year ~ '^([0-9]{4})?$'),
  isbn text not null default '' check (isbn ~ '^([0-9]{13}|[0-9]{9}[0-9X])?$'),
  language text not null default '' check (length(language) <= 40),
  genre text not null default '' check (length(genre) <= 40),
  pages int not null default 0 check (pages between 0 and 9999),
  min_players int not null default 0 check (min_players between 0 and 99),
  max_players int not null default 0 check (max_players between 0 and 99),
  minutes int not null default 0 check (minutes between 0 and 999),
  age int not null default 0 check (age between 0 and 99),
  cover_url text not null default '' check (cover_url = '' or cover_url ~ '^https://(books\.google\.com|covers\.openlibrary\.org)/'),
  shelf_id uuid references public.library_shelves (id) on delete set null,
  owner_id uuid references public.members (user_id) on delete set null, -- null: belongs to everyone
  wish boolean not null default false,
  notes text not null default '' check (length(notes) <= 3000),
  loan jsonb check (loan is null or jsonb_typeof(loan) = 'object'),          -- {"to", "since", "due"}
  loans jsonb not null default '[]' check (jsonb_typeof(loans) = 'array'),   -- earlier loans
  played jsonb not null default '[]' check (jsonb_typeof(played) = 'array'), -- dates a game was played
  added date not null default current_date,
  removed_at timestamptz -- removed items are hidden, so "Undo" can bring them back
);
create index if not exists library_items_shelf on public.library_items (shelf_id);
create index if not exists library_items_owner on public.library_items (owner_id);

create table if not exists public.library_marks (
  item_id uuid not null references public.library_items (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.members (user_id) on delete cascade,
  status text not null default '' check (status in ('', 'reading', 'read')),
  stars int not null default 0 check (stars between 0 and 5),
  primary key (item_id, user_id)
);
create index if not exists library_marks_user on public.library_marks (user_id);

-- Added later: summaries, information about authors, and your own cover photos.
alter table public.library_items add column if not exists summary text not null default '' check (length(summary) <= 4000);
alter table public.library_items add column if not exists reviews text not null default '' check (length(reviews) <= 6000);
alter table public.library_items add column if not exists summary_from text not null default '' check (length(summary_from) <= 80);
alter table public.library_items drop constraint if exists library_items_cover_url_check;
alter table public.library_items add constraint library_items_cover_url_check
  check (cover_url = '' or cover_url ~ '^https://(books\.google\.com|covers\.openlibrary\.org)/' or cover_url ~ '^photo:[0-9a-f-]{36}\.jpg$');
create table if not exists public.library_authors (
  name text primary key check (length(trim(name)) between 1 and 200),
  about text not null default '' check (length(about) <= 4000), -- empty: looked for and nothing found, or not the right person
  about_from text not null default '' check (length(about_from) <= 80),
  about_url text not null default '' check (about_url = '' or about_url ~ '^https://(openlibrary\.org|[a-z]+\.wikipedia\.org)/')
);
alter table public.library_authors enable row level security;
revoke all on public.library_authors from anon, authenticated;
grant select, insert, update on public.library_authors to authenticated;
drop policy if exists "members read authors" on public.library_authors;
drop policy if exists "members add authors" on public.library_authors;
drop policy if exists "members change authors" on public.library_authors;
create policy "members read authors" on public.library_authors for select to authenticated using ((select private.can_use('library')));
create policy "members add authors" on public.library_authors for insert to authenticated with check ((select private.can_use('library')));
create policy "members change authors" on public.library_authors for update to authenticated using ((select private.can_use('library'))) with check ((select private.can_use('library')));

alter table public.library_shelves enable row level security;
alter table public.library_items enable row level security;
alter table public.library_marks enable row level security;
revoke all on public.library_shelves, public.library_items, public.library_marks from anon, authenticated;
grant select, insert, update on public.library_shelves, public.library_items, public.library_marks to authenticated;

drop policy if exists "members read shelves" on public.library_shelves;
drop policy if exists "members add shelves" on public.library_shelves;
drop policy if exists "members change shelves" on public.library_shelves;
create policy "members read shelves" on public.library_shelves for select to authenticated using ((select private.can_use('library')));
create policy "members add shelves" on public.library_shelves for insert to authenticated with check ((select private.can_use('library')));
create policy "members change shelves" on public.library_shelves for update to authenticated using ((select private.can_use('library'))) with check ((select private.can_use('library')));

drop policy if exists "members read items" on public.library_items;
drop policy if exists "members add items" on public.library_items;
drop policy if exists "members change items" on public.library_items;
create policy "members read items" on public.library_items for select to authenticated using ((select private.can_use('library')));
create policy "members add items" on public.library_items for insert to authenticated with check ((select private.can_use('library')));
create policy "members change items" on public.library_items for update to authenticated using ((select private.can_use('library'))) with check ((select private.can_use('library')));

drop policy if exists "members read marks" on public.library_marks;
drop policy if exists "add own mark" on public.library_marks;
drop policy if exists "change own mark" on public.library_marks;
create policy "members read marks" on public.library_marks for select to authenticated using ((select private.can_use('library')));
create policy "add own mark" on public.library_marks for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_use('library')));
create policy "change own mark" on public.library_marks for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select private.can_use('library')));

-- Our Library: PhD theses. Safe to run again. Nothing is deleted or changed in what you already have.
alter table public.library_items add column if not exists thesis jsonb not null default '{}'; -- {"uni", "group", "defended", "supervisors", "doi", "link", "field", "topics", "know"}
alter table public.library_items drop constraint if exists library_items_thesis_check;
alter table public.library_items add constraint library_items_thesis_check check (jsonb_typeof(thesis) = 'object' and length(thesis::text) <= 6000);
alter table public.library_items drop constraint if exists library_items_kind_check;
alter table public.library_items add constraint library_items_kind_check check (kind in ('book', 'game', 'thesis'));
alter table public.library_items drop constraint if exists library_items_summary_check; -- an abstract is longer than the back of a book
alter table public.library_items add constraint library_items_summary_check check (length(summary) <= 8000);
