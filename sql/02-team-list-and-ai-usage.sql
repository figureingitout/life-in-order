-- Life In Order: adds the Team list and the AI usage counts.
-- Run once: Supabase > SQL Editor > New query > paste everything > Run.
-- It only adds new tables and one function. It does not change or delete anything you have, and it is safe to run twice.

-- Team list: what you want your team to get done, with photos and AI steps.
create table if not exists public.life_team_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  details text,
  assignee text,
  due_date date,
  status text not null default 'open',
  photo_paths text[] not null default '{}',
  ai_steps text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists life_team_items_user_idx on public.life_team_items (user_id, created_at desc);
alter table public.life_team_items enable row level security;
drop policy if exists "team items own" on public.life_team_items;
create policy "team items own" on public.life_team_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- AI usage: how many AI requests each feature made per day (Pacific time, when Google's free limit resets).
create table if not exists public.life_ai_usage (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  fn text not null,
  model text not null default '',
  calls int not null default 0,
  limited int not null default 0,
  primary key (user_id, day, fn, model)
);
alter table public.life_ai_usage enable row level security;
drop policy if exists "ai usage read own" on public.life_ai_usage;
create policy "ai usage read own" on public.life_ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Adds one request to today's count for the signed-in person. Called by the server functions.
create or replace function public.bump_ai_usage(p_fn text, p_model text, p_limited boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  insert into public.life_ai_usage (user_id, day, fn, model, calls, limited)
  values (auth.uid(), (now() at time zone 'America/Los_Angeles')::date, coalesce(p_fn, ''), coalesce(p_model, ''), 1, case when p_limited then 1 else 0 end)
  on conflict (user_id, day, fn, model)
  do update set calls = public.life_ai_usage.calls + 1,
                limited = public.life_ai_usage.limited + excluded.limited;
end;
$$;
revoke all on function public.bump_ai_usage(text, text, boolean) from public, anon;
grant execute on function public.bump_ai_usage(text, text, boolean) to authenticated;

-- Tells the app about the new tables right away.
notify pgrst, 'reload schema';
