-- Where each ingredient is bought: at Albert Heijn or somewhere else. Safe to run again.
create table if not exists public.buy_at (
  key text primary key check (length(key) between 1 and 120 and key = lower(key)), -- the ingredient
  ah boolean not null,
  updated_at timestamptz not null default now()
);
alter table public.buy_at enable row level security;
revoke all on public.buy_at from anon, authenticated;
grant select, insert, update, delete on public.buy_at to authenticated;
drop policy if exists "members use buy_at" on public.buy_at;
create policy "members use buy_at" on public.buy_at for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
drop trigger if exists buy_at_touch on public.buy_at;
create trigger buy_at_touch before update on public.buy_at for each row execute function private.touch();
notify pgrst, 'reload schema';
select 'Ready' as result;
