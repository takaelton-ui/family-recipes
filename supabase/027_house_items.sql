-- The shopping lists of the home plans: what is bought, and which tools are at home.
-- What is on the lists stands in the locked file "Shopping lists.json" (house_files, id "lists"); here is only the state of each thing.
-- It works together with Tools in Our Library: what lies there counts here, and what is ticked here is added there.
-- Safe to run again. Run after 021_tools.sql and 026_house_files.sql.
create table if not exists public.house_items (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'), -- the id in the list
  name text not null default '' check (length(name) <= 160),
  needs uuid[] not null default '{}', -- the same thing in tool_needs
  items uuid[] not null default '{}', -- or a thing at home, in tool_items
  any_need boolean not null default false, -- one of the needs is enough
  made uuid[] not null default '{}', -- what ticking added to tool_items
  got_at timestamptz
);
alter table public.house_items enable row level security; -- no policies: only through the two functions below
revoke all on public.house_items from anon, authenticated;

-- Is this need covered by something at home? A tool: yes or no. Screws and so on: enough of them.
create or replace function private.need_covered(need uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.tool_needs t join public.tool_items i on i.id = t.item_id and i.removed_at is null
    where t.id = need and (t.kind = 'tool' or
      (select coalesce(sum((s ->> 'n')::numeric), 0) from jsonb_array_elements(i.stock) s where s ->> 'n' ~ '^[0-9]+([.][0-9]+)?$') >=
      (select coalesce(sum(v.value::numeric), 0) from jsonb_each_text(t.per) v where v.value ~ '^[0-9]+([.][0-9]+)?$')))
$$;

create or replace function public.house_list() returns json language plpgsql stable security definer set search_path to '' as $$ begin
  if not private.can_use('files') then raise exception 'Files is not switched on for you.'; end if;
  return (select coalesce(json_agg(json_build_object('id', h.id, 'got', h.got_at, 'home',
      coalesce((select case when h.any_need then bool_or(private.need_covered(x)) else bool_and(private.need_covered(x)) end from unnest(h.needs) x), false)
      or exists (select 1 from public.tool_items i where i.id = any(h.items) and i.removed_at is null))), '[]') from public.house_items h);
end $$;

-- Tick or untick. Ticking also adds the thing to Tools in Our Library, without a place yet, when it is on a list there.
create or replace function public.house_got(item text, label text, yes boolean) returns void language plpgsql security definer set search_path to '' as $$
declare h public.house_items; t public.tool_needs; fresh uuid[] := '{}'; new_id uuid; begin
  if not private.can_use('files') then raise exception 'Files is not switched on for you.'; end if;
  insert into public.house_items (id, name) values (item, left(label, 160)) on conflict (id) do nothing;
  select * into h from public.house_items where id = item for update;
  if yes and h.got_at is null then
    if not h.any_need and private.can_use('library') then
      for t in select * from public.tool_needs where id = any(h.needs) and removed_at is null and item_id is null loop
        insert into public.tool_items (name, kind, unit, stock) values (t.name, t.kind, t.unit,
          jsonb_build_array(jsonb_build_object('p', '', 'n', (select greatest(coalesce(sum(v.value::numeric), 1), 1) from jsonb_each_text(t.per) v where v.value ~ '^[0-9]+([.][0-9]+)?$')))) returning id into new_id;
        update public.tool_needs set item_id = new_id where id = t.id;
        fresh := fresh || new_id;
      end loop;
    end if;
    update public.house_items set got_at = now(), made = fresh where id = item;
  elsif not yes and h.got_at is not null then
    update public.tool_needs set item_id = null where item_id = any(h.made);
    update public.tool_items set removed_at = now() where id = any(h.made);
    update public.house_items set got_at = null, made = '{}' where id = item;
  end if;
end $$;
revoke all on function public.house_list(), public.house_got(text, text, boolean) from public, anon;
grant execute on function public.house_list(), public.house_got(text, text, boolean) to authenticated;
revoke all on function private.need_covered(uuid) from public, anon;
