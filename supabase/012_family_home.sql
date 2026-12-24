-- The family home page: which game is chosen for an evening. Safe to run again. Run after 010_family_access.sql.
create table if not exists public.game_nights (
  day date primary key,
  item_id uuid not null references public.library_items (id) on delete cascade
);
create index if not exists game_nights_item on public.game_nights (item_id);
alter table public.game_nights enable row level security;
revoke all on public.game_nights from anon, authenticated;
grant select, insert, update, delete on public.game_nights to authenticated;
drop policy if exists "library people choose a game" on public.game_nights;
create policy "library people choose a game" on public.game_nights for all to authenticated
  using ((select private.can_use('library'))) with check ((select private.can_use('library')));
notify pgrst, 'reload schema';
