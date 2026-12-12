// Blip's visualizers (2026-10-16; sixteen more 2026-10-18, see below): ten styles drawn on a 2D canvas, shared by the music pop-out (renderer.js) and the
// full-screen visualizer window (viz.html). The owner asked for the kinds of styles vizz.fm offers (Mesh Grid, Audio
// Tunnel, Particle Dance, ...); these are Blip's own versions in Blip's colours, not vizz.fm's code.
// The signal: when Blip may listen (listen(): macOS system-audio loopback through ScreenCaptureKit, the same Screen
// Recording permission the room world uses) the styles follow the real sound: 40 bands, 128 fine bands, the waveform,
// loudness and beats found from bass energy. Otherwise they fall back to a procedural signal that moves only while a
// song plays, seeded by the track ID.
// Exposes globalThis.BlipViz = {MODES, has(id), name(id), draw(id, ctx, rect, t, signal), signal(), listen()}.
(function(root){
const C={cyan:'#59f0ff',ice:'#c9fbff',deep:'#2fe0ec',pink:'#ff8fd8',lav:'#c9a8ff',sun:'#ffe58a',mint:'#7be3c0'};
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const hash=s=>{let h=2166136261;for(const ch of String(s))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0};
// cheap smooth noise from a few sines (no tables, deterministic)
const noise=(x,y,z=0)=>(Math.sin(x*1.7+z)*Math.cos(y*1.3-z*.7)+Math.sin(x*.9-y*1.1+z*1.3)*.6+Math.sin((x+y)*2.3+z*.4)*.3)/1.9;
const band=(s,f)=>s.levels[Math.min(s.levels.length-1,Math.max(0,Math.floor(f*s.levels.length)))]||0;
const fine=(s,f)=>{const a=s.fine,n=a.length,u=clamp(f)*(n-1),i=Math.floor(u),k=u-i;return (a[i]||0)*(1-k)+(a[Math.min(n-1,i+1)]||0)*k};
const avg=(s,a,b)=>{let n=0,v=0;for(let i=Math.floor(a*s.levels.length);i<Math.ceil(b*s.levels.length);i++){v+=s.levels[i]||0;n++}return n?v/n:0};
const wave=(s,f)=>s.wave[Math.min(s.wave.length-1,Math.max(0,Math.floor(f*s.wave.length)))]||0;
const hsl=(h,l=70,a=1)=>`hsla(${h},95%,${l}%,${a})`;
// each mode keeps a little state (particles) per canvas
const store=new WeakMap(),mem=(ctx,id,make)=>{let m=store.get(ctx);if(!m)store.set(ctx,m={});return m[id]??=make()};
const glow=(x,c,b)=>{x.shadowColor=c;x.shadowBlur=b};
const dot=(x,px,py,r)=>{x.beginPath();x.arc(px,py,r,0,TAU);x.fill()};
function bloom(x,cx,cy,r,c,a){const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=a;x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2);x.globalAlpha=1}
// a shockwave ring per beat, shared by several styles
function rings(x,id,t,s,cx,cy,max,col){const m=mem(x,id+'rings',()=>({list:[],last:0}));if(s.beat>.75&&t-m.last>220){m.list.push(t);m.last=t}m.list=m.list.filter(r=>t-r<1400);
 for(const r of m.list){const u=(t-r)/1400;x.globalAlpha=(1-u)*.5*s.energy;x.strokeStyle=col;x.lineWidth=1+(1-u)*3;x.beginPath();x.arc(cx,cy,u*max,0,TAU);x.stroke()}x.globalAlpha=1}

// an off-screen canvas (null when there is no DOM, e.g. the headless tests)
const offscreen=(w,h)=>typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):typeof document!=='undefined'?Object.assign(document.createElement('canvas'),{width:w,height:h}):null;
// MilkDrop-style feedback: last frame redrawn slightly zoomed, turned and hue-shifted under the new one (modes with keep:true)
function feedback(x,R,{zoom=1.02,rot=0,alpha=.92,hue=0,dx=0,dy=0}={}){const T=x.getTransform?.();if(!x.canvas||!T){x.clearRect(R.x,R.y,R.w,R.h);return}
 const F=mem(x,'feedback',()=>({c:offscreen(2,2)}));if(!F.c){x.clearRect(R.x,R.y,R.w,R.h);return}const w=Math.max(2,Math.round(R.w*T.a)),h=Math.max(2,Math.round(R.h*T.d));if(F.c.width!==w||F.c.height!==h){F.c.width=w;F.c.height=h}
 const c=F.c.getContext('2d');c.clearRect(0,0,w,h);c.drawImage(x.canvas,R.x*T.a+T.e,R.y*T.d+T.f,w,h,0,0,w,h);x.clearRect(R.x,R.y,R.w,R.h);
 x.save();x.globalAlpha=alpha;if(hue)x.filter=`hue-rotate(${hue}deg)`;const cx=R.x+R.w/2+dx,cy=R.y+R.h/2+dy;x.translate(cx,cy);x.rotate(rot);x.scale(zoom,zoom);x.translate(-cx,-cy);x.drawImage(F.c,R.x,R.y,R.w,R.h);x.restore()}
const GLYPHS='アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン01ブリプ<>=+*';

