-- Our Library: games inside a box, pieces, how to play, and scores. Safe to run again. Nothing you already have is deleted.
alter table public.library_items add column if not exists game jsonb not null default '{}'; -- {"type", "how", "house", "inside": [{"id", "name", "needs", …}], "pieces": [{"id", "name", "state"}]}
alter table public.library_items drop constraint if exists library_items_game_check;
alter table public.library_items add constraint library_items_game_check check (jsonb_typeof(game) = 'object' and length(game::text) <= 120000);

create table if not exists public.library_rounds (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.library_items (id) on delete cascade,
  unit text not null default '' check (length(unit) <= 12),   -- which game in the box; empty for a box with one game
  name text not null default '' check (length(name) <= 200),  -- its name on that day
  day date not null default current_date,
  who jsonb not null check (jsonb_typeof(who) = 'array' and jsonb_array_length(who) between 1 and 40 and length(who::text) <= 6000), -- [{"p": member or empty, "n": name, "w": won}]
  note text not null default '' check (length(note) <= 200),
  at timestamptz not null default now(),
  removed_at timestamptz -- removed scores are hidden, so "Undo" can bring them back
);
create index if not exists library_rounds_item on public.library_rounds (item_id);
alter table public.library_rounds enable row level security;
revoke all on public.library_rounds from anon, authenticated;
grant select, insert, update on public.library_rounds to authenticated;
drop policy if exists "library people see scores" on public.library_rounds;
drop policy if exists "library people add scores" on public.library_rounds;
drop policy if exists "library people change scores" on public.library_rounds;
create policy "library people see scores" on public.library_rounds for select to authenticated using ((select private.can_use('library')));
create policy "library people add scores" on public.library_rounds for insert to authenticated with check ((select private.can_use('library')));
create policy "library people change scores" on public.library_rounds for update to authenticated using ((select private.can_use('library'))) with check ((select private.can_use('library')));
notify pgrst, 'reload schema';
select 'Ready' as result;
