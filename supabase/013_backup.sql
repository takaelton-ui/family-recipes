-- What the nightly backup (a private GitHub repository) and a restore may ask. Safe to run again.
-- Only the secret key can call these functions; nobody signed in to an app can.

create table if not exists public.backup_runs (
  finished_at timestamptz primary key default now(),
  rows_saved int not null default 0,
  photos_saved int not null default 0,
  note text not null default '' check (length(note) <= 500)
);
alter table public.backup_runs enable row level security;
revoke all on public.backup_runs from anon, authenticated;
grant select on public.backup_runs to authenticated;
grant all on public.backup_runs to service_role;
drop policy if exists "the one who decides sees backups" on public.backup_runs;
create policy "the one who decides sees backups" on public.backup_runs for select to authenticated using ((select private.is_admin()));

-- Every table, new ones included. Tables that hold keys or tokens are named but never copied.
create or replace function public.backup_tables() returns json language plpgsql stable security definer set search_path = ''
as $$ declare t record; n bigint; out json[] := '{}'; begin
  for t in
    select c.oid, c.relname::text as name,
      exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attname ~* '(token|secret|password)') as private,
      (select array_agg(a.attname::text order by x.n) from pg_catalog.pg_constraint k cross join lateral unnest(k.conkey) with ordinality x(num, n) join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum = x.num where k.conrelid = c.oid and k.contype = 'p') as pk,
      (select coalesce(array_agg(distinct f.relname::text), '{}') from pg_catalog.pg_constraint k join pg_catalog.pg_class f on f.oid = k.confrelid join pg_catalog.pg_namespace fn on fn.oid = f.relnamespace where k.conrelid = c.oid and k.contype = 'f' and fn.nspname = 'public' and f.oid <> c.oid) as needs
    from pg_catalog.pg_class c join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind in ('r', 'p') and c.relname <> 'backup_runs' order by c.relname
  loop
    execute format('select count(*) from public.%I', t.name) into n;
    out := out || json_build_object('name', t.name, 'rows', n, 'pk', t.pk, 'needs', t.needs, 'private', t.private);
  end loop;
  return coalesce(array_to_json(out), '[]');
end $$;

create or replace function public.backup_rows(what text, skip int) returns json language plpgsql stable security definer set search_path = ''
as $$ declare keys text; out json; begin
  if not exists (select 1 from json_array_elements(public.backup_tables()) x where x ->> 'name' = what and not (x ->> 'private')::boolean) then raise exception 'No such table: %', what; end if;
  select string_agg(quote_ident(a.attname), ', ' order by x.n) into keys from pg_catalog.pg_constraint k cross join lateral unnest(k.conkey) with ordinality x(num, n) join pg_catalog.pg_attribute a on a.attrelid = k.conrelid and a.attnum = x.num
    where k.contype = 'p' and k.conrelid = format('public.%I', what)::regclass;
  execute format('select coalesce(json_agg(r), ''[]'') from (select * from public.%I order by %s limit 500 offset %s) r', what, coalesce(keys, 'ctid'), greatest(skip, 0)) into out;
  return out;
end $$;

create or replace function public.backup_files() returns json language sql stable security definer set search_path = ''
as $$ select coalesce(json_agg(json_build_object('bucket', o.bucket_id, 'name', o.name, 'size', (o.metadata ->> 'size')::bigint, 'type', o.metadata ->> 'mimetype') order by o.bucket_id, o.name), '[]') from storage.objects o where o.metadata is not null $$;

create or replace function public.backup_people() returns json language sql stable security definer set search_path = ''
as $$ select coalesce(json_agg(json_build_object('id', u.id, 'email', u.email) order by u.id), '[]') from auth.users u $$;

-- Puts rows back. Rows that exist are left alone, unless overwrite is true.
create or replace function public.restore_rows(what text, data json, overwrite boolean) returns int language plpgsql security definer set search_path = ''
as $$ declare t json; cols text; sets text; keys text; n int; begin
  select x into t from json_array_elements(public.backup_tables()) x where x ->> 'name' = what and not (x ->> 'private')::boolean;
  if t is null then raise exception 'No such table: %', what; end if;
  select string_agg(quote_ident(k.key), ', ' order by k.key) into keys from json_array_elements_text(t -> 'pk') k(key);
  select string_agg(quote_ident(a.attname), ', ' order by a.attnum), string_agg(format('%1$I = excluded.%1$I', a.attname), ', ' order by a.attnum) into cols, sets from pg_catalog.pg_attribute a
    where a.attrelid = format('public.%I', what)::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and (data::jsonb -> 0) ? a.attname::text;
  execute format('insert into public.%I (%s) overriding system value select %s from json_populate_recordset(null::public.%I, $1) on conflict %s', what, cols, cols, what,
    case when overwrite and keys is not null then format('(%s) do update set %s', keys, sets) else 'do nothing' end) using data;
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.backup_done(rows_ int, photos_ int, note_ text) returns void language sql security definer set search_path = ''
as $$ insert into public.backup_runs (rows_saved, photos_saved, note) values (rows_, photos_, left(note_, 500)); delete from public.backup_runs where finished_at < now() - interval '90 days' $$;

revoke all on function public.backup_tables(), public.backup_rows(text, int), public.backup_files(), public.backup_people(), public.restore_rows(text, json, boolean), public.backup_done(int, int, text) from public, anon, authenticated;
grant execute on function public.backup_tables(), public.backup_rows(text, int), public.backup_files(), public.backup_people(), public.restore_rows(text, json, boolean), public.backup_done(int, int, text) to service_role;
notify pgrst, 'reload schema';
