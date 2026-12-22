/* A living cartoon animal: breathes, looks around, blinks, hops and flaps. Parts it doesn't have are simply skipped. */
import * as T from 'three';
const b64=(s,A)=>new A(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);let steps;
export async function critter(id,base='look/animals/'){
  const D=await (await fetch(base+id+'.json?v=1797934700')).json(),root=new T.Group(),hip=new T.Group(),N={},H=D._h,K=D._k||'bird';root.add(hip);
  if(!steps){steps=new T.DataTexture(new Uint8Array([158,158,158,255,218,218,218,255,255,255,255,255]),3,1);steps.minFilter=steps.magFilter=T.NearestFilter;steps.needsUpdate=true}
  const mat=new T.MeshToonMaterial({vertexColors:true,gradientMap:steps}),ink=new T.MeshBasicMaterial({color:'#33261f'});
  const geo=(m,p,i)=>{const a=b64(p,Int16Array),f=new Float32Array(a.length);for(let k=0;k<a.length;k+=3){f[k]=a[k]*m.s;f[k+1]=a[k+2]*m.s;f[k+2]=-a[k+1]*m.s}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(f,3));g.setIndex(new T.BufferAttribute(b64(i,Uint16Array),1));return g};
  const maps={},skins=[];if(D._tex)for(const k in D._tex){const im=new Image();im.src=D._tex[k];await im.decode();const x=new T.Texture(im);x.colorSpace=T.SRGBColorSpace;x.anisotropy=4;x.needsUpdate=true;maps[k]=new T.MeshToonMaterial({map:x,gradientMap:steps})}
  for(const n in D){if(n[0]==='_')continue;const m=D[n],q0=m.piv;
   if(!m.p||m.uv){const G=n==='head'||n==='tail'?new T.Bone():new T.Group();G.position.set(q0[0],q0[2],-q0[1]);G.userData.at=G.position.clone();G.rotation.order='ZXY';N[n]=G;if(!m.p)continue;
    /* a part coloured from the drawing */
    const g=geo(m,m.p,m.i),u=b64(m.uv,Uint16Array);g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(u,v=>v/65535),2));g.computeVertexNormals();const o=g.clone(),P=o.attributes.position,Q=g.attributes.normal,I=o.index.array;for(let k=0;k<P.count;k++)P.setXYZ(k,P.getX(k)+Q.getX(k)*m.ink,P.getY(k)+Q.getY(k)*m.ink,P.getZ(k)+Q.getZ(k)*m.ink);for(let k=0;k<I.length;k+=3){const t=I[k];I[k]=I[k+1];I[k+1]=t}
    if(m.w){const a=b64(m.w,Uint8Array),b=b64(m.wt,Uint8Array),si=new Uint16Array(a.length*4),sw=new Float32Array(a.length*4);for(let k=0;k<a.length;k++){const x=a[k]/255,y=Math.min(1-x,b[k]/255);si.set([0,1,2,0],k*4);sw.set([1-x-y,x,y,0],k*4)}for(const z of[g,o]){z.setAttribute('skinIndex',new T.BufferAttribute(si,4));z.setAttribute('skinWeight',new T.BufferAttribute(sw,4))}for(const[z,mt]of[[g,maps[m.t]],[o,ink]]){const M=new T.SkinnedMesh(z,mt);M.frustumCulled=false;G.add(M);skins.push(M)}}
    else G.add(new T.Mesh(g,maps[m.t]),new T.Mesh(o,ink));continue}
   const g=geo(m,m.p,m.i),c=b64(m.c,Uint8Array),l=new Float32Array(c.length);for(let k=0;k<c.length;k++)l[k]=Math.pow(c[k]/255,2.2);g.setAttribute('color',new T.BufferAttribute(l,3));g.computeVertexNormals();const G=n==='head'||n==='tail'?new T.Bone():new T.Group(),q=m.piv;G.add(new T.Mesh(g,mat));if(m.oi)G.add(new T.Mesh(geo(m,m.op,m.oi),ink));G.position.set(q[0],q[2],-q[1]);G.userData.at=G.position.clone();G.rotation.order='ZXY';N[n]=G}
  for(const n in N)if(n!=='eyes')hip.add(N[n]);if(N.eyes){const p=N.head||N.body;N.eyes.position.sub(p.userData.at);p.add(N.eyes)}
  let sk=null;if(skins.length){const b0=new T.Bone();hip.add(b0);root.updateMatrixWorld(true);sk=new T.Skeleton([b0,N.head,N.tail]);for(const M of skins)M.bind(sk,M.matrixWorld)}
  let sad=0,t=Math.random()*9,joy=0,bl=0,next=1.5+Math.random()*2;const r=(n,x=0,y=0,z=0)=>{if(N[n])N[n].rotation.set(x,y,z)},S=Math.sin,JT=1.5;
  return {root,N,H,mat,ink,free(){for(const k in maps){maps[k].map.dispose();maps[k].dispose()}sk&&sk.dispose()},kind:K,joy(){if(joy<=0)joy=JT},sad(){sad=1.8},talking:false,get busy(){return joy>0||sad>0},update(dt){t+=dt;sad=Math.max(0,sad-dt);this.move(dt);const q=Math.min(1,sad*3,(1.8-sad)*4)*(sad>0?1:0);if(N.head){N.head.rotation.x+=q*.42+(this.talking?S(t*15)*.05:0)}hip.scale.y*=1-q*.05;if(sad>0)hip.rotation.z=S(t*9)*.025*q},move(dt){joy=Math.max(0,joy-dt);const u=joy>0?1-joy/JT:0,e=joy>0?Math.min(1,u*8,(1-u)*6):0,hop=e*Math.abs(S(u*Math.PI*3)),F=S(t*24)*e,b=S(t*2.2);
      const look=S(t*.6)*.22+S(t*1.7)*.07;next-=dt;if(next<0){bl=.14;next=1.8+Math.random()*3}bl=Math.max(0,bl-dt);if(N.eyes)N.eyes.scale.y=bl>0?.1:1;
      hip.position.y=hop*.16*Math.max(1,H*.8);hip.scale.set(1-b*.008-hop*.02,1+b*.014+hop*.03,1-b*.008);hip.rotation.z=S(u*Math.PI*6)*.05*e;
      if(K==='bird'){r('head',b*.02-.12*e,look*(1-e),S(t*.9)*.03+F*.02);r('wingL',0,0,.03+b*.012+e*(1.05+F*.55));r('wingR',0,0,-(.03+b*.012+e*(1.05+F*.55)));r('tail',b*.03+S(t*16)*.12*e,S(t*1.3)*.05,0);r('legL',-.45*hop);r('legR',-.45*hop)}
      else if(K==='fish'){hip.position.y+=S(t*1.8)*.03+.02;hip.rotation.y=S(t*1.5)*.06+S(u*Math.PI*2)*.5*e;r('tail',0,S(t*(4+10*e))*.32,0);r('wingL',0,0,.2+S(t*5)*.25);r('wingR',0,0,-.2-S(t*5)*.25);r('head',0,0,0)}
      else if(K==='crab'){hip.position.x=S(t*1.1)*.05*(1-e);r('wingL',-.1*b-e*(.5+F*.3),0,S(t*1.6)*.12);r('wingR',-.12-S(t*2.6)*.16-e*(.6+F*.25),0,S(t*2.6)*.10);r('eyes');for(let i=0;i<4;i++){const q=S(t*5+i*1.7)*(.05+.2*e);r('legL'+i,0,0,q);r('legR'+i,0,0,-q)}}
      else if(K==='lizard'){r('head',b*.03-.15*e,look,0);r('tail',0,S(t*1.6)*.14+S(t*9)*.2*e,0);r('tongue',0,0,0);if(N.tongue)N.tongue.scale.z=(t%3.2)<.5?1:.02;r('legL',-.3*hop);r('legR',-.3*hop)}
      else if(K==='bug'){r('head',b*.03,look,S(t*2.3)*.05);const w=.10+S(t*30)*.35*e+e*.6;r('wingL',0,0,w);r('wingR',0,0,-w);r('antL',S(t*3)*.12,0,S(t*2.1)*.1);r('antR',S(t*3+1)*.12,0,S(t*2.4)*.1);if(N.glow)N.glow.scale.setScalar(1+S(t*3)*.07);for(let i=0;i<3;i++){const q=S(t*7+i*2)*.12*e;r('legL'+i,0,q,0);r('legR'+i,0,-q,0)}}
      else if(K==='tree'){hip.rotation.z=S(t*1.1)*.02+S(t*9)*.04*e;r('head',0,0,S(t*1.3)*.03)}
      else if(K==='shoe'){hip.position.x=S(t*.8)*.04;r('tail',.05*b,S(t*1.2)*.25+S(t*8)*.2*e,0)}
      else if(K==='lobster'){r('wingL',-.1*b-e*(.5+F*.2),S(t*1.4)*.1,0);r('wingR',.1*b-e*(.5-F*.2),-S(t*1.4)*.1,0);r('tail',S(t*1.7)*.06+S(t*14)*.18*e,0,0);r('antL',S(t*2)*.1,S(t*1.6)*.12,0);r('antR',S(t*2.2)*.1,-S(t*1.6)*.12,0)}}};
}
