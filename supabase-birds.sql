-- Wetland Go: 15 new birds. Run once in Supabase's SQL Editor, after supabase-prizes.sql.
-- 1. Room on the leaderboard for more than 22 species.
alter table public.leaderboard drop constraint if exists leaderboard_species_check;
alter table public.leaderboard add constraint leaderboard_species_check check (species between 0 and 200);
-- 2. Rarity of every animal, so the new birds earn prize points.
create or replace function public.wg_tier(p text) returns text language sql immutable as $$
  select case
    when p in ('purpleheron','littleegret','nightheron','collaredkf','waterhen','swallow','bulbul','mudskipper','fiddler','monitor',
               'integret','moorhen','greenpigeon','sunbird','tailorbird','prinia','magpierobin','fantail') then 'Common'
    when p in ('striatedheron','storkbillkf','kite','redshank','mudlobster','archerfish','firefly','weaverant',
               'cbittern','wwtern','marshsand','beareakf','btbeeater') then 'Uncommon'
    when p in ('chineseegret','adjutant','horseshoe','nankeen','seaeagle') then 'Rare'
    when p = 'bruguiera' then 'Plant'
  end $$;
