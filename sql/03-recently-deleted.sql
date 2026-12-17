-- Life In Order: adds "Recently deleted", so deleted items can be restored for 30 days.
-- Run once: Supabase > SQL Editor > New query > paste everything > Run.
-- It only adds one empty column (deleted_at) to six tables, plus an index on each. It does not change or delete
-- anything you have, and it is safe to run twice.
--
-- How it works: when you delete something, the app fills in deleted_at instead of removing the row, and keeps the
-- audio or photo file in storage. The app hides rows that have deleted_at set. "Recently deleted" in Settings lists
-- them with Restore (which clears deleted_at). After 30 days the app removes them, and their files, for good.

alter table public.life_tasks      add column if not exists deleted_at timestamptz;
alter table public.life_events     add column if not exists deleted_at timestamptz;
alter table public.life_notes      add column if not exists deleted_at timestamptz;
alter table public.life_recordings add column if not exists deleted_at timestamptz;
alter table public.life_photos     add column if not exists deleted_at timestamptz;
alter table public.life_team_items add column if not exists deleted_at timestamptz;

create index if not exists life_tasks_deleted_idx      on public.life_tasks (user_id, deleted_at) where deleted_at is not null;
create index if not exists life_events_deleted_idx     on public.life_events (user_id, deleted_at) where deleted_at is not null;
create index if not exists life_notes_deleted_idx      on public.life_notes (user_id, deleted_at) where deleted_at is not null;
create index if not exists life_recordings_deleted_idx on public.life_recordings (user_id, deleted_at) where deleted_at is not null;
create index if not exists life_photos_deleted_idx     on public.life_photos (user_id, deleted_at) where deleted_at is not null;
create index if not exists life_team_items_deleted_idx on public.life_team_items (user_id, deleted_at) where deleted_at is not null;
