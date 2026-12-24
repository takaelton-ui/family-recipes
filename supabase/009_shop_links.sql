-- Where we buy an ingredient: links to shops other than Albert Heijn (that one is in ah_products).
create table if not exists public.shop_links (
  id uuid primary key default gen_random_uuid(),
  key text not null check (length(key) between 1 and 120 and key = lower(key)), -- the ingredient
  url text not null check (url ~* '^https?://' and length(url) <= 2000),
  name text not null default '' check (length(name) <= 160),
  shop text not null default '' check (length(shop) <= 80),
  created_at timestamptz not null default now(),
  unique (key, url)
);
alter table public.shop_links enable row level security;
revoke all on public.shop_links from anon, authenticated;
grant select, insert, update, delete on public.shop_links to authenticated;
drop policy if exists "members use shop_links" on public.shop_links;
create policy "members use shop_links" on public.shop_links for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
notify pgrst, 'reload schema';
select 'Ready' as result;
