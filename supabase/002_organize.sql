-- Categories, cuisines and tags for recipes; groups and merges for the master ingredient list.
alter table public.recipes
  add column if not exists category text not null default '' check (length(category) <= 40),
  add column if not exists cuisine text not null default '' check (length(cuisine) <= 40),
  add column if not exists tags text[] not null default '{}' check (cardinality(tags) <= 20);
alter table public.recipes alter column servings drop not null, alter column servings drop default;
alter table public.ingredient_names
  add column if not exists grp text not null default '' check (length(grp) <= 40),
  add column if not exists same_as text not null default '' check (length(same_as) <= 80);
notify pgrst, 'reload schema';
