-- Week planner, cookbooks, guest menus, cooking diary, votes and the freezer. Safe to run twice; it changes nothing you already have.
create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  slot text not null default 'dinner' check (slot in ('breakfast', 'lunch', 'dinner')),
  recipe_id uuid references public.recipes (id) on delete cascade,
  title text not null default '' check (length(title) <= 120), -- a meal without a recipe, such as leftovers
  servings int not null default 1 check (servings between 1 and 99),
  created_at timestamptz not null default now(),
  check (recipe_id is not null or length(trim(title)) > 0)
);
create index if not exists meals_day on public.meals (day);
create index if not exists meals_recipe on public.meals (recipe_id);
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'book' check (kind in ('book', 'menu')),
  name text not null check (length(trim(name)) between 1 and 80),
  guests int check (guests between 1 and 99),
  serve_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.book_recipes (
  book_id uuid not null references public.books (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (book_id, recipe_id)
);
create index if not exists book_recipes_recipe on public.book_recipes (recipe_id);
create table if not exists public.diary (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  made_on date not null default current_date,
  note text not null default '' check (length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists diary_recipe on public.diary (recipe_id);
create table if not exists public.votes (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.members (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (recipe_id, user_id)
);
create index if not exists votes_user on public.votes (user_id);
create table if not exists public.ingredient_photos (
  key text primary key check (length(key) between 1 and 120 and key = lower(key)), -- your own photo of an ingredient
  photo_path text not null check (length(photo_path) <= 200)
);
alter table public.stock add column if not exists frozen boolean not null default false; -- lies in the freezer

do $$
declare t text;
begin
  foreach t in array array['meals', 'books', 'book_recipes', 'diary', 'votes', 'ingredient_photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['meals', 'books', 'book_recipes', 'diary', 'ingredient_photos'] loop
    execute format('drop policy if exists "members use %s" on public.%I', t, t);
    execute format('create policy "members use %s" on public.%I for all to authenticated using ((select private.is_member())) with check ((select private.is_member()))', t, t);
  end loop;
end $$;
-- Everyone in the family sees the votes; you add only your own. Clearing a planned dish removes both.
drop policy if exists "members read votes" on public.votes;
create policy "members read votes" on public.votes for select to authenticated using ((select private.is_member()));
drop policy if exists "members add own vote" on public.votes;
create policy "members add own vote" on public.votes for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_member()));
drop policy if exists "members clear votes" on public.votes;
create policy "members clear votes" on public.votes for delete to authenticated using ((select private.is_member()));
notify pgrst, 'reload schema';
select 'Ready' as result;
