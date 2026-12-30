-- Our Recipes: the date on a pack and what is in it. Safe to run more than once.
alter table public.stock add column if not exists best_before date;
alter table public.stock add column if not exists pack text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'stock_pack_length' and conrelid = 'public.stock'::regclass) then
    alter table public.stock add constraint stock_pack_length check (length(pack) <= 60);
  end if;
end $$;
notify pgrst, 'reload schema';
select 'Ready' as result;
