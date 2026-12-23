/* Wetland Go: shared leaderboard (Supabase). Turns on once config.js has the project URL and public anon key. */
(function(){
const C=window.WG_CONFIG||{};
const LB={enabled:!!(C.supabaseUrl&&C.supabaseAnonKey),client:null,user:null,ready:null};
const BAD=['fuck','shit','bitch','cunt','dick','porn','sex','nazi','rape','babi','bodoh','pukimak','puki','sial','lancau','kontol','anjing'];
/* 3 to 16 letters, numbers, spaces or underscores, with no rude words */
LB.validName=function(n){n=(n||'').trim().replace(/\s+/g,' ');if(!/^[A-Za-z0-9 _]{3,16}$/.test(n))return null;const flat=n.toLowerCase().replace(/[^a-z]/g,'');if(BAD.some(b=>flat.includes(b)))return null;return n;};
function loadLib(){return new Promise((res,rej)=>{if(window.supabase)return res();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';s.onload=res;s.onerror=()=>rej(new Error('library'));document.head.appendChild(s);});}
LB.init=function(){
  if(!LB.enabled)return Promise.resolve(false);
  if(!LB.ready)LB.ready=(async()=>{
    await loadLib();
    LB.client=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true}});
    let {data}=await LB.client.auth.getSession();let session=data&&data.session;
    if(!session){const r=await LB.client.auth.signInAnonymously();if(r.error)throw r.error;session=r.data.session;}
    LB.user=session.user;return true;
  })().catch(e=>{LB.ready=null;throw e;});
  return LB.ready;
};
/* score updates only; the name stays as first chosen */
LB.submit=async function(row){await LB.init();const {error}=await LB.client.from('leaderboard').update({species:row.species,score:row.score,rank:row.rank,updated_at:new Date().toISOString()}).eq('id',LB.user.id);if(error)throw error;};
LB.me=async function(){await LB.init();const {data,error}=await LB.client.from('leaderboard').select('nickname').eq('id',LB.user.id).maybeSingle();if(error)throw error;return data;};
LB.join=async function(row){await LB.init();const {error}=await LB.client.from('leaderboard').insert({id:LB.user.id,nickname:row.nickname,species:row.species,score:row.score,rank:row.rank});if(error)throw error;};
LB.taken=e=>!!e&&(e.code==='23505'||/duplicate key|unique/i.test(String(e.message||'')));
LB.top=async function(){await LB.init();const {data,error}=await LB.client.from('leaderboard').select('id,nickname,species,score,rank').order('score',{ascending:false}).limit(20);if(error)throw error;return data||[];};
LB.getStage=async function(){await LB.init();const {data,error}=await LB.client.from('arena').select('holder_id,holder_name,species,lvl,team,since').eq('id','bakau-stage').maybeSingle();if(error)throw error;return data;};
LB.claimStage=async function(row){await LB.init();const {error}=await LB.client.from('arena').update({holder_id:LB.user.id,holder_name:row.holder_name,species:row.team[0].species,lvl:Math.min(5,row.team[0].lvl),team:row.team,since:new Date().toISOString()}).eq('id','bakau-stage');if(error)throw error;};
LB.place=async function(score){await LB.init();const {count,error}=await LB.client.from('leaderboard').select('id',{count:'exact',head:true}).gt('score',score);if(error)throw error;return (count||0)+1;};
/* prize points: the database works out and stores every point */
LB.rpc=async function(fn,args){await LB.init();const {data,error}=await LB.client.rpc(fn,args);if(error)throw error;return data;};
LB.award=(species,lvl)=>LB.rpc('award_animal',{p_species:species,p_lvl:lvl});
LB.checkIn=hut=>LB.rpc('check_in',{p_hut:hut});
LB.redeem=prize=>LB.rpc('redeem',{p_prize:prize});
LB.kkDay=()=>new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
LB.myPoints=async function(){await LB.init();const {data,error}=await LB.client.from('points').select('balance').eq('user_id',LB.user.id).maybeSingle();if(error)throw error;return data?data.balance:0;};
LB.todayCheckins=async function(){await LB.init();const {data,error}=await LB.client.from('checkins').select('hut').eq('user_id',LB.user.id).eq('day',LB.kkDay());if(error)throw error;return (data||[]).map(x=>x.hut);};
LB.myCodes=async function(){await LB.init();const {data,error}=await LB.client.from('redemptions').select('code,prize,created_at,used_at').eq('user_id',LB.user.id).order('created_at',{ascending:false}).limit(20);if(error)throw error;return data||[];};
/* a short, readable reason for an error, shown to the player */
LB.why=function(e){const m=String((e&&(e.message||e.error_description||e.msg))||e||'unknown error');
  if(/anonymous sign-ins are disabled/i.test(m))return 'anonymous sign-ins are turned off in Supabase.';
  if(/library/.test(m))return 'the Supabase library could not load.';
  if(/award_animal|check_in|redeem|relation "public\.(points|checkins|redemptions)"|table 'public\.(points|checkins|redemptions)'|PGRST202/i.test(m+(e&&e.code||'')))return 'the prize points lines still need running in Supabase (supabase-prizes.sql).';
  if(/relation .* does not exist|Could not find the table/i.test(m))return 'the leaderboard table is missing. Run supabase-setup.sql.';
  if(/permission denied/i.test(m)||(e&&e.code==='42501'))return 'players have no access to the table yet. Run the grant lines in supabase-setup.sql.';
  if(/row-level security|violates/i.test(m))return 'the database refused the save ('+m.slice(0,80)+').';
  if(/Failed to fetch|NetworkError|Load failed/i.test(m))return 'no connection to Supabase.';
  return m.slice(0,120);};
/* cloud save: the player's whole game, so it follows their login to any phone */
LB.loadSave=async function(){await LB.init();const {data,error}=await LB.client.from('saves').select('data,updated_at').eq('user_id',LB.user.id).maybeSingle();if(error)throw error;return data;};
LB.putSave=async function(d){await LB.init();const {error}=await LB.client.from('saves').upsert({user_id:LB.user.id,data:d,updated_at:new Date().toISOString()});if(error)throw error;};
/* admin rights live in Supabase (table admins, read only through is_admin), never in a name check here */
LB.isAdmin=async function(){await LB.init();const {data,error}=await LB.client.rpc('is_admin');if(error)throw error;return data===true;};
LB.isBanned=async function(){await LB.init();const {data,error}=await LB.client.rpc('is_banned');if(error)throw error;return data===true;};
LB.reportNoGps=async function(kind){await LB.init();const {data,error}=await LB.client.rpc('report_no_gps',{p_kind:kind});if(error)throw error;return data===true;};
LB.ban=async function(id,reason){await LB.init();const {error}=await LB.client.rpc('ban_player',{p_id:id,p_reason:reason});if(error)throw error;};
LB.unban=async function(id){await LB.init();const {error}=await LB.client.rpc('unban_player',{p_id:id});if(error)throw error;};
LB.banStatus=async function(id){await LB.init();const {data,error}=await LB.client.rpc('ban_status',{p_id:id});if(error)throw error;return data;};
/* Reset login: an admin gets a one-time code; the ranger picks their own new password with it */
LB.resetLogin=async function(id){await LB.init();const {data,error}=await LB.client.rpc('reset_login',{p_id:id});if(error)throw error;return data;};
LB.useResetCode=async function(name,code,pw){await LB.init();const {data,error}=await LB.client.rpc('use_reset_code',{p_name:String(name||'').trim(),p_email:LB.emailFor(name),p_code:String(code||'').trim().toUpperCase(),p_password:pw});if(error)throw error;return data===true;};
/* special animals an admin released: everyone reads them, only admins add or end them (checked in Supabase) */
LB.listEvents=async function(){await LB.init();const since=new Date(Date.now()-864e5).toISOString();const {data,error}=await LB.client.from('events').select('id,sp,lvl,start_at,mins,qn,qsec,pass,tries').gte('start_at',since).order('start_at');if(error)throw error;return data||[];};
LB.releaseEvent=async function(a){await LB.init();const {error}=await LB.client.rpc('release_event',a);if(error)throw error;};
LB.updateEvent=async function(a){await LB.init();const {error}=await LB.client.rpc('update_event',a);if(error)throw error;};
/* gift packs: an admin makes a one-time code holding a ranger's animals; only that ranger can use it */
LB.makeGiftPack=async function(id){await LB.init();const {data,error}=await LB.client.rpc('make_gift_pack',{p_id:id});if(error)throw error;return data;};
LB.claimGiftPack=async function(code){await LB.init();const {data,error}=await LB.client.rpc('claim_gift_pack',{p_code:String(code||'').trim().toUpperCase()});if(error)throw error;return data;};
LB.deleteRanger=async function(id){await LB.init();const {data,error}=await LB.client.rpc('delete_ranger',{p_id:id});if(error)throw error;return data;};
/* sudden death matches: every step runs in Supabase (supabase-duels.sql) */
LB.duel=async function(fn,args){await LB.init();const {data,error}=await LB.client.rpc(fn,args||{});if(error)throw error;return data;};
LB.endEvent=async function(id){await LB.init();const {error}=await LB.client.rpc('end_event',{p_id:id});if(error)throw error;};
/* public game profile: field guide, levels and stage team only, never login details */
LB.saveProfile=async function(prof){await LB.init();const {error}=await LB.client.from('leaderboard').update({profile:prof}).eq('id',LB.user.id);if(error)throw error;};
LB.getProfile=async function(id){await LB.init();const {data,error}=await LB.client.from('leaderboard').select('id,nickname,species,score,rank,profile').eq('id',id).maybeSingle();if(error)throw error;return data;};
/* logins: a player's name and password, kept by Supabase Auth; the game never stores a password */
LB.emailFor=n=>String(n||'').trim().toLowerCase().replace(/\s+/g,'_')+'@players.example.com';
LB.isAnon=()=>!!(LB.user&&(LB.user.is_anonymous||!LB.user.email));
LB.makeLogin=async function(name,pw){await LB.init();let r=await LB.client.auth.updateUser({email:LB.emailFor(name)});if(r.error)throw r.error;r=await LB.client.auth.updateUser({password:pw});if(r.error)throw r.error;LB.user=r.data.user||LB.user;return LB.user;};
LB.signIn=async function(name,pw){await LB.init();const r=await LB.client.auth.signInWithPassword({email:LB.emailFor(name),password:pw});if(r.error)throw r.error;LB.user=r.data.user;return LB.user;};
LB.signOut=async function(){await LB.init();await LB.client.auth.signOut();LB.ready=null;LB.user=null;};
LB.authWhy=function(e){const m=String((e&&(e.message||e.msg))||e||'');
  if(/invalid login credentials/i.test(m))return 'That name and password don\u2019t match. Check them and try again.';
  if(/already (been )?registered|already exists|email.*(taken|in use)|duplicate/i.test(m))return 'That name already has a login. Try logging in instead.';
  if(/email not confirmed|confirm/i.test(m))return 'Logins are not switched on yet. The game\u2019s owner needs to turn off email confirmation in Supabase.';
  if(/password should be at least|weak password|password.*characters/i.test(m))return 'Please use a password of at least 6 characters.';
  if(/signups? not allowed|disabled/i.test(m))return 'New logins are switched off in Supabase right now.';
  if(/Failed to fetch|NetworkError|Load failed/i.test(m))return 'No connection right now. Check your internet and try again.';
  return 'Something went wrong ('+m.slice(0,80)+'). Please try again.';};
window.WG_LB=LB;
})();
