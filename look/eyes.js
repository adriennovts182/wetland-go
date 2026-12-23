/* Real eyes, painted from the living animals. 512 x 512 canvas, the eye is about 300 wide. "out" is the side away from the beak. */
const R=152,PI=Math.PI,K='#0d0b10';
const seed=n=>{let a=n;return()=>(a=(a*16807)%2147483647)/2147483647};
export function drawEye(x,E,side,look,px=0,py=0){
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,512,512);x.translate(256,256);x.lineCap=x.lineJoin='round';
  const mir=f=>{x.save();x.scale(side,1);f();x.restore()},el=(a,b,c,d,s,r=0)=>{x.beginPath();x.ellipse(a,b,c,d,r,0,7);x.fillStyle=s;x.fill()},rad=(a,b,r0,r1,...c)=>{const g=x.createRadialGradient(a,b,r0,a,b,r1);c.forEach((q,i)=>g.addColorStop(i/(c.length-1),q));return g};
  /* wet shine: a small window of light above, a soft glow of sky below */
  const shine=(k=1)=>{x.save();x.globalAlpha=.95;el(-40*k,-56*k,25*k,19*k,'#fff',-.5);x.globalAlpha=.75;el(-6*k,-78*k,8*k,6*k,'#fff',-.3);x.globalAlpha=.30;x.beginPath();x.arc(0,0,108*k,PI*.16,PI*.50);x.lineWidth=13*k;x.strokeStyle='#dff1ff';x.stroke();x.restore()};
  if(E.s==='crab'){                   /* compound eye: tall, made of tiny lenses, with a dark upright band; crabs have no eyelids */
    x.save();x.beginPath();x.ellipse(0,0,R,R,0,0,7);x.clip();x.fillStyle=E.base;x.fillRect(-256,-256,512,512);
    for(let j=-14;j<15;j++)for(let i=-9;i<10;i++)el(i*18+(j&1?9:0),j*11,5.2,3.1,E.dot);
    const g=x.createLinearGradient(-70,0,70,0);[['0',0],['cc',.30],['f5',.42],['f5',.58],['cc',.70],['0',1]].forEach(([a,s])=>g.addColorStop(s,E.band+(a==='0'?'00':a)));x.fillStyle=g;x.beginPath();x.ellipse(px*10,0,70,R*.92,0,0,7);x.fill();
    const s=x.createRadialGradient(0,0,90,0,0,R);s.addColorStop(0,'#00000000');s.addColorStop(1,'#1a120c66');x.fillStyle=s;x.fillRect(-256,-256,512,512);x.globalAlpha=.85;el(-62,-74,20,13,'#fff',-.5);x.restore();return}
  if(E.s==='larva'){                  /* a single dark dome with a faint blue sheen; no eyelids */
    el(0,0,R,R,K);x.save();x.beginPath();x.ellipse(0,0,R*.97,R*.97,0,0,7);x.clip();x.fillStyle=rad(-34,-44,10,190,'#3f5f8c','#1c2740','#0a0b14');x.fillRect(-256,-256,512,512);x.globalAlpha=.20;for(let j=-9;j<10;j++)for(let i=-8;i<9;i++)el(i*20+(j&1?10:0),j*17,7,7,'#9cc4ee');x.globalAlpha=1;shine(1.05);x.restore();return}
  /* birds: bare skin ring, dark eyelid edge, coloured iris, round pupil */
  const lid=()=>{x.beginPath();x.moveTo(-R*1.16,16);x.bezierCurveTo(-R*.98,-R*.66,-R*.50,-R*1.03,0,-R*1.03);x.bezierCurveTo(R*.60,-R*1.03,R*1.02,-R*.56,R*1.10,-4);x.bezierCurveTo(R*.98,R*.66,R*.52,R*1.03,0,R*1.03);x.bezierCurveTo(-R*.56,R*1.03,-R*1.0,R*.62,-R*1.16,16);x.closePath()};
  if(E.ring&&look!=='happy'&&look!=='blink')mir(()=>{x.save();x.scale(1.16,1.18);lid();x.fillStyle=E.ring;x.fill();x.restore()});
  if(look==='happy'||look==='blink'){  /* birds close the eye by raising the lower lid */
    mir(()=>{lid();x.fillStyle=E.lid;x.fill();x.lineWidth=15;x.strokeStyle=E.edge||'#1b1512';x.beginPath();x.moveTo(-R*1.08,10);x.quadraticCurveTo(0,look==='happy'?-104:-46,R*1.04,-6);x.stroke();x.globalAlpha=.35;x.lineWidth=6;for(const d of[44,80]){x.beginPath();x.moveTo(-R*.72,d*.7);x.quadraticCurveTo(0,d*.7-34,R*.70,d*.6);x.stroke()}});return}
  mir(()=>{lid();x.fillStyle=E.edge||'#1b1512';x.fill()});
  x.save();x.beginPath();x.ellipse(0,0,R*.90,R*.90,0,0,7);x.clip();x.fillStyle=rad(0,0,30,R*.92,...E.iris);x.fillRect(-256,-256,512,512);
  const a=px*7,b=py*6,P=R*.90*E.pupil,q=seed(7);x.globalAlpha=E.fib??.35;for(let i=0;i<110;i++){const t=i/110*PI*2+q()*.05,r0=P+q()*8,r1=R*(.62+q()*.24);x.strokeStyle=i%2?E.f1:E.f2;x.lineWidth=1.5+q()*2.5;x.beginPath();x.moveTo(Math.cos(t)*r0,Math.sin(t)*r0);x.lineTo(Math.cos(t+.03)*r1,Math.sin(t+.03)*r1);x.stroke()}x.globalAlpha=1;
  const l=x.createRadialGradient(0,0,R*.70,0,0,R*.91);l.addColorStop(0,'#00000000');l.addColorStop(1,'#000000a0');x.fillStyle=l;x.fillRect(-256,-256,512,512);
  el(a,b,P+5,P+5,'#00000055');el(a,b,P,P,K);
  const s=x.createLinearGradient(0,-R,0,-R*.2);s.addColorStop(0,'#000000a8');s.addColorStop(1,'#00000000');x.fillStyle=s;x.fillRect(-256,-256,512,512);shine();x.restore();
  /* the bony ridge that shades a hunter's eye; every bird narrows its eyes a little when it strikes */
  const f=look==='fierce'||look==='glow'?1:0;if(E.ridge||f)mir(()=>{const h=(E.ridge?44:0)+f*34;x.save();lid();x.clip();x.fillStyle=E.lid;x.beginPath();x.moveTo(-230,-R*1.1+h*1.9);x.quadraticCurveTo(0,-R*1.18+h*1.2,230,-R*1.15+h*.5);x.lineTo(230,-260);x.lineTo(-230,-260);x.fill();x.lineWidth=17;x.strokeStyle=E.edge||'#1b1512';x.beginPath();x.moveTo(-230,-R*1.1+h*1.9);x.quadraticCurveTo(0,-R*1.18+h*1.2,230,-R*1.15+h*.5);x.stroke();x.restore();
    if(E.ridge){x.globalAlpha=.8;x.fillStyle=E.ridge;x.beginPath();x.moveTo(-R*1.5,34);x.quadraticCurveTo(-R*.8,-R*1.02,10,-R*1.10);x.quadraticCurveTo(R*.9,-R*1.12,R*1.45,-R*.62);x.quadraticCurveTo(R*.8,-R*1.42,0,-R*1.40);x.quadraticCurveTo(-R*1.0,-R*1.30,-R*1.5,34);x.fill();x.globalAlpha=1}})}
