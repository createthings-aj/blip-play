// Blip Tower (owner request, 2026-12-09): a momentum tower climb for the Arcade. Run to build speed, and the faster you
// run the higher you jump; bounce off the side walls to keep your speed; long jumps in a row build a combo; the screen
// starts to scroll once you pass floor 5 and speeds up as time goes on; falling off the bottom ends the run.
// Rules, art and numbers are Blip's own. Seeded floors and fixed substeps keep a run repeatable.
(function(root){'use strict';
const W=160,H=200,WALL=8,PW=6,PH=14,FLOOR_H=24,SLAB=6,GROUND=10;
const ACCEL=620,BRAKE=520,MAX_V=175,GRAVITY=820,JUMP=255,JUMP_PER_SPEED=.85,WALL_KEEP=.92;
const SCROLL_FROM=5,SCROLL_BASE=11,SCROLL_STEP=6,SCROLL_EVERY=30,SCROLL_LEVELS=6,COMBO_TIME=3,COMBO_MIN_FLOORS=2;
function rng(seed){let a=(seed>>>0)||1;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
// one ledge per floor; floor 0 and every 50th floor span the tower, the rest get narrower the higher you go
function floorAt(s,n){while(s.floors.length<=n){const k=s.floors.length;if(k%50===0){s.floors.push({x:WALL,w:W-WALL*2});continue}
  const tight=Math.min(1,k/500),w=Math.round(58-tight*26-s.random()*(16-tight*6)),x=WALL+Math.round(s.random()*(W-WALL*2-w));s.floors.push({x,w})}return s.floors[n]}
function newRun(seed=0){const s={random:rng(seed),floors:[],x:W/2,h:0,vx:0,vh:0,on:0,face:1,cam:0,time:0,scrollTime:0,scrolling:false,top:0,bonus:0,score:0,dead:false,
  combo:{floors:0,jumps:0,left:0,best:0},input:{left:false,right:false,jump:false},events:[]};floorAt(s,12);return s}
const jumpSpeed=vx=>JUMP+Math.abs(vx)*JUMP_PER_SPEED;
function endCombo(s){const c=s.combo;if(c.jumps>=2){const gain=c.floors*c.floors;s.bonus+=gain;c.best=Math.max(c.best,c.floors);s.events.push({k:'combo',floors:c.floors,gain})}c.floors=0;c.jumps=0;c.left=0}
function land(s,n){const from=s.lastFloor??0,d=n-from;s.on=n;s.h=n*FLOOR_H;s.vh=0;s.lastFloor=n;if(n>s.top){if(Math.floor(n/100)>Math.floor(s.top/100)&&n<=1099)s.events.push({k:'zone',floor:Math.floor(n/100)*100});s.top=n}
  if(d>=COMBO_MIN_FLOORS){s.combo.floors+=d;s.combo.jumps++;s.combo.left=COMBO_TIME}else if(d!==0)endCombo(s);s.events.push({k:'land',floor:n,skipped:d})}
function step(s,dt){if(s.dead||!Number.isFinite(dt)||dt<=0)return s;let left=Math.min(dt,1);
 while(left>0&&!s.dead){const t=Math.min(left,1/120);left-=t;s.time+=t;const dir=(s.input.right?1:0)-(s.input.left?1:0);
  if(dir){s.vx=Math.max(-MAX_V,Math.min(MAX_V,s.vx+dir*ACCEL*t));s.face=dir}else{const cut=BRAKE*t;s.vx=Math.abs(s.vx)<=cut?0:s.vx-Math.sign(s.vx)*cut}
  s.x+=s.vx*t;if(s.x<WALL+PW){s.x=WALL+PW;s.vx=Math.abs(s.vx)*WALL_KEEP;s.events.push({k:'wall'})}else if(s.x>W-WALL-PW){s.x=W-WALL-PW;s.vx=-Math.abs(s.vx)*WALL_KEEP;s.events.push({k:'wall'})}
  if(s.on!=null){const f=floorAt(s,s.on);if(s.x<f.x-PW/2||s.x>f.x+f.w+PW/2)s.on=null;else if(s.input.jump){s.vh=jumpSpeed(s.vx);s.on=null;s.events.push({k:'jump'})}}
  if(s.on==null){const was=s.h;s.vh-=GRAVITY*t;s.h+=s.vh*t;
   if(s.vh<=0){const hi=Math.floor(was/FLOOR_H),lo=Math.max(0,Math.ceil(s.h/FLOOR_H));for(let n=hi;n>=lo;n--){const f=floorAt(s,n);if(s.x>=f.x-PW/2&&s.x<=f.x+f.w+PW/2){land(s,n);break}}}}
  if(s.combo.left>0){s.combo.left-=t;if(s.combo.left<=0)endCombo(s)}
  if(!s.scrolling&&s.top>=SCROLL_FROM)s.scrolling=true;
  if(s.scrolling){const lv=level(s);s.scrollTime+=t;if(level(s)>lv)s.events.push({k:'faster',level:level(s)});s.cam+=(SCROLL_BASE+SCROLL_STEP*Math.min(SCROLL_LEVELS,Math.floor(s.scrollTime/SCROLL_EVERY)))*t}
  s.cam=Math.max(s.cam,s.h-H*.56);floorAt(s,Math.ceil((s.cam+H)/FLOOR_H)+2);
  s.score=Math.min(99999,s.top*10+s.bonus);
  if(s.h+PH<s.cam-GROUND){endCombo(s);s.score=Math.min(99999,s.top*10+s.bonus);s.dead=true}
 }return s}
const level=s=>Math.min(SCROLL_LEVELS,Math.floor(s.scrollTime/SCROLL_EVERY));

// ---------- drawing: the Blip pixel language (flat fields, 1 px ink line, light from the top left) ----------
const C={k:'#180c3a',a:'#24164e',b:'#33216a',c:'#4d3496',d:'#694db1',e:'#b9a4ee',r:'#fd69be',P:'#fdb5e7',q:'#c42988',O:'#fee3f2',h:'#fdd94a',i:'#fdf0a0',j:'#f4b532',g:'#d8922a',n:'#33aa5e',o:'#74d46a',m:'#23864f',Y:'#a86b44',w:'#fcfbf8'};
// ledge flavours: a new one every 100 floors up to 1,000, then crystal for good (see Design/games/BLIP-TOWER-NOTES.md)
const THEMES=[['#fde4cf','#f3cba8','#d9ae78'],['#fdb5e7','#fd69be','#c42988'],['#a0f2ec','#3cc8d2','#1d8496'],['#c6f0fe','#62cafd','#2f86e4'],['#b584ee','#8845cd','#5b2a9c'],['#fdf0a0','#fdd94a','#f4b532'],['#bfe98f','#8fd06a','#3f8f4a'],['#fde4cf','#f78c6b','#dc4b4f'],['#fcfbf8','#e6e4ec','#c9c6d6'],null,['#fcfbf8','#c6f0fe','#62cafd']];
const themeOf=n=>{const z=Math.min(THEMES.length-1,Math.floor(n/100));return THEMES[z]||THEMES[1+n%6]},PRAISE=[[50,'BLIP-TASTIC!'],[35,'SKY HIGH!'],[20,'ZOOMY!'],[10,'BOUNCY!'],[4,'NICE!']];
const DIGITS=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];
function digits(g,x,y,n,col){const t=String(n);g.fillStyle=col;let cx=x-Math.floor((t.length*4-1)/2);for(const ch of t){const d=DIGITS[+ch];for(let i=0;i<15;i++)if(d[i]==='1')g.fillRect(cx+i%3,y+Math.floor(i/3),1,1);cx+=4}}
// the Blip, drawn once per facing into a small canvas: round body, sprout, two feet
function blipSprite(doc,flip){const cv=doc.createElement('canvas');cv.width=16;cv.height=20;const g=cv.getContext('2d'),px={};
  const el=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1,set=(x,y,c)=>{px[x+','+y]=c};
  for(let y=0;y<20;y++)for(let x=0;x<16;x++){const X=x+.5,Y=y+.5;
   if(el(X,Y,8,12,6.4,5.6)){set(x,y,!el(X,Y,7.4,11.4,6,5.2)&&X+Y>20?C.q:!el(X,Y,8.7,12.7,6,5.2)&&X+Y<20?C.P:C.r)}
   else if((Y>17&&Y<19.4)&&(Math.abs(X-5.5)<1.6||Math.abs(X-10.5)<1.6))set(x,y,C.q)}
  for(const [x,y,c] of [[8,5,C.Y],[8,6,C.Y],[5,3,C.n],[6,3,C.o],[7,4,C.n],[6,4,C.n],[9,3,C.o],[10,2,C.o],[11,2,C.n],[10,3,C.n],[9,4,C.n],[5,9,C.w],[6,9,C.w],[5,11,C.k],[5,12,C.k],[10,11,C.k],[10,12,C.k],[7,14,C.k],[8,14,C.k],[3,13,C.q],[12,13,C.q]])set(x,y,c);
  const ink=[];for(const key of Object.keys(px)){const [x,y]=key.split(',').map(Number);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const k2=(x+dx)+','+(y+dy);if(!(k2 in px))ink.push(k2)}}
  for(const k2 of ink)if(!(k2 in px))px[k2]=C.k;
  for(const key of Object.keys(px)){const [x,y]=key.split(',').map(Number);g.fillStyle=px[key];g.fillRect(flip?15-x:x,y,1,1)}return cv}
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n};
function lobby(box,o={}){const w=el('div','mini-lobby');w.append(el('p','mini-about','Climb the tower. Run to build speed: the faster you run, the higher you jump. Bounce off the walls, chain long jumps for a combo, and stay ahead of the rising screen.'));
 const go=el('button','mini-go','Start climbing');go.type='button';go.onclick=()=>o.onSolo?.({seed:Math.floor(Math.random()*99999)});w.append(go,el('p','mini-q','Left and Right (or A and D) to run · Space or Up to jump'));box.replaceChildren(w)}
