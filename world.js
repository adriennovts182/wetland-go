/* Wetland Go world map: a drawn, tilted wetland that follows the ranger.
   It offers the few Leaflet calls the game uses (map, marker, divIcon, circle, layerGroup),
   so the game logic stays the same while the map is our own drawing. */
(function(){
'use strict';
const LAT0=5.9856,LON0=116.0867,MLAT=111320,MLON=111320*Math.cos(LAT0*Math.PI/180);
const toM=ll=>{const a=Array.isArray(ll)?ll:[ll.lat,ll.lng];return [(a[1]-LON0)*MLON,(a[0]-LAT0)*MLAT];};
const toLL=m=>({lat:LAT0+m[1]/MLAT,lng:LON0+m[0]/MLON});
const TH=40*Math.PI/180,CT=Math.cos(TH),SN=Math.sin(TH),P=650,B=3,ZNEAR=4/3,ZFAR=.72;
const f=v=>Math.round(v*10)/10;
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const PAL={
  day:{haze:'#c3dccb',sky:'linear-gradient(rgba(168,214,234,.92) 0%,rgba(190,222,220,.6) 38%,rgba(195,220,203,0) 100%)',g:['#4a8f3c','#3d8035','#57a046','#438a39','#76bd57'],tc:['#4b8636','#5a9a3e','#7a9670'],th:['#84bd58','#93c862','#a8bf9c'],fl:['#5f8a3e','#4f7a35','#6b5233'],sh:'#1f4d22',w1:'#5cc6d6',w2:'#2a8fb2',we:'#c9f0f4',bw:['#5e3b1c','#d29a5c','#9a6534'],mud:['#a48c68','#8d7656'],ff:0},
  dawn:{haze:'#ddd6c2',sky:'linear-gradient(rgba(150,180,224,.9) 0%,rgba(238,200,170,.6) 40%,rgba(221,214,194,0) 100%)',g:['#4a8a3e','#3d7c37','#56994a','#43853b','#78b75b'],tc:['#4a8238','#58963f','#7a9270'],th:['#86ba5c','#93c562','#a6bb9a'],fl:['#62863f','#527637','#6a5234'],tt:'rgba(255,186,150,.1)',sh:'#244a25',w1:'#7ec2d4',w2:'#3d88ad',we:'#f3e6dc',bw:['#5e3b1c','#d29a5c','#9a6534'],mud:['#a48c68','#8d7656'],ff:0},
  dusk:{haze:'#d99a7a',sky:'linear-gradient(rgba(40,44,90,.92) 0%,rgba(150,100,120,.6) 42%,rgba(217,154,122,0) 100%)',g:['#2f5a3a','#284f33','#356341','#2b5636','#4f7d52'],tc:['#2c5232','#335d39','#4a5d4a'],th:['#4f7d4c','#5a8a55','#6d806a'],fl:['#3c5536','#33492f','#3a2e22'],tt:'rgba(70,40,70,.34)',sh:'#0f2416',w1:'#6a86b4',w2:'#2f4f7a',we:'#c7c9e0',bw:['#4a301a','#b98a5a','#7d5532'],mud:['#7d6a52','#6a5944'],ff:1},
  night:{haze:'#17243a',sky:'linear-gradient(rgba(7,13,34,.94) 0%,rgba(17,28,54,.6) 42%,rgba(23,36,58,0) 100%)',g:['#1d3a2c','#183224','#21412f','#1a3628','#2f5a40'],tc:['#17301f','#1c3824','#26322a'],th:['#2e5538','#345c3d','#3c4a40'],fl:['#1d3024','#18281d','#1a1510'],tt:'rgba(6,12,34,.55)',sh:'#050f08',w1:'#33507a',w2:'#1a2f52',we:'#5b7aa6',bw:['#2e2115','#86684a','#5a422a'],mud:['#4f4436','#423a2f'],ff:1}
};
const SCN={d:'dawn',y:'day',k:'dusk',n:'night'};
const RIVERS=[[[-300,40],[-220,52],[-150,40],[-110,10],[-60,-10],[0,-60],[40,-90],[100,-100],[150,-125],[190,-150],[240,-160],[300,-150],[360,-170]],[[147,17],[175,45],[200,58],[236,64],[262,90],[300,110],[350,118]]];
function crPath(pts){let d=`M${f(pts[0][0])},${f(-pts[0][1])}`;for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;const c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];d+=`C${f(c1[0])},${f(-c1[1])} ${f(c2[0])},${f(-c2[1])} ${f(p2[0])},${f(-p2[1])}`;}return d;}
function segX(a,b,c,d){const r=[b[0]-a[0],b[1]-a[1]],q=[d[0]-c[0],d[1]-c[1]],den=r[0]*q[1]-r[1]*q[0];if(Math.abs(den)<1e-9)return null;const t=((c[0]-a[0])*q[1]-(c[1]-a[1])*q[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;if(t<0||t>1||u<0||u>1)return null;return [a[0]+r[0]*t,a[1]+r[1]*t,Math.atan2(q[1],q[0])];}
const EXTRA_WATER=[[-120,45,34],[40,-80,28],[-60,-200,32],[150,-120,30],[-200,-140,26],[150,150,20],[237,112,13]];
const EDGE=60,GROUND={"x0": -335, "y0": -341, "x1": 404, "y1": 327};
function grow(h,d){const cx=h.reduce((a,p)=>a+p[0],0)/h.length,cy=h.reduce((a,p)=>a+p[1],0)/h.length;return h.map(p=>{const dx=p[0]-cx,dy=p[1]-cy,L=Math.hypot(dx,dy)||1;return [p[0]+dx/L*d,p[1]+dy/L*d];});}
const TREE={'rhizo-s':[60,74],'rhizo-m':[71,88],'rhizo-l':[84,100],'avi-s':[61,70],'avi-m':[61,82],'avi-l':[73,100],'brug':[67,104],'nipah-l':[64,66],'nipah-s':[44,46],'nipah-x':[71,74],'fern':[48,44],'flower':[82,84],'flower-y':[59,62]};
function blob(cx,cy,r,seed,n,j){n=n||11;j=j==null?.28:j;const R=rng(seed),pts=[];
  for(let k=0;k<n;k++){const a=2*Math.PI*k/n,rr=r*(1+(R()*2-1)*j);pts.push([cx+rr*Math.cos(a),cy+rr*Math.sin(a)]);}
  return smooth(pts);}
function smooth(pts){const n=pts.length,mid=i=>[(pts[i][0]+pts[(i+1)%n][0])/2,(pts[i][1]+pts[(i+1)%n][1])/2];
  let m=mid(n-1),d=`M${f(m[0])},${f(-m[1])}`;for(let i=0;i<n;i++){const q=mid(i);d+=`Q${f(pts[i][0])},${f(-pts[i][1])} ${f(q[0])},${f(-q[1])}`;}return d+'Z';}

function World(el){
  this.el=el;el.classList.add('w-map');el.innerHTML='<div class="w-sky"></div><div class="w-plane"><img class="w-img" alt="" draggable="false"><div class="w-ring"></div></div><canvas class="w-trees"></canvas><div class="w-shade"></div><div class="w-sprites"></div>';
  this.sky=el.querySelector('.w-sky');this.plane=el.querySelector('.w-plane');this.img=el.querySelector('.w-img');this.ringEl=el.querySelector('.w-ring');this.shade=el.querySelector('.w-shade');this.spr=el.querySelector('.w-sprites');this.cv=el.querySelector('.w-trees');this.timg={};
  this.c=[0,0];this.tgt=null;this.phi=0;this.phiT=0;this.Z=ZNEAR;this.ZT=ZNEAR;this.markers=new Set();this.clicks=[];this.dirty=true;this.key='';
  this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.addEventListener('click',ev=>{if(ev.target.closest('.w-mk'))return;const r=el.getBoundingClientRect(),m=this.unproject(ev.clientX-r.left,ev.clientY-r.top);if(!m)return;const ll=toLL(m);this.clicks.forEach(fn=>fn({latlng:ll,x:ev.clientX-r.left,y:ev.clientY-r.top}));});
  addEventListener('resize',()=>{this.dirty=true;});
  const loop=()=>{this.step();requestAnimationFrame(loop);};requestAnimationFrame(loop);
}
World.prototype={
  size(){return {x:this.el.clientWidth,y:this.el.clientHeight};},
  anchor(){const s=this.size();return [s.x/2,Math.round(s.y*(s.y>700?.56:.6))];},
  world(o){this.data=o;const h=o.hull,xs=h.map(p=>p[0]),ys=h.map(p=>p[1]);
    this.X0=Math.min(...xs)-170;this.X1=Math.max(...xs)+170;this.Y0=Math.min(...ys)-170;this.Y1=Math.max(...ys)+170;
    const R=rng(11),water=[];o.spots.forEach((s,i)=>{if(s.z==='lagoon')water.push([s.p[0],s.p[1],40+R()*8]);else if(s.z==='pond')water.push([s.p[0],s.p[1],22]);});
    EXTRA_WATER.forEach(w=>water.push(w));this.water=water;this.mud=o.spots.filter(s=>s.z==='mud').map(s=>s.p);
    const segs=[];o.walks.forEach(w=>{for(let i=1;i<w.length;i++)segs.push([w[i-1],w[i]]);});
    const wd=p=>{let b=1e9;for(const [a,c] of segs){const dx=c[0]-a[0],dy=c[1]-a[1],L2=dx*dx+dy*dy||1;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2;t=Math.max(0,Math.min(1,t));b=Math.min(b,Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t));}return b;};
    const inH=m=>{let c=false;for(let i=0,j=h.length-1;i<h.length;j=i++){const a=h[i],b=h[j];if((a[1]>m[1])!==(b[1]>m[1])&&m[0]<(b[0]-a[0])*(m[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
    this.rivers=(o.rivers||RIVERS);const rsegs=[];this.rivers.forEach(r=>{for(let i=1;i<r.length;i++)rsegs.push([r[i-1],r[i]]);});
    const rd=p=>{let b=1e9;for(const [a,c] of rsegs){const dx=c[0]-a[0],dy=c[1]-a[1],L2=dx*dx+dy*dy||1;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2;t=Math.max(0,Math.min(1,t));b=Math.min(b,Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t));}return b;};this.riverDist=rd;
    const br=[];for(const [a,b] of rsegs)for(const [c,d] of segs){const x=segX(a,b,c,d);if(x)br.push(x);}this.bridges=br;
    const T=[],G=rng(7);
    for(let y=this.Y0;y<this.Y1;y+=9)for(let x=this.X0;x<this.X1;x+=9){const p=[x+(G()-.5)*7,y+(G()-.5)*7];const d=wd(p);
      if(d<5.5||!inH(p))continue;if(water.some(w=>Math.hypot(p[0]-w[0],p[1]-w[1])<w[2]+4))continue;if(rd(p)<11)continue;if((o.keep||[]).some(k=>Math.hypot(p[0]-k[0],p[1]-k[1])<(k[2]||10)))continue;
      T.push([p[0],p[1],.75+G()*.5,Math.floor(G()*3)]);}
    T.sort((a,b)=>b[1]-a[1]);this.trees=[];
    {const FR=rng(31),F=[],dW=p=>{let b=rd(p)-7.5;for(const w of water)b=Math.min(b,Math.hypot(p[0]-w[0],p[1]-w[1])-w[2]*1.1);return b;},lc=o.lc||null,mud=this.mud;
      const hd=p=>{let b=1e9;for(let i=0,j=h.length-1;i<h.length;j=i++){const a=h[j],c=h[i],dx=c[0]-a[0],dy=c[1]-a[1],L2=dx*dx+dy*dy||1;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2;t=Math.max(0,Math.min(1,t));b=Math.min(b,Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t));}return b;};
      const SP=10.5;for(let y=this.Y0;y<this.Y1;y+=SP)for(let x=this.X0;x<this.X1;x+=SP){const p=[x+(FR()-.5)*8,y+(FR()-.5)*8],r=FR(),sc=.8+FR()*.24;
        const inside=inH(p),ho=inside?0:hd(p);if(ho>EDGE-12)continue;const d=wd(p);if(d<9)continue;const dw=dW(p);if(dw<1.5)continue;
        const dm=mud.reduce((m,q)=>Math.min(m,Math.hypot(p[0]-q[0],p[1]-q[1])),1e9);if(dm<16)continue;
        if((o.keep||[]).some(k=>Math.hypot(p[0]-k[0],p[1]-k[1])<(k[2]||10)+4))continue;
        let k;if(lc&&Math.hypot(p[0]-lc[0],p[1]-lc[1])<34)k=r<.35?'flower':r<.6?'flower-y':r<.8?'fern':'rhizo-m';
        else if(rd(p)<13)k=r<.5?'nipah-l':r<.75?'nipah-x':r<.85?'nipah-s':'rhizo-m';
        else if(dw<6)k=r<.55?'rhizo-m':r<.75?'rhizo-s':r<.9?'nipah-l':'rhizo-l';
        else if(dm<32)k=r<.5?'avi-m':r<.8?'avi-s':'avi-l';
        else if(d<12)k=r<.45?'fern':r<.75?'rhizo-s':'avi-s';
        else if(dw<22)k=r<.5?'rhizo-l':r<.85?'rhizo-m':r<.92?'brug':'avi-m';
        else k=r<.4?'rhizo-l':r<.5?'brug':r<.66?'rhizo-m':r<.86?'avi-l':'avi-m';
        F.push([p[0],p[1],k,sc,inside?1:Math.max(.15,1-ho/(EDGE-12))]);}
      F.sort((a,b)=>b[1]-a[1]);this.forest=F;this.hullOut=grow(h,EDGE);}
    const R2=rng(8),ff=[];for(let i=0;i<420;i++){const s=segs[Math.floor(R2()*segs.length)],t=R2(),a=R2()*6.28,r=8+R2()*30;ff.push([s[0][0]+(s[1][0]-s[0][0])*t+Math.cos(a)*r,s[0][1]+(s[1][1]-s[0][1])*t+Math.sin(a)*r]);}this.ff=ff;
    this.plane.style.width=(this.X1-this.X0)*B+'px';this.plane.style.height=(this.Y1-this.Y0)*B+'px';this.ringEl.style.width=this.ringEl.style.height=(o.range||20)*2*B+'px';
    const ver=o.treeVer||'3';if(typeof Image!=='undefined')Object.keys(TREE).forEach(k=>{const im=new Image();im.onload=()=>{this.dirty=true;};im.onerror=()=>{if(!im.r){im.r=1;im.src=`look/world3d/${k}.webp?v=r${Date.now()}`;}};im.src=`look/world3d/${k}.webp?v=${ver}`;this.timg[k]=im;});
    this.scene(o.t||'y',o.tide||'high');return this;},
  svg(pal,tide){const o=this.data,X0=this.X0,Y1=this.Y1,w=this.X1-X0,hh=this.Y1-this.Y0;const g=pal.g,wr=tide==='low'?.82:1.1;
    let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*B}" height="${hh*B}" viewBox="${f(X0)} ${f(-Y1)} ${f(w)} ${f(hh)}"><defs>`+
    `<pattern id="mg" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="${pal.fl[0]}"/><path d="M3 6q6-5 11 1t12-2M1 19q5 4 9-1t9 3 10-2M6 28q4-6 9-2" fill="none" stroke="${pal.fl[2]}" stroke-width=".9" stroke-linecap="round" opacity=".55"/><ellipse cx="21" cy="12" rx="6" ry="3.6" fill="${pal.fl[1]}" opacity=".55"/><ellipse cx="7" cy="24" rx="4.5" ry="2.6" fill="${pal.fl[1]}" opacity=".45"/><circle cx="14" cy="15" r="1.1" fill="${pal.fl[2]}" opacity=".5"/><circle cx="26" cy="25" r=".9" fill="${pal.fl[2]}" opacity=".5"/></pattern>`+
    `<linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.w1}"/><stop offset="1" stop-color="${pal.w2}"/></linearGradient>`+
    `<filter id="hz" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter></defs>`+
    `<rect x="${f(X0)}" y="${f(-Y1)}" width="${f(w)}" height="${f(hh)}" fill="${pal.haze}"/><path d="${smooth(this.hullOut||o.hull)}" fill="url(#mg)"/>`;
    if(tide==='low'){this.water.forEach((q,i)=>{s+=`<path d="${blob(q[0],q[1],q[2]*1.45,100+i)}" fill="${pal.mud[0]}" opacity=".85"/><path d="${blob(q[0],q[1],q[2]*1.2,200+i)}" fill="${pal.mud[1]}" opacity=".6"/>`;});
      this.mud.forEach((p,i)=>{s+=`<path d="${blob(p[0],p[1],26,300+i)}" fill="${pal.mud[0]}" opacity=".85"/>`;});}
    {const rw=tide==='low'?7:13;this.rivers.forEach(r=>{const d=crPath(r);s+=`<path d="${d}" fill="none" stroke="${pal.mud[0]}" stroke-width="${rw+8}" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/><path d="${d}" fill="none" stroke="${pal.we}" stroke-width="${rw+1.6}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${pal.w1}" stroke-width="${rw}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${pal.w2}" stroke-width="${rw*.5}" stroke-linecap="round" opacity=".8"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".7" stroke-dasharray="6 9"/>`;});}
    this.water.forEach((q,i)=>{s+=`<path d="${blob(q[0],q[1],q[2]*wr,400+i)}" fill="url(#wg)" stroke="${pal.we}" stroke-width="1.4"/><path d="${blob(q[0],q[1],q[2]*wr*.72,500+i)}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".8"/>`;});
    for(const t of this.trees){const r=4.6*t[2],c=pal.tc[t[3]],hl=pal.th[t[3]],x=t[0],y=-t[1],cl=[[-.45,.2,.7],[.45,.25,.68],[0,-.3,.75],[-.1,.45,.55]];
      s+=`<ellipse cx="${f(x+2)}" cy="${f(y+1.8)}" rx="${f(r*1.2)}" ry="${f(r*.95)}" fill="${pal.sh}" opacity=".4"/>`;
      for(const q of cl)s+=`<circle cx="${f(x+r*q[0])}" cy="${f(y+r*q[1])}" r="${f(r*q[2]+.45)}" fill="${pal.sh}" opacity=".55"/>`;
      for(const q of cl)s+=`<circle cx="${f(x+r*q[0])}" cy="${f(y+r*q[1])}" r="${f(r*q[2])}" fill="${c}"/>`;
      s+=`<circle cx="${f(x-r*.25)}" cy="${f(y-r*.5)}" r="${f(r*.36)}" fill="${hl}" opacity=".8"/><circle cx="${f(x+r*.42)}" cy="${f(y)}" r="${f(r*.24)}" fill="${hl}" opacity=".6"/><circle cx="${f(x-r*.5)}" cy="${f(y+r*.15)}" r="${f(r*.2)}" fill="${hl}" opacity=".5"/>`;}
    for(const t of this.forest||[]){const r=t[2]==='fern'||t[2]==='nipah-s'?2.6:t[2].endsWith('-l')||t[2]==='brug'?5:4.2;s+=`<ellipse cx="${f(t[0]+.8)}" cy="${f(-t[1]+.4)}" rx="${f(r*t[3])}" ry="${f(r*.7*t[3])}" fill="${pal.sh}" opacity=".32"/>`;}
    const wp=o.walks.map(w=>'M'+w.map(p=>f(p[0])+','+f(-p[1])).join(' L')).join('');
    s+=`<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${wp}" stroke="${pal.bw[0]}" stroke-width="5.6"/><path d="${wp}" stroke="${pal.bw[1]}" stroke-width="4.2"/><path d="${wp}" stroke="${pal.bw[2]}" stroke-width="4.2" stroke-dasharray=".35 1.5" stroke-linecap="butt"/></g>`;
    for(const b of this.bridges){const [x,y,a]=b,c=Math.cos(a),sn=Math.sin(a),nx=-sn,ny=c,L=9;for(const side of [-2.6,2.6]){const x0=x-c*L+nx*side,y0=y-sn*L+ny*side,x1=x+c*L+nx*side,y1=y+sn*L+ny*side;s+=`<path d="M${f(x0)},${f(-y0)}L${f(x1)},${f(-y1)}" stroke="${pal.bw[0]}" stroke-width=".9" stroke-linecap="round"/>`;for(let k=-3;k<=3;k++){const px=x+c*k*3+nx*side,py=y+sn*k*3+ny*side;s+=`<circle cx="${f(px)}" cy="${f(-py)}" r=".7" fill="${pal.bw[0]}"/>`;}}}
    if(o.stage){const p=o.stage;s+=`<ellipse cx="${f(p[0])}" cy="${f(-p[1])}" rx="12" ry="9" fill="#e7d3a8" stroke="#a9854f"/><ellipse cx="${f(p[0])}" cy="${f(-p[1])}" rx="7" ry="5" fill="#d8bf8a"/>`;}
    if(pal.ff)this.ff.forEach(p=>{s+=`<circle cx="${f(p[0])}" cy="${f(-p[1])}" r="1.6" fill="#fff27a" opacity=".22"/><circle cx="${f(p[0])}" cy="${f(-p[1])}" r=".45" fill="#fffbd0"/>`;});
    const big=`M${f(X0)},${f(-Y1)}h${f(w)}v${f(hh)}h${f(-w)}Z`;
    const cx=o.hull.reduce((a,p)=>a+p[0],0)/o.hull.length,cy=o.hull.reduce((a,p)=>a+p[1],0)/o.hull.length;
    const inner=(this.hullOut||o.hull).map(p=>{const dx=p[0]-cx,dy=p[1]-cy,L=Math.hypot(dx,dy);return [p[0]-dx/L*8,p[1]-dy/L*8];});
    s+=`<path d="${big}${smooth(inner)}" fill="${pal.haze}" fill-rule="evenodd" filter="url(#hz)"/></svg>`;return s;},
  scene(t,tide){const name=SCN[t]||'day',key=name+'|'+tide;if(key===this.key||!this.data)return;this.key=key;this.sceneName=name;this.dirty=true;const pal=PAL[name];
    this.el.style.background=pal.haze;this.sky.style.background=pal.sky;this.el.dataset.scene=name;this.el.dataset.tide=tide;
    this.tideName=tide==='low'?'low':'high';this.ground=GROUND;if(!this.solid)this.floor(tide);},
  /* the real-looking ground: two Blender pictures (high and low tide) and a boardwalk made of one repeating piece */
  floor(tide){const G=GROUND,X=this.X0,Y=this.Y1,st=this.img.style;st.position='absolute';st.left=(G.x0-X)*B+'px';st.top=(Y-G.y1)*B+'px';st.width=(G.x1-G.x0)*B+'px';st.height=(G.y1-G.y0)*B+'px';
    this.img.onload=()=>{if(!this.ready){this.ready=true;try{document.dispatchEvent(new Event('wg-world-ready'));}catch(e){}}};this.img.src=`look/world3d/ground-${tide==='low'?'low':'high'}.webp?v=1`;
    if(this.deck)return;this.deck=document.createElement('div');this.deck.className='w-deck';const H=5.5;let h='';
    this.data.walks.forEach(w=>{for(let i=1;i<w.length;i++){const a=w[i-1],b=w[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.atan2(-(b[1]-a[1]),b[0]-a[0]),e=1.9;
      h+=`<i style="left:${f((a[0]-X)*B)}px;top:${f((Y-a[1]-H/2)*B)}px;width:${f((L+2*e)*B)}px;height:${H*B}px;transform:rotate(${t}rad) translateX(${-e*B}px)"></i>`;}});
    this.deck.innerHTML=h;this.plane.insertBefore(this.deck,this.ringEl);},
  plotC(){return [(this.c[0]-this.X0)*B,(this.Y1-this.c[1])*B];},
  project(m){const [AX,AY]=this.anchor(),s=B*this.Z,dx=(m[0]-this.c[0])*s,dy=-(m[1]-this.c[1])*s,co=Math.cos(this.phi),si=Math.sin(this.phi);
    const rx=dx*co-dy*si,ry=dx*si+dy*co,den=P-ry*SN;if(den<60)return null;const k=P/den;return {x:AX+rx*k,y:AY+ry*CT*k,k};},
  unproject(X,Y){const [AX,AY]=this.anchor(),v=Y-AY,den=CT*P+v*SN;if(den<=40)return null;const ry=v*P/den,k=P/(P-ry*SN),rx=(X-AX)/k,co=Math.cos(this.phi),si=Math.sin(this.phi);
    const dx=rx*co+ry*si,dy=-rx*si+ry*co,s=B*this.Z;return [this.c[0]+dx/s,this.c[1]-dy/s];},
  step(){if(!this.data||!this.tgt)return;let moved=this.dirty;this.dirty=false;
    const ease=this.reduce?1:.18;const dx=this.tgt[0]-this.c[0],dy=this.tgt[1]-this.c[1];
    if(Math.hypot(dx,dy)>.02){this.c=Math.hypot(dx,dy)>120?this.tgt.slice():[this.c[0]+dx*ease,this.c[1]+dy*ease];moved=true;}
    let dp=this.phiT-this.phi;dp=Math.atan2(Math.sin(dp),Math.cos(dp));if(Math.abs(dp)>.002){this.phi+=dp*(this.reduce?1:.06);moved=true;}
    if(Math.abs(this.ZT-this.Z)>.002){this.Z+=(this.ZT-this.Z)*(this.reduce?1:.15);moved=true;}
    if(moved)this.apply();},
  apply(){const [AX,AY]=this.anchor(),[px,py]=this.plotC(),st=this.plane.style;
    st.left=(AX-px)+'px';st.top=(AY-py)+'px';st.transformOrigin=`${px}px ${py}px`;st.transform=`perspective(${P}px) rotateX(${TH}rad) rotateZ(${this.phi}rad) scale(${this.Z})`;
    this.sky.style.height=Math.max(70,Math.round(AY*.42))+'px';
    if(this.ring){const r=(this.ring[0]-this.X0)*B,q=(this.Y1-this.ring[1])*B;this.ringEl.style.transform=`translate(${r}px,${q}px) translate(-50%,-50%)`;}
    const W=this.size(),zs=Math.max(.7,Math.min(1,this.Z/ZNEAR*1.1));this.zs=zs;
    const me=this.tgt?this.project(this.c):null;this.drawTrees(W,zs);
    for(const mk of this.markers){const e=mk.el;
      if(mk.o.draw){const q=this.project(mk.m);if(!q||q.k<.3||q.x<-260||q.x>W.x+260||q.y<-260||q.y>W.y+300){e.style.display='none';continue;}
        e.style.display='';e.style.transform='none';e.style.zIndex=String(Math.round(q.y)+(mk.zo||0));e.innerHTML=mk.o.draw((m,h)=>this.prj(m,h),q,zs);continue;}
      const p=this.project(mk.m);
      if(!p||p.k<.3||p.x<-120||p.x>W.x+120||p.y<-120||p.y>W.y+160||(mk.o.cull&&Math.hypot(mk.m[0]-this.c[0],mk.m[1]-this.c[1])>mk.o.cull)){e.style.display='none';continue;}
      const k=Math.min(1.25,p.k)*zs;e.style.display='';e.style.transform=`translate(${p.x-mk.ax*k}px,${p.y-mk.ay*k}px) scale(${k})`;if(mk.o.near)e.dataset.near=Math.hypot(mk.m[0]-this.c[0],mk.m[1]-this.c[1])<mk.o.near?'1':'';e.style.zIndex=String(Math.round(p.y)+(mk.zo||0));
      if(mk.o.fade&&me){const x0=p.x-mk.ax*k,y0=p.y-mk.ay*k,w=mk.icon.iconSize[0]*k,h=mk.icon.iconSize[1]*k,hit=p.y>me.y+2&&me.x>x0+w*.12&&me.x<x0+w*.88&&me.y-40>y0&&me.y-60<y0+h*.85;
        e.style.opacity=hit?'.38':'';}}},
  drawTrees(W,zs){const L=[],F=this.forest||[];
    for(const t of F){const p=this.project(t);if(!p||p.k<.28)continue;const k=Math.min(1.25,p.k)*zs,sz=TREE[t[2]],w=sz[0]*t[3]*k,h=sz[1]*t[3]*k;
      if(p.x+w/2<0||p.x-w/2>W.x||p.y<-4||p.y-h>W.y)continue;L.push([p.y,t[2],p.x-w/2,p.y-h*.97,w,h,t[4]]);}
    L.sort((a,b)=>a[0]-b[0]);this.treeDraws=L;const cv=this.cv,ctx=cv&&cv.getContext&&(this.ctx||(this.ctx=cv.getContext('2d')));if(!ctx)return;
    const dpr=Math.min(2.5,(typeof devicePixelRatio!=='undefined'&&devicePixelRatio)||1),cw=Math.round(W.x*dpr),ch=Math.round(W.y*dpr);
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;}
    ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,cw,ch);ctx.setTransform(dpr,0,0,dpr,0,0);
    for(const d of L){const im=this.timg[d[1]];if(im&&im.complete&&im.naturalWidth){ctx.globalAlpha=d[6];ctx.drawImage(im,d[2],d[3],d[4],d[5]);}}ctx.globalAlpha=1;
    const tt=(PAL[this.sceneName]||{}).tt;if(tt){ctx.globalCompositeOperation='source-atop';ctx.fillStyle=tt;ctx.fillRect(0,0,W.x,W.y);ctx.globalCompositeOperation='source-over';}},
  prj(m,h){const p=this.project(m);if(!p)return null;const k=Math.min(1.25,p.k)*(this.zs||1);return [p.x,p.y-(h||0)*k,k];},
  follow(m){const prev=this.tgt;this.tgt=m.slice();if(!prev){this.c=m.slice();this.dirty=true;return;}
    const vx=m[0]-(this.lastP?this.lastP[0]:prev[0]),vy=m[1]-(this.lastP?this.lastP[1]:prev[1]);
    if(Math.hypot(vx,vy)>1.5){if(Math.hypot(vx,vy)<80)this.phiT=-Math.PI/2-Math.atan2(-vy,vx);this.lastP=m.slice();}
    else if(!this.lastP)this.lastP=m.slice();},
  toggleZoom(){this.ZT=this.ZT===ZNEAR?ZFAR:ZNEAR;return this.ZT===ZFAR;},
  north(){this.phiT=0;}
};

function Marker(ll,o){this.m=toM(ll);this.o=o||{};this.icon=this.o.icon||{html:'',iconSize:[40,40],iconAnchor:[20,20]};this.fns=[];}
Marker.prototype={
  addTo(t){const w=t.layers?t._w:t;this.w=w;if(t.layers)t.layers.add(this);if(!this.el){this.el=document.createElement('div');this.el.className='w-mk'+(this.o.interactive===false?' w-noclick':'');
      this.el.addEventListener('click',ev=>{ev.stopPropagation();this.fns.forEach(fn=>fn(ev));});}
    this.render();w.spr.appendChild(this.el);w.markers.add(this);if(this.o.follow)w.follow(this.m);w.dirty=true;return this;},
  render(){const ic=this.icon,s=ic.iconSize||[40,40],a=ic.iconAnchor||[s[0]/2,s[1]/2];this.ax=a[0];this.ay=a[1];this.zo=this.o.zIndexOffset||0;
    if(this.el){if(this.o.draw){this.el.style.width=this.el.style.height='0px';this.el.style.overflow='visible';return;}this.el.style.width=s[0]+'px';this.el.style.height=s[1]+'px';this.el.innerHTML=ic.html||'';}},
  setIcon(ic){this.icon=ic;this.render();if(this.w)this.w.dirty=true;return this;},
  setLatLng(ll){this.m=toM(ll);if(this.w){if(this.o.follow)this.w.follow(this.m);this.w.dirty=true;}return this;},
  on(ev,fn){if(ev==='click')this.fns.push(fn);return this;},
  remove(){if(this.el)this.el.remove();if(this.w)this.w.markers.delete(this);return this;}
};
function Group(){this.layers=new Set();}
Group.prototype={addTo(w){this._w=w;return this;},clearLayers(){this.layers.forEach(m=>m.remove());this.layers.clear();return this;}};
function Ring(ll,o){this.m=toM(ll);this.o=o||{};}
Ring.prototype={addTo(w){this.w=w;w.ring=this.m;w.dirty=true;return this;},setLatLng(ll){this.m=toM(ll);if(this.w){this.w.ring=this.m;this.w.dirty=true;}return this;}};
const noop={addTo(){return this;},setStyle(){return this;}};

window.L={
  map(id){const w=new World(document.getElementById(id));
    return Object.assign(w,{
      setView(ll){const m=toM(ll);this.tgt=m.slice();this.c=m.slice();this.dirty=true;return this;},
      panTo(ll){this.tgt=toM(ll);return this;},
      latLngToContainerPoint(ll){const p=this.project(toM(ll))||{x:-1e4,y:-1e4};return {x:p.x,y:p.y};},
      getSize(){return this.size();},getZoom(){return 18;},
      on(ev,fn){if(ev==='click')this.clicks.push(fn);return this;}
    });},
  marker:(ll,o)=>new Marker(ll,o),divIcon:o=>o,layerGroup:()=>new Group(),
  circle:(ll,o)=>new Ring(ll,o),tileLayer:()=>noop,polygon:()=>noop,rectangle:()=>noop,latLngBounds:()=>({})
};
})();
