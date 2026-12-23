/* Puts one animal, at one age, on its card: feet on the ground line, sized to fit. The canvas covers x -42..394, y -32..470 of the 352 x 540 picture. */
import * as T from 'three';import {critter} from './critter.js?v=1797993318';
export const CW=436,CH=502;const FOOT=409+32,EL=.11,FOV=16,SZ={baby:.70,young:.86,adult:1};
export const LIGHT={y:['#ffffff','#cfc6d8',1.95,'#fff6e4',2.1],d:['#fff2ec','#c9b0c4',1.9,'#fff0d8',2.1],k:['#ffeadc','#a886a8',1.9,'#ffe8c8',2.1],n:['#d4e2ff','#7a86bc',1.85,'#e8f0ff',1.9]};
/* what kind of place each picture shows, and whether the animal hovers in it */
export const look=(id,form)=>{const F=window.WG_FORMS[id],f=F.f[form],sc=f.sc||F.sc,wet=sc[0]==='under';return {sc,yaw:f.yaw,lift:wet?(form==='adult'?46:64):id==='firefly'&&form==='adult'?30:0}};
export async function stage(renderer,id,form='adult',time){
 const K=look(id,form),yaw=K.yaw,s=new T.Scene(),L=LIGHT[time||K.sc[1]];
 s.add(new T.HemisphereLight(L[0],L[1],L[2]));const d=new T.DirectionalLight(L[3],L[4]);d.position.set(-1.6,3,3);s.add(d);
 const a=await critter(id,form),h=new T.Group();h.add(a.root);s.add(h);h.rotation.y=yaw;a.update(.001);h.updateMatrixWorld(true);
 const b=new T.Box3(),q=new T.Box3();a.root.traverse(o=>{if(o.isMesh){q.setFromObject(o,true);b.union(q)}});const S=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
 h.position.set(-c.x,0,-c.z);const px=Math.min(292/S.y,(a.kind==="bird"?300:308)/S.x)*SZ[form],view=CH/px,D=view/2/Math.tan(FOV*Math.PI/360),mid=(FOOT-CH/2-K.lift)/px;
 const cam=new T.PerspectiveCamera(FOV,CW/CH,.1,D+20);cam.position.set(0,mid+Math.sin(EL)*D,Math.cos(EL)*D);cam.lookAt(0,mid,0);
 return {a,draw(turn=0){h.rotation.y=yaw+turn;renderer.render(s,cam)},free(){a.free()}}}
