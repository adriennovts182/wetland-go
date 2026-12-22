/* Connects the new 3D look to the game. The game calls WGNEW.meet, WGNEW.mood and WGNEW.card. */
import * as T from 'three';import {stage,CW,CH} from './stage.js?v=1797934700';import {scene,plate} from './scene.js?v=1797934700';import {CARDS} from './cards-data.js?v=1797934700';import {solid} from './solid.js?v=1797934700';import {bakau} from './bakau.js?v=1797934700';
let uid=0;const by=Object.fromEntries(CARDS.map(c=>[c.id,c])),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* one 3D canvas, moved to wherever an animal is on show */
let gl=null,cv=null,live=null,job=0,on=false,last=0,yawBy=()=>0;
const show=(box,id,time,lift,still,place)=>open(box,()=>stage(gl,id,by[id].yaw,time,lift),still,place);
async function open(box,make,still,place){
  const me=++job;if(live){live.free();live=null}if(!gl){cv=document.createElement('canvas');gl=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true});gl.setPixelRatio(Math.min(devicePixelRatio,2))}
  cv.hidden=true;box.append(cv);const a=await make();if(me!==job){a.free();return}
  live=a;place();a.a.update(.01);a.draw();cv.hidden=false;if(still)still.remove();if(!on){on=true;last=performance.now();requestAnimationFrame(tick)}}
function tick(t){if(!live||!cv.isConnected||cv.offsetParent===null){on=false;if(live&&!(cv.isConnected&&cv.offsetParent)){live.free();live=null}return}
  const d=Math.min((t-last)/1000,.05);last=t;if(!document.hidden&&(!calm||live.a.busy)){live.a.talking=!!document.querySelector('#cam.on #bubble.talk');live.a.update(d);live.draw(yawBy())}requestAnimationFrame(tick)}
const setSize=(w,h)=>{const r=gl.getSize(new T.Vector2());if(Math.round(w)!==r.x||Math.round(h)!==r.y)gl.setSize(Math.round(w),Math.round(h),false);cv.style.width=w+'px';cv.style.height=h+'px'};
/* meeting an animal */
const KIND={lagoon:'water',edge:'water',fixed:'water'};let ro=null;
function meet(sp,z,time){const c=by[sp.id];if(!c)return false;const an=document.getElementById('animal'),sc=document.getElementById('scene'),kind=sp.id==='archerfish'?'under':KIND[z]||z;
  document.getElementById('sceneBg').innerHTML=`<svg viewBox="0 88 352 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${scene(kind,time,kind==='sky'||(c.perch&&kind!=='mud'),'m'+sp.id+(++uid))}</svg>`;
  an.classList.remove('has-spr');an.classList.add('live3d');an.innerHTML=`<img src="look/still/${sp.id}.webp" alt="${sp.n}">`;const img=an.firstChild;
  const place=()=>{const W=sc.clientWidth,H=sc.clientHeight;if(!W)return;const k=Math.max(W/352,H/340),a=Math.min(k,H*.60/300,W/330);for(const e of[cv,img])if(e&&e.isConnected){e.style.left=W/2-CW/2*a+'px';e.style.top=H-19*k-441*a+'px';e.style.width=CW*a+'px';e.style.height=CH*a+'px'}if(cv&&cv.parentNode===an)setSize(CW*a,CH*a)};
  if(ro)ro.disconnect();ro=new ResizeObserver(place);ro.observe(sc);yawBy=()=>0;show(an,sp.id,time,kind==='under'?58:0,img,place).catch(e=>console.warn('3D could not start',e));an.onclick=()=>live&&live.a.joy();return true}
