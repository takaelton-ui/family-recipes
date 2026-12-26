-- Our Library: key ideas of a book, short points in plain words. Safe to run again. Nothing you already have is changed.
alter table public.library_items add column if not exists ideas jsonb not null default '[]'; -- [{"id", "t": the idea, "d": what it means, "p": page, "at": day, "ai": true when written from photos}]
alter table public.library_items drop constraint if exists library_items_ideas_check;
alter table public.library_items add constraint library_items_ideas_check check (jsonb_typeof(ideas) = 'array' and length(ideas::text) <= 20000);
notify pgrst, 'reload schema';
select 'Ready' as result;
