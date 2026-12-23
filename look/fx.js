/* Little cartoon effects shared by battles and growing up: stars, splashes, rings, feathers, streaks. */
import * as T from 'three';
export const CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;
export const rnd=(a,b)=>a+Math.random()*(b-a),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const shape=f=>{const h=new T.Shape();f(h);h.closePath&&h.closePath();return new T.ShapeGeometry(h,8)};
export function fx(s,cam){
  const G={drop:new T.SphereGeometry(1,10,8),ring:new T.RingGeometry(.86,1,48),
    feather:shape(h=>{h.moveTo(0,-1);h.quadraticCurveTo(.42,-.1,.08,1);h.quadraticCurveTo(-.36,.2,0,-1)}),streak:shape(h=>{h.moveTo(-1,0);h.quadraticCurveTo(.4,.09,1,0);h.quadraticCurveTo(.4,-.09,-1,0)}),
    star:shape(h=>{for(let i=0;i<16;i++){const a=i/16*Math.PI*2,r=i%2?.36:i%4?.72:1;h[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}}),
    zed:shape(h=>[[-.6,.8],[.6,.8],[.6,.5],[-.15,-.5],[.6,-.5],[.6,-.8],[-.6,-.8],[-.6,-.5],[.15,.5],[-.6,.5]].forEach((p,i)=>h[i?'lineTo':'moveTo'](...p))),
    note:shape(h=>{h.moveTo(.06,-.6);h.lineTo(.06,1);h.quadraticCurveTo(.55,.7,.7,.15);h.quadraticCurveTo(.4,.5,.2,.45);h.lineTo(.2,-.6);h.absellipse(-.25,-.62,.45,.34,0,6.28,false,.4)}),
    shield:shape(h=>{h.moveTo(0,1);h.quadraticCurveTo(.5,.75,.85,.75);h.quadraticCurveTo(.9,-.4,0,-1);h.quadraticCurveTo(-.9,-.4,-.85,.75);h.quadraticCurveTo(-.5,.75,0,1)})};
  const bits=[],wait=[],tws=[];
  const tick=(b,dt)=>{b.t+=dt;const u=Math.min(1,b.t/b.life);b.v.y-=b.g*dt;b.m.position.addScaledVector(b.v,dt);if(b.step)b.step(b,u,dt);const k=b.s0+(b.s1-b.s0)*(1-(1-u)**3);b.sx?b.m.scale.set(k*b.sx,k,k):b.m.scale.setScalar(k);if(b.face===1)b.m.quaternion.copy(cam.quaternion);else b.m.rotation.x=-Math.PI/2;if(b.face&&(b.rot||b.z0))b.m.rotateZ((b.z0||0)+b.rot*b.t);b.m.material.opacity=(b.o||1)*(u<.7?1:1-(u-.7)/.3);return u<1};
  const F={bits,G,
    bit(g,c,p,o={}){if(CALM&&!o.keep)return;const m=new T.Mesh(G[g],new T.MeshBasicMaterial({color:c,transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:!o.front}));m.position.copy(p);m.renderOrder=o.front?6:3;s.add(m);const b={m,t:0,life:1,v:V(),g:0,s0:.05,s1:.05,rot:0,face:1,...o};bits.push(b);tick(b,0);return b},
    later(t,f){wait.push({t,f})},sleep:t=>new Promise(r=>wait.push({t,f:r})),
    /* moves something over d seconds; the promise ends when it is done */
    tween(d,f){return new Promise(r=>{tws.push({t:0,d,f,r});f(0)})},
    ripple(p,r,c='#ffe9c9',l=1){F.bit('ring',c,V(p.x,p.y+.015,p.z),{face:0,s0:.05,s1:r,life:l,o:.85,keep:1})},
    splash(p,n,h,C=['#ffffff','#8fd8f2','#c9f0ff']){for(let i=0;i<(CALM?0:n);i++){const a=Math.random()*6.3,v=rnd(.3,1)*h*.42;F.bit('drop',C[i%C.length],V(p.x,p.y+.04,p.z),{v:V(Math.cos(a)*v,rnd(.6,1.15)*h,Math.sin(a)*v),g:h*2.5,s0:rnd(.018,.046),s1:.008,life:rnd(.55,.85),front:1})}},
    boom(p,k){F.bit('star','#ffe07a',p,{s0:.10*k,s1:.46*k,life:.32,z0:.2,front:1,keep:1});F.bit('star','#ffffff',p,{s0:.06*k,s1:.27*k,life:.28,z0:.55,front:1,keep:1})},
    feathers(p,C,n){for(let i=0;i<n;i++)F.bit('feather',C[i%C.length],p.clone(),{v:V(rnd(-1.3,1.3),rnd(.5,2),rnd(-.5,.5)),g:1.6,s0:.09,s1:.055,rot:rnd(-5,5),life:1.25,front:1})},
    run(dt){for(let i=wait.length;i--;){wait[i].t-=dt;if(wait[i].t<=0)wait.splice(i,1)[0].f()}for(const w of tws.slice()){w.t+=dt;const u=Math.min(1,w.t/w.d);w.f(u);if(u>=1){tws.splice(tws.indexOf(w),1);w.r()}}for(let i=bits.length;i--;)if(!tick(bits[i],dt)){const m=bits.splice(i,1)[0].m;s.remove(m);m.material.dispose()}},
    get busy(){return tws.length||bits.length||wait.length},free(){bits.forEach(b=>b.m.material.dispose());Object.values(G).forEach(g=>g.dispose());wait.length=tws.length=bits.length=0}};
  return F}
