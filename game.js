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
/* boardwalk traced from the OpenStreetMap map (checked against the player's map), plus the short paths by the entrance */
const WALKS=[
 [[235,169],[213,158],[205,148],[181,136],[189,98],[163,79],[140,67],[110,67],[76,31],[64,13],[55,-4],[29,-14],[-15,-34],[-54,-57],[-79,-121]],
 [[-185,-56],[-139,-96],[-79,-121],[-7,-155],[49,-157],[92,-185],[116,-213],[187,-214],[213,-212],[216,-32],[214,156],[213,158]],
 [[235,169],[262,186],[284,207]],
 [[262,186],[262,180]]
];
const SEGS=[];for(const w of WALKS)for(let i=1;i<w.length;i++)SEGS.push([w[i-1],w[i]]);
/* walking graph: vertices joined where paths meet */
const NODES=[],ADJ=[];
function nodeId(p){for(let i=0;i<NODES.length;i++)if(Math.hypot(NODES[i][0]-p[0],NODES[i][1]-p[1])<4)return i;NODES.push(p);ADJ.push([]);return NODES.length-1;}
const EDGES=SEGS.map(([a,b])=>{const u=nodeId(a),v=nodeId(b);const w=Math.hypot(a[0]-b[0],a[1]-b[1]);ADJ[u].push([v,w]);ADJ[v].push([u,w]);return [u,v];});
function snap(p){let best=null;EDGES.forEach(([u,v],k)=>{const a=NODES[u],b=NODES[v],dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy||1;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2;t=Math.max(0,Math.min(1,t));const q=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(!best||d<best.d)best={d,q,u,v};});return best;}
function route(from,to){
  const N=NODES.length,S0=N,T0=N+1,pts=NODES.concat([from.q,to.q]);const adj=ADJ.map(a=>a.slice());adj.push([],[]);
  const link=(a,b)=>{const w=Math.hypot(pts[a][0]-pts[b][0],pts[a][1]-pts[b][1]);adj[a].push([b,w]);adj[b].push([a,w]);};
  link(S0,from.u);link(S0,from.v);link(T0,to.u);link(T0,to.v);
  if((from.u===to.u&&from.v===to.v)||(from.u===to.v&&from.v===to.u))link(S0,T0);
  const D=new Array(N+2).fill(Infinity),prev=new Array(N+2).fill(-1),done=new Array(N+2).fill(false);D[S0]=0;
  for(;;){let k=-1;for(let i=0;i<N+2;i++)if(!done[i]&&D[i]<Infinity&&(k<0||D[i]<D[k]))k=i;if(k<0||k===T0)break;done[k]=true;for(const [n,w] of adj[k])if(D[k]+w<D[n]){D[n]=D[k]+w;prev[n]=k;}}
  const path=[];for(let c=T0;c>=0;c=prev[c])path.unshift(pts[c].slice());return path;
}
const SPOTS=[['garden',260,153],['garden',269,124],['lagoon',-43,17],['lagoon',147,17],['edge',76,-19],['edge',40,-138],['edge',177,-185],['edge',-108,-78],['mud',-19,-78],['mud',135,-221],['mud',207,-7],['mangrove',-108,112],['mangrove',100,201],['mangrove',159,-96],['mangrove',-197,-156],['mangrove',-49,-215],['mangrove',236,-126],['mangrove',11,124],['fern',-215,-37],['pond',236,64]].map(([z,x,y])=>({z,p:[x,y]}));
const PLANT=[45,-20],START=[235,169];
const ZN={lagoon:'open water',edge:'the water\u2019s edge',mud:'the mudflats',mangrove:'the mangrove forest',fern:'the fern beds',pond:'the pond',garden:'the gardens'};
const SIGN={lagoon:'Open water',edge:'Water\u2019s edge',mud:'Mudflat',mangrove:'Mangroves',fern:'Fern beds',pond:'Pond',garden:'Gardens',sky:'Overhead',fixed:'Planting'};
function zoneAt(p){let b=null;for(const s of SPOTS){const d=dist(s.p,p);if(!b||d<b.d)b={s,d};}let z=b.d<70?b.s.z:'mangrove';if(z==='mud')z=tideNow()==='low'?'mud':'edge';return z;}
/* ---------- state ---------- */
let S={found:{},photos:0,walked:0,pos:START.slice(),time:'auto',tide:'auto'};
const runtime={signs:[],walking:null,enc:null,gps:null,fix:null,face:1};
function load(){try{const d=JSON.parse(localStorage.getItem('bakau-spotter-gps')||'null');if(d){S=Object.assign(S,d);if(!d.v2){S.pos=START.slice();S.v2=1;}}if(!d||!d.v3){S.pos=snap(S.pos).q;S.v3=1;}}catch(e){}}
function save(){try{localStorage.setItem('bakau-spotter-gps',JSON.stringify(S));}catch(e){}if(typeof cloudSoon==='function')cloudSoon();}
/* ---------- conditions ---------- */
const REAL=window.WG_REAL,TEST=/[?&]test\b/.test(location.search||'');
function timeNow(){if(TEST&&S.time&&S.time!=='auto')return S.time;return REAL.timeOfDay();}
function tideNow(){if(TEST&&S.tide&&S.tide!=='auto')return S.tide;return REAL.tide.state().level;}
const TN={d:'Dawn',y:'Day',k:'Dusk',n:'Night'};
function migrants(){const m=new Date(Date.now()+8*3600e3).getUTCMonth();return m>=8||m<=3;}
/* ---------- map ---------- */
/* the play area: the wetland itself, drawn round the boardwalk, huts, Learning Centre and Bakau Stage with a margin */
const AREA=(()=>{const pts=[];WALKS.forEach(w=>w.forEach(q=>pts.push(q)));SPOTS.forEach(o=>pts.push(o.p));window.WG.HUTS.forEach(h=>pts.push(h.p||h[2]));pts.push(window.WG.LEARN.p,window.WG.STAGE.p);
  const R=55,ring=[];pts.forEach(q=>{for(let k=0;k<16;k++){const a=k*Math.PI/8;ring.push([q[0]+R*Math.cos(a),q[1]+R*Math.sin(a)]);}});
  ring.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],up=[];
  for(const q of ring){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q);}
  for(let i=ring.length-1;i>=0;i--){const q=ring[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q);}
  const hull=lo.slice(0,-1).concat(up.slice(0,-1));const xs=hull.map(q=>q[0]),ys=hull.map(q=>q[1]);
  return {hull,min:[Math.min(...xs),Math.min(...ys)],max:[Math.max(...xs),Math.max(...ys)]};})();
