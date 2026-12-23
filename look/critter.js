/* One living animal at one age, for the map, cards, stage and battles. */
import * as T from 'three';import {buddy} from './buddy.js?v=1797993318';
export async function critter(id,form='adult'){
  const b=await buddy(id,form),up=b.update;let sad=0,tired=0,tk=0,hurt=0,t=0;b.mat=b.mats[0];b.ink=b.mats[1];const bird=b.kind==='bird',E=b.mat.emissive.clone(),W=new T.Color('#ffffff');
  Object.defineProperty(b,'busy',{get:()=>sad>0||hurt>0||b.mood!=='idle'});
  b.joy=()=>{if(!tired&&b.mood==='idle')b.do('joy')};b.sad=()=>{sad=1.8};b.tired=v=>{tired=v?1:0};b.ouch=()=>{hurt=.5};b.talking=false;
  b.update=dt=>{t+=dt;sad=Math.max(0,sad-dt);hurt=Math.max(0,hurt-dt);tk+=(tired-tk)*(1-Math.exp(-dt*5));const q=Math.max(tk,Math.min(1,sad*3,(1.8-sad)*4)*(sad>0?1:0));
    b.lid=hurt>0||tk>.4?'blink':q>.5&&t%3<1.2?'blink':null;up(dt);
    if(q>0){if(bird)b.head.rotation.x+=q*.42;b.hip.scale.y*=1-q*.05-tk*.16;b.hip.scale.x*=1+tk*.07;b.hip.scale.z*=1+tk*.07;if(sad>0)b.hip.rotation.z+=Math.sin(t*9)*.025*q;b.hip.rotation.x+=tk*.10}
    if(b.talking&&b.N.billB)b.N.billB.rotation.x+=.12+Math.abs(Math.sin(t*13))*.28;else if(b.talking)b.hip.scale.y*=1+Math.sin(t*15)*.02;
    if(hurt>0){b.mat.emissive.copy(W);b.mat.emissiveIntensity=hurt>.34?.75:hurt*.6;b.hip.rotation.z+=Math.sin(hurt*46)*.10*hurt*2}else if(b.mat.emissive.equals(W)){b.mat.emissive.copy(E);b.mat.emissiveIntensity=0}};
  return b}
