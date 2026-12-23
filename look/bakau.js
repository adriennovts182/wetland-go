/* The live Bakau Stage: the holder's three animals on their podiums. */
import * as T from 'three';import {critter} from './critter.js?v=1797993318';import {LIGHT} from './stage.js?v=1797993318';
const b64=(s,A)=>new A(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
export const SPOTS=[[0,.35,1.095],[-1.82,-.25,.815],[1.82,-.25,.815]];const YAW=[.62,.72,-.72];
/* the amphitheatre itself */
export async function theatre(S,time,trash,flags){
 const D=await (window.__bk??=fetch('look/bakau.json?v=1797993318').then(r=>r.json())),s=new T.Group();S.add(s);
 const st=new T.DataTexture(new Uint8Array([158,158,158,255,218,218,218,255,255,255,255,255]),3,1);st.minFilter=st.magFilter=T.NearestFilter;st.needsUpdate=true;const mat=new T.MeshToonMaterial({vertexColors:true,gradientMap:st}),ink=new T.MeshBasicMaterial({color:time==='n'?'#1a1826':'#33261f'});trash.push(st,mat,ink);
 for(const n in D){const m=D[n],a=b64(m.p,Int16Array),N=a.length/3,f=new Float32Array(a.length),c=b64(m.c,Uint8Array),q=new Float32Array(c.length),K=b64(m.k,Uint8Array),I=b64(m.i,m.w?Uint32Array:Uint16Array);for(let k=0;k<a.length;k+=3){f[k]=a[k]*m.s;f[k+1]=a[k+2]*m.s;f[k+2]=-a[k+1]*m.s}for(let k=0;k<c.length;k++)q[k]=Math.pow(c[k]/255,2.2);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(f,3));g.setAttribute('color',new T.BufferAttribute(q,3));g.setIndex(new T.BufferAttribute(I,1));g.computeVertexNormals();
  /* the dark outline: the same shape, slightly bigger and inside out */
  const nm=g.attributes.normal.array,o=new Float32Array(f);for(let k=0;k<N;k++)for(let e=0;e<3;e++)o[k*3+e]+=nm[k*3+e]*K[k]/2000;const J=[];for(let k=0;k<I.length;k+=3)if(K[I[k]])J.push(I[k],I[k+2],I[k+1]);const h=new T.BufferGeometry();h.setAttribute('position',new T.BufferAttribute(o,3));h.setIndex(J);
  const G=new T.Group();G.add(new T.Mesh(g,mat),new T.Mesh(h,ink));G.position.set(m.piv[0],m.piv[2],-m.piv[1]);s.add(G);if(n[0]==='f')flags.push(G)}
 /* the words on the sign, bent to follow the board */
 try{await document.fonts.load('800 100px "Baloo 2"')}catch(e){}
 const cv=document.createElement('canvas');cv.width=1024;cv.height=200;const x=cv.getContext('2d');x.font='800 150px "Baloo 2",Nunito,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=22;x.strokeStyle='#5e3820';x.strokeText('Bakau Stage',512,112);x.fillStyle='#fff3cf';x.fillText('Bakau Stage',512,112);const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
 const pg=new T.PlaneGeometry(3.75,.7324,24,1),pp=pg.attributes.position;for(let i=0;i<pp.count;i++){const t=pp.getX(i)/2.15;pp.setY(i,pp.getY(i)-.2*t*t)}const sm=new T.MeshBasicMaterial({map:tx,transparent:true,color:time==='n'?'#9aa4d8':'#fff'}),sign=new T.Mesh(pg,sm);sign.position.set(0,3.28,-1.55);s.add(sign);trash.push(tx,sm);
 return s}