function inArea(m){let c=false;const h=AREA.hull;for(let i=0,j=h.length-1;i<h.length;j=i++){const a=h[i],b=h[j];if((a[1]>m[1])!==(b[1]>m[1])&&m[0]<(b[0]-a[0])*(m[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
const map=L.map('map').setView(toLL(S.pos),18);
map.world({treeVer:'3',walks:WALKS,hull:AREA.hull,spots:SPOTS,stage:W.STAGE.p,range:RANGE,lc:W.LEARN.p,keep:[[291,214,24],[271,170,20],...W.HUTS.map(h=>{const q=snap(h.p).q;return [q[0],q[1],12];}),[W.LEARN.p[0],W.LEARN.p[1],24],[W.STAGE.p[0],W.STAGE.p[1],16]],t:timeNow(),tide:tideNow()});
window.__m=map;
const rangeC=L.circle(toLL(S.pos),{radius:RANGE}).addTo(map);
/* ---------- the board's trees, standing on the forest floor beside the boardwalk ---------- */
const WIMG=v=>`world/${v}.webp?v=3`;
const RETRY=`onerror="if(!this.dataset.r){this.dataset.r=1;this.src=this.src.replace(/v=\\d+/,'v=r'+Date.now())}"`;
(function scenery(){return; /* the 3D map has its own lamps and signs */
  const SZ={'rhizo-s':[60,74],'rhizo-m':[71,88],'rhizo-l':[84,100],'avi-s':[61,70],'avi-m':[61,82],'avi-l':[73,100],'brug':[67,104],'nipah-l':[64,66],'nipah-s':[44,46],'nipah-x':[71,74],'fern':[48,44],'flower':[82,84],'flower-y':[59,62],'lamp':[18,48],'board':[44,58]};
  const put=(p,k,sc,o)=>{const [w,h]=SZ[k].map(v=>Math.round(v*(sc||1)));L.marker(toLL(p),Object.assign({interactive:false,icon:L.divIcon({className:'',iconSize:[w,h],iconAnchor:[w/2,h*.97],html:`<img class="wsp sc sc-${k}" src="${WIMG(k)}" ${RETRY} alt="" style="width:${w}px;height:${h}px">`})},o||{})).addTo(map);};
  let lampAt=0,side=1;
  for(const [a,b] of SEGS){const L0=dist(a,b),nx=-(b[1]-a[1])/L0,ny=(b[0]-a[0])/L0;for(let t=10;t<L0;t+=20){lampAt+=20;if(lampAt<80)continue;lampAt=0;side=-side;
      const p=[a[0]+(b[0]-a[0])*t/L0+nx*side*3.4,a[1]+(b[1]-a[1])*t/L0+ny*side*3.4];if(W.HUTS.some(h=>dist(snap(h.p).q,p)<14))continue;put(p,'lamp',1,{cull:170});}}
  put([W.LEARN.p[0]-26,W.LEARN.p[1]-22],'board');
  if(typeof Image!=='undefined')['lc','stage-icon','lamp','board'].forEach(k=>{const i=new Image();i.src=WIMG(k);});
})();

const AVATAR=`<svg viewBox="0 0 56 72" xmlns="${NS}"><image href="look/ranger.webp" width="56" height="72"/></svg>`;
/* ---------- buildings on the map ---------- */
const BLD={
hut(done,pts){return `<svg viewBox="0 0 64 60" xmlns="${NS}">
<ellipse cx="32" cy="55" rx="24" ry="4.5" fill="#000" fill-opacity=".22"/>
<path d="M12 52V34M52 52V34M20 55V37M44 55V37" stroke="#4b3220" stroke-width="3" stroke-linecap="round"/>
<path d="M8 36h48l-4 6H12Z" fill="#8a5a32"/><path d="M8 36h48l-2 3H10Z" fill="#c08a55"/>
<path d="M14 37.5v3.5M20 37.5v3.5M26 37.5v3.5M32 37.5v3.5M38 37.5v3.5M44 37.5v3.5M50 37.5v3.5" stroke="#8a5a32" stroke-width=".8"/>
<path d="M13 22v14M51 22v14M24 24v12M40 24v12" stroke="#5e3d24" stroke-width="2.4"/>
<path d="M13 31h38" stroke="#7a5232" stroke-width="1.6"/>
<path d="M21 33h22v3H21Z" fill="#a8743f"/>
<path d="M2 25 32 6l30 19-4 2H6Z" fill="#9a7440"/>
<path d="M2 25 32 6l30 19" fill="none" stroke="#6e5028" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M8 22.5h48M13 19h38M18 15.5h28M23 12h18" stroke="#c9a063" stroke-width="1.6" stroke-linecap="round"/>
<path d="M6 27c4 2 8-1 12 1s8-1 12 1 8-1 12 1 8-1 12 1" fill="none" stroke="#6e5028" stroke-width="1.4" stroke-linecap="round"/>
<path d="M32 3v5" stroke="#6e5028" stroke-width="2" stroke-linecap="round"/>
${done?`<circle cx="53" cy="9" r="9" fill="#1c7c6b" stroke="#fff" stroke-width="2.2"/><path d="M48.5 9l3 3 5.5-6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
:`<circle cx="52" cy="9" r="9.5" fill="#ffc83d" stroke="#fff" stroke-width="2.2"/><text x="52" y="12" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="8" fill="#5a3d00" textLength="15" lengthAdjust="spacingAndGlyphs">+${pts}</text>`}
</svg>`;},
hide(done,pts){return `<svg viewBox="0 0 64 60" xmlns="${NS}">
<ellipse cx="32" cy="55" rx="24" ry="4.5" fill="#000" fill-opacity=".22"/>
<path d="M14 53V40M50 53V40M24 55V42M40 55V42" stroke="#4b3220" stroke-width="3" stroke-linecap="round"/>
<path d="M9 40h46l-3 5H12Z" fill="#8a5a32"/>
<path d="M11 18h42v22H11Z" fill="#a8743f"/>
<path d="M11 22h42M11 26.5h42M11 35h42" stroke="#8a5a32" stroke-width="1.1"/>
<path d="M11 18h42v22H11Z" fill="none" stroke="#5e3d24" stroke-width="1.6"/>
<rect x="15" y="28.5" width="34" height="4" rx="1.5" fill="#1f160e"/>
<path d="M15 28.5h34" stroke="#d9b07a" stroke-width=".9"/>
<path d="M34 28.6c1.6-1.3 3-1.3 4 0 1-.9 2.4-.9 3 0" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
<path d="M4 20 10 9h44l6 11Z" fill="#5f7d5a"/><path d="M4 20 10 9h44l6 11" fill="none" stroke="#3e5a3b" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M14 9 11 20M22 9l-2 11M30 9v11M38 9l1 11M46 9l2 11M54 9l3 11" stroke="#7d9c77" stroke-width="1.3"/>
<path d="M24 47h16" stroke="#5e3d24" stroke-width="1.6"/>
${done?`<circle cx="53" cy="9" r="9" fill="#1c7c6b" stroke="#fff" stroke-width="2.2"/><path d="M48.5 9l3 3 5.5-6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
:`<circle cx="52" cy="9" r="9.5" fill="#ffc83d" stroke="#fff" stroke-width="2.2"/><text x="52" y="12" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="8" fill="#5a3d00" textLength="15" lengthAdjust="spacingAndGlyphs">+${pts}</text>`}
</svg>`;},
centre(){return `<svg viewBox="0 0 120 84" xmlns="${NS}">
<ellipse cx="60" cy="78" rx="56" ry="6" fill="#000" fill-opacity=".2"/>
<path d="M10 76h100v-4H10Z" fill="#b9b2a2"/>
<path d="M14 44h92v30H14Z" fill="#f4efe3"/><path d="M14 44h92v30H14Z" fill="none" stroke="#c9bfa8" stroke-width="1.2"/>
<path d="M14 66h92v8H14Z" fill="#e2d8c2"/>
<g fill="#7fc1d6" stroke="#5e8a96" stroke-width="1"><rect x="20" y="50" width="12" height="10" rx="1"/><rect x="36" y="50" width="12" height="10" rx="1"/><rect x="72" y="50" width="12" height="10" rx="1"/><rect x="88" y="50" width="12" height="10" rx="1"/></g>
<path d="M26 50v10M42 50v10M78 50v10M94 50v10" stroke="#5e8a96" stroke-width=".9"/>
<path d="M52 52h16v22H52Z" fill="#1c7c6b"/><path d="M60 52v22" stroke="#0f4a3c" stroke-width="1.2"/><circle cx="57.5" cy="64" r=".9" fill="#ffc83d"/><circle cx="62.5" cy="64" r=".9" fill="#ffc83d"/>
<path d="M48 74h24l3 4H45Z" fill="#cfc6b2"/>
<path d="M2 46 22 24h76l20 22Z" fill="#1c7c6b"/><path d="M2 46 22 24h76l20 22" fill="none" stroke="#0f4a3c" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M30 24 18 46M42 24l-6 22M54 24l-2 22M66 24l2 22M78 24l6 22M90 24l12 22" stroke="#2f9a73" stroke-width="1.4"/>
<path d="M22 24 38 10h44l16 14Z" fill="#2f9a73"/><path d="M22 24 38 10h44l16 14" fill="none" stroke="#0f4a3c" stroke-width="1.6" stroke-linejoin="round"/>
<rect x="24" y="27" width="72" height="11" rx="2.5" fill="#fff8e8" stroke="#8a5a32" stroke-width="1.2"/>
<text x="60" y="35" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="5.8" fill="#0f4a3c" textLength="60" lengthAdjust="spacingAndGlyphs">LEARNING CENTRE</text>
<path d="M60 10V2" stroke="#4b3220" stroke-width="1.6"/><path d="M60 2.5l9 2.5-9 2.5Z" fill="#ff8a3d"/>
<circle cx="8" cy="66" r="7" fill="#4f9a3f"/><circle cx="6" cy="63" r="3" fill="#7cc35a"/><circle cx="112" cy="66" r="7" fill="#4f9a3f"/><circle cx="110" cy="63" r="3" fill="#7cc35a"/>
</svg>`;},
amph(an,banner,cls){return `<svg class="${cls}" viewBox="0 0 120 92" xmlns="${NS}">
<ellipse cx="60" cy="86" rx="58" ry="6" fill="#000" fill-opacity=".18"/>
<path d="M2 80Q60 -22 118 80Z" fill="#9c8a6a"/><path d="M4 80Q60 -16 116 80Z" fill="#ddd2b8"/><path d="M11 80Q60 -4 109 80Z" fill="#9c8a6a"/><path d="M13 80Q60 2 107 80Z" fill="#e6dcc4"/><path d="M20 80Q60 14 100 80Z" fill="#9c8a6a"/><path d="M22 80Q60 20 98 80Z" fill="#ede4cf"/><path d="M29 80Q60 32 91 80Z" fill="#9c8a6a"/><path d="M31 80Q60 38 89 80Z" fill="#f4eddc"/>
<path d="M14 80h92v5H14Z" fill="#6e5028"/>
<ellipse cx="60" cy="74" rx="44" ry="11" fill="#c08a55"/><ellipse cx="60" cy="72.5" rx="44" ry="10" fill="#d9a86c"/>
<path d="M24 69q36 7 72 0M20 73q40 7 80 0M24 77q36 6 72 0" fill="none" stroke="#b07a46" stroke-width=".9"/>
<ellipse cx="60" cy="72.5" rx="44" ry="10" fill="none" stroke="#8a5a32" stroke-width="1.4"/>
<path d="M6 82V40M114 82V40" stroke="#4b3220" stroke-width="2.2" stroke-linecap="round"/><path d="M6 41l9 3-9 3Z" fill="#ff8a3d"/><path d="M114 41l-9 3 9 3Z" fill="#ffc83d"/>
${an}
${banner}</svg>`;}
};
{const hv=document.querySelector('#rankpill .hav');if(hv)hv.innerHTML=AVATAR;}
const meM=L.marker(toLL(S.pos),{interactive:false,follow:true,zIndexOffset:1000,icon:L.divIcon({className:'',iconSize:[56,72],iconAnchor:[28,68],html:`<div class="av" id="av">${AVATAR}</div>`})}).addTo(map);
const monLayer=L.layerGroup().addTo(map);
let avEl=null;function av(){return avEl&&avEl.isConnected?avEl:(avEl=document.getElementById('av'));}
function setAvatar(walking){const a=av();if(!a)return;a.classList.toggle('walk',!!walking);a.classList.toggle('left',runtime.face<0);}
let signSig='';
function drawDynamic(){
  const vis=runtime.signs.filter(s=>dist(s.p,S.pos)<=RANGE||s.ev);
  for(const s of vis)if(!s.seen&&dist(s.p,S.pos)<=RANGE){s.seen=true;const sp=byId[s.sp];
    if(runtime.walking&&!runtime.fix){runtime.walking=null;setAvatar(false);save();}
    toast(S.found[sp.id]?`A ${sp.n.toLowerCase()} appeared! Tap it to meet it.`:'Something new appeared! Tap it to meet it.');}
  const sig=vis.map(s=>s.key+(dist(s.p,S.pos)<=RANGE?'n':'')).join();
  if(sig!==signSig){signSig=sig;map.animals=vis.map(s=>({k:s.key,id:s.sp,p:s.p,sky:s.z==='sky'}));monLayer.clearLayers();
    for(const s of vis){
      const sp=byId[s.sp],near=dist(s.p,S.pos)<=RANGE,cls=['mon',near?'near':'',sp.r>0&&sp.r<.2?'rare':'',s.z==='sky'?'sky':'',s.ev?'event':''].join(' ');
      const m=L.marker(toLL(s.p),{keyboard:false,zIndexOffset:near?500:0,icon:L.divIcon({className:'',iconSize:[70,70],iconAnchor:[35,58],html:`<div class="${cls}" data-key="${s.key}" title="${sp.n}"><div class="in"><div class="gnd"></div><div class="art">${(s.z==='sky'&&window.WG_ART_FLY&&WG_ART_FLY[sp.id])?WG_ART_FLY[sp.id]():A[sp.id]('baby')}</div></div></div>`})});
      m.on('click',()=>trySign(s.key));m.addTo(monLayer);
    }}
  meM.setLatLng(toLL(S.pos));rangeC.setLatLng(toLL(S.pos));
  map.scene(timeNow(),tideNow());document.body.dataset.scene=map.el.dataset.scene||'day';
}
function follow(){} /* the drawn map follows the ranger by itself */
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
  const ang=Math.random()*Math.PI*2,r=3+Math.random()*11,p=[base[0]+Math.cos(ang)*r,base[1]+Math.sin(ang)*r];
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
/* level odds: Lv1 55%, Lv2 27%, Lv3 12%, Lv4 5%, Lv5 1% */
function pickLvl(){const x=Math.random();return x<.55?1:x<.82?2:x<.94?3:x<.99?4:5;}
function ensureFixed(){if(!runtime.signs.some(s=>s.sp==='bruguiera')&&!runtime.recentPlant)runtime.signs.push({key:'fixed',p:PLANT.slice(),z:'fixed',sp:'bruguiera',lvl:1,until:Infinity});}
/* ---------- moving ---------- */
function faceTo(a,b){const pa=map.project(a),pb=map.project(b);if(pa&&pb&&Math.abs(pb.x-pa.x)>.5)return pb.x<pa.x?-1:1;return runtime.face;}
function walkTo(p){if(runtime.enc||(runtime.fix&&!ADMIN.on))return;if(!ADMIN.on&&!runtime.fix){gpsGate();return;}const path=route(snap(S.pos),snap(p));if(path.length<2)return;if(ADMIN.on&&(runtime.gps!=null||runtime.fix)&&!runtime.manual){runtime.manual=true;runtime.fix=null;clearTimeout(stillT);setMode();toast('GPS is paused while you walk by tapping. Press GPS to follow your phone again.');}runtime.walking={path,i:1};setAvatar(true);}
let last=performance.now();
function frame(now){
  const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;
  const w=runtime.walking;
  if(w){let step=14*dt;
    while(step>0&&w.i<w.path.length){const tg=w.path[w.i],d=dist(S.pos,tg);const f=faceTo(S.pos,tg);if(f!==runtime.face){runtime.face=f;setAvatar(true);}
      if(d<=step){S.walked+=d;S.pos=tg.slice();step-=d;w.i++;}else{S.pos=[S.pos[0]+(tg[0]-S.pos[0])/d*step,S.pos[1]+(tg[1]-S.pos[1])/d*step];S.walked+=step;step=0;}}
    if(w.i>=w.path.length){runtime.walking=null;setAvatar(false);save();drawDynamic();panel();}
    meM.setLatLng(toLL(S.pos));rangeC.setLatLng(toLL(S.pos));
    if(now-(runtime.lastDraw||0)>400){runtime.lastDraw=now;drawDynamic();panel();follow();}}
    requestAnimationFrame(frame);
}
function setMode(){const f=runtime.fix;$('gps').classList.toggle('on',runtime.gps!=null&&!runtime.manual);$('mode').textContent=(ADMIN.on?'Admin: tap the map to move. ':'')+(runtime.manual&&ADMIN.on?'GPS paused':f?`GPS on, accurate to about ${Math.round(f.acc)} m`:(runtime.gps!=null?'Waiting for GPS':(ADMIN.on?'GPS off':'Turn on GPS to play')));}
let stillT=0;
function onFix(pos){
  if(runtime.manual&&ADMIN.on)return; /* the admin is walking by tapping */
  const m=toM(pos.coords.latitude,pos.coords.longitude),acc=pos.coords.accuracy||99,away=Math.hypot(...m);
  if(!inArea(m)){runtime.fix=null;gpsGateOff();const far=Math.max(0,snap(m).d),kmTxt=far>=1000?`about ${(far/1000).toFixed(1)} km`:`about ${Math.round(far/10)*10} m`;const msg=`Come to the wetland to play with GPS. You're ${kmTxt} away. Your ranger waits at the entrance until you arrive.`;$('gpsnote').textContent=msg;setMode();if(!runtime.awayT||Date.now()-runtime.awayT>120000){runtime.awayT=Date.now();toast(msg);}return;}
  const prev=runtime.fix?S.pos:null;jumpCheck(prev,m,acc);runtime.lastFixT=Date.now();runtime.lastAcc=acc;runtime.fix={acc};runtime.walking=null;
  if(prev){const d=dist(prev,m);if(d<60&&d>Math.min(6,acc/2)){S.walked+=d;runtime.face=faceTo(prev,m);setAvatar(true);clearTimeout(stillT);stillT=setTimeout(()=>setAvatar(false),2500);}}
  S.pos=m;save();gpsGateOff();
  $('gpsnote').textContent=acc>40?'GPS signal is weak here. Open sky helps.':'GPS is on. Your ranger walks when you do.';
  setMode();drawDynamic();panel();follow();
}
function useGPS(){
  if(!navigator.geolocation){gpsGate('none');return;}
  if(runtime.gps!=null)return;
  runtime.gps=navigator.geolocation.watchPosition(onFix,err=>{
    runtime.gps=null;runtime.fix=null;
    const msg=err.code===1?'Location is turned off for this site. Allow it in your browser settings, then try again.':"Couldn't get a GPS fix yet. Open sky helps.";
    $('gpsnote').textContent=msg;setMode();gpsGate(err.code===1?'denied':'nofix');
  },{enableHighAccuracy:true,maximumAge:3000,timeout:20000});
  setMode();
}
/* ---------- tracker and stats ---------- */
function bearing(a,b){const dx=b[0]-a[0],dy=b[1]-a[1];const dirs=['east','north-east','north','north-west','west','south-west','south','south-east'];return dirs[(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];}
let lastTrack='';
function relAngle(p){const a=map.project(S.pos),b=map.project(p);if(!a||!b)return 0;return Math.atan2(b.x-a.x,-(b.y-a.y))*180/Math.PI;}
function relDir(p){const g=((relAngle(p)%360)+360)%360,w=['ahead','ahead and to the right','to your right','behind you on the right','behind you','behind you on the left','to your left','ahead and to the left'];return w[Math.round(g/45)%8];}
function panel(){
  const all=runtime.signs.map(s=>({s,d:dist(s.p,S.pos)})).sort((a,b)=>a.d-b.d);const list=all.filter(o=>o.d<=RANGE);const hid=all.filter(o=>o.d>RANGE&&o.d<160);
  const sig=list.map(o=>o.s.key).join()+'|'+hid.length+(hid[0]?bearing(S.pos,hid[0].s.p):'');
  const rel=hid[0]?relDir(hid[0].s.p):'';
  if(sig+rel+(runtime.showAll?1:0)!==lastTrack){lastTrack=sig+rel+(runtime.showAll?1:0);
    let h;
    if(list.length){const o=list[0],sp=byId[o.s.sp],known=!!S.found[sp.id];
      h=`<div class="nc"><button class="ncpic${known?'':' unk'}" data-k="${o.s.key}" aria-label="Meet the ${known?sp.n:'unknown animal'}">${(o.s.z==='sky'&&window.WG_ART_FLY&&WG_ART_FLY[sp.id])?WG_ART_FLY[sp.id]():A[sp.id]('baby')}</button><div class="nct"><b>${known?`A ${sp.n.toLowerCase()} is in reach`:'Something new is in reach'}</b><span>${sp.tier} animal.${list.length>1?` ${list.length-1} more ${list.length===2?'animal is':'animals are'} in reach.`:''}</span></div></div>
      <div class="ncb"><button class="meet" data-k="${o.s.key}">Meet it</button>${list.length>1?`<button class="soft" id="seeAll" aria-expanded="${!!runtime.showAll}">${runtime.showAll?'Hide':'See all '+list.length}</button>`:''}</div>
      ${runtime.showAll&&list.length>1?`<div class="ncall">${list.map(({s,d})=>{const sp=byId[s.sp],known=!!S.found[sp.id];return `<button class="tk in ${known?'':'unk'}" data-k="${s.key}" aria-label="${known?sp.n:'Unknown animal'}, ${Math.round(d)} metres">${A[sp.id]('baby')}</button>`}).join('')}</div>`:''}`;}
    else h=`<div class="nc"><span class="ncpic hint" aria-hidden="true"><svg viewBox="0 0 24 24" style="transform:rotate(${hid[0]?relAngle(hid[0].s.p):0}deg)"><path d="M12 3l6 9h-4v9h-4v-9H6Z" fill="currentColor"/></svg></span><div class="nct"><b>${hid.length?(hid.length===1?'Something is hiding nearby':hid.length+' animals are hiding nearby'):'Nothing nearby yet'}</b><span>${hid.length?`The closest is ${rel}. Keep walking that way.`:'Keep walking along the boardwalk and animals will come out.'}</span></div></div>`;
    $('strip').innerHTML=h;
    $('trackHint').textContent=list.length?'Tap Meet it to meet the animal':'Animals appear when you get close';
  }
  rankUI();const t=timeNow(),td=tideNow();$('clock').textContent=TN[t];{const ts=REAL.tide.state();$('tidepill').textContent=(td==='low'?'Low tide':'High tide')+(!TEST&&ts.src==='live'?(ts.rising?', rising':', falling'):'');}
  const n=Object.keys(S.found).length;$('sFound').textContent=n;$('sPhotos').textContent=S.photos;$('sWalk').textContent=(S.walked>=1000?(S.walked/1000).toFixed(1)+' km':Math.round(S.walked)+' m');
  
}
function chips(){
  const mig=migrants()?'Migrant birds are in, September to April.':'Most migrant birds are away until September.';
  const sn=REAL.sun(new Date()),ts=REAL.tide.state(),T0={d:'Dawn',y:'Day',k:'Dusk',n:'Night'};
  let tideTxt=ts.src==='live'?`${ts.level==='low'?'Low':'High'} tide, ${ts.rising?'rising':'falling'}.`+(ts.next?` Next ${ts.next.type} tide around ${REAL.fmt(ts.next.time)}.`:''):'Tide estimate only, because the live tide could not load.';
  if(TEST){
    const T=[['auto','Real'],['d','Dawn'],['y','Day'],['k','Dusk'],['n','Night']],D=[['auto','Real tide'],['low','Low tide'],['high','High tide']];
    $('times').innerHTML=T.map(([k,l])=>`<button class="chip" data-time="${k}" aria-pressed="${(S.time||'auto')===k}">${l}</button>`).join('');
    $('tides').innerHTML=D.map(([k,l])=>`<button class="chip" data-tide="${k}" aria-pressed="${(S.tide||'auto')===k}">${l}</button>`).join('');
  }else{
    $('times').innerHTML=`<p style="margin:0"><b>${T0[timeNow()]}</b> in Kota Kinabalu, ${REAL.fmt(new Date())}. Sunrise ${REAL.fmt(sn.rise)}, sunset ${REAL.fmt(sn.set)}.</p>`;
    $('tides').innerHTML=`<p style="margin:0"><b>${tideTxt}</b></p>`;
  }
  $('condnote').innerHTML=`Tide times come from <a href="https://open-meteo.com/" rel="noopener">Open-Meteo</a>, using the M\u00e9t\u00e9o-France SMOC ocean model. Its accuracy near the coast is limited, so treat them as approximate and never use them for boating. ${mig}`;
}
const TIPS=["Low tide uncovers the mudflats: that's when mudskippers, fiddler crabs and waders come out.","The purple herons nest in the fern beds by the bird hide.","Night brings out night herons, mud lobsters and fireflies.","Look for the rare young mangrove tree along the boardwalk: it's one of the site's threatened species.","Move slowly and quietly. Real animals here are easy to scare."];
let tipI=0;function showTip(){$('tip').textContent=TIPS[tipI++%TIPS.length];}
let tt;function toast(m){const e=$('toast');e.textContent=m;e.style.display='block';clearTimeout(tt);tt=setTimeout(()=>e.style.display='none',3500);}
/* ---------- quiz encounter ---------- */
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const SCN={lagoon:'linear-gradient(#7cc7d9,#2e7f93 55%,#22606f)',pond:'linear-gradient(#8fd0dd,#3a8f9c 55%,#2a6a74)',edge:'linear-gradient(#9fd3b5,#5f8f45 55%,#3d6a3a)',mud:'linear-gradient(#a7d6e0,#b89365 52%,#7a5a3a)',mangrove:'linear-gradient(#5b9a6a,#235c3e 60%,#163f2b)',fern:'linear-gradient(#a6d48a,#6f9e40 60%,#4d7a2c)',garden:'linear-gradient(#bfe4f0,#9cc77a 60%,#6f9e50)',sky:'linear-gradient(#5fb3e0,#a8dcf2)',fixed:'linear-gradient(#a6d4b8,#3b7a4c 60%,#2a5a38)'};

function openCam(sign){$('cam').classList.remove('won');if(!onSite())return;
  const sp=byId[sign.sp];runtime.walking=null;setAvatar(false);
  const base=TIERQ[sp.tier]||{n:3,pass:2},lv=sign.lvl||1;
  const extra=lv>=5?2:lv>=3?1:0,n=base.n+extra,pass=lv>=4?n:base.pass+extra;
  let qs=shuffle(QZ[sp.id].slice()).slice(0,2);
  if(QH[sp.id]&&(sp.tier!=='Common'||lv>=3))qs.push(QH[sp.id]);
  const hardW=Math.min(n-qs.length,(sp.tier==='Rare'?1:0)+(lv>=3?1:0)+(lv>=5?1:0));
  const w=shuffle(WQH.slice()).slice(0,hardW).concat(shuffle(WQ.slice()));
  qs=shuffle(qs).concat(w.slice(0,n-qs.length));
  runtime.enc={sign,sp,qs,i:0,score:0,state:'ask',n,pass,lvl:lv};
  if(sign.ev){const v=EV.list.find(x=>x.id===sign.ev)||{},N=v.qn||10;const own=shuffle(QZ[sp.id].slice()).concat(QH[sp.id]?[QH[sp.id]]:[]);
    const pool=own.concat(shuffle(WQH.slice()),shuffle(WQ.slice()));const eqs=[];for(const q of pool)if(!eqs.includes(q)&&eqs.length<N)eqs.push(q);
    Object.assign(runtime.enc,{qs:shuffle(eqs),n:eqs.length,pass:v.pass?Math.min(v.pass,eqs.length):eqs.length,ev:sign.ev,qsec:v.qsec===0?0:(v.qsec||8),evTries:v.tries||0});qs=runtime.enc.qs;}
  preloadLines([helloLine(sp)[0],(INTRO[sp.tier]||INTRO.Common)[0],...qs.flatMap(q=>{const id=QID.get(q);return id?[id,'f-'+id]:[];}),...NEXTL.map(x=>x[0]),...YAYL.map(x=>x[0]),...NOPEL.map(x=>x[0]),ENDL.win[0],ENDL.again[0],ENDL.lose[0]]);
  $('scene').style.background=(timeNow()==='n'&&sign.z!=='sky')?'linear-gradient(#0c1a2a,#0a2a24)':SCN[sign.z];
  {const bg=$('sceneBg');if(bg)bg.innerHTML=sceneArt(sign.z==='fixed'?'mangrove':sign.z,timeNow());const cf=document.querySelector('#scene .confetti');if(cf&&cf.remove)cf.remove();}
  const MV=window.WG_MOVES||{},an=$('animal'),mv=window.WGNEW?null:MV[sp.id];an.classList.remove('live3d');
  an.classList.toggle('has-spr',!!mv);an.style.removeProperty('--ar');
  if(mv){an.style.setProperty('--ar',mv[0]+'/'+mv[1]);an.innerHTML=`<div class="spr idle" style="background-image:url(birds/${sp.id}-moves.webp?v=${window.WG_MOVES_V||1})" role="img" aria-label="${sp.n}"></div>`;}
  else if(!(window.WGNEW&&WGNEW.meet(sp,sign.z,timeNow())))an.innerHTML=A[sp.id]('baby');
  $('camTitle').textContent=(S.found[sp.id]?'':'New! ')+FM[sp.id].f.baby.n+(sp.tier==='Rare'?' (rare)':'');
  renderQ();$('cam').classList.add('on');sfx('meet');
  an.style.removeProperty('height');
  if(mv){try{const sc=$('scene'),H=sc.clientHeight*.66,Wd=sc.clientWidth*.94;if(H>0&&Wd>0)an.style.height=Math.min(H,Wd*mv[1]/mv[0])+'px';}catch(e){}}
}
function dots(){const e=runtime.enc;$('dots').innerHTML=e.qs.map((q,i)=>`<i class="${i<e.i?(e.res[i]?'ok':'no'):i===e.i?'cur':''}"></i>`).join('');}
/* ---------- painted backdrops for meeting an animal: habitat and time of day ---------- */
function sceneArt(z,t){
  const SK={d:['#9fb8e0','#f6c9a0','#fbe3c8'],y:['#7cc4ea','#bfe6f4','#e3f5f8'],k:['#2b2f5c','#8a5a7a','#f0a36b'],n:['#060c22','#14214a','#24365a']}[t]||['#7cc4ea','#bfe6f4','#e3f5f8'];
  const night=t==='n',dusk=t==='k';
  const far=night?'#0f2219':dusk?'#3a3f52':'#6fa877',mid=night?'#16301f':dusk?'#2f4a3a':'#3f8045',dark=night?'#0b1a12':dusk?'#22362a':'#2b5f34';
  const wt=night?['#1a2b4a','#0d1830']:dusk?['#6a6f9a','#3a4a6e']:['#58b7cc','#2a7f97'];
  const mud=night?['#3a2f24','#2a2119']:['#a98559','#7f5f3c'];
  let s=`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="${NS}" aria-hidden="true"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SK[0]}"/><stop offset=".55" stop-color="${SK[1]}"/><stop offset="1" stop-color="${SK[2]}"/></linearGradient><linearGradient id="wt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wt[0]}"/><stop offset="1" stop-color="${wt[1]}"/></linearGradient></defs><rect width="400" height="300" fill="url(#sk)"/>`;
  if(night)s+=[[40,30],[90,60],[150,24],[210,50],[260,20],[300,70],[350,36],[120,90],[380,90],[20,100]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1.2:1.8}" fill="#fff" opacity="${i%2?.6:.9}"/>`).join('')+'<circle cx="320" cy="58" r="20" fill="#f4f1d8"/><circle cx="312" cy="52" r="20" fill="#14214a"/>';
  else if(dusk)s+='<circle cx="320" cy="170" r="34" fill="#ffc27a" opacity=".85"/>';
  else if(t==='d')s+='<circle cx="80" cy="160" r="30" fill="#ffd29a" opacity=".9"/>';
  else s+='<circle cx="330" cy="54" r="24" fill="#fff6c2"/><circle cx="330" cy="54" r="36" fill="#fff6c2" opacity=".25"/><path d="M40 70q12-14 26-4q10-10 22 0q12 0 12 10H34q-2-6 6-6ZM230 40q10-12 22-3q9-8 19 0q10 0 10 8h-56q-1-5 5-5Z" fill="#fff" opacity=".85"/>';
  if(z==='sky'){s+=`<path d="M0 270q20-18 40-6q16-16 36-2q18-14 38 0q20-16 40-2q20-14 40 0q18-16 40-2q20-12 40 0q18-14 40 0q20-12 46 0L400 270V300H0Z" fill="${mid}" opacity=".9"/>`;}
  else{
    s+=`<path d="M0 170q14-22 30-10q10-20 30-8q14-18 32-4q16-20 34-6q12-16 30-4q18-20 36-6q14-16 32-4q16-18 34-4q14-16 30-2q16-14 30-4q12-10 32 0L400 166V210H0Z" fill="${far}" opacity=".85"/>`;
    if(z==='lagoon'||z==='pond'){s+=`<path d="M0 196q12-20 28-10q12-16 28-4V214H0ZM330 194q14-20 30-8q14-14 40-4V214H330Z" fill="${mid}"/><rect y="205" width="400" height="95" fill="url(#wt)"/><path d="M40 230h50M150 246h70M260 226h60M90 270h60M250 280h80" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/><path d="M0 205h400" stroke="${dark}" stroke-width="3" opacity=".5"/>`;}
    else if(z==='mud'){s+=`<rect y="200" width="400" height="100" fill="${mud[0]}"/><path d="M0 200q100 10 200 0t200 0v12q-100 8-200 0T0 212Z" fill="${mud[1]}" opacity=".5"/><ellipse cx="90" cy="250" rx="46" ry="8" fill="url(#wt)" opacity=".8"/><ellipse cx="300" cy="275" rx="60" ry="9" fill="url(#wt)" opacity=".8"/>${[[60,225],[150,240],[210,232],[250,262],[340,240],[120,285],[190,290]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="4" ry="2" fill="${mud[1]}"/>`).join('')}`;}
    else if(z==='edge'){s+=`<rect y="200" width="400" height="100" fill="${mud[0]}"/><path d="M0 240q80-14 170 6t230-4V300H0Z" fill="url(#wt)"/><path d="M60 262h40M220 274h70" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/>`;}
    else if(z==='fern'||z==='garden'){const g=night?'#1d3a22':dusk?'#3c5a32':'#7cba52',g2=night?'#163018':dusk?'#2f4a28':'#5e9a3e';s+=`<rect y="200" width="400" height="100" fill="${g}"/>${[30,90,150,250,320,380].map((x,i)=>`<path d="M${x} 300q-6-50 ${i%2?14:-14}-80M${x} 300q4-40 ${i%2?-18:18}-60M${x} 300q2-30 ${i%2?24:-24}-40" stroke="${g2}" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}${z==='garden'&&!night?[[70,250],[200,270],[330,252],[130,284]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#ffd24a"/><circle cx="${x}" cy="${y}" r="2" fill="#e0782f"/>`).join(''):''}`;}
    else{s+=`<rect y="200" width="400" height="100" fill="url(#wt)"/>${[20,80,140,200,260,320,380].map((x,i)=>`<path d="M${x-26} 300q4-46 26-60q22 14 26 60M${x-14} 300q2-30 14-46q12 16 14 46" stroke="${dark}" stroke-width="4" fill="none"/><ellipse cx="${x}" cy="${206-(i%2)*8}" rx="${44+(i%3)*6}" ry="26" fill="${mid}"/>`).join('')}`;}
  }
  if(night&&z!=='sky')s+=[[60,180],[110,150],[170,190],[240,160],[300,185],[350,150]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#fff27a" opacity=".25"/><circle cx="${x}" cy="${y}" r="1.6" fill="#fffbd0"/>`).join('');
  return s+'</svg>';
}
/* ---------- small sounds, made in the browser ---------- */
const SFX={ctx:null};
function sfx(kind){
  if(!(window.AudioContext||window.webkitAudioContext)||S.voice===false)return;
  try{const c=SFX.ctx||(SFX.ctx=new (window.AudioContext||window.webkitAudioContext)());if(c.state==='suspended')c.resume();
    const N={tap:[[660,.05]],right:[[784,.07],[988,.07],[1319,.07],[1568,.16]],wrong:[[392,.07],[523,.07],[440,.12]],win:[[523,.08],[659,.08],[784,.08],[1047,.1],[784,.06],[1047,.3]],coin:[[988,.06],[1319,.16]],rank:[[392,.08],[523,.08],[659,.08],[784,.08],[1047,.1],[1319,.34]],bonk:[[330,.05],[220,.09]],power:[[196,.06],[262,.06],[392,.07],[784,.16]],charge:[[330,.07],[440,.07],[587,.07],[784,.1]],meet:[[587,.06],[784,.06],[988,.06],[1175,.14]]}[kind]||[];
    const wave={wrong:'triangle',meet:'square',right:'triangle',win:'triangle',rank:'triangle'}[kind]||'sine',vol=wave==='square'?.07:.18;
    let t=c.currentTime+.01;for(const [f,d] of N){const o=c.createOscillator(),g=c.createGain();o.type=wave;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*(kind==='wrong'?1.12:1.04),t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+.02);t+=d*.85;}
    if(kind==='meet'&&runtime.enc&&runtime.enc.sp){const birdy=runtime.enc.sp.g==='Birds';for(let i=0;i<(birdy?3:1);i++){const o=c.createOscillator(),g=c.createGain(),t0=t+.04+i*.11;o.type='sine';const f0=birdy?2200:300,f1=birdy?3400:620;o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(f1,t0+.07);if(!birdy)o.frequency.exponentialRampToValueAtTime(380,t0+.22);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.12,t0+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+(birdy?.08:.24));o.connect(g).connect(c.destination);o.start(t0);o.stop(t0+.3);}}
  }catch(e){}
}
const pickOne=a=>a[Math.floor(Math.random()*a.length)];
/* every spoken line has an id; a clip at voice/<id>.mp3 is played when it exists, otherwise the animal chatters */
const HELLOS=[n=>`Wow, you found me! I'm the ${n}!`,n=>`Hello, ranger! I'm the ${n}!`,n=>`Hey hey! The ${n} is here!`,n=>`Ooh, a visitor! I'm the ${n}!`];
const spName=sp=>/^(Chinese|Brahminy|Pacific|Asian|Nankeen|Oriental|Malaysian|Bruguiera)\b/.test(sp.n)?sp.n:sp.n.charAt(0).toLowerCase()+sp.n.slice(1);
const helloLine=sp=>['hello-'+sp.id,sp.id==='firefly'||/^Fireflies$/.test(sp.n)?'Wow, you found us! We\u2019re the fireflies, and we glow!':HELLOS[SP.indexOf(sp)%HELLOS.length](spName(sp))];
const INTRO={Common:['intro-common','Answer my questions and I\u2019ll join your field guide!'],Uncommon:['intro-uncommon','I\u2019m hard to find, so here\u2019s a tricky one!'],Rare:['intro-rare','I\u2019m super rare, so get ready for a tough one!']};
const NEXTL=[['next-1','Next one!'],['next-2','Here we go!'],['next-3','Ready?'],['next-4','Okay, try this!']];
const YAYL=[['yay-1','Yes! Brilliant!'],['yay-2','Woohoo, you got it!'],['yay-3','Spot on!'],['yay-4','Yay, that\u2019s right!'],['yay-5','Amazing!']];
const NOPEL=[['nope-1','Ooh, so close!'],['nope-2','Nearly!'],['nope-3','Good try!'],['nope-4','Not quite, but here\u2019s a fun fact!']];
const ENDL={win:['end-win','Hooray! You know your wetland! I\u2019m joining your field guide!'],again:['end-again','Yay, nice to see you again! Your best score is saved!'],lose:['end-lose','Aww, not this time! But I\u2019ll be back. Catch me again in the mangroves!']};
const QID=new Map();for(const id in QZ)QZ[id].forEach((q,i)=>QID.set(q,`q-${id}-${i+1}`));for(const id in QH)QID.set(QH[id],`qh-${id}`);WQ.forEach((q,i)=>QID.set(q,`w-${i+1}`));WQH.forEach((q,i)=>QID.set(q,`wh-${i+1}`));
const lineText=seq=>seq.map(x=>x[1]).join(' ');
/* ---------- the animal reads its words aloud, with the phone's own voice ---------- */
const VOICE={ok:typeof window.speechSynthesis!=='undefined'&&typeof window.SpeechSynthesisUtterance!=='undefined',v:null,last:''};
function pickVoice(){try{const vs=(speechSynthesis.getVoices()||[]).filter(v=>/^en/i.test(v.lang));if(!vs.length)return null;
  const score=v=>{const n=v.name||'';let x=0;if(/natural|neural|online|enhanced|premium/i.test(n))x+=6;if(/samantha|karen|tessa|moira|serena|kate|aria|jenny|libby|sonia|natasha|emma|ava|allison|google uk english female|google us english/i.test(n))x+=4;if(/^en[-_](GB|AU|MY|SG|NZ|IE)/i.test(v.lang))x+=1;if(/fred|albert|bad news|bells|boing|bubbles|cellos|deranged|hysterical|organ|trinoids|whisper|zarvox|junior|ralph|grandpa|grandma|rocko|shelley|eddy|reed|sandy|flo/i.test(n))x-=10;if(v.localService===false)x+=1;return x;};
  return vs.slice().sort((a,b)=>score(b)-score(a))[0];}catch(e){return null;}}
if(VOICE.ok){VOICE.v=pickVoice();try{speechSynthesis.addEventListener('voiceschanged',()=>{VOICE.v=pickVoice();});}catch(e){}}
const PITCH={monitor:.7,adjutant:.75,seaeagle:.8,kite:.85,bruguiera:.6,horseshoe:.8,mudlobster:.9,purpleheron:.95,archerfish:1.1,firefly:1.6,sunbird:1.6,prinia:1.55,tailorbird:1.55,fantail:1.5,swallow:1.5,weaverant:1.6,fiddler:1.35,mudskipper:1.3,btbeeater:1.4,magpierobin:1.4,bulbul:1.45,greenpigeon:1.25};
const AC=window.AudioContext||window.webkitAudioContext;
const voiceOn=()=>(VOICE.ok||!!AC)&&S.voice!==false;
const readMode=()=>VOICE.ok&&S.vmode==='read';
function hush(){if(VOICE.ok){try{speechSynthesis.cancel();}catch(e){}}chatStop();$('bubble').classList.remove('talk');}
/* animal chatter: each animal talks in its own bouncy little syllables while its words show, like a cartoon */
const CHAT={nodes:[],t:0};
function chatStop(){CHAT.nodes.forEach(o=>{try{o.stop();}catch(e){}});CHAT.nodes=[];clearTimeout(CHAT.t);if(typeof CLIP!=='undefined'){CLIP.run++;clearTimeout(CLIP.t);}}
function chatter(text,inSeq,at){
  if(!AC)return .4;if(!inSeq)chatStop();
  try{const c=SFX.ctx||(SFX.ctx=new AC());if(c.state==='suspended')c.resume();
    const e=runtime.enc,sp=e&&e.sp,id=sp&&sp.id,pm=PITCH[id]||(sp&&sp.g==='Birds'?1.3:1.1);
    const base=sp&&sp.g==='Birds'?620*pm:400*pm,STEP=[0,2,4,7,9,12,14],semi=n=>Math.pow(2,n/12);
    const t0=Math.max(c.currentTime+.03,at||0),clean=text.replace(/\u2019/g,"'"),dt=Math.min(.058,5.5/Math.max(1,clean.length));let t=t0,k=0;
    const sentences=clean.match(/[^.!?]+[.!?]*/g)||[clean];
    for(const sen of sentences){const end=sen.trim().slice(-1),letters=sen.split('');let syl=0,total=Math.ceil(letters.filter(ch=>/[a-z0-9]/i.test(ch)).length/2);
      for(let i=0;i<letters.length;i++){const ch=letters[i];
        if(/[a-z0-9]/i.test(ch)){k++;if(k%2)continue;syl++;
          const vow=/[aeiouy]/i.test(ch),near=total-syl;let st=STEP[(ch.charCodeAt(0)*7+syl*3)%STEP.length]+(vow?2:0);
          if(end==='!'&&near<3)st+=7-near*2;if(end==='?'&&near<2)st+=5;
          const f=base*semi(st),d=dt*2*.9,o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),lp=c.createBiquadFilter();
          o.type='square';o2.type='triangle';lp.type='lowpass';lp.frequency.value=Math.min(5200,f*5);lp.Q.value=4;
          o.frequency.setValueAtTime(f*.94,t);o.frequency.exponentialRampToValueAtTime(f*(end==='?'&&near<2?1.18:1.05),t+d);
          o2.frequency.setValueAtTime(f*2,t);o2.frequency.exponentialRampToValueAtTime(f*2.1,t+d);
          g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.09,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
          o.connect(lp);o2.connect(lp);lp.connect(g).connect(c.destination);o.start(t);o2.start(t);o.stop(t+d+.02);o2.stop(t+d+.02);CHAT.nodes.push(o,o2);t+=dt*2;}
        else if(ch===' ')t+=dt*.6;else if(ch===',')t+=.14;}
      t+=/[!?]/.test(end)?.3:.24;}
    if(!inSeq){$('bubble').classList.add('talk');CHAT.t=setTimeout(()=>$('bubble').classList.remove('talk'),Math.max(300,(t-t0)*1000));}
    return Math.max(.3,t-t0);
  }catch(err){return .4;}
}
const CLIP={buf:new Map(),run:0,t:0};
/* each animal speaks every line in its own voice: voice/<style>/<line>.mp3 */
const VSTYLE={"purpleheron":"bubbly","littleegret":"bird","chineseegret":"bird","adjutant":"big","nightheron":"bird","striatedheron":"bird","collaredkf":"bird","storkbillkf":"bird","waterhen":"bird","kite":"big","redshank":"bird","swallow":"bird","bulbul":"bird","mudskipper":"critter","fiddler":"critter","mudlobster":"bubbly","archerfish":"bubbly","horseshoe":"big","monitor":"big","firefly":"critter","weaverant":"critter","integret":"bird","cbittern":"bird","nankeen":"bird","wwtern":"bird","marshsand":"bird","moorhen":"bird","seaeagle":"big","beareakf":"bird","btbeeater":"bird","greenpigeon":"bird","sunbird":"bird","tailorbird":"bird","prinia":"bird","magpierobin":"bird","fantail":"bird","bruguiera":"tree"};
const vkey=id=>{const e=runtime.enc,st=e&&e.sp&&VSTYLE[e.sp.id];return id&&st?st+'/'+id:'';};
function clipCtx(){if(!AC)return null;const c=SFX.ctx||(SFX.ctx=new AC());if(c.state==='suspended')c.resume();return c;}
function loadClip(id){if(!id||!AC)return Promise.resolve(null);if(CLIP.buf.has(id))return CLIP.buf.get(id);
  const p=fetch(`voice/${id}.mp3`).then(r=>r.ok?r.arrayBuffer():null).then(ab=>{if(!ab)return null;const c=clipCtx();return new Promise(res=>{try{const pr=c.decodeAudioData(ab,res,()=>res(null));if(pr&&pr.catch)pr.catch(()=>res(null));}catch(e){res(null);}});}).catch(()=>null);
  CLIP.buf.set(id,p);return p;}
function preloadLines(ids){ids.forEach(id=>loadClip(vkey(id)));}
function say(seq,wait){
  if(typeof seq==='string')seq=[['',seq]];VOICE.last=seq;if(!voiceOn()||!seq.length)return;
  /* one voice at a time: stop any clip, chatter or phone voice still going before the next line starts */
  if(VOICE.ok){try{speechSynthesis.cancel();}catch(e){}}chatStop();
  if(readMode()||!AC){if(VOICE.ok)readAloud(lineText(seq));return;}
  seq=seq.filter(x=>x[0]!=='#opts');if(!seq.length)return;
  const run=++CLIP.run;
  Promise.all(seq.map(x=>loadClip(vkey(x[0])))).then(bufs=>{if(run!==CLIP.run)return;const c=clipCtx();
    let t=c.currentTime+(wait||0)/1000+.05;const t0=t;
    seq.forEach(([id,text],i)=>{const b=bufs[i];
      if(b){const src=c.createBufferSource(),g=c.createGain();src.buffer=b;g.gain.value=1;src.connect(g).connect(c.destination);src.start(t);CHAT.nodes.push(src);t+=b.duration+.18;}
      else{t+=chatter(text,true,t)+.1;}});
    $('bubble').classList.add('talk');clearTimeout(CHAT.t);CHAT.t=setTimeout(()=>{if(run===CLIP.run)$('bubble').classList.remove('talk');},(t-c.currentTime)*1000);});
}
function readAloud(text){
  const e=runtime.enc,id=e&&e.sp&&e.sp.id,base=Math.min(1.7,Math.max(1.15,(PITCH[id]||(e&&e.sp.g==='Birds'?1.3:1.15))+.2));
  try{speechSynthesis.cancel();
    const parts=text.replace(/\u2019/g,"'").match(/[^.!?]+[.!?]*/g)||[text];let n=0;
    parts.forEach((pt,i)=>{const t=pt.trim();if(!t)return;const u=new SpeechSynthesisUtterance(t);if(VOICE.v)u.voice=VOICE.v;u.lang=VOICE.v?VOICE.v.lang:'en-GB';
      const ex=/!$/.test(t),q=/\?$/.test(t),opts=/^Is it:/.test(t);
      u.pitch=Math.min(1.6,base+(ex?.15:q?.08:0)+(i===0&&ex?.05:0));u.rate=opts?1.02:ex?1.15:1.08;u.volume=1;
      if(n===0)u.onstart=()=>$('bubble').classList.add('talk');n++;u.onend=u.onerror=()=>{if(!speechSynthesis.speaking)$('bubble').classList.remove('talk');};
      speechSynthesis.speak(u);});}catch(err){}
}
function voiceUI(){const b=$('voiceBtn');if(!b)return;b.hidden=!(VOICE.ok||AC);const on=voiceOn(),lbl=!on?'Animal sounds off':readMode()?'Animals read aloud':'Animal chatter on';b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',lbl);b.title=lbl;b.classList.toggle('off',!on);b.classList.toggle('read',on&&readMode());}
const QT={t:0};
function renderQ(){
  const e=runtime.enc,q=e.qs[e.i];e.res=e.res||[];e.state='ask';
  e.opts=shuffle(q[1].slice());
  const qid=QID.get(q)||'',seq=(e.i===0?[helloLine(e.sp),INTRO[e.sp.tier]||INTRO.Common]:[pickOne(NEXTL)]).concat([[qid,q[0]]]);$('bubble').textContent=lineText(seq);
  $('answers').innerHTML=e.opts.map((o,i)=>`<button class="ans" data-a="${i}"><span class="al" aria-hidden="true">${'ABCDE'[i]}</span><span class="at">${o}</span></button>`).join('');
  $('qsay').textContent=e.ev?`Question ${e.i+1} of ${e.n}. Get ${e.pass>=e.n?'every one':e.pass+' of them'} right${e.qsec?`, with ${e.qsec} seconds for each`:''}.`:`Question ${e.i+1} of ${e.n}. Get ${e.pass} right to add it to your field guide.`;
  clearTimeout(QT.t);if(e.ev&&e.qsec){$('answers').insertAdjacentHTML('afterbegin',`<div class="qtimer" aria-hidden="true"><i style="animation-duration:${e.qsec}s"></i></div>`);QT.t=setTimeout(()=>{if(runtime.enc===e&&e.state==='ask'){e.timeout=true;answer(-1);}},e.qsec*1000);}
  dots();$('answers').querySelector('button')?.focus();
  voiceUI();say(seq.concat([['#opts','Is it: '+e.opts.join(', or ')+'?']]),e.i===0?650:0);
}
function answer(i){
  const e=runtime.enc;if(!e||e.state!=='ask')return;
  clearTimeout(QT.t);const q=e.qs[e.i],ok=e.opts[i]===q[1][0];e.res[e.i]=ok;if(ok){e.score++;did('right');}e.state='fed';
  {const tb=$('answers').querySelector('.qtimer');if(tb&&tb.remove)tb.remove();}
  [...$('answers').children].filter(b=>b.classList&&b.classList.contains('ans')).forEach((b,j)=>{b.disabled=true;if(e.opts[j]===q[1][0])b.classList.add('right');else if(j===i)b.classList.add('wrong');});
  const lead=ok?pickOne(YAYL):pickOne(NOPEL),fseq=[lead,['f-'+(QID.get(q)||'').replace(/^(q|qh|w|wh)-/,'$1-'),q[2]]];$('qsay').textContent=lineText(fseq);
  sfx(ok?'right':'wrong');say(fseq,420);
  $('answers').insertAdjacentHTML('beforeend',`<button class="next" id="nextQ">${e.i<e.n-1?'Next question':'See my result'}</button>`);
  if(e.ev&&!ok&&(e.i+1-e.score)>e.n-e.pass){e.i=e.n-1;$('nextQ').textContent='See what happens';if(e.timeout)$('qsay').textContent='Time\u2019s up! '+$('qsay').textContent;}
  $('nextQ').focus();e.i++;dots();mood(ok?'happy':'sad');
}
/* the animal reacts to each answer: happy for right, sad for wrong, then back to waiting */
let moodT=0;function mood(m){if(window.WGNEW&&WGNEW.mood(m))return;const s=document.querySelector('#animal .spr');if(!s)return;s.classList.remove('idle','happy','sad');void s.offsetWidth;s.classList.add(m);clearTimeout(moodT);const enc=runtime.enc;moodT=setTimeout(()=>{if(runtime.enc===enc&&s.isConnected){s.classList.remove('happy','sad');s.classList.add('idle');}},2100);}
/* after a win the animal turns into its card */
function newCard(el,id,lv,nick){if(window.WGNEW)WGNEW.card(el,id,lv,nick);else document.addEventListener('wg-new',()=>{if(el.isConnected)WGNEW.card(el,id,lv,nick);},{once:true});}
function winCard(e){const isNew=S.found[e.sp.id].n===1;setTimeout(()=>{if(runtime.enc!==e||!$('cam').classList.contains('on'))return;$('cam').classList.add('won');$('answers').insertAdjacentHTML('afterbegin',`<div class="wonbox"><h3>${isNew?'You got a new card!':'You got an extra!'}</h3><div id="wcard"></div></div>`);newCard($('wcard'),e.sp.id,S.found[e.sp.id].lvl||1,nickOf(e.sp.id));$('cam').scrollTop=0;},2300);}
function finish(){
  const e=runtime.enc,sp=e.sp,pass=e.score>=e.pass;e.state='done';e.close=true;
  runtime.signs=runtime.signs.filter(s=>s!==e.sign);if(sp.id==='bruguiera')runtime.recentPlant=Date.now();
  const before={rank:W.rankFor(Object.keys(S.found).length)[1],badges:BADGES.filter(b=>W.badgeEarned(b,S)).map(b=>b.id)};
  if(pass){const prev=S.found[sp.id],isNew=!prev;if(e.score===e.n)S.perfect=(S.perfect||0)+1;const st=e.score===e.n?3:2;S.found[sp.id]={...(prev||{}),lvl:prev?.lvl||1,xp:prev?.xp||0,stars:Math.max(st,prev?.stars||0),n:(prev?.n||0)+1,t:prev?.t||Date.now(),at:Date.now()};if(S.gone)delete S.gone[sp.id];S.photos++;save();const sd=quizWin(e,!isNew);
    $('bubble').textContent=(isNew?ENDL.win:ENDL.again)[1];runtime.endLine=isNew?ENDL.win:ENDL.again;
    $('qsay').innerHTML=`You got ${e.score} of ${e.n}.<br><span style="font-weight:400">${sp.f}</span>${sd?`<span class="extra"><b>You got an extra ${sp.n.toLowerCase()}!</b><button class="next" id="qTrade" data-id="${sp.id}">${seedPic(sd.id)}Trade it for a ${sd.n} seedling</button></span>`:""}`;}
  else{$('bubble').textContent=ENDL.lose[1];runtime.endLine=ENDL.lose;
    $('qsay').textContent=`You got ${e.score} of ${e.n}. You needed ${e.pass} to add it. Another one will turn up.`;}
  const nowRank=W.rankFor(Object.keys(S.found).length)[1],newB=BADGES.filter(b=>W.badgeEarned(b,S)&&!before.badges.includes(b.id));
  const msgs=[];if(nowRank!==before.rank)msgs.push(`You're now a ${nowRank}!`);for(const b of newB)msgs.push(`New badge: ${b.n}.`);
  if(msgs.length){$('reward').textContent=msgs.join(' ');$('reward').classList.add('on');}
  if(e.ev){if(pass){S.evWon=S.evWon||{};S.evWon[e.ev]=true;save();}else{evFlee(e);const left=e.evTries?e.evTries-(S.evTries[e.ev]||0):1;$('qsay').textContent=left>0?`You got ${e.score} of ${e.n} and needed ${e.pass}. It got away into the mangroves! It\u2019s hiding somewhere else on the map, so find it and try again before time runs out.${e.evTries?` You have ${left} tr${left>1?'ies':'y'} left.`:''}`:`You got ${e.score} of ${e.n} and needed ${e.pass}. It got away, and that was your last try for this one.`;}}
  if(pass)winCard(e);
  if(pass){syncScore();awardAnimal(sp.id,e.lvl);}mood(pass?'happy':'sad');
  sfx(msgs.length?'rank':pass?'win':'wrong');say([runtime.endLine],msgs.length?750:600);
  if(pass)$('scene').insertAdjacentHTML('beforeend',`<div class="confetti" aria-hidden="true">${Array.from({length:22},(_,i)=>`<i style="left:${(i*41)%100}%;animation-delay:${(i%7)*.12}s;background:${['#f2b93b','#ff8a3d','#2f8f6a','#0fa9cc','#ffffff'][i%5]}"></i>`).join('')}</div>`);
  $('answers').innerHTML=(pass?nameForm(sp.id,'quiz')+'<p id="nameDone" class="muted"></p>':'')+'<button class="next" id="backMap">Back to the map</button>';$('backMap').focus();panel();
}
function closeCam(){$('cam').classList.remove('won');document.querySelector('.wonbox')?.remove();hush();clearTimeout(QT.t);if(runtime.enc&&runtime.enc.ev&&runtime.enc.state!=='done'){evFlee(runtime.enc);toast('It ran off into the mangroves. It\u2019s hiding somewhere else on the map.');}$('cam').classList.remove('on');$('reward').classList.remove('on');if(runtime.enc&&!runtime.enc.close){}runtime.enc=null;drawDynamic();panel();}
$('answers').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.id==='nextQ'){const e=runtime.enc;if(e.i<e.n)renderQ();else finish();}else if(b.id==='backMap')closeCam();else if(b.dataset.name)saveName(b.dataset.name,'quiz');else if(b.dataset.a!==undefined)answer(+b.dataset.a);});
/* ---------- guide ---------- */
function openGuide(id){
  const groups=['Birds','Mud and water','Bugs and plants'];
  $('glist').innerHTML=groups.map(g=>`<h3 class="gh">${g}</h3><div class="grid">${SP.filter(s=>s.g===g).map(s=>{const f=S.found[s.id];return `<button class="card ${f?'':'no'} t-${String(s.tier).toLowerCase().replace(/[^a-z]+/g,'-')}" data-sp="${s.id}" style="--p:${WG_PLATE[s.id]}"><span class="cart h-${W.TYPE[s.id]||'plant'}">${f?WG_PIC(s.id,f.lvl):A[s.id]()}${f?`<span class="lvpip">Lv ${f.lvl||1}</span>`:''}</span><b>${f?(nickOf(s.id)?esc(nickOf(s.id)):s.n):'Not found yet'}</b>${f&&nickOf(s.id)?`<span>${s.n}</span>`:''}<span class="rt rt-${(s.tier||'').split(' ')[0].toLowerCase()}">${chanceText(s)}</span><span>${f?((f.lvl||1)>=15?CH:FM[s.id].f[AGE(f.lvl||1)].tag)+(f.ex?` · ${f.ex} extra`:''):'Look in '+(s.z[0]==='sky'?'the sky':s.z[0]==='fixed'?'the planting':ZN[s.z[0]])}</span></button>`}).join('')}</div>`).join('');
  $('gTitle').textContent=`Field guide: ${Object.keys(S.found).length} of ${SP.length}`;
  showDetail(id);$('guide').classList.add('on');$('closeGuide').focus();
}
/* the animal card in the field guide: a collectible card with its level, stats and facts */
const STATMAX=(()=>{const m={atk:1,def:1,hp:1};for(const sp of SP){const st=W.statFor(sp.id,15);if(st)for(const k in m)m[k]=Math.max(m[k],st[k]);}return m;})();
function showDetail(id){
  const d=$('detail');if(!id){const l=Object.keys(S.found).filter(k=>byId[k]).sort((a,b)=>(S.found[b].at||0)-(S.found[a].at||0));id=l[0];}const s=byId[id];const f=s&&S.found[id];
  if(!f){d.classList.remove('on');return;}
  const lv=f.lvl||1,st=W.statFor(s.id,lv),nick=nickOf(id),tier=String(s.tier||'Common'),tc=tier.toLowerCase().replace(/[^a-z]+/g,'-');
  const when=s.t==='dykn'?'Any time':[...s.t].map(k=>TN[k]).join(', ');
  const hab=s.z.map(z=>W.HAB[z]||z).join(', ');
  const bar=(k,lab)=>st?`<div class="acst"><span>${lab}</span><i><b style="width:${Math.max(6,Math.round(st[k]/STATMAX[k]*100))}%"></b></i><em>${st[k]}</em></div>`:'';
  const dt=f.t?new Date(f.t).toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'}):'';
  const rec=[f.n?`passed ${f.n} quiz${f.n>1?'zes':''}`:'',dt?`first found ${dt}`:'',f.from?`traded from ${esc(f.from)}`:''].filter(Boolean).join(' \u00b7 ');
  d.innerHTML=`<div id="ncard"></div><div id="growbox" class="k-meta"></div><div class="k-meta"><p class="acrec">${rec}</p><p class="acodds">${chanceText(s)}</p>${nameForm(id,'guide')}</div>`;
  newCard($('ncard'),id,lv,nick);growBox(id);
  d.classList.add('on');d.scrollIntoView({block:'nearest'});
}


