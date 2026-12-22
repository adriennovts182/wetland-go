-- Wetland Go admin tools: Reset login and releasing special animals.
-- Run this whole file once in your Supabase SQL Editor, after supabase-update.sql. It is safe to run again.
--
-- Reset login: an admin presses Reset login on a ranger's profile. Their old password stops working at once,
-- they are signed out everywhere, and the admin gets a one-time reset code to give them in person.
-- The ranger types their name, that code and a new password of their own choosing in the game.
-- The admin never sees or sets the new password. A code works once, for 24 hours, and 5 wrong tries end it.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.login_resets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  tries int not null default 0,
  made_by uuid
);
alter table public.login_resets enable row level security;
revoke all on public.login_resets from anon, authenticated;

create or replace function public.reset_login(p_id uuid) returns text
language plpgsql security definer set search_path = public, extensions as $fn$
declare
  abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text := '';
  i int;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if exists (select 1 from public.admins where user_id = p_id) then raise exception 'admin logins can''t be reset here'; end if;
  -- works for rangers with a login and for older rangers who never made one (their code makes their first login)
  if not exists (select 1 from auth.users where id = p_id) then raise exception 'this ranger has no account'; end if;
  for i in 1..8 loop
    c := c || substr(abc, 1 + (get_byte(gen_random_bytes(1), 0) % length(abc)), 1);
  end loop;
  -- the old password stops working: it is replaced by a random one nobody knows
  update auth.users set encrypted_password = crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf')), updated_at = now() where id = p_id;
  -- sign them out on every phone
  begin
    delete from auth.sessions where user_id = p_id;
  exception when others then null;
  end;
  insert into public.login_resets (user_id, code_hash, expires_at, tries, made_by)
    values (p_id, crypt(c, gen_salt('bf')), now() + interval '24 hours', 0, auth.uid())
    on conflict (user_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, made_by = excluded.made_by;
  return c;
end $fn$;
revoke all on function public.reset_login(uuid) from public, anon;
grant execute on function public.reset_login(uuid) to authenticated;

drop function if exists public.use_reset_code(text, text, text);
create or replace function public.use_reset_code(p_name text, p_email text, p_code text, p_password text) returns boolean
language plpgsql security definer set search_path = public, extensions as $fn$
declare
  uid uuid;
  r public.login_resets;
  em text := lower(trim(p_email));
begin
  if length(coalesce(p_password, '')) < 6 or length(p_password) > 72 then raise exception 'password must be 6 to 72 characters'; end if;
  if right(em, 20) <> '@players.example.com' or split_part(em, '@', 1) ~ '[^a-z0-9_]' or length(split_part(em, '@', 1)) not between 3 and 16 then return false; end if;
  -- find the ranger by their leaderboard name, or by their login
  select id into uid from public.leaderboard where lower(nickname) = lower(trim(p_name)) limit 1;
  if uid is null then select id into uid from auth.users where lower(email) = em; end if;
  if uid is null then return false; end if;
  select * into r from public.login_resets where user_id = uid for update;
  if not found or r.expires_at < now() or r.tries >= 5 then return false; end if;
  if crypt(upper(trim(coalesce(p_code, ''))), r.code_hash) <> r.code_hash then
    update public.login_resets set tries = tries + 1 where user_id = uid;
    return false;
  end if;
  -- an older ranger without a login gets one now, under their ranger name
  if exists (select 1 from auth.users where lower(email) = em and id <> uid) then raise exception 'that login name is already used by another ranger'; end if;
  update auth.users set
    email = coalesce(nullif(email, ''), em),
    email_confirmed_at = coalesce(email_confirmed_at, now()),
    is_anonymous = false,
    encrypted_password = crypt(p_password, gen_salt('bf')),
    updated_at = now()
  where id = uid;
  delete from public.login_resets where user_id = uid;
  return true;
end $fn$;
revoke all on function public.use_reset_code(text, text, text, text) from public;
grant execute on function public.use_reset_code(text, text, text, text) to anon, authenticated;

-- Special animals released by an admin. Everyone can read them; only admins can add or end them.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  sp text not null check (sp !~ '[^a-z]' and length(sp) between 2 and 24),
  lvl int not null check (lvl between 1 and 5),
  start_at timestamptz not null,
  mins int not null check (mins between 1 and 180),
  qn int not null check (qn between 3 and 15),
  qsec int not null check (qsec between 0 and 60),
  pass int not null check (pass between 1 and 15),
  tries int not null default 0 check (tries between 0 and 10),
  made_by uuid,
  made_at timestamptz not null default now(),
  check (pass <= qn)
);
alter table public.events enable row level security;
drop policy if exists "Anyone can see special animals" on public.events;
create policy "Anyone can see special animals" on public.events for select using (true);
revoke all on public.events from anon, authenticated;
grant select on public.events to anon, authenticated;

