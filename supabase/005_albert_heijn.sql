-- Which Albert Heijn product you buy for an ingredient. The number comes from the product's page on ah.nl.
create table if not exists public.ah_products (
  key text primary key check (length(key) between 1 and 120 and key = lower(key)),
  product_id int not null check (product_id between 1 and 9999999),
  name text not null default '' check (length(name) <= 120),
  updated_at timestamptz not null default now()
);
alter table public.ah_products enable row level security;
revoke all on public.ah_products from anon, authenticated;
grant select, insert, update, delete on public.ah_products to authenticated;
drop policy if exists "members use ah_products" on public.ah_products;
create policy "members use ah_products" on public.ah_products for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
drop trigger if exists ah_products_touch on public.ah_products;
create trigger ah_products_touch before update on public.ah_products for each row execute function private.touch();
-- A start with common basics. Your own choices are never overwritten.
insert into public.ah_products (key, product_id, name) values
  ('milk', 1524, 'AH Volle melk, 1 l'), ('eggs', 1530, 'AH Verse scharreleieren M L, 10 stuks'), ('butter', 193236, 'AH Roomboter ongezouten, 250 g'),
  ('olive oil', 48897, 'AH Olijfolie extra vierge, 0,5 l'), ('sunflower oil', 906, 'AH Zonnebloemolie, 1 l'), ('vegetable oil', 906, 'AH Zonnebloemolie, 1 l'),
  ('garlic', 4160, 'AH Knoflook, 2 stuks'), ('onions', 4083, 'AH Gele uien, 1 kg'), ('carrots', 4076, 'AH Winterpeen, 1 kg'),
  ('cream', 509631, 'AH Kookroom, 250 ml'), ('sugar', 511002, 'AH Kristalsuiker, 1 kg'), ('lemons', 230708, 'AH Citroen, per stuk')
on conflict do nothing;
notify pgrst, 'reload schema';