/* ---------- ranger card, badges and leaderboard ---------- */
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* animal names: same rules as player names, checked again whenever one is shown */
const petName=n=>{const v=n&&LB.validName(n);return v||'';};
function nickOf(id){return petName(S.found[id]&&S.found[id].name);}
/* "Bubbles the mudskipper" or "Mudskipper" */
function called(species,name){const n=petName(name),s=byId[species].n;return n?`${esc(n)} the ${s.toLowerCase()}`:s;}
function nameForm(id,where){const cur=nickOf(id);return `<div class="nameit"><label for="petName">${cur?'Rename':'Give a name to'} your ${byId[id].n.toLowerCase()}</label><div class="row"><input id="petName" maxlength="16" autocomplete="off" placeholder="3 to 16 letters or numbers" value="${esc(cur)}"><button class="next" data-name="${id}" data-where="${where}">Save name</button></div></div>`;}
function saveName(id,where){const raw=$('petName').value.trim();const f=S.found[id];if(!f)return;
  if(!raw){delete f.name;save();toast(`Your ${byId[id].n.toLowerCase()} has no name now.`);}
  else{const v=LB.validName(raw);if(!v){toast('Use 3 to 16 letters or numbers, and keep it friendly.');return;}f.name=v;save();toast(`Say hello to ${v} the ${byId[id].n.toLowerCase()}!`);}
  if(where==='guide'){openGuide(id);}else{const n=nickOf(id);$('nameDone').textContent=n?`Named ${n}.`:'';}
  if(stage.holder&&isMine(stage.holder)&&teamOf(stage.holder).some(x=>x.species===id))toast('Place your defenders again on the stage to show the new name there.');}
const BICON={night:'<path d="M33 18a11 11 0 1 0 6 16 9 9 0 0 1-6-16Z" fill="#fff"/>',garden:'<g fill="#fff"><circle cx="28" cy="20" r="4.5"/><circle cx="21" cy="26" r="4.5"/><circle cx="35" cy="26" r="4.5"/><circle cx="24" cy="33" r="4.5"/><circle cx="32" cy="33" r="4.5"/></g><circle cx="28" cy="27" r="3.5" fill="#ffd24a"/>',mudflat:'<g fill="#fff"><ellipse cx="28" cy="29" rx="9" ry="6"/><circle cx="18" cy="21" r="3.5"/><circle cx="38" cy="21" r="3.5"/></g><path d="M20 24l4 3M36 24l-4 3M20 33l-4 3M36 33l4 3M21 30h-5M35 30h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',rare:'<path d="M28 15l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff"/>',sky:'<path d="M14 30q8-10 14-2q6-8 14 2q-7-3-14 3q-7-6-14-3Z" fill="#fff"/>',herons:'<path d="M24 40V28q0-8 8-9l6-2-6 4q2 6-3 9l-1 10M22 40h8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',kingfishers:'<path d="M17 30q4-10 14-9l9-3-6 6q2 8-8 10l-9 2Z" fill="#fff"/>'};
function badgeSvg(b){const ic=BICON[b.id]||BICON.rare;return `<svg viewBox="0 0 56 64" aria-hidden="true"><path d="M17 44l-5 16 9-4 5 7 3-15ZM39 44l5 16-9-4-5 7-3-15Z" fill="${b.c}"/><path d="M17 44l-5 16 9-4 5 7 3-15ZM39 44l5 16-9-4-5 7-3-15Z" fill="#000" fill-opacity=".18"/><circle cx="28" cy="28" r="25" fill="#e2b04a"/><circle cx="28" cy="28" r="25" fill="none" stroke="#a87a1c" stroke-width="2"/><circle cx="28" cy="28" r="20" fill="${b.c}"/><path d="M13 22a16 16 0 0 1 22-10" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>${ic}</svg>`;}
function rankUI(){const n=Object.keys(S.found).length,r=W.rankFor(n),nx=W.nextRank(n);$('rankName').textContent=r[1];$('hudPts').textContent=(PTS.balance!=null&&canEarn())?fmt(PTS.balance)+' pts':n+' animal'+(n===1?'':'s');return {n,r,nx};}
function renderRanger(){
  const {n,r,nx}=rankUI();$('rName').textContent=r[1];
  {const ne=$('nextEv');if(ne){const x=typeof nextEvent==='function'&&nextEvent(Date.now());ne.textContent=x?`Next special animal: a special ${byId[x.v.sp].n.toLowerCase()} on ${new Date(x.a).toLocaleString([], {weekday:'long',hour:'numeric',minute:'2-digit'})}, for ${x.v.mins||10} minutes.`:'No special animals are planned right now.';}}
  {const ab=$('adminSec');if(ab)ab.hidden=!ADMIN.on;}
  {const sm=$('shareMe');if(sm)sm.checked=S.share!==false;const ml=$('meLogin');if(ml)ml.textContent=LB.enabled&&!LB.isAnon()?`Logged in as ${S.nick||'a ranger'}. Your password is kept safe by the login service.`:'Not logged in.';}
  $('rNext').textContent=nx?`Win ${nx[0]-n} more animal${nx[0]-n>1?'s':''} to become a ${nx[1]}.`:'You have every animal. You are a Wetland Guardian!';
  $('rBar').style.width=(nx?((n-r[0])/(nx[0]-r[0]))*100:100)+'%';
  $('ranks').innerHTML=RANKS.map((x,i)=>{const got=n>=x[0],cur=x===r;const nxt=RANKS[i+1];return `<div class="rk${got?' got':''}${cur?' cur':''}"><span class="rkn">${i+1}</span><div><b>${x[1]}</b><span>${x[0]===0?'Where every ranger starts':`Win ${x[0]} different animals`}${nxt?'':', every animal in the game'}</span></div><span class="rks">${cur?'You are here':got?'Earned':`${x[0]-n} to go`}</span></div>`;}).join('');
  $('rPoints').textContent=!LB.enabled?'Prize points need the online scoreboard.':!S.nickLocked?'Join the leaderboard with a name to collect prize points.':PTS.balance==null?'Loading...':`${fmt(PTS.balance)} points. Swap them for prizes at the Learning Centre: animal card 10,000, notebook 15,000, water bottle 20,000, plushie 30,000.`;
  if(canEarn()&&PTS.balance==null)loadPoints().then(()=>{if($('ranger').classList.contains('on'))renderRanger();});
  $('badges').innerHTML=BADGES.map(b=>{const ok=W.badgeEarned(b,S);const prog=b.set?` (${b.set.filter(id=>S.found[id]).length} of ${b.set.length})`:'';return `<div class="badge ${ok?'':'lock'}">${badgeSvg(b)}<b>${b.n}</b><span>${ok?'Earned':b.d+prog}</span></div>`;}).join('');
}
function myRow(){const n=Object.keys(S.found).length;return {nickname:S.nick,species:n,score:W.score(S),rank:W.rankFor(n)[1]};}
/* one-time gifts the game's owner asked for, opened with ?gift=<code> on the player's own phone */
const GIFTS={'lf9hZ63_2sBv':{to:'nono',sp:'purpleheron',lvl:5}};
function claimGift(code,fromUi){
  if(code==null){try{code=new URLSearchParams(location.search).get('gift')||'';}catch(e){code='';}}
  code=String(code||'').trim();const clear=()=>{try{const u=new URL(location.href);if(u.searchParams.has('gift')){u.searchParams.delete('gift');history.replaceState(null,'',u.toString());}}catch(e){}};
  if(!code){code=S.pendGift||'';if(!code)return;}
  const g=GIFTS[code];if(!g){clear();if(fromUi)toast('That gift code doesn\u2019t work. Check it and try again.');return;}
  S.gifts=S.gifts||[];if(S.gifts.includes(code)){clear();if(S.pendGift===code){delete S.pendGift;save();}if(fromUi||!S.found[g.sp])toast('This gift is already in your field guide.');return;}
  if(String(S.nick||'').trim().toLowerCase()!==g.to){S.pendGift=code;save();clear();toast('This gift is for Nono\u2019s account. It will be added when your leaderboard name is Nono.');return;}
  const prev=S.found[g.sp];S.found[g.sp]={...(prev||{}),lvl:Math.max(g.lvl,prev?.lvl||0),stars:Math.max(3,prev?.stars||0),n:(prev?.n||0)+1,t:prev?.t||Date.now()};
  S.gifts.push(code);delete S.pendGift;save();clear();syncScore();try{rankUI();panel();if($('guide').classList.contains('on'))openGuide();if($('ranger').classList.contains('on'))renderRanger();}catch(e){}
  toast(`Gift added: ${byId[g.sp].n} level ${g.lvl} is in your field guide.`);}
/* gift packs made by an admin in Supabase, locked to one ranger's login */
async function claimPack(code){const say=m=>{toast(m);const g=$('giftMsg');if(g)g.textContent=m;};
  if(!LB.enabled){say('Gift packs need the online scoreboard.');return;}if(LB.isAnon()){say('Log in first, then type the gift pack code.');return;}
  say('Opening the gift pack\u2026');
  try{const a=await LB.claimGiftPack(code);if(!a||typeof a!=='object'){say(`${code} didn\u2019t match any gift pack. Check each letter, or ask for a new code. Codes last 30 days.`);return;}
    if(a._already){say('You already opened this gift pack, so the animals are in your field guide.');return;}
    const now=Date.now();let n=0;const names=[];for(const [id,l] of Object.entries(a)){if(!byId[id])continue;const lv=Math.max(1,Math.min(5,l|0)),prev=S.found[id];
      S.found[id]={...(prev||{}),lvl:Math.max(lv,prev?.lvl||0),stars:Math.max(2,prev?.stars||0),n:Math.max(1,prev?.n||0),t:prev?.t||now,at:now};if(S.gone)delete S.gone[id];n++;names.push(byId[id].n);}
    save();syncScore();try{rankUI();panel();if($('ranger').classList.contains('on'))renderRanger();}catch(e){}sfx('rank');say(n?`Gift pack added: ${names.join(', ')}.`:'This gift pack was empty.');}
  catch(e){const m=LB.why(e);say(/could not find the function|claim_gift_pack/i.test(m)?'Gift packs aren\u2019t switched on yet. Run supabase-admin.sql in Supabase first.':'Couldn\u2019t open the gift pack: '+m);}}
