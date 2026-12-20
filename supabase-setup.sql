-- Wetland Go leaderboard: run this once in your Supabase project's SQL editor.
-- Each phone signs in anonymously, and players can only add or change their own row.
create table if not exists public.leaderboard (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (nickname ~ '^[A-Za-z0-9 _]{3,16}$'),
  species int not null check (species between 0 and 200),
  score int not null check (score between 0 and 5000),
  rank text not null check (char_length(rank) <= 30),
  updated_at timestamptz not null default now()
);
alter table public.leaderboard enable row level security;
create policy "Anyone can read the leaderboard" on public.leaderboard for select using (true);
create policy "Players add their own row" on public.leaderboard for insert to authenticated with check (auth.uid() = id);
create policy "Players update their own row" on public.leaderboard for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Bakau Stage: who holds the amphitheatre contest spot. One shared row.
create table if not exists public.arena (
  id text primary key check (id = 'bakau-stage'),
  holder_id uuid references auth.users(id) on delete set null,
  holder_name text check (holder_name ~ '^[A-Za-z0-9 _]{3,16}$'),
  species text not null check (species ~ '^[a-z]{3,20}$'),
  lvl int not null check (lvl between 1 and 5),
  since timestamptz not null default now()
);
alter table public.arena enable row level security;
create policy "Anyone can see who holds the stage" on public.arena for select using (true);
create policy "Players can claim the stage for themselves" on public.arena for update to authenticated using (true) with check (holder_id = auth.uid());
insert into public.arena (id, species, lvl) values ('bakau-stage', 'purpleheron', 3) on conflict (id) do nothing;

-- Table access for the game. Newer Supabase projects don't grant this by default,
-- and without it every read and save fails with a 403. Row-level security above still limits what each player can change.
grant usage on schema public to anon, authenticated;
grant select on public.leaderboard, public.arena to anon, authenticated;
grant insert, update on public.leaderboard to authenticated;
grant update on public.arena to authenticated;

-- One name per player: names are unique (ignoring capitals) and can't be changed once chosen.
create unique index if not exists leaderboard_nickname_unique on public.leaderboard (lower(nickname));
create or replace function public.keep_nickname() returns trigger language plpgsql as $$
begin
  new.nickname := old.nickname;
  new.id := old.id;
  return new;
end $$;
drop trigger if exists keep_nickname on public.leaderboard;
create trigger keep_nickname before update on public.leaderboard for each row execute function public.keep_nickname();

-- Bakau Stage 3 v 3: the holder's team of up to 3 animals, plus room for stage bonus points in scores.
alter table public.arena add column if not exists team jsonb not null default '[]'::jsonb;
alter table public.arena drop constraint if exists arena_team_check;
alter table public.arena add constraint arena_team_check check (jsonb_typeof(team) = 'array' and jsonb_array_length(team) <= 3);
alter table public.leaderboard drop constraint if exists leaderboard_score_check;
alter table public.leaderboard add constraint leaderboard_score_check check (score between 0 and 1000000);