function mood(m){if(!live)return false;m==='happy'?live.a.joy():live.a.sad();return true}
/* the collectible card */
const IC=['<path d="M2 15L22 8L8 20Z" fill="#ffb347"/><circle cx="6" cy="11" r="4.5" fill="#ffd98a"/>','<path d="M12 2L21 5V12Q20 19 12 23Q4 19 3 12V5Z" fill="#9fc3ff"/><path d="M12 5V20" stroke="#4d6fae" stroke-width="2"/>','<path d="M13 1L4 14H11L9 23L20 9H13Z" fill="#8ff0b4"/>'];
const fan=C=>`<svg viewBox="0 0 320 156" aria-hidden="true">${[0,8,1,7,2,6,3,5,4].map(i=>`<g transform="translate(160 158) rotate(${(i-4)*17})"><path d="M0 0C-17-45-20-112 0-146C20-112 17-45 0 0Z" fill="${C[Math.min(4-Math.abs(i-4),C.length-1)]}" stroke="#33261f" stroke-width="2.4"/><path d="M0 0V-138" stroke="#fff" stroke-width="2" opacity=".6"/><path d="M0-52l-11-12M0-52l11-12M0-78l-12-13M0-78l12-13M0-104l-10-11M0-104l10-11" stroke="#fff" stroke-width="1.6" opacity=".4"/></g>`).join('')}</svg>`;
function card(el,id,lvl,nick){const c=by[id],v=c.st&&c.st[lvl-1],tc=c.tier==='Always there'?'always':c.tier.toLowerCase(),name=nick||c.n;
  el.innerHTML=`<div class="k-area"><div class="k-wrap k-t-${tc}" style="--p:${plate(c.time)};--foil:${v?[0,.1,.2,.32,.6][lvl-1]:.25}"><div class="k-cd">
  <div class="k-side k-front"><div class="k-frame"><div class="k-pic"><svg class="k-scene" viewBox="0 0 352 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${scene(c.scene,c.time,c.perch,'c'+id+(++uid))}</svg></div></div><div class="k-foil"></div><div class="k-bird"><img src="look/still/${id}.webp" alt=""></div>
  <div class="k-top"><span class="k-rare">${c.tier==='Rare'?'★ ':''}${c.tier}</span>${v?`<span class="k-lv">Lv ${lvl}</span>`:''}</div><button class="k-tap" aria-label="Make the ${c.n.toLowerCase()} move"></button>
  <div class="k-plate">${v?`<div class="k-pips" aria-hidden="true">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 12 26"><path d="M6 25C1 18 0 7 6 1C12 7 11 18 6 25Z" fill="${i<=lvl?'#ffd873':'#ffffff30'}"/><path d="M6 25V6" stroke="#0008"/></svg>`).join('')}</div>`:''}<h2 class="${name.length>17?'k-long':''}"></h2><i>${nick?c.n:c.s}</i><div class="k-st">${v?['Attack','Defence','Energy'].map((n,i)=>`<div><svg viewBox="0 0 24 24" aria-hidden="true">${IC[i]}</svg><b>${v[i]}</b><span>${n}</span></div>`).join(''):'<p>A tree, so it has no levels or stats.</p>'}</div></div></div>
  <div class="k-side k-back" inert><div class="k-frame"><div class="k-pic"><h3>Did you know?</h3><p>${c.know}</p><div class="k-art">${c.fan?fan(c.fan):`<img src="look/turn/${id}.webp" alt="">`}</div><h3>How to spot it</h3><p>${c.spot}</p><dl>${[['Lives in',c.live],['Look at',c.when],['Family',c.g],c.note&&['Good to know',c.note]].filter(Boolean).map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div></div></div>
  </div></div><button class="k-flip">Flip card</button></div>`;
  const q=s=>el.querySelector(s),w=q('.k-wrap'),cd=q('.k-cd'),box=q('.k-bird'),F=q('.k-front'),B=q('.k-back');q('h2').textContent=name;
  const place=()=>{const f=w.clientWidth/23.25;cv.style.left=cv.style.top='0px';if(f)setSize(27.25*f,31.375*f)};if(ro)ro.disconnect();ro=new ResizeObserver(()=>{if(cv&&cv.parentNode===box){place();live&&live.draw(yawBy())}});ro.observe(w);
  const rest=()=>{cd.classList.remove('k-live');w.style.setProperty('--rx',0);w.style.setProperty('--ry',0)},cl=x=>Math.max(-1,Math.min(1,x));w.onpointermove=e=>{if(calm)return;const r=w.getBoundingClientRect();cd.classList.add('k-live');w.style.setProperty('--rx',cl((e.clientX-r.left)/r.width*2-1));w.style.setProperty('--ry',cl((e.clientY-r.top)/r.height*2-1))};w.onpointerleave=w.onpointercancel=rest;
  q('.k-flip').onclick=e=>{rest();const t=cd.classList.toggle('k-turned');cd.style.setProperty('--flip',t?'180deg':'0deg');F.inert=t;B.inert=!t;e.target.textContent=t?'Show the front':'Flip card'};q('.k-tap').onclick=()=>live&&live.a.joy();
  yawBy=()=>+(w.style.getPropertyValue('--rx')||0)*.45;show(box,id,c.time,c.lift||0,box.firstChild,place).catch(e=>console.warn('3D could not start',e))}
/* Bakau Stage */
function arena(el,h,team,time,names){const own=h||'Wetland Warden',old=el.innerHTML;
  el.innerHTML=`<div class="bk"><svg class="bk-sky" viewBox="0 118 352 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${scene('water',time,false,'bk'+(++uid))}</svg><div class="bk-3d"><p class="bk-wait">Getting the stage ready…</p></div><div class="bk-ban"><svg viewBox="0 0 30 24" aria-hidden="true"><path d="M3 20L1 6L9 12L15 2L21 12L29 6L27 20Z" fill="#ffd23f" stroke="#7d500b" stroke-width="2" stroke-linejoin="round"/></svg><b></b></div>${team.map((t,i)=>`<span class="bk-nm" hidden><i>${i+1}</i><b></b></span>`).join('')}</div>`;
  const box=el.querySelector('.bk-3d'),bk=el.firstChild,N=[...el.querySelectorAll('.bk-nm')];el.querySelector('.bk-ban b').textContent=own;N.forEach((x,i)=>x.lastChild.textContent=names[i]);
  const place=()=>{const w=bk.clientWidth,hh=bk.clientHeight;if(!w||!live||!live.resize)return;cv.style.left=cv.style.top='0px';setSize(w,hh);live.resize(w,hh);live.spots().forEach((p,i)=>{N[i].style.left=p[0]+'%';N[i].style.top=p[1]+'%';N[i].hidden=false})};
  if(ro)ro.disconnect();ro=new ResizeObserver(()=>{if(cv&&cv.parentNode===box&&live&&live.resize){place();live.draw(yawBy())}});ro.observe(bk);let tx=0;yawBy=()=>tx;bk.onpointermove=e=>{if(!calm){const q=bk.getBoundingClientRect();tx=((e.clientX-q.left)/q.width*2-1)*.5}};bk.onpointerleave=()=>tx=0;bk.onclick=e=>{const q=bk.getBoundingClientRect();live&&live.hit&&live.hit((e.clientX-q.left)/q.width)};
  open(box,()=>bakau(gl,team,time),box.firstChild,place).catch(e=>{console.warn('The 3D stage could not start',e);if(el.isConnected)el.innerHTML=old})}
window.WGNEW={meet,mood,card,arena};document.dispatchEvent(new Event('wg-new'));
const ready=ok=>{if(ok===true)document.body.classList.add('has3d');window.__solid=1;document.dispatchEvent(new Event('wg-solid-ready'))};
solid(window.__m,20).then(()=>ready(true)).catch(e=>{console.error('The 3D map could not start',e);ready()});