function syncScore(){if(!LB.enabled||!S.nickLocked)return;LB.submit(myRow()).catch(e=>console.error('Score sync failed',e));saveProfileSoon();}
async function renderLB(){
  const box=$('lbox'),n=Object.keys(S.found).length,sc=W.score(S);
  if(!LB.enabled){$('mine').innerHTML='';box.innerHTML='<p class="muted">The shared leaderboard switches on once its online scoreboard is connected. Your rank, badges and score are saved on this phone meanwhile.</p><p class="muted">Your score: <b>'+sc+'</b></p>';return;}
  box.innerHTML='<div id="lbt" class="muted">Loading the leaderboard...</div>';
  /* one name per player: once a row exists for this phone, the name is fixed */
  try{const r=await LB.me();if(r){if(r.nickname!==S.nick||!S.nickLocked){S.nick=r.nickname;S.nickLocked=true;save();}}}catch(e){}
  const card=nm=>`<div class="mycard"><div class="place" id="myPlace">-</div><b>${esc(nm)}</b><span>${W.rankFor(n)[1]} · ${n} animal${n===1?'':'s'} · score ${sc}</span></div>`;
  if(S.nickLocked){$('mine').innerHTML=card(S.nick);syncScore();}
  else{$('mine').innerHTML=`<div class="mycard"><div class="place" id="myPlace">?</div><b>Join the leaderboard</b><span>Pick a name once. It can't be changed later, so choose carefully. Use 3 to 16 letters or numbers, and keep it friendly.</span></div><div class="field" style="margin-bottom:12px"><input id="nick" maxlength="16" autocomplete="nickname" placeholder="Your ranger name"><button id="saveNick">Join</button></div>`;
    $('saveNick').onclick=async()=>{const v=LB.validName($('nick').value);if(!v){toast('Use 3 to 16 letters or numbers, and keep it friendly.');return;}
      $('saveNick').disabled=true;try{await LB.join({...myRow(),nickname:v});S.nick=v;S.nickLocked=true;save();claimGift('');toast(`Welcome to the leaderboard, ${v}!`);renderLB();loadPoints();}
      catch(e){console.error('Leaderboard join failed',e);$('saveNick').disabled=false;toast(LB.taken(e)?'That name is already taken. Try another one.':"Couldn't join the leaderboard: "+LB.why(e));}};}
  try{const rows=await LB.top();const me=LB.user&&LB.user.id;let crownId=null;try{const h=await LB.getStage();crownId=h&&h.holder_id;}catch(e){}
    $('lbt').innerHTML=rows.length?`<table class="lb"><thead><tr><th>#</th><th>Ranger</th><th>Rank</th><th>Animals</th><th>Score</th></tr></thead><tbody>${rows.map((x,i)=>`<tr class="${x.id===me?'me':''} top${i+1}" data-pid="${esc(x.id)}" tabindex="0"><td>${i+1}</td><td>${x.id===crownId?'<span title="Holds Bakau Stage">\u{1F451}</span> ':''}${esc(x.nickname)}</td><td>${esc(x.rank)}</td><td>${esc(x.species)}</td><td>${esc(x.score)}</td></tr>`).join('')}</tbody></table>`:'No rangers on the board yet. Be the first!';
    if(S.nickLocked){try{$('myPlace').textContent='#'+await LB.place(sc);}catch(e){}}
  }catch(e){console.error('Leaderboard load failed',e);$('lbt').textContent="Couldn't load the leaderboard: "+LB.why(e);}
}
/* ---------- Learning Centre: the animal guide opens only here ---------- */
const LRN=W.LEARN;
L.marker(toLL(LRN.p),{zIndexOffset:250,icon:L.divIcon({className:'',iconSize:[160,98],iconAnchor:[80,90],html:`<div class="stage lcm" aria-label="${LRN.name}"><img class="wsp" src="${WIMG('lc')}" ${RETRY} alt="${LRN.name}"></div>`})}).on('click',()=>openLearn()).addTo(map);
function openLearn(){if(!onSite())return;
  const d=dist(S.pos,LRN.p);
  if(d<=LRN.range){$('lc').classList.add('on');renderPrizes();$('closeLc').focus();return;}
  toast(`The ${LRN.name} is about ${Math.round(d)} m away, in ${LRN.where}. Walk there to open the animal guide and the prize counter.`);
  if(ADMIN.on)walkTo(LRN.p);
}
function goLearn(){try{sessionStorage.setItem('wg-learn',String(Date.now()));localStorage.setItem('wg-learn',String(Date.now()));}catch(e){}location.href='learn.html';}
/* ---------- prize points, hut check-ins and the prize counter ---------- */
const PTS={balance:null,today:[],codes:[],confirm:null,err:''};
const fmt=n=>Number(n).toLocaleString('en-US');
const canEarn=()=>LB.enabled&&S.nickLocked;
async function loadPoints(){if(!canEarn())return;try{const [b,t]=await Promise.all([LB.myPoints(),LB.todayCheckins()]);PTS.balance=b;PTS.today=t;PTS.err='';}catch(e){console.error('Points load failed',e);PTS.err=LB.why(e);}drawHuts();}
function ptsMsg(e){const m=String(e&&e.message||e);if(/too soon/.test(m))return 'soon';if(/daily limit/.test(m))return `You've reached today's limit for animal points (${fmt(W.DAYCAP)}, with at most 5 rare animals and 3 from the hardest quizzes). Hut check-ins still count.`;if(/already checked in/.test(m))return 'You already checked in here today. Come back tomorrow.';if(/join the leaderboard/.test(m))return 'Join the leaderboard with a name to collect prize points.';if(/not enough points/.test(m))return "You don't have enough points for that prize yet.";return "Couldn't save your points: "+LB.why(e);}
/* award points for an animal; if the database says it was too soon after the last one, try again shortly */
async function awardAnimal(id,lvl,quiet){
  if(!canEarn()){if(LB.enabled&&!quiet)toast('Join the leaderboard with a name to start collecting prize points.');return;}
  try{const r=await LB.award(id,lvl);PTS.balance=r.balance;if(!quiet)sfx('coin');toast(`+${fmt(r.pts)} prize points. You have ${fmt(r.balance)}.`);}
  catch(e){const m=ptsMsg(e);const net=/connection|fetch/i.test(LB.why(e));
    if(m==='soon'||net){S.pend=(S.pend||[]).slice(-4);S.pend.push([id,lvl]);save();}
    else{console.error('Award failed',e);toast(m);}}
}
let pendBusy=false;async function flushPending(){if(pendBusy||!canEarn()||!(S.pend&&S.pend.length))return;pendBusy=true;const [id,lvl]=S.pend.shift();save();await awardAnimal(id,lvl,true);pendBusy=false;}
const HUTS=W.HUTS.map(h=>({...h,p:snap(h.p).q})),HUTR=15;
const HUTG=W.HUTS.map(h=>{const sn=snap(h.p),a=NODES[sn.u],b=NODES[sn.v],L0=dist(a,b)||1;return {q:sn.q,u:[(b[0]-a[0])/L0,(b[1]-a[1])/L0]};});
const HUTDONE=new Set();
function shelterSVG(h,g,done,prj){
  const top=prj(g.q,34),base=prj(g.q,0);if(!top||!base)return '';const tw=Math.round(h.n.length*7+16),s1=Math.min(1,top[2]);
  return `<svg class="wsp shel" width="1" height="1" style="position:absolute;left:0;top:0;overflow:visible;pointer-events:none"><g transform="translate(${top[0].toFixed(1)},${top[1].toFixed(1)}) scale(${s1.toFixed(2)})" style="pointer-events:auto;cursor:pointer"><rect x="${-tw/2-12}" y="-11" width="${tw}" height="20" rx="10" fill="#fff"/><text x="-12" y="3.5" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="12" fill="#5b3a1e">${esc(h.n)}</text><circle cx="${tw/2+2}" cy="-1" r="13" fill="${done?'#1c7c6b':'#f2b93b'}" stroke="#fff" stroke-width="2"/><text x="${tw/2+2}" y="3" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="9.5" fill="${done?'#fff':'#5a3d00'}">${done?'\u2713':'+'+W.HUTPTS}</text></g></svg>`;
}
const hutM=HUTS.map((h,i)=>L.marker(toLL(HUTG[i].q),{zIndexOffset:40,draw:prj=>shelterSVG(h,HUTG[i],HUTDONE.has(h.id),prj)}).on('click',()=>tryHut(h)).addTo(map));
function drawHuts(){HUTDONE.clear();PTS.today.forEach(id=>HUTDONE.add(id));map.dirty=true;}
async function tryHut(h){if(!onSite())return;
  const d=dist(S.pos,h.p);
  if(d>HUTR){toast(`${h.n} is about ${Math.round(d)} m away. Walk there to check in for ${W.HUTPTS} points.`);if(ADMIN.on)walkTo(h.p);return;}
  if(!LB.enabled){toast('Prize points need the online scoreboard.');return;}
  if(!S.nickLocked){toast('Join the leaderboard with a name to collect prize points.');openBoard();return;}
  if(PTS.today.includes(h.id)){toast(`You already checked in at ${h.n} today. Come back tomorrow.`);return;}
  try{const r=await LB.checkIn(h.id);PTS.balance=r.balance;sfx('coin');PTS.today.push(h.id);drawHuts();toast(`Checked in at ${h.n}: +${r.pts} points. You have ${fmt(r.balance)}. ${PTS.today.length} of ${HUTS.length} places visited today.`);}
  catch(e){const m=ptsMsg(e);if(m==='soon')toast('Take a moment to look around first. You can check in again in a few seconds.');else{if(/already/.test(m)){PTS.today.push(h.id);drawHuts();}toast(m);}}
}
async function renderPrizes(){
  const b=$('prizeBody');
  if(!LB.enabled){b.innerHTML='<p>The prize counter needs the online scoreboard.</p>';return;}
  if(!S.nickLocked){b.innerHTML='<p>Join the leaderboard with a name to start collecting prize points. Your name goes on every prize code.</p><button class="soft" id="lcJoin" style="width:100%">Choose my name</button>';return;}
  b.innerHTML='<p class="muted">Checking your points...</p>';
  try{const [bal,codes,today]=await Promise.all([LB.myPoints(),LB.myCodes(),LB.todayCheckins()]);PTS.balance=bal;PTS.codes=codes;PTS.today=today;drawHuts();}
  catch(e){b.innerHTML=`<p>Couldn't load your points: ${esc(LB.why(e))}</p>`;return;}
  const bal=PTS.balance;
  b.innerHTML=`<div class="ptsbig"><b>${fmt(bal)}</b><span>prize points, ${esc(S.nick)}</span></div>
  <p class="muted">Win animals (Common 100, Uncommon 300, Rare 1,000, times 1.5 to 5 for harder quizzes) and check in at every hut and the Bird Hide (${W.HUTPTS} each, once a day). Today: ${PTS.today.length} of ${HUTS.length} places visited.</p>
  <div class="prizes">${W.PRIZES.map(p=>{const ok=bal>=p.cost,conf=PTS.confirm===p.id;return `<div class="prize${ok?'':' lock'}">${PRIZEART[p.id]}<b>${p.n}</b><span>${fmt(p.cost)} points</span>${ok?`<button class="${conf?'next':'soft'}" data-prize="${p.id}">${conf?'Tap again to swap':'Swap for this'}</button>`:`<span class="need">${fmt(p.cost-bal)} more to go</span>`}</div>`;}).join('')}</div>
  <p class="muted">Your points belong to this phone's browser. Clearing its site data or switching phones starts you from zero, so keep playing on the same phone.</p>
  <h3 class="gh">My prize codes</h3>${PTS.codes.length?PTS.codes.map(c=>codeCard(c)).join(''):'<p class="muted">No prizes yet. Your codes will appear here.</p>'}`;
}
const PRIZEART={card:'<svg viewBox="0 0 60 48"><rect x="12" y="4" width="36" height="40" rx="4" fill="#fff" stroke="#2f8f6a" stroke-width="3"/><circle cx="30" cy="20" r="8" fill="#0fa9cc"/><path d="M18 36h24" stroke="#2f8f6a" stroke-width="3"/></svg>',notebook:'<svg viewBox="0 0 60 48"><rect x="14" y="4" width="32" height="40" rx="3" fill="#2f8f6a"/><path d="M20 4v40" stroke="#0f4a3c" stroke-width="3"/><rect x="25" y="12" width="15" height="8" rx="2" fill="#fff3c4"/></svg>',bottle:'<svg viewBox="0 0 60 48"><rect x="25" y="2" width="10" height="6" rx="2" fill="#0f4a3c"/><path d="M23 10h14v32a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4z" fill="#0fa9cc"/><path d="M23 22h14" stroke="#fff" stroke-width="2"/></svg>',plushie:'<svg viewBox="0 0 60 48"><circle cx="30" cy="28" r="15" fill="#c9861a"/><circle cx="18" cy="14" r="6" fill="#c9861a"/><circle cx="42" cy="14" r="6" fill="#c9861a"/><circle cx="25" cy="26" r="2" fill="#16302a"/><circle cx="35" cy="26" r="2" fill="#16302a"/><ellipse cx="30" cy="33" rx="5" ry="3.5" fill="#f6e7b8"/></svg>'};
const prizeName=id=>(W.PRIZES.find(p=>p.id===id)||{n:id}).n;
const kkTime=t=>new Date(Date.parse(t)+8*3600e3).toISOString().replace('T',' ').slice(0,16);
function codeCard(c){return `<div class="code${c.used_at?' used':''}"><b>${esc(c.code)}</b><span>${esc(prizeName(c.prize))} for ${esc(S.nick)}, ${kkTime(c.created_at)}</span><span class="st">${c.used_at?'Handed over '+kkTime(c.used_at):'Ready: show this to Learning Centre staff'}</span></div>`;}
async function doRedeem(id){
  if(dist(S.pos,LRN.p)>LRN.range){toast(`Walk to the ${LRN.name} to swap points for prizes.`);return;}
  if(PTS.confirm!==id){PTS.confirm=id;renderPrizes();return;}
  PTS.confirm=null;
  try{const r=await LB.redeem(id);PTS.balance=r.balance;toast(`Your ${prizeName(id).toLowerCase()} code is ready. Show it to Learning Centre staff.`);await renderPrizes();$('prizeBody').insertAdjacentHTML('afterbegin',`<div class="win small"><h2>${esc(r.code)}</h2><p><b>${esc(prizeName(id))}</b> for ${esc(r.nickname)}</p><p>Show this code to Learning Centre staff to collect your prize. It works once.</p></div>`);}
  catch(e){console.error('Redeem failed',e);toast(ptsMsg(e));renderPrizes();}
}
/* ---------- Bakau Stage: friendly 3 v 3 contest at the amphitheatre ---------- */
const STG=W.STAGE,TYPE=W.TYPE,TN2={water:'Water',mud:'Mud',air:'Air'};
/* the stage drawing: an amphitheatre with the holder's name and up to 3 animals standing on it */
function stageScene(h,small){
  const team=teamOf(h),nm=h&&h.holder_name?h.holder_name:'Wetland Warden';
  const slots=[[560,312],[465,388],[655,396]];
  const an=team.map((x,i)=>{const [cx,cy]=slots[i];return `<ellipse cx="${cx}" cy="${cy-4}" rx="58" ry="16" fill="#fff6c2" opacity=".45"/>`+A[x.species]().replace(/^<svg /,`<svg x="${cx-62}" y="${cy-104}" width="124" height="106" `);}).join('')+
    team.map((x,i)=>{const [cx,cy]=slots[i],nm2=petName(x.name);return nm2?`<rect x="${cx-nm2.length*6-10}" y="${cy+2}" width="${nm2.length*12+20}" height="26" rx="13" fill="#fff" fill-opacity=".95"/><text x="${cx}" y="${cy+21}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="17" fill="#0f4a3c">${esc(nm2)}</text>`:'';}).join('');
  const bw=Math.min(420,90+nm.length*19),tl=Math.min(bw-50,(nm.length+2)*16);
  return `<svg class="${small?'mini':'big'}" viewBox="0 0 852 536" xmlns="${NS}"><image href="world/stage-big.webp" x="0" y="0" width="852" height="536"/>${an}
  <path d="M${426-bw/2-18} 14h${bw+36}l-12 22 12 22H${426-bw/2-18}l12-22Z" fill="#0f4a3c"/><path d="M${426-bw/2} 8h${bw}v50H${426-bw/2}Z" fill="#1c7c6b" stroke="#0f4a3c" stroke-width="3"/>
  <text x="426" y="42" text-anchor="middle" font-family="Baloo 2,Nunito,sans-serif" font-weight="800" font-size="26" fill="#fff" textLength="${tl}" lengthAdjust="spacingAndGlyphs">\u{1F451} ${esc(nm)}</text></svg>`;
}
const stageIcon0=nm=>L.divIcon({className:'',iconSize:[110,84],iconAnchor:[55,70],html:`<div class="stage"><svg viewBox="0 0 90 70"><ellipse cx="45" cy="62" rx="40" ry="7" fill="#000" fill-opacity=".18"/><path d="M8 56Q45 20 82 56Z" fill="#c9a227"/><path d="M16 56Q45 30 74 56Z" fill="#f2d16b"/><path d="M26 56Q45 40 64 56Z" fill="#fff3c4"/><path d="M45 6v22" stroke="#0f4a3c" stroke-width="3"/><path d="M45 7l16 5-16 5Z" fill="#ff8a3d"/></svg><span>${esc(nm)}</span></div>`});

const LOCAL_HOLDER={holder_id:null,holder_name:'Wetland Warden',team:[{species:'purpleheron',lvl:3},{species:'fiddler',lvl:2},{species:'collaredkf',lvl:2}],since:null};
const stageIcon=h=>L.divIcon({className:'',iconSize:[136,104],iconAnchor:[68,98],html:`<div class="stage stm"><span>${STG.name}</span><img src="${WIMG('stage-icon')}" ${RETRY} alt="" class="wsp"></div>`});
const stageM=L.marker(toLL(STG.p),{icon:stageIcon(LOCAL_HOLDER),zIndexOffset:300,near:34}).addTo(map);
stageM.on('click',()=>openStage());
let stage={holder:null,cool:0,b:null,pick:[]};
const MOVES={power:{n:'Big splash',give:1.3,take:1.25},steady:{n:'Steady move',give:1,take:1},brace:{n:'Hold firm',give:.6,take:.5}};
const typeTag=id=>`<span class="ty ty-${TYPE[id]}">${TN2[TYPE[id]]}</span>`;
function teamOf(h){if(Array.isArray(h.team)&&h.team.length)return h.team.filter(x=>W.STATS[x.species]).slice(0,3);return h.species?[{species:h.species,lvl:h.lvl||1}]:[];}
function holderNow(){return S.stageLocal||LOCAL_HOLDER;}
async function loadHolder(){if(LB.enabled){try{const h=await LB.getStage();if(h)return h;}catch(e){console.error('Stage load failed',e);}}return holderNow();}
function isMine(h){return LB.enabled?!!(LB.user&&h.holder_id===LB.user.id):!!(S.stageLocal&&S.stageLocal.mine);}
function heldFor(h){if(!h.since)return '';const m=Math.floor((Date.now()-Date.parse(h.since))/6e4);if(!(m>=0))return '';return m<60?`${m} min`:`${Math.floor(m/60)} h ${m%60} min`;}
const tierC=sp=>'t-'+String(sp.tier).toLowerCase().replace(/[^a-z]+/g,'-');
const statBox=st=>`<span class="pkst"><i><small>Atk</small>${st.atk}</i><i><small>Def</small>${st.def}</i><i><small>Energy</small>${st.hp}</i></span>`;
function teamRow(team,label,mine){return `<div class="team"><b>${esc(label)}</b><div class="tm">${team.map((x,i)=>{const st=W.statFor(x.species,x.lvl),nm=petName(x.name)||(mine?nickOf(x.species):''),sp=byId[x.species];return `<div class="tmi ${tierC(sp)}" style="--p:${WG_PLATE[x.species]}"><span class="ord">${i+1}</span><span class="pkart">${WG_PIC(x.species,x.lvl)}</span><b class="pkn">${nm?esc(nm):sp.n}</b><span class="pks">${nm?sp.n:sp.g}</span><span class="pkl">Lv ${x.lvl} ${typeTag(x.species)}</span>${statBox(st)}</div>`;}).join('')}</div></div>`;}
function refreshStageLabel(h){stageM.setIcon(stageIcon(h||LOCAL_HOLDER));}
async function claim(ids){
  const team=ids.map(id=>{const t={species:id,lvl:S.found[id].lvl||1},n=nickOf(id);if(n)t.name=n;return t;}),row={holder_name:S.nick||'Ranger',team};
  if(LB.enabled){
    if(!S.nickLocked){stage.why='join the leaderboard with a name first, so others can see who holds the stage';return false;}
    try{await LB.claimStage(row);const h=await LB.getStage();if(!h||h.holder_id!==LB.user.id){stage.why='the online stage did not change. The 3 v 3 lines may still need running in Supabase';return false;}stage.holder=h;}
    catch(e){console.error('Stage claim failed',e);stage.why=LB.why(e);return false;}}
  else{S.stageLocal={...row,holder_id:null,mine:true,since:new Date().toISOString()};save();}
  return true;
}
/* ---------- events ---------- */
function trySign(key){const s=runtime.signs.find(x=>x.key===key);if(!s||!onSite())return;if(dist(s.p,S.pos)<=RANGE)openCam(s);else if(s.ev){const d=Math.round(dist(s.p,S.pos));toast(`It\u2019s ${d} m away. ${!ADMIN.on?'Walk along the boardwalk to reach it.':'Your ranger is heading there now.'}`);if(ADMIN.on)walkTo(s.p);}else toast('It slipped out of your circle. Walk a little closer.');}
map.on('click',ev=>{if(map.ranger&&!runtime.walking&&dist(toM(ev.latlng.lat,ev.latlng.lng),S.pos)<5){map.ranger.jump();return;}const hit=map.pick&&ev.x!=null?map.pick(ev.x,ev.y,!ADMIN.on):null,tp=toM(ev.latlng.lat,ev.latlng.lng);if(hit&&hit.n!=='walk'&&!(ADMIN.on&&hit.h<1.5&&snap(tp).d<2.6)){if(hit.n==='stage'){openStage();return;}if(hit.n==='lc'){openLearn();return;}tryHut(HUTS.slice().sort((a,b)=>dist(a.p,[hit.x,hit.y])-dist(b.p,[hit.x,hit.y]))[0]);return;}if(!ADMIN.on){if(!runtime.fix){gpsGate();return;}toast('GPS is on, so walk to move your ranger.');return;}const p=toM(ev.latlng.lat,ev.latlng.lng),s=snap(p);if(s.d>60)toast('Rangers stay on the boardwalk, so yours walks to the nearest point on it.');walkTo(p);});
$('recenter').addEventListener('click',()=>{const out=map.toggleZoom();$('recenter').setAttribute('aria-label',out?'Zoom in':'Zoom out');$('recenter').classList.toggle('on',out);});
$('openStage').addEventListener('click',()=>openStage());
$('strip').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.id==='seeAll'){runtime.showAll=!runtime.showAll;lastTrack='';panel();return;}if(b.dataset.k)trySign(b.dataset.k);});
function resetSigns(){runtime.signs=runtime.signs.filter(s=>s.sp==='bruguiera');save();chips();for(let i=0;i<MAXLIVE;i++)spawn();drawDynamic();panel();}
$('times').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.time=b.dataset.time;resetSigns();});
$('tides').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.tide=b.dataset.tide;resetSigns();});
$('leave').addEventListener('click',closeCam);
$('voiceBtn').addEventListener('click',()=>{hush();if(!voiceOn()){S.voice=true;S.vmode='chat';}else if(!readMode()&&VOICE.ok)S.vmode='read';else S.voice=false;save();voiceUI();toast(!voiceOn()?'Animal sounds are off.':readMode()?'Animals now read their questions aloud.':'Animals now chatter in their own fun voices.');if(voiceOn())say(VOICE.last);});
$('bubble').addEventListener('click',()=>{if(!(VOICE.ok||AC))return;if(!voiceOn()){S.voice=true;save();voiceUI();}hush();say(VOICE.last);});
$('openGuide').addEventListener('click',()=>openGuide());
$('closeGuide').addEventListener('click',()=>$('guide').classList.remove('on'));
function openRanger(){renderRanger();$('ranger').classList.add('on');$('closeRanger').focus();}
$('openRanger').addEventListener('click',openRanger);$('rankpill').addEventListener('click',openRanger);
$('closeRanger').addEventListener('click',()=>$('ranger').classList.remove('on'));
function openBoard(){$('ranger').classList.remove('on');renderLB();$('board').classList.add('on');$('closeBoard').focus();}
$('openBoard').addEventListener('click',openBoard);$('toBoard').addEventListener('click',openBoard);$('closeBoard').addEventListener('click',()=>$('board').classList.remove('on'));
$('detail').addEventListener('click',ev=>{const b=ev.target.closest('[data-name]');if(b)saveName(b.dataset.name,'guide');});
$('auGo').addEventListener('click',authSubmit);$('auPw').addEventListener('keydown',ev=>{if(ev.key==='Enter'&&AUTH.mode==='login')authSubmit();});
$('auSwitch').addEventListener('click',()=>authShow(AUTH.mode==='new'||AUTH.mode==='code'?'login':'new'));$('auCodeBtn').addEventListener('click',()=>authShow('code'));$('auRetry').addEventListener('click',()=>authCheck());
$('board').addEventListener('click',ev=>{const r=ev.target.closest('[data-pid]');if(r)openProfile(r.dataset.pid);});
$('closeProfile').addEventListener('click',()=>$('profile').classList.remove('on'));
$('shareMe').addEventListener('change',ev=>{S.share=ev.target.checked;save();peersShare(true);toast(S.share?'Other rangers can see you on the map.':'You\u2019re hidden from other rangers.');});
$('logOut').addEventListener('click',async()=>{try{if(PEERS.ch)PEERS.ch.untrack();}catch(e){}try{await LB.signOut();}catch(e){}S.nickLocked=false;S.nick='';save();location.reload();});
$('giftBtn').addEventListener('click',()=>{const v=$('giftCode').value;if(!v.trim()){toast('Type or paste a gift code first.');return;}const t=v.trim();if(!GIFTS[t]){const k=t.toUpperCase().replace(/[\s-]+/g,'').replace(/^PACK/,'');if(/^[A-Z0-9]{8}$/.test(k)){claimPack('PACK-'+k);$('giftCode').value='';return;}}claimGift(t,true);$('giftCode').value='';});
$('glist').addEventListener('click',ev=>{const b=ev.target.closest('[data-sp]');if(!b)return;if(S.found[b.dataset.sp])showDetail(b.dataset.sp);else toast('Not found yet. Its card shows where to look.');});
$('gps').addEventListener('click',()=>{if(runtime.manual){runtime.manual=false;runtime.walking=null;try{navigator.geolocation.clearWatch(runtime.gps);}catch(e){}runtime.gps=null;}useGPS();});
$('evAdminBtn').addEventListener('click',()=>{$('ranger').classList.remove('on');evAdminOpen();});
$('evAdmin').addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.id==='closeEvAdmin')$('evAdmin').classList.remove('on');else if(b.id==='eaGo')evAdminRelease();else if(b.id==='eaCancel')evAdminEdit(null);else if(b.dataset.edit){evAdminEdit(b.dataset.edit);if($('eaSp').scrollIntoView)$('eaSp').scrollIntoView({block:'center'});}
  else if(b.dataset.end){b.disabled=true;try{await LB.endEvent(b.dataset.end);await loadEvents();evTick(Date.now());toast('Done. It\u2019s gone from the map for everyone.');}catch(e){toast('Couldn\u2019t end it: '+LB.why(e));b.disabled=false;}}});
$('eaQn').addEventListener('input',()=>{$('eaPass').max=$('eaQn').value;if(+$('eaPass').value>+$('eaQn').value)$('eaPass').value=$('eaQn').value;});
$('ggGo').addEventListener('click',()=>{runtime.gps!=null&&navigator.geolocation&&navigator.geolocation.clearWatch(runtime.gps);runtime.gps=null;useGPS();if(runtime.gps!=null)gpsGate('wait');});
$('openLearn').addEventListener('click',openLearn);
$('goLearn').addEventListener('click',goLearn);$('closeLc').addEventListener('click',()=>{PTS.confirm=null;$('lc').classList.remove('on');});
$('prizeBody').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.prize)doRedeem(b.dataset.prize);else if(b.id==='lcJoin'){$('lc').classList.remove('on');openBoard();}});
$('stageBody').addEventListener('click',ev=>{if(ev.target.id==='duStart'){$('arena').classList.remove('on');DU.id?duelShow():duelOpen();return;}const p=ev.target.closest('[data-pk]');if(p){togglePick(p.dataset.pk);return;}if(ev.target.id==='goTeam'){goTeam();return;}const m=ev.target.closest('[data-mv]');if(ev.target.id==='stageDone')openStage();});
$('closeArena').addEventListener('click',()=>$('arena').classList.remove('on'));

addEventListener('keydown',ev=>{if(ev.key==='Escape'){if($('cam').classList.contains('on'))closeCam();else{$('guide').classList.remove('on');$('board').classList.remove('on');$('arena').classList.remove('on');$('ranger').classList.remove('on');}}});
/* ---------- other rangers on the map, shared live through Supabase presence ---------- */
/* only signed-in players inside the wetland are shared, and anyone can turn it off on the ranger card */
const PEERS={ch:null,key:null,tracked:false,last:null,lastT:0,markers:new Map(),met:new Set()};
function peersStart(){if(!LB.enabled||!LB.client||PEERS.started)return;PEERS.started=true;
  try{PEERS.key=(LB.user&&LB.user.id)||('p'+Math.random().toString(36).slice(2));
    const ch=LB.client.channel('wetland-rangers',{config:{presence:{key:PEERS.key}}});
    ch.on('presence',{event:'sync'},()=>{try{peersDraw(ch.presenceState());}catch(e){}});
    ch.on('broadcast',{event:'trade'},m=>{try{trMsg(m&&m.payload);}catch(e){console.warn('Trade message skipped',e);}});
    ch.on('broadcast',{event:'duel'},m=>{try{const p=m&&m.payload;if(p&&p.to===PEERS.key)duelInbox(true);}catch(e){}});
    ch.subscribe(st=>{PEERS.st=st;if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){PEERS.ch=null;PEERS.started=false;clearTimeout(PEERS.re);PEERS.re=setTimeout(()=>{try{LB.client.removeChannel(ch);}catch(e){}peersStart();},6000);}if(st==='SUBSCRIBED'){PEERS.ch=ch;peersShare(true);}});}catch(e){console.error('Live rangers failed',e);}}
