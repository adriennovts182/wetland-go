/* Wetland Go: game logic */
{
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
const A=window.WG_ART,W=window.WG,LB=window.WG_LB;const {SP,byId,WQ,QZ,QH,WQH,TIERQ,BADGES,RANKS}=W;

/* ---------- geography: metres east/north of the reference point ---------- */
const LAT0=5.9856,LON0=116.0867,MLAT=111320,MLON=111320*Math.cos(LAT0*Math.PI/180);
const toLL=m=>[LAT0+m[1]/MLAT,LON0+m[0]/MLON];
const toM=(lat,lon)=>[(lon-LON0)*MLON,(lat-LAT0)*MLAT];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const RANGE=20,NOSPAWN=45,MAXLIVE=4,SPACING=35; // metres: meet an animal within RANGE; new animals never appear closer than NOSPAWN
/* boardwalk traced from the OpenStreetMap map, approximate */
const WALKS=[
 [[242,168],[213,156],[189,141],[192,97],[141,65],[112,64],[67,14],[40,-10],[-13,-34],[-52,-55],[-72,-120]],
 [[-182,-61],[-138,-96],[-75,-120],[-7,-156],[46,-159],[70,-173],[118,-212],[213,-212],[216,153],[213,156]]
];
const SEGS=[];for(const w of WALKS)for(let i=1;i<w.length;i++)SEGS.push([w[i-1],w[i]]);
const SPOTS=[['garden',260,153],['garden',269,124],['lagoon',-43,17],['lagoon',147,17],['edge',76,-19],['edge',40,-138],['edge',177,-185],['edge',-108,-78],['mud',-19,-78],['mud',135,-221],['mud',207,-7],['mangrove',-108,112],['mangrove',100,201],['mangrove',159,-96],['mangrove',-197,-156],['mangrove',-49,-215],['mangrove',236,-126],['mangrove',11,124],['fern',-215,-37],['pond',236,64]].map(([z,x,y])=>({z,p:[x,y]}));
const PLANT=[76,-67],START=[242,168];
const ZN={lagoon:'open water',edge:'the water\u2019s edge',mud:'the mudflats',mangrove:'the mangrove forest',fern:'the fern beds',pond:'the pond',garden:'the gardens'};
const SIGN={lagoon:'Open water',edge:'Water\u2019s edge',mud:'Mudflat',mangrove:'Mangroves',fern:'Fern beds',pond:'Pond',garden:'Gardens',sky:'Overhead',fixed:'Planting'};
function zoneAt(p){let b=null;for(const s of SPOTS){const d=dist(s.p,p);if(!b||d<b.d)b={s,d};}let z=b.d<70?b.s.z:'mangrove';if(z==='mud')z=tideNow()==='low'?'mud':'edge';return z;}
/* ---------- state ---------- */
let S={found:{},photos:0,walked:0,pos:START.slice(),time:'auto',tide:'auto'};
const runtime={signs:[],walking:null,enc:null,gps:null,fix:null,face:1};
function load(){try{const d=JSON.parse(localStorage.getItem('bakau-spotter-gps')||'null');if(d){S=Object.assign(S,d);if(!d.v2){S.pos=START.slice();S.v2=1;}}}catch(e){}}
function save(){try{localStorage.setItem('bakau-spotter-gps',JSON.stringify(S));}catch(e){}}
/* ---------- conditions ---------- */
function timeNow(){if(S.time!=='auto')return S.time;const h=new Date().getHours();return h<6||h>=19?'n':h<9?'d':h<17?'y':'k';}
function tideNow(){if(S.tide!=='auto')return S.tide;const ph=(Date.now()/3.6e6%12.42)/12.42;return ph<.5?'low':'high';}
const TN={d:'Dawn',y:'Day',k:'Dusk',n:'Night'};
function migrants(){const m=new Date().getMonth();return m>=8||m<=3;}
/* ---------- map ---------- */
const map=L.map('map',{zoomControl:true,maxBounds:L.latLngBounds(toLL([-1500,-1500]),toLL([1500,1500])),minZoom:15,maxZoom:19}).setView(toLL(S.pos),18);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
const shade=L.rectangle(L.latLngBounds(toLL([-3000,-3000]),toLL([3000,3000])),{stroke:false,fillColor:'#071433',fillOpacity:0,interactive:false}).addTo(map);
const rangeC=L.circle(toLL(S.pos),{radius:RANGE,color:'#ff8a3d',weight:3,dashArray:'6 6',fillColor:'#ff8a3d',fillOpacity:.15,interactive:false}).addTo(map);
const AVATAR=`<svg viewBox="0 0 56 72" xmlns="${NS}"><ellipse cx="28" cy="68" rx="15" ry="4" fill="#0004"/><g class="flip"><g class="body">
<g class="lg1"><rect x="20" y="44" width="7" height="18" rx="3" fill="#6f5a3a"/><path d="M18 61h10v5H17Z" fill="#2b2118"/></g><g class="lg2"><rect x="29" y="44" width="7" height="18" rx="3" fill="#7d6644"/><path d="M28 61h10v5H27Z" fill="#2b2118"/></g>
<rect x="9" y="24" width="12" height="20" rx="4" fill="#e0782f"/>
<rect class="ar1" x="12" y="26" width="6" height="16" rx="3" fill="#2f8f6a"/>
<rect x="16" y="22" width="24" height="25" rx="8" fill="#2f8f6a"/><path d="M19 30h18" stroke="#1f6b4e" stroke-width="2"/>
<rect class="ar2" x="38" y="26" width="6" height="16" rx="3" fill="#2f8f6a"/>
<rect x="30" y="33" width="9" height="6" rx="2" fill="#1d2b33"/><circle cx="32" cy="36" r="2" fill="#6fc3d6"/><circle cx="37" cy="36" r="2" fill="#6fc3d6"/>
<circle cx="28" cy="15" r="9" fill="#c98a5b"/><circle cx="31" cy="15" r="1.6" fill="#1a1a1a"/><path d="M30 19q2 1.5 4 0" stroke="#7a4a2a" stroke-width="1.4" fill="none"/>
<path d="M14 10h28l-3 2H17Z" fill="#b8924f"/><path d="M19 10q1 -8 9 -8t9 8Z" fill="#d1ab62"/><path d="M19 9h18" stroke="#7a5a2a" stroke-width="2"/>
</g></g></svg>`;
const meM=L.marker(toLL(S.pos),{interactive:false,zIndexOffset:1000,icon:L.divIcon({className:'',iconSize:[56,72],iconAnchor:[28,68],html:`<div class="av" id="av">${AVATAR}</div>`})}).addTo(map);
const monLayer=L.layerGroup().addTo(map);
let avEl=null;function av(){return avEl&&avEl.isConnected?avEl:(avEl=document.getElementById('av'));}
function setAvatar(walking){const a=av();if(!a)return;a.classList.toggle('walk',!!walking);a.classList.toggle('left',runtime.face<0);}
let signSig='';
function drawDynamic(){
  const vis=runtime.signs.filter(s=>dist(s.p,S.pos)<=RANGE);
  for(const s of vis)if(!s.seen){s.seen=true;const sp=byId[s.sp];
    if(runtime.walking&&!runtime.fix){runtime.walking=null;setAvatar(false);save();}
    toast(S.found[sp.id]?`A ${sp.n.toLowerCase()} appeared! Tap it to meet it.`:'Something new appeared! Tap it to meet it.');}
  const sig=vis.map(s=>s.key).join();
  if(sig!==signSig){signSig=sig;monLayer.clearLayers();
    for(const s of vis){
      const sp=byId[s.sp],near=dist(s.p,S.pos)<=RANGE,cls=['mon',near?'near':'',sp.r>0&&sp.r<.2?'rare':'',s.z==='sky'?'sky':''].join(' ');
      const m=L.marker(toLL(s.p),{keyboard:false,zIndexOffset:near?500:0,icon:L.divIcon({className:'',iconSize:[70,70],iconAnchor:[35,58],html:`<div class="${cls}" title="${sp.n}"><div class="in"><div class="gnd"></div><span class="lv">Lv ${s.lvl}</span><div class="art">${A[sp.id]()}</div></div></div>`})});
      m.on('click',()=>trySign(s.key));m.addTo(monLayer);
    }}
  meM.setLatLng(toLL(S.pos));rangeC.setLatLng(toLL(S.pos));
  const t=timeNow();shade.setStyle({fillOpacity:t==='n'?.45:t==='y'?0:.15});
}
function follow(){const pt=map.latLngToContainerPoint(toLL(S.pos)),sz=map.getSize();if(pt.x<sz.x*.25||pt.x>sz.x*.75||pt.y<sz.y*.2||pt.y>sz.y*.6)map.panTo(toLL(S.pos),{animate:true,duration:.6});}
/* ---------- spawning ---------- */
let keyN=0;
function eligible(z){
  const t=timeNow(),td=tideNow(),mig=migrants();
  return SP.filter(s=>s.r>0&&s.t.includes(t)&&(!s.tide||s.tide===td)&&(s.z.includes(z)||s.z.includes('sky'))).map(s=>{
    let w=s.r*(s.z.includes(z)?1:.3);if(s.m&&!mig)w*=.1;return [s,w];});
}
/* chance that the next animal to appear is this species, averaged over the habitats along the boardwalk */
const ZONES_ALL=()=>SPOTS.map(s=>s.z==='mud'?(tideNow()==='low'?'mud':'edge'):s.z);
function chanceNow(sp){
  if(sp.id==='bruguiera')return null;
  const zs=ZONES_ALL();let tot=0;
  for(const z of zs){const l=eligible(z);const sum=l.reduce((a,b)=>a+b[1],0);const me=l.find(x=>x[0]===sp);if(sum&&me)tot+=me[1]/sum;}
  return tot/zs.length;
}
function whyNot(sp){const t=timeNow();if(!sp.t.includes(t))return 'not at '+TN[t].toLowerCase();if(sp.tide&&sp.tide!==tideNow())return 'only at '+sp.tide+' tide';return 'not right now';}
function chanceText(sp){if(sp.id==='bruguiera')return 'Always there';const c=chanceNow(sp);if(!c)return sp.tier+', '+whyNot(sp);const pc=c*100;return sp.tier+', '+(pc<1?'under 1%':Math.round(pc)+'%')+' now';}
function pick(list){const tot=list.reduce((a,b)=>a+b[1],0);let x=Math.random()*tot;for(const [s,w] of list){if((x-=w)<=0)return s;}return list[0]?.[0];}
function spawnAt(base){
  const ang=Math.random()*Math.PI*2,r=4+Math.random()*18,p=[base[0]+Math.cos(ang)*r,base[1]+Math.sin(ang)*r];
  if(dist(p,S.pos)<NOSPAWN||runtime.signs.some(s=>dist(s.p,p)<SPACING))return false;
  const z=zoneAt(p),spc=pick(eligible(z).filter(([x])=>!runtime.signs.some(o=>o.sp===x.id)));if(!spc)return false;
  const skyOnly=spc.z.includes('sky')&&!spc.z.includes(z);
  runtime.signs.push({key:'s'+(keyN++),p,z:skyOnly?'sky':z,sp:spc.id,lvl:pickLvl(),until:Date.now()+(120+Math.random()*120)*1000});return true;
}
function onSite(){return Math.hypot(S.pos[0]-20,S.pos[1]+20)<450;}
function spawn(){
  for(let tries=0;tries<14;tries++){
    let base;
    if(onSite()){const [a,b]=SEGS[Math.floor(Math.random()*SEGS.length)],t=Math.random();base=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];{const db=dist(base,S.pos);if(db>130||db<NOSPAWN-10)continue;}}
    else{const ang=Math.random()*Math.PI*2,r=55+Math.random()*75;base=[S.pos[0]+Math.cos(ang)*r,S.pos[1]+Math.sin(ang)*r];}
    if(spawnAt(base))return;
  }
}
function pickLvl(){const x=Math.random();return x<.35?1:x<.65?2:x<.85?3:x<.95?4:5;}
function ensureFixed(){if(!runtime.signs.some(s=>s.sp==='bruguiera')&&!runtime.recentPlant)runtime.signs.push({key:'fixed',p:PLANT.slice(),z:'fixed',sp:'bruguiera',lvl:1,until:Infinity});}
/* ---------- moving ---------- */
function walkTo(p){if(runtime.enc||runtime.fix)return;runtime.walking={to:p};runtime.face=p[0]<S.pos[0]?-1:1;setAvatar(true);}
let last=performance.now();
function frame(now){
  const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;
  const w=runtime.walking;
  if(w){const d=dist(S.pos,w.to),step=14*dt;
    if(d<=step){S.walked+=d;S.pos=w.to.slice();runtime.walking=null;setAvatar(false);save();drawDynamic();panel();}
    else{S.pos=[S.pos[0]+(w.to[0]-S.pos[0])/d*step,S.pos[1]+(w.to[1]-S.pos[1])/d*step];S.walked+=step;}
    meM.setLatLng(toLL(S.pos));rangeC.setLatLng(toLL(S.pos));
    if(now-(runtime.lastDraw||0)>400){runtime.lastDraw=now;drawDynamic();panel();follow();}}
    requestAnimationFrame(frame);
}
function setMode(){const f=runtime.fix;$('mode').textContent=f?`GPS on, accurate to about ${Math.round(f.acc)} m`:(runtime.gps!=null?'Waiting for GPS. Tap the map to walk.':'Tap the map to walk your ranger');}
let stillT=0;
function onFix(pos){
  const m=toM(pos.coords.latitude,pos.coords.longitude),acc=pos.coords.accuracy||99,away=Math.hypot(...m);
  if(away>1200){runtime.fix=null;$('gpsnote').textContent=`You're about ${(away/1000).toFixed(1)} km from the wetland, so tap the map to walk your ranger.`;setMode();toast(`You're about ${(away/1000).toFixed(1)} km away, so tap the map to explore.`);return;}
  const prev=runtime.fix?S.pos:null;runtime.fix={acc};runtime.walking=null;
  if(prev){const d=dist(prev,m);if(d<60&&d>Math.min(6,acc/2)){S.walked+=d;runtime.face=m[0]<prev[0]?-1:1;setAvatar(true);clearTimeout(stillT);stillT=setTimeout(()=>setAvatar(false),2500);}}
  S.pos=m;save();
  $('gpsnote').textContent=acc>40?'GPS signal is weak here. Open sky helps.':'GPS is on. Your ranger walks when you do.';
  setMode();drawDynamic();panel();follow();
}
function useGPS(){
  if(!navigator.geolocation){toast("This browser can't share location, so tap the map to walk.");return;}
  if(runtime.gps!=null)return;
  runtime.gps=navigator.geolocation.watchPosition(onFix,err=>{
    runtime.gps=null;runtime.fix=null;
    const msg=err.code===1?'Location is turned off for this site. Allow it in your browser settings, or tap the map to walk.':"Couldn't get a GPS fix yet. Tap the map to walk meanwhile.";
    $('gpsnote').textContent=msg;toast(msg);setMode();
  },{enableHighAccuracy:true,maximumAge:3000,timeout:20000});
  setMode();
}
/* ---------- tracker and stats ---------- */
function bearing(a,b){const dx=b[0]-a[0],dy=b[1]-a[1];const dirs=['east','north-east','north','north-west','west','south-west','south','south-east'];return dirs[(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];}
let lastTrack='';
function panel(){
  const all=runtime.signs.map(s=>({s,d:dist(s.p,S.pos)})).sort((a,b)=>a.d-b.d);const list=all.filter(o=>o.d<=RANGE);const hid=all.filter(o=>o.d>RANGE&&o.d<160);
  const sig=list.map(o=>o.s.key).join()+'|'+hid.length+(hid[0]?bearing(S.pos,hid[0].s.p):'');
  if(sig!==lastTrack){lastTrack=sig;
    $('strip').innerHTML=list.length?list.map(({s,d})=>{const sp=byId[s.sp],n=d<=RANGE,known=!!S.found[sp.id];return `<button class="tk ${n?'in':''} ${known?'':'unk'}" data-k="${s.key}" aria-label="${known?sp.n:'Unknown animal'}, ${Math.round(d)} metres">${known?'':'<span class="new">New</span>'}${sp.tier==='Rare'?'<span class="new" style="left:4px;right:auto;background:#ffd24a">Rare</span>':''}${A[sp.id]()}<small>Lv ${s.lvl}</small></button>`}).join(''):`<p class="muted" style="margin:6px 0">${hid.length?`${hid.length===1?'Something is':hid.length+' animals are'} hiding nearby. The closest is to the ${bearing(S.pos,hid[0].s.p)}, so keep walking that way.`:'Nothing nearby yet. Keep walking along the boardwalk.'}</p>`;
    const inR=list.filter(o=>o.d<=RANGE).length;$('trackHint').textContent=inR?'Tap an animal to meet it':'Animals appear when you get close';
  }
  rankUI();const t=timeNow(),td=tideNow();$('clock').textContent=TN[t];$('tidepill').textContent=td==='low'?'Low tide':'High tide';
  const n=Object.keys(S.found).length;$('sFound').textContent=n;$('sPhotos').textContent=S.photos;$('sWalk').textContent=(S.walked>=1000?(S.walked/1000).toFixed(1)+' km':Math.round(S.walked)+' m');
  
}
function chips(){
  const T=[['auto','Now'],['d','Dawn'],['y','Day'],['k','Dusk'],['n','Night']],D=[['auto','Tide auto'],['low','Low tide'],['high','High tide']];
  $('times').innerHTML=T.map(([k,l])=>`<button class="chip" data-time="${k}" aria-pressed="${S.time===k}">${l}</button>`).join('');
  $('tides').innerHTML=D.map(([k,l])=>`<button class="chip" data-tide="${k}" aria-pressed="${S.tide===k}">${l}</button>`).join('');
  $('condnote').textContent=(S.time==='auto'?'Time follows your clock. ':'')+(S.tide==='auto'?'Tide is simulated on a 12.4 hour cycle, not real tide times. ':'')+(migrants()?'Migrant birds are in, September to April.':'Most migrant birds are away until September.');
}
const TIPS=["Low tide uncovers the mudflats: that's when mudskippers, fiddler crabs and waders come out.","The purple herons nest in the fern beds by the bird hide.","Night brings out night herons, mud lobsters and fireflies.","Look for the rare young mangrove tree along the boardwalk: it's one of the site's threatened species.","Move slowly and quietly. Real animals here are easy to scare."];
let tipI=0;function showTip(){$('tip').textContent=TIPS[tipI++%TIPS.length];}
let tt;function toast(m){const e=$('toast');e.textContent=m;e.style.display='block';clearTimeout(tt);tt=setTimeout(()=>e.style.display='none',3500);}
/* ---------- quiz encounter ---------- */
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const SCN={lagoon:'linear-gradient(#7cc7d9,#2e7f93 55%,#22606f)',pond:'linear-gradient(#8fd0dd,#3a8f9c 55%,#2a6a74)',edge:'linear-gradient(#9fd3b5,#5f8f45 55%,#3d6a3a)',mud:'linear-gradient(#a7d6e0,#b89365 52%,#7a5a3a)',mangrove:'linear-gradient(#5b9a6a,#235c3e 60%,#163f2b)',fern:'linear-gradient(#a6d48a,#6f9e40 60%,#4d7a2c)',garden:'linear-gradient(#bfe4f0,#9cc77a 60%,#6f9e50)',sky:'linear-gradient(#5fb3e0,#a8dcf2)',fixed:'linear-gradient(#a6d4b8,#3b7a4c 60%,#2a5a38)'};

function openCam(sign){
  const sp=byId[sign.sp];runtime.walking=null;setAvatar(false);
  const base=TIERQ[sp.tier]||{n:3,pass:2},lv=sign.lvl||1;
  const extra=lv>=5?2:lv>=3?1:0,n=base.n+extra,pass=lv>=4?n:base.pass+extra;
  let qs=shuffle(QZ[sp.id].slice()).slice(0,2);
  if(QH[sp.id]&&(sp.tier!=='Common'||lv>=3))qs.push(QH[sp.id]);
  const hardW=Math.min(n-qs.length,(sp.tier==='Rare'?1:0)+(lv>=3?1:0)+(lv>=5?1:0));
  const w=shuffle(WQH.slice()).slice(0,hardW).concat(shuffle(WQ.slice()));
  qs=shuffle(qs).concat(w.slice(0,n-qs.length));
  runtime.enc={sign,sp,qs,i:0,score:0,state:'ask',n,pass,lvl:lv};
  $('scene').style.background=(timeNow()==='n'&&sign.z!=='sky')?'linear-gradient(#0c1a2a,#0a2a24)':SCN[sign.z];
  $('animal').innerHTML=A[sp.id]();
  $('camTitle').textContent=(S.found[sp.id]?'':'New! ')+sp.n+(sp.tier==='Rare'?' (rare)':'')+', Lv '+(sign.lvl||1);
  renderQ();$('cam').classList.add('on');
}
function dots(){const e=runtime.enc;$('dots').innerHTML=e.qs.map((q,i)=>`<i class="${i<e.i?(e.res[i]?'ok':'no'):i===e.i?'cur':''}"></i>`).join('');}
function renderQ(){
  const e=runtime.enc,q=e.qs[e.i];e.res=e.res||[];e.state='ask';
  e.opts=shuffle(q[1].slice());
  $('bubble').textContent=(e.i===0?(e.sp.tier==='Rare'?'I\u2019m rare, so my questions are harder. ':e.sp.tier==='Uncommon'?'I\u2019m not easy to find, so I have a tricky question for you. ':'Answer my questions and I\u2019ll join your field guide. '):'')+q[0];
  $('answers').innerHTML=e.opts.map((o,i)=>`<button class="ans" data-a="${i}">${o}</button>`).join('');
  $('qsay').textContent=`Question ${e.i+1} of ${e.n}. Get ${e.pass} right to add it to your field guide.`;
  dots();$('answers').querySelector('button')?.focus();
}
function answer(i){
  const e=runtime.enc;if(!e||e.state!=='ask')return;
  const q=e.qs[e.i],ok=e.opts[i]===q[1][0];e.res[e.i]=ok;if(ok)e.score++;e.state='fed';
  [...$('answers').children].forEach((b,j)=>{b.disabled=true;if(e.opts[j]===q[1][0])b.classList.add('right');else if(j===i)b.classList.add('wrong');});
  $('qsay').textContent=(ok?'Correct! ':'Not quite. ')+q[2];
  $('answers').insertAdjacentHTML('beforeend',`<button class="next" id="nextQ">${e.i<e.n-1?'Next question':'See my result'}</button>`);
  $('nextQ').focus();e.i++;dots();
}
function finish(){
  const e=runtime.enc,sp=e.sp,pass=e.score>=e.pass;e.state='done';e.close=true;
  runtime.signs=runtime.signs.filter(s=>s!==e.sign);if(sp.id==='bruguiera')runtime.recentPlant=Date.now();
  const before={rank:W.rankFor(Object.keys(S.found).length)[1],badges:BADGES.filter(b=>W.badgeEarned(b,S)).map(b=>b.id)};
  if(pass){const prev=S.found[sp.id],isNew=!prev;if(e.score===e.n)S.perfect=(S.perfect||0)+1;const st=e.score===e.n?3:2;S.found[sp.id]={lvl:Math.max(e.lvl,prev?.lvl||0),stars:Math.max(st,prev?.stars||0),n:(prev?.n||0)+1,t:prev?.t||Date.now()};S.photos++;save();
    $('bubble').textContent=isNew?'You know your wetland! I\u2019ll join your field guide.':'Nice to see you again! Your best score is saved.';
    $('qsay').innerHTML=`${'\u2605'.repeat(st)}${'\u2606'.repeat(3-st)} You got ${e.score} of ${e.n}.<br><span style="font-weight:400">${sp.f}</span>`;}
  else{$('bubble').textContent='Hmm, not this time. I\u2019m off into the mangroves.';
    $('qsay').textContent=`You got ${e.score} of ${e.n}. You needed ${e.pass} to add it. Another one will turn up.`;}
  const nowRank=W.rankFor(Object.keys(S.found).length)[1],newB=BADGES.filter(b=>W.badgeEarned(b,S)&&!before.badges.includes(b.id));
  const msgs=[];if(nowRank!==before.rank)msgs.push(`You're now a ${nowRank}!`);for(const b of newB)msgs.push(`New badge: ${b.n}.`);
  if(msgs.length){$('reward').textContent=msgs.join(' ');$('reward').classList.add('on');}
  if(pass)syncScore();
  $('answers').innerHTML='<button class="next" id="backMap">Back to the map</button>';$('backMap').focus();panel();
}
function closeCam(){$('cam').classList.remove('on');$('reward').classList.remove('on');if(runtime.enc&&!runtime.enc.close){}runtime.enc=null;drawDynamic();panel();}
$('answers').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.id==='nextQ'){const e=runtime.enc;if(e.i<e.n)renderQ();else finish();}else if(b.id==='backMap')closeCam();else if(b.dataset.a!==undefined)answer(+b.dataset.a);});
/* ---------- guide ---------- */
function openGuide(id){
  const groups=['Birds','Mud and water','Bugs and plants'];
  $('glist').innerHTML=groups.map(g=>`<h3 class="gh">${g}</h3><div class="grid">${SP.filter(s=>s.g===g).map(s=>{const f=S.found[s.id];return `<button class="card ${f?'':'no'}" data-sp="${s.id}">${A[s.id]()}<b>${f?s.n:'Not found yet'}</b><span class="rt rt-${(s.tier||'').split(' ')[0].toLowerCase()}">${chanceText(s)}</span><span>${f?'★'.repeat(f.stars)+'☆'.repeat(3-f.stars)+(f.lvl?' Lv '+f.lvl:''):'Look in '+(s.z[0]==='sky'?'the sky':s.z[0]==='fixed'?'the planting':ZN[s.z[0]])}</span></button>`}).join('')}</div>`).join('');
  $('gTitle').textContent=`Field guide: ${Object.keys(S.found).length} of ${SP.length}`;
  showDetail(id);$('guide').classList.add('on');$('closeGuide').focus();
}
function showDetail(id){
  const d=$('detail');const s=byId[id];const f=s&&S.found[id];
  if(!f){d.classList.remove('on');return;}
  const when=s.t==='dykn'?'Any time':[...s.t].map(k=>TN[k]).join(', ');
  d.innerHTML=`${A[s.id]()}<div><h3>${s.n}</h3><i>${s.s}</i><div><span class="tag c">${chanceText(s)}</span>${s.st?`<span class="tag">${s.st}</span>`:''}<span class="tag c">${'★'.repeat(f.stars)}${'☆'.repeat(3-f.stars)} best quiz score</span><span class="tag c">Highest level won: Lv ${f.lvl||1}</span></div><p>${s.f}</p><p class="muted" style="color:#a9d3c6">Best time in the game: ${when}${s.tide?', '+s.tide+' tide':''}. Passed ${f.n} quiz${f.n>1?'zes':''}.</p></div>`;
  d.classList.add('on');d.scrollIntoView({block:'nearest'});
}


