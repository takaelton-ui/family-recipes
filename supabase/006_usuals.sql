-- What we buy often, so it can go on the grocery list in one tap.
create table if not exists public.usuals (
  key text primary key check (length(key) between 1 and 120 and key = lower(key)),
  en text not null check (length(trim(en)) between 1 and 120),
  nl text not null default '' check (length(nl) <= 120),
  grp text not null default 'Other' check (length(grp) <= 40),
  times int not null default 1 check (times >= 0), -- on how many shopping trips
  last_bought date,
  updated_at timestamptz not null default now()
);
alter table public.usuals enable row level security;
revoke all on public.usuals from anon, authenticated;
grant select, insert, update, delete on public.usuals to authenticated;
drop policy if exists "members use usuals" on public.usuals;
create policy "members use usuals" on public.usuals for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
drop trigger if exists usuals_touch on public.usuals;
create trigger usuals_touch before update on public.usuals for each row execute function private.touch();
notify pgrst, 'reload schema';