function sharingOn(){return !BAN.on&&S.share!==false&&S.nickLocked&&!!S.nick&&!LB.isAnon()&&inArea(S.pos);}
function peersShare(force){const ch=PEERS.ch;if(!ch)return;
  if(!sharingOn()){if(PEERS.tracked){try{ch.untrack();}catch(e){}PEERS.tracked=false;PEERS.last=null;}return;}
  const now=Date.now(),moved=!PEERS.last||dist(PEERS.last,S.pos)>=3;
  if(!force&&((!moved&&now-PEERS.lastT<25000)||now-PEERS.lastT<2500))return;
  PEERS.last=S.pos.slice();PEERS.lastT=now;PEERS.tracked=true;
  try{ch.track({n:String(S.nick).slice(0,24),x:Math.round(S.pos[0]*10)/10,y:Math.round(S.pos[1]*10)/10,t:now});}catch(e){}}
const peerIcon=n=>L.divIcon({className:'',iconSize:[56,86],iconAnchor:[28,82],html:`<div class="peer" title="${esc(n)}"><span class="pn">${esc(n)}</span><div class="pav">${AVATAR}</div></div>`});
function peersDraw(state){const seen=new Set();
  for(const [k,arr] of Object.entries(state||{})){if(k===PEERS.key||!Array.isArray(arr)||!arr.length)continue;const p=arr[arr.length-1];
    if(!p||typeof p.x!=='number'||typeof p.y!=='number')continue;const m=[p.x,p.y];if(!inArea(m))continue;seen.add(k);
    const n=String(p.n||'Ranger').slice(0,24);let mk=PEERS.markers.get(k);
    if(!mk){mk=L.marker(toLL(m),{zIndexOffset:900,icon:peerIcon(n)}).on('click',()=>openProfile(k)).addTo(map);mk._n=n;PEERS.markers.set(k,mk);
      if(!PEERS.met.has(k)){PEERS.met.add(k);toast(`${n} is on the boardwalk too. Tap them to see their profile.`);}}
    else{if(mk._n!==n){mk.setIcon(peerIcon(n));mk._n=n;}}
    mk._p=m;}
  for(const [k,mk] of PEERS.markers)if(!seen.has(k)){mk.remove();PEERS.markers.delete(k);}
  const c=$('peerCount');if(c)c.textContent=seen.size?`${seen.size} other ranger${seen.size>1?'s':''} on the map right now.`:(peerWhy()||'No other rangers on the map right now.');peersSpread();peersPill();}
/* ---------- player profiles: game info only ---------- */
function myProfile(){const f={};for(const [id,v] of Object.entries(S.found))if(byId[id])f[id]=[v.lvl||1,v.stars||2,v.name?String(v.name).slice(0,16):''];
  let team=[];try{const h=holderNow();if(h&&LB.user&&h.holder_id===LB.user.id)team=(h.team||[]).map(t=>[t.species,t.lvl||1]);}catch(e){}
  return {f,b:BADGES.filter(b=>W.badgeEarned(b,S)).map(b=>b.id),w:Math.round(S.walked||0),q:S.photos||0,team,t:Date.now()};}
let profT=0;function saveProfileSoon(){if(!LB.enabled||!S.nickLocked)return;clearTimeout(profT);profT=setTimeout(()=>{LB.saveProfile(myProfile()).catch(e=>console.warn('Profile save skipped',LB.why(e)));},1500);}
async function openProfile(id){const o=$('profile');if(!o)return;$('pfBody').innerHTML='<p class="muted">Loading the profile\u2026</p>';o.classList.add('on');
  try{const r=await LB.getProfile(id);if(!r){$('pfBody').innerHTML='<p class="muted">This ranger hasn\u2019t joined the leaderboard yet.</p>';return;}
    const pr=r.profile||{},f=pr.f||{},ids=SP.filter(s=>f[s.id]).map(s=>s.id),fresh=!pr.t;$('pfTitle').textContent=r.nickname;
    const canTrade=!fresh&&PEERS.markers.has(id)&&id!==PEERS.key&&sharingOn();
    $('pfBody').innerHTML=`<div class="pfhead"><div class="hav">${AVATAR}</div><div><b>${esc(r.rank)}</b><span>${esc(r.score)} points \u00b7 ${esc(r.species)} animals</span></div></div>${canTrade?`<div class="sec"><button class="next" id="pfTrade">${peerNear(id)?'Trade an animal':`Walk within ${TR.near} m to trade`}</button></div>`:''}
      ${pr.team&&pr.team.length?`<div class="sec"><h3>Bakau Stage team</h3><div class="pfteam">${pr.team.map(([sp,l])=>byId[sp]?`<span>${esc(byId[sp].n)} Lv ${esc(l)}</span>`:'').join('')}</div></div>`:''}
      ${fresh?`<div class="sec"><p class="muted">${esc(r.nickname)} hasn\u2019t played since profiles were added, so their field guide and badges will show here after their next game.</p></div>`:''}<div class="sec"${fresh?' hidden':''}><h3>Field guide</h3>${ids.length?`<div class="pfgrid">${ids.map(id=>{const [l,st,nm]=f[id];return `<div class="pfc t-${String(byId[id].tier).toLowerCase().replace(/ /g,'-')}"><div class="pfa">${A[id]?A[id]():''}</div><b>${esc(nm||byId[id].n)}</b><span>Lv ${esc(l)}</span></div>`;}).join('')}</div>`:'<p class="muted">No animals shared yet.</p>'}</div>
      <div class="sec"${fresh?' hidden':''}><h3>Badges</h3><p class="muted">${(pr.b||[]).length} earned \u00b7 ${esc(pr.q||0)} quizzes passed \u00b7 ${esc(pr.w||0)} m walked</p></div>`;
    if(ADMIN.on&&id!==PEERS.key&&(!LB.user||id!==LB.user.id)){const sec=document.createElement('div');sec.className='sec adminbox';sec.innerHTML='<h3>Admin</h3><p class="muted" id="pfBan">Checking ban status\u2026</p><button class="ghost" id="pfBanBtn" hidden></button><button class="ghost" id="pfReset">Reset login</button><p class="muted" id="pfResetMsg"></p><button class="ghost" id="pfPack">Make a gift pack of their animals</button><p class="muted" id="pfPackMsg"></p><button class="ghost danger" id="pfDel">Delete this ranger</button><p class="muted" id="pfDelMsg"></p>';$('pfBody').appendChild(sec);
      const show=st=>{$('pfBan').textContent=st?`Banned: ${st.reason||'no reason given'}.`:'Not banned.';const b=$('pfBanBtn');b.hidden=false;b.textContent=st?'Lift ban':'Ban this ranger';b.dataset.arm='';
        b.onclick=async()=>{if(!st&&!b.dataset.arm){b.dataset.arm='1';b.textContent='Tap again to ban '+r.nickname;return;}b.disabled=true;try{if(st)await LB.unban(id);else await LB.ban(id,'Banned by an admin');show(await LB.banStatus(id));toast(st?`Lifted the ban on ${r.nickname}.`:`${r.nickname} is banned.`);}catch(e){toast('Couldn\u2019t change the ban: '+LB.why(e));}b.disabled=false;};};
      {const rb=$('pfReset');rb.onclick=async()=>{if(!rb.dataset.arm){rb.dataset.arm='1';rb.textContent='Tap again to reset '+r.nickname+'\u2019s login';$('pfResetMsg').textContent='Their old password will stop working and they\u2019ll be logged out. Their name, animals and points stay.';return;}
        rb.disabled=true;try{const code=await LB.resetLogin(id);$('pfResetMsg').innerHTML=`Reset code for ${esc(r.nickname)}: <b class="rcode">${esc(code)}</b><br>Give it to them in person. On the login screen they tap Got a reset code and choose their own new password. It works once, for 24 hours.`;rb.textContent='Make a new reset code';}
        catch(e){const m=LB.why(e);$('pfResetMsg').innerHTML=`<b class="rerr">Couldn\u2019t reset the login.</b> ${/could not find the function|reset_login/i.test(m)?'Run supabase-admin.sql in Supabase first, then try again.':esc(m)}`;rb.textContent='Reset login';}rb.dataset.arm='';rb.disabled=false;};}
      {const pb=$('pfPack');pb.onclick=async()=>{pb.disabled=true;try{const g=await LB.makeGiftPack(id);const a=(g&&g.animals)||{},ids=Object.keys(a).filter(k=>byId[k]);
          if(!g||!g.code||!ids.length)$('pfPackMsg').textContent=`Supabase has no record of ${r.nickname}\u2019s animals, in their cloud save or their profile, so there\u2019s nothing to put in a pack.`;
          else $('pfPackMsg').innerHTML=`Gift pack for ${esc(r.nickname)}: <b class="rcode">${esc(g.code)}</b><br>${ids.length} animal${ids.length>1?'s':''}: ${ids.map(k=>`${esc(byId[k].n)} Lv ${a[k]|0}`).join(', ')}.<br>Any ranger can type it in Gift code on their ranger card while logged in and get these animals, once each, for 30 days.`;}
        catch(e){const m=LB.why(e);$('pfPackMsg').innerHTML=`<b class="rerr">Couldn\u2019t make the gift pack.</b> ${/could not find the function/i.test(m)?'Run supabase-admin.sql in Supabase first, then try again.':esc(m)}`;}pb.disabled=false;};}
      {const db=$('pfDel');db.onclick=async()=>{if(!db.dataset.arm){db.dataset.arm='1';db.textContent='Tap again to delete '+r.nickname+' for good';$('pfDelMsg').textContent='This removes their name, profile, login and points, and can\u2019t be undone. Their animals are kept in a gift pack code first.';return;}
        db.disabled=true;try{const g=await LB.deleteRanger(id);const a=(g&&g.animals)||{},ids=Object.keys(a).filter(k=>byId[k]);
          $('pfBody').innerHTML=`<div class="sec"><h3>${esc(r.nickname)} is deleted</h3>${g&&g.code&&ids.length?`<p>Their animals are saved in this gift pack: <b class="rcode">${esc(g.code)}</b></p><p class="muted">${ids.length} animal${ids.length>1?'s':''}: ${ids.map(k=>`${esc(byId[k].n)} Lv ${a[k]|0}`).join(', ')}.</p><p class="muted">Write the code down now, because it won\u2019t be shown again. Any ranger can type it in Gift code on their ranger card to get these animals, once each, for 30 days. They need to be logged in.</p>`:'<p class="muted">Supabase had no record of their animals, so there was nothing to keep in a gift pack.</p>'}</div>`;
          try{const mk=PEERS.markers.get(id);if(mk){mk.remove();PEERS.markers.delete(id);}}catch(e){}try{if($('board').classList.contains('on'))renderLB();}catch(e){}}
        catch(e){const m=LB.why(e);$('pfDelMsg').innerHTML=`<b class="rerr">Couldn\u2019t delete this ranger.</b> ${/could not find the function/i.test(m)?'Run supabase-admin.sql in Supabase first, then try again.':esc(m)}`;db.textContent='Delete this ranger';db.dataset.arm='';db.disabled=false;}};}
      LB.banStatus(id).then(show).catch(e=>{$('pfBan').textContent='Couldn\u2019t check the ban: '+LB.why(e);});}
    const tb=$('pfTrade');if(tb)tb.onclick=()=>{if(!peerNear(id)){toast(`Stand within ${TR.near} m of ${r.nickname} to trade.`);return;}$('profile').classList.remove('on');openTrade(id,r.nickname,f);};}
  catch(e){$('pfBody').innerHTML=`<p class="muted">Couldn\u2019t load this profile: ${esc(LB.why(e))}</p>`;}}
/* ---------- logins: everyone signs in before playing ---------- */
const AUTH={mode:'login'};
function authShow(mode,msg){AUTH.mode=mode;const o=$('auth');if(!o)return;o.classList.add('on');document.body.classList.add('locked');
  const named=S.nickLocked&&S.nick;$('auErr').textContent=msg||'';
  $('auTitle').textContent=mode==='code'?'Choose a new password':mode==='make'?'Make your login':mode==='new'?'Create your ranger':mode==='down'?'Can\u2019t reach the login':'Log in to play';
  $('auText').textContent=mode==='code'?'Type your ranger name, the reset code you were given at the Learning Centre, and a new password you\u2019ll remember.':mode==='make'?`You already play as ${S.nick}. Choose a password to keep your name, animals and points safe.`:mode==='new'?'Pick a ranger name for the leaderboard and a password you\u2019ll remember.':mode==='down'?'The game needs a connection to log you in. Check your internet and try again.':'Welcome back, ranger! Type your ranger name and password.';
  $('auName').value=mode==='make'?S.nick:($('auName').value||'');$('auName').readOnly=mode==='make';
  $('auForm').hidden=mode==='down';$('auPw2Row').hidden=mode==='login';$('auSwitch').hidden=mode==='make'||mode==='down';$('auRetry').hidden=mode!=='down';
  $('auCodeRow').hidden=mode!=='code';$('auPwLab').textContent=mode==='login'?'Password':'New password';$('auCodeBtn').hidden=mode!=='login';
  $('auGo').textContent=mode==='code'?'Save my new password':mode==='make'?'Save my login':mode==='new'?'Create my ranger':'Log in';
  $('auSwitch').textContent=mode==='new'||mode==='code'?'Back to log in':'New here? Create a ranger';}
function authDone(){$('auth').classList.remove('on');document.body.classList.remove('locked');adminCheck().then(banCheck).then(()=>{if(!ADMIN.on&&!BAN.on&&!runtime.fix)gpsGate();});cloudSync().then(()=>{saveProfileSoon();try{renderRanger();}catch(e){}});rankUI();peersStart();loadPoints();try{renderRanger();}catch(e){}}
async function authCheck(){if(!LB.enabled){return;}
  try{await LB.init();}catch(e){authShow('down');return;}
  let me=null;try{me=await LB.me();}catch(e){}
  if(me&&me.nickname){if(me.nickname!==S.nick||!S.nickLocked){S.nick=me.nickname;S.nickLocked=true;save();}}
  if(!LB.isAnon()){authDone();return;}
  authShow(me&&me.nickname?'make':'login');}
async function authSubmit(){const name=LB.validName($('auName').value),pw=$('auPw').value,pw2=$('auPw2').value,m=AUTH.mode;
  if(!name){$('auErr').textContent='Ranger names are 3 to 16 letters, numbers, spaces or underscores.';return;}
  if(pw.length<6){$('auErr').textContent='Please use a password of at least 6 characters.';return;}
  if(m!=='login'&&pw!==pw2){$('auErr').textContent='The two passwords don\u2019t match.';return;}
  if(m==='code'&&!/^[A-Za-z0-9]{6,12}$/.test($('auCode').value.trim())){$('auErr').textContent='Type the reset code exactly as you were given it.';return;}
  $('auGo').disabled=true;$('auErr').textContent='';
  try{if(m==='code'){const ok=await LB.useResetCode(name,$('auCode').value,pw);if(!ok){$('auErr').textContent='That name and reset code don\u2019t match, or the code has ended. Ask at the Learning Centre for a new one.';$('auGo').disabled=false;return;}
      await LB.signIn(name,pw);$('auCode').value='';let me=null;try{me=await LB.me();}catch(e){}if(me&&me.nickname){S.nick=me.nickname;S.nickLocked=true;save();}toast(`Your new password is saved. Welcome back, ${S.nick||name}!`);}
    else if(m==='login'){await LB.signIn(name,pw);let me=null;try{me=await LB.me();}catch(e){}if(me&&me.nickname){S.nick=me.nickname;S.nickLocked=true;save();}toast(`Welcome back, ${S.nick||name}!`);}
    else if(m==='new'){if(!S.nickLocked){try{await LB.join({...myRow(),nickname:name});}catch(e){if(LB.taken(e)){$('auErr').textContent='That ranger name is taken. Try another, or log in if it\u2019s yours.';$('auGo').disabled=false;return;}throw e;}S.nick=name;S.nickLocked=true;save();}
      await LB.makeLogin(S.nick,pw);toast(`Welcome to Wetland Go, ${S.nick}!`);}
    else{await LB.makeLogin(S.nick,pw);toast('Your login is saved. Use your ranger name and this password next time.');}
    $('auPw').value=$('auPw2').value='';authDone();}
  catch(e){$('auErr').textContent=LB.authWhy(e);}
  $('auGo').disabled=false;}
/* ---------- cloud saving: the field guide and progress follow the player's login ---------- */
const CLOUD={ready:false,t:0,busy:false};
const GAMEKEYS=['found','photos','walked','perfect','gifts','evWon','evTries','pend','stageWins','gone','trades','bag','bt','tk'];
function cloudData(){const d={};for(const k of GAMEKEYS)if(S[k]!==undefined)d[k]=S[k];d.at=Date.now();return d;}
function mergeGame(c){if(!c||typeof c!=='object')return;
  const f=S.found||(S.found={});for(const [id,v] of Object.entries(c.found||{})){if(!byId[id]||!v)continue;const m=f[id];
    f[id]=m?{...v,...m,lvl:Math.max(m.lvl||1,v.lvl||1),stars:Math.max(m.stars||0,v.stars||0),n:Math.max(m.n||0,v.n||0),t:Math.min(m.t||Infinity,v.t||Infinity),at:Math.max(m.at||0,v.at||0)||undefined,name:m.name||v.name,u:Math.max(v.u||0,m.u||0),...(o=>({xp:((v.lvl||1)===(m.lvl||1)?o:(v.lvl||1)>(m.lvl||1)?v:m).xp||0,ex:o.ex||0}))(Math.max(v.u||0,v.at||0)>Math.max(m.u||0,m.at||0)?v:m)}:{...v};}
  mergeGrow(c);
  /* an animal traded away stays gone, unless it was won or traded back in later */
  if(c.gone&&typeof c.gone==='object'){S.gone=S.gone||{};for(const [id,t] of Object.entries(c.gone))if(typeof t==='number')S.gone[id]=Math.max(S.gone[id]||0,t);}
  for(const [id,t] of Object.entries(S.gone||{})){const e=f[id];if(e&&(e.at||e.t||0)<t)delete f[id];}
  for(const k of ['photos','walked','perfect','stageWins','trades'])if(typeof c[k]==='number')S[k]=Math.max(S[k]||0,c[k]);
  for(const k of ['gifts'])if(Array.isArray(c[k]))S[k]=[...new Set([...(S[k]||[]),...c[k]])];
  for(const k of ['evWon','evTries'])if(c[k]&&typeof c[k]==='object')S[k]={...c[k],...(S[k]||{})};}
async function cloudSync(){if(!LB.enabled||!LB.user)return;const uid=LB.user.id;
  if(S.owner&&S.owner!==uid){for(const k of GAMEKEYS)delete S[k];S.found={};S.photos=0;S.walked=0;}
  try{const r=await LB.loadSave();if(r&&r.data)mergeGame(r.data);S.owner=uid;CLOUD.ready=true;
    try{localStorage.setItem('bakau-spotter-gps',JSON.stringify(S));}catch(e){}await LB.putSave(cloudData());
    try{rankUI();panel();}catch(e){}}
  catch(e){console.warn('Cloud save unavailable',LB.why(e));S.owner=uid;CLOUD.ready=false;}}
function cloudSoon(){if(!CLOUD.ready)return;clearTimeout(CLOUD.t);CLOUD.t=setTimeout(()=>{LB.putSave(cloudData()).catch(e=>console.warn('Cloud save failed',LB.why(e)));},4000);}
/* ---------- GPS gate: the game plays only with GPS on (admins can move without it) ---------- */
const ADMIN={on:false};
async function adminCheck(){ADMIN.on=false;try{if(LB.enabled&&LB.user&&!LB.isAnon())ADMIN.on=await LB.isAdmin();}catch(e){ADMIN.on=false;}
  document.body.classList.toggle('admin',ADMIN.on);if(ADMIN.on){gpsGateOff();toast('Admin mode is on. Tap the map to move your ranger anywhere on the boardwalk.');}setMode();}
function gpsGate(why){if(ADMIN.on||BAN.on)return;const g=$('gpsgate');if(!g)return;
  if(!why&&runtime.gps==null){try{navigator.permissions&&navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted')useGPS();}).catch(()=>{});}catch(e){}}
  const txt={none:'This browser can\u2019t share your location. Open Wetland Go on a phone with GPS to play.',denied:'Location is blocked for this site. Allow location for Wetland Go in your browser or phone settings, then tap Try again.',nofix:'Your phone couldn\u2019t find a GPS signal yet. Step into open sky and tap Try again.',wait:'Looking for your GPS signal\u2026'};
  $('ggText').textContent=txt[why]||(runtime.gps!=null?txt.wait:'Wetland Go follows your real steps on the boardwalk, so it needs your location. Tap below and allow location when your phone asks.');
  $('ggGo').textContent=why==='denied'||why==='nofix'?'Try again':'Turn on GPS';$('ggGo').hidden=why==='none'||why==='wait'||(runtime.gps!=null&&!why);
  g.classList.add('on');document.body.classList.add('locked');}
/* bans live in Supabase; a banned ranger sees this screen and the database refuses their saves and points */
const BAN={on:false,jumps:[]};
async function banCheck(){if(ADMIN.on||!LB.enabled||!LB.user||LB.isAnon())return;try{BAN.on=await LB.isBanned();}catch(e){BAN.on=false;}if(BAN.on)banShow();}
function banShow(){const g=$('gpsgate');if(!g)return;CLOUD.ready=false;$('ggTitle').textContent='This ranger is banned';
  $('ggText').textContent='This ranger was banned for moving around the map without real GPS. If you think this is a mistake, ask at the Learning Centre.';$('ggGo').hidden=true;
  g.classList.add('on');document.body.classList.add('locked');try{if(PEERS.ch&&PEERS.tracked){PEERS.ch.untrack();PEERS.tracked=false;}}catch(e){}}
/* fake GPS apps make the ranger jump across the wetland. Three big jumps in ten minutes with a good signal is a ban (after a warning) */
function jumpCheck(prev,m,acc){if(ADMIN.on||BAN.on||!prev||!runtime.lastFixT)return;const dt=(Date.now()-runtime.lastFixT)/1000,d=dist(prev,m);
  if(acc>20||(runtime.lastAcc||99)>20||d<100||d/Math.max(dt,0.5)<30)return;
  const now=Date.now();BAN.jumps=BAN.jumps.filter(t=>now-t<600e3);BAN.jumps.push(now);
  if(BAN.jumps.length===1)toast('Your location just jumped across the wetland. If a fake location app is on, turn it off, or this ranger will be banned.');
  if(BAN.jumps.length>=3&&LB.enabled&&!LB.isAnon())LB.reportNoGps('location jumped '+Math.round(d)+' m in '+dt.toFixed(1)+' s').then(ok=>{if(ok){BAN.on=true;banShow();}}).catch(e=>console.warn('Ban report failed',LB.why(e)));}
/* play only counts while GPS has you inside the wetland, so nobody plays from a saved spot at home */
function onSite(){if(BAN.on){banShow();return false;}if(ADMIN.on||runtime.fix)return true;if(runtime.gps!=null&&runtime.awayT){toast('Come to the wetland to play. GPS shows you’re outside it right now.');return false;}gpsGate();return false;}
function gpsGateOff(){if(BAN.on)return;const g=$('gpsgate');if(g&&g.classList.contains('on')){g.classList.remove('on');if(!($('auth')&&$('auth').classList.contains('on')))document.body.classList.remove('locked');}}
/* ---------- trading: two rangers standing within 20 m swap one animal each ---------- */
const TR={out:null,inc:null,near:20,pick:{}};
function peerNear(id){const mk=PEERS.markers.get(id);return !!(mk&&mk._p&&dist(mk._p,S.pos)<=TR.near);}
function onStage(id){try{return !!(stage.holder&&isMine(stage.holder)&&teamOf(stage.holder).some(x=>x.species===id));}catch(e){return false;}}
function tradeable(id){return !!(S.found[id]&&byId[id]&&byId[id].z[0]!=='fixed'&&!onStage(id));}
function trSend(p){if(!PEERS.ch)return false;try{PEERS.ch.send({type:'broadcast',event:'trade',payload:{...p,from:PEERS.key,fn:String(S.nick||'Ranger').slice(0,24)}});return true;}catch(e){return false;}}
const okLvl=l=>Math.max(1,Math.min(15,(l|0)||1));
function trCard(sp,lvl,label){return `<div class="trc t-${String(byId[sp].tier).toLowerCase().replace(/[^a-z]+/g,'-')}"><span>${label}</span><div class="pfa">${WG_PIC(sp,lvl)}</div><b>${esc(byId[sp].n)}</b><span>Lv ${okLvl(lvl)} \u00b7 ${esc(byId[sp].tier)}</span></div>`;}
function trShow(html){$('trBody').innerHTML=html;$('trade').classList.add('on');}
function trClose(){$('trade').classList.remove('on');}
const TRWARN='<p class="trwarn">A trade is a real swap. The animal you give leaves your field guide, and theirs joins it at its level. Prize points don\u2019t change.</p>';
function openTrade(pid,pname,theirF){if(!peerNear(pid)){toast(`Stand within ${TR.near} m of ${pname} to trade.`);return;}if(TR.out||TR.inc){toast('Finish the trade you have open first.');return;}
  TR.pick={pid,pname,theirF,give:null,get:null};$('trTitle').textContent=`Trade with ${pname}`;
  const mine=SP.filter(s=>tradeable(s.id)),theirs=SP.filter(s=>theirF[s.id]&&s.z[0]!=='fixed');
  const chip=(s,l,k)=>`<button class="trpick ${tierC(s)}" style="--p:${WG_PLATE[s.id]}" data-${k}="${s.id}">${WG_PIC(s.id,l)}<b>${esc(s.n)}</b><span>Lv ${okLvl(l)}</span></button>`;
  trShow(`${TRWARN}<h3>You give</h3>${mine.length?`<div class="trgrid">${mine.map(s=>chip(s,S.found[s.id].lvl,'give')).join('')}</div>`:'<p class="muted">You have no animals you can trade yet. Animals defending the Bakau Stage stay put.</p>'}
    <h3>You get from ${esc(pname)}</h3>${theirs.length?`<div class="trgrid">${theirs.map(s=>chip(s,theirF[s.id][0],'get')).join('')}</div>`:`<p class="muted">${esc(pname)} has no animals to trade yet.</p>`}
    <p class="muted" id="trSum">Pick one animal on each side.</p><button class="next" id="trSend" disabled>Send trade offer</button>`);}
function trPicked(){const p=TR.pick;$('trSend').disabled=!(p.give&&p.get);
  $('trSum').textContent=p.give&&p.get?`You give your ${byId[p.give].n.toLowerCase()} and get ${p.pname}\u2019s ${byId[p.get].n.toLowerCase()}${S.found[p.get]?'. You already have one, so you keep the higher level':''}.`:'Pick one animal on each side.';}
function trOffer(){const p=TR.pick;if(!p.give||!p.get||!tradeable(p.give))return;if(!peerNear(p.pid)){toast(`${p.pname} has walked away. Stand within ${TR.near} m to trade.`);return;}
  const tid=Math.random().toString(36).slice(2,10),lvl=okLvl(S.found[p.give].lvl);
  TR.out={tid,to:p.pid,name:p.pname,give:p.give,glvl:lvl,get:p.get,elvl:okLvl(p.theirF[p.get][0])};
  if(!trSend({k:'offer',tid,to:p.pid,give:p.give,glvl:lvl,get:p.get})){TR.out=null;toast('Trading needs the live connection. Check your internet and try again.');return;}
  trShow(`<div class="trpair">${trCard(p.give,lvl,'You give')}${trCard(p.get,TR.out.elvl,'You get')}</div><p class="muted">Waiting for ${esc(p.pname)} to answer\u2026</p><button class="ghost" id="trCancel">Cancel offer</button>`);
  clearTimeout(TR.tm);TR.tm=setTimeout(()=>{if(TR.out&&TR.out.tid===tid){trSend({k:'cancel',tid,to:TR.out.to});TR.out=null;trShow(`<p>${esc(p.pname)} didn\u2019t answer in time, so nothing was swapped.</p><button class="next" id="trOk">OK</button>`);}},60000);}
function trApply(give,get,lvl,from){const now=Date.now();delete S.found[give];S.gone=S.gone||{};S.gone[give]=now;
  const prev=S.found[get];S.found[get]={...(prev||{}),lvl:Math.max(okLvl(lvl),prev?.lvl||0),stars:Math.max(2,prev?.stars||0),n:prev?.n||0,t:prev?.t||now,at:now,from:String(from||'').slice(0,24)};
  if(S.gone[get])delete S.gone[get];S.trades=(S.trades||0)+1;save();syncScore();try{rankUI();panel();if($('guide').classList.contains('on'))openGuide(get);}catch(e){}sfx('win');}
function trMsg(p){if(!p||p.to!==PEERS.key||typeof p.tid!=='string')return;const from=String(p.fn||'A ranger').slice(0,24);
  if(p.k==='offer'){if(!byId[p.give]||!byId[p.get])return;
    if(TR.inc||TR.out||runtime.enc){trSend({k:'decline',tid:p.tid,to:p.from,why:'busy'});return;}
    if(!tradeable(p.get)){trSend({k:'decline',tid:p.tid,to:p.from,why:'gone'});return;}
    if(!peerNear(p.from)){trSend({k:'decline',tid:p.tid,to:p.from,why:'far'});return;}
    TR.inc={tid:p.tid,from:p.from,name:from,give:p.get,get:p.give,lvl:okLvl(p.glvl),acc:false};$('trTitle').textContent=`Trade offer from ${from}`;
    trShow(`<p><b>${esc(from)}</b> wants to swap their ${esc(byId[p.give].n.toLowerCase())} for your ${esc(byId[p.get].n.toLowerCase())}.</p><div class="trpair">${trCard(p.give,p.glvl,'You get')}${trCard(p.get,S.found[p.get].lvl,'You give')}</div>${TRWARN}<div class="row"><button class="next" id="trYes">Accept swap</button><button class="ghost" id="trNo">No thanks</button></div>`);
    sfx('rank');clearTimeout(TR.tm);TR.tm=setTimeout(()=>{if(TR.inc&&TR.inc.tid===p.tid){if(!TR.inc.acc)trSend({k:'decline',tid:p.tid,to:p.from,why:'late'});TR.inc=null;trClose();}},60000);return;}
  if(p.k==='accept'&&TR.out&&TR.out.tid===p.tid&&p.from===TR.out.to){const o=TR.out;TR.out=null;clearTimeout(TR.tm);
    if(!tradeable(o.give)){trSend({k:'cancel',tid:o.tid,to:o.to});trShow(`<p>Your ${esc(byId[o.give].n.toLowerCase())} can\u2019t be traded right now, so nothing was swapped.</p><button class="next" id="trOk">OK</button>`);return;}
    trApply(o.give,o.get,p.lvl||o.elvl,o.name);trSend({k:'done',tid:o.tid,to:o.to});
    trShow(`<p>Swap done! ${esc(o.name)}\u2019s ${esc(byId[o.get].n.toLowerCase())} is in your field guide now.</p><button class="next" id="trOk">Great</button>`);return;}
  if(p.k==='done'&&TR.inc&&TR.inc.tid===p.tid&&TR.inc.acc&&p.from===TR.inc.from){const i=TR.inc;TR.inc=null;clearTimeout(TR.tm);
    if(S.found[i.give])trApply(i.give,i.get,i.lvl,i.name);
    trShow(`<p>Swap done! ${esc(i.name)}\u2019s ${esc(byId[i.get].n.toLowerCase())} is in your field guide now.</p><button class="next" id="trOk">Great</button>`);return;}
  if((p.k==='decline'||p.k==='cancel')){if(TR.out&&TR.out.tid===p.tid&&p.from===TR.out.to){const o=TR.out;TR.out=null;clearTimeout(TR.tm);
      const w={busy:'is busy right now',gone:'doesn\u2019t have that animal any more',far:'is too far away',late:'didn\u2019t answer in time'}[p.why]||'said no thanks';
      trShow(`<p>${esc(o.name)} ${w}, so nothing was swapped.</p><button class="next" id="trOk">OK</button>`);}
    else if(TR.inc&&TR.inc.tid===p.tid&&p.from===TR.inc.from){TR.inc=null;clearTimeout(TR.tm);trShow(`<p>${esc(from)} cancelled the trade, so nothing was swapped.</p><button class="next" id="trOk">OK</button>`);}}}
$('trade').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.give||b.dataset.get){const k=b.dataset.give?'give':'get';TR.pick[k]=b.dataset[k];b.parentNode.querySelectorAll('.trpick').forEach(x=>x.classList.toggle('sel',x===b));trPicked();return;}
  if(b.id==='trSend')trOffer();
  else if(b.id==='trCancel'){if(TR.out){trSend({k:'cancel',tid:TR.out.tid,to:TR.out.to});TR.out=null;clearTimeout(TR.tm);}trClose();}
  else if(b.id==='trYes'&&TR.inc){if(!tradeable(TR.inc.give)){trSend({k:'decline',tid:TR.inc.tid,to:TR.inc.from,why:'gone'});TR.inc=null;trClose();toast('That animal can\u2019t be traded right now.');return;}
    TR.inc.acc=true;trSend({k:'accept',tid:TR.inc.tid,to:TR.inc.from,lvl:okLvl(S.found[TR.inc.give].lvl)});trShow('<p class="muted">Swapping\u2026</p>');}
  else if(b.id==='trNo'&&TR.inc){trSend({k:'decline',tid:TR.inc.tid,to:TR.inc.from,why:'no'});TR.inc=null;clearTimeout(TR.tm);trClose();}
  else if(b.id==='trOk'||b.id==='closeTrade'){if(b.id==='closeTrade'){if(TR.out){trSend({k:'cancel',tid:TR.out.tid,to:TR.out.to});TR.out=null;}if(TR.inc&&!TR.inc.acc){trSend({k:'decline',tid:TR.inc.tid,to:TR.inc.from,why:'no'});TR.inc=null;}}trClose();}});
