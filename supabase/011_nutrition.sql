-- Nutrition of a recipe: totals for the whole recipe, so changing the number of servings needs no new estimate.
create table if not exists public.nutrition (
  recipe_id uuid primary key references public.recipes (id) on delete cascade,
  kcal numeric not null check (kcal >= 0),
  protein numeric not null default 0 check (protein >= 0),
  carbs numeric not null default 0 check (carbs >= 0),
  sugar numeric not null default 0 check (sugar >= 0),
  fat numeric not null default 0 check (fat >= 0),
  saturated numeric not null default 0 check (saturated >= 0),
  fibre numeric not null default 0 check (fibre >= 0),
  salt numeric not null default 0 check (salt >= 0),
  source text not null default 'ai' check (source in ('ai', 'web')),
  mark text not null default '' check (length(mark) <= 40), -- changes when the ingredients change
  updated_at timestamptz not null default now()
);
alter table public.nutrition enable row level security;
revoke all on public.nutrition from anon, authenticated;
grant select, insert, update, delete on public.nutrition to authenticated;
drop policy if exists "members use nutrition" on public.nutrition;
create policy "members use nutrition" on public.nutrition for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
notify pgrst, 'reload schema';
select 'Ready' as result;