create or replace function public.release_event(p_sp text, p_lvl int, p_start timestamptz, p_mins int, p_qn int, p_qsec int, p_pass int, p_tries int)
returns uuid language plpgsql security definer set search_path = public as $fn$
declare nid uuid;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  insert into public.events (sp, lvl, start_at, mins, qn, qsec, pass, tries, made_by)
    values (p_sp, p_lvl, greatest(coalesce(p_start, now()), now() - interval '1 minute'), p_mins, p_qn, p_qsec, least(p_pass, p_qn), coalesce(p_tries, 0), auth.uid())
    returning id into nid;
  return nid;
end $fn$;
create or replace function public.update_event(p_id uuid, p_sp text, p_lvl int, p_start timestamptz, p_mins int, p_qn int, p_qsec int, p_pass int, p_tries int)
returns boolean language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update public.events set sp = p_sp, lvl = p_lvl, start_at = coalesce(p_start, start_at), mins = p_mins, qn = p_qn, qsec = p_qsec,
    pass = least(p_pass, p_qn), tries = coalesce(p_tries, 0) where id = p_id;
  return found;
end $fn$;
create or replace function public.end_event(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  delete from public.events where id = p_id;
  return true;
end $fn$;
revoke all on function public.release_event(text, int, timestamptz, int, int, int, int, int), public.update_event(uuid, text, int, timestamptz, int, int, int, int, int), public.end_event(uuid) from public, anon;
grant execute on function public.release_event(text, int, timestamptz, int, int, int, int, int), public.update_event(uuid, text, int, timestamptz, int, int, int, int, int), public.end_event(uuid) to authenticated;

-- Gift packs: an admin makes a one-time code that gives a ranger back their animals.
-- The animals come from what Supabase already holds for that ranger: their cloud save and their public profile.
-- Every pack is open (Nono's choice): each ranger who types the code gets the animals, once each.
-- Every code works for 30 days.
create table if not exists public.gift_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  made_for text,
  code_hash text not null,
  animals jsonb not null,
  made_by uuid,
  made_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  used_at timestamptz,
  used_by uuid
);
alter table public.gift_packs add column if not exists made_for text;
alter table public.gift_packs add column if not exists used_by uuid;
alter table public.gift_packs add column if not exists open_all boolean not null default false;
-- packs kept from deleted rangers are open to every ranger (Nono's choice)
update public.gift_packs set open_all = true where expires_at > now();
create table if not exists public.gift_claims (
  pack_id uuid not null references public.gift_packs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (pack_id, user_id)
);
alter table public.gift_claims enable row level security;
revoke all on public.gift_claims from anon, authenticated;
alter table public.gift_packs alter column user_id drop not null;
alter table public.gift_packs drop constraint if exists gift_packs_user_id_fkey;
alter table public.gift_packs add constraint gift_packs_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;
alter table public.gift_packs enable row level security;
revoke all on public.gift_packs from anon, authenticated;

-- the animals Supabase holds for one ranger, as {"kite": 3, "mudskipper": 2} (species and highest level)
create or replace function public.wg_pack_animals(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare a jsonb := '{}'::jsonb; k text; v jsonb; lv int;
begin
  for k, v in select key, value from jsonb_each(coalesce((select profile->'f' from public.leaderboard where id = p_id), '{}'::jsonb)) loop
    if k !~ '[^a-z]' and length(k) between 2 and 24 and jsonb_typeof(v) = 'array' then
      lv := least(5, greatest(1, coalesce((v->>0)::int, 1)));
      a := a || jsonb_build_object(k, greatest(lv, coalesce((a->>k)::int, 0)));
    end if;
  end loop;
  for k, v in select key, value from jsonb_each(coalesce((select data->'found' from public.saves where user_id = p_id), '{}'::jsonb)) loop
    if k !~ '[^a-z]' and length(k) between 2 and 24 and jsonb_typeof(v) = 'object' then
      lv := least(5, greatest(1, coalesce((v->>'lvl')::int, 1)));
      a := a || jsonb_build_object(k, greatest(lv, coalesce((a->>k)::int, 0)));
    end if;
  end loop;
  return a;
end $fn$;
revoke all on function public.wg_pack_animals(uuid) from public, anon, authenticated;

create or replace function public.wg_pack_code() returns text
language plpgsql volatile set search_path = public, extensions as $fn$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text := 'PACK-'; i int;
begin
  for i in 1..8 loop c := c || substr(abc, 1 + (get_byte(gen_random_bytes(1), 0) % length(abc)), 1); end loop;
  return c;
end $fn$;
revoke all on function public.wg_pack_code() from public, anon, authenticated;

create or replace function public.make_gift_pack(p_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $fn$
declare a jsonb; c text;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  a := public.wg_pack_animals(p_id);
  if a = '{}'::jsonb then return json_build_object('code', null, 'animals', a); end if;
  c := public.wg_pack_code();
  insert into public.gift_packs (user_id, made_for, code_hash, animals, made_by, open_all)
    values (p_id, (select nickname from public.leaderboard where id = p_id), crypt(c, gen_salt('bf')), a, auth.uid(), true);
  return json_build_object('code', c, 'animals', a);
end $fn$;
revoke all on function public.make_gift_pack(uuid) from public, anon;
grant execute on function public.make_gift_pack(uuid) to authenticated;

-- Delete a ranger for good: their leaderboard row, profile, login, cloud save, points and prize codes.
-- Their animals are kept first in a gift pack, and the code comes back so they can start again and get them back.
create or replace function public.delete_ranger(p_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $fn$
declare a jsonb; c text := null; nm text;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_id = auth.uid() or exists (select 1 from public.admins where user_id = p_id) then raise exception 'admins can''t be deleted here'; end if;
  select nickname into nm from public.leaderboard where id = p_id;
  a := public.wg_pack_animals(p_id);
  if a <> '{}'::jsonb then
    c := public.wg_pack_code();
    insert into public.gift_packs (user_id, made_for, code_hash, animals, made_by, open_all) values (null, nm, crypt(c, gen_salt('bf')), a, auth.uid(), true);
  end if;
  delete from public.leaderboard where id = p_id;
  delete from auth.users where id = p_id;
  return json_build_object('code', c, 'animals', a, 'name', nm);
end $fn$;
revoke all on function public.delete_ranger(uuid) from public, anon;
grant execute on function public.delete_ranger(uuid) to authenticated;

create or replace function public.claim_gift_pack(p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $fn$
declare g public.gift_packs;
begin
  if auth.uid() is null then return null; end if;
  for g in select * from public.gift_packs
           where expires_at > now() and (open_all or (used_at is null and (user_id = auth.uid() or user_id is null)))
           order by made_at desc loop
    if crypt(upper(trim(coalesce(p_code, ''))), g.code_hash) = g.code_hash then
      if g.open_all then
        if exists (select 1 from public.gift_claims where pack_id = g.id and user_id = auth.uid()) then
          return jsonb_build_object('_already', true);
        end if;
        insert into public.gift_claims (pack_id, user_id) values (g.id, auth.uid());
      else
        update public.gift_packs set used_at = now(), used_by = auth.uid(), user_id = coalesce(user_id, auth.uid()) where id = g.id;
      end if;
      return g.animals;
    end if;
  end loop;
  return null;
end $fn$;
revoke all on function public.claim_gift_pack(text) from public, anon;
grant execute on function public.claim_gift_pack(text) to authenticated;