/* ---------- sudden death match at the Bakau Stage: Supabase runs the fight and moves the prize ---------- */
const DU={id:null,d:null,poll:0,inT:0,sel:[],opp:null,seen:{},off:0,me:null};
const atStage=()=>dist(S.pos,STG.p)<=STG.range;
function duMyId(){return LB.user&&LB.user.id;}
function duCards(ids,lvls,attr,sel,max){return `<div class="trgrid">${ids.map(id=>{const l=lvls[id]||1;return `<button class="trpick${sel.includes(id)?' sel':''}" data-${attr}="${id}" style="--p:${WG_PLATE[id]}">${WG_PIC(id,l)}<b>${esc(nickOf(id)||byId[id].n)}</b><span>Lv ${l} \u00b7 ${esc(byId[id].tier)}</span></button>`;}).join('')}</div>`;}
function duMine(){return Object.keys(S.found).filter(id=>W.STATS[id]&&byId[id]&&!onStage(id));}
function duWhy(e){const m=LB.why(e);return /could not find the function|duel_/i.test(m)?'Sudden death matches aren\u2019t switched on yet. Run supabase-duels.sql in Supabase first.':m;}
function duShowOv(){$('duel').classList.add('on');}
function duelOpen(){if(!LB.enabled||LB.isAnon()){toast('Log in to play a sudden death match.');return;}if(!atStage()&&!ADMIN.on){toast(`Stand at ${STG.name} to start a match.`);return;}
  const here=[...PEERS.markers].filter(([k,mk])=>mk._p&&dist(mk._p,STG.p)<=STG.range+5);DU.sel=[];DU.opp=null;$('duTitle').textContent='Sudden death match';
  if(!here.length){$('duBody').innerHTML=`<p>No other rangers are at the stage right now. They need to stand at ${esc(STG.name)} with Show me on the map turned on.</p>`;duShowOv();return;}
  const mine=duMine(),lv={};mine.forEach(id=>lv[id]=S.found[id].lvl||1);
  $('duBody').innerHTML=`<h3>Who do you challenge?</h3><div class="duopp">${here.map(([k,mk])=>`<button class="ghost" data-dopp="${esc(k)}">${esc(mk._n||'Ranger')}</button>`).join('')}</div>
    <h3>Your bet: pick 1 to 3 animals</h3><p class="muted">The winner takes one of the loser\u2019s bet animals. Your opponent has to bet the same number. Animals defending the stage can\u2019t be bet.</p>
    ${mine.length?duCards(mine,lv,'dbet',[],3):'<p class="muted">You have no animals that can fight yet.</p>'}
    <p class="muted" id="duSum">Pick an opponent and your bet.</p><button class="next" id="duSend" disabled>Send the challenge</button>`;duShowOv();}
function duSum(){const ok=DU.opp&&DU.sel.length>=1&&DU.sel.length<=3;$('duSend').disabled=!ok;$('duSum').textContent=ok?`You bet ${DU.sel.map(id=>byId[id].n).join(', ')}. ${DU.opp.n} has to bet ${DU.sel.length} animal${DU.sel.length>1?'s':''} too.`:'Pick an opponent and your bet.';}
async function duSend(){const o=DU.opp,sel=DU.sel.slice();$('duSend').disabled=true;$('duSum').textContent='Sending\u2026';
  try{try{await LB.putSave(cloudData());}catch(e){}const id=await LB.duel('duel_invite',{p_b:o.k,p_bet:sel});DU.id=id;DU.me='a';
    try{PEERS.ch&&PEERS.ch.send({type:'broadcast',event:'duel',payload:{to:o.k,id}});}catch(e){}
    $('duBody').innerHTML=`<p>Challenge sent to <b>${esc(o.n)}</b>. Waiting for them to answer\u2026 It ends after 2 minutes.</p><button class="ghost" id="duCancel">Cancel the challenge</button>`;duPoll();}
  catch(e){$('duSum').textContent='Couldn\u2019t send it: '+duWhy(e);$('duSend').disabled=false;}}
function duPoll(){clearInterval(DU.poll);DU.poll=setInterval(duTick,1500);duTick();}
async function duTick(){if(!DU.id){clearInterval(DU.poll);return;}let d;try{d=await LB.duel('duel_get',{p_id:DU.id});}catch(e){return;}if(!d){duEnd();return;}
  DU.off=Date.parse(d.now)-Date.now();const prev=DU.d;DU.d=d;DU.me=d.a_id===duMyId()?'a':'b';
  if(!prev||prev.state!==d.state||prev.round!==d.round||prev[DU.me==='a'?'b_ready':'a_ready']!==d[DU.me==='a'?'b_ready':'a_ready']||d.state==='fighting'){if(['pick','done','declined','cancelled','expired'].includes(d.state)||$('duel').classList.contains('on'))duelShow();}
  if(['done','declined','cancelled','expired'].includes(d.state)){if(d.state==='done'){try{await cloudSync();}catch(e){}try{rankUI();panel();}catch(e){}}duEnd();}}
function duEnd(){clearInterval(DU.poll);DU.poll=0;DU.id=null;}
/* challenges sent to me: checked while I'm near the stage, and right away when a ranger sends one */
async function duelInbox(now){if(!LB.enabled||LB.isAnon()||DU.id||BAN.on)return;if(!now&&dist(S.pos,STG.p)>STG.range+40)return;
  let l;try{l=await LB.duel('duel_inbox');}catch(e){return;}const v=(l||[]).find(x=>!DU.seen[x.id]);if(!v)return;DU.seen[v.id]=1;
  if(runtime.enc){toast(`${v.a_name} challenged you to a sudden death match. Finish this quiz, then go to the stage.`);}
  DU.inv=v;DU.sel=[];const mine=duMine(),lv={};mine.forEach(id=>lv[id]=S.found[id].lvl||1);$('duTitle').textContent=`Challenge from ${v.a_name}`;sfx('rank');
  $('duBody').innerHTML=`<p><b>${esc(v.a_name)}</b> challenges you to a sudden death match and bets:</p>${teamRow(v.a_bet.map(c=>({species:c.sp,lvl:c.lvl})),"Their bet",false)}
    <h3>Bet ${v.n} of your animals to accept</h3><p class="muted">The winner takes one animal of their choice from the loser\u2019s bet.</p>${duCards(mine,lv,'dans',[],v.n)}
    <p class="muted" id="duSum2">Pick ${v.n} animal${v.n>1?'s':''}.</p><div class="row"><button class="next" id="duAccept" disabled>Accept and fight</button><button class="ghost" id="duDecline">No thanks</button></div>`;duShowOv();}
setInterval(()=>duelInbox(false),8000);
$('duel').addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.id==='closeDuel'){$('duel').classList.remove('on');duGone();if(DU.id&&DU.d&&DU.d.state==='fighting')toast('Your match goes on without you. Tap Stage to go back. Missing two rounds in a row loses it.');return;}
  if(b.dataset.dopp){DU.opp={k:b.dataset.dopp,n:(PEERS.markers.get(b.dataset.dopp)||{})._n||'Ranger'};b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('sel',x===b));duSum();return;}
  if(b.dataset.dbet){const id=b.dataset.dbet,i=DU.sel.indexOf(id);if(i>=0)DU.sel.splice(i,1);else if(DU.sel.length<3)DU.sel.push(id);else{toast('You can bet up to 3 animals.');return;}b.classList.toggle('sel',DU.sel.includes(id));duSum();return;}
  if(b.dataset.dans){const v=DU.inv,id=b.dataset.dans,i=DU.sel.indexOf(id);if(i>=0)DU.sel.splice(i,1);else if(DU.sel.length<v.n)DU.sel.push(id);else{toast(`Bet exactly ${v.n}.`);return;}b.classList.toggle('sel',DU.sel.includes(id));$('duAccept').disabled=DU.sel.length!==v.n;$('duSum2').textContent=DU.sel.length===v.n?`You bet ${DU.sel.map(x=>byId[x].n).join(', ')}.`:`Pick ${v.n} animal${v.n>1?'s':''}.`;return;}
  if(b.id==='duSend'){duSend();return;}
  if(b.id==='duCancel'){try{await LB.duel('duel_cancel',{p_id:DU.id});}catch(e){}duEnd();$('duel').classList.remove('on');toast('Challenge cancelled.');return;}
  if(b.id==='duDecline'){const v=DU.inv;try{await LB.duel('duel_answer',{p_id:v.id,p_bet:null});}catch(e){}DU.inv=null;$('duel').classList.remove('on');return;}
  if(b.id==='duAccept'){const v=DU.inv;b.disabled=true;try{try{await LB.putSave(cloudData());}catch(e){}await LB.duel('duel_answer',{p_id:v.id,p_bet:DU.sel.slice()});DU.id=v.id;DU.me='b';DU.inv=null;DU.d=null;duPoll();}
    catch(e){$('duSum2').textContent='Couldn\u2019t accept: '+duWhy(e);b.disabled=false;}return;}
  if(b.dataset.dmove){if(!DU.id)return;b.parentNode.querySelectorAll('button').forEach(x=>x.disabled=true);try{const d=await LB.duel('duel_move',{p_id:DU.id,p_move:b.dataset.dmove});if(d){DU.d={...DU.d,...d,[DU.me+'_ready']:d.state==='fighting'&&d.round===DU.d.round};}duelShow();duTick();}catch(e){toast('Couldn\u2019t send your move: '+duWhy(e));duelShow();}return;}
  if(b.dataset.dpick){b.disabled=true;try{await LB.duel('duel_pick',{p_id:DU.id||DU.d.id,p_sp:b.dataset.dpick});DU.id=DU.id||DU.d.id;duTick();}catch(e){toast('Couldn\u2019t take it: '+duWhy(e));b.disabled=false;}return;}});
/* ---------- live events: everyone sees the same special animal for a few minutes (events.json) ---------- */
const EV={list:[],cur:null,shown:{}};
function loadEvents(){const db=(LB.enabled&&LB.listEvents)?LB.listEvents().catch(()=>EV.db||[]):Promise.resolve([]);
  return Promise.all([fetch('events.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():[]).catch(()=>EV.raw||[]),db]).then(([l,d])=>{EV.raw=Array.isArray(l)?l:[];EV.db=Array.isArray(d)?d:[];
    EV.list=expandEvents(EV.raw,Date.now()).concat(EV.db.map(x=>({id:'db-'+x.id,dbid:x.id,sp:x.sp,lvl:x.lvl,start:x.start_at,mins:x.mins,qn:x.qn,qsec:x.qsec,pass:x.pass,tries:x.tries})));if($('evAdmin')&&$('evAdmin').classList.contains('on'))evAdminList();}).catch(()=>{});}
/* ---------- admin: release a special animal for everyone (saved in Supabase, admins only) ---------- */
function evAdminOpen(){if(!ADMIN.on)return;const o=$('evAdmin');if(!o)return;
  $('eaSp').innerHTML=SP.filter(s=>s.z[0]!=='fixed').map(s=>`<option value="${s.id}">${esc(s.n)} (${esc(s.tier)})</option>`).join('');
  evAdminEdit(null);o.classList.add('on');evAdminList();}
/* editing a released animal fills the same form; Starts becomes "keep the time" unless changed */
function evAdminEdit(id){const x=id&&(EV.db||[]).find(r=>String(r.id)===String(id));EV.edit=x?x.id:null;
  if(x){$('eaSp').value=x.sp;$('eaLvl').value=String(x.lvl);$('eaMins').value=x.mins;$('eaQn').value=x.qn;$('eaPass').value=x.pass;$('eaQsec').value=x.qsec;$('eaTries').value=x.tries;$('eaStart').value='keep';}
  {const k=$('eaStart').querySelector&&$('eaStart').querySelector('option[value="keep"]');if(k)k.hidden=!x;}
  if(!x&&$('eaStart').value==='keep')$('eaStart').value='0';$('eaGo').textContent=x?'Save changes':'Release it for everyone';$('eaCancel').hidden=!x;$('eaTitle').textContent=x?`Edit the ${(byId[x.sp]||{n:'animal'}).n.toLowerCase()}`:'Release a special animal';}
function evAdminList(){const now=Date.now(),l=(EV.db||[]).filter(x=>Date.parse(x.start_at)+x.mins*60e3>now).sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at));
  $('eaList').innerHTML=l.length?l.map(x=>{const a=Date.parse(x.start_at),on=a<=now;return `<div class="earow"><div><b>Level ${x.lvl} ${esc((byId[x.sp]||{n:x.sp}).n.toLowerCase())}</b><span>${on?'On the map now':'Starts '+new Date(a).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'})}, ${x.mins} min \u00b7 ${x.qn} questions, ${x.pass} to pass, ${x.qsec?x.qsec+' s each':'no timer'}, ${x.tries?x.tries+' tr'+(x.tries>1?'ies':'y'):'unlimited tries'}</span></div><div class="eabtns"><button class="ghost" data-edit="${esc(x.id)}">Edit</button><button class="ghost" data-end="${esc(x.id)}">${on?'End now':'Cancel'}</button></div></div>`;}).join(''):'<p class="muted">No animals released by an admin right now.</p>';}
async function evAdminRelease(){const g=id=>$(id).value,num=(id,lo,hi)=>Math.max(lo,Math.min(hi,parseInt(g(id),10)||0));
  const sp=g('eaSp'),lvl=num('eaLvl',1,5),mins=num('eaMins',1,180),qn=num('eaQn',3,15),qsec=num('eaQsec',0,60),pass=Math.min(qn,num('eaPass',1,15)),tries=num('eaTries',0,10),keep=g('eaStart')==='keep',wait=keep?0:num('eaStart',0,10080);
  if(!byId[sp])return;const start=keep?null:new Date(Date.now()+wait*60e3).toISOString(),args={p_sp:sp,p_lvl:lvl,p_start:start,p_mins:mins,p_qn:qn,p_qsec:qsec,p_pass:pass,p_tries:tries};$('eaGo').disabled=true;
  try{if(EV.edit){await LB.updateEvent({p_id:EV.edit,...args});evAdminEdit(null);await loadEvents();toast(`Saved. Everyone gets the new settings within a minute.`);}
    else{args.p_start=start||new Date().toISOString();await LB.releaseEvent(args);await loadEvents();toast(`Released a level ${lvl} ${byId[sp].n.toLowerCase()} for ${mins} minutes${wait?`, starting in ${wait} minutes`:''}. Everyone will see it.`);}evTick(Date.now());}
  catch(e){const m=LB.why(e);toast((EV.edit?'Couldn\u2019t save it: ':'Couldn\u2019t release it: ')+(/could not find the function/i.test(m)?'run supabase-admin.sql in Supabase first.':m));}$('eaGo').disabled=false;}

/* a repeating entry like {"repeat":{"days":[6,0],"times":["09:00","17:00"],"tz":8,"mins":15,"rotate":["monitor","seaeagle"]}} becomes real events for the coming week */
function expandEvents(raw,now){const out=[];
  for(const v of raw){if(!v)continue;if(!v.repeat){out.push(v);continue;}const r=v.repeat,tz=(r.tz==null?8:r.tz)*3600e3,rot=(r.rotate||[]).filter(id=>byId[id]);if(!rot.length)continue;
    for(let d=-1;d<8;d++){const local=new Date(now+tz+d*864e5),y=local.getUTCFullYear(),mo=local.getUTCMonth(),da=local.getUTCDate(),dow=local.getUTCDay();
      if(r.days&&!r.days.includes(dow))continue;
      (r.times||[]).forEach((hm,ti)=>{const [hh,mm]=String(hm).split(':').map(Number);const start=Date.UTC(y,mo,da,hh||0,mm||0)-tz;const dayN=Math.floor((start+tz)/864e5);
        const sp=rot[(dayN*(r.times.length)+ti)%rot.length];
        out.push({id:`${v.id||'weekly'}-${y}${String(mo+1).padStart(2,'0')}${String(da).padStart(2,'0')}-${String(hh).padStart(2,'0')}${String(mm||0).padStart(2,'0')}`,sp,lvl:r.lvl||5,start:new Date(start).toISOString(),mins:r.mins||15,qn:r.qn||10,qsec:r.qsec||8});});}}
  return out;}
function nextEvent(now){return (EV.list||[]).map(v=>({v,a:Date.parse(v.start)})).filter(x=>x.a>now&&byId[x.v.sp]).sort((a,b)=>a.a-b.a)[0]||null;}
function evActive(now){return EV.list.find(v=>{const a=Date.parse(v.start),b=a+(v.mins||10)*60e3;return byId[v.sp]&&now>=a&&now<b;})||null;}
function evSpot(v,tries){let seed=0;const k=v.id+':'+tries;for(let i=0;i<k.length;i++)seed=(seed*31+k.charCodeAt(i))>>>0;
  const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let n=0;n<40;n++){const [a,b]=SEGS[Math.floor(R()*SEGS.length)],t=R(),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    if(!inArea(p))continue;if(tries>0&&dist(p,S.pos)<70)continue;return p;}
  return snap(START).q;}
function evTick(now){
  const v=evActive(now);S.evWon=S.evWon||{};S.evTries=S.evTries||{};
  const bar=$('evbar');
  if(!v){if(EV.cur){runtime.signs=runtime.signs.filter(s=>!s.ev||runtime.enc?.sign===s);if(!runtime.enc||!runtime.enc.ev)toast('The special animal has gone back into the mangroves.');EV.cur=null;}if(bar)bar.hidden=true;return;}
  EV.cur=v;const sp=byId[v.sp],end=Date.parse(v.start)+(v.mins||10)*60e3,left=Math.max(0,end-now),mm=Math.floor(left/60e3),ss=Math.floor(left%60e3/1000);
  const won=S.evWon[v.id],tries=S.evTries[v.id]||0,out=!won&&v.tries>0&&tries>=v.tries;
  let sg=runtime.signs.find(s=>s.ev===v.id);
  if(out&&sg){runtime.signs=runtime.signs.filter(s=>s!==sg);sg=null;}
  if(!won&&!out&&!sg&&!(runtime.enc&&runtime.enc.ev===v.id)){const p=evSpot(v,tries);sg={key:'ev-'+v.id+'-'+tries,p,z:zoneAt(p),sp:v.sp,lvl:v.lvl||5,until:end,ev:v.id,seen:false};runtime.signs.push(sg);}
  if(won&&sg)runtime.signs=runtime.signs.filter(s=>s!==sg);
  if(!EV.shown[v.id]){EV.shown[v.id]=1;sfx('rank');toast(`A special ${sp.n.toLowerCase()} is on the map for ${v.mins||10} minutes!${v.tries?` You get ${v.tries} tr${v.tries>1?'ies':'y'}.`:''}`);}
  if(bar){bar.hidden=false;const d=sg?Math.round(dist(sg.p,S.pos)):0;
    bar.innerHTML=`<b>Special ${esc(sp.n.toLowerCase())}</b><span>${won?'You caught it!':out?'No tries left':sg?(d<=RANGE?'It\u2019s here, tap it!':`${d} m away`):'Answering\u2026'}</span><span class="evt">${mm}:${String(ss).padStart(2,'0')}</span>`;}
}
function evFlee(e){if(!e||!e.ev)return;S.evTries=S.evTries||{};S.evTries[e.ev]=(S.evTries[e.ev]||0)+1;runtime.signs=runtime.signs.filter(s=>s.ev!==e.ev);save();}
/* ---------- loop ---------- */
function tick(){
  const now=Date.now();
  if(runtime.recentPlant&&now-runtime.recentPlant>90000)runtime.recentPlant=0;
  runtime.signs=runtime.signs.filter(s=>(s.until>now&&(s.ev||dist(s.p,S.pos)<220))||runtime.enc?.sign===s||s.sp==='bruguiera');evTick(now);peersShare();
  ensureFixed();
  const live=runtime.signs.filter(s=>s.sp!=='bruguiera'&&!s.ev).length;
  if(live<MAXLIVE&&Math.random()<.35)spawn();
  drawDynamic();panel();
}
load();chips();if(LB.enabled){authCheck().then(()=>{claimGift();}).catch(()=>{claimGift();});setInterval(flushPending,20000);LB.getStage().then(h=>{if(h)refreshStageLabel(h);}).catch(()=>{});}else{refreshStageLabel(holderNow());claimGift();}REAL.tide.load().then(()=>{chips();panel();});setInterval(()=>REAL.tide.load().then(()=>chips()),30*60e3);setInterval(chips,60e3);showTip();setInterval(showTip,20000);setMode();
if(!inArea(S.pos)){S.pos=snap(START).q;save();}
map.setView(toLL(S.pos),18);
loadEvents().then(()=>tick());setInterval(loadEvents,60e3);
$('evbar').addEventListener('click',()=>{const sg=runtime.signs.find(s=>s.ev);if(sg)trySign(sg.key);});
/* pick up a new version of the game while it stays open, between quizzes */
setInterval(()=>{if(runtime.enc||!window.WG_BUILD)return;fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(j=>{if(j.v&&j.v!==window.WG_BUILD&&!runtime.enc){const u=new URL(location.href);u.searchParams.set('b',j.v);location.replace(u.toString());}}).catch(()=>{});},120e3);
for(let i=0;i<MAXLIVE;i++)spawn();tick();setInterval(tick,1000);requestAnimationFrame(frame);
setTimeout(()=>setAvatar(false),0);
{const sp=$('splash');const go=()=>{if(!sp||sp.classList.contains('gone'))return;sp.classList.add('gone');setTimeout(()=>sp.remove(),700);};if(window.__solid)go();document.addEventListener('wg-solid-ready',()=>setTimeout(go,300),{once:true});setTimeout(go,20000);if(sp)sp.addEventListener('click',go);}
/* ---------- growing up: every animal starts as a baby (level 1), is young from level 5 and an adult from level 10 ---------- */
const MAXL=15,AGE=window.WG_AGE,FM=window.WG_FORMS,AGES=['baby','young','adult','champ'],AGEAT={baby:1,young:5,adult:10,champ:15},CH='Champion';
/* growing costs 500 XP to level 5, 1,200 XP to level 10 and 1,500 XP to level 15, shared evenly over the levels between */
const GROWS=[[1,5,500],[5,10,1200],[10,15,1500]],legOf=l=>GROWS.find(g=>l<g[1])||GROWS[2],xpNeed=l=>{const g=legOf(l);return g[2]/(g[1]-g[0]);};
const legXp=(l,x)=>{const g=legOf(l);return [Math.min(g[2],(l-g[0])*xpNeed(l)+(x||0)),g[2]];},fm=n=>n.toLocaleString('en');
const stepOf=l=>l>=15?'champ':AGE(l),looks=k=>k==='champ'?'adult':k;
const ageOf=id=>AGE((S.found[id]&&S.found[id].lvl)||1);
/* the seedlings: real mangroves of this coast. xp = how much an animal grows when one is planted */
const SEED=[
 {id:'minyak',n:'Bakau minyak',s:'Rhizophora apiculata',xp:20,f:'The most common mangrove at this wetland.'},
 {id:'kurap',n:'Bakau kurap',s:'Rhizophora mucronata',xp:30,f:'Its seedling can grow longer than your school ruler!'},
 {id:'apiapi',n:'Api-api',s:'Avicennia alba',xp:45,f:'Its roots poke out of the mud like pencils, to breathe.'},
 {id:'perepat',n:'Perepat',s:'Sonneratia alba',xp:60,f:'It has a round green fruit with a star on top.'},
 {id:'tumu',n:'Tumu',s:'Bruguiera gymnorhiza',xp:90,f:'Its seedling grows under a red, star-shaped cap.'},
 {id:'mata',n:'Berus mata buaya',s:'Bruguiera hainesii',xp:250,f:'One of the rarest mangroves in the world!',rare:1}];
