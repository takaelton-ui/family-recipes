-- The link with the oven. Only the server function "oven" can read it: it holds the keys that Home Connect gave us.
create table if not exists public.oven_link (
  id int primary key default 1 check (id = 1),
  refresh_token text not null,
  access_token text not null default '',
  expires_at timestamptz not null default now(),
  ha_id text not null default '',
  name text not null default '',
  linked_at timestamptz not null default now()
);
alter table public.oven_link enable row level security; -- no policy on purpose: nobody signed in to the app can read this
revoke all on public.oven_link from anon, authenticated;
grant select, insert, update, delete on public.oven_link to service_role;
notify pgrst, 'reload schema';
select 'Ready' as result;
