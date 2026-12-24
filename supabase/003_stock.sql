-- What is at home: one row per product, with a status instead of amounts.
create table if not exists public.stock (
  id uuid primary key default gen_random_uuid(),
  en text not null check (length(trim(en)) between 1 and 120),
  nl text not null default '' check (length(nl) <= 120),
  brand text not null default '' check (length(brand) <= 120),
  grp text not null default 'Other' check (length(grp) <= 40),
  status text not null default 'in' check (status in ('in', 'low', 'out', 'check')),
  note text not null default '' check (length(note) <= 500),
  counts text not null default '' check (length(counts) <= 120), -- the ingredient this is in recipes
  swap text not null default '' check (length(swap) <= 120),     -- an ingredient it can stand in for
  updated_at timestamptz not null default now()
);
create unique index if not exists stock_en on public.stock (lower(en));
alter table public.stock enable row level security;
revoke all on public.stock from anon, authenticated;
grant select, insert, update, delete on public.stock to authenticated;
drop policy if exists "members use stock" on public.stock;
create policy "members use stock" on public.stock for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
drop trigger if exists stock_touch on public.stock;
create trigger stock_touch before update on public.stock for each row execute function private.touch();
notify pgrst, 'reload schema';
