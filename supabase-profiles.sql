-- Wetland Go player profiles: run this once in your Supabase project's SQL editor.
-- Adds a public game profile to each leaderboard row: the animals in the field guide, their levels,
-- badges and the Bakau Stage team. It holds game info only, never login details.
alter table public.leaderboard add column if not exists profile jsonb not null default '{}'::jsonb;
alter table public.leaderboard drop constraint if exists leaderboard_profile_check;
alter table public.leaderboard add constraint leaderboard_profile_check
  check (jsonb_typeof(profile) = 'object' and pg_column_size(profile) < 20000);
-- Players can already read every row and update only their own row (see supabase-setup.sql),
-- so no new access rules are needed.
