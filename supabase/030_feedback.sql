-- Family apps: feedback from the button in every app. Safe to run more than once.
create or replace function private.in_family() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members m where m.user_id = (select auth.uid())) $$;
revoke all on function private.in_family() from public;
grant execute on function private.in_family() to authenticated;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  app text not null check (app ~ '^[a-z0-9-]{1,30}$'),
  page text not null default '' check (length(page) <= 200),
  kind text not null check (kind in ('idea', 'wrong', 'question', 'praise', 'other')),
  body text not null check (length(trim(body)) between 1 and 4000),
  who uuid references public.members (user_id) on delete set null, -- empty: the sender did not want a name on it
  status text not null default 'open' check (status in ('open', 'done')),
  answer text not null default '' check (length(answer) <= 2000),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists feedback_open on public.feedback (created_at) where status = 'open';
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select on public.feedback to authenticated;
grant insert (app, page, kind, body, who) on public.feedback to authenticated;
grant update (status, answer, done_at) on public.feedback to authenticated;
grant all on public.feedback to service_role;
drop policy if exists "family sends feedback" on public.feedback;
create policy "family sends feedback" on public.feedback for insert to authenticated
  with check ((select private.in_family()) and (who is null or who = (select auth.uid())));
drop policy if exists "own feedback, and all for the one who decides" on public.feedback;
create policy "own feedback, and all for the one who decides" on public.feedback for select to authenticated
  using ((select private.is_admin()) or who = (select auth.uid()));
drop policy if exists "the one who decides answers feedback" on public.feedback;
create policy "the one who decides answers feedback" on public.feedback for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
notify pgrst, 'reload schema';
select 'Ready' as result;
