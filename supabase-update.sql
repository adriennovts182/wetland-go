-- Wetland Go update: cloud saving, the admin account and bans.
-- Run this whole file once in your Supabase project's SQL Editor. It is safe to run again.

-- 1. Cloud saving: each player's game is kept with their login, so it follows them to a new phone.
create table if not exists public.saves (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 100000),
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists "Players read their own save" on public.saves;
drop policy if exists "Players add their own save" on public.saves;
drop policy if exists "Players update their own save" on public.saves;
create policy "Players read their own save" on public.saves for select to authenticated using (user_id = auth.uid());
create policy "Players add their own save" on public.saves for insert to authenticated with check (user_id = auth.uid());
create policy "Players update their own save" on public.saves for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.saves to authenticated;

-- 2. Admins: only this table decides who is an admin. Nobody can read or change it from the game;
--    the game can only ask "am I an admin?" through is_admin().
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Make the Nono login an admin. (Ranger names log in as <name>@players.example.com.)
insert into public.admins (user_id)
  select id from auth.users where lower(email) = 'nono@players.example.com'
  on conflict do nothing;

-- 3. Bans. A banned ranger can't save, change their leaderboard row or earn prize points.
create table if not exists public.bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default '',
  banned_at timestamptz not null default now(),
  banned_by uuid
);
alter table public.bans enable row level security;
revoke all on public.bans from anon, authenticated;

create or replace function public.wg_banned(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bans where user_id = p);
$$;
revoke all on function public.wg_banned(uuid) from public, anon, authenticated;

create or replace function public.is_banned() returns boolean
language sql stable security definer set search_path = public as $$
  select public.wg_banned(auth.uid());
$$;
revoke all on function public.is_banned() from public, anon;
grant execute on function public.is_banned() to authenticated;

-- The game calls this on the player's own login when it sees fake GPS (the ranger jumping
-- across the wetland faster than anyone can walk, three times). Admins are never banned this way.
create or replace function public.report_no_gps(p_kind text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return false; end if;
  insert into public.bans (user_id, reason) values (auth.uid(), left('Automatic: ' || coalesce(p_kind, 'moved without GPS'), 120))
    on conflict (user_id) do nothing;
  return true;
end $$;
revoke all on function public.report_no_gps(text) from public, anon;
grant execute on function public.report_no_gps(text) to authenticated;

-- Admin tools, used by the Ban and Lift ban buttons on a ranger's profile.
create or replace function public.ban_player(p_id uuid, p_reason text default 'Banned by an admin') returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if exists (select 1 from public.admins where user_id = p_id) then raise exception 'admins can''t be banned'; end if;
  insert into public.bans (user_id, reason, banned_by) values (p_id, left(coalesce(p_reason, ''), 120), auth.uid())
    on conflict (user_id) do update set reason = excluded.reason, banned_at = now(), banned_by = excluded.banned_by;
  return true;
end $$;
create or replace function public.unban_player(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  delete from public.bans where user_id = p_id;
  return true;
end $$;
create or replace function public.ban_status(p_id uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select json_build_object('reason', reason, 'at', banned_at) from public.bans where user_id = p_id);
end $$;
revoke all on function public.ban_player(uuid, text), public.unban_player(uuid), public.ban_status(uuid) from public, anon;
grant execute on function public.ban_player(uuid, text), public.unban_player(uuid), public.ban_status(uuid) to authenticated;

-- Banned rangers can't write to the leaderboard or their save. (Reading stays open.)
drop policy if exists "Banned rangers can't add rows" on public.leaderboard;
drop policy if exists "Banned rangers can't change rows" on public.leaderboard;
create policy "Banned rangers can't add rows" on public.leaderboard as restrictive for insert to authenticated with check (not public.is_banned());
create policy "Banned rangers can't change rows" on public.leaderboard as restrictive for update to authenticated using (not public.is_banned()) with check (not public.is_banned());
drop policy if exists "Banned rangers can't add saves" on public.saves;
drop policy if exists "Banned rangers can't change saves" on public.saves;
create policy "Banned rangers can't add saves" on public.saves as restrictive for insert to authenticated with check (not public.is_banned());
create policy "Banned rangers can't change saves" on public.saves as restrictive for update to authenticated using (not public.is_banned()) with check (not public.is_banned());
drop policy if exists "Banned rangers can't take the stage" on public.arena;
create policy "Banned rangers can't take the stage" on public.arena as restrictive for update to authenticated using (not public.is_banned()) with check (not public.is_banned());

-- Check: this should show one row with your admin login.
select u.email as admin_login from public.admins a join auth.users u on u.id = a.user_id;
