-- Wetland Go: animals can now grow to level 15 (they were limited to 5).
-- Run this whole file once in the Supabase SQL Editor, after supabase-duels.sql and supabase-admin.sql. It is safe to run again.
-- It changes rules only. No player, animal or score is deleted or changed.

-- the old single-animal stage column allowed levels 1 to 5
alter table public.arena drop constraint if exists arena_lvl_check;
alter table public.arena add constraint arena_lvl_check check (lvl between 1 and 15);

-- stats in a match, up to level 15
create or replace function public.wg_card(p_sp text, p_lvl int) returns jsonb
language plpgsql immutable as $fn$
declare b jsonb := public.wg_duel_stats()->p_sp; m numeric;
begin
  if b is null then return null; end if;
  m := (b->>3)::numeric * (1 + 0.12 * (greatest(1, least(15, p_lvl)) - 1));
  return jsonb_build_object('sp', p_sp, 'lvl', greatest(1, least(15, p_lvl)),
    'atk', round((b->>0)::numeric * 10 * m), 'def', round((b->>1)::numeric * 10 * m), 'hp', round(30 + (b->>2)::numeric * 12 * m), 'ty', b->>4);
end $fn$;

-- each round now gives 30 seconds, because the new screen shows the moves first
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
    deadline = now() + interval '30 seconds', updated_at = now() where id = p_id;
  select to_jsonb(dd) into x from public.duels dd where id = p_id;
  return x;
end $fn$;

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
    a_move = null, b_move = null, round = round + 1, deadline = now() + interval '30 seconds', updated_at = now()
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

-- winning an animal you already own now gives you an extra one, to trade for a mangrove seedling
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
                               'n', greatest(1, coalesce((e->>'n')::int, 0)), 'ex', coalesce((e->>'ex')::int, 0) + case when e ? 'lvl' then 1 else 0 end, 't', coalesce((e->'t'), to_jsonb(nowms)), 'at', nowms, 'from', left(p_from_name, 24));
  update public.saves set data = jsonb_set(jsonb_set(w, '{found}', coalesce(w->'found', '{}'::jsonb) || jsonb_build_object(p_sp, e)),
      '{gone}', coalesce(w->'gone', '{}'::jsonb) - p_sp), updated_at = now()
    where user_id = p_to;
end $fn$;

-- gift packs keep levels up to 15
create or replace function public.wg_pack_animals(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare a jsonb := '{}'::jsonb; k text; v jsonb; lv int;
begin
  for k, v in select key, value from jsonb_each(coalesce((select profile->'f' from public.leaderboard where id = p_id), '{}'::jsonb)) loop
    if k !~ '[^a-z]' and length(k) between 2 and 24 and jsonb_typeof(v) = 'array' then
      lv := least(15, greatest(1, coalesce((v->>0)::int, 1)));
      a := a || jsonb_build_object(k, greatest(lv, coalesce((a->>k)::int, 0)));
    end if;
  end loop;
  for k, v in select key, value from jsonb_each(coalesce((select data->'found' from public.saves where user_id = p_id), '{}'::jsonb)) loop
    if k !~ '[^a-z]' and length(k) between 2 and 24 and jsonb_typeof(v) = 'object' then
      lv := least(15, greatest(1, coalesce((v->>'lvl')::int, 1)));
      a := a || jsonb_build_object(k, greatest(lv, coalesce((a->>k)::int, 0)));
    end if;
  end loop;
  return a;
end $fn$;

revoke all on function public.wg_duel_round(uuid), public.wg_duel_move_card(uuid, uuid, text, int, text) from public, anon, authenticated;