function play(box,cfg={},o={}){const s=newRun(cfg.seed),cv=el('canvas','mini-canvas'),hud=el('p','ld-line'),line=el('p','mini-safe'),row=el('div','mini-row'),foot=el('div','mini-bar');
 cv.width=W*2;cv.height=H*2;cv.style.width=W*2+'px';cv.style.height=H*2+'px';cv.style.setProperty('--cv-w',W*2+'px');cv.style.setProperty('--cv-r',W/H);cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label','Blip Tower. Left and Right to run, Space or Up to jump. Climb the ledges and stay above the bottom of the screen.');hud.setAttribute('aria-live','polite');
 const g=cv.getContext('2d');g.scale(2,2);g.imageSmoothingEnabled=false;const art=[blipSprite(document,false),blipSprite(document,true)];
 let raf=0,last=0,stopped=false,finished=false,paused=false,pops=[];
 const scoreUi=()=>{const label=`Floor ${s.top} · Score ${s.score}${s.combo.jumps>=1&&s.combo.floors?` · Combo ${s.combo.floors}`:''}`;if(hud.textContent!==label)hud.textContent=label};
 const KEYS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:'jump',KeyW:'jump'};
 function onKey(e){const k=KEYS[e.code];if(!k)return;if(e.type==='keydown'){if(e.target?.matches?.('input,textarea,select,button')||e.metaKey||e.ctrlKey)return;e.preventDefault();if(paused){paused=false;last=0;line.textContent=HELP}s.input[k]=true}else s.input[k]=false}
 function onBlur(){s.input.left=s.input.right=s.input.jump=false;if(!finished){paused=true;line.textContent='Paused · press a key or tap to carry on.'}}
 const HELP='Run for speed, jump, chain long jumps.';
 function cleanup(){cancelAnimationFrame(raf);document.removeEventListener('keydown',onKey);document.removeEventListener('keyup',onKey);window.removeEventListener('blur',onBlur)}
 function stop(){stopped=true;cleanup()}
 function finish(){if(finished||stopped)return;finished=true;scoreUi();cleanup();paint();line.textContent=`You reached floor ${s.top}${s.combo.best?` · best combo ${s.combo.best} floors`:''}.`;cv.setAttribute('aria-label',`Climb finished at floor ${s.top} with ${s.score} points.`);row.replaceChildren();foot.replaceChildren();
  const again=el('button','mini-go','Climb again');again.type='button';again.onclick=()=>o.onAgain?.();const close=el('button','mini-chip','Close');close.type='button';close.onclick=()=>o.onClose?.();foot.append(again,close);o.sfx?.('end');o.onDone?.({score:s.score,floor:s.top,combo:s.combo.best,seconds:Math.round(s.time*10)/10})}
 for(const [label,k,cls] of [['←','left','mini-chip'],['Jump','jump','mini-go'],['→','right','mini-chip']]){const b=el('button',cls,label);b.type='button';b.setAttribute('aria-label',k==='jump'?'Jump':'Run '+k);
  const set=v=>e=>{e.preventDefault();if(v&&paused){paused=false;last=0;line.textContent=HELP}s.input[k]=v};b.onpointerdown=set(true);b.onpointerup=b.onpointerleave=b.onpointercancel=set(false);b.oncontextmenu=e=>e.preventDefault();row.append(b)}
 cv.onpointerdown=e=>{e.preventDefault();cv.focus();if(paused){paused=false;last=0;line.textContent=HELP}};
 document.addEventListener('keydown',onKey);document.addEventListener('keyup',onKey);window.addEventListener('blur',onBlur);
 const sy=h=>Math.round(H-GROUND-(h-s.cam)),hash=(a,b=0)=>{let n=Math.imul(a*374761393+b*668265263|0,1274126177);n^=n>>>15;return (n>>>0)%1000/1000};
 const disc=(cx,cy,r,col)=>{g.fillStyle=col;for(let dy=-r;dy<=r;dy++){const hw=Math.floor(Math.sqrt(r*r-dy*dy)+.35);g.fillRect(cx-hw,cy+dy,hw*2+1,1)}};
 const ball=(cx,cy,r,col,ink)=>{if(ink)disc(cx,cy,r+1,C.k);disc(cx,cy,r,col)};
 const BULB=[C.h,C.r,'#3cc8d2'];let parts=[],landT=0,ghosts=[],banner=null;const say=(text,col)=>{banner={text,col,life:1.6}};
 const puff=(x,h,n,cols,spread,up)=>{if(o.reduced)return;for(let k=0;k<n;k++){const a=Math.PI*(k+.5)/n;parts.push({x,h,vx:Math.cos(a)*spread*(.6+hash(k,parts.length)*.8),vh:up*(.4+Math.sin(a)*.8),life:.45,max:.45,col:cols[k%cols.length],r:2})}};
 function paint(){const cam=s.cam,t=s.time;g.fillStyle=C.a;g.fillRect(0,0,W,H);
  // far wall: big soft bubbles that drift down slowly as you climb, then a few loose bricks (round-cornered) for texture
  for(let k=0;k<16;k++){const r=5+Math.floor(hash(k,1)*11),span=H+80,y=Math.round(((hash(k,2)*span+cam*(.25+hash(k,3)*.25))%span)-40),x=WALL+6+Math.floor(hash(k,4)*(W-WALL*2-12));disc(x,y,r,C.b);g.fillStyle=C.c;g.fillRect(x-Math.round(r*.5),y-Math.round(r*.55),Math.max(1,Math.round(r*.3)),1);g.fillRect(x-Math.round(r*.62),y-Math.round(r*.4),1,Math.max(1,Math.round(r*.25)))}
  const r0=Math.floor(cam/12)-1;for(let r=r0;r<r0+20;r++)for(let c=0;c<6;c++){if(hash(r,c+9)>.2)continue;const x=WALL+2+c*24+(r%2?12:0),y=sy(r*12+12);if(x+22>W-WALL)continue;g.fillStyle=C.b;g.fillRect(x+1,y,20,1);g.fillRect(x+1,y+9,20,1);g.fillRect(x,y+1,1,8);g.fillRect(x+21,y+1,1,8)}
  // arched windows with a warm glow and a flower box; bunting strung across the tower between them
  for(let n=Math.max(0,Math.floor(cam/FLOOR_H/6)-1)*6;n*FLOOR_H<cam+H+60;n+=6){const wx=WALL+16+Math.floor(hash(n,5)*(W-WALL*2-48)),y=sy(n*FLOOR_H+40),lit=n%12?C.j:C.h;
   disc(wx+7,y+7,8,C.k);g.fillStyle=C.k;g.fillRect(wx-1,y+7,17,17);disc(wx+7,y+7,7,C.c);g.fillStyle=C.c;g.fillRect(wx,y+7,15,16);disc(wx+7,y+7,5,lit);g.fillStyle=lit;g.fillRect(wx+2,y+7,11,14);g.fillStyle=C.c;g.fillRect(wx+7,y+2,1,19);g.fillRect(wx+2,y+12,11,1);g.fillStyle=C.i;g.fillRect(wx+3,y+5,2,2);g.fillRect(wx+3,y+8,1,3);
   g.fillStyle=C.k;g.fillRect(wx-2,y+23,19,5);g.fillStyle='#f3cba8';g.fillRect(wx-1,y+24,17,3);for(let k=0;k<4;k++){ball(wx+1+k*4+(k%2),y+22-(k%2),2,k%2?C.o:C.n,false);g.fillStyle=k%2?C.r:C.h;g.fillRect(wx+1+k*4,y+20,1,1)}
   const by=sy(n*FLOOR_H+86);for(let x=WALL;x<W-WALL;x++){const sag=Math.round(7*(1-((x-W/2)/(W/2-WALL))**2));g.fillStyle=C.d;g.fillRect(x,by+sag,1,1);if((x-WALL)%12===6){const col=BULB[((x-WALL)/12|0)%3];g.fillStyle=col;g.fillRect(x-2,by+sag+1,5,1);g.fillRect(x-1,by+sag+2,3,2);g.fillRect(x,by+sag+4,1,1)}}}
  // ledges: fat rounded bars with a shine, icing that drips off the bottom, and now and then a little something on top
  const lo=Math.max(0,Math.floor((cam-GROUND)/FLOOR_H)-1),hi=Math.ceil((cam+H)/FLOOR_H)+1;
  for(let n=lo;n<=hi;n++){const f=floorAt(s,n),y=sy(n*FLOOR_H),T=themeOf(n),x=f.x,w=f.w;
   for(let k=0;k<Math.floor(w/11);k++){const dx=x+4+k*11+Math.floor(hash(n,k)*5),len=2+Math.floor(hash(n,k+20)*4);if(dx+4>x+w-2)continue;g.fillStyle=C.k;g.fillRect(dx-1,y+6,5,len+2);g.fillRect(dx,y+6,3,len+3);g.fillStyle=T[1];g.fillRect(dx,y+6,3,len+1);g.fillRect(dx+1,y+6,1,len+2);g.fillStyle=T[2];g.fillRect(dx+2,y+7,1,len)}
   g.fillStyle=C.k;g.fillRect(x+1,y-1,w-2,10);g.fillRect(x-1,y+1,w+2,6);g.fillRect(x,y,w,8);g.fillStyle=T[1];g.fillRect(x+1,y,w-2,8);g.fillRect(x,y+1,w,6);g.fillStyle=T[0];g.fillRect(x+2,y+1,w-4,2);g.fillStyle=T[2];g.fillRect(x+2,y+6,w-3,1);g.fillRect(x+w-2,y+3,1,3);g.fillStyle=C.w;g.fillRect(x+3,y+1,4,1);g.fillRect(x+8,y+1,1,1);
   const prop=Math.floor(hash(n,77)*7),qx=x+6+Math.floor(hash(n,78)*Math.max(1,w-12));
   if(n%10&&prop===0){g.fillStyle=C.k;g.fillRect(qx-1,y-6,3,6);g.fillStyle=C.Y;g.fillRect(qx,y-4,1,4);ball(qx-2,y-6,2,C.n,true);ball(qx+3,y-7,2,C.o,true)}
   else if(n%10&&prop===1){const bob=o.reduced?0:Math.round(Math.sin(t*4+n)*1);ball(qx,y-6+bob,3,C.h,true);g.fillStyle=C.i;g.fillRect(qx-2,y-8+bob,2,2);g.fillStyle=C.j;g.fillRect(qx+1,y-4+bob,2,1)}
   else if(n%10&&prop===2){ball(qx,y-4,3,C.r,true);ball(qx+5,y-3,2,C.P,true);g.fillStyle=C.w;g.fillRect(qx-2,y-6,1,1)}
   if(n&&n%10===0){const tx=String(n),pw=tx.length*4+5,cx=Math.round(x+w/2);g.fillStyle=C.k;g.fillRect(cx-Math.ceil(pw/2)-1,y-13,pw+2,12);g.fillRect(cx-1,y-2,2,2);g.fillStyle=C.h;g.fillRect(cx-Math.ceil(pw/2),y-12,pw,10);g.fillStyle=C.i;g.fillRect(cx-Math.ceil(pw/2),y-12,pw,1);g.fillStyle=C.j;g.fillRect(cx-Math.ceil(pw/2),y-3,pw,1);digits(g,cx,y-10,n,C.k)}}
  // side pillars: candy stripes that slide past, the pink frame line, and a row of party bulbs
  for(const x of [0,W-WALL]){g.fillStyle=C.k;g.fillRect(x,0,WALL,H);g.fillStyle=C.c;g.fillRect(x+1,0,WALL-2,H);g.fillStyle=C.d;for(let y=-8;y<H+8;y++){const band=((y+Math.round(cam))%16+16)%16;if(band<6)for(let k=1;k<WALL-1;k++)if(((y+Math.round(cam)+k)%16+16)%16<6)g.fillRect(x+k,H-y,1,1)}g.fillStyle=C.r;g.fillRect(x?x+1:WALL-2,0,1,H);
   for(let m=Math.floor(cam/30)-1;m*30<cam+H+30;m++){const y=sy(m*30),on=o.reduced||Math.floor(t*3+m)%3!==0;ball(x+WALL/2,y,2,on?BULB[((m%3)+3)%3]:C.b,true);if(on){g.fillStyle=C.w;g.fillRect(x+WALL/2-1,y-1,1,1)}}}
  // speed ghosts, dust puffs and star bursts
  for(const q of ghosts){g.globalAlpha=q.life*1.6;disc(Math.round(q.x),sy(q.h)-8,5,C.P);g.globalAlpha=1}
  for(const p of parts){const a=p.life/p.max;g.globalAlpha=Math.min(1,a*1.5);disc(Math.round(p.x),sy(p.h),Math.max(1,Math.round(p.r*(.5+a))),p.col);g.globalAlpha=1}
  // the player: stretches on the way up, squashes on landing; sparkles orbit during a combo
  const px=Math.round(s.x),py=sy(s.h),air=s.on==null,st=o.reduced?0:air?Math.min(.22,Math.abs(s.vh)/1500):landT>0?-.22*landT/.14:0,dw=Math.round(16*(1-st*.7)),dh=Math.round(20*(1+st));
  if(!air){g.fillStyle='rgba(24,12,58,.5)';g.fillRect(px-6,py,12,1);g.fillRect(px-4,py+1,8,1)}g.drawImage(art[s.face<0?1:0],px-Math.round(dw/2),py+1-dh,dw,dh);
  if(s.combo.jumps>=1&&!o.reduced)for(let k=0;k<4;k++){const a=t*6+k*1.57,qx=px+Math.round(Math.cos(a)*11),qy=py-10+Math.round(Math.sin(a)*9);g.fillStyle=k%2?C.i:C.P;g.fillRect(qx-1,qy,3,1);g.fillRect(qx,qy-1,1,3)}
  for(const p of pops){g.globalAlpha=Math.max(0,Math.min(1,p.life*2));const pw=String(p.n).length*4+5,yy=Math.round(p.y);g.fillStyle=C.k;g.fillRect(p.x-Math.ceil(pw/2)-1,yy-3,pw+2,11);g.fillStyle=C.r;g.fillRect(p.x-Math.ceil(pw/2),yy-2,pw,9);digits(g,p.x,yy,p.n,C.w);g.globalAlpha=1}
  // combo meter: a rounded glass tube on the left pillar with a star on top, and the floor count in a bubble
  if(s.combo.left>0){const bh=Math.round(58*s.combo.left/COMBO_TIME);g.fillStyle=C.k;g.fillRect(1,21,6,64);g.fillRect(2,20,4,66);g.fillStyle=C.a;g.fillRect(2,22,4,62);g.fillStyle=C.h;g.fillRect(2,84-bh,4,bh);g.fillStyle=C.i;g.fillRect(2,84-bh,1,bh);g.fillStyle=C.j;g.fillRect(5,84-bh,1,bh);ball(4,16,3,C.h,true);g.fillStyle=C.i;g.fillRect(2,14,2,2);
   const tx=String(s.combo.floors),pw=tx.length*4+7,cx=W-WALL-4-Math.ceil(pw/2);g.fillStyle=C.k;g.fillRect(cx-Math.ceil(pw/2),3,pw,13);g.fillRect(cx-Math.ceil(pw/2)-1,5,pw+2,9);g.fillStyle=C.r;g.fillRect(cx-Math.ceil(pw/2)+1,4,pw-2,11);g.fillRect(cx-Math.ceil(pw/2),5,pw,9);g.fillStyle=C.P;g.fillRect(cx-Math.ceil(pw/2)+2,5,pw-4,1);digits(g,cx+1,7,s.combo.floors,C.w)}
  if(s.scrolling&&s.scrollTime%SCROLL_EVERY<1.5&&level(s)>0&&Math.floor(t*6)%2){g.fillStyle=C.r;g.fillRect(WALL+2,2,W-WALL*2-4,2)}
  if(banner&&!finished){const bw=banner.text.length*6+14,bx=Math.round(W/2-bw/2);g.globalAlpha=Math.min(1,banner.life*3);g.fillStyle=C.k;g.fillRect(bx+1,27,bw-2,17);g.fillRect(bx-1,29,bw+2,13);g.fillStyle=banner.col;g.fillRect(bx+1,28,bw-2,15);g.fillRect(bx,29,bw,13);g.fillStyle=C.w;g.fillRect(bx+3,29,bw-6,1);g.fillStyle=C.k;g.font='bold 8px sans-serif';g.textAlign='center';g.fillText(banner.text,W/2,39);g.globalAlpha=1}
  if(paused||finished){g.fillStyle='rgba(24,12,58,.6)';g.fillRect(WALL,H/2-14,W-WALL*2,22);g.fillStyle=C.O;g.font='bold 9px sans-serif';g.textAlign='center';g.fillText(finished?'CLIMB OVER':'PAUSED',W/2,H/2)}}
 function frame(now){if(stopped||finished)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(now-(last||now))/1000);last=now;
  if(!paused){step(s,dt);for(const ev of s.events){if(ev.k==='jump'){o.sfx?.('jump');puff(s.x,s.h,5,[C.O,C.P],26,22)}else if(ev.k==='combo'){o.sfx?.('combo');pops.push({x:Math.round(s.x),y:sy(s.h)-30,n:ev.gain,life:1.2});{const pr=PRAISE.find(q=>ev.floors>=q[0]);if(pr)say(pr[1],C.P)}puff(s.x,s.h+10,9,[C.h,C.r,'#3cc8d2',C.i],60,70)}else if(ev.k==='land'){landT=.14;if(ev.skipped>=COMBO_MIN_FLOORS){o.sfx?.('land');puff(s.x,s.h,7,[C.h,C.i],44,40)}else puff(s.x,s.h,3,[C.O],18,12)}else if(ev.k==='zone'){o.sfx?.('combo');say('FLOOR '+ev.floor,C.h);puff(s.x,s.h+12,11,[C.h,C.r,'#3cc8d2',C.i],70,80)}else if(ev.k==='faster'){o.sfx?.('faster');say('FASTER!',C.P)}else if(ev.k==='wall')puff(s.x+(s.vx>0?-PW:PW),s.h+8,3,[C.P,C.O],10,30)}s.events.length=0;
   landT=Math.max(0,landT-dt);if(banner&&(banner.life-=dt)<=0)banner=null;if(!o.reduced&&Math.abs(s.vx)>130&&Math.floor(s.time*30)%2===0)ghosts.push({x:s.x,h:s.h,life:.25});
   for(const q of ghosts)q.life-=dt;ghosts=ghosts.filter(q=>q.life>0);for(const p of parts){p.life-=dt;p.x+=p.vx*dt;p.h+=p.vh*dt;p.vh-=160*dt}parts=parts.filter(p=>p.life>0);
   for(const p of pops){p.life-=dt;p.y-=18*dt}pops=pops.filter(p=>p.life>0);if(s.dead){finish();return}}
  scoreUi();paint()}
 box.replaceChildren(hud,cv,row,foot,line);line.textContent=HELP;scoreUi();paint();raf=requestAnimationFrame(frame);cv.focus();
 return {stop}}
const api={lobby,play,rules:{W,H,WALL,PW,PH,FLOOR_H,MAX_V,GRAVITY,JUMP,COMBO_TIME,SCROLL_FROM,rng,newRun,step,floorAt,jumpSpeed,level}};root.BlipTower=api;if(typeof module!=='undefined')module.exports=api;
})(typeof self!=='undefined'?self:globalThis);
