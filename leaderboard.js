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
LB.submit=async function(row){await LB.init();const {error}=await LB.client.from('leaderboard').upsert({id:LB.user.id,nickname:row.nickname,species:row.species,score:row.score,rank:row.rank,updated_at:new Date().toISOString()});if(error)throw error;};
LB.top=async function(){await LB.init();const {data,error}=await LB.client.from('leaderboard').select('id,nickname,species,score,rank').order('score',{ascending:false}).limit(20);if(error)throw error;return data||[];};
LB.getStage=async function(){await LB.init();const {data,error}=await LB.client.from('arena').select('holder_id,holder_name,species,lvl,since').eq('id','bakau-stage').maybeSingle();if(error)throw error;return data;};
LB.claimStage=async function(row){await LB.init();const {error}=await LB.client.from('arena').update({holder_id:LB.user.id,holder_name:row.holder_name,species:row.species,lvl:row.lvl,since:new Date().toISOString()}).eq('id','bakau-stage');if(error)throw error;};
LB.place=async function(score){await LB.init();const {count,error}=await LB.client.from('leaderboard').select('id',{count:'exact',head:true}).gt('score',score);if(error)throw error;return (count||0)+1;};
window.WG_LB=LB;
})();
