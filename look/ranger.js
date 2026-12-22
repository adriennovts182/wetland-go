/* The ranger: nine moving parts. update(dt, walking) swings the arms and legs, breathes, blinks and waves. */
import * as T from 'three';
const b64=(s,A)=>new A(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
export async function ranger(url='look/ranger.json?v=1797935572'){
  const D=await (await fetch(url)).json(),root=new T.Group(),hip=new T.Group(),N={};root.add(hip);const steps=new T.DataTexture(new Uint8Array([150,150,150,255,215,215,215,255,255,255,255,255]),3,1);steps.needsUpdate=true;steps.minFilter=steps.magFilter=T.NearestFilter;
  const mat=new T.MeshToonMaterial({vertexColors:true,gradientMap:steps}),ink=new T.MeshBasicMaterial({color:'#3a2a22'});
  const geo=(m,p,i)=>{const a=b64(p,Int16Array),f=new Float32Array(a.length);for(let k=0;k<a.length;k+=3){f[k]=a[k]*m.s;f[k+1]=a[k+2]*m.s;f[k+2]=-a[k+1]*m.s}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(f,3));g.setIndex(new T.BufferAttribute(b64(i,Uint16Array),1));return g};
  for(const n in D){const m=D[n],g=geo(m,m.p,m.i),c=b64(m.c,Uint8Array),l=new Float32Array(c.length);for(let k=0;k<c.length;k++)l[k]=Math.pow(c[k]/255,2.2);g.setAttribute('color',new T.BufferAttribute(l,3));g.computeVertexNormals();const G=new T.Group(),q=m.piv;G.add(new T.Mesh(g,mat),new T.Mesh(geo(m,m.op,m.oi),ink));G.position.set(q[0],q[2],-q[1]);G.userData.y=q[2];N[n]=G}
  const under=(c,p)=>{N[c].position.sub(N[p].userData.at);N[p].add(N[c])};for(const n in N)N[n].userData.at=N[n].position.clone();
  hip.add(N.body,N.armL,N.armR,N.legL,N.legR,N.head);under('eyes','head');under('foreL','armL');under('foreR','armR');for(const n of['armL','armR','foreL','foreR'])N[n].rotation.order='ZXY';
  let t=0,w=0,ph=0,wave=0,jump=0,next=2.5,bl=0;const L=(a,b,k)=>a+(b-a)*k,ease=x=>x*x*(3-2*x);
  return {root,mat,ink,N,wave(){if(wave<=2.2)wave=2.4-Math.min(wave,.2)},jump(){if(jump<=0)jump=.7},get busy(){return w>.02||wave>0||jump>0},
    update(dt,walking){t+=dt;w=L(w,walking?1:0,Math.min(1,dt*9));ph+=dt*9.5*w;const s=Math.sin(ph),c=Math.cos(ph),br=Math.sin(t*2.3)*(1-w);wave=Math.max(0,wave-dt);jump=Math.max(0,jump-dt);const v=ease(Math.max(0,Math.min(1,Math.min(wave,2.4-wave)*3.5)))*(1-w),j=jump>0?Math.sin((1-jump/.7)*Math.PI):0;
      N.legL.rotation.x=s*.75*w-j*.5;N.legR.rotation.x=-s*.75*w+j*.35;N.legL.position.y=N.legL.userData.at.y+Math.max(0,c)*.07*w;N.legR.position.y=N.legR.userData.at.y+Math.max(0,-c)*.07*w;
      hip.position.y=Math.abs(c)*.055*w+j*.55;hip.rotation.z=s*.05*w;hip.rotation.x=.07*w;hip.scale.set(1-br*.006,1+br*.012,1-br*.006);N.body.rotation.y=-s*.1*w;
      N.armL.rotation.set(-s*.8*w*(1-j),0,.08+br*.03+w*.1+j*1.2);N.armR.rotation.set(s*.8*w*(1-v)*(1-j),0,-(.08+br*.03+w*.1)*(1-v)-Math.max(v,j)*1.2);
      N.foreL.rotation.set(-.25*w*(1-j),j*1.5,j*1.25);N.foreR.rotation.set(-.25*w*(1-v)*(1-j),-Math.max(v,j)*1.5,-Math.max(v*(1.42+Math.sin(t*11)*.3),j*1.25));   // the waving hand stays beside the head, palm to the front
      N.head.rotation.set(-.03*w+br*.012,Math.sin(t*.7)*.12*(1-w)*(1-v),s*.04*w+v*.07);next-=dt;if(next<0){bl=.16;next=2+Math.random()*3}bl=Math.max(0,bl-dt);N.eyes.scale.y=bl>0?.12:1}};
}