export async function bakau(renderer,team,time){
 const s=new T.Scene(),l=LIGHT[time]||LIGHT.y,flags=[],trash=[];s.add(new T.HemisphereLight(l[0],l[1],l[2]));const sun=new T.DirectionalLight(l[3],l[4]);sun.position.set(-2.5,5,4);s.add(sun);
 await theatre(s,time,trash,flags);
 /* lantern glow */
 const glow=[];{const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),h=q.createRadialGradient(32,32,2,32,32,32);h.addColorStop(0,'#fff0b0');h.addColorStop(.35,'#ffc95e88');h.addColorStop(1,'#ffb84a00');q.fillStyle=h;q.fillRect(0,0,64,64);const t=new T.CanvasTexture(c),m=new T.SpriteMaterial({map:t,depthWrite:false,blending:T.AdditiveBlending,transparent:true});trash.push(t,m);if(time==='k'||time==='n')for(const k of[-1,1]){const e=new T.Sprite(m);e.position.set(k*2.72,1.62,1.45);s.add(e);glow.push(e);const p=new T.PointLight('#ffb860',time==='n'?5:2.2,7,1.6);p.position.set(k*2.3,2.1,2);s.add(p)}}
 const A=await Promise.all(team.slice(0,3).map(async(m,i)=>{const form=window.WG_AGE(m.lvl||1),a=await critter(m.species,form),g=new T.Group();g.add(a.root);a.update(.001);a.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(a.root),z=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),k={baby:.72,young:.86,adult:1}[form]*Math.min((i?1.72:1.95)/z.y,(a.kind==='bird'?2:1.62)/Math.max(z.x,z.z*.9));a.root.scale.setScalar(k);a.root.position.set(-c.x*k,0,-c.z*k*(a.kind==='bird'?.6:.15));g.position.set(SPOTS[i][0],SPOTS[i][2],-SPOTS[i][1]);const f=/^(fiddler|horseshoe|bruguiera|mudlobster)$/.test(m.species)?.35:1;g.rotation.y=YAW[i]*f;s.add(g);
  const sh=new T.Mesh(new T.CircleGeometry(.62,24),new T.MeshBasicMaterial({color:'#3a2413',transparent:true,opacity:.28,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.set(SPOTS[i][0],SPOTS[i][2]+.008,-SPOTS[i][1]);s.add(sh);trash.push(sh.material);return {a,g,y:g.rotation.y,top:z.y*k,n:1.5+i*1.7}}));
 const cam=new T.PerspectiveCamera(26,1.4,.1,60),v=new T.Vector3();let t=0,rat=1.4;
 const all={get busy(){return A.some(o=>o.a.busy)},talking:false,joy(){A.forEach(o=>o.a.joy())},sad(){},update(d){t+=d;A.forEach(o=>{o.n-=d;if(o.n<0){o.n=6+Math.random()*5;o.a.joy()}o.a.update(d)});flags.forEach((f,i)=>{f.rotation.x=Math.sin(t*1.7+i*2)*.07});glow.forEach((g,i)=>g.scale.setScalar(1.9+Math.sin(t*3+i)*.08))}};
 return {a:all,resize(w,h){rat=w/h;const W=rat>1.5?8.5:6.35,d=Math.max(W/2/Math.tan(13*Math.PI/180)/rat,5.1/2/Math.tan(13*Math.PI/180));cam.aspect=rat;cam.near=1;cam.far=d+14;const e=.24;cam.position.set(0,1.8+Math.sin(e)*d,Math.cos(e)*d);cam.lookAt(0,1.8,0);cam.updateProjectionMatrix();cam.updateMatrixWorld()},
  draw(turn=0){A.forEach(o=>o.g.rotation.y=o.y+turn*.5);renderer.render(s,cam)},
  /* where each podium's name goes, in % of the picture */
  spots(){return A.map((o,i)=>{v.set(SPOTS[i][0],i?.62:.82,-SPOTS[i][1]+.9).project(cam);return [(v.x+1)*50,(1-v.y)*50]})},hit(px){let b=0,m=9;A.forEach((o,i)=>{v.copy(o.g.position).project(cam);const d=Math.abs((v.x+1)/2-px);if(d<m){m=d;b=i}});A[b]&&A[b].a.joy()},
  free(){s.traverse(o=>{if(o.isMesh)o.geometry.dispose()});A.forEach(o=>o.a.free());trash.forEach(x=>x.dispose())}}}
