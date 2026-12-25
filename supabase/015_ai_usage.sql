-- How much Google AI the family apps use, for the one who manages the family. Safe to run again. Run after 010_family_access.sql.
-- Google has no way to ask for the credit that is left, so the apps count every question themselves.
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  app text not null check (app in ('recipes', 'library')),
  job text not null check (length(job) between 1 and 40),
  model text not null check (length(model) between 1 and 80),
  status int not null default 200, -- what Google answered: 200 is good, 402 credits used up, 429 too many questions
  tokens_in int not null default 0 check (tokens_in >= 0),
  tokens_out int not null default 0 check (tokens_out >= 0),
  searches int not null default 0 check (searches >= 0),
  cost numeric -- dollars at Google's paid price; null when the price of the model is not in ai_prices
);
create index if not exists ai_usage_at on public.ai_usage (at);
-- Dollars for a million tokens, from a date on. A new price is a new line.
create table if not exists public.ai_prices (
  model text not null, since date not null, dollars_in numeric not null, dollars_out numeric not null, primary key (model, since)
);
insert into public.ai_prices (model, since, dollars_in, dollars_out) values
  ('gemini-3.8-flash', '2026-01-01', 0.75, 3.75), ('gemini-3.8-flash', '2027-01-01', 1.50, 7.50), ('gemini-3.5-flash-lite', '2026-01-01', 0.30, 2.50)
on conflict (model, since) do nothing;
create table if not exists public.ai_credit (one boolean primary key default true check (one), monthly numeric not null check (monthly between 0 and 10000));

-- No policies on purpose: these tables are only reached through the functions below.
alter table public.ai_usage enable row level security;
alter table public.ai_prices enable row level security;
alter table public.ai_credit enable row level security;
revoke all on public.ai_usage, public.ai_prices, public.ai_credit from anon, authenticated;

-- One question to Google AI, written down by the server functions fetch-page and library.
create or replace function public.ai_used(app_ text, job_ text, model_ text, status_ int, in_ int, out_ int, searches_ int) returns void
language plpgsql security definer set search_path = '' as $$
declare p record; i int := least(greatest(coalesce(in_, 0), 0), 20000000); o int := least(greatest(coalesce(out_, 0), 0), 2000000);
begin
  if auth.uid() is null or app_ not in ('recipes', 'library') or not private.can_use(app_) then raise exception 'Only family members can do this.'; end if;
  select x.dollars_in, x.dollars_out into p from public.ai_prices x where x.model = model_ and x.since <= (now() at time zone 'Europe/Amsterdam')::date order by x.since desc limit 1;
  insert into public.ai_usage (app, job, model, status, tokens_in, tokens_out, searches, cost)
  values (app_, left(coalesce(nullif(job_, ''), 'other'), 40), left(model_, 80), coalesce(status_, 200), i, o, least(greatest(coalesce(searches_, 0), 0), 100),
    case when i + o = 0 then 0 when p is null then null else round((i * p.dollars_in + o * p.dollars_out) / 1000000, 6) end);
  delete from public.ai_usage where at < now() - interval '13 months';
end $$;

-- This month and last month together, only for the one who manages the family.
create or replace function public.ai_month() returns json language plpgsql stable security definer set search_path = '' as $$
declare start timestamptz := date_trunc('month', now() at time zone 'Europe/Amsterdam') at time zone 'Europe/Amsterdam';
  before_ timestamptz := (date_trunc('month', now() at time zone 'Europe/Amsterdam') - interval '1 month') at time zone 'Europe/Amsterdam';
begin
  if not private.is_admin() then return null; end if;
  return json_build_object(
    'credit', (select monthly from public.ai_credit),
    'since', (select min(at) from public.ai_usage),
    'cost', (select coalesce(sum(cost), 0) from public.ai_usage where at >= start),
    'last_month', (select sum(cost) from public.ai_usage where at >= before_ and at < start),
    'times', (select count(*) from public.ai_usage where at >= start and status = 200),
    'searches', (select coalesce(sum(searches), 0) from public.ai_usage where at >= start),
    'no_price', (select count(*) from public.ai_usage where at >= start and cost is null),
    'jobs', (select coalesce(json_agg(j order by j.cost desc, j.n desc), '[]') from (select app, job, count(*) n, coalesce(sum(cost), 0) as cost from public.ai_usage where at >= start and status = 200 group by app, job) j),
    'trouble', (select json_build_object('at', u.at, 'status', u.status) from public.ai_usage u where u.status in (401, 402, 403, 429) and u.at > now() - interval '2 days'
      and not exists (select 1 from public.ai_usage g where g.status = 200 and g.at > u.at) order by u.at desc limit 1));
end $$;
create or replace function public.ai_set_credit(dollars numeric) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only the one who manages the family can do this.'; end if;
  insert into public.ai_credit (one, monthly) values (true, dollars) on conflict (one) do update set monthly = excluded.monthly;
end $$;
revoke all on function public.ai_used(text, text, text, int, int, int, int), public.ai_month(), public.ai_set_credit(numeric) from public, anon;
grant execute on function public.ai_used(text, text, text, int, int, int, int), public.ai_month(), public.ai_set_credit(numeric) to authenticated;
notify pgrst, 'reload schema';
select 'Ready' as result;