/* ---------- ranger card, badges and leaderboard ---------- */
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function badgeSvg(b){return `<svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="25" fill="${b.c}"/><circle cx="28" cy="28" r="19" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/><path d="M28 15l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff"/></svg>`;}
function rankUI(){const n=Object.keys(S.found).length,r=W.rankFor(n),nx=W.nextRank(n);$('rankpill').textContent=r[1];return {n,r,nx};}
function renderRanger(){
  const {n,r,nx}=rankUI();$('rName').textContent=r[1];
  $('rNext').textContent=nx?`Win ${nx[0]-n} more animal${nx[0]-n>1?'s':''} to become a ${nx[1]}.`:'You have every animal. You are a Wetland Guardian!';
  $('rBar').style.width=(nx?((n-r[0])/(nx[0]-r[0]))*100:100)+'%';
  $('badges').innerHTML=BADGES.map(b=>{const ok=W.badgeEarned(b,S);const prog=b.set?` (${b.set.filter(id=>S.found[id]).length} of ${b.set.length})`:'';return `<div class="badge ${ok?'':'lock'}">${badgeSvg(b)}<b>${b.n}</b><span>${ok?'Earned':b.d+prog}</span></div>`;}).join('');
  renderLB();
}
function myRow(){const n=Object.keys(S.found).length;return {nickname:S.nick,species:n,score:W.score(S),rank:W.rankFor(n)[1]};}
function syncScore(){if(!LB.enabled||!S.nick)return;LB.submit(myRow()).catch(()=>{});}
async function renderLB(){
  const box=$('lbox');
  if(!LB.enabled){box.innerHTML='<p class="muted">The shared leaderboard switches on once its online scoreboard is connected. Your rank, badges and score are saved on this phone meanwhile.</p><p class="muted">Your score: <b>'+W.score(S)+'</b></p>';return;}
  box.innerHTML=`<p class="muted">Pick a nickname to join the board. Use 3 to 16 letters or numbers, and keep it friendly.</p><div class="field"><input id="nick" maxlength="16" autocomplete="nickname" placeholder="Your nickname" value="${esc(S.nick||'')}"><button id="saveNick">Save</button></div><div id="lbt" class="muted" style="margin-top:8px">Loading the leaderboard...</div>`;
  $('saveNick').onclick=async()=>{const v=LB.validName($('nick').value);if(!v){toast('Use 3 to 16 letters or numbers, and keep it friendly.');return;}S.nick=v;save();try{await LB.submit(myRow());toast('You are on the leaderboard.');renderLB();}catch(e){toast("Couldn't reach the leaderboard. Try again in a moment.");}};
  try{const rows=await LB.top();const me=LB.user&&LB.user.id;
    $('lbt').innerHTML=rows.length?`<table class="lb"><thead><tr><th>#</th><th>Ranger</th><th>Rank</th><th>Animals</th><th>Score</th></tr></thead><tbody>${rows.map((x,i)=>`<tr class="${x.id===me?'me':''}"><td>${i+1}</td><td>${esc(x.nickname)}</td><td>${esc(x.rank)}</td><td>${esc(x.species)}</td><td>${esc(x.score)}</td></tr>`).join('')}</tbody></table>`:'No rangers on the board yet. Be the first!';
  }catch(e){$('lbt').textContent="Couldn't load the leaderboard right now.";}
}
/* ---------- events ---------- */
function trySign(key){const s=runtime.signs.find(x=>x.key===key);if(!s)return;if(dist(s.p,S.pos)<=RANGE)openCam(s);else toast('It slipped out of your circle. Walk a little closer.');}
map.on('click',ev=>{if(runtime.fix){toast('GPS is on, so walk to move your ranger.');return;}walkTo(toM(ev.latlng.lat,ev.latlng.lng));});
$('recenter').addEventListener('click',()=>map.setView(toLL(S.pos),Math.max(map.getZoom(),18)));
$('strip').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)trySign(b.dataset.k);});
function resetSigns(){runtime.signs=runtime.signs.filter(s=>s.sp==='bruguiera');save();chips();for(let i=0;i<MAXLIVE;i++)spawn();drawDynamic();panel();}
$('times').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.time=b.dataset.time;resetSigns();});
$('tides').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.tide=b.dataset.tide;resetSigns();});
$('leave').addEventListener('click',closeCam);
$('openGuide').addEventListener('click',()=>openGuide());
$('closeGuide').addEventListener('click',()=>$('guide').classList.remove('on'));
function openRanger(){renderRanger();$('ranger').classList.add('on');$('closeRanger').focus();}
$('openRanger').addEventListener('click',openRanger);$('rankpill').addEventListener('click',openRanger);
$('closeRanger').addEventListener('click',()=>$('ranger').classList.remove('on'));
$('glist').addEventListener('click',ev=>{const b=ev.target.closest('[data-sp]');if(!b)return;if(S.found[b.dataset.sp])showDetail(b.dataset.sp);else toast('Not found yet. Its card shows where to look.');});
$('gps').addEventListener('click',useGPS);
addEventListener('keydown',ev=>{if(ev.key==='Escape'){if($('cam').classList.contains('on'))closeCam();else{$('guide').classList.remove('on');$('ranger').classList.remove('on');}}});
/* ---------- loop ---------- */
function tick(){
  const now=Date.now();
  if(runtime.recentPlant&&now-runtime.recentPlant>90000)runtime.recentPlant=0;
  runtime.signs=runtime.signs.filter(s=>(s.until>now&&dist(s.p,S.pos)<220)||runtime.enc?.sign===s||s.sp==='bruguiera');
  ensureFixed();
  const live=runtime.signs.filter(s=>s.sp!=='bruguiera').length;
  if(live<MAXLIVE&&Math.random()<.35)spawn();
  drawDynamic();panel();
}
load();chips();showTip();setInterval(showTip,20000);setMode();
map.setView(toLL(S.pos),18);
for(let i=0;i<MAXLIVE;i++)spawn();tick();setInterval(tick,1000);requestAnimationFrame(frame);
setTimeout(()=>setAvatar(false),0);
if(!Object.keys(S.found).length)toast('Tap the map to walk your ranger. At the wetland, tap Use my GPS.');
}
