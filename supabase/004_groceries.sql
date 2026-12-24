-- The recipes you plan to cook, and what you ticked, added or removed on the grocery list.
create table if not exists public.plan (
  recipe_id uuid primary key references public.recipes (id) on delete cascade,
  servings int not null default 1 check (servings between 1 and 99),
  created_at timestamptz not null default now()
);
create table if not exists public.groceries (
  key text primary key check (length(key) between 1 and 120 and key = lower(key)),
  en text not null default '' check (length(en) <= 120),
  nl text not null default '' check (length(nl) <= 120),
  grp text not null default 'Other' check (length(grp) <= 40),
  amount text not null default '' check (length(amount) <= 60),
  wanted boolean not null default false, -- added by hand
  done boolean not null default false,   -- in the basket
  hidden boolean not null default false, -- not this time
  updated_at timestamptz not null default now()
);
alter table public.plan enable row level security;
alter table public.groceries enable row level security;
revoke all on public.plan, public.groceries from anon, authenticated;
grant select, insert, update, delete on public.plan, public.groceries to authenticated;
drop policy if exists "members use plan" on public.plan;
create policy "members use plan" on public.plan for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
drop policy if exists "members use groceries" on public.groceries;
create policy "members use groceries" on public.groceries for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
drop trigger if exists groceries_touch on public.groceries;
create trigger groceries_touch before update on public.groceries for each row execute function private.touch();
notify pgrst, 'reload schema';