const seedBy=Object.fromEntries(SEED.map(s=>[s.id,s]));
const LEAF=(x,y,r,c,k=1)=>`<path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0 0C-9-8-10-24 0-34C10-24 9-8 0 0Z" fill="${c}" stroke="#23402a" stroke-width="2.6" stroke-linejoin="round"/><path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0-3V-26" stroke="#ffffff88" stroke-width="1.8" stroke-linecap="round"/>`;
const SEEDART={
 minyak:LEAF(40,34,-34,'#5fb54a')+LEAF(40,34,34,'#7acb5c')+'<path d="M34 34Q40 28 46 34Q48 60 40 88Q32 60 34 34Z" fill="#8fae4a" stroke="#23402a" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 40Q40 30 48 40L46 46Q40 42 34 46Z" fill="#8a5a34" stroke="#23402a" stroke-width="2.4"/><path d="M38 54Q37 68 39 78" stroke="#d6e79a" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
 kurap:LEAF(40,24,-38,'#3f9a48',.8)+LEAF(40,24,38,'#59b455',.8)+'<path d="M33 24Q40 18 47 24Q50 60 41 95Q30 60 33 24Z" fill="#7da04a" stroke="#23402a" stroke-width="2.6" stroke-linejoin="round"/><path d="M31 30Q40 20 49 30L47 37Q40 32 33 37Z" fill="#6d4427" stroke="#23402a" stroke-width="2.4"/>'+[[37,46],[43,52],[38,60],[43,67],[39,74],[42,42],[41,82]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.9" fill="#4c6a2a"/>`).join(''),
 apiapi:LEAF(38,48,-46,'#8fc98a')+LEAF(42,48,46,'#a8dba0')+'<path d="M40 40C58 42 62 62 40 90C18 62 22 42 40 40Z" fill="#b9cf9a" stroke="#23402a" stroke-width="2.6" stroke-linejoin="round"/><path d="M40 46Q45 62 40 82" stroke="#7f9a68" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M31 54Q29 62 33 70" stroke="#eef6df" stroke-width="3" fill="none" stroke-linecap="round"/>',
 perepat:LEAF(40,34,-52,'#58b86c',.9)+LEAF(40,34,52,'#74cc84',.9)+'<path d="M40 88V96" stroke="#23402a" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="66" r="22" fill="#8ed06a" stroke="#23402a" stroke-width="2.6"/><path d="M40 30L45 44L60 40L52 53L62 62L47 60L40 72L33 60L18 62L28 53L20 40L35 44Z" fill="#4f9a4c" stroke="#23402a" stroke-width="2.4" stroke-linejoin="round"/><path d="M27 72Q30 80 38 82" stroke="#dcf5c4" stroke-width="3" fill="none" stroke-linecap="round"/>',
 tumu:LEAF(40,28,-30,'#3f9a48',.8)+LEAF(40,28,30,'#59b455',.8)+'<path d="M32 46H48Q50 72 40 90Q30 72 32 46Z" fill="#6f9a45" stroke="#23402a" stroke-width="2.6" stroke-linejoin="round"/><path d="M40 26L46 38L58 32L53 45L60 54L48 52L40 58L32 52L20 54L27 45L22 32L34 38Z" fill="#e2404a" stroke="#6d1820" stroke-width="2.4" stroke-linejoin="round"/><circle cx="40" cy="44" r="4" fill="#ffb0a6"/><path d="M37 62Q36 72 39 80" stroke="#cfe79a" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
 mata:'<circle cx="40" cy="52" r="37" fill="#fff0a8"/>'+LEAF(40,28,-34,'#2f8f6a',.85)+LEAF(40,28,34,'#4fb58a',.85)+'<path d="M31 46H49Q51 72 40 90Q29 72 31 46Z" fill="#5d8f3f" stroke="#23402a" stroke-width="2.6" stroke-linejoin="round"/><path d="M40 24L46 37L59 30L54 44L62 54L48 52L40 58L32 52L18 54L26 44L21 30L34 37Z" fill="#ffc93f" stroke="#8a5a0a" stroke-width="2.4" stroke-linejoin="round"/><circle cx="40" cy="43" r="4.4" fill="#fff6d0"/><path d="M12 22l2.4 6 6 2.4-6 2.4L12 39l-2.4-6.2-6-2.4 6-2.4ZM68 62l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#ffb31a"/>'};
const seedPic=id=>`<svg class="sdp" viewBox="0 0 80 100" aria-hidden="true">${SEEDART[id]}</svg>`;
const bag=()=>S.bag||(S.bag={}),bagN=()=>SEED.reduce((n,s)=>n+(bag()[s.id]||0),0);
function giveSeed(id,n){S.bt=Date.now();bag()[id]=(bag()[id]||0)+n;save();seedBadge();}
function seedBadge(){const b=$('seedN');if(!b)return;const r=TASKS.filter(t=>taskReady(t)).length+(bonusReady()?1:0);b.textContent=r?'!':bagN();b.classList.toggle('hot',!!r);b.hidden=!r&&!bagN();}
/* ---------- daily tasks ---------- */
const TASKS=[
 {id:'win',n:'Meet an animal and pass its quiz',goal:1,give:['minyak',3]},
 {id:'right',n:'Answer 8 questions right',goal:8,give:['kurap',2]},
 {id:'walk',n:'Walk 300 metres on the boardwalk',goal:300,give:['apiapi',2],u:' m'},
 {id:'huts',n:'Visit 2 huts on the boardwalk',goal:2,give:['perepat',2]},
 {id:'battle',n:'Win a match at Bakau Stage',goal:1,give:['tumu',1]},
 {id:'plant',n:'Plant 3 seedlings for your animals',goal:3,give:['kurap',2]}];
const kkDay=()=>new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
function day(){if(!S.tk||S.tk.d!==kkDay())S.tk={d:kkDay(),n:{},got:{},w:0,h:[],won:0};return S.tk;}
function taskN(t){const k=day();return Math.min(t.goal,t.id==='walk'?Math.round(k.w||0):t.id==='huts'?k.h.length:k.n[t.id]||0);}
const taskReady=t=>taskN(t)>=t.goal&&!day().got[t.id],bonusReady=()=>TASKS.every(t=>day().got[t.id])&&!day().got.all;
function did(id,n=1){const t=TASKS.find(x=>x.id===id);if(!t)return false;const was=taskReady(t);day().n[id]=(day().n[id]||0)+n;save();seedBadge();return !was&&taskReady(t);}
let walkSeen=null;/* only steps taken now count, not old ones arriving from the cloud save */
setInterval(()=>{const k=day();{const w=S.walked||0,d=walkSeen==null?0:w-walkSeen;walkSeen=w;if(d>0&&d<60)k.w=(k.w||0)+d;}for(const h of HUTS)if(!k.h.includes(h.id)&&dist(S.pos,h.p)<=HUTR+3){k.h.push(h.id);save();if(k.h.length===2)toast('Task done! Open Seedlings to collect your reward.');}
  const w=TASKS.find(t=>t.id==='walk');if(taskReady(w)&&!k.wt){k.wt=1;save();toast('Task done! You walked 300 metres. Open Seedlings to collect.');}seedBadge();},1500);
/* joins today's tasks and the seedling bag from two phones */
function mergeGrow(c){if(c.bag&&(c.bt||0)>(S.bt||0)){S.bag={...c.bag};S.bt=c.bt;}const a=c.tk,b=day();if(a&&a.d===b.d){for(const i in a.n||{})b.n[i]=Math.max(b.n[i]||0,a.n[i]);b.got={...a.got,...b.got};b.h=[...new Set([...(b.h||[]),...(a.h||[])])];b.won=Math.max(b.won||0,a.won||0);b.w=Math.max(b.w||0,a.w||0);}seedBadge();}
function openNursery(){$('nursery').classList.add('on');nursery();$('closeNursery').focus();}
function exList(){const L=Object.keys(S.found).filter(id=>byId[id]&&S.found[id].ex>0);
  return L.length?`<div class="tasks">${L.map(id=>{const f=S.found[id],s=seedBy[exSeed(id)];return `<div class="task ok"><span class="exp">${WG_PIC(id,1)}<i>×${f.ex}</i></span><div><b>${byId[id].n}</b><span>1 extra = 1 ${s.n} seedling (+${s.xp} XP)</span></div><span class="exbt"><button class="next" data-ex="${id}">Trade 1</button>${f.ex>1?`<button class="next" data-ex="${id}" data-all="1">Trade all ${f.ex}</button>`:''}</span></div>`;}).join('')}</div>`:'<p class="muted">Win an animal you already have and you get an extra. Then trade it here for a seedling.</p>';}
function nursery(){const total=bagN();
  $('nurBody').innerHTML=`<p class="muted">Finish tasks to earn mangrove seedlings. Plant one for an animal and it gains XP, because new mangroves give it a home and food.</p>
  <h3 class="gh">Today’s tasks</h3><div class="tasks">${TASKS.map(t=>{const n=taskN(t),got=day().got[t.id],ok=n>=t.goal,s=seedBy[t.give[0]];return `<div class="task${got?' got':ok?' ok':''}"><span class="tkp">${seedPic(s.id)}<i>×${t.give[1]}</i></span><div><b>${t.n}</b><div class="bar"><i style="width:${n/t.goal*100}%"></i></div><span>${got?'Collected. Come back tomorrow!':`${n} of ${t.goal}${t.u||''}`}</span></div>${ok&&!got?`<button class="next" data-take="${t.id}">Collect</button>`:''}</div>`;}).join('')}
  <div class="task big${day().got.all?' got':bonusReady()?' ok':''}"><span class="tkp">${seedPic('mata')}<i>×1</i></span><div><b>Finish all 6 tasks</b><div class="bar"><i style="width:${TASKS.filter(t=>day().got[t.id]).length/6*100}%"></i></div><span>${day().got.all?'Collected. Amazing work today!':`${TASKS.filter(t=>day().got[t.id]).length} of 6 collected. A super rare seedling!`}</span></div>${bonusReady()?'<button class="next" data-take="all">Collect</button>':''}</div></div>
  <h3 class="gh">Extra animals</h3>${exList()}
  <h3 class="gh">My seedlings: ${total}</h3><div class="seeds">${SEED.map(s=>`<div class="sd${bag()[s.id]?'':' none'}${s.rare?' rare':''}">${seedPic(s.id)}<em>+${s.xp} XP</em><b>${s.n}</b><i>${s.s}</i><p>${s.f}</p><span>You have ${bag()[s.id]||0}</span></div>`).join('')}</div>
  <button class="next" id="nurGo" style="width:100%;margin-top:14px" ${total&&Object.keys(S.found).length?'':'disabled'}>Choose an animal to grow</button>`;}
$('openNursery').addEventListener('click',openNursery);$('closeNursery').addEventListener('click',()=>$('nursery').classList.remove('on'));
$('nurBody').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.ex){tradeExtra(b.dataset.ex,b.dataset.all);nursery();return;}if(b.id==='nurGo'){$('nursery').classList.remove('on');openGuide();return;}
  const id=b.dataset.take;if(!id)return;const k=day(),t=id==='all'?{give:['mata',1]}:TASKS.find(x=>x.id===id);if(id==='all'?!bonusReady():!taskReady(t))return;k.got[id]=1;giveSeed(...t.give);sfx('coin');toast(`You got ${t.give[1]} ${seedBy[t.give[0]].n} seedling${t.give[1]>1?'s':''}!`);nursery();});
/* winning an animal you already have gives an extra one. Extras are traded for seedlings: rarer animals give better ones */
const exSeed=id=>({Rare:'tumu',Uncommon:'apiapi'})[byId[id].tier]||'minyak';
function quizWin(e,had){did('win');const f=S.found[e.sp.id];if(had){f.ex=(f.ex||0)+1;f.u=Date.now();save();}return had?seedBy[exSeed(e.sp.id)]:null;}
function tradeExtra(id,all){const f=S.found[id],n=all?f&&f.ex||0:1;if(!f||!(f.ex>=n)||!n)return false;f.ex-=n;f.u=Date.now();const s=seedBy[exSeed(id)];giveSeed(s.id,n);sfx('coin');toast(`You traded ${n} extra ${byId[id].n.toLowerCase()} for ${n} ${s.n} seedling${n>1?'s':''}!`);return true;}
document.addEventListener('click',ev=>{const b=ev.target.closest('#qTrade');if(b&&tradeExtra(b.dataset.id)){const s=seedBy[exSeed(b.dataset.id)];b.outerHTML=`<span class="gotseed">${seedPic(s.id)}<b>+1 ${s.n} seedling</b></span>`;}});
/* ---------- planting, on the animal's own page ---------- */
const ageName=(id,a)=>a==='champ'?CH:FM[id].f[a].tag;
function growBox(id){const box=$('growbox');if(!box)return;const f=S.found[id],l=f.lvl||1,a=AGE(l),F=FM[id].f[a],nx=a==='baby'?'young':a==='young'?'adult':l<MAXL?'champ':null,full=l>=MAXL,[xp,need]=full?[1,1]:legXp(l,f.xp),st=stepOf(l),ex=f.ex||0,tr=seedBy[exSeed(id)];
  box.innerHTML=`<div class="ages">${AGES.map((k,i)=>{const on=l>=AGEAT[k];return `<div class="age${on?'':' lock'}${k===st?' now':''}${k==='champ'?' champ':''}"><img src="${WG_IMG(`art/${id}-${looks(k)}.webp`)}" alt="${on?ageName(id,k):'Not grown yet'}"><b>${ageName(id,k)}</b><span>${on?(k===st?'Now':'Grown'):'Level '+AGEAT[k]}</span></div>`;}).join('<svg class="arw" viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>')}</div>
  <p class="gtxt">${F.t}</p><div class="glv"><b>Level ${l}</b><div class="bar"><i id="xpBar" style="width:${xp/need*100}%"></i></div><span>${full?'Fully grown!':`${fm(xp)} / ${fm(need)} XP`}</span></div>
  <p class="gnext">${full?'A Champion! It has reached the highest level.':`Grows into ${nx==='young'?'its next age':nx==='adult'?'an adult':'a golden Champion'} at level ${AGEAT[nx]}.`} ${id==='bruguiera'?'':`Power: <b>${F.p}</b>.`}</p>
  ${ex?`<div class="exbox"><span class="tkp">${seedPic(tr.id)}<i>×1</i></span><div><b>You have ${ex} extra</b><span>Trade 1 for a ${tr.n} seedling (+${tr.xp} XP).</span></div><button class="next" data-extra="${id}">Trade</button></div>`:''}
  ${full?'':bagN()?`<h3>Plant a seedling</h3><div class="plant">${SEED.map(s=>{const n=bag()[s.id]||0;return `<button data-plant="${s.id}" ${n?'':'disabled'} aria-label="Plant ${s.n}, plus ${s.xp} XP. You have ${n}.">${seedPic(s.id)}<b>+${s.xp}</b><span>${s.n}</span><i>${n}</i></button>`;}).join('')}</div>`:'<button class="next" id="needSeeds" style="width:100%">Do tasks to get seedlings</button>'}`;box.dataset.id=id;}
let planting=false;
async function plant(id,sid){const f=S.found[id],s=seedBy[sid];if(planting||!f||!(bag()[sid]>0)||(f.lvl||1)>=MAXL)return;planting=true;const l0=f.lvl||1,a0=stepOf(l0);
  bag()[sid]--;S.bt=f.u=Date.now();f.lvl=l0;f.xp=(f.xp||0)+s.xp;while(f.lvl<MAXL&&f.xp>=xpNeed(f.lvl)){f.xp-=xpNeed(f.lvl);f.lvl++;}if(f.lvl>=MAXL)f.xp=0;did('plant');save();syncScore();
  const a1=stepOf(f.lvl);sfx('coin');{const c=$('ncard').querySelector('.k-wrap');if(c){c.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});c.insertAdjacentHTML('beforeend',`<div class="sprout">${seedPic(sid)}<b>+${s.xp} XP</b></div>`);const n=c.lastElementChild;setTimeout(()=>n.remove(),1700);}}
  if(window.WGNEW)WGNEW.mood('happy');growBox(id);
  if(a1!==a0){await new Promise(r=>setTimeout(r,1300));await growScene(id,a0,a1);showDetail(id);gridCard(id);}
  else if(f.lvl>l0){await new Promise(r=>setTimeout(r,1250));sfx('rank');toast(`Level up! Your ${byId[id].n.toLowerCase()} is now level ${f.lvl}.`);if($('detail').querySelector('#growbox')?.dataset.id===id)showDetail(id);gridCard(id);}
  planting=false;}
function gridCard(id){const b=$('glist').querySelector(`[data-sp="${id}"]`);if(!b)return;const f=S.found[id];b.querySelector('.cart').innerHTML=WG_PIC(id,f.lvl)+`<span class="lvpip">Lv ${f.lvl}</span>`;}
$('detail').addEventListener('click',ev=>{const t=ev.target.closest('[data-extra]');if(t){tradeExtra(t.dataset.extra);growBox(t.dataset.extra);return;}const b=ev.target.closest('[data-plant]');if(b){plant($('growbox').dataset.id,b.dataset.plant);return;}if(ev.target.id==='needSeeds'){$('guide').classList.remove('on');openNursery();}});
/* the big moment: the animal changes into its next age */
function growScene(id,from,to){return new Promise(res=>{const g=$('growup'),F=to==='champ'?{t:'Bigger, stronger and glowing with gold. You raised it all the way from a baby!',p:FM[id].f.adult.p}:FM[id].f[to],nk=nickOf(id);g.innerHTML=`<div class="gu"><div class="gu-3d"></div><div class="gu-fl"></div><h2>${nk?esc(nk):'Your '+byId[id].n.toLowerCase()} is growing!</h2><div class="gu-end" hidden><h2></h2><p>${F.t}</p>${id==='bruguiera'?'':`<p class="gu-pw">${to==='champ'?'Its power is at its strongest':'New power'}: <b>${F.p}</b></p>`}<button class="next">Wow!</button></div></div>`;g.classList.add('on');
    const h=g.querySelector('h2'),end=g.querySelector('.gu-end');end.querySelector('h2').textContent=to==='champ'?'A Champion!':to==='adult'?'All grown up!':'It grew up!';let shown=false;const show=()=>{if(shown)return;shown=true;h.hidden=true;end.hidden=false;sfx('win');end.querySelector('button').focus();},bye=()=>{g.classList.remove('on');g.innerHTML='';res();};end.querySelector('button').onclick=bye;sfx('rank');
    if(window.WGNEW)WGNEW.grow(g.querySelector('.gu-3d'),id,from,to,timeNow(),{flash(){const e=g.querySelector('.gu-fl');e&&e.animate([{opacity:.75},{opacity:0}],{duration:650,easing:'ease-out'});},end:show}).catch(show);setTimeout(show,9000);});}
/* ---------- Bakau Stage: 1 v 1 friendly matches, 3 v 3 friendly matches, and 3 v 3 to take the stage ---------- */
const WARDEN='Wetland Warden';
async function openStage(){if(!onSite())return;BT.off&&BT.off();
  const d=dist(S.pos,STG.p);
  if(d>STG.range){toast(`${STG.name} is about ${Math.round(d)} m away, at ${STG.where}. Walk there to take part.`);if(ADMIN.on)walkTo(STG.p);return;}
  $('arena').classList.add('on');$('aTitle').textContent=STG.name;$('stageBody').innerHTML='<p class="muted">Checking who holds the stage...</p>';
  const h=await loadHolder();stage.holder=h;stage.pick=[];stage.mode=null;refreshStageLabel(h);
  const mine=isMine(h),own=stageOwn(),hf=heldFor(h),tm=teamOf(h),tired=Date.now()<stage.cool;
  $('stageBody').innerHTML=`<div class="stagebig" id="bkbox">${stageScene(h,false)}</div>
  <div class="modes"><button data-mode="1" ${own.length?'':'disabled'}><b>1 v 1</b><span>Friendly match</span><small>1 animal against 1</small></button><button data-mode="3" ${own.length>=3?'':'disabled'}><b>3 v 3</b><span>Team match</span><small>${own.length>=3?'3 animals against 3':`Win ${3-own.length} more animal${own.length===2?'':'s'} first`}</small></button>
  <button data-mode="take" class="crown" ${own.length>=3&&!(tired&&!mine)?'':'disabled'}><b>\u{1F451} ${mine?'My defenders':'Take the stage'}</b><span>${mine?'You hold the stage! Tap to change your 3 defenders.':tired?`Your animals are resting for ${Math.ceil((stage.cool-Date.now())/1000)} seconds`:`3 v 3 against ${esc(h.holder_name||WARDEN)}`}</span></button></div>
  ${own.length?'':'<p>Win your first animal by passing its quiz, then come back to play.</p>'}
  ${teamRow(tm,`Holding the stage: ${h.holder_name||WARDEN}`+(hf?` (for ${hf})`:''),mine)}
  <div class="rules"><b>Who beats who?</b> ${typeTag('archerfish')} beats ${typeTag('fiddler')}, ${typeTag('fiddler')} beats ${typeTag('kite')}, and ${typeTag('kite')} beats ${typeTag('archerfish')}. The stronger side gives 30% more and takes 20% less.</div>
  ${LB.enabled||window.WG_PV?`<div class="sec duelsec"><h3>Player against player</h3><p class="muted">Sudden death! Challenge another ranger at the stage. You each bet the same number of animals, 1 to 3, and the winner takes one animal of their choice from the loser\u2019s bet.</p><button class="next" id="duStart">${DU.id?'Back to your match':'Challenge a player'}</button></div>`:''}`;
  $('arena').scrollTop=0;$('closeArena').focus();const go=()=>{if($('bkbox'))WGNEW.arena($('bkbox'),h.holder_name,tm,timeNow(),tm.map(x=>petName(x.name)||(mine?nickOf(x.species):'')||byId[x.species].n));};if(window.WGNEW)go();else document.addEventListener('wg-new',go,{once:true});}
const stageOwn=()=>Object.keys(S.found).filter(id=>W.STATS[id]&&byId[id]);
const pow=(id,l)=>{const s=W.statFor(id,l);return s.atk+s.def+s.hp*.6;};
/* rivals for friendly matches: like your own animals, a bit weaker or a bit stronger */
function rival(l,skip){const ids=SP.filter(s=>W.STATS[s.id]&&!skip.includes(s.id)).map(s=>s.id),id=ids[Math.floor(Math.random()*ids.length)];return {species:id,lvl:Math.max(1,Math.min(MAXL,l))};}
function pickMode(mode){stage.mode=mode;stage.pick=[];const n=mode==='1'?1:3,mine=isMine(stage.holder),take=mode==='take',own=stageOwn().sort((a,b)=>pow(b,S.found[b].lvl||1)-pow(a,S.found[a].lvl||1));
  $('aTitle').textContent=mode==='1'?'1 v 1 match':take?(mine?'My 3 defenders':'Take the stage'):'3 v 3 match';
  const top=own.slice(0,n).reduce((s,id)=>s+(S.found[id].lvl||1),0)/n;stage.hard=stage.hard||0;
  $('stageBody').innerHTML=`<button class="ghost bkb" id="stageDone">Back</button>
  ${take?'':`<div class="hard" role="group" aria-label="How strong is the other team?">${[['Easy',seedBy.minyak],['Fair',seedBy.kurap],['Brave',seedBy.apiapi]].map(([k,s],i)=>`<button data-hard="${i}" aria-pressed="${stage.hard===i}"><b>${k}</b><span>${seedPic(mode==='3'?SEED[i+1].id:s.id)}×1</span></button>`).join('')}</div>`}
  <h3 class="gh">${n===1?'Pick your animal':mine&&take?'Choose your 3 defenders':'Pick your team of 3'}</h3>
  <div class="pick" id="pickGrid">${own.map(id=>{const lv=S.found[id].lvl||1,st=W.statFor(id,lv);return `<button class="pk ${tierC(byId[id])}" data-pk="${id}" style="--p:${WG_PLATE[id]}"><span class="ord" hidden></span><span class="pkart">${WG_PIC(id,lv)}</span><b class="pkn">${nickOf(id)?esc(nickOf(id)):byId[id].n}</b><span class="pks">${lv>=15?CH:FM[id].f[AGE(lv)].tag}</span><span class="pkl">Lv ${lv} ${typeTag(id)}</span>${statBox(st)}</button>`;}).join('')}</div>
  <div class="gobar"><button class="next" id="goTeam" disabled>${take&&mine?'Place my defenders':'Start'}</button></div>`;$('arena').scrollTop=0;}
function togglePick(id){const n=stage.mode==='1'?1:3,i=stage.pick.indexOf(id);if(i>=0)stage.pick.splice(i,1);else if(n===1)stage.pick=[id];else if(stage.pick.length<n)stage.pick.push(id);
  document.querySelectorAll('[data-pk]').forEach(b=>{const k=stage.pick.indexOf(b.dataset.pk),o=b.querySelector('.ord');b.classList.toggle('sel',k>=0);o.hidden=k<0;o.textContent=k+1;});const g=$('goTeam');if(g)g.disabled=stage.pick.length!==n;}
