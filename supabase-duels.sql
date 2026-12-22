-- Wetland Go: sudden death matches at the Bakau Stage.
-- Run this whole file once in the Supabase SQL Editor, after supabase-update.sql. It is safe to run again.
-- Two rangers each bet the same number of animals (1 to 3). Supabase checks both own them in their cloud save,
-- runs every round of the fight, and moves the one animal the winner picks from the loser's bet.
-- Nobody's phone decides the result, so it can't be faked.

create extension if not exists pgcrypto with schema extensions;

-- An animal taken away stays gone from a cloud save, unless it was won back later.
create or replace function public.wg_keep_gone() returns trigger
language plpgsql as $fn$
declare k text; t numeric; g jsonb; f jsonb;
begin
  g := coalesce(new.data->'gone', '{}'::jsonb);
  if tg_op = 'UPDATE' then
    for k, t in select key, (value)::text::numeric from jsonb_each(coalesce(old.data->'gone', '{}'::jsonb)) where jsonb_typeof(value) = 'number' loop
      if coalesce((g->>k)::numeric, 0) < t then g := g || jsonb_build_object(k, t); end if;
    end loop;
  end if;
  f := coalesce(new.data->'found', '{}'::jsonb);
  for k, t in select key, (value)::text::numeric from jsonb_each(g) where jsonb_typeof(value) = 'number' loop
    if f ? k and coalesce((f->k->>'at')::numeric, (f->k->>'t')::numeric, 0) < t then f := f - k; end if;
  end loop;
  new.data := jsonb_set(jsonb_set(new.data, '{gone}', g), '{found}', f);
  return new;
end $fn$;
drop trigger if exists wg_keep_gone on public.saves;
create trigger wg_keep_gone before insert or update on public.saves for each row execute function public.wg_keep_gone();

-- Base stats from the game (attack, defence, energy, rarity boost, habitat), the same as data.js.
create or replace function public.wg_duel_stats() returns jsonb language sql immutable as $fn$
  select '{"purpleheron":[7,5,6,1.35,"water"],"littleegret":[5,4,5,1,"water"],"chineseegret":[6,6,6,1.35,"water"],"adjutant":[8,7,8,1.35,"mud"],"nightheron":[5,5,5,1,"water"],"striatedheron":[6,4,4,1.15,"water"],"collaredkf":[6,3,4,1,"water"],"storkbillkf":[8,4,5,1.15,"water"],"waterhen":[3,5,5,1,"mud"],"kite":[8,5,6,1.15,"air"],"redshank":[4,4,4,1.15,"mud"],"swallow":[5,3,3,1,"air"],"bulbul":[3,3,3,1,"air"],"mudskipper":[3,5,4,1,"mud"],"fiddler":[5,6,3,1,"mud"],"mudlobster":[4,8,5,1.15,"mud"],"archerfish":[6,3,4,1.15,"water"],"horseshoe":[3,10,7,1.35,"water"],"monitor":[8,7,8,1,"water"],"firefly":[2,3,3,1.15,"air"],"weaverant":[5,5,3,1.15,"air"],"integret":[6,4,5,1,"water"],"cbittern":[5,4,4,1.15,"water"],"nankeen":[6,5,6,1.35,"water"],"wwtern":[5,3,4,1.15,"air"],"marshsand":[4,3,4,1.15,"mud"],"moorhen":[3,5,5,1,"water"],"seaeagle":[9,6,8,1.35,"air"],"beareakf":[6,3,3,1.15,"water"],"btbeeater":[6,3,4,1.15,"air"],"greenpigeon":[3,4,5,1,"air"],"sunbird":[2,3,3,1,"air"],"tailorbird":[3,3,3,1,"air"],"prinia":[2,3,3,1,"mud"],"magpierobin":[4,4,4,1,"mud"],"fantail":[3,3,3,1,"air"]}'::jsonb
$fn$;

create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  a_id uuid not null references auth.users(id) on delete cascade,
  b_id uuid not null references auth.users(id) on delete cascade,
  a_name text not null default '',
  b_name text not null default '',
  n int not null check (n between 1 and 3),
  a_bet jsonb not null,
  b_bet jsonb,
  state text not null default 'invited' check (state in ('invited','fighting','pick','done','declined','cancelled','expired')),
  a_hp jsonb, b_hp jsonb,
  ai int not null default 0, bi int not null default 0,
  a_move text, b_move text,
  a_miss int not null default 0, b_miss int not null default 0,
  round int not null default 0,
  deadline timestamptz not null default now() + interval '2 minutes',
  log jsonb not null default '[]'::jsonb,
  winner uuid,
  picked text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.duels enable row level security;
