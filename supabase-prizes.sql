-- Wetland Go prize points: run this whole file once in Supabase's SQL Editor.
-- Points, hut check-ins and prize codes are worked out and stored by the database,
-- not by the phone. Players can only read their own rows; every change goes through
-- the functions below, which check the rules.

create extension if not exists pgcrypto with schema extensions;

-- Bans (also made by supabase-update.sql): a banned ranger can't earn or swap prize points.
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

create table if not exists public.points (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  earned int not null default 0,
  day date,
  day_animals int not null default 0,
  day_rare int not null default 0,
  day_high int not null default 0,
  last_award timestamptz,
  last_checkin timestamptz
);
create table if not exists public.point_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  what text not null,
  lvl int,
  pts int not null,
  at timestamptz not null default now()
);
create table if not exists public.checkins (
  user_id uuid not null references auth.users(id) on delete cascade,
  hut text not null,
  day date not null,
  at timestamptz not null default now(),
  primary key (user_id, hut, day)
);
create table if not exists public.redemptions (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  prize text not null,
  cost int not null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create table if not exists public.staff_pin (
  id int primary key check (id = 1),
  pin_hash text not null
);

alter table public.points enable row level security;
alter table public.point_log enable row level security;
alter table public.checkins enable row level security;
alter table public.redemptions enable row level security;
alter table public.staff_pin enable row level security;

drop policy if exists "Players see their own points" on public.points;
create policy "Players see their own points" on public.points for select to authenticated using (user_id = auth.uid());
drop policy if exists "Players see their own check-ins" on public.checkins;
create policy "Players see their own check-ins" on public.checkins for select to authenticated using (user_id = auth.uid());
drop policy if exists "Players see their own prize codes" on public.redemptions;
create policy "Players see their own prize codes" on public.redemptions for select to authenticated using (user_id = auth.uid());

revoke all on public.points, public.point_log, public.checkins, public.redemptions, public.staff_pin from anon, authenticated;
grant select on public.points, public.checkins, public.redemptions to authenticated;

-- Each animal's rarity, matching the game.
create or replace function public.wg_tier(p text) returns text language sql immutable as $$
  select case
    when p in ('purpleheron','littleegret','nightheron','collaredkf','waterhen','swallow','bulbul','mudskipper','fiddler','monitor',
               'integret','moorhen','greenpigeon','sunbird','tailorbird','prinia','magpierobin','fantail') then 'Common'
    when p in ('striatedheron','storkbillkf','kite','redshank','mudlobster','archerfish','firefly','weaverant',
               'cbittern','wwtern','marshsand','beareakf','btbeeater') then 'Uncommon'
    when p in ('chineseegret','adjutant','horseshoe','nankeen','seaeagle') then 'Rare'
    when p = 'bruguiera' then 'Plant'
  end $$;

-- Points for an animal won: Common 100, Uncommon 300, Rare 1000, plant 20,
-- times 1, 1.5, 2, 3 or 5 for levels 1 to 5.
-- Limits: one award every 15 seconds, at most 5,000 animal points a day,
-- 5 rare animals a day and 3 animals at level 4 or 5 a day (Sabah time).
create or replace function public.award_animal(p_species text, p_lvl int) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t text := public.wg_tier(p_species);
  today date := (now() at time zone 'Asia/Kuching')::date;
  r public.points;
  pts int;
  bal int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if public.wg_banned(uid) then raise exception 'banned'; end if;
  if not exists (select 1 from public.leaderboard where id = uid) then raise exception 'join the leaderboard first'; end if;
  if t is null or p_lvl is null or p_lvl not between 1 and 5 then raise exception 'unknown animal'; end if;
  pts := (case t when 'Common' then 100 when 'Uncommon' then 300 when 'Rare' then 1000 else 20 end)
       * (case p_lvl when 1 then 10 when 2 then 15 when 3 then 20 when 4 then 30 else 50 end) / 10;
  insert into public.points (user_id) values (uid) on conflict (user_id) do nothing;
  select * into r from public.points where user_id = uid for update;
  if r.day is distinct from today then r.day_animals := 0; r.day_rare := 0; r.day_high := 0; end if;
  if r.last_award is not null and now() - r.last_award < interval '15 seconds' then raise exception 'too soon'; end if;
  if t = 'Rare' and r.day_rare >= 5 then raise exception 'daily limit'; end if;
  if p_lvl >= 4 and r.day_high >= 3 then raise exception 'daily limit'; end if;
  pts := least(pts, 5000 - r.day_animals);
  if pts <= 0 then raise exception 'daily limit'; end if;
  update public.points set
    balance = balance + pts, earned = earned + pts, day = today,
    day_animals = r.day_animals + pts,
    day_rare = r.day_rare + (case when t = 'Rare' then 1 else 0 end),
    day_high = r.day_high + (case when p_lvl >= 4 then 1 else 0 end),
    last_award = now()
  where user_id = uid returning balance into bal;
  insert into public.point_log (user_id, kind, what, lvl, pts) values (uid, 'animal', p_species, p_lvl, pts);
  return json_build_object('pts', pts, 'balance', bal);
end $$;

-- Hut and Bird Hide check-ins: 200 points each, once a day per place,
-- and at least 30 seconds between check-ins.
create or replace function public.check_in(p_hut text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Kuching')::date;
  last timestamptz;
  bal int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if public.wg_banned(uid) then raise exception 'banned'; end if;
  if not exists (select 1 from public.leaderboard where id = uid) then raise exception 'join the leaderboard first'; end if;
  if p_hut is null or p_hut not in ('hut2','hut3','hut4','hut5','hut6','hut7','hut8','hut9','hut10','birdhide') then raise exception 'unknown place'; end if;
  insert into public.points (user_id) values (uid) on conflict (user_id) do nothing;
  select last_checkin into last from public.points where user_id = uid for update;
  if last is not null and now() - last < interval '30 seconds' then raise exception 'too soon'; end if;
  insert into public.checkins (user_id, hut, day) values (uid, p_hut, today) on conflict do nothing;
  if not found then raise exception 'already checked in today'; end if;
  update public.points set balance = balance + 200, earned = earned + 200, last_checkin = now()
  where user_id = uid returning balance into bal;
  insert into public.point_log (user_id, kind, what, pts) values (uid, 'checkin', p_hut, 200);
  return json_build_object('pts', 200, 'balance', bal);
end $$;

-- Swap points for a prize. Takes the points off and gives a one-time code for the staff.
create or replace function public.redeem(p_prize text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cost int;
  nm text;
  c text;
  bal int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if public.wg_banned(uid) then raise exception 'banned'; end if;
  select nickname into nm from public.leaderboard where id = uid;
  if nm is null then raise exception 'join the leaderboard first'; end if;
  cost := case p_prize when 'card' then 10000 when 'notebook' then 15000 when 'bottle' then 20000 when 'plushie' then 30000 end;
  if cost is null then raise exception 'unknown prize'; end if;
  update public.points set balance = balance - cost where user_id = uid and balance >= cost returning balance into bal;
  if not found then raise exception 'not enough points'; end if;
  c := 'WG-' || upper(encode(extensions.gen_random_bytes(3), 'hex')) || '-' || upper(encode(extensions.gen_random_bytes(3), 'hex'));
  insert into public.redemptions (code, user_id, nickname, prize, cost) values (c, uid, nm, p_prize, cost);
  insert into public.point_log (user_id, kind, what, pts) values (uid, 'redeem', p_prize, -cost);
  return json_build_object('code', c, 'balance', bal, 'prize', p_prize, 'nickname', nm, 'created_at', now());
end $$;

-- For the staff page: check a code with the staff PIN, and mark it as handed over.
create or replace function public.staff_code(p_pin text, p_code text, p_use boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare
  h text;
  r public.redemptions;
  used boolean := false;
begin
  select pin_hash into h from public.staff_pin where id = 1;
  if h is null or extensions.crypt('PUT-YOUR-STAFF-PIN-HERE', h) = h then raise exception 'set a staff PIN first'; end if;
  if p_pin is null or extensions.crypt(p_pin, h) <> h then perform pg_sleep(2); raise exception 'wrong staff PIN'; end if;
  select * into r from public.redemptions where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found then return json_build_object('found', false); end if;
  if p_use and r.used_at is null then
    update public.redemptions set used_at = now() where code = r.code returning * into r;
    used := true;
  end if;
  return json_build_object('found', true, 'code', r.code, 'nickname', r.nickname, 'prize', r.prize,
    'created_at', r.created_at, 'used_at', r.used_at, 'just_used', used);
end $$;

revoke execute on function public.award_animal(text, int), public.check_in(text), public.redeem(text), public.staff_code(text, text, boolean) from public, anon;
grant execute on function public.award_animal(text, int), public.check_in(text), public.redeem(text) to authenticated;
grant execute on function public.staff_code(text, text, boolean) to anon, authenticated;

-- LAST STEP: choose a staff PIN of at least 6 characters. Replace PUT-YOUR-STAFF-PIN-HERE
-- below with it before you run this file, and share it only with Learning Centre staff.
insert into public.staff_pin (id, pin_hash)
values (1, extensions.crypt('PUT-YOUR-STAFF-PIN-HERE', extensions.gen_salt('bf')))
on conflict (id) do update set pin_hash = excluded.pin_hash;
