/* Puts one animal on its card: feet on the ground line, sized to fit. The canvas covers x -42..394, y -32..470 of the 352 x 540 picture. */
import * as T from 'three';import {critter} from './critter.js?v=1797932848';
export const CW=436,CH=502;const FOOT=409+32,EL=.11,FOV=16;
export async function stage(renderer,id,yaw,time='y',lift=0){
 const s=new T.Scene(),L={y:['#ffffff','#d6cfae',1.75,'#fff6e4',2.05],d:['#fff4ee','#d4b8b4',1.75,'#fff0d8',2],k:['#ffe6da','#a3809c',1.8,'#ffe6c4',2],n:['#d4e2ff','#7a86bc',1.75,'#e8f0ff',1.8]}[time];
 s.add(new T.HemisphereLight(L[0],L[1],L[2]));const d=new T.DirectionalLight(L[3],L[4]);d.position.set(-1.6,3,3);s.add(d);
 const a=await critter(id),h=new T.Group();h.add(a.root);s.add(h);h.rotation.y=yaw;h.updateMatrixWorld(true);
 const b=new T.Box3(),q=new T.Box3();a.root.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();q.setFromObject(o,true);b.union(q)}});const S=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
 h.position.set(-c.x,0,-c.z);const px=Math.min(292/S.y,(a.kind==='bird'?300:262)/S.x,560),view=CH/px,D=view/2/Math.tan(FOV*Math.PI/360),mid=(FOOT-CH/2-lift)/px-(a.kind==='bird'?0:S.z*.5*Math.sin(EL)*.9);
 const cam=new T.PerspectiveCamera(FOV,CW/CH,.1,D+20);cam.position.set(0,mid+Math.sin(EL)*D,Math.cos(EL)*D);cam.lookAt(0,mid,0);
 return {a,draw(turn=0){h.rotation.y=yaw+turn;renderer.render(s,cam)},free(){s.traverse(o=>{if(o.isMesh)o.geometry.dispose()});a.free();a.mat.dispose();a.ink.dispose()}}}
