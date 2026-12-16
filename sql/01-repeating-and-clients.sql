-- Life In Order: adds repeating items and client labels.
-- Run once: Supabase > SQL Editor > New query > paste everything > Run.
-- It only adds empty columns. It does not change or delete anything you have, and it is safe to run twice.

alter table public.life_tasks  add column if not exists repeat text;
alter table public.life_tasks  add column if not exists client text;

alter table public.life_events add column if not exists repeat text;
alter table public.life_events add column if not exists series_id text;
alter table public.life_events add column if not exists client text;

-- Tells the app about the new columns right away.
notify pgrst, 'reload schema';