$('stageBody').addEventListener('click',ev=>{const m=ev.target.closest('[data-mode]');if(m){pickMode(m.dataset.mode);return;}const h=ev.target.closest('[data-hard]');if(h){stage.hard=+h.dataset.hard;document.querySelectorAll('[data-hard]').forEach(b=>b.setAttribute('aria-pressed',b===h));}});
function goTeam(){const h=stage.holder,take=stage.mode==='take',n=stage.mode==='1'?1:3;if(stage.pick.length!==n)return;
  if(take&&isMine(h)){claim(stage.pick.slice()).then(ok=>{if(ok){toast('Your 3 defenders are on the stage.');openStage();}else toast("Couldn't place your defenders: "+stage.why);});return;}
  const me=stage.pick.map(id=>({species:id,lvl:S.found[id].lvl||1,name:nickOf(id)})),skip=stage.pick.slice(),dl=[-1,0,2][stage.hard||0];
  const foe=take?teamOf(h):me.map(x=>{const r=rival(x.lvl+dl,skip);skip.push(r.species);return r;});
  const id=stage.pick.slice(),hard=stage.hard||0;startBattle({me,foe,foeName:take?h.holder_name||WARDEN:WARDEN,take,hard,ids:id});}
/* ---------- the match itself ---------- */
const BT={off:null};
const vsAdv=(a,b)=>{const t={water:'mud',mud:'air',air:'water'};return t[TYPE[a]]===TYPE[b]?1:t[TYPE[b]]===TYPE[a]?-1:0;};
function dmgOf(a,b,kind){const ad=vsAdv(a.id,b.id),m=ad>0?1.3:ad<0?.85:1,t=ad>0?1:ad<0?1.2:1,g=kind==='power'?1.75:1;return Math.round(Math.max(b.st.hp*(kind==='power'?.16:.09),(a.st.atk*m-b.st.def*.42)*g*(.88+Math.random()*.24)/3.4*t)*(b.guard?.45:1));}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function startBattle(o){const mode=o.me.length,mk=x=>{const st=W.statFor(x.species,x.lvl);return {id:x.species,lvl:x.lvl,name:petName(x.name),st,e:st.hp,c:1,guard:false};},T=[o.me.map(mk),o.foe.slice(0,mode).map(mk)];let dead=false,pick=null,aim=0,fast=1;
  const nm=u=>u.name?esc(u.name):FM[u.id].f[AGE(u.lvl)].n,sh=u=>u.name?esc(u.name):byId[u.id].n,tg=u=>u.name?esc(u.name):mode===3?FM[u.id].s:byId[u.id].n;
  $('aTitle').textContent=o.take?'Take the stage':mode===1?'1 v 1 match':'3 v 3 match';
  $('stageBody').innerHTML=`<div class="bt m${mode}"><div class="bt-box" id="btBox"><div class="bt-sky"></div><div class="bt-3d"></div><div class="bt-dim"></div>${T.map((S2,s)=>S2.map((u,i)=>`<div class="bt-tag s${s}" data-u="${s}${i}" hidden><b>${tg(u)}</b><em>Lv ${u.lvl}</em><div class="hpb"><i style="width:100%"></i></div></div>`).join('')).join('')}<div class="bt-say" aria-hidden="true"></div><p class="bt-wait">Getting the stage ready…</p></div>
  <p class="bt-msg" id="btMsg" role="status">${mode===1?'':'Tap an animal on the other team to choose who to hit. '}Get ready!</p><div class="bt-moves" id="btMoves"></div><button class="ghost" id="btQuit">Leave the match</button></div>`;$('arena').scrollTop=0;
  const Q=s=>$('stageBody').querySelector(s),tagEl=(s,i)=>Q(`[data-u="${s}${i}"]`),msg=t=>{const e=$('btMsg');if(e)e.innerHTML=t;},alive=s=>T[s].map((u,i)=>u.e>0?i:-1).filter(i=>i>=0);
  let C=null;const stop=()=>{dead=true;BT.off=null;if(pick)pick(null);};BT.off=stop;$('btQuit').onclick=()=>openStage();
  const hp=(s,i)=>{const u=T[s][i],e=tagEl(s,i);if(!e)return;const p=Math.max(0,u.e/u.st.hp*100),b=e.querySelector('.hpb i');b.style.width=p+'%';b.className=p<30?'lo':p<60?'mi':'';e.classList.toggle('out',u.e<=0);if(u.e<=0)e.querySelector('em').textContent='Resting';};
  try{C=await WGNEW.battle(Q('.bt-box'),{mode,time:timeNow(),me:T[0],foe:T[1]});}catch(e){console.error('The match could not start',e);if(!dead){msg('The match could not start. Please try again.');}return;}
  if(dead)return;Q('.bt-wait')?.remove();
  C.onplace=()=>{const P=C.spots();P.forEach((S2,s)=>S2.forEach((p,i)=>{const e=tagEl(s,i);if(!e)return;e.hidden=false;e.style.left=Math.max(mode===3?16:22,Math.min(mode===3?84:78,p[0]))+'%';e.style.top=Math.max(11,p[1])+'%';}));};
  C.onhit=(s,i,d,ad,big)=>{const e=tagEl(s,i);if(!e)return;hp(s,i);const n=document.createElement('span');n.className='bt-num'+(big?' big':'');n.textContent='−'+d;n.style.left=e.style.left;n.style.top=`calc(${e.style.top} + 34px)`;Q('.bt-box').append(n);setTimeout(()=>n.remove(),1000);sfx(big?'power':'bonk');};
  C.onsay=(s,t)=>{const e=Q('.bt-say');if(!e)return;e.textContent=t+'!';e.className='bt-say s'+s;void e.offsetWidth;e.classList.add('on');sfx('charge');};C.ondim=v=>{const e=Q('.bt-dim');if(e)e.style.opacity=v;};
  C.ontap=(s,i)=>{if(s===1&&pick&&T[1][i].e>0&&mode===3){aim=i;C.turn(0,cur,aim);hint();}};
  let cur=0;const hint=()=>{const a=T[0][cur],b=T[1][aim],ad=vsAdv(a.id,b.id);msg(`<b>${nm(a)}</b>, your turn!${mode===3?` You will hit ${sh(b)}.`:''} ${ad>0?`<span class="good">${TN2[TYPE[a.id]]} beats ${TN2[TYPE[b.id]].toLowerCase()}. Great match!</span>`:ad<0?`<span class="bad">${TN2[TYPE[b.id]]} beats ${TN2[TYPE[a.id]].toLowerCase()}. Be careful!</span>`:''}`);};
  const buttons=u=>{const e=$('btMoves');if(!e)return;const F=u&&FM[u.id].f[AGE(u.lvl)];e.innerHTML=[['quick','Quick hit','Always ready'],['power',F?F.p:'Power',u?`<span class="chg" aria-label="${u.c} of 3 power">${[0,1,2].map(i=>`<i class="${i<u.c?'on':''}"></i>`).join('')}</span>`:''],['guard','Hold firm','Take less, charge up']].map(([k,n,s])=>`<button data-k="${k}" ${!u||(k==='power'&&u.c<3)?'disabled':''}${k==='power'&&u&&u.c>=3?' class="hot"':''}><b>${n}</b><small>${s}</small></button>`).join('');};
  buttons(null);$('btMoves').onclick=ev=>{const b=ev.target.closest('button');if(b&&!b.disabled&&pick){sfx('tap');const p=pick;pick=null;p(b.dataset.k);}};
  await C.intro();if(dead)return;
  const turnOf=[0,0];const next=s=>{for(let k=0;k<mode;k++){const i=(turnOf[s]+k)%mode;if(T[s][i].e>0){turnOf[s]=(i+1)%mode;return i;}}return -1;};
  const doMove=async(s,i,ti,kind)=>{const u=T[s][i],v=T[1-s][ti];u.guard=false;const ad=vsAdv(u.id,v.id);let d=0,ko=false;
    if(kind==='guard'){u.guard=true;u.c=Math.min(3,u.c+2);msg(`<b>${nm(u)}</b> holds firm and charges up.`);}
    else{d=dmgOf(u,v,kind);v.e=Math.max(0,v.e-d);ko=v.e<=0;u.c=kind==='power'?0:Math.min(3,u.c+1);msg(`<b>${nm(u)}</b> uses ${kind==='power'?`<b>${FM[u.id].f[AGE(u.lvl)].p}</b>`:'a quick hit'}!${v.guard?` ${nm(v)} is holding firm.`:''}`);}
    await C.act({s,i,ti,kind,dmg:d,adv:ad,ko});if(dead)return;if(ko){sfx('wrong');msg(`${s?'Your':'Their'} <b>${nm(v)}</b> is tired and sits down for a nap.`);await wait(700);}};
  for(let r=0;r<200&&!dead;r++){
    cur=next(0);if(T[1][aim].e<=0||mode===1)aim=alive(1).sort((x,y)=>vsAdv(T[0][cur].id,T[1][y].id)-vsAdv(T[0][cur].id,T[1][x].id))[0];
    C.turn(0,cur,aim);buttons(T[0][cur]);hint();const k=await new Promise(res=>pick=res);if(dead||!k)return;buttons(null);await doMove(0,cur,aim,k);if(dead)return;if(!alive(1).length)break;
    const f=next(1),u=T[1][f],to=alive(0),ti=to[Math.floor(Math.random()*to.length)];C.turn(1,f,ti);await wait(380);if(dead)return;
    await doMove(1,f,ti,u.c>=3&&Math.random()<.8?'power':u.c<3&&u.e<u.st.hp*.6&&Math.random()<.22?'guard':'quick');if(dead)return;if(!alive(0).length)break;}
  const win=alive(1).length===0;BT.off=stop;$('btQuit')?.remove();$('btMoves').innerHTML='';sfx(win?'win':'wrong');msg(win?'<b>You win!</b>':'<b>Good try!</b> Your team needs a rest.');await C.cheer(win?0:1);if(dead)return;BT.off=null;
  if(win)did('battle');let prize=null;const k=day();
  if(win&&!o.take&&k.won<5){k.won++;prize=SEED[Math.min(4,o.hard+(mode===3?1:0))];giveSeed(prize.id,1);}
  if(win&&o.take){stage.b={me:T[0],foe:T[1],foeName:o.foeName};giveSeed('tumu',1);takeStage(o,T);return;}
  if(!win&&o.take)stage.cool=Date.now()+30000;
  $('stageBody').insertAdjacentHTML('beforeend',`<div class="btend ${win?'w':'l'}">${prize?`<span class="prz">${seedPic(prize.id)}</span>`:''}<h2>${win?'You win!':'Good try!'}</h2><p>${win?(prize?`You earned a ${prize.n} seedling (+${prize.xp} XP).`:'You already earned your 5 match seedlings today. Well played!'):o.take?`${esc(o.foeName)} keeps the stage. Rest for 30 seconds, then try again.`:'Plant seedlings to make your animals stronger, then try again.'}</p><div><button class="next" id="btAgain">${win?'Play again':'Try again'}</button><button class="ghost" id="stageDone">Back to the stage</button></div></div>`);$('btMsg')?.remove();
  $('btAgain').onclick=()=>{if(o.take){openStage();return;}stage.mode=String(mode);stage.hard=o.hard;stage.pick=o.ids.slice();goTeam();};$('stageBody').querySelector('.btend').scrollIntoView({block:'nearest'});$('btAgain').focus();}
function takeStage(o,T){claim(o.ids).then(ok=>{if(!ok){$('stageBody').innerHTML=`<p><b>You won!</b> But the stage couldn't be taken: ${esc(stage.why||'unknown problem')}.</p><button class="next" id="stageDone">Back to the stage</button>`;return;}
  const before=BADGES.filter(b=>W.badgeEarned(b,S)).map(b=>b.id);S.stageWins=(S.stageWins||0)+1;save();syncScore();const nb=BADGES.filter(b=>W.badgeEarned(b,S)&&!before.includes(b.id));
  $('stageBody').innerHTML=`<div class="win"><svg class="trophy" viewBox="0 0 120 120"><path d="M30 20h60v20c0 22-14 36-30 36S30 62 30 40Z" fill="#f2b93b"/><path d="M30 26H14c0 18 8 26 18 28M90 26h16c0 18-8 26-18 28" fill="none" stroke="#f2b93b" stroke-width="6"/><rect x="52" y="76" width="16" height="16" fill="#c9861a"/><rect x="36" y="92" width="48" height="12" rx="3" fill="#0f4a3c"/><path d="M60 32l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#fff3c4"/></svg>
  <h2>You hold ${STG.name}!</h2><p>${T[0].map(x=>called(x.id,x.name)).join(', ')} beat ${esc(o.foeName)}\u2019s team. They guard the stage now.</p><p class="bonus">+150 points on the leaderboard and a Tumu seedling${nb.length?' · New badge: '+nb.map(b=>b.n).join(', '):''}</p><button class="next" id="stageDone">Back to the stage</button></div>`;$('arena').scrollTop=0;});}
{const x=$('closeArena');x.addEventListener('click',()=>{BT.off&&BT.off();});addEventListener('keydown',ev=>{if(ev.key==='Escape'){BT.off&&BT.off();$('nursery').classList.remove('on');}});}
seedBadge();
/* ---------- player against player, on the 3D stage. Supabase works out every round; this only shows what happened ---------- */
const DV={id:null,C:null,shown:0,busy:false,ended:false,t:0};
function duGone(){clearInterval(DV.t);DV.id=null;DV.C=null;DV.busy=false;DV.ended=false;if($('duBox'))$('duBody').innerHTML='';}
const duNm=c=>FM[c.sp].f[AGE(c.lvl)].n;
function duelShow(){const d=DU.d;if(!d){if(DU.id)duShowOv();return;}const me=DU.me,them=me==='a'?'b':'a',their=esc(d[them+'_name']);$('duTitle').textContent=`${d.a_name} vs ${d.b_name}`;
  if(['fighting','pick','done'].includes(d.state)&&d.b_bet){duShowOv();if(DV.id!==d.id||!$('duBox'))duBuild(d,me,them);else duPump();return;}
  duGone();$('duBody').innerHTML=d.state==='invited'?`<p>Waiting for <b>${their}</b> to answer your challenge\u2026</p><button class="ghost" id="duCancel">Cancel the challenge</button>`:`<p>${d.state==='declined'?`${their} said no thanks, so nothing was bet.`:d.state==='cancelled'?'The challenge was cancelled, so nothing was bet.':'Nobody answered in time, so nothing was bet.'}</p>`;duShowOv();}
async function duBuild(d,me,them){duGone();DV.id=d.id;DV.shown=(d.log||[]).length;DV.busy=true;const my=[d[me+'_bet'],d[them+'_bet']],n=d.n,run=DV.run=(DV.run||0)+1;
  DV.T=my.map(b=>b.map(c=>({id:c.sp,lvl:c.lvl,max:W.statFor(c.sp,c.lvl).hp,e:0})));
  $('duBody').innerHTML=`<div class="bt m${n>1?3:1}"><div class="bt-box" id="duBox"><div class="bt-sky"></div><div class="bt-3d"></div><div class="bt-dim"></div>${DV.T.map((L,s)=>L.map((u,i)=>`<div class="bt-tag s${s}" data-u="${s}${i}" hidden><b>${n>1?FM[u.id].s:byId[u.id].n}</b><em>Lv ${u.lvl}</em><div class="hpb"><i></i></div></div>`).join('')).join('')}<div class="bt-say" aria-hidden="true"></div><p class="bt-wait">Getting the stage ready…</p></div>
  <div class="dutime" id="duTime" hidden><i></i><b></b></div><p class="bt-msg" id="duMsg" role="status">${esc(d[me+'_name'])} against ${esc(d[them+'_name'])}. Get ready!</p><div id="duAct"></div></div>`;
  const Q=s=>$('duBody').querySelector(s),tag=(s,i)=>Q(`[data-u="${s}${i}"]`);
  DV.hp=(s,i)=>{const u=DV.T[s][i],e=tag(s,i);if(!e)return;const p=Math.max(0,u.e/u.max*100),b=e.querySelector('.hpb i');b.style.width=p+'%';b.className=p<30?'lo':p<60?'mi':'';e.classList.toggle('out',u.e<=0);e.querySelector('em').textContent=u.e<=0?'Resting':'Lv '+u.lvl;};
  DV.sync=()=>{const x=DU.d;[x[me+'_hp'],x[them+'_hp']].forEach((h,s)=>(h||[]).forEach((v,i)=>{DV.T[s][i].e=v|0;DV.hp(s,i);if((v|0)<=0)DV.C&&DV.C.rest(s,i);}));};
  let C;try{C=await WGNEW.battle(Q('.bt-box'),{mode:n,time:timeNow(),me:DV.T[0],foe:DV.T[1]});}catch(e){console.error('The match could not be shown',e);if(DV.run===run){DV.busy=false;DV.C=null;duPump();}return;}
  if(DV.run!==run||DV.id!==d.id)return;DV.C=C;C.speed=1.35;Q('.bt-wait')?.remove();
  C.onplace=()=>C.spots().forEach((L,s)=>L.forEach((p,i)=>{const e=tag(s,i);if(!e)return;e.hidden=false;e.style.left=Math.max(n>1?16:22,Math.min(n>1?84:78,p[0]))+'%';e.style.top=Math.max(11,p[1])+'%';}));
  C.onhit=(s,i,v,ad,big)=>{const u=DV.T[s][i],e=tag(s,i);if(!e)return;u.e=DV.ko?0:Math.max(1,u.e-v);DV.hp(s,i);const x=document.createElement('span');x.className='bt-num'+(big?' big':'');x.textContent='−'+v;x.style.left=e.style.left;x.style.top=`calc(${e.style.top} + 34px)`;Q('.bt-box').append(x);setTimeout(()=>x.remove(),1000);sfx(big?'power':'bonk');};
  C.onsay=(s,t)=>{const e=Q('.bt-say');if(!e)return;e.textContent=t+'!';e.className='bt-say s'+s;void e.offsetWidth;e.classList.add('on');sfx('charge');};C.ondim=v=>{const e=Q('.bt-dim');if(e)e.style.opacity=v;};
  DV.sync();clearInterval(DV.t);DV.t=setInterval(duClock,250);if(!DV.shown){sfx('rank');await C.intro();}if(DV.run!==run)return;DV.busy=false;duPump();}
function duClock(){const d=DU.d,e=$('duTime');if(!e||!d)return;const on=d.state==='fighting'&&!DV.busy;e.hidden=!on;if(!on)return;const left=Math.max(0,(Date.parse(d.deadline)-(Date.now()+DU.off))/1000);DV.len=Math.max(DV.len||20,left);e.querySelector('i').style.width=Math.min(100,left/DV.len*100)+'%';e.querySelector('b').textContent=Math.ceil(left)+' s';e.classList.toggle('hurry',left<6);}
/* plays every round that has not been shown yet, then lets the player choose again */
async function duPump(){if(DV.busy||!$('duBox'))return;const run=DV.run;DV.busy=true;
  try{while(DV.run===run&&DV.C&&DV.shown<(DU.d.log||[]).length){const L=DU.d.log;if(L.length-DV.shown>2){DV.shown=L.length;break;}duBtns(null);await duRound(L[DV.shown]);DV.shown++;}}catch(e){console.error('Round could not be shown',e);DV.shown=(DU.d.log||[]).length;}
  if(DV.run!==run)return;DV.busy=false;DV.sync();duChoose();}
async function duRound(x){const me=DU.me,C=DV.C,mi=me==='a'?x.ai:x.bi,ti=me==='a'?x.bi:x.ai,mv=me==='a'?[x.am,x.bm]:[x.bm,x.am],hit=me==='a'?[x.tb,x.ta]:[x.ta,x.tb],koS=x.ko?(x.ko===me?0:1):-1;
  const T=DV.T,at=[mi,ti],their=esc(DU.d[(me==='a'?'b':'a')+'_name']),say=t=>{const e=$('duMsg');if(e)e.innerHTML=t;},who=s=>s?`${their}\u2019s <b>${duNm({sp:T[1][ti].id,lvl:T[1][ti].lvl})}</b>`:`Your <b>${duNm({sp:T[0][mi].id,lvl:T[0][mi].lvl})}</b>`;C.turn(null);
  /* the hit that makes an animal rest always comes last */
  for(const s of koS===0?[0,1]:koS===1?[1,0]:x.r%2?[0,1]:[1,0]){const m=mv[s],i=at[s],j=at[1-s],ko=koS===1-s,u=T[s][i];if(!$('duBox'))return;
    say(`${who(s)} ${m==='power'?`uses <b>${FM[u.id].f[AGE(u.lvl)].p}</b>!`:m==='brace'?'holds firm and taps back.':'goes for a quick hit!'}`);DV.ko=ko;
    if(m==='brace')await C.act({s,i,ti:j,kind:'guard'});await C.act({s,i,ti:j,kind:m==='power'?'power':'quick',dmg:hit[s],adv:0,ko});DV.ko=false;
    if(ko){sfx(s?'wrong':'right');say(`${who(1-s)} is tired and sits down for a nap.`);await wait(650);}}}
function duBtns(u,off){const e=$('duAct');if(!e)return;const k=u?u.id+u.lvl+(off?1:0):'x';if(e.dataset.k===k)return;e.dataset.k=k;const F=u&&FM[u.id].f[AGE(u.lvl)];
  e.innerHTML=`<div class="bt-moves">${[['steady','Quick hit','Safe choice'],['power',F?F.p:'Power','Hits hard, but takes more'],['brace','Hold firm','Takes half, hits softly']].map(([m,n,s])=>`<button data-dmove="${m}" ${!u||off?'disabled':''}><b>${n}</b><small>${s}</small></button>`).join('')}</div>`;}
function duChoose(){const d=DU.d,me=DU.me,them=me==='a'?'b':'a',their=esc(d[them+'_name']),msg=$('duMsg');if(!msg)return;
  if(d.state==='fighting'){const mi=d[me+'i'],ti=d[them+'i'],u=DV.T[0][mi],v=DV.T[1][ti];if(!u||!v)return;DV.C&&DV.C.turn(0,mi,ti);const ready=d[me+'_ready'],ad=vsAdv(u.id,v.id);duBtns(u,ready);
    msg.innerHTML=ready?`Move chosen. Waiting for ${their}\u2026`:`Round ${d.round}. Choose a move for your <b>${duNm({sp:u.id,lvl:u.lvl})}</b>.${d[them+'_ready']?` ${their} is ready.`:''} ${ad>0?`<span class="good">${TN2[TYPE[u.id]]} beats ${TN2[TYPE[v.id]].toLowerCase()}. Great match!</span>`:ad<0?`<span class="bad">${TN2[TYPE[v.id]]} beats ${TN2[TYPE[u.id]].toLowerCase()}. Be careful!</span>`:''}`;return;}
  const won=d.winner===duMyId(),lb=d[(d.winner===d.a_id?'b':'a')+'_bet']||[],left=d.note==='left',k=d.state+d.picked,e=$('duAct');if(!e||e.dataset.k===k)return;e.dataset.k=k;$('duTime').hidden=true;
  if(!DV.ended){DV.ended=true;sfx(won?'win':'wrong');if(DV.C){DV.busy=true;const run=DV.run;Promise.race([DV.C.cheer(won?0:1),wait(4500)]).then(()=>{if(DV.run===run){DV.busy=false;duPump();}});}}
  msg.innerHTML=left?(won?`${their} left the match, so you win.`:'You missed two rounds, so the match is over.'):won?'<b>You win the match!</b>':`<b>Good try!</b> ${their} wins this one.`;
  if(d.state==='pick')e.innerHTML=won?`<div class="btend w"><h2>You win!</h2><p>Choose one of ${their}\u2019s animals to keep. If you don\u2019t pick within 2 minutes, you get the highest level one.</p><div class="trgrid">${lb.map(c=>`<button class="trpick ${tierC(byId[c.sp])}" data-dpick="${c.sp}" style="--p:${WG_PLATE[c.sp]}">${WG_PIC(c.sp,c.lvl)}<b>${esc(byId[c.sp].n)}</b><span>Lv ${c.lvl}</span></button>`).join('')}</div></div>`:`<div class="btend l"><h2>Good try!</h2><p>${their} is choosing one of your bet animals\u2026</p></div>`;
  else{const c=lb.find(x=>x.sp===d.picked)||{sp:d.picked,lvl:1},n=esc((byId[c.sp]||{n:''}).n.toLowerCase());e.innerHTML=`<div class="btend ${won?'w':'l'}"><span class="wonpic">${WG_PIC(c.sp,c.lvl)}</span><h2>${won?'It\u2019s yours!':'Good try!'}</h2><p>${won?`${their}\u2019s level ${c.lvl} ${n} is in your field guide now.`:`${their} took your level ${c.lvl} ${n}. Win another one and grow it again!`}</p><div><button class="next" id="duDone">Back to the stage</button></div></div>`;$('duDone').onclick=()=>{$('duel').classList.remove('on');duGone();DU.d=null;openStage();};}}
/* ---------- other players: easy to spot, and easy to find ---------- */
/* two rangers on the same spot stand side by side instead of one hiding the other */
function peersSpread(){const used=[S.pos];for(const mk of PEERS.markers.values()){if(!mk._p)continue;let p=mk._p;for(let i=0;i<9&&used.some(u=>dist(u,p)<9);i++){const a=-.35+i*.9*(i%2?1:-1),r=11+Math.floor(i/3)*3;p=[mk._p[0]+Math.cos(a)*r,mk._p[1]+Math.sin(a)*r*.7];}used.push(p);if(!mk._s||dist(mk._s,p)>.3){mk._s=p;mk.setLatLng(toLL(p));}}}
function peersPill(){const b=$('peerPill');if(!b)return;const L=[...PEERS.markers].filter(([k,m])=>m._p).map(([k,m])=>({k,n:m._n,d:dist(m._p,S.pos),p:m._p})).sort((a,b)=>a.d-b.d);b.hidden=!L.length;if(!L.length){$('peerList').hidden=true;return;}
  b.querySelector('span').textContent=L.length===1?`${L[0].n} is here`:`${L.length} players here`;
  const l=$('peerList');if(l.hidden)return;const sig=L.map(x=>x.k+x.n).join();if(l.dataset.sig!==sig){l.dataset.sig=sig;l.innerHTML=L.map(x=>`<button data-peer="${esc(x.k)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l6 9h-4v9h-4v-9H6Z" fill="currentColor"/></svg><b>${esc(x.n)}</b><small></small></button>`).join('');}
  L.forEach((x,i)=>{const b=l.children[i];b.querySelector('svg').style.transform=`rotate(${x.d<4?0:relAngle(x.p)}deg)`;b.querySelector('small').textContent=x.d<8?'Next to you':Math.round(x.d)+' m, '+relDir(x.p);});}
$('peerPill').addEventListener('click',()=>{const l=$('peerList');l.hidden=!l.hidden;$('peerPill').setAttribute('aria-expanded',!l.hidden);peersPill();});
$('peerList').addEventListener('click',ev=>{const b=ev.target.closest('[data-peer]');if(b){$('peerList').hidden=true;openProfile(b.dataset.peer);}});
setInterval(()=>{peersSpread();peersPill();},700);
/* says plainly why nobody can be seen */
function peerWhy(){if(!LB.enabled)return '';if(LB.isAnon()||!S.nickLocked)return 'Log in so you and other rangers can see each other.';if(S.share===false)return 'You are hidden. Turn on the switch above so others can see you.';if(PEERS.st&&PEERS.st!=='SUBSCRIBED')return 'The live connection dropped. Trying again\u2026';return '';}
if(!LB.enabled)gpsGate();
}
