-- Life In Order: turns the Team list into a punch list with jobs.
-- This change is already applied to the app's database. This file records what it did.
-- It only adds a table and three columns. It does not change or delete anything you have, and it is safe to run twice.

-- Jobs: a site or project you walk through (name, address, client). Each job has punch items.
create table if not exists public.life_team_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) <= 200),
  address text check (char_length(address) <= 300),
  client text check (char_length(client) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists life_team_jobs_user_idx on public.life_team_jobs (user_id) where deleted_at is null;
alter table public.life_team_jobs enable row level security;
drop policy if exists "own jobs select" on public.life_team_jobs;
drop policy if exists "own jobs insert" on public.life_team_jobs;
drop policy if exists "own jobs update" on public.life_team_jobs;
drop policy if exists "own jobs delete" on public.life_team_jobs;
create policy "own jobs select" on public.life_team_jobs for select to authenticated using (user_id = (select auth.uid()));
create policy "own jobs insert" on public.life_team_jobs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own jobs update" on public.life_team_jobs for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own jobs delete" on public.life_team_jobs for delete to authenticated using (user_id = (select auth.uid()));

-- Punch items: which job, where on site, and how urgent.
-- Status (already a column) is one of: open, in_progress, done, verified.
alter table public.life_team_items add column if not exists job_id uuid references public.life_team_jobs (id) on delete set null;
alter table public.life_team_items add column if not exists location text check (char_length(location) <= 120);
alter table public.life_team_items add column if not exists priority text check (priority in ('low', 'medium', 'high'));
create index if not exists life_team_items_job_idx on public.life_team_items (job_id);
