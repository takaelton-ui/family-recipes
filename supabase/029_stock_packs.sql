-- Our Recipes: one ingredient, several packs. Each pack has its own brand, size and date. Safe to run more than once.
alter table public.stock add column if not exists best_before date;
alter table public.stock add column if not exists pack text not null default '';
alter table public.stock add column if not exists packs jsonb not null default '[]'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'stock_packs_list' and conrelid = 'public.stock'::regclass) then
    alter table public.stock add constraint stock_packs_list check (jsonb_typeof(packs) = 'array' and length(packs::text) <= 8000);
  end if;
end $$;
notify pgrst, 'reload schema';
select 'Ready' as result;
