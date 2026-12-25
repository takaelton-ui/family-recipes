-- Labels shared between phones, and a grocery list that updates by itself on the other phone. Safe to run again.
do $$ begin
  if to_regprocedure('private.can_use(text)') is null then
    execute 'create function private.can_use(what text) returns boolean language sql stable security definer set search_path = '''' as ''select private.is_member()''';
    revoke all on function private.can_use(text) from public;
    grant execute on function private.can_use(text) to authenticated;
  end if;
end $$;

create table if not exists public.labels (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) <= 4000),
  queued boolean not null default false,  -- waiting in the print list
  removed boolean not null default false, -- kept, so the other phones hear about it
  changed timestamptz not null default clock_timestamp()
);
create index if not exists labels_changed on public.labels (changed);
create or replace function private.label_changed() returns trigger language plpgsql set search_path = ''
as $$ begin new.changed := clock_timestamp(); return new; end $$;
drop trigger if exists label_changed on public.labels;
create trigger label_changed before insert or update on public.labels for each row execute function private.label_changed();

alter table public.labels enable row level security;
revoke all on public.labels from anon, authenticated;
grant select, insert, update on public.labels to authenticated;
drop policy if exists "label users see labels" on public.labels;
create policy "label users see labels" on public.labels for select to authenticated using ((select private.can_use('labels')));
drop policy if exists "label users add labels" on public.labels;
create policy "label users add labels" on public.labels for insert to authenticated with check ((select private.can_use('labels')));
drop policy if exists "label users change labels" on public.labels;
create policy "label users change labels" on public.labels for update to authenticated using ((select private.can_use('labels'))) with check ((select private.can_use('labels')));

-- Live updates
do $$ declare t text; begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
  foreach t in array array['labels', 'groceries', 'plan', 'stock', 'meals'] loop
    if to_regclass('public.' || t) is not null and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t)
    then execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
select 'Ready' as result;
