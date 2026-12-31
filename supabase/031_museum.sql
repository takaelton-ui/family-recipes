-- Our Library: a small museum of old things we keep. Safe to run more than once. Run after 021_tools.sql.
-- A museum piece is a thing like the tools (photos, place), with kind 'museum' and its story next to it.
alter table public.tool_items add column if not exists story jsonb not null default '{}'; -- {"year", "maker", "what", "about", "facts": [], "check", "from": [["name", "https://"]]}
alter table public.tool_items drop constraint if exists tool_items_kind_check;
alter table public.tool_items add constraint tool_items_kind_check check (kind in ('tool', 'fixing', 'supply', 'museum'));
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tool_items_story_check' and conrelid = 'public.tool_items'::regclass) then
    alter table public.tool_items add constraint tool_items_story_check check (jsonb_typeof(story) = 'object' and length(story::text) <= 6000);
  end if;
end $$;
notify pgrst, 'reload schema';
select 'Ready' as result;