drop policy if exists "Players see their own matches" on public.duels;
create policy "Players see their own matches" on public.duels for select to authenticated using (auth.uid() in (a_id, b_id));
revoke all on public.duels from anon, authenticated;
grant select on public.duels to authenticated;

-- one card's stats at a level, worked out the same way as statFor() in data.js
create or replace function public.wg_card(p_sp text, p_lvl int) returns jsonb
language plpgsql immutable as $fn$
declare b jsonb := public.wg_duel_stats()->p_sp; m numeric;
begin
  if b is null then return null; end if;
  m := (b->>3)::numeric * (1 + 0.12 * (greatest(1, least(5, p_lvl)) - 1));
  return jsonb_build_object('sp', p_sp, 'lvl', greatest(1, least(5, p_lvl)),
    'atk', round((b->>0)::numeric * 10 * m), 'def', round((b->>1)::numeric * 10 * m), 'hp', round(30 + (b->>2)::numeric * 12 * m), 'ty', b->>4);
end $fn$;

-- the animals a player bets, checked against their cloud save, with the level the save holds
create or replace function public.wg_bet(p_uid uuid, p_sps text[]) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare f jsonb; out jsonb := '[]'::jsonb; s text; c jsonb;
begin
  if p_sps is null or array_length(p_sps, 1) is null or array_length(p_sps, 1) > 3 then raise exception 'bet 1 to 3 animals'; end if;
  if (select count(distinct x) from unnest(p_sps) x) <> array_length(p_sps, 1) then raise exception 'each animal can be bet once'; end if;
  f := coalesce((select data->'found' from public.saves where user_id = p_uid), '{}'::jsonb);
  foreach s in array p_sps loop
    if not (f ? s) then raise exception 'not in your field guide: %', s; end if;
    c := public.wg_card(s, coalesce((f->s->>'lvl')::int, 1));
    if c is null then raise exception 'that animal can''t fight: %', s; end if;
    out := out || jsonb_build_array(jsonb_build_object('sp', s, 'lvl', c->'lvl'));
  end loop;
  return out;
end $fn$;
revoke all on function public.wg_bet(uuid, text[]) from public, anon, authenticated;

create or replace function public.wg_busy(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from public.duels where p_uid in (a_id, b_id) and state in ('invited','fighting','pick') and deadline > now() - interval '10 minutes');
$fn$;
revoke all on function public.wg_busy(uuid) from public, anon, authenticated;

create or replace function public.duel_invite(p_b uuid, p_bet text[]) returns uuid
language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid(); bet jsonb; nid uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.wg_banned(me) then raise exception 'banned'; end if;
  if p_b = me then raise exception 'you can''t challenge yourself'; end if;
  if not exists (select 1 from public.leaderboard where id = p_b) then raise exception 'that ranger isn''t on the leaderboard'; end if;
  perform public.duel_tidy(me); perform public.duel_tidy(p_b);
  if public.wg_busy(me) then raise exception 'you already have a match open'; end if;
  if public.wg_busy(p_b) then raise exception 'that ranger is busy with another match'; end if;
  bet := public.wg_bet(me, p_bet);
  insert into public.duels (a_id, b_id, a_name, b_name, n, a_bet, deadline)
    values (me, p_b, coalesce((select nickname from public.leaderboard where id = me), 'Ranger'), coalesce((select nickname from public.leaderboard where id = p_b), 'Ranger'),
            jsonb_array_length(bet), bet, now() + interval '2 minutes')
    returning id into nid;
  return nid;
end $fn$;

