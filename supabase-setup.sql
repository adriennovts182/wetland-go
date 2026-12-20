-- Wetland Go leaderboard: run this once in your Supabase project's SQL editor.
-- Each phone signs in anonymously, and players can only add or change their own row.
create table if not exists public.leaderboard (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (nickname ~ '^[A-Za-z0-9 _]{3,16}$'),
  species int not null check (species between 0 and 22),
  score int not null check (score between 0 and 5000),
  rank text not null check (char_length(rank) <= 30),
  updated_at timestamptz not null default now()
);
alter table public.leaderboard enable row level security;
create policy "Anyone can read the leaderboard" on public.leaderboard for select using (true);
create policy "Players add their own row" on public.leaderboard for insert to authenticated with check (auth.uid() = id);
create policy "Players update their own row" on public.leaderboard for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
