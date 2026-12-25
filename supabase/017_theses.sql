-- Our Library: PhD theses. Safe to run again. Nothing is deleted or changed in what you already have.
alter table public.library_items add column if not exists thesis jsonb not null default '{}'; -- {"uni", "group", "defended", "supervisors", "doi", "link", "field", "topics", "know"}
alter table public.library_items drop constraint if exists library_items_thesis_check;
alter table public.library_items add constraint library_items_thesis_check check (jsonb_typeof(thesis) = 'object' and length(thesis::text) <= 6000);
alter table public.library_items drop constraint if exists library_items_kind_check;
alter table public.library_items add constraint library_items_kind_check check (kind in ('book', 'game', 'thesis'));
alter table public.library_items drop constraint if exists library_items_summary_check; -- an abstract is longer than the back of a book
alter table public.library_items add constraint library_items_summary_check check (length(summary) <= 8000);
notify pgrst, 'reload schema';
select 'Ready' as result;
