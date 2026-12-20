/* Wetland Go: real-world time of day and tide for Kota Kinabalu */
(function(){
const LAT=5.9856,LON=116.0867,TZ='Asia/Kuala_Lumpur',OFF=8*3600e3;
/* sunrise and sunset (NOAA approximation, good to a few minutes) */
function sun(at){
  const kk=new Date(at.getTime()+OFF),y=kk.getUTCFullYear(),day0=Date.UTC(y,kk.getUTCMonth(),kk.getUTCDate());
  const N=Math.round((day0-Date.UTC(y,0,1))/864e5)+1,g=2*Math.PI/365*(N-1),r=Math.PI/180;
  const eqt=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
  const dec=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  const ha=Math.acos(Math.cos(90.833*r)/(Math.cos(LAT*r)*Math.cos(dec))-Math.tan(LAT*r)*Math.tan(dec))/r;
  const base=day0-OFF+OFF; // the KK calendar day, counted in UTC minutes from its UTC midnight
  return {rise:new Date(base+(720-4*(LON+ha)-eqt)*6e4),set:new Date(base+(720-4*(LON-ha)-eqt)*6e4)};
}
function timeOfDay(at){
  at=at||new Date();const s=sun(at),rise=s.rise.getTime(),set=s.set.getTime(),t=at.getTime(),m=6e4;
  if(t>=rise-30*m&&t<rise+120*m)return 'd';
  if(t>=rise+120*m&&t<set-90*m)return 'y';
  if(t>=set-90*m&&t<set+40*m)return 'k';
  return 'n';
}
const fmt=d=>{try{return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:TZ}).format(d);}catch(e){const k=new Date(d.getTime()+OFF);return k.getUTCHours()+':'+String(k.getUTCMinutes()).padStart(2,'0');}};
/* tide: Open-Meteo marine API (sea level including tides, from the Meteo-France SMOC model) */
const URL='https://marine-api.open-meteo.com/v1/marine?latitude=6.02,5.98&longitude=116.04,115.95&hourly=sea_level_height_msl&timezone=GMT&past_days=1&forecast_days=3';
const T={series:null,src:'estimate',loading:null};
function useSeries(s){if(s&&s.t&&s.t.length>24){T.series=s;T.src='live';}}
try{const c=JSON.parse(localStorage.getItem('wg-tide')||'null');if(c&&Date.now()-c.at<6*3600e3)useSeries(c);}catch(e){}
T.load=function(){
  if(T.series&&T.src==='live'&&Date.now()-T.series.at<6*3600e3)return Promise.resolve(true);
  if(T.loading)return T.loading;
  T.loading=fetch(URL).then(r=>{if(!r.ok)throw new Error('http');return r.json();}).then(j=>{
    const arr=Array.isArray(j)?j:[j];
    for(const o of arr){const h=o&&o.hourly;if(!h||!h.time)continue;const t=[],v=[];
      h.time.forEach((x,i)=>{const y=h.sea_level_height_msl[i];if(typeof y==='number'){t.push(Date.parse(x+'Z'));v.push(y);}});
      if(t.length>24){const s={t,v,at:Date.now()};useSeries(s);try{localStorage.setItem('wg-tide',JSON.stringify(s));}catch(e){}return true;}}
    return false;
  }).catch(()=>false).finally(()=>{T.loading=null;});
  return T.loading;
};
function at(ms){const s=T.series;if(!s)return null;const {t,v}=s;if(ms<=t[0]||ms>=t[t.length-1])return null;let i=1;while(t[i]<ms)i++;const f=(ms-t[i-1])/(t[i]-t[i-1]);return v[i-1]+(v[i]-v[i-1])*f;}
T.state=function(now){
  now=now||Date.now();const h=at(now);
  if(h===null){/* fallback: a mixed tide estimate, about 12.4 hours per cycle */const ph=(now/3.6e6%12.42)/12.42;return {level:ph<.5?'low':'high',src:'estimate',rising:ph>.25&&ph<.75,next:null};}
  const s=T.series,win=s.v.filter((x,i)=>Math.abs(s.t[i]-now)<12.4*3600e3),mean=win.reduce((a,b)=>a+b,0)/win.length;
  const rising=at(now+18e5)>h;let next=null;
  for(let i=1;i<s.t.length-1;i++){if(s.t[i]<now)continue;const a=s.v[i-1],b=s.v[i],c=s.v[i+1];
    if((b>=a&&b>c)||(b<=a&&b<c)){const den=a-2*b+c,off=den?.5*(a-c)/den:0;next={type:b>=a&&b>c?'high':'low',time:new Date(s.t[i]+off*3.6e6),h:b};break;}}
  return {level:h<mean?'low':'high',src:'live',rising,next,h:h-mean};
};
window.WG_REAL={sun,timeOfDay,fmt,tide:T};
})();