-- the other ranger answers: their bet (same number of animals) starts the fight, or no bet declines
create or replace function public.duel_answer(p_id uuid, p_bet text[]) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare d public.duels; bet jsonb; ab jsonb; ahp jsonb := '[]'::jsonb; bhp jsonb := '[]'::jsonb; x jsonb;
begin
  select * into d from public.duels where id = p_id for update;
  if not found or d.b_id <> auth.uid() then raise exception 'no such match'; end if;
  if d.state <> 'invited' then raise exception 'this challenge isn''t open any more'; end if;
  if d.deadline < now() then update public.duels set state = 'expired', updated_at = now() where id = p_id; raise exception 'this challenge has ended'; end if;
  if p_bet is null or array_length(p_bet, 1) is null then
    update public.duels set state = 'declined', updated_at = now() where id = p_id; return null;
  end if;
  if public.wg_banned(auth.uid()) then raise exception 'banned'; end if;
  bet := public.wg_bet(auth.uid(), p_bet);
  if jsonb_array_length(bet) <> d.n then raise exception 'bet exactly % animals', d.n; end if;
  -- the challenger must still have what they bet
  ab := public.wg_bet(d.a_id, array(select x2->>'sp' from jsonb_array_elements(d.a_bet) x2));
  for x in select * from jsonb_array_elements(ab) loop ahp := ahp || to_jsonb((public.wg_card(x->>'sp', (x->>'lvl')::int)->>'hp')::int); end loop;
  for x in select * from jsonb_array_elements(bet) loop bhp := bhp || to_jsonb((public.wg_card(x->>'sp', (x->>'lvl')::int)->>'hp')::int); end loop;
  update public.duels set a_bet = ab, b_bet = bet, a_hp = ahp, b_hp = bhp, state = 'fighting', round = 1,
    deadline = now() + interval '20 seconds', updated_at = now() where id = p_id;
  select to_jsonb(dd) into x from public.duels dd where id = p_id;
  return x;
end $fn$;