const MODES=[
 {id:'mesh',name:'Mesh Grid',trail:.3,draw(x,R,t,s){ // a dotted floor and ceiling rushing toward you, light streaks and a glowing horizon
  const cx=R.x+R.w/2,cy=R.y+R.h*.48,F=Math.min(R.w,R.h)*.9,speed=.0014+.005*s.energy*(1+s.beat*.6),m=mem(x,'meshz',()=>({z:0,last:t}));m.z+=(t-m.last)*speed;m.last=t;const off=m.z%1,cols=40,rows=26;
  bloom(x,cx,cy,Math.min(R.w,R.h)*(.25+.15*s.beat),'rgba(201,168,255,.55)',.5*s.energy+.1);
  x.globalCompositeOperation='lighter';
  for(const side of [1,-1])for(let r=rows;r>=1;r--){const z=(r-off)*.55,fade=clamp(1.15-z/(rows*.55))*clamp(z*1.5);if(z<=.15)continue;
   for(let c=0;c<=cols;c++){const u=c/cols,lx=(u-.5)*6,lift=fine(s,Math.abs(u-.5)*1.9)*(1+s.beat*.6)*clamp(1-z/12),Y=side*(.5-lift*.32),px=cx+lx/z*F,py=cy+Y/z*F;
    if(px<R.x||px>R.x+R.w||py<R.y||py>R.y+R.h)continue;x.globalAlpha=fade*(.35+.65*clamp(lift*2));x.fillStyle=lift>.35?C.pink:side>0?C.ice:C.lav;const d=Math.max(1,4.6/z);x.fillRect(px-d/2,py-d/2,d,d)}}
  // the horizon: a thin spectrum line where floor and ceiling meet
  x.globalAlpha=.8;x.strokeStyle=C.cyan;glow(x,C.cyan,10);x.lineWidth=1.2;x.beginPath();for(let i=0;i<=120;i++){const u=i/120,px=R.x+u*R.w,py=cy-fine(s,Math.abs(u-.5)*2)*R.h*.05*(1+s.beat);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();x.shadowBlur=0;
  const st=mem(x,'mesh',()=>Array.from({length:160},()=>({a:Math.random()*TAU,d:Math.random(),v:.3+Math.random(),c:Math.random()<.2})));x.lineCap='round';
  for(const p of st){const o=p.d;p.d+=(.003+.03*s.energy*p.v)*(1+s.beat*1.5);if(p.d>1.2){p.d=.02;p.a=Math.random()*TAU}const M=Math.max(R.w,R.h)*.75,r0=o*o*M,r1=p.d*p.d*M;
   x.globalAlpha=clamp(p.d*1.4)*.9;x.strokeStyle=p.c?C.pink:'#ffffff';x.lineWidth=.6+p.d*2.4;x.beginPath();x.moveTo(cx+Math.cos(p.a)*r0,cy+Math.sin(p.a)*r0);x.lineTo(cx+Math.cos(p.a)*r1,cy+Math.sin(p.a)*r1);x.stroke()}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'tunnel',name:'Audio Tunnel',trail:.35,draw(x,R,t,s){ // rings flying at you, bent by the spectrum, sparks riding them, the waveform at the mouth
  const cx=R.x+R.w/2+Math.sin(t/1700)*R.w*.05,cy=R.y+R.h/2+Math.cos(t/2100)*R.h*.06,F=Math.min(R.w,R.h)*.42,n=26,m=mem(x,'tz',()=>({z:0,last:t}));m.z+=(t-m.last)*(.0007+.0028*s.energy*(1+s.beat));m.last=t;const off=m.z%1,sides=6+(s.seed%3)*2;
  bloom(x,cx,cy,F*.5,'rgba(89,240,255,.6)',.35+.4*s.beat*s.energy);x.globalCompositeOperation='lighter';
  for(let k=n;k>=1;k--){const z=(k-off)/n*4+.12,rad=F/z,rot=t/3000+k*.16+m.z*.05,hue=(185+k*9+t/50)%360;x.globalAlpha=clamp(1.2-z/4)*clamp(z*2);x.strokeStyle=hsl(hue,68);glow(x,hsl(hue,60),8);x.lineWidth=Math.max(.8,3.4/z);
   const pts=sides*8;x.beginPath();for(let i=0;i<=pts;i++){const a=rot+i/pts*TAU,w=1+fine(s,(i%pts)/pts)*.5*(1+s.beat),rr=rad*w;i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.86):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.86)}x.closePath();x.stroke();
   x.shadowBlur=0;x.fillStyle='#ffffff';for(let q=0;q<sides;q++){const a=rot*1.7+q/sides*TAU;dot(x,cx+Math.cos(a)*rad,cy+Math.sin(a)*rad*.86,Math.max(.8,2.4/z))}}
  // the mouth of the tunnel: the live waveform wrapped round a circle
  x.globalAlpha=.9;x.strokeStyle=C.pink;glow(x,C.pink,12);x.lineWidth=2;x.beginPath();for(let i=0;i<=256;i++){const a=i/256*TAU,rr=F*1.25*(1+wave(s,i/256)*.25*s.energy);i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.86):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.86)}x.stroke();
  x.shadowBlur=0;x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'dance',name:'Particle Dance',trail:.18,draw(x,R,t,s){ // a flock orbiting the centre on a flow field, links between neighbours, a burst on every beat
  const P=mem(x,'dance',()=>Array.from({length:340},(_,i)=>({a:Math.random()*TAU,r:.15+Math.random()*.85,h:i%3,v:.5+Math.random(),x:0,y:0}))),cx=R.x+R.w/2,cy=R.y+R.h/2;
  x.globalCompositeOperation='lighter';
  for(const p of P){p.a+=(.002+.012*s.energy*p.v)*(p.h===1?-1:1)*(1+s.beat);const wob=noise(Math.cos(p.a)*2+p.v,Math.sin(p.a)*2,t/1500)*.2,rr=p.r*(1+fine(s,p.r)*.4*(1+s.beat*1.6))+wob;
   p.x=cx+Math.cos(p.a)*rr*R.w*.46;p.y=cy+Math.sin(p.a)*rr*R.h*.44;const r=1+fine(s,p.r)*4.5*(1+s.beat);x.globalAlpha=.5+.5*s.energy;x.fillStyle=[C.cyan,C.pink,C.sun][p.h];dot(x,p.x,p.y,r)}
  x.globalAlpha=.22*s.energy+.04;x.strokeStyle=C.ice;x.lineWidth=.6;x.beginPath();const lim=(Math.min(R.w,R.h)*.08)**2;
  for(let i=0;i<P.length;i+=2)for(let j=i+1;j<P.length;j+=6){const dx=P[i].x-P[j].x,dy=P[i].y-P[j].y;if(dx*dx+dy*dy<lim){x.moveTo(P[i].x,P[i].y);x.lineTo(P[j].x,P[j].y)}}x.stroke();
  x.globalCompositeOperation='source-over';rings(x,'dance',t,s,cx,cy,Math.max(R.w,R.h)*.6,C.ice);x.globalAlpha=1}},
 {id:'spheres',name:'Orbital Spheres',trail:.4,draw(x,R,t,s){ // a sun with a spectrum corona and moons on tilted orbits, sorted by depth
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h),core=S*(.11+.05*avg(s,0,.2)+.03*s.beat),wide=R.w/R.h>1.3?1.45:1,items=[];
  bloom(x,cx,cy,core*4,'rgba(89,240,255,.5)',.3+.4*s.energy);
  // faint orbit paths
  for(let o=0;o<4;o++){const tilt=.3+o*.28,rad=S*(.22+o*.09);x.globalAlpha=.12+.1*s.energy;x.strokeStyle=C.ice;x.lineWidth=1;x.beginPath();x.ellipse(cx,cy,rad*wide,rad*tilt*.6,0,0,TAU);x.stroke()}
  for(let o=0;o<4;o++){const tilt=.3+o*.28,rad=S*(.22+o*.09),count=4+o*3,spin=t/(2400+o*900)*(o%2?-1:1);
   for(let k=0;k<count;k++){const a=spin+k/count*TAU,z=Math.sin(a),px=cx+Math.cos(a)*rad*wide,py=cy+z*rad*tilt*.6;items.push({z,px,py,r:S*(.014+.03*fine(s,(o*count+k)/30))*(1+z*.25),c:[C.cyan,C.pink,C.lav,C.sun][o]})}}
  const sun=()=>{x.globalCompositeOperation='lighter';x.strokeStyle=C.ice;x.lineWidth=1.4;x.globalAlpha=.7;x.beginPath();for(let i=0;i<180;i++){const a=i/180*TAU+t/4000,l=core*(1.1+fine(s,i<90?i/90:(180-i)/90)*1.3);x.moveTo(cx+Math.cos(a)*core*1.02,cy+Math.sin(a)*core*1.02);x.lineTo(cx+Math.cos(a)*l,cy+Math.sin(a)*l)}x.stroke();x.globalCompositeOperation='source-over';x.globalAlpha=1;
   const g=x.createRadialGradient(cx-core*.3,cy-core*.35,core*.1,cx,cy,core);g.addColorStop(0,'#ffffff');g.addColorStop(.5,C.ice);g.addColorStop(1,C.deep);x.fillStyle=g;glow(x,C.cyan,30*s.energy);dot(x,cx,cy,core);x.shadowBlur=0};
  items.sort((a,b)=>a.z-b.z);let drawn=false;for(const it of items){if(!drawn&&it.z>0){sun();drawn=true}const g=x.createRadialGradient(it.px-it.r*.3,it.py-it.r*.3,it.r*.1,it.px,it.py,it.r);g.addColorStop(0,'#ffffff');g.addColorStop(1,it.c);x.fillStyle=g;x.globalAlpha=.55+.45*(it.z+1)/2;glow(x,it.c,8);dot(x,it.px,it.py,it.r);x.shadowBlur=0;x.globalAlpha=1}
  if(!drawn)sun()}},
 {id:'spheremesh',name:'Sphere Mesh',trail:.35,draw(x,R,t,s){ // a turning ball of 900 dots swelling with the fine spectrum, girdled by rings
  const cx=R.x+R.w/2,cy=R.y+R.h/2,rad=Math.min(R.w,R.h)*.32,n=900,ry=t/3200,rx=Math.sin(t/5100)*.5,ga=Math.PI*(3-Math.sqrt(5)),cX=Math.cos(ry),sX=Math.sin(ry),cR=Math.cos(rx),sR=Math.sin(rx);
  bloom(x,cx,cy,rad*1.6,'rgba(201,168,255,.45)',.3+.4*s.energy*s.beat);x.globalCompositeOperation='lighter';
  for(let i=0;i<n;i++){const y=1-i/(n-1)*2,r=Math.sqrt(1-y*y),a=i*ga;let X=Math.cos(a)*r,Y=y,Z=Math.sin(a)*r;[X,Z]=[X*cX-Z*sX,X*sX+Z*cX];[Y,Z]=[Y*cR-Z*sR,Y*sR+Z*cR];
   const push=1+fine(s,(y+1)/2)*.42*(1+s.beat*.8),px=cx+X*rad*push,py=cy+Y*rad*push,d=(Z+1)/2;x.globalAlpha=.18+.82*d;x.fillStyle=push>1.25?C.pink:d>.6?C.ice:C.cyan;const sz=1.2+d*2.8;x.fillRect(px-sz/2,py-sz/2,sz,sz)}
  for(let k=0;k<3;k++){const tilt=.25+k*.15,rr=rad*(1.35+k*.18)*(1+avg(s,k*.3,k*.3+.3)*.2);x.globalAlpha=.35;x.strokeStyle=[C.cyan,C.pink,C.sun][k];x.lineWidth=1;x.beginPath();x.ellipse(cx,cy,rr,rr*tilt,ry*(k%2?-1:1)*.4,0,TAU);x.stroke()}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'dotgrid',name:'Dot Grid',trail:0,draw(x,R,t,s){ // a field of dots coloured by distance, ripples on every beat and the waveform rolling across
  const step=Math.max(10,Math.min(R.w,R.h)/38),cols=Math.round(R.w/step),rows=Math.round(R.h/step),gx=R.w/cols,gy=R.h/rows,cx=cols/2,cy=rows/2,D=Math.hypot(cx,cy),rip=mem(x,'dots',()=>({rings:[],last:0}));
  if(s.beat>.75&&t-rip.last>240){rip.rings.push(t);rip.last=t}rip.rings=rip.rings.filter(r=>t-r<1800);
  for(let i=0;i<=cols;i++){const wv=wave(s,i/cols)*s.energy;for(let j=0;j<=rows;j++){const d=Math.hypot(i-cx,(j-cy)*1.2);let v=fine(s,Math.min(1,d/D))*.75;for(const r of rip.rings){const front=(t-r)/1800*D*1.3;v+=Math.max(0,1-Math.abs(d-front)/1.6)*(1-(t-r)/1800)}
   v+=Math.max(0,1-Math.abs(j-(cy+wv*rows*.4))/1.2)*.6;v=clamp(v*s.energy+.05);const hue=(190+d/D*120+t/80)%360;x.globalAlpha=.2+.8*v;x.fillStyle=v>.65?'#ffffff':hsl(hue,62+v*20);dot(x,R.x+i*gx,R.y+j*gy,.8+v*Math.min(gx,gy)*.38)}}x.globalAlpha=1}},
 {id:'lightfall',name:'Light Fall',trail:.25,draw(x,R,t,s){ // light raining down, longer and brighter in louder bands, splashing and reflecting off the floor
  const L=mem(x,'fall',()=>({drops:Array.from({length:180},()=>({u:Math.random(),y:Math.random(),v:.4+Math.random()})),sp:[]})),floor=R.y+R.h*.86;x.lineCap='round';x.globalCompositeOperation='lighter';
  for(const p of L.drops){const lv=fine(s,p.u);p.y+=(.003+.022*s.energy*p.v)*(1+lv);const py=R.y+p.y*R.h;if(py>floor){if(s.energy>.1)for(let k=0;k<3;k++)L.sp.push({x:R.x+p.u*R.w,y:floor,vx:(Math.random()-.5)*2,vy:-1-Math.random()*2.5*lv,life:1});p.y=-.2-Math.random()*.2;p.u=Math.random();continue}
   const px=R.x+p.u*R.w,len=R.h*(.05+lv*.4),hue=190+p.u*140,g=x.createLinearGradient(px,py-len,px,py);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,hsl(hue,75));x.strokeStyle=g;x.globalAlpha=.5+.5*s.energy;x.lineWidth=1+lv*3;x.beginPath();x.moveTo(px,py-len);x.lineTo(px,py);x.stroke()}
  L.sp=L.sp.slice(-500);for(const q of L.sp){q.x+=q.vx;q.y+=q.vy;q.vy+=.12;q.life-=.03;x.globalAlpha=Math.max(0,q.life)*.8;x.fillStyle=C.ice;x.fillRect(q.x,q.y,1.6,1.6)}L.sp=L.sp.filter(q=>q.life>0);
  // the floor: a glowing line with the spectrum reflected below it
  x.globalAlpha=.7;x.strokeStyle=C.cyan;x.lineWidth=1;x.beginPath();x.moveTo(R.x,floor);x.lineTo(R.x+R.w,floor);x.stroke();
  for(let i=0;i<64;i++){const u=i/64,h=fine(s,u)*R.h*.12;x.globalAlpha=.25*s.energy;x.fillStyle=hsl(190+u*140,70);x.fillRect(R.x+u*R.w,floor+2,R.w/64-2,h)}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'vortex',name:'Tornado Vortex',trail:.22,draw(x,R,t,s){ // a funnel of particles spiralling up and swaying, debris flung off on the beat
  const cx=R.x+R.w/2,base=R.y+R.h*.94,top=R.y+R.h*.06,V=mem(x,'vortex',()=>Array.from({length:900},()=>({h:Math.random(),a:Math.random()*TAU,s:.5+Math.random()})));
  const sway=t=>Math.sin(t/1400)*R.w*.06;bloom(x,cx+sway(t)*.5,base-R.h*.1,R.w*.2,'rgba(201,168,255,.5)',.3+.3*s.energy);x.globalCompositeOperation='lighter';
  for(const p of V){p.h+=(.0012+.006*s.energy)*p.s;p.a+=(.02+.09*s.energy)*(1.4-p.h)*(1+s.beat*.6);if(p.h>1){p.h=0;p.a=Math.random()*TAU}
   const rad=(R.w*.04+p.h*p.h*R.w*.36)*(1+fine(s,p.h)*.35*(1+s.beat)),px=cx+sway(t-p.h*900)*p.h*2+Math.cos(p.a)*rad,py=lerp(base,top,p.h)+Math.sin(p.a)*rad*.2,front=Math.sin(p.a)>0;
   x.globalAlpha=(front?.95:.35)*clamp(p.h*5)*clamp((1-p.h)*4);x.fillStyle=front?(p.s>1.25?C.pink:C.ice):C.lav;const sz=front?2.6:1.6;x.fillRect(px-sz/2,py-sz/2,sz,sz)}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'polar',name:'Polar Curves',trail:.3,draw(x,R,t,s){ // layered rose curves blooming with the bands, with bright beads tracing each one
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.43,k0=3+(s.seed%5);x.lineJoin='round';x.globalCompositeOperation='lighter';
  for(let L=0;L<6;L++){const k=k0+L*.5+Math.sin(t/7000)*.25,amp=S*(.45+.1*L)*(.55+.55*avg(s,L/6,L/6+.2)*(1+s.beat*.5)),rot=t/(4000+L*1300)*(L%2?-1:1),col=[C.cyan,C.pink,C.lav,C.sun,C.mint,C.ice][L];
   x.strokeStyle=col;x.globalAlpha=.1+.2*s.energy;x.lineWidth=1;glow(x,col,4);x.beginPath();
   for(let i=0;i<=900;i++){const a=i/900*TAU*2,r=amp*Math.cos(k*a)*(1+wave(s,i/900)*.08*s.energy),px=cx+Math.cos(a+rot)*r,py=cy+Math.sin(a+rot)*r;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();x.shadowBlur=0;
   x.fillStyle='#ffffff';for(let b=0;b<3;b++){const a=(t/2000+b/3+L*.1)%1*TAU*2,r=amp*Math.cos(k*a);x.globalAlpha=.9;dot(x,cx+Math.cos(a+rot)*r,cy+Math.sin(a+rot)*r,1.6+s.beat*2)}}
  bloom(x,cx,cy,S*.25,'rgba(255,229,138,.5)',.15+.3*s.beat*s.energy);x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'topo',name:'Topological',trail:0,draw(x,R,t,s){ // ridge lines rising out of the song, coloured by height, the near ridges hiding the far ones
  const lines=Math.max(18,Math.round(R.h/12)),gap=R.h*.8/lines,steps=140;
  for(let L=0;L<lines;L++){const y0=R.y+R.h*.14+L*gap,pts=[];let peak=0;for(let i=0;i<=steps;i++){const u=i/steps,mid=Math.exp(-(((u-.5)/.22)**2)),h=(noise(u*7,L*.35,t/1800)*.5+.5)*mid*(.15+fine(s,Math.abs(u-.5)*1.7)*1.8*(1+s.beat*.4))*(.3+.7*s.energy);peak=Math.max(peak,h);pts.push([R.x+u*R.w,y0-h*gap*6])}
   x.save();x.globalCompositeOperation='destination-out';x.beginPath();x.moveTo(R.x,y0+gap);pts.forEach(p=>x.lineTo(...p));x.lineTo(R.x+R.w,y0+gap);x.closePath();x.fill();x.restore();
   const g=x.createLinearGradient(0,y0-gap*6*peak,0,y0);g.addColorStop(0,C.pink);g.addColorStop(.5,C.ice);g.addColorStop(1,C.cyan);x.strokeStyle=g;x.globalAlpha=.4+.6*(L/lines);x.lineWidth=1.3;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke()}x.globalAlpha=1}},
 // 2026-10-18: sixteen more. The owner asked for styles like vvavy.io's library and Webamp's (Winamp 2) visualizers;
 // these are Blip's own canvas versions written from the ideas (descriptions and look), not those sites' code.
 {id:'memspiral',name:'Memory Spiral',trail:.82,draw(x,R,t,s){ // golden spiral arms of motes, aura orbits breathing round them, a slow-fading tapestry
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.46,arms=5,spin=t/6000;bloom(x,cx,cy,S*.5,'rgba(201,168,255,.55)',.2+.4*s.beat*s.energy);x.globalCompositeOperation='lighter';
  for(let a=0;a<arms;a++)for(let i=1;i<70;i++){const u=i/70,v=fine(s,u),ang=spin*(1+a%2*.3)+a/arms*TAU+u*5.6,r=S*u*(1+v*.35*(1+s.beat));x.globalAlpha=(.25+.75*v)*(1-u*.4);x.fillStyle=hsl((265-u*90+a*14+t/90)%360,72);dot(x,cx+Math.cos(ang)*r,cy+Math.sin(ang)*r*.92,.8+v*3.2*(1-u*.4))}
  for(let k=0;k<3;k++){const rr=S*(.38+k*.24)*(1+avg(s,k*.3,k*.3+.3)*.18);x.globalAlpha=.18+.15*s.energy;x.strokeStyle=[C.lav,C.pink,C.cyan][k];x.lineWidth=1.2;x.beginPath();x.ellipse(cx,cy,rr,rr*(.55+k*.12),t/(5000+k*1700)*(k%2?-1:1),0,TAU);x.stroke()}
  const M=mem(x,'motes',()=>Array.from({length:120},()=>({a:Math.random()*TAU,r:.2+Math.random()*.9,v:.5+Math.random()})));for(const p of M){p.a+=.0016*p.v*(1+s.energy*2);const rr=S*p.r*(1+Math.sin(t/1300+p.v*9)*.05);x.globalAlpha=.4+.6*Math.abs(Math.sin(t/400+p.v*20));x.fillStyle='#ffffff';dot(x,cx+Math.cos(p.a)*rr,cy+Math.sin(p.a)*rr*.8,.7)}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'echohalo',name:'Echo Halo',trail:.2,draw(x,R,t,s){ // every beat leaves a ring shaped like that moment's spectrum, drifting outward as a fading echo
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.5,E=mem(x,'echo',()=>({list:[],last:0}));
  if((s.beat>.75&&t-E.last>200)||t-E.last>900){E.list.push({t0:t,shape:Float32Array.from({length:48},(_,i)=>fine(s,i<24?i/24:(48-i)/24)),hue:(190+E.list.length*23)%360});E.last=t}E.list=E.list.filter(r=>t-r.t0<3400).slice(-40);
  x.globalCompositeOperation='lighter';x.lineJoin='round';
  for(const r of E.list){const u=(t-r.t0)/3400,rad=S*(.12+u*1.05);x.globalAlpha=(1-u)*.85;x.strokeStyle=hsl(r.hue,70);glow(x,hsl(r.hue,60),10*(1-u));x.lineWidth=1+(1-u)*2.5;x.beginPath();for(let i=0;i<=96;i++){const a=i/96*TAU-Math.PI/2,v=r.shape[i%48],rr=rad*(1+v*.3);i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.stroke()}
  x.shadowBlur=0;bloom(x,cx,cy,S*.3,'rgba(201,251,255,.7)',.2+.5*s.energy*(.5+s.beat));x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'glyphrain',name:'Glyph Rain',trail:.45,draw(x,R,t,s){ // columns of falling glyphs, each column's speed set by its band; beats glitch a stripe sideways in pink
  const fs=Math.max(11,Math.round(Math.min(R.w,R.h)/34)),n=Math.ceil(R.w/fs),G=mem(x,'glyph',()=>({cols:[],gl:{y:-1,until:0,dx:0}}));
  while(G.cols.length<n)G.cols.push({y:Math.random()*-40,v:.5+Math.random(),ch:Array.from({length:24},()=>GLYPHS[Math.floor(Math.random()*GLYPHS.length)])});
  if(s.beat>.8&&t>G.gl.until){G.gl={y:R.y+Math.random()*R.h,until:t+160,dx:(Math.random()-.5)*fs*4}}
  x.font=`${fs}px ui-monospace,Menlo,monospace`;x.textAlign='center';x.textBaseline='top';
  for(let c=0;c<n;c++){const col=G.cols[c],lv=band(s,c/n);col.y+=(.08+lv*.6+s.energy*.15)*col.v;if(Math.random()<.05)col.ch[Math.floor(Math.random()*24)]=GLYPHS[Math.floor(Math.random()*GLYPHS.length)];
   if((col.y-24)*fs>R.h){col.y=Math.random()*-10;col.v=.5+Math.random()}
   for(let k=0;k<20;k++){const py=R.y+(Math.floor(col.y)-k)*fs;if(py<R.y-fs||py>R.y+R.h)continue;const glitch=t<G.gl.until&&Math.abs(py-G.gl.y)<fs*2;x.globalAlpha=k?(1-k/20)*(.35+.65*s.energy):1;x.fillStyle=k?(glitch?C.pink:k<3?C.ice:C.mint):'#ffffff';x.fillText(col.ch[k],R.x+c*fs+fs/2+(glitch?G.gl.dx:0),py)}}
  x.globalAlpha=1}},
 {id:'road',name:'Endless Road',trail:0,draw(x,R,t,s){ // a neon motorway to a striped sun; the spectrum is the mountains and every beat races a shockwave to the horizon
  const hz=R.y+R.h*.56,sw=Math.sin(t/1600)*R.w*.04*(1+s.energy),vx=R.x+R.w/2+sw,M=mem(x,'road',()=>({z:0,last:t,waves:[],lb:0}));M.z+=(t-M.last)*(.0006+.003*s.energy*(1+s.beat));M.last=t;
  const sr=R.h*(.2+.04*avg(s,0,.15)),sg=x.createLinearGradient(0,hz-sr,0,hz);sg.addColorStop(0,C.sun);sg.addColorStop(1,C.pink);x.fillStyle=sg;x.save();x.beginPath();x.arc(vx,hz,sr,Math.PI,TAU);x.clip();x.fillRect(vx-sr,hz-sr,sr*2,sr);x.globalCompositeOperation='destination-out';for(let k=0;k<6;k++){const yy=hz-sr*.08-k*sr*.13;x.fillRect(vx-sr,yy,sr*2,2+k*.6)}x.restore();
  x.fillStyle='#1a0f33';x.strokeStyle=C.cyan;x.lineWidth=1.2;x.beginPath();x.moveTo(R.x,hz);for(let i=0;i<=80;i++){const u=i/80,v=fine(s,Math.abs(u-.5)*2);x.lineTo(R.x+u*R.w,hz-R.h*(.03+v*.16)*(.4+Math.abs(u-.5)*1.4))}x.lineTo(R.x+R.w,hz);x.closePath();x.fill();x.globalAlpha=.8;x.stroke();x.globalAlpha=1;
  const fl=x.createLinearGradient(0,hz,0,R.y+R.h);fl.addColorStop(0,'#2a0f4a');fl.addColorStop(1,'#05030c');x.fillStyle=fl;x.fillRect(R.x,hz,R.w,R.y+R.h-hz);
  const proj=(lx,z)=>[vx+lx/z*R.w*.5,hz+R.h*.44/z];x.strokeStyle=C.lav;x.lineWidth=1;
  for(let k=-10;k<=10;k++){const [a1,b1]=proj(k*.5,40),[a2,b2]=proj(k*.5,.6);x.globalAlpha=.35;x.beginPath();x.moveTo(a1,b1);x.lineTo(a2,b2);x.stroke()}
  for(let k=0;k<22;k++){const z=Math.pow(1.22,k)*.6/(1+(M.z%1)*.22);const y=hz+R.h*.44/z;if(y<hz)continue;x.globalAlpha=clamp((y-hz)/(R.h*.3))*.6;x.beginPath();x.moveTo(R.x,y);x.lineTo(R.x+R.w,y);x.stroke()}
  x.globalAlpha=1;x.strokeStyle=C.pink;glow(x,C.pink,8);x.lineWidth=2;for(const e of [-1.4,1.4]){const [a1,b1]=proj(e,40),[a2,b2]=proj(e,.6);x.beginPath();x.moveTo(a1,b1);x.lineTo(a2,b2);x.stroke()}x.shadowBlur=0;
  x.fillStyle=C.sun;for(let k=0;k<12;k++){const z=.7+((k-M.z*3)%12+12)%12*1.4,[a,b]=proj(0,z),[,b2]=proj(0,z+.6);if(b-b2<.5)continue;x.globalAlpha=.85;x.fillRect(a-Math.max(1,6/z),b2,Math.max(2,12/z),b-b2)}
  if(s.beat>.8&&t-M.lb>260){M.waves.push(t);M.lb=t}M.waves=M.waves.filter(w=>t-w<1200);for(const w of M.waves){const u=(t-w)/1200,z=.6+u*u*30,y=hz+R.h*.44/z;x.globalAlpha=(1-u)*.9;x.strokeStyle=C.ice;glow(x,C.cyan,12);x.lineWidth=1+3*(1-u);x.beginPath();x.moveTo(R.x,y);x.lineTo(R.x+R.w,y);x.stroke()}
  x.shadowBlur=0;x.globalAlpha=1}},
 {id:'lava',name:'Lava Lamp',trail:0,draw(x,R,t,s){ // warm metaballs drifting, merging and splitting; the bass swells them and beats push them up
  const B=mem(x,'lava',()=>({balls:Array.from({length:9},(_,i)=>({x:Math.random(),y:Math.random(),vx:(Math.random()-.5)*.0005,vy:(Math.random()-.5)*.0006,r:.035+Math.random()*.035,f:i/9})),c:null,img:null}));
  const cw=Math.round(clamp(R.w/3,120,360)),ch=Math.max(20,Math.round(cw*R.h/R.w));if(!B.c||B.c.width!==cw||B.c.height!==ch){B.c=offscreen(cw,ch);B.img=B.c?.getContext('2d').createImageData(cw,ch)}
  for(const b of B.balls){b.vy-=s.beat*.00012;b.vy+=(.5-b.y)*.000004;b.x+=b.vx*(1+s.energy*2);b.y+=b.vy*(1+s.energy*2);if(b.x<.08||b.x>.92)b.vx*=-1;if(b.y<.05||b.y>.95)b.vy*=-1;b.x=clamp(b.x,.08,.92);b.y=clamp(b.y,.05,.95)}
  if(!B.c||!B.img){for(const b of B.balls){x.fillStyle=C.sun;dot(x,R.x+b.x*R.w,R.y+b.y*R.h,b.r*R.h)}return}
  const d=B.img.data,asp=R.w/R.h,rs=B.balls.map(b=>(b.r*(1+fine(s,b.f)*.45*(1+s.beat*.4)))**2);
  for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const px=i/cw,py=j/ch;let f=0;for(let k=0;k<B.balls.length;k++){const b=B.balls[k],dx=(px-b.x)*asp,dy=py-b.y;f+=rs[k]/(dx*dx+dy*dy+1e-4)}
   const o=(j*cw+i)*4;if(f<1){d[o+3]=0;continue}const h=clamp((f-1)/3);d[o]=255;d[o+1]=Math.round(90+h*150);d[o+2]=Math.round(40+h*80);const e=clamp((f-1)*6);d[o+3]=Math.round(e*e*(3-2*e)*255)}
  B.c.getContext('2d').putImageData(B.img,0,0);x.imageSmoothingEnabled=true;glow(x,'#ff7a3a',18*s.energy);x.drawImage(B.c,R.x,R.y,R.w,R.h);x.shadowBlur=0}},
 {id:'starwell',name:'Prism Starwell',trail:.3,draw(x,R,t,s){ // an eight-pointed well of spectrum history: each new snapshot starts at the centre and rises outward in rainbow
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.5,H=mem(x,'well',()=>({snaps:[],last:0})),N=36;
  if(t-H.last>70){H.snaps.unshift(Float32Array.from({length:16},(_,i)=>fine(s,i/16)));H.snaps.length=Math.min(H.snaps.length,N);H.last=t}
  x.globalCompositeOperation='lighter';x.lineJoin='round';const rot=t/7000;
  H.snaps.forEach((sn,k)=>{const u=(k+1)/N,rad=S*u*1.05;x.globalAlpha=(1-u)*.9;x.strokeStyle=hsl((k*11+t/25)%360,68);x.lineWidth=1+(1-u)*2;x.beginPath();
   for(let p=0;p<=128;p++){const a=p/128*TAU+rot,seg=Math.abs(((p%16)/16)*2-1),v=sn[Math.min(15,Math.floor(seg*16))],star=1+.35*Math.pow(Math.abs(Math.cos(a*4-rot*4)),6),rr=rad*star*(1+v*.4);p?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.stroke()});
  bloom(x,cx,cy,S*.18,'rgba(255,255,255,.8)',.3+.6*s.beat*s.energy);x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'lissajous',name:'CRT Lissajous',trail:0,keep:true,draw(x,R,t,s){ // phosphor loops traced from the waveform, each frame sinking back into a green CRT tunnel
  feedback(x,R,{zoom:.955-s.beat*.02,rot:.004,alpha:.9,hue:0});const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.42*(1+avg(s,0,.15)*.2);
  x.globalCompositeOperation='lighter';x.strokeStyle='#7dff9a';glow(x,'#3dff6a',12);x.lineWidth=1.6;x.globalAlpha=.4+.6*s.energy;x.beginPath();
  for(let i=0;i<=256;i++){const u=i/256,ph=t/900,X=wave(s,u)*.65+Math.sin(u*TAU*3+ph)*(.35+.3*s.energy),Y=wave(s,(u+.25)%1)*.65+Math.sin(u*TAU*2+ph*1.3)*(.35+.3*s.energy);const px=cx+X*S,py=cy+Y*S;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();
  x.shadowBlur=0;x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'warp',name:'Star Travel',trail:.35,draw(x,R,t,s){ // warp-speed stars streaking past, nebula clouds and a spinning core that kicks on the beat
  const cx=R.x+R.w/2,cy=R.y+R.h/2,F=Math.min(R.w,R.h)*.6,W=mem(x,'warp',()=>Array.from({length:420},()=>({x:(Math.random()-.5)*4,y:(Math.random()-.5)*4,z:Math.random()*4+.1,h:Math.random()})));
  for(let k=0;k<3;k++){const a=t/(9000+k*4000)+k*2.1;bloom(x,cx+Math.cos(a)*R.w*.25,cy+Math.sin(a)*R.h*.2,Math.min(R.w,R.h)*.45,['rgba(201,168,255,.35)','rgba(255,143,216,.3)','rgba(89,240,255,.3)'][k],.25+.35*s.energy)}
  const v=.008+.07*s.energy*(1+s.beat*1.4);x.globalCompositeOperation='lighter';x.lineCap='round';
  for(const p of W){const z0=p.z;p.z-=v;if(p.z<.05){p.x=(Math.random()-.5)*4;p.y=(Math.random()-.5)*4;p.z=4;continue}const x0=cx+p.x/z0*F,y0=cy+p.y/z0*F,x1=cx+p.x/p.z*F,y1=cy+p.y/p.z*F;
   if(x1<R.x||x1>R.x+R.w||y1<R.y||y1>R.y+R.h)continue;x.globalAlpha=clamp(1.3-p.z/4);x.strokeStyle=p.h<.15?C.pink:p.h<.3?C.cyan:'#ffffff';x.lineWidth=Math.max(.6,2.4/p.z);x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke()}
  x.globalAlpha=.8;x.strokeStyle=C.ice;x.lineWidth=2;const cr=Math.min(R.w,R.h)*(.04+.03*s.beat);for(let k=0;k<3;k++){x.beginPath();x.arc(cx,cy,cr*(1+k*.5),t/300*(k%2?-1:1)+k,t/300*(k%2?-1:1)+k+2);x.stroke()}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'solarflare',name:'Solar Flare',trail:.4,draw(x,R,t,s){ // a bright corona with spectrum spikes; fourfold plasma rings burn outward, the palette turning on loud moments
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.5,core=S*(.16+.06*avg(s,0,.2)),P=mem(x,'flare',()=>({hue:20,lb:0}));if(s.beat>.85&&t-P.lb>1600){P.hue=(P.hue+70)%360;P.lb=t}
  bloom(x,cx,cy,core*3.2,`hsla(${P.hue},100%,65%,.7)`,.4+.4*s.energy);x.globalCompositeOperation='lighter';
  for(let k=0;k<4;k++){const u=((t/2600+k/4)%1),rad=core+u*S*1.1;x.globalAlpha=(1-u)*(.4+.6*s.energy);x.strokeStyle=hsl((P.hue+k*18+u*40)%360,62);x.lineWidth=2+(1-u)*5;glow(x,hsl(P.hue,60),14*(1-u));x.beginPath();
   for(let i=0;i<=160;i++){const a=i/160*TAU,rr=rad*(1+.12*noise(Math.cos(a*4)*2,Math.sin(a*4)*2,t/700+k)*(1+s.energy+s.beat));i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.stroke()}
  x.shadowBlur=0;x.lineWidth=1.4;for(let i=0;i<120;i++){const a=i/120*TAU+t/5000,v=fine(s,i<60?i/60:(120-i)/60),l=core*(1.05+v*1.6*(1+s.beat*.5));x.globalAlpha=.3+.7*v;x.strokeStyle=hsl((P.hue+30)%360,80);x.beginPath();x.moveTo(cx+Math.cos(a)*core,cy+Math.sin(a)*core);x.lineTo(cx+Math.cos(a)*l,cy+Math.sin(a)*l);x.stroke()}
  const g=x.createRadialGradient(cx,cy,0,cx,cy,core);g.addColorStop(0,'#ffffff');g.addColorStop(.6,hsl((P.hue+40)%360,85));g.addColorStop(1,hsl(P.hue,60,.0));x.globalAlpha=1;x.fillStyle=g;dot(x,cx,cy,core);x.globalCompositeOperation='source-over'}},
 {id:'skyline',name:'Skyline Pulse',trail:0,draw(x,R,t,s){ // a neon city the bass builds: towers rise with their bands, windows light with the energy, all mirrored in the water
  const base=R.y+R.h*.72,B=mem(x,'sky',()=>{const out=[];let u=0;while(u<1){const w=.02+Math.random()*.045;out.push({u,w,h:.25+Math.random()*.75,f:Math.random(),seed:Math.floor(Math.random()*1e6),ant:Math.random()<.3});u+=w+.004}return out});
  for(const b of B){const px=R.x+b.u*R.w,bw=b.w*R.w,lv=band(s,b.f),bh=R.h*.62*b.h*(.35+.75*lv*(1+s.beat*.25)),top=base-bh,hue=(260+b.f*90)%360;
   x.fillStyle='#120a26';x.fillRect(px,top,bw,bh);x.strokeStyle=hsl(hue,70);x.globalAlpha=.9;x.lineWidth=1.2;x.beginPath();x.moveTo(px,base);x.lineTo(px,top);x.lineTo(px+bw,top);x.lineTo(px+bw,base);x.stroke();
   const ww=Math.max(2,bw/6),wh=Math.max(2,ww*1.3);for(let wy=top+wh;wy<base-wh;wy+=wh*2)for(let wx=px+ww;wx<px+bw-ww;wx+=ww*2){const r=((b.seed*31+Math.floor(wx)*7+Math.floor(wy)*13)%100)/100;if(r<.25+.6*s.energy*lv){x.globalAlpha=.6+.4*lv;x.fillStyle=r<.1?C.pink:C.sun;x.fillRect(wx,wy,ww,wh)}}
   if(b.ant){x.globalAlpha=1;x.strokeStyle=C.ice;x.beginPath();x.moveTo(px+bw/2,top);x.lineTo(px+bw/2,top-R.h*.04);x.stroke();if(s.beat>.5){x.fillStyle=C.pink;dot(x,px+bw/2,top-R.h*.04,2+s.beat*2)}}
   const rg=x.createLinearGradient(0,base,0,base+bh*.6);rg.addColorStop(0,hsl(hue,60,.35));rg.addColorStop(1,hsl(hue,60,0));x.globalAlpha=1;x.fillStyle=rg;for(let k=0;k<bh*.6;k+=3)x.fillRect(px+Math.sin(t/300+k*.2)*2,base+k,bw,1.5)}
  x.globalAlpha=.8;x.strokeStyle=C.cyan;x.lineWidth=1;x.beginPath();x.moveTo(R.x,base);x.lineTo(R.x+R.w,base);x.stroke();x.globalAlpha=1}},
 {id:'plinko',name:'Plinko',trail:.3,draw(x,R,t,s){ // a neon peg triangle: louder moments drop more balls, they rattle down and light up the cups they land in
  const rows=11,S=Math.min(R.w/(rows+3),R.h/(rows+4)),cx=R.x+R.w/2,top=R.y+S*1.2,P=mem(x,'plinko',()=>({balls:[],cups:new Float32Array(rows+1),last:0})),pr=S*.12,br=S*.2,g=S*.012;
  if(s.energy>.05&&(s.beat>.7||Math.random()<s.energy*.03)&&t-P.last>90&&P.balls.length<70){P.balls.push({x:cx+(Math.random()-.5)*S*.3,y:top-S,vx:0,vy:0,h:Math.random()});P.last=t}
  const pegs=[];for(let r=0;r<rows;r++)for(let k=0;k<=r;k++)pegs.push([cx+(k-r/2)*S,top+r*S,(r+k)/(rows*2)]);
  for(const [px,py,f] of pegs){const v=fine(s,f);x.fillStyle=v>.5?C.pink:C.lav;x.globalAlpha=.5+.5*v;glow(x,C.lav,6*v);dot(x,px,py,pr*(1+v))}x.shadowBlur=0;
  const floor=top+rows*S;for(const b of P.balls){b.vy+=g;b.x+=b.vx;b.y+=b.vy;b.vx*=.995;for(const [px,py] of pegs){const dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy);if(d<pr+br&&d>0){const nx=dx/d,ny=dy/d,dot2=b.vx*nx+b.vy*ny;if(dot2<0){b.vx-=1.6*dot2*nx;b.vy-=1.6*dot2*ny}b.x=px+nx*(pr+br);b.y=py+ny*(pr+br);b.vx+=(Math.random()-.5)*g*4}}
   if(b.y>floor){const cup=clamp(Math.round((b.x-cx)/S+rows/2),0,rows);P.cups[cup]=1;b.dead=true}}
  P.balls=P.balls.filter(b=>!b.dead);x.globalCompositeOperation='lighter';for(const b of P.balls){x.globalAlpha=1;x.fillStyle=hsl((180+b.h*140)%360,70);glow(x,x.fillStyle,8);dot(x,b.x,b.y,br)}x.shadowBlur=0;
  for(let k=0;k<=rows;k++){P.cups[k]*=.96;const px=cx+(k-rows/2)*S,edge=k===0||k===rows;x.globalAlpha=.25+.75*P.cups[k];x.fillStyle=edge?C.sun:C.cyan;x.fillRect(px-S*.42,floor+S*.3,S*.84,S*.5*(.3+P.cups[k]))}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'ledfield',name:'LED Field',trail:0,draw(x,R,t,s){ // a deep lattice of diodes breathing with the low end, onset waves rolling back through the layers
  const cx=R.x+R.w/2,cy=R.y+R.h/2,F=Math.min(R.w,R.h)*.9,cols=18,rowsN=10,layers=9,L=mem(x,'led',()=>({waves:[],lb:0}));if(s.beat>.75&&t-L.lb>220){L.waves.push(t);L.lb=t}L.waves=L.waves.filter(w=>t-w<1500);
  const yaw=Math.sin(t/4000)*.25,cY=Math.cos(yaw),sY=Math.sin(yaw);
  for(let z=layers-1;z>=0;z--){let front=0;for(const w of L.waves){const p=(t-w)/1500*layers;front=Math.max(front,Math.max(0,1-Math.abs(z-p))*(1-(t-w)/1500))}
   for(let i=0;i<cols;i++)for(let j=0;j<rowsN;j++){const X=(i/(cols-1)-.5)*2.4,Y=(j/(rowsN-1)-.5)*1.3,Z=z*.45+1.6,Xr=X*cY-(Z-2.8)*sY,Zr=X*sY+(Z-2.8)*cY+2.8;const px=cx+Xr/Zr*F,py=cy+Y/Zr*F;
    const v=clamp(fine(s,i/cols)*(1-Math.abs(Y)/1.3*.6)*s.energy*1.3+front*.9+.04);const sz=Math.max(1,(5-z*.35)*(.5+v));x.globalAlpha=(.15+.85*v)*(1-z/layers*.6);x.fillStyle=v>.7?'#ffffff':hsl((190+z*16+i*3)%360,70);x.fillRect(px-sz/2,py-sz/2,sz,sz)}}
  x.globalAlpha=1}},
 {id:'neural',name:'Neural Constellation',trail:.25,draw(x,R,t,s){ // drifting nodes joined by axons; beats fire pulses that race along the links and light the synapses they reach
  const N=mem(x,'neural',()=>{const nodes=Array.from({length:64},(_,i)=>({x:Math.random(),y:Math.random(),f:Math.random(),s:Math.random()*100}));const links=[];nodes.forEach((a,i)=>{nodes.map((b,j)=>[j,(a.x-b.x)**2+(a.y-b.y)**2]).filter(([j])=>j!==i).sort((p,q)=>p[1]-q[1]).slice(0,3).forEach(([j])=>{if(i<j)links.push([i,j])})});return {nodes,links,pulses:[],lb:0,lit:new Float32Array(64)}});
  const pos=n=>[R.x+(n.x+noise(n.s,0,t/4000)*.04)*R.w,R.y+(n.y+noise(0,n.s,t/4000)*.04)*R.h];
  if(s.beat>.7&&t-N.lb>180){for(let k=0;k<5;k++){const l=N.links[Math.floor(Math.random()*N.links.length)];N.pulses.push({l,t0:t,dir:Math.random()<.5})}N.lb=t}
  x.lineWidth=1;x.strokeStyle=C.lav;x.globalAlpha=.15+.15*s.energy;x.beginPath();for(const [a,b] of N.links){x.moveTo(...pos(N.nodes[a]));x.lineTo(...pos(N.nodes[b]))}x.stroke();
  x.globalCompositeOperation='lighter';N.pulses=N.pulses.filter(p=>{const u=(t-p.t0)/600;if(u>=1){N.lit[p.dir?p.l[1]:p.l[0]]=1;return false}const [a,b]=p.dir?p.l:[p.l[1],p.l[0]],[ax,ay]=pos(N.nodes[a]),[bx,by]=pos(N.nodes[b]);x.globalAlpha=1;x.fillStyle=C.ice;glow(x,C.cyan,10);dot(x,lerp(ax,bx,u),lerp(ay,by,u),2.4);return true});x.shadowBlur=0;
  N.nodes.forEach((n,i)=>{N.lit[i]*=.93;const v=fine(s,n.f),[px,py]=pos(n);x.globalAlpha=.4+.6*Math.max(v,N.lit[i]);x.fillStyle=N.lit[i]>.3?C.pink:C.cyan;dot(x,px,py,1.5+v*3+N.lit[i]*4)});
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 {id:'winamp',name:'Winamp Classic',trail:0,draw(x,R,t,s){ // Winamp 2's spectrum analyser, big: chunky segmented bars from green through yellow to red, with peak caps that fall
  const n=Math.max(16,Math.min(40,Math.round(R.w/26))),gap=Math.max(2,R.w/n*.18),bw=(R.w-gap*(n+1))/n,segs=Math.max(12,Math.round(R.h/14)),sh=(R.h*.92)/segs,P=mem(x,'wapeak',()=>({p:new Float32Array(64),v:new Float32Array(64)})),y0=R.y+R.h*.96;
  const col=f=>f<.5?`rgb(${Math.round(40+f*2*200)},230,40)`:`rgb(240,${Math.round(230-(f-.5)*2*200)},30)`;
  for(let i=0;i<n;i++){const lv=clamp(avg(s,i/n,(i+1)/n)*1.15),lit=Math.round(lv*segs),px=R.x+gap+i*(bw+gap);
   for(let j=0;j<segs;j++){const py=y0-(j+1)*sh;x.globalAlpha=j<lit?1:.07;x.fillStyle=col(j/segs);x.fillRect(px,py+1,bw,sh-2)}
   if(lv>P.p[i]){P.p[i]=lv;P.v[i]=0}else{P.v[i]+=.0009;P.p[i]=Math.max(0,P.p[i]-P.v[i])}x.globalAlpha=1;x.fillStyle='#d8d8e8';x.fillRect(px,y0-P.p[i]*segs*sh-sh*.5,bw,Math.max(2,sh*.35))}
  x.globalAlpha=1}},
 {id:'wscope',name:'Winamp Scope',trail:.45,draw(x,R,t,s){ // Winamp 2's oscilloscope, big: a chunky pixel trace coloured by how far it swings
  const px=Math.max(3,Math.round(R.w/220)),n=Math.floor(R.w/px),cy=R.y+R.h/2,A=R.h*.42;let prev=null;
  for(let i=0;i<n;i++){const v=clamp(wave(s,i/n)*(1.6+s.energy),-1,1),y=cy+v*A,a=Math.abs(v);x.fillStyle=a>.6?'#ff4a2a':a>.3?'#ffb52a':a>.12?'#e8e83a':'#3ae86a';const from=prev??y,lo=Math.min(from,y),hi=Math.max(from,y);x.fillRect(R.x+i*px,lo-px/2,px,hi-lo+px);prev=y}
  x.globalAlpha=.12;x.fillStyle='#3ae86a';x.fillRect(R.x,cy,R.w,1);x.globalAlpha=1}},
 {id:'milkdrop',name:'MilkDrop',trail:0,keep:true,draw(x,R,t,s){ // a MilkDrop-style preset: the last frame zooms, swirls and shifts hue underneath, a waveform and beat shapes paint over it
  const P=mem(x,'milk',()=>({preset:0,lb:0,flips:0}));if(s.beat>.85&&t-P.lb>4000){P.preset=(P.preset+1)%3;P.lb=t}
  feedback(x,R,{zoom:1.012+avg(s,0,.15)*.05+s.beat*.02,rot:Math.sin(t/3000)*.012*(P.preset===1?2:1),alpha:.955,hue:3+s.energy*4,dx:Math.sin(t/2100)*R.w*.004,dy:Math.cos(t/2700)*R.h*.004});
  const cx=R.x+R.w/2,cy=R.y+R.h/2,S=Math.min(R.w,R.h)*.3,hue=(t/40)%360;x.globalCompositeOperation='lighter';x.strokeStyle=hsl(hue,70);x.lineWidth=2;x.globalAlpha=.5+.5*s.energy;x.beginPath();
  if(P.preset===2){for(let i=0;i<=200;i++){const u=i/200,px=R.x+u*R.w,py=cy+wave(s,u)*R.h*.35;i?x.lineTo(px,py):x.moveTo(px,py)}}
  else{for(let i=0;i<=200;i++){const a=i/200*TAU,rr=S*(.6+wave(s,i/200)*.5*(1+s.energy));i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath()}x.stroke();
  if(s.beat>.6){const k=3+(Math.floor(t/1000)%4),rr=S*(.3+s.beat*.5);x.globalAlpha=s.beat*.7;x.strokeStyle=hsl((hue+180)%360,75);x.lineWidth=3;x.beginPath();for(let i=0;i<=k;i++){const a=i/k*TAU+t/800;i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.stroke()}
  x.globalCompositeOperation='source-over';x.globalAlpha=1}},
 // Milkdrop (owner, 2026-10-31: NestDrop visuals as part of the music visualizer): Butterchurn plays the converted presets in its own page
 {id:'milkdrop-presets',name:'Milkdrop Presets',keep:true,draw(x,R,t,s){mdDraw(x,R,t,s)}},
];

// ---- Milkdrop. milkdrop.html (Butterchurn, MIT, and the converted "Isosceles Mashups 2024" presets) draws the frames in an iframe of its own,
// because Butterchurn compiles each preset's equations at run time and the app's pages do not allow that. We send the sound as bytes with each
// frame request and draw the picture that comes back. Nothing is shown (and no page is loaded) until this style is picked, and not at all when
// the system asks for reduced motion, since Milkdrop flashes and moves a lot.
const MD={fr:null,state:'idle',n:0,names:[],labels:[],label:'',bm:null,pending:0,at:0,name:'',nameAt:0,next:0,last:0,err:'',auto:(()=>{try{return localStorage.getItem('blipMilkdropAuto')!=='off'}catch{return true}})(),want:'',user:false,onUser:null};
const mdWin=()=>MD.fr&&MD.fr.contentWindow;
function mdStart(){if(MD.state!=='idle'||typeof document==='undefined')return;
 if(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches){MD.state='reduced';return}
 MD.state='loading';const f=document.createElement('iframe');f.src=new URL('milkdrop.html',document.baseURI).href;f.title='Milkdrop renderer';f.setAttribute('aria-hidden','true');f.tabIndex=-1;
 f.style.cssText='position:fixed;left:-20000px;top:0;width:8px;height:8px;border:0;opacity:0;pointer-events:none';document.body.append(f);MD.fr=f;
 root.addEventListener('message',e=>{if(e.source!==mdWin())return;const d=e.data||{};
  if(d.k==='ready'){MD.state='ready';if(MD.want){const w=mdWin(),n=MD.want;MD.want='';setTimeout(()=>{if(w&&MD.names.includes(n))w.postMessage({k:'select',name:n,blend:0},'*')},0)}MD.n=d.n|0;MD.names=Array.isArray(d.names)?d.names.map(x=>String(x).slice(0,140)).slice(0,500):[];MD.labels=Array.isArray(d.labels)?d.labels.map(x=>String(x).slice(0,60)).slice(0,500):[]}else if(d.k==='err'){MD.state='error';MD.err=String(d.msg||'')}
  else if(d.k==='preset'){MD.name=String(d.name||'').slice(0,140);MD.label=String(d.label||d.name||'').slice(0,60);MD.nameAt=performance.now();if(MD.user){MD.user=false;if(MD.onUser)MD.onUser({preset:MD.name})}}
  else if(d.k==='bitmap'){if(MD.bm&&MD.bm.close)MD.bm.close();MD.bm=d.bm||null;MD.pending=0; /* keep going while something is still drawing it */
   const now=performance.now(),gap=Math.max(0,MD_MIN_GAP-(now-MD.at));
   if(MD.sig&&MD.dim&&now-MD.drawn<500&&!MD.timer){MD.timer=setTimeout(()=>{MD.timer=0;const w2=mdWin(),t2=performance.now();if(w2&&!MD.pending&&MD.sig&&MD.dim&&t2-MD.drawn<500)mdSend(w2,MD.dim[0],MD.dim[1],MD.sig,t2)},gap)}}});
 // a page that never answers (blocked or missing) is reported instead of left "loading"
 setTimeout(()=>{if(MD.state==='loading'){MD.state='error';MD.err='no answer'}},15000)}
// One frame request: the latest sound as bytes plus the size wanted. Only one is in flight at a time. The next one goes out the moment the last picture comes back
// (see the 'bitmap' reply above), not at the next redraw, so the picture is as fresh as the Milkdrop page can make it (owner: "i can't tell if the visualizer is a little delayed").
const MD_MIN_GAP=25; // at most about 40 pictures a second: fresh enough for a wall, and it does not run the graphics chip flat out
function mdSend(win,w,h,s,now){const a=new Uint8Array(1024),wv=s.wave,n=wv.length;for(let i=0;i<1024;i++){const u=i/1023*(n-1),j=Math.floor(u),v=(wv[j]||0)*(1-(u-j))+(wv[Math.min(n-1,j+1)]||0)*(u-j);a[i]=Math.round(128+clamp(v*1.6,-1,1)*127)}
 MD.pending=1;MD.at=now;const dt=MD.last?(now-MD.last)/1000:.033;MD.last=now;win.postMessage({k:'frame',w,h,a,dt},'*',[a.buffer])}
function mdDraw(x,R,t,s){mdStart();x.fillStyle='#05030c';x.fillRect(R.x,R.y,R.w,R.h);
 if(MD.state!=='ready'){x.fillStyle='#c9fbff';x.textAlign='center';x.font='600 12px system-ui,sans-serif';
  x.fillText(MD.state==='reduced'?'Milkdrop is off while reduced motion is on.':MD.state==='error'?'Milkdrop isn’t available here.':'Loading Milkdrop…',R.x+R.w/2,R.y+R.h/2);return}
 const now=performance.now(),k=Math.min(1,960/R.w,540/R.h),w=Math.max(64,Math.round(R.w*k)),h=Math.max(36,Math.round(R.h*k)),win=mdWin();if(!win)return;
 if(!MD.next||(MD.auto&&!MD.hold&&now>MD.next)){win.postMessage({k:'next',blend:MD.next?2.7:0},'*');MD.next=now+30000}
 MD.sig=s;MD.dim=[w,h];MD.drawn=now;if(!MD.pending||now-MD.at>600)mdSend(win,w,h,s,now);
 if(MD.bm)x.drawImage(MD.bm,R.x,R.y,R.w,R.h);
 // the preset's name for a few seconds after it changes
 const age=now-MD.nameAt;if(MD.label&&age<4500&&!root.BlipVizNoLabel){x.globalAlpha=age<3500?1:1-(age-3500)/1000;x.textAlign='left';x.font='600 12px system-ui,sans-serif';const tw=Math.min(R.w-20,x.measureText(MD.label).width+16);x.fillStyle='rgba(10,6,30,.65)';x.fillRect(R.x+8,R.y+R.h-30,tw,22);x.fillStyle='#ffe58a';x.fillText(MD.label,R.x+16,R.y+R.h-14);x.globalAlpha=1}}
// onUser({preset}) / onUser({auto}) tell the page when a person (not the 30-second timer) changed something, so the other window can follow
const milkdrop={next:(d=1)=>{const w=mdWin();if(w&&MD.state==='ready'){MD.user=true;w.postMessage({k:d<0?'prev':'next',blend:1.5},'*');MD.next=performance.now()+30000}},
 select:(name,quiet)=>{const w=mdWin();if(w&&MD.state==='ready'&&MD.names.includes(name)){w.postMessage({k:'select',name,blend:1.5},'*');MD.next=performance.now()+30000;if(!quiet&&MD.onUser)MD.onUser({preset:name})}else if(name)MD.want=String(name)},
 auto:(on,quiet)=>{if(on===undefined)return MD.auto;MD.auto=!!on;MD.next=performance.now()+30000;try{localStorage.setItem('blipMilkdropAuto',on?'on':'off')}catch{}if(!quiet&&MD.onUser)MD.onUser({auto:MD.auto});return MD.auto},
 hold:on=>{MD.hold=!!on}, // this page picks presets itself (the Club's wall screens): no 30-second timer, and the saved Auto setting is not touched
 onUser:f=>{MD.onUser=f},
 info:()=>({state:MD.state,name:MD.name,label:MD.label,n:MD.n,names:MD.names,labels:MD.labels,auto:MD.auto})};

const byId=Object.fromEntries(MODES.map(m=>[m.id,m]));
// The signal. attach(analyser) switches it to the real sound; attach(null) back to procedural.
function signal(n=40){const levels=new Float32Array(n),peaks=new Float32Array(n),fineB=new Float32Array(128),wav=new Float32Array(256);let energy=0,seed=1,lastId='',an=null,bins=null,tbuf=null,bassAvg=0,prevBass=0,bandPeak=new Float32Array(n),finePeak=new Float32Array(128),fluxAvg=0,lastBeat=0,meter={at:0,max:0,sum:0,n:0},agc=1,livePeak=.05,rmsPeak=.02,lastSound=performance.now?performance.now():0;
 const s={levels,peaks,fine:fineB,wave:wav,beat:0,get energy(){return energy},get seed(){return seed},get live(){return !!an},attach(a){an=a;lastSound=performance.now();bins=a?new Uint8Array(a.frequencyBinCount):null;tbuf=a?new Float32Array(a.fftSize):null},
  step(t,playing,id,reduced){if(id&&id!==lastId){lastId=id;seed=hash(id)}
   if(an){an.getByteFrequencyData(bins);an.getFloatTimeDomainData(tbuf);const sr=an.context.sampleRate,N=bins.length,hz=i=>Math.min(N-1,Math.round(i/(sr/2)*N));
    const step=tbuf.length/wav.length;let rms=0;for(let i=0;i<wav.length;i++){const v=tbuf[Math.floor(i*step)];wav[i]=v;rms+=v*v}rms=Math.sqrt(rms/wav.length);
    // log-spaced bands from 30 Hz to 16 kHz
    // Each band is measured against its own recent peak (so highs, mids and vocals move as much as the bass) and then
    // scaled by the song's overall loudness right now (so quiet passages still look quieter than the chorus).
    const loud=clamp(rms/Math.max(rmsPeak,.01));
    const bandsOf=(out,peak)=>{const m=out.length;for(let i=0;i<m;i++){const a=hz(30*Math.pow(16000/30,i/m)),b=Math.max(a+1,hz(30*Math.pow(16000/30,(i+1)/m)));let v=0;for(let k=a;k<b;k++)v=Math.max(v,bins[k]);
     const raw=(v/255)**2;peak[i]=Math.max(peak[i]*.996,raw);const norm=raw/Math.max(peak[i],.03);const tgt=clamp(Math.pow(norm,1.6)*(.45+.55*loud)*1.05);out[i]+=(tgt-out[i])*(tgt>out[i]?.95:.42)}};
    bandsOf(levels,bandPeak);bandsOf(fineB,finePeak);
    for(let i=0;i<n;i++)peaks[i]=Math.max(levels[i],peaks[i]-.01);
    if(rms>1e-4){lastSound=t;if(audioStatus.state==='silent')setStatus('live')}else if(playing&&t-lastSound>5000&&audioStatus.state==='live')setStatus('silent','capture is running but hears nothing while music plays');
    rmsPeak=Math.max(rmsPeak*.997,rms);meter.max=Math.max(meter.max,rms);meter.sum+=rms;meter.n++;if(t-meter.at>3000){const m=bins.reduce((x,y)=>Math.max(x,y),0);setStatus(audioStatus.state==='silent'?'silent':'live',`rms avg ${(meter.sum/meter.n).toExponential(1)} max ${meter.max.toExponential(1)} · loudest bin ${m}/255`);meter={at:t,max:0,sum:0,n:0}}energy+=(clamp(rms/Math.max(rmsPeak,.01)*1.15)-energy)*.18;const bass=(levels[0]+levels[1]+levels[2]+levels[3])/4;bassAvg+=(bass-bassAvg)*.05;
    const flux=Math.max(0,bass-prevBass);prevBass=bass;fluxAvg+=(flux-fluxAvg)*.08;
    if(flux>fluxAvg*2.4+.02&&bass>bassAvg*1.02&&t-lastBeat>200){lastBeat=t;s.beat=1}else s.beat*=.84;return s}
   energy+=((playing?1:0)-energy)*.05;const bpm=84+(seed%64);s.beat=Math.pow(Math.max(0,Math.sin(t/1000*Math.PI*bpm/60)),10);
   for(let i=0;i<n;i++){const fr=i/n,wob=.5+.5*Math.sin(t/(150+((seed>>(i%24))&63)*3)+i*1.9+(seed%97)),hit=fr<.3?s.beat:s.beat*.45,target=reduced?.35*energy:(1-fr*.5)*(.3+.7*wob)*(.55+.45*hit)*energy;levels[i]+=(target-levels[i])*.3;peaks[i]=Math.max(levels[i],peaks[i]-.01)}
   for(let i=0;i<128;i++){const u=i/127,base=levels[Math.min(n-1,Math.floor(u*(n-1)))],tw=.75+.25*Math.sin(t/90+i*2.7+seed);fineB[i]+=(base*tw-fineB[i])*.4}
   for(let i=0;i<wav.length;i++){const u=i/wav.length;wav[i]=(Math.sin(u*TAU*(3+seed%4)+t/120)*.6+Math.sin(u*TAU*11-t/70)*.3*levels[8]+Math.sin(u*TAU*23+t/40)*.2*levels[24])*energy*(.5+.5*s.beat)}
   return s}};
 return s}
// System audio for the visualizers: a display-media request whose audio is the Mac's output (main.cjs answers it with
// ScreenCaptureKit loopback). The video track is dropped at once; only the sound is analysed, nothing is recorded.
// The tiny video track is kept (disabled) for as long as we listen: with ScreenCaptureKit, stopping it ended the capture
// and left the audio silent (owner report 2026-10-18). status tells the app and the feedback popup what happened.
const audioStatus={state:'off',detail:'',at:0};
const setStatus=(state,detail='')=>{if(audioStatus.state===state&&audioStatus.detail===detail)return;Object.assign(audioStatus,{state,detail,at:Date.now()});for(const f of statusListeners)try{f({...audioStatus})}catch{}};
const statusListeners=new Set();
async function listen(){let ms;setStatus('starting');
 try{ms=await navigator.mediaDevices.getDisplayMedia({audio:true,video:{width:16,height:16,frameRate:1}})}
 catch(e){const denied=/NotAllowed|Permission|denied/i.test(String(e?.name)+' '+String(e?.message));setStatus(denied?'denied':'error',String(e?.name||'')+': '+String(e?.message||e).slice(0,120));throw e}
 ms.getVideoTracks().forEach(t=>{t.enabled=false});
 const audio=ms.getAudioTracks();if(!audio.length){ms.getTracks().forEach(t=>t.stop());setStatus('no-audio','capture had no audio track');throw Error('No system audio')}
 audio[0].addEventListener('ended',()=>setStatus('ended','system audio stopped'));
 // Low latency (owner: reactions felt slightly late): a 2048-point window (~43 ms) instead of 4096 (~85 ms), light
 // smoothing and the audio system's interactive latency mode. macOS's own capture still adds roughly 50-100 ms.
 const ac=new AudioContext({latencyHint:'interactive'}),an=ac.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=.1;an.minDecibels=-82;an.maxDecibels=-16;ac.createMediaStreamSource(ms).connect(an);ac.resume?.().catch(()=>{});
 setStatus('live');return {analyser:an,stop(){ms.getTracks().forEach(t=>t.stop());ac.close().catch(()=>{});setStatus('off')}}}
// trail: how quickly the last frame fades (0 = clear every frame; keep: the style redraws the last frame itself); the canvas stays transparent so it works on the pop-out too
function draw(id,ctx,R,t,s){const m=byId[id];if(!m)return false;ctx.save();ctx.beginPath();ctx.rect(R.x,R.y,R.w,R.h);ctx.clip();
 if(m.keep){}else if(m.trail){ctx.globalCompositeOperation='destination-out';ctx.fillStyle=`rgba(0,0,0,${1-m.trail*(.6+.4*(s.energy||0))})`;ctx.fillRect(R.x,R.y,R.w,R.h);ctx.globalCompositeOperation='source-over'}else ctx.clearRect(R.x,R.y,R.w,R.h);
 m.draw(ctx,R,t,s);ctx.restore();return true}
root.BlipViz={MODES:MODES.map(({id,name})=>({id,name})),has:id=>!!byId[id],name:id=>byId[id]?.name||'',draw,signal,listen,hash,milkdrop,status:()=>({...audioStatus}),onStatus:f=>{statusListeners.add(f);return ()=>statusListeners.delete(f)}};
})(typeof globalThis!=='undefined'?globalThis:this);
