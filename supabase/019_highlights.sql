-- Our Library: highlights, sentences worth keeping from a book. Safe to run again. Nothing you already have is changed.
create table if not exists public.library_quotes (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.library_items (id) on delete cascade,
  quote text not null check (length(trim(quote)) between 1 and 2000),
  page text not null default '' check (length(page) <= 12),
  note text not null default '' check (length(note) <= 500),
  by_id uuid default auth.uid() references public.members (user_id) on delete set null, -- who saved it
  at timestamptz not null default now(),
  removed_at timestamptz -- removed highlights are hidden, so "Undo" can bring them back
);
create index if not exists library_quotes_item on public.library_quotes (item_id);
create index if not exists library_quotes_by on public.library_quotes (by_id);
alter table public.library_quotes enable row level security;
revoke all on public.library_quotes from anon, authenticated;
grant select, insert, update on public.library_quotes to authenticated;
drop policy if exists "library people see highlights" on public.library_quotes;
drop policy if exists "library people add highlights" on public.library_quotes;
drop policy if exists "library people change highlights" on public.library_quotes;
create policy "library people see highlights" on public.library_quotes for select to authenticated using ((select private.can_use('library')));
create policy "library people add highlights" on public.library_quotes for insert to authenticated with check (by_id = (select auth.uid()) and (select private.can_use('library')));
create policy "library people change highlights" on public.library_quotes for update to authenticated using ((select private.can_use('library'))) with check ((select private.can_use('library')));
notify pgrst, 'reload schema';
select 'Ready' as result;