create or replace function public.duel_cancel(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $fn$
begin
  update public.duels set state = 'cancelled', updated_at = now() where id = p_id and a_id = auth.uid() and state = 'invited';
  return found;
end $fn$;

-- move the picked animal from the loser's cloud save to the winner's
create or replace function public.wg_duel_move_card(p_from uuid, p_to uuid, p_sp text, p_lvl int, p_from_name text) returns void
language plpgsql security definer set search_path = public as $fn$
declare nowms numeric := floor(extract(epoch from clock_timestamp()) * 1000); w jsonb; e jsonb;
begin
  update public.saves set data = jsonb_set(jsonb_set(data, '{found}', coalesce(data->'found', '{}'::jsonb) - p_sp),
      '{gone}', coalesce(data->'gone', '{}'::jsonb) || jsonb_build_object(p_sp, nowms)), updated_at = now()
    where user_id = p_from;
  insert into public.saves (user_id, data) values (p_to, '{}'::jsonb) on conflict (user_id) do nothing;
  select data into w from public.saves where user_id = p_to;
  e := coalesce(w->'found'->p_sp, '{}'::jsonb);
  e := e || jsonb_build_object('lvl', greatest(p_lvl, coalesce((e->>'lvl')::int, 0)), 'stars', greatest(2, coalesce((e->>'stars')::int, 0)),
                               'n', greatest(1, coalesce((e->>'n')::int, 0)), 't', coalesce((e->'t'), to_jsonb(nowms)), 'at', nowms, 'from', left(p_from_name, 24));
  update public.saves set data = jsonb_set(jsonb_set(w, '{found}', coalesce(w->'found', '{}'::jsonb) || jsonb_build_object(p_sp, e)),
      '{gone}', coalesce(w->'gone', '{}'::jsonb) - p_sp), updated_at = now()
    where user_id = p_to;
end $fn$;
revoke all on function public.wg_duel_move_card(uuid, uuid, text, int, text) from public, anon, authenticated;

create or replace function public.wg_duel_finish_pick(p_id uuid, p_sp text) returns void
language plpgsql security definer set search_path = public as $fn$
declare d public.duels; lb jsonb; card jsonb; loser uuid; lname text;
begin
  select * into d from public.duels where id = p_id for update;
  if d.state <> 'pick' then return; end if;
  if d.winner = d.a_id then lb := d.b_bet; loser := d.b_id; lname := d.b_name; else lb := d.a_bet; loser := d.a_id; lname := d.a_name; end if;
  select x into card from jsonb_array_elements(lb) x where x->>'sp' = p_sp limit 1;
  if card is null then raise exception 'pick one of the animals they bet'; end if;
  perform public.wg_duel_move_card(loser, d.winner, p_sp, (card->>'lvl')::int, lname);
  update public.duels set state = 'done', picked = p_sp, updated_at = now() where id = p_id;
end $fn$;
revoke all on function public.wg_duel_finish_pick(uuid, text) from public, anon, authenticated;

-- one round of the fight, the same rules as the stage: power, steady or hold firm, with habitat advantage
create or replace function public.wg_duel_round(p_id uuid) returns void
language plpgsql security definer set search_path = public as $fn$
declare d public.duels; am text; bm text; ca jsonb; cb jsonb; adv int; ea int; eb int; ta int; tb int;
  ga numeric; gb numeric; ka numeric; kb numeric; ma numeric; mb numeric; out text := null; ahp jsonb; bhp jsonb; ko text := null; amiss int; bmiss int;
begin
  select * into d from public.duels where id = p_id for update;
  if d.state <> 'fighting' then return; end if;
  if (d.a_move is null or d.b_move is null) and d.deadline > now() then return; end if;
  amiss := case when d.a_move is null then d.a_miss + 1 else 0 end;
  bmiss := case when d.b_move is null then d.b_miss + 1 else 0 end;
  -- missing two rounds in a row (left the match) loses it
  if amiss >= 2 or bmiss >= 2 then
    update public.duels set state = 'pick', winner = case when amiss >= 2 and bmiss < 2 then b_id when bmiss >= 2 and amiss < 2 then a_id else (case when random() < 0.5 then a_id else b_id end) end,
      note = 'left', a_miss = amiss, b_miss = bmiss, a_move = null, b_move = null, deadline = now() + interval '2 minutes', updated_at = now() where id = p_id;
    return;
  end if;
  am := coalesce(d.a_move, 'steady'); bm := coalesce(d.b_move, 'steady');
  ca := public.wg_card(d.a_bet->d.ai->>'sp', (d.a_bet->d.ai->>'lvl')::int);
  cb := public.wg_card(d.b_bet->d.bi->>'sp', (d.b_bet->d.bi->>'lvl')::int);
  adv := case when (ca->>'ty' = 'water' and cb->>'ty' = 'mud') or (ca->>'ty' = 'mud' and cb->>'ty' = 'air') or (ca->>'ty' = 'air' and cb->>'ty' = 'water') then 1
              when (cb->>'ty' = 'water' and ca->>'ty' = 'mud') or (cb->>'ty' = 'mud' and ca->>'ty' = 'air') or (cb->>'ty' = 'air' and ca->>'ty' = 'water') then -1 else 0 end;
  ga := case am when 'power' then 1.3 when 'brace' then 0.6 else 1 end; ka := case am when 'power' then 1.25 when 'brace' then 0.5 else 1 end;
  gb := case bm when 'power' then 1.3 when 'brace' then 0.6 else 1 end; kb := case bm when 'power' then 1.25 when 'brace' then 0.5 else 1 end;
  ma := case when adv > 0 then 1.3 when adv < 0 then 0.8 else 1 end; mb := case when adv < 0 then 1.3 when adv > 0 then 0.8 else 1 end;
  -- damage to B and to A, like hit() in game.js
  tb := greatest(4, round(((ca->>'atk')::numeric * ma * ga - (cb->>'def')::numeric * 0.45) * (0.85 + random() * 0.3) / 3 * kb * (case when adv > 0 then 0.8 else 1 end)));
  ta := greatest(4, round(((cb->>'atk')::numeric * mb * gb - (ca->>'def')::numeric * 0.45) * (0.85 + random() * 0.3) / 3 * ka * (case when adv < 0 then 0.8 else 1 end)));
  ea := (d.a_hp->>d.ai)::int - ta; eb := (d.b_hp->>d.bi)::int - tb;
  if eb <= 0 and eb <= ea then ko := 'b'; ea := greatest(ea, 1); eb := 0;
  elsif ea <= 0 then ko := 'a'; eb := greatest(eb, 1); ea := 0; end if;
  ahp := jsonb_set(d.a_hp, array[d.ai::text], to_jsonb(ea)); bhp := jsonb_set(d.b_hp, array[d.bi::text], to_jsonb(eb));
  update public.duels set a_hp = ahp, b_hp = bhp, a_miss = amiss, b_miss = bmiss,
    log = log || jsonb_build_array(jsonb_build_object('r', d.round, 'am', am, 'bm', bm, 'ta', ta, 'tb', tb, 'ko', ko, 'ai', d.ai, 'bi', d.bi)),
    ai = ai + case when ko = 'a' then 1 else 0 end, bi = bi + case when ko = 'b' then 1 else 0 end,
    a_move = null, b_move = null, round = round + 1, deadline = now() + interval '20 seconds', updated_at = now()
    where id = p_id;
  select * into d from public.duels where id = p_id;
  if d.bi >= d.n then out := 'a'; elsif d.ai >= d.n then out := 'b';
  elsif d.round > 60 then
    out := case when (select sum(v::int) from jsonb_array_elements_text(d.a_hp) v) >= (select sum(v::int) from jsonb_array_elements_text(d.b_hp) v) then 'a' else 'b' end;
  end if;
  if out is not null then
    update public.duels set state = 'pick', winner = case when out = 'a' then a_id else b_id end, deadline = now() + interval '2 minutes', updated_at = now() where id = p_id;
  end if;
end $fn$;
revoke all on function public.wg_duel_round(uuid) from public, anon, authenticated;

-- settles anything whose time is up: old challenges end, idle rounds play, an unpicked prize goes to the highest level
create or replace function public.duel_tidy(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $fn$
declare r record; best text;
begin
  for r in select * from public.duels where p_uid in (a_id, b_id) and state in ('invited','fighting','pick') and deadline < now() loop
    if r.state = 'invited' then update public.duels set state = 'expired', updated_at = now() where id = r.id;
    elsif r.state = 'fighting' then perform public.wg_duel_round(r.id);
    else
      select x->>'sp' into best from jsonb_array_elements(case when r.winner = r.a_id then r.b_bet else r.a_bet end) x order by (x->>'lvl')::int desc limit 1;
      perform public.wg_duel_finish_pick(r.id, best);
    end if;
  end loop;
end $fn$;
revoke all on function public.duel_tidy(uuid) from public, anon, authenticated;

create or replace function public.duel_move(p_id uuid, p_move text) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare d public.duels; x jsonb;
begin
  if p_move not in ('power','steady','brace') then raise exception 'unknown move'; end if;
  select * into d from public.duels where id = p_id for update;
  if not found or auth.uid() not in (d.a_id, d.b_id) then raise exception 'no such match'; end if;
  if d.state = 'fighting' then
    if auth.uid() = d.a_id then update public.duels set a_move = p_move where id = p_id;
    else update public.duels set b_move = p_move where id = p_id; end if;
    perform public.wg_duel_round(p_id);
  end if;
  select to_jsonb(dd) - 'a_move' - 'b_move' into x from public.duels dd where id = p_id;
  return x;
end $fn$;

-- read a match (and settle it if time ran out). The other player's move stays hidden until the round plays.
create or replace function public.duel_get(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare d public.duels; x jsonb;
begin
  select * into d from public.duels where id = p_id;
  if not found or auth.uid() not in (d.a_id, d.b_id) then return null; end if;
  if d.state in ('invited','fighting','pick') and d.deadline < now() then perform public.duel_tidy(auth.uid()); end if;
  select to_jsonb(dd) - 'a_move' - 'b_move' || jsonb_build_object('a_ready', dd.a_move is not null, 'b_ready', dd.b_move is not null, 'now', now()) into x from public.duels dd where id = p_id;
  return x;
end $fn$;

-- open challenges sent to me
create or replace function public.duel_inbox() returns jsonb
language plpgsql security definer set search_path = public as $fn$
begin
  perform public.duel_tidy(auth.uid());
  return coalesce((select jsonb_agg(to_jsonb(d) - 'a_move' - 'b_move' order by created_at desc) from public.duels d
                   where b_id = auth.uid() and state = 'invited' and deadline > now()), '[]'::jsonb);
end $fn$;

create or replace function public.duel_pick(p_id uuid, p_sp text) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare d public.duels; x jsonb;
begin
  select * into d from public.duels where id = p_id;
  if not found or d.winner is distinct from auth.uid() or d.state <> 'pick' then raise exception 'only the winner can pick, once'; end if;
  perform public.wg_duel_finish_pick(p_id, p_sp);
  select to_jsonb(dd) - 'a_move' - 'b_move' into x from public.duels dd where id = p_id;
  return x;
end $fn$;

revoke all on function public.duel_invite(uuid, text[]), public.duel_answer(uuid, text[]), public.duel_cancel(uuid), public.duel_move(uuid, text), public.duel_get(uuid), public.duel_inbox(), public.duel_pick(uuid, text) from public, anon;
grant execute on function public.duel_invite(uuid, text[]), public.duel_answer(uuid, text[]), public.duel_cancel(uuid), public.duel_move(uuid, text), public.duel_get(uuid), public.duel_inbox(), public.duel_pick(uuid, text) to authenticated;
