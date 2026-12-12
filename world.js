// The room world (Blip Online preview, 2026-10-14). One full-screen canvas over the whole display:
//   1. Blip steps out of her egg's LCD (lx, ly, lr = its centre and radius in this window) and hops down,
//   2. she lands at the edge of a rectangle mid-screen and the glass fractures; the pieces of the real screen (a
//      snapshot, when Screen Recording is allowed) fall into the monitor, revealing depth walls and the room,
//   3. Blip dives in. The room is Habbo Hotel in Blip's style: rooms to hop between (navigator), click-to-walk,
//      rising speech-bubble chat, wave / dance / sit, profile cards with Bump.
// Leaving plays it backwards. Synthesized sounds; reduced motion gets a short fade.
(async()=>{
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search);
const cv=$('world'),G0=cv.getContext('2d');let g=G0;
// A second, transparent canvas above the video player (#video-slot): the player is a web view, so anything drawn on #world is behind it. Speech bubbles use it while a video is on the screen.
const ov=$('over'),OG=ov.getContext('2d');let overUsed=false;
// The room is real pixel art at the Blips' own pixel size: it's drawn on a low-res canvas (1 px = one Blip pixel, P screen
// px) and scaled up without smoothing. Names, bubbles and timers are drawn crisp on top (overlays).
const lowCv=document.createElement('canvas'),lowG=lowCv.getContext('2d');let overlays=[];
let W=innerWidth,H=innerHeight,DPR=Math.min(2,devicePixelRatio||1);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const lcd={x:+q.get('lx')||innerWidth-160,y:+q.get('ly')||innerHeight-200,r:+q.get('lr')||56};
// A shared Hang out (Blip Online, space=1): the room shows the real people in this space (presence, live) instead of
// stand-ins, and nobody is simulated. Without it (preview, or not signed in) the guests are friendly stand-ins.
const SPACE=q.get('space')==='1'&&!!window.worldWin?.space;
let guests=[];try{guests=SPACE?[]:JSON.parse(q.get('people')||'[]').filter(p=>p&&p.name).slice(0,8)}catch{}
// SOLO: signed out in the real app; nobody else is shown. The browser preview (no worldWin) keeps its stand-ins.
const SOLO=!SPACE&&q.has('solo');
if(!guests.length&&!SPACE&&!SOLO)guests=[{id:'kai',name:'Kai',hue:150,look:'tide',sty:{h:'headphones',b:'neon',n:'glow',l:'lasers',k:'neon',p:'neon',f:'holo',d:'robot'}},{id:'sam',name:'Sam',hue:285,look:'ember',sty:{h:'crown',b:'candy',n:'rainbow',l:'hearts',k:'candy',p:'vinyl',f:'gold',d:'spin'}},{id:'jo',name:'Jo',hue:35,look:'peep',sty:{h:'flower',b:'cloud',l:'aurora',p:'cassette',f:'forest',d:'wiggle'}}].map((p,k)=>({...p,sty:BlipStyle.clean(p.sty),bdg:[['playtester','headliner','vibes','opening'],['playtester','champ','dancer'],['playtester','explorer']][k],fav:['Pixel Hearts · Low Battery','Sprout Season · Tiny Garden',''][k]})); /* preview stand-ins wear styles and badges so they can be seen */
const NAME_COLOURS=['#7ff6ff','#b6ff8a','#ffd36b','#c9a8ff','#9fd8ff','#ffb38a','#ff9fd8','#d9ff8a'];
const INK={'#7ff6ff':'#0f8fa0','#b6ff8a':'#3f8f1f','#ffd36b':'#a8720f','#c9a8ff':'#6b46b8','#9fd8ff':'#2a73b8','#ffb38a':'#b8582a','#ff9fd8':'#b8337f','#d9ff8a':'#6b8f1f','#ffa6dc':'#c0458f'};
let seed=20261014;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rr=(a,b)=>a+Math.random()*(b-a);
const ease=t=>t<.5?2*t*t:1-(-2*t+2)**2/2,easeOut=t=>1-(1-t)**3,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const CYAN='#33f5ff';

// ---- Sprites: Blip's own pixel art, tinted per person.
const art=await (await fetch('pet-pixels.json')).json();
// Everyone's sprite is their Blip look (blip-looks.js); yours comes from Settings › Your Blip.
var hatchHideMe=false; /* the sign-up hatch (star-hatch.js) keeps your Blip out of sight until it pops out */
let myLook=(()=>{try{return BlipLooks.valid(localStorage.getItem('blipLook')||'blip')}catch{return 'blip'}})();
// A new look chosen in Blip's window while the world is open: redraw and tell everyone (2026-10-18 look sync).
addEventListener('storage',e=>{if(e.key==='blipLook'&&e.newValue){myLook=BlipLooks.valid(e.newValue);lastTracked=''}});
const sprites={};const sprite=(lk,hat)=>{if(hat&&hat!=='none'){const k=lk+'|'+hat;if(!(k in sprites))sprites[k]=BlipFit.underCanvas(art,BlipLooks.valid(lk||'blip'),hat);if(sprites[k])return sprites[k]}return sprites[lk]??=BlipLooks.canvas(art,BlipLooks.valid(lk||'blip'),'Happy',1)}; /* hat: the Blip's own top parts hide under a covering hat (blip-fit.js under) */
const ASPECT=art.height/art.width;
// Blip Style (playtest build F5, blip-style.js): your hat, bubble, name effect, dance, Club lights, DJ booth, now-playing
// pill and card frame. Yours lives in this computer's storage; everyone else's comes with their presence.
let mySty=BlipStyle.load();const styOf=e=>e?.me?mySty:(e?.sty||BlipStyle.DEFAULT),HEAD=BlipStyle.headTop(art);
let myBadges=BlipStyle.loadBadges();
addEventListener('storage',e=>{if(e.key==='blipStyle'){mySty=BlipStyle.load();lastTracked=''}if(e.key==='blipBadges'){myBadges=BlipStyle.loadBadges();lastTracked=''}});
// Earn a badge (playtest build F4): once, with a small pop; the room sees it on your card.
function earn(id){if(!BlipStyle.earnBadge(id))return;myBadges=BlipStyle.loadBadges();lastTracked='';const b=BlipStyle.BADGES[id],pop=document.createElement('div');pop.className='q-pop badge-pop';pop.setAttribute('role','status');
 const ic=BlipStyle.badgeCanvas(id,6),t=document.createElement('span');t.textContent=`Badge: ${b.name}`;const d=document.createElement('small');d.textContent=b.desc;pop.append(ic,t,d);document.body.append(pop);requestAnimationFrame(()=>pop.classList.add('in'));try{sfx.ding?.()}catch{}
 setTimeout(()=>{pop.classList.remove('in');setTimeout(()=>pop.remove(),500)},3600)}
function drawBlip(s,x,y,w,{flip=false,alpha=1,squash=0,tilt=0,dw=0,dh=0}={}){g.save();g.globalAlpha*=alpha;g.imageSmoothingEnabled=false;g.translate(x,y);if(tilt)g.rotate(tilt);if(flip)g.scale(-1,1);const h=w*ASPECT*(1-squash*.3)+dh,ww=w+dw;g.drawImage(s,-ww/2,-h,ww,h);g.restore()} // dw/dh: M1 squash and stretch in whole game pixels

// ---- Sound: small synthesized cues.
let ac=null;try{ac=new AudioContext()}catch{}
// two volume channels (owner, 2026-10-19): sound effects, and music & videos (the Club, the Penthouse screen)
const VOL=Object.assign({sfx:1,music:1},(()=>{try{return JSON.parse(localStorage.getItem('blipVol')||'null')}catch{return null}})()||{}),OUT={};
if(ac){for(const k of ['sfx','music']){OUT[k]=ac.createGain();OUT[k].gain.value=VOL[k];OUT[k].connect(ac.destination)}}
// The Blip sound family (owner-approved 2026-12-09, suggestion 4; design file art/sounds/blip-sfx.cx.js): ONE voice, a soft
// triangle pluck with a quiet sine an octave up; ONE key, C major pentatonic, so any two sounds together never clash; ONE
// envelope, 3 ms attack, a quick fall to 30%, a 90 ms ring. Up means good, down means close or no. Every tone() call in the
// game goes through it: its pitches snap to the scale and its waveform is replaced by the Blip voice; timing and direction stay.
const PENTA=[0,2,4,7,9],snapHz=f=>{const m=69+12*Math.log2(f/440);let best=m,bd=99;for(let k=Math.floor(m)-2;k<=Math.ceil(m)+2;k++){if(!PENTA.includes(((k%12)+12)%12))continue;const d=Math.abs(k-m);if(d<bd){bd=d;best=k}}return 440*2**((best-69)/12)};
let lastSound=0;const pluck=(notes,{vol=.06,lp=0,at=0}={})=>{if(!ac)return;lastSound=performance.now();let t=ac.currentTime+at;let dest=OUT.sfx;if(lp){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;f.connect(OUT.sfx);dest=f}
 for(const [f0,len,slide] of notes){const f=snapHz(f0),s=slide?snapHz(slide):0;for(const [type,mul,g] of [['triangle',1,1],['sine',2,.28]]){const o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.setValueAtTime(f*mul,t);if(s)o.frequency.exponentialRampToValueAtTime(s*mul,t+len);
  const pk=vol*g;v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(pk,t+.003);v.gain.exponentialRampToValueAtTime(Math.max(pk*.3,.0001),t+.003+Math.min(.05,len));v.gain.setValueAtTime(Math.max(pk*.3,.0001),t+Math.max(len,.053));v.gain.exponentialRampToValueAtTime(.0001,t+Math.max(len,.053)+.09);
  o.connect(v).connect(dest);o.start(t);o.stop(t+Math.max(len,.053)+.1)}t+=len}};
// old callers pass a waveform and a level tuned for it; buzzy waves were quieter, so they are lifted to match
const tone=(notes,type='sine',vol=.06)=>pluck(notes,{vol:vol*(type==='square'||type==='sawtooth'?1.6:1.15),lp:type==='sawtooth'?1800:0});
const noise=(dur,{vol=.1,freq=3000,q=1,type='bandpass',at=0}={})=>{if(!ac)return;lastSound=performance.now();const n=Math.floor(ac.sampleRate*dur),buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2;
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain();s.buffer=buf;f.type=type;f.frequency.value=freq;f.Q.value=q;v.gain.value=vol;s.connect(f).connect(v).connect(OUT.sfx);s.start(ac.currentTime+at)};
const sfx={brew:()=>{noise(1.4,{vol:.05,freq:900,q:.6});noise(.6,{vol:.04,freq:2400,q:1,at:.9})},crack:()=>{for(let k=0;k<3;k++)noise(.03,{vol:.14,freq:3200,q:3,at:k*.083})} /* family: three short clicks, one per capsule shake */,shatter:()=>{noise(.5,{vol:.16,freq:5200,q:.6,type:'highpass'});for(let k=0;k<7;k++)noise(.04,{vol:.08,freq:6000+Math.random()*3000,q:10,at:.08+k*.06})},pop:()=>pluck([[659,.055],[880,.11]],{vol:.07}),hop:()=>pluck([[523,.06,784]],{vol:.045}),clunk:()=>tone([[110,.3,60]],'sine',.18),ding:()=>pluck([[784,.06],[1047,.06],[1319,.18]],{vol:.07}),win:()=>pluck([[523,.075],[659,.075],[784,.075],[1047,.075],[1319,.24]],{vol:.075}),tap:()=>pluck([[1319,.025]],{vol:.035}),open:()=>pluck([[523,.05],[784,.1]],{vol:.06}),close:()=>pluck([[784,.05],[523,.1]],{vol:.06}),
 chat:()=>pluck([[1175,.03]],{vol:.03}),bump:()=>pluck([[330,.07],[262,.14]],{vol:.08,lp:1800}),door:()=>pluck([[392,.06],[523,.06],[659,.12]],{vol:.06})};

// ---- The real screen behind the overlay: textures the hatch (main captures it before the overlay opens).
let snap=null,snapScale=1;
async function useSnapshot(bytes){try{snap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));snapScale=snap.width/W}catch{}}
window.worldWin?.onSnapshot?.(useSnapshot);
if(!window.worldWin)window.blipWorldPreview={useSnapshot}; // browser preview only: feed a stand-in screenshot

// ---- Opening: a stepped glass fracture (owner's pick). Fault lines crack across the screen in straight runs (across,
// down or at 45°); a rough rectangle with stair-stepped edges breaks out, its pieces (your real screen, when Screen
// Recording is allowed) falling back into the monitor; a glass rim and depth walls are left behind.
let hole;const DEPTH=.9,WINDOWED=q.get('windowed')!=='0'; /* the room fills its window or browser tab. Owner 2026-12-09: "we also dont need fracture, remove that": the crack opening is off everywhere (only ?windowed=0 still shows it, for reference) */
function buildHole(){if(WINDOWED){const pts=[[0,0],[W,0],[W,H],[0,H]];hole={cx:W/2,cy:H/2,rx:W/2,ry:H/2,x0:0,x1:W,y0:0,y1:H,V:[W/2,H/2],S:10,pts,inner:pts,perim:[],rays:[],cells:[],top:14,bot:H-14,left:14,right:W-14};setImpact([W/2,H]);layoutRoom();return}
 seed=4242;const cx=W*.5,cy=H*.5,rx=Math.min(W*.4,780),ry=Math.min(H*.41,500),x0=cx-rx,x1=cx+rx,y0=cy-ry,y1=cy+ry,V=[cx,cy-ry*.06],S=Math.max(10,Math.min(rx,ry)*.055);
 const pts=[],jog=()=>[-S,0,0,S*.7][Math.floor(rnd()*4)];
 // walk each side in straight runs with stair-step (sometimes 45°) jogs between them
 const side=(ax,ay,bx,by,horizontal)=>{const len=horizontal?bx-ax:by-ay,dir=Math.sign(len);let p=0,o=jog();pts.push(horizontal?[ax,ay+o]:[ax+o,ay]);
  while(Math.abs(p)<Math.abs(len)-40){p+=dir*rr(60,170);if(Math.abs(p)>=Math.abs(len)-30)break;const o2=jog(),diag=rnd()<.3;
   if(horizontal){pts.push([ax+p,ay+o]);pts.push([ax+p+(diag?dir*Math.abs(o2-o):0),ay+o2])}else{pts.push([ax+o,ay+p]);pts.push([ax+o2,ay+p+(diag?dir*Math.abs(o2-o):0)])}o=o2}
  pts.push(horizontal?[bx,ay+o]:[ax+o,by])};
 side(x0,y0,x1,y0,true);side(x1,y0,x1,y1,false);side(x1,y1,x0,y1,true);side(x0,y1,x0,y0,false);
 const inner=pts.map(([x,y])=>[V[0]+(x-V[0])*DEPTH,V[1]+(y-V[1])*DEPTH]);
 const perim=[];pts.forEach((a,k)=>{const b=pts[(k+1)%pts.length];for(let u=0;u<1;u+=.25)perim.push([lerp(a[0],b[0],u),lerp(a[1],b[1],u)])});
 // fault lines from the corners and a few edge points, in straight runs that turn by 45° at most
 const DIRS=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]].map(([a,b])=>{const l=Math.hypot(a,b);return [a/l,b/l]});
 const rays=[];const starts=[0,Math.floor(pts.length*.25),Math.floor(pts.length*.5),Math.floor(pts.length*.75)].concat([.12,.37,.62,.87].map(f=>Math.floor(pts.length*f)));
 for(const k of starts){const [sx,sy]=pts[k];let d=Math.round(((Math.atan2(sy-cy,sx-cx)/Math.PI*4)+8))%8,x=sx,y=sy;const seg=[[x,y]];
  for(let n=0;n<4;n++){const [dx,dy]=DIRS[d],L=rr(40,150);x+=dx*L;y+=dy*L;seg.push([x,y]);d=(d+[-1,0,0,1][Math.floor(rnd()*4)]+8)%8}rays.push(seg);
  if(rnd()<.5){const m=seg[1],b=[[...m]];let bd=(d+2)%8,bx=m[0],by=m[1];for(let n=0;n<2;n++){bx+=DIRS[bd][0]*rr(30,80);by+=DIRS[bd][1]*rr(30,80);b.push([bx,by])}rays.push(b)}}
 // the pane pieces that break out: a grid of cells inside the fracture, falling in order from the impact point
 const cells=[],sr=(a,b)=>a+rnd()*(b-a),X0=x0-S,X1=x1+S,Y0=y0-S,Y1=y1+S,bw=(X1-X0)/9,bh=(Y1-Y0)/6;
 for(let x=X0;x<X1-1;){let w=bw*sr(.6,1.5);if(X1-x-w<bw*.45)w=X1-x;for(let y=Y0;y<Y1-1;){let h=bh*sr(.55,1.5);if(Y1-y-h<bh*.45)h=Y1-y;cells.push({x,y,w,h,c:[x+w/2,y+h/2],rot:sr(-.5,.5),jit:rnd(),delay:0,crackAt:0});y+=h}x+=w}
 const ix0=V[0]+(x0-V[0])*DEPTH+S,ix1=V[0]+(x1-V[0])*DEPTH-S,iy0=V[1]+(y0-V[1])*DEPTH+S,iy1=V[1]+(y1-V[1])*DEPTH-S;
 hole={cx,cy,rx,ry,x0,x1,y0,y1,V,S,pts,inner,perim,rays,cells,top:iy0,bot:iy1,left:ix0,right:ix1};setImpact([cx,y1]);layoutRoom()}
const pathOf=pts=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()};
function quad(a,b,c,d,fill){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.lineTo(...d);g.closePath();g.fillStyle=fill;g.fill()}

// ---- Rooms (Habbo's navigator): each has its floor, walls, wall art and furniture.
let N=10; // grid size; most rooms are 10 x 10, a room can set its own (theme.size: the Frozen Pond is 22)
const ROOMS={
 home:{name:'Your Room',home:true,floor:['#f6e7ff','#eedcfb'],line:'#d9c3f2',walls:['#ffd9ec','#ffe8f4'],trim:'#d98ab8',poster:['HOME','#c9a8ff'],furni:[],greet:'home sweet home :)'},
 rooftop:{name:'The Penthouse',noWalls:true,balcony:true,bar:true,neon:true,pool:{i0:6,j0:3,i1:7,j1:8},counterFront:[[1,5],[1,6],[1,7]],floor:['#2b2440','#312a4a'],line:'#453a66',walls:['#2b2440','#312a4a'],trim:'#ffd27a',poster:['VIP','#ffd27a'],rug:[2,1,5,3,'#3a2a6e','#43317c','#5a48a8'],
  furni:[['bigscreen',2,0,5,1],['beanbag',3,2,1,1],['beanbag',5,2,1,1],['fishtank',0,1,1,2],['bar',0,5,1,3],['lappool',6,3,2,6,-1],['lounger',9,3,1,2],['lounger',9,6,1,2],['firepit',3,7,1,1],['palm',0,9,1,1],['palm',9,0,1,1]],greet:'welcome to the penthouse ✨'},
 cafe:{name:'Cyber Café',cafe:true,floor:['#f3e2cf','#ead3b9'],line:'#d9bf9f',walls:['#ffe1cc','#fff0e3'],trim:'#d9a37f',sky:true,poster:['CAFÉ','#ff9a6b'],
  furni:[['counter',1,1,4,1],['table',3,4,1,1],['table',6,4,1,1],['table',3,7,1,1],['table',6,7,1,1],['plant',9,9,1,1],['plant',0,9,1,1]],greet:'grab a seat, coffee’s on me today (Y)'},
 arcade:{name:'The Arcade',floor:['#2b1d52','#33245f'],line:'#5a48a8',walls:['#3a2a6e','#46348a'],trim:CYAN,neon:true,poster:['BATTLE',CYAN],
  furni:[['cabinet',3,0,1,1],['cabinet',5,0,1,1],['cabinet',7,0,1,1],['cabinet',9,0,1,1],['ddr',0,1,1,2],['ddrpad',1,1,1,2,-1],['ddr',0,5,1,2],['ddrpad',1,5,1,2,-1],['table',4,3,1,1],['table',8,3,1,1],['table',6,5,1,1],['table',4,7,1,1],['table',8,7,1,1],['lavalamp',2,0,1,1]],greet:'loser buys snacks (8)'},
 study:{name:'The Study',floor:['#efe6fb','#e4d8f6'],line:'#cbb8ea',walls:['#d6c8f0','#e9e0fb'],trim:'#a58fd0',poster:['FOCUS','#5fc9d6'],study:true,
  furni:[['desk',1,2,1,1],['desk',4,2,1,1],['desk',7,2,1,1],['desk',1,6,1,1],['desk',4,6,1,1],['desk',7,6,1,1],['shelf',9,0,1,1],['plant',9,9,1,1],['plant',0,9,1,1],['lamp',9,5,1,1]],greet:'shh, round in progress :)'},
 spring:{name:'The Hot Spring',spring:true,floor:['#f2d78f','#ebcd7e'],line:'#d9b96a',walls:['#b8583f','#c96a48'],trim:'#7a3524',poster:['ONSEN','#7fd0f2'],
  furni:[['spring',2,2,5,4,-1],['cushion',3,7,1,1],['cushion',5,7,1,1],['buckets',8,1,1,1],['towels',0,3,1,1],['lantern',8,8,1,1],['bamboo',0,0,1,1],['bamboo',9,4,1,1],['stones',1,9,1,1]],greet:'the water’s so warm today'},
 club:{name:'The Club',club:true,floor:['#1e1433','#24183d'],line:'#3a2a66',walls:['#1a1030','#221640'],trim:'#ff5fd2',neon:true,poster:['CLUB','#ff5fd2'],
  furni:[['djbooth',3,0,4,2],['speaker',1,0,1,1],['speaker',8,0,1,1],['dancefloor',1,2,8,8,-1],['plant',9,9,1,1]],greet:'the drop is coming (8)'},
 plaza:{name:'The Plaza',noWalls:true,floor:['#dff5e8','#cdeedb'],line:'#b4dcc5',walls:['#d8f0ff','#e8f7ff'],trim:'#8fc7e6',sky:true,poster:['PLAZA','#5fcf6f'],
  furni:[['fountain',4,4,2,2],['bench',1,2,2,1],['bench',7,2,2,1],['streetlight',0,0,1,1],['streetlight',0,5,1,1],['streetlight',5,0,1,1],['plant',0,9,1,1],['plant',9,0,1,1],['plant',9,9,1,1]],greet:'hiii, first time in the plaza?'}};
// Frostfall's Ski Lodge (owner approved the look 2026-12-10). Reached over the footbridge on the map.
const FROST_ON=!/[?&]nofrostfall\b/.test(location.search)&&(/[?&]frostfall\b/.test(location.search)||(d=>d.getMonth()===11||(d.getMonth()===0&&d.getDate()<=6))(new Date())); /* Frostfall is open 1 December to 6 January */
if(FROST_ON)ROOMS.lodge={name:'Ski Lodge',lodge:true,wallH:2.2,floor:['#d9a46c','#cf9960'],line:'#b07a48',walls:['#9a5a36','#a8673f'],trim:'#5e3220',slab:['#7a4a6e','#a66a96'],
  rug:[2,3,5,4,'#c8414f','#b2364a','#8c2a3c'],furni:[['hearth',0,4,1,2],['cocoabar',2,0,4,1],['skirack',8,0,2,1],['plaidchair',2,3,1,1],['plaidchair',2,6,1,1],['cocoatable',4,4,1,1],['cocoatable',4,6,1,1],['pooltable',7,4,3,2],['sled',8,7,1,2],['plant',9,9,1,1]],counterFront:[[3,1],[4,1],[2,1],[5,1]],greet:'cocoa’s hot, grab a mug'};
// Frostfall's Sledding Hill (still for the owner, 2026-12-10): outdoors in the snow. A groomed run comes down the big hill in the back
// corner from a start gate; a rope tow hauls you back up. Pines, a snowman, lanterns and a sled rack round the edge.
// Frostfall's Trailhead Hut (still for the owner, 2026-12-10): a small pine hut by the bridge. The advent cabinet stands against
// the back wall; a trail map, scarves on hooks, a wood stove and sleds by the door.
if(FROST_ON)ROOMS.hut={name:'Trailhead Hut',hut:true,wallH:1.9,floor:['#c9935e','#bf8854'],line:'#a5713f',walls:['#c98a55','#d49862'],trim:'#6b3a22',slab:['#7a4a6e','#a66a96'],rug:[4,4,3,3,'#c8414f','#b2364a','#8c2a3c'],
 furni:[['advent',3,0,3,1],['stove',0,2,1,1],['mapboard',0,6,1,2],['sled',8,0,1,1],['sled',9,1,1,1],['bench',2,8,2,1],['bootmat',8,8,2,1],['plant',9,9,1,1]],greet:'door’s open, mind the snow'};
// art review only (?review=xmas, browser preview): every Christmas decor piece in the hut, so they can be seen together
if(FROST_ON&&q.get('review')==='xmas'&&q.get('room')==='hut')ROOMS.hut.furni.push(['d_minitree.decor',3,4,1,1],['d_snowglobe.decor',4,4,1,1],['d_presentpile.decor',5,4,1,1],['d_stockingshelf.decor',6,0,1,1],['d_candycanes.decor',3,6,1,1],['d_hotcocoa.decor',4,6,1,1],['d_woodsled.decor',5,6,1,1],['d_snowman.decor',6,6,1,1],['d_lightreindeer.decor',7,6,1,1],['d_wreath.decor',0,4,1,1],['d_gingerman.decor',2,6,1,1],['d_nutcracker.decor',2,4,1,1],['d_giftsack.decor',7,4,1,1]);
if(FROST_ON)ROOMS.hill={name:'Sledding Hill',hill:true,noWalls:true,floor:['#f6f8ff','#eaf0fb'],line:'#d3dcef',walls:['#dbe4f5','#e8eefa'],trim:'#9fb0d8',slab:['#7a6aa6','#a394d0'],
 furni:[['hillslope',0,0,5,5],['towhut',6,1,1,1],['pine',9,0,1,1],['pine',8,1,1,1],['pine',0,7,1,1],['pine',1,9,1,1],['pine',9,6,1,1],['snowman',7,7,1,1],['sled',7,9,1,1],['sled',8,9,1,1],['pine',4,9,1,1],['pine',9,8,1,1],['bench',9,3,1,2],['signpost',7,4,1,1]],greet:'last one down buys cocoa'};
// The Frozen Pond (owner, 2026-12-10: "a flowstate skating game, smooth buttery turns and you can skate with others in a public
// pond"). An outdoor rink ringed by a snowbank with fairy lights, lamp posts at the corners, pines and a lit tree. On the ice you
// skate rather than walk (frozen-pond.js); everyone in the room sees everyone else skate. It is a shared room of the public
// world, so it holds 10 skaters per server like every room.
if(FROST_ON)ROOMS.pond={name:'Frozen Pond',pond:true,size:22,view:12,noWalls:true,floor:['#f6f8ff','#eaf0fb'],line:'#d3dcef',walls:['#dbe4f5','#e8eefa'],trim:'#9fb0d8',slab:['#7a6aa6','#a394d0'],
 furni:[['pondice',1,1,20,20,-1],['pondlamp',0,0,1,1],['pondtree',3,3,1,1],['pondlamp',21,0,1,1],['pondlamp',0,21,1,1],['pondlamp',11,0,1,1],['pondlamp',0,11,1,1],['pondlamp',21,11,1,1],['pondlamp',11,21,1,1],['pine',4,0,1,1],['pine',8,0,1,1],['pine',15,0,1,1],['pine',18,0,1,1],['pine',0,4,1,1],['pine',0,8,1,1],['pine',0,15,1,1],['pine',0,18,1,1],['pine',21,18,1,1],['pine',18,21,1,1],['backsign',21,8,1,1]],greet:'skate with WASD or the arrow keys'};
// The Aurora Lookout (owner, 2026-12-10): the quiet top of the hill. Night sky, the northern lights, a telescope and benches.
// The lights follow how auroras look: curtains of fine vertical rays, pale green low down where they are brightest, a violet
// fringe at the lower edge, fading up into red at the top.
if(FROST_ON)ROOMS.lookout={name:'Aurora Lookout',lookout:true,noWalls:true,floor:['#c9d3f0','#bdc8ea'],line:'#a9b6de',walls:['#c9d3f0','#bdc8ea'],trim:'#7d8ac0',slab:['#3e3570','#5d4f9a'],
 furni:[['lookrail',0,0,10,10,-1],['telescope',4,2,1,1],['campfire',5,6,1,1],['logseatj',4,6,1,1],['logseatj',6,6,1,1],['logseat',5,7,1,1],['logseat',5,5,1,1],['pine',0,0,1,1],['pine',9,0,1,1],['pine',0,8,1,1],['pine',9,8,1,1],['pine',0,4,1,1],['lanternpost',2,2,1,1],['lanternpost',8,3,1,1],['backsign',8,9,1,1]],
 tileOf:(i,j)=>['#bcc6ea','#b4bfe6','#c2ccee','#b8c3e8'][(i*7+j*13)%4],floorFx:(i,j)=>lookGlow(i,j),greet:'sit by the fire and watch the sky'};
if(FROST_ON)ROOMS.hill.furni.push(['pondsign',5,7,1,1],['lookoutsign',2,6,1,1]); /* on open snow, nothing in front (owner 2026-12-10) */
let roomKey=ROOMS[q.get('room')]?q.get('room'):q.get('room')==='map'?'plaza':'rooftop',theme=ROOMS[roomKey],blocked=new Set(),room={};
const BUSY={home:1,rooftop:7,cafe:4,arcade:12,study:9,spring:6,club:27,plaza:23},busy=()=>SPACE?Object.fromEntries(Object.keys(ROOMS).map(k=>{const tag=k==='home'?'home:'+(spaceMe?.id||''):k;return [k,spacePeople.filter(p=>baseOf(p.room)===tag).length+(baseOf(roomTag())===tag?1:0)]})):Object.fromEntries(Object.keys(ROOMS).map(k=>[k,k===roomKey?guests.length+1:SOLO?0:BUSY[k]??5]));
function setBlocked(){blocked=new Set();for(const [kind,i,j,w,d,k] of theme.furni)if(k!==-1&&!(kind.startsWith('d_')&&DECOR[kind.slice(2)]?.flat))for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++)blocked.add(`${a},${b}`);if(XM&&roomKey!=='home')for(const [a,b] of XM.place(roomKey,XMK))blocked.add(`${a},${b}`) /* the Christmas tree and presents stand on the floor */}
// Zoom and pan (owner, 2026-10-29, audit C, like Habbo): the scroll wheel or a pinch zooms in whole pixel steps, dragging
// the room moves it, and a click without a drag still walks. The room starts as big as fits; pan resets in each new room.
let zoomStep=0,pan=[0,0];
let reviewSide=0; // width of the cosmetics review panel on the left: the room moves over so your Blip stays in view
function layoutRoom(){N=theme.size||10;if(theme.pond){BlipPond.setSize(N);BlipPond.setObstacles(theme.furni.filter(f=>f[0]==='pondtree').map(f=>({x:f[1],y:f[2],r:.9})))}const NV=theme.view||N,tray=document.body.classList.contains('decor-tray')?($('decor')?.offsetHeight||0)+28:64,L=Math.max(hole.left,reviewSide),iw=hole.right-L,ih=hole.bot-hole.top-tray,fit=Math.min(iw*.94/NV,ih*.96/(NV/2+1.5)),base=Math.max(1,Math.floor(fit/40*DPR)),P=Math.max(1,base+zoomStep)/DPR,TW=40*P,TH=20*P,wall=30*P,total=wall+N*TH,snap=v=>Math.round(v/P)*P;
 const px=Math.max(0,(N*TW-iw)/2+TW*2),py=Math.max(0,(total-ih)/2+TH*3);pan=[Math.max(-px,Math.min(px,pan[0])),Math.max(-py,Math.min(py,pan[1]))];
 room={P,TW,TH,wall,ox:snap((reviewSide?(L+hole.right)/2:hole.cx)+pan[0]),oy:snap(hole.top+Math.max(8,(ih-total)/2)+wall+pan[1])}}
function zoomBy(d){const before=room.P;zoomStep=Math.max(-2,Math.min(6,zoomStep+d));layoutRoom();if(room.P===before){zoomStep-=d;return}pan=[pan[0]*room.P/before,pan[1]*room.P/before];layoutRoom()}
const iso=(i,j)=>[room.ox+(i-j)*room.TW/2,room.oy+(i+j)*room.TH/2+room.TH/2];
const corner=(a,b)=>iso(a-.5,b-.5);
const toGrid=(x,y)=>{const a=(x-room.ox)/(room.TW/2),b=(y-room.oy-room.TH/2)/(room.TH/2);return [(a+b)/2,(b-a)/2]};
const ADMIN={fly:false,ghost:false,speed:1,size:1,flying:false}; /* owner-only powers (admin window); main.cjs refuses everyone but the owner, and these only touch your own Blip */
const free=(i,j)=>i>=0&&j>=0&&i<N&&j<N&&!blocked.has(`${Math.round(i)},${Math.round(j)}`);
function nearFree(i,j){if(free(i,j))return [i,j];for(let d=1;d<4;d++)for(let a=-d;a<=d;a++)for(let b=-d;b<=d;b++){if(Math.max(Math.abs(a),Math.abs(b))!==d)continue;if(free(i+a,j+b))return [i+a,j+b]}return freeSpot()}
function freeSpot(){for(let n=0;n<60;n++){const i=Math.floor(rr(0,N)),j=Math.floor(rr(0,N));if(free(i,j)&&![me,...ents].some(e=>e&&Math.round(e.ti)===i&&Math.round(e.tj)===j))return [i,j]}return [N-1,N-1]}
function box(i,j,w,d,h,top,left,right){const A=corner(i,j),B=corner(i+w,j),C=corner(i+w,j+d),D=corner(i,j+d),up=([x,y])=>[x,y-h];quad(D,C,up(C),up(D),left);quad(C,B,up(B),up(C),right);quad(up(A),up(B),up(C),up(D),top);
 g.strokeStyle='#2a10305c';g.lineWidth=room.P;g.lineJoin='miter';for(const f of [[D,C,up(C),up(D)],[C,B,up(B),up(C)],[up(A),up(B),up(C),up(D)]]){pathOf(f);g.stroke()}}
function tile(i,j,fill,stroke,speckle=true){const [x,y]=iso(i,j),hw=room.TW/2,hh=room.TH/2,P=room.P;g.beginPath();g.moveTo(x,y-hh);g.lineTo(x+hw,y);g.lineTo(x,y+hh);g.lineTo(x-hw,y);g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=P;g.stroke()}
 // pixel speckle texture, fixed per tile
 if(speckle){g.fillStyle=stroke||'#00000022';g.globalAlpha*=.55;for(let k=0;k<3;k++){const h=(i*73+j*151+k*37)%97,dx=((h%9)-4)*P*2,dy=(((h>>3)%5)-2)*P;g.fillRect(x+dx,y+dy,P,P)}g.globalAlpha/=.55}}
const FURNI={
 sofa:(i,j,w,d,t)=>{const {TH}=room;box(i,j,w,d,TH*.4,'#ff9fd8','#c4569a','#e07ab8');box(i,j,w,.3,TH*1,'#ffb3e2','#b84d8f','#d96aac')},
 beanbag:(i,j)=>{const [x,y]=iso(i,j);g.fillStyle='#9fd8ff';g.beginPath();g.ellipse(x,y-room.TH*.35,room.TW*.32,room.TH*.55,0,0,7);g.fill();g.fillStyle='#c9ecff';g.beginPath();g.ellipse(x-room.TW*.08,y-room.TH*.55,room.TW*.12,room.TH*.2,0,0,7);g.fill()},
 tv:(i,j,w,d,t)=>{box(i,j,1,1,room.TH*.9,'#4a4260','#2f2940','#3a3350');const [x,y]=iso(i,j);g.fillStyle=Math.floor(t/140)%9?'#59f0ff':'#ffffff';g.globalAlpha=.85;g.fillRect(x-room.TW*.2,y-room.TH*1.3,room.TW*.28,room.TH*.45);g.globalAlpha=1},
 plant:(i,j)=>{box(i+.2,j+.2,.6,.6,room.TH*.5,'#d98a5a','#a85f38','#c27448');const [x,y]=iso(i,j);g.fillStyle='#7be37b';for(let a=0;a<5;a++){g.beginPath();g.ellipse(x+Math.cos(a*1.3)*room.TW*.12,y-room.TH*1.15-Math.sin(a*1.7)*room.TH*.3,room.TW*.1,room.TH*.28,a,0,7);g.fill()}},
 lamp:(i,j,w,d,t)=>{const [x,y]=iso(i,j);g.fillStyle='#b49ad8';g.fillRect(x-1.5,y-room.TH*2.2,3,room.TH*2.1);g.fillStyle='#ffe58a';g.shadowColor='#ffe58a';g.shadowBlur=18;g.beginPath();g.ellipse(x,y-room.TH*2.3,room.TW*.2,room.TH*.32,0,0,7);g.fill();g.shadowBlur=0},
 table:(i,j)=>{box(i+.3,j+.3,.4,.4,room.TH*.6,'#c9935f','#8f6238','#a8794a');const [x,y]=iso(i,j);g.fillStyle='#e4b27f';g.beginPath();g.ellipse(x,y-room.TH*.62,room.TW*.38,room.TH*.38,0,0,7);g.fill();g.strokeStyle='#a8794a';g.stroke()},
 cabinet:(i,j,w,d,t)=>{box(i,j,1,.8,room.TH*1.8,'#6b4fd6','#3a2a8a','#4f3bb0');const [x,y]=iso(i,j);g.fillStyle=['#59f0ff','#ff8fd8','#ffe58a'][(i+Math.floor(t/600))%3];g.globalAlpha=.9;g.fillRect(x-room.TW*.05,y-room.TH*1.95,room.TW*.25,room.TH*.55);g.globalAlpha=1},
 bigtv:(i,j,w,d,t)=>{box(i,j,1,2,room.TH*2,'#2f2940','#1e1a2a','#2a2440');const [x,y]=iso(i,j+.5);g.save();g.fillStyle=CYAN;g.globalAlpha=.75+.25*Math.sin(t/200);g.fillRect(x-room.TW*.45,y-room.TH*2.6,room.TW*.5,room.TH*1);g.fillStyle='#120a2a';const P=room.P,bx=Math.round((x-room.TW*.2)/P)*P,by=Math.round((y-room.TH*2.5)/P)*P;[[3,0],[2,1],[1,2],[2,2],[3,2],[2,3],[1,4]].forEach(([u,v])=>g.fillRect(bx+u*P*2,by+v*P*2,P*2,P*2));g.restore()},
 fountain:(i,j,w,d,t)=>{box(i,j,2,2,room.TH*.35,'#e6eef2','#aab8c2','#c4d0d8');const [x,y]=iso(i+.5,j+.5);g.fillStyle='#7fd8f0';g.beginPath();g.ellipse(x,y-room.TH*.35,room.TW*.7,room.TH*.7,0,0,7);g.fill();
  g.fillStyle='#ffffff';for(let k=0;k<6;k++){const a=t/400+k;g.globalAlpha=.6;g.fillRect(x+Math.cos(a)*room.TW*.4,y-room.TH*.4+Math.sin(a)*room.TH*.3,3,2)}g.globalAlpha=1;g.fillStyle='#c4d0d8';g.fillRect(x-3,y-room.TH*1.4,6,room.TH);g.fillStyle='#bff3f6';g.beginPath();g.arc(x,y-room.TH*1.5,6+Math.sin(t/200)*1.5,0,7);g.fill()},
 bench:(i,j,w,d)=>{box(i,j,w,d,room.TH*.38,'#d9a36f','#9a6a3c','#b8834f')},
 desk:(i,j,w,d,t)=>{const {TH,TW}=room;box(i,j,1,1,TH*.75,'#d9c3f2','#9a7cc4','#b597dc');const [x,y]=iso(i,j);box(i+.3,j+.25,.4,.3,TH*.08,'#4a4260','#2f2940','#3a3350');
  g.fillStyle=Math.floor(t/900+i)%7?'#59f0ff':'#bff3f6';g.globalAlpha=.9;g.fillRect(x-TW*.12,y-TH*1.55,TW*.24,TH*.42);g.globalAlpha=1;g.fillStyle='#ffe58a';g.globalAlpha=.25;g.beginPath();g.ellipse(x+TW*.25,y-TH*.9,TW*.3,TH*.4,0,0,7);g.fill();g.globalAlpha=1},
 shelf:(i,j)=>{const {TH}=room;box(i,j,1,1,TH*2.6,'#c9935f','#8f6238','#a8794a');const [x,y]=iso(i,j);['#ff8fd8','#59f0ff','#ffe58a','#7be37b','#c9a8ff'].forEach((c,k)=>{g.fillStyle=c;g.fillRect(x-room.TW*.05+k*4,y-TH*(1.2+(k%2)*.9),3,TH*.55)})}};
// The Study (focus room): every desk has a seat in front of it; people focusing sit there with a timer over their head.
const seats=()=>theme.furni.filter(f=>f[0]==='desk'||f[0].startsWith('studydesk')).map(([k,i,j,w,d])=>k==='studydesk:left'?[i+1,j+Math.floor(d/2)]:k.startsWith('studydesk')?[i+Math.floor(w/2),j+1]:[i,j+1]); // the chair in front of each desk

// ---- People in the room (you + guests), emotes and Habbo-style chat.
const me={id:'me',name:'You',hue:0,me:true,i:4,j:8,ti:4,tj:8,dir:1,colour:'#ffa6dc'};
const ents=guests.map((p,k)=>({...p,i:0,j:0,ti:0,tj:0,dir:1,colour:NAME_COLOURS[k%NAME_COLOURS.length],next:performance.now()+rr(900,3000)}));
function placeEveryone(){setBlocked();const mid=(N-1)/2;let bestT=null,bd=1e9;for(let i=0;i<N;i++)for(let j=0;j<N;j++){if(!free(i,j))continue;const d=Math.hypot(i-mid,j-mid)-(i+j)*.01;if(d<bd){bd=d;bestT=[i,j]}}[me.i,me.j]=bestT||freeSpot();me.ti=me.i;me.tj=me.j; /* every room starts you in its middle (owner 2026-12-10) */if(myFocus.active&&!theme.study)stopFocus(false);
 serverFor();me.order=null;me.onSeat=null;me.sitAt=null;me.path=[];me.pathFor=null;for(const e of ents){e.onSeat=null;e.sitAt=null;e.path=[];e.pathFor=null}placeNpcs();flock.clear();decorating=false;placing=null;
 if(SPACE){ents.length=0;applyPeople(false);roomSince=performance.now();club.synced=false;club.asked=0;if(theme.club&&!leadingClub()){club.cur=null;club.queue=[];stopPlayer()}return}for(const [k,e] of ents.entries()){const [i,j]=freeSpot();e.i=e.ti=i;e.j=e.tj=j;e.emote=null;e.study=null;e.order=null;e.cup=theme.cafe&&k%2===0?pick(Object.keys(DRINKS)):null;
  // in The Study the guests are mid-session at their desks (preview timers), most of them focusing
  if(theme.study){const s=seats()[k];if(s){e.i=e.ti=s[0];e.j=e.tj=s[1];e.seat=s;e.study={mode:k===ents.length-1&&ents.length>2?'break':'focus',left:rr(4,22)*60000};if(e.study.mode==='focus')emote(e,'sit')}}}}
const glyphs=s=>s.replace(/\(Y\)/g,'\u{1F44D}').replace(/:D/g,'\u{1F604}').replace(/:\)/g,'\u{1F642}').replace(/\(L\)/g,'❤️').replace(/\(8\)/g,'\u{1F3B5}').replace(/;\)/g,'\u{1F609}');
// Chat bubbles, stacked per speaker (owner, 2026-11-03, chat concept B: "the text clouds above people also float away and
// gets confusing"). Each person keeps at most 3 bubbles right above their own head, newest at the bottom with a tail to
// them; the stack follows them as they walk. A bubble lasts 6 to 12 s (longer for longer lines), then fades. Stacks that
// would overlap slide apart sideways (up to 40 px each), and if they still overlap the older stack lifts above.
let bubbles=[];const BUBBLE_MAX=3;const waveImg=new Image();waveImg.src='game-art/ui-emotes.png';
const headOf=e=>{const [x,y]=iso(e.i,e.j);return [x,y-room.TW*.7-3]};
function say(e,text){const [x,head]=headOf(e),clean=glyphs(BlipWorldMessage.clean(text));
 const b={who:e.me?'You':e.name,ent:e,colour:e.colour,text:clean,ax:x,ay:head,x,y:head,ty:head,born:performance.now(),life:clamp((6000+60*clean.length)/12000,.5,1)*12000,sty:styOf(e)};
 bubbles.push(b);const mine=bubbles.filter(q=>q.ent===e);while(mine.length>BUBBLE_MAX){const old=mine.shift();bubbles.splice(bubbles.indexOf(old),1)}
 while(bubbles.length>15)bubbles.shift();logChat(e.me?'You':e.name,e.colour,glyphs(text));sfx.chat()}
function stackBubbles(){}
// The chat history (the 💬 button and the little Chat log under the room): every line said in a room, newest at the bottom, kept per room
// (the last CHAT_KEEP of each) so leaving and coming back finds it. Lines are never shortened: they wrap. Each list follows the newest line
// only while you are already reading it; once you scroll up, new lines wait below and a button takes you back (owner, 2026-11-05).
const CHAT_KEEP=300;let chatLines=[],chatSeq=0;
const roomLines=()=>{const tag=roomTag();return chatLines.filter(l=>l.room===tag)};
function logChat(who,colour,text){const room=roomTag();chatLines.push({who,colour,text,at:new Date(),room,seq:++chatSeq});
 let n=0;for(let i=chatLines.length-1;i>=0;i--)if(chatLines[i].room===room&&++n>CHAT_KEEP){chatLines.splice(i,1);break}
 if(!$('chatlog').hidden)paintChat();paintPeek(true)}
const nearBottom=el=>el.scrollHeight-el.scrollTop-el.clientHeight<28;
// One scrolling list (a "view") per place a log shows: it paints only what is new, keeps your place, and counts what you haven't seen.
function logView(list,jump,make){const v={room:null,seq:0,unseen:0};
 const label=()=>{if(!jump)return;jump.hidden=!v.unseen&&nearBottom(list);jump.textContent=v.unseen?`\u2193 ${v.unseen>99?'99+':v.unseen} new`:'\u2193 Latest'};
 list.addEventListener('scroll',()=>{if(nearBottom(list))v.unseen=0;label()},{passive:true});
 if(jump)jump.onclick=()=>{list.scrollTop=list.scrollHeight;v.unseen=0;label()};
 v.paint=(lines,{reset=false}={})=>{const tag=roomTag();
  if(reset||v.room!==tag||v.seq>(lines.at(-1)?.seq||0)||lines.length&&!list.childElementCount){v.room=tag;v.seq=0;v.unseen=0;list.replaceChildren(...lines.map(make));v.seq=lines.at(-1)?.seq||0;list.scrollTop=list.scrollHeight;label();return}
  const add=lines.filter(l=>l.seq>v.seq);if(!add.length)return;const follow=nearBottom(list);
  list.append(...add.map(make));v.seq=add.at(-1).seq;
  while(list.childElementCount>CHAT_KEEP){const first=list.firstElementChild,h=first.offsetHeight;first.remove();if(!follow)list.scrollTop=Math.max(0,list.scrollTop-h)}
  if(follow){list.scrollTop=list.scrollHeight;v.unseen=0}else v.unseen+=add.length;label()};
 return v}
const chatRow=(l,withTime)=>{const r=document.createElement('div'),n=document.createElement('b'),t=document.createElement('span');r.className=withTime?'cl-line':'cp-line';n.textContent=l.who+': ';n.style.color=l.colour||'#7ff6ff';t.textContent=l.text;
 if(withTime){const m=document.createElement('small');m.textContent=l.at.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});r.append(m,n,t)}else r.append(n,t);return r};
const chatView=logView($('cl-list'),$('cl-newest'),l=>chatRow(l,true)),peekView=logView($('cp-list'),$('cp-newest'),l=>chatRow(l,false));
// The chat log (chat concept C, docked bottom-left): the lines said here with coloured names, so nobody loses the thread when
// bubbles fade. It collapses to its header (with how many new lines) and stays hidden until someone says something here.
let peekOpen=null,peekNew=0; /* read on first use: readLS is defined further down */
function paintPeek(fresh){const box=$('chatpeek');if(!box)return;if(peekOpen===null)peekOpen=readLS('blipChatPeek')!==false;const lines=roomLines();box.hidden=!lines.length||state!=='room';if(box.hidden)return;
 if(fresh&&!peekOpen)peekNew++;$('cp-n').hidden=peekOpen||!peekNew;$('cp-n').textContent=peekNew>9?'9+':String(peekNew);
 $('cp-head').setAttribute('aria-expanded',String(peekOpen));$('cp-head').lastElementChild.textContent=peekOpen?'−':'+';$('cp-list').hidden=!peekOpen;
 if(peekOpen)peekView.paint(lines);
 try{placeHud()}catch{}}
function paintChat(){chatView.paint(roomLines())}
function stepBubbles(now,dt){bubbles=bubbles.filter(b=>now-b.born<b.life);if(!bubbles.length)return;
 const live=new Set([me,...ents]),groups=new Map();for(const b of bubbles){if(live.has(b.ent)){const [x,y]=headOf(b.ent);b.ax=x;b.ay=y}if(!groups.has(b.ent))groups.set(b.ent,[]);groups.get(b.ent).push(b)}
 // each stack: its box (centred over the head, kept inside the room) and its height
 const stacks=[...groups.values()].map(list=>{const sizes=list.map(b=>bubbleLayout(b)),w=Math.max(...sizes.map(s=>s.w)),h=sizes.reduce((a,s)=>a+s.h+6,0),ax=list[0].ax,ay=list[0].ay;
  return {list,sizes,w,h,ax,ay,cx:ax,lift:0,born:list[list.length-1].born}}).sort((a,b)=>a.ax-b.ax);
 for(let k=1;k<stacks.length;k++){const A=stacks[k-1],B=stacks[k],over=(A.cx+A.w/2+8)-(B.cx-B.w/2);if(over>0){const push=Math.min(40,over/2);A.cx-=push;B.cx+=push}}
 for(let k=0;k<stacks.length;k++)for(let m=0;m<stacks.length;m++){if(k===m)continue;const A=stacks[k],B=stacks[m];if(A.born>=B.born)continue; /* A is the older one: lift it if it still overlaps B */
  const xo=Math.min(A.cx+A.w/2,B.cx+B.w/2)-Math.max(A.cx-A.w/2,B.cx-B.w/2),aTop=A.ay-A.lift-A.h,aBot=A.ay-A.lift,bTop=B.ay-B.lift-B.h,bBot=B.ay-B.lift;
  if(xo>0&&aBot>bTop&&aTop<bBot)A.lift+=aBot-bTop+4}
 for(const S of stacks){let y=S.ay-S.lift;for(let n=S.list.length-1;n>=0;n--){const b=S.list[n];b.ty=y;b.tx=S.cx;b.tail=n===S.list.length-1;y-=S.sizes[n].h+6}}
 for(const b of bubbles){b.y=lerp(b.y,b.ty,clamp(dt/90));b.x=lerp(b.x,b.tx??b.ax,clamp(dt/90))}}
function bubbleLayout(b){const bs=BlipStyle.BUBBLES[b.sty?.b]||BlipStyle.BUBBLES.kit,font=bs.mono?'ui-monospace,Menlo,monospace':'-apple-system,system-ui,sans-serif',max=Math.max(60,Math.min(220,hole.right-hole.left-36));g.font=`700 12px ${font}`;const label=BlipWorldMessage.wrap(b.who+':',t=>g.measureText(t).width,max,1)[0],lw=g.measureText(label).width;g.font=`12px ${font}`;const lines=BlipWorldMessage.wrap(b.text,t=>g.measureText(t).width,max);return {label,lines,w:Math.max(50,lw,...lines.map(t=>g.measureText(t).width))+24,h:30+lines.length*16}}
function drawBubbles(){const base=g,useOver=!!(vframe&&!screenPop&&bubbles.length);
 if(useOver){OG.setTransform(1,0,0,1,0,0);OG.clearRect(0,0,ov.width,ov.height);OG.setTransform(DPR,0,0,DPR,0,0);g=OG;overUsed=true}
 else if(overUsed){OG.setTransform(1,0,0,1,0,0);OG.clearRect(0,0,ov.width,ov.height);OG.setTransform(DPR,0,0,DPR,0,0);overUsed=false}
 try{drawBubblesOn()}finally{g=base}}
function drawBubblesOn(){g.save();for(const b of bubbles){const {label,lines,w,h}=bubbleLayout(b);
 // The world kit (owner, 2026-10-29): a dark plum card with a 1-pixel ink edge, the speaker's name in their colour, and a
 // small tab pointing down toward them; NPC lines keep a pink edge.
 const x=Math.round(clamp(b.x-w/2,hole.left+8,hole.right-w-8)),y=Math.round(b.y-h),now=performance.now();g.globalAlpha=clamp((now-b.born)/150)*clamp((b.life-(now-b.born))/400)*clamp((b.y-hole.top)/40);
 const bs=BlipStyle.BUBBLES[b.sty?.b]||BlipStyle.BUBBLES.kit,kit=bs===BlipStyle.BUBBLES.kit,fr=kit?2:1;if(b.xs==='ginger')gingerBack(x,y,w,h);if(bs.glow){g.shadowColor=bs.glow;g.shadowBlur=8}g.fillStyle=bs.ink;g.fillRect(x-fr,y-fr,w+fr*2,h+fr*2);g.shadowBlur=0;g.fillStyle=bs.fill;g.fillRect(x,y,w,h);g.fillStyle=b.pink?'#ff7ac8':kit?(b.colour||'#fdb5e7'):bs.edge;g.fillRect(x,y+h-(kit?3:2),w,kit?3:2); /* U3 (approved 2026-12-09): 2-pixel ink frame, bottom edge in the speaker's colour */if(bs.stars){g.fillStyle='#ffe58a';for(let k=0;k<w;k+=17){const sy=y+3+((k*7)%(h-8));g.fillRect(x+k+((b.born|0)%9),sy,1,1)}}
 if(b.penny){const cx=x+w-2,cy=y-2;g.fillStyle=bs.ink;g.fillRect(cx-6,cy-4,12,8);g.fillRect(cx-4,cy-6,8,12);g.fillStyle='#d8922a';g.fillRect(cx-5,cy-3,10,6);g.fillRect(cx-3,cy-5,6,10);g.fillStyle='#ffd84a';g.fillRect(cx-4,cy-3,8,5);g.fillRect(cx-2,cy-4,4,7);g.fillStyle='#fff0a8';g.fillRect(cx-2,cy-3,2,2)} /* Penny Bubble (wish): a coin on the corner */
 if(b.xs)xmasBubble(b,x,y,w,h);
 if(b.tail){const tx=Math.round(clamp(b.ax,x+8,x+w-8));if(b.ay-b.y>14){g.fillStyle=b.colour||bs.edge;const top=y+h+4,bot=Math.round(b.ay-4),lx=Math.round(b.ax);g.globalAlpha*=.8;g.fillRect(tx-1,top,2,Math.max(0,Math.round((bot-top)/2)));g.fillRect(Math.min(tx,lx)-1,top+Math.round((bot-top)/2),Math.abs(lx-tx)+2,2);g.fillRect(lx-1,top+Math.round((bot-top)/2),2,Math.max(0,bot-top-Math.round((bot-top)/2)));g.globalAlpha/=.8} /* a lifted stack keeps a line down to its speaker */g.fillStyle=bs.ink;g.fillRect(tx-4,y+h+1,8,2);g.fillRect(tx-2,y+h+3,4,2);g.fillStyle=bs.fill;g.fillRect(tx-3,y+h,6,2);g.fillRect(tx-1,y+h+2,2,2)}
 g.font=`700 12px ${bs.mono?'ui-monospace,Menlo,monospace':'-apple-system,system-ui,sans-serif'}`;g.fillStyle=BlipStyle.nameColour(b.sty?.n,bs.fill==='#2a1d52'||bs.glow||bs.stars||bs.mono?(b.colour||'#7ff6ff'):bs.ink,reduced?0:now);g.fillText(label,x+12,y+17);g.font=`12px ${bs.mono?'ui-monospace,Menlo,monospace':'-apple-system,system-ui,sans-serif'}`;g.fillStyle=bs.text;lines.forEach((line,i)=>bubbleLine(line,x+12,y+33+i*16))}g.restore()}
// A wave in a bubble is the approved gold hand from the Emotes menu (A2), not the system emoji (owner set-aside bit, 2026-12-09).
function bubbleLine(line,x,y){const parts=line.split('\u{1F44B}');if(parts.length<2||!waveImg.naturalWidth){g.fillText(line,x,y);return}const hw=g.measureText('\u{1F44B}').width;
 parts.forEach((p,k)=>{if(p){g.fillText(p,x,y);x+=g.measureText(p).width}if(k<parts.length-1){const s=Math.max(1,Math.round(hw/15));g.save();g.imageSmoothingEnabled=false;g.drawImage(waveImg,10,13,60,64,Math.round(x+(hw-15*s)/2),Math.round(y-12*s),15*s,16*s);g.restore();x+=hw}})}
// Emotes (Habbo's wave / dance / sit). Moving cancels dance and sit.
function emote(e,kind){e.emote={kind,start:performance.now(),until:kind==='wave'?performance.now()+1800:Infinity}}

// ---- A shared Hang out: everyone in this space comes from presence. Remote people in your room become ents: they walk
// to the spot they picked, sit, emote and carry drinks as they do. Your own state goes out whenever it changes (checked
// every 200 ms); chat and Bumps go out as they happen. Everyone's own room (home) stays private.
let spacePeople=[],spaceMe=null,spaceFailed=false,spaceLabel='',lastTracked='',lastTrackAt=0,roomSince=0;const colourOf=new Map();
// Which room you're in, as the space knows it: a shared room, or someone's own room as 'home:<their id>' (yours, or the
// friend's you're visiting).
function roomTag(){return roomKey==='home'?'home:'+(clubhouse?.id||homeOwner?.id||spaceMe?.id||''):srv>1?roomKey+'~'+srv:roomKey}
// Servers (owner, 2026-10-18): each room holds 10 people per server. Arriving in a room you join the lowest-numbered
// server with space ('plaza', then 'plaza~2', ...). The same rule runs in the public Blip World and in private servers.
const CAP=10,baseOf=tag=>String(tag).replace(/~\d+$/,'');let srv=1,srvPicked=false;
function pickServer(k){if(spaceKind!=='world')return 1;const n=new Map();for(const p of spacePeople){if(baseOf(p.room)!==k)continue;const m=/~(\d+)$/.exec(p.room),i=m?+m[1]:1;n.set(i,(n.get(i)||0)+1)}for(let i=1;i<100;i++)if((n.get(i)||0)<CAP)return i;return 99}
// announce: say when someone walks in while you're in the room (not for everyone already there when you arrive).
function applyPeople(announce=true){if(!SPACE||!room.TW)return;const tag=roomTag(),here=spacePeople.filter(p=>p.room===tag);
 for(let k=ents.length-1;k>=0;k--)if(!here.some(p=>p.id===ents[k].id)){flock.dropOwner(ents[k].id);ents.splice(k,1)}
 for(const p of here){if(!colourOf.has(p.id))colourOf.set(p.id,NAME_COLOURS[colourOf.size%NAME_COLOURS.length]);let e=ents.find(x=>x.id===p.id);
  if(!e){const [i,j]=free(p.ti,p.tj)?[p.ti,p.tj]:freeSpot();e={id:p.id,remote:true,hue:0,i,j,ti:i,tj:j,dir:1,path:[],next:Infinity};ents.push(e);if(state==='room'&&announce){sfx.door();toast(`${p.name} came into ${theme.name}.`)}
   if(theme.bar&&bigScreen.now?.by==='You'&&bigScreen.now.video){window.worldWin.space.send('gif',{url:bigScreen.now.url,room:roomTag(),at:(bigScreen.now.at||0)+Math.round((Date.now()-bigScreen.now.started)/1000)}).catch(()=>{})}
   else if(theme.bar&&bigScreen.now?.by==='You'){const left=bigScreen.until-performance.now();if(left>1500)window.worldWin.space.send('gif',{url:bigScreen.now.url,room:roomTag(),left:Math.round(left)}).catch(()=>{})}
   if(theme.spring)flock.mine(duckMe()).forEach((d,k)=>setTimeout(()=>{if(flock.has(d.id))sendDuck({op:'add',id:d.id,seed:d.seed,age:Math.round(performance.now()-d.born)},p.id)},300+k*250));
   // the newcomer gets the queue too: each person re-sends only their own items, to that newcomer alone, a little apart
   if(theme.bar)bigScreen.queue.filter(x=>x.by==='You').forEach((x,k)=>setTimeout(()=>{if(bigScreen.queue.includes(x))window.worldWin.space.send('gif',{url:x.url,room:roomTag(),to:p.id}).catch(()=>{})},400+k*300))}
  Object.assign(e,{name:p.name,look:BlipLooks.accountLook(p.look,p.id),colour:colourOf.get(p.id),cup:p.cup,fx:Array.isArray(p.fx)?p.fx:[],sty:BlipStyle.clean(p.sty),bdg:BlipStyle.cleanBadges(p.bdg),fav:String(p.fav||''),dj:Math.max(0,Math.min(1e6,Number(p.dj)||0))});
  // The Study: their focus session or break as an end time; while focusing, their desk is taken.
  e.study=p.study?{mode:p.study.mode,ends:p.study.ends,left:p.study.ends-Date.now()}:null;e.seat=p.study?.mode==='focus'?[p.ti,p.tj]:null;
  const seat=p.seat&&seatList().find(s=>Math.abs(s.i-p.seat[0])<.01&&Math.abs(s.j-p.seat[1])<.01),on=e.onSeat||e.sitAt;
  if(e.order){} // their order plays out here (walk up, brew, cup); presence takes over again afterwards
  else if(seat){if(!on||Math.abs(on.i-seat.i)>.01||Math.abs(on.j-seat.j)>.01)goSit(e,seat)}
  // Their tile can be blocked on this side (a beanbag they stood beside, a seat): use the nearest free tile instead of
  // ignoring the move, which froze people in the Penthouse (playtest 2026-10-18).
  else{e.sitAt=null;const [ti,tj]=nearFree(p.ti,p.tj);if(e.ti!==ti||e.tj!==tj){e.ti=ti;e.tj=tj}}
  const cur=e.emote&&performance.now()<e.emote.until?e.emote.kind:null;
  if(p.emote&&p.emote!==cur&&!(seat&&p.emote==='sit'))emote(e,p.emote);else if(!p.emote&&cur&&cur!=='wave'&&!e.onSeat)e.emote=null}}
function deskClash(){if(!SPACE||!spaceMe||!myFocus.active||!myFocus.seat)return;const [a,b]=myFocus.seat,other=ents.find(e=>e.seat&&e.seat[0]===a&&e.seat[1]===b);if(!other||other.id>spaceMe.id)return;
 const next=freeDesks().filter(s=>s[0]!==a||s[1]!==b);if(!next.length)return;const s=next[Math.floor(Math.random()*next.length)];myFocus.seat=s;me.ti=s[0];me.tj=s[1];me.sitWhenThere=true;toast('Someone took that desk, so you moved to the next one.')}
function trackMe(now){if(!SPACE||!spaceMe||now-lastTrackAt<200)return;lastTrackAt=now;const seat=me.onSeat||me.sitAt,em=me.emote&&now<me.emote.until?me.emote.kind:null;
 if(roomKey==='club'){if(!clubSince)clubSince=Date.now()}else clubSince=0;
 const r5=x=>Math.round(x/5000)*5000,study=myFocus.active?{mode:'focus',ends:r5(Date.now()+Math.max(0,myFocus.remaining-(now-myFocus.at)))}:myBreakUntil>Date.now()?{mode:'break',ends:r5(myBreakUntil)}:null;
 const st={look:myLook,room:ADMIN.ghost?'ghost:admin':roomTag(),ti:Math.round(me.ti),tj:Math.round(me.tj),seat:seat?[seat.i,seat.j]:null,emote:em,cup:me.cup||null,study,bests:myBests(),since:clubSince,fx:[...myFx],sty:mySty,bdg:myBadges,fav:readLS('blipFavSong')||'',dj:myDJ().vibes||0,ver:q.get('ver')||'',pl:match&&match.state==='playing'?match.game||'latte':''},k=JSON.stringify(st);if(k===lastTracked)return;lastTracked=k;window.worldWin.space.track(st).catch(()=>{lastTracked=''})}
// What you say and Bumps reach everyone in the space (as well as showing here).
function sayAll(text){text=BlipWorldMessage.clean(text);if(!text)return;say(me,text);if(SPACE)window.worldWin.space.send('say',{room:roomTag(),text}).catch(e=>{if(/paused/.test(errText(e)))toast(errText(e))})}
if(SPACE){window.worldWin.space.onPeople(list=>{spacePeople=Array.isArray(list)?list:[];matchGone();if(!srvPicked&&spaceMe&&roomKey!=='home'){srv=pickServer(roomKey);srvPicked=true}applyPeople();if(theme.study)deskClash();paintFocusUi();if(!$('nav').hidden)paintNav()});
 window.worldWin.space.onEvent(v=>{const e=ents.find(x=>x.id===v.from);
  if(v.event==='friends')syncWorldFriends(v.friends);
  else if(v.event==='skate'){if(e&&v.room===roomTag())e.skSnap={x:v.x,y:v.y,vx:v.vx,vy:v.vy,h:v.h,flow:v.flow,at:performance.now()}}
  else if(v.event==='say'&&e&&v.room===roomTag())say(e,v.text);
  else if(v.event==='bump'){me.shake=performance.now()+450;sfx.bump();toast(`${e?.name||spacePeople.find(p=>p.id===v.from)?.name||'Someone'} bumped you!`)}
  else if(typeof v.event==='string'&&v.event.startsWith('club'))clubEvent(v);
  else if(v.event==='order')orderEvent(v);
  else if(v.event==='duck')duckEvent(v);
  else if(v.event==='spectate')specEvent(v);
  else if(v.event==='screen-vote'&&v.room===roomTag())skipVote(String(v.url),String(v.from));
  else if(v.event==='gif'&&v.room===roomTag()&&videoOf(v.url)){queueVideo(videoOf(v.url),e?.name||spacePeople.find(p=>p.id===v.from)?.name||'Someone',Number(v.at)||0)}
  else if(v.event==='gif'&&v.room===roomTag()&&!gifUrl(v.url)){const by=e?.name||spacePeople.find(p=>p.id===v.from)?.name||'Someone',at=Number(v.at)||0;videoFromLink(v.url).then(x=>queueVideo(x,by,at)).catch(()=>{})}
  else if(v.event==='gif'&&v.room===roomTag()){const u=gifUrl(v.url);if(u)queueGif(u,e?.name||spacePeople.find(p=>p.id===v.from)?.name||'Someone',Number(v.left)||0)}
  else if(v.event==='room-ask'||v.event==='room-layout')roomEvent(v);
  else if(v.event==='match')matchEvent(v);
  else if(v.event==='room-invite'){if(!v.here)invitedTo.set(v.from,{name:v.name||'A friend'});showInvite(v.from,v.name||'A friend',!!v.elsewhere,!!v.here);if(v.go)$('invite-go').click()}
  else if(v.event==='go-space'){const to=String(v.to);moveServer(to).then(ok=>{if(!ok)return;if(v.note)toast(String(v.note));else if(to.startsWith('hangout:'))toast('You’re in the hang out. Everyone in the chat has been invited.');if(ROOMS[v.room])setTimeout(()=>{if(state==='room')goRoom(v.room)},700)})} /* Join from the Friends list lands in their room */
  else if(v.event==='hangout-invite'){showHangoutInvite(v.from,v.name||'A friend',v.where||'');if(v.go)$('invite-go').click()}
  else if(v.event==='follow')followTo(v.from,v.name||'your friend');
  else if(v.event==='room-go'){invitedTo.set(v.from,{name:v.name||'A friend'});visitRoom(v.from,v.name||'A friend')}
  else if(v.event==='room-uninvite'){invitedTo.delete(v.from);if(homeOwner?.id===v.from)leaveRoom(`${v.name||'They'} cancelled your room invite.`)}
  else if(v.event==='room-kick'){if(homeOwner?.id===v.from)leaveRoom(`That room is invite-only.`)}
  else if(v.event==='join-ask')showAsk(v.from,v.name||'A friend');
  else if(v.event==='join-code'){toast(`${v.name||'Your friend'} let you in.`);moveServer('code:'+v.code)}
  else if(v.event==='server-kick'){toast('The host closed the server or removed you.');moveServer('public')}
  else if(v.event==='host-left'){const host=v.from,name=v.name||'The host';toast(`${name} left. This world closes in 2 minutes.`);clearTimeout(hostLeftTimer);hostLeftTimer=setTimeout(()=>{if(serverHost===host&&spaceKind==='joined')moveServer('public').then(ok=>{if(ok)setTimeout(()=>{if(state==='room')goRoom('plaza')},700)})},120000)}
  else if(v.event==='score'&&v.room===roomTag()&&GAME_NAMES[v.game]){const who=e?.name||spacePeople.find(p=>p.id===v.from)?.name||'Someone';toast(`${who} ${v.best?'set a new best':'scored'}: ${v.score} in ${GAME_NAMES[v.game]}`)}});
 joinSpace()}
function joinSpace(){return window.worldWin.space.join().then(r=>{spaceMe=r?.me||null;
 // no look saved on this computer: use the profile's, rather than sending everyone the classic Blip
 {let stored=null;try{stored=localStorage.getItem('blipLook')}catch{}if((!stored||BlipLooks.valid(stored)==='blip')&&spaceMe?.look&&BlipLooks.valid(spaceMe.look)!=='blip'){ /* the account's own Blip wins over a stale default (friend report 2026-11-02) */myLook=BlipLooks.valid(spaceMe.look);lastTracked=''}}spaceFailed=!spaceMe;spaceLabel=r?.label||'';window.worldWin.space.servers?.().then(v=>{if(v){spaceKind=v.kind;serverHost=v.host;if(v.friends)myFriends=new Set(v.friends.map(f=>f.id))}}).catch(()=>{});},()=>{spaceFailed=true})}
// Switching server: 'public', 'mine' (your private server) or a friend's id. Everyone from the old server leaves the room.
var hostLeftTimer=0,myFriends=new Set();
async function moveServer(to,{keepMap=false}={}){if(!SPACE||switching)return false;
 if(to==='mine'&&spaceKind==='joined'&&!confirm(`Leave ${spaceLabel||'this world'} and open your own?`))return false; /* one world at a time */
 if(!keepMap)closePanels();try{const r=await window.worldWin.space.move(to);clearTimeout(hostLeftTimer);spacePeople=[];srv=1;srvPicked=false;passes.clear();seenGuest.clear();if(!String(to).startsWith('invite:'))invitedTo.clear();if(roomKey==='home'&&homeOwner)leaveRoom('');applyPeople();await joinSpace();spaceLabel=r?.label||spaceLabel;
 spaceKind=r?.kind||(to==='public'?'public':to==='mine'?'mine':'joined');toast(to==='mine'&&r?.code?`Your world is open. Friends can join from their Friends list (code ${r.code}).`:`You're in ${spaceLabel}.`);return true}
 catch(e){const m=errText(e);if(m==='ask'&&String(to).startsWith('friend:')){const id=String(to).slice(7);window.worldWin.space.askJoin(id).then(()=>toast('Their world is ask-first: I asked them to let you in.'),x=>toast(errText(x)))}else toast(m);return false}}
if(window.blipWorldPreview){blipWorldPreview.people=()=>[me,...ents];blipWorldPreview.quiet=()=>{bubbles=[];say=()=>{}};blipWorldPreview.skip=()=>{if(club.cur)club.cur.ms=0};blipWorldPreview.tap=(i,j)=>{const [x,y]=iso(i,j);cv.dispatchEvent(new MouseEvent('click',{clientX:x,clientY:roomY(y)+(reduced?0:Math.sin(performance.now()/1600)*2)}))}} // browser preview only: inspect who's where

// ---- The Café: Ember runs the counter. Order a drink (☕ or click the counter) and your Blip walks up, waits while it
// brews, then carries it around, into other rooms too. Guests wander up for refills, and you can treat a friend from
// their card.
const DRINKS={latte:{name:'Blip latte',note:'oat milk, heart art',cup:'#ffffff',fill:'#c98a5a'},matcha:{name:'Matcha latte',note:'whisked, very green',cup:'#ffffff',fill:'#8fd16a'},
 cocoa:{name:'Cocoa',note:'tiny marshmallows',cup:'#ff9fd8',fill:'#7a4a32'},boba:{name:'Taro boba',note:'extra pearls',cup:'#efe6ff',fill:'#c9a8ff',boba:true}};
const barista={name:'Ember',i:1.5,j:0,colour:'#ffb38a'},COUNTER_FRONT=[[2,2],[3,2],[1,2],[4,2]],pick=a=>a[Math.floor(Math.random()*a.length)];
function order(e,drink,by){if(!theme.cafe)return;const spot=COUNTER_FRONT.find(([i,j])=>![me,...ents].some(o=>o!==e&&Math.round(o.ti)===i&&Math.round(o.tj)===j))||COUNTER_FRONT[0];
 e.ti=spot[0];e.tj=spot[1];e.emote=null;e.order={drink,by,stage:'walk'}}
function stepCafe(now){if(!theme.cafe)return;
 for(const e of [me,...ents]){const o=e.order;if(!o)continue;
  if(o.stage==='walk'&&Math.hypot(e.ti-e.i,e.tj-e.j)<.03){o.stage='brew';o.until=now+2000;e.dir=-1;say(barista,`one ${DRINKS[o.drink].name.toLowerCase()} for ${e.me?'you':e.name}, coming up`);sfx.brew()}
  else if(o.stage==='brew'&&now>o.until){e.cup=o.drink;e.order=null;sfx.ding();
   if(e.me)say(barista,pick(['here you go ✨','careful, it’s hot','enjoy (L)']));else if(!e.remote)setTimeout(()=>say(e,o.by?`thank youuu ${o.by} (L)`:pick(['☕ thx Ember','ahh, needed this','refill achieved :D'])),500)}}}
const brewingNow=()=>[me,...ents].some(e=>e.order?.stage==='brew');
// a pixel cup in your Blip's hand, with steam (or a straw for boba); it lifts for a sip now and then
function drawCup(e,x,y,w,t){const d=DRINKS[e.cup],P=room.P,side=e.dir<0?-1:1,sip=!reduced&&((t/1000+e.i*3)%8)<.45?2*P:0,cx=Math.round((x+side*w*.44)/P)*P,top=Math.round((y-w*.46)/P)*P-sip,px=(a,b,c)=>{g.fillStyle=c;g.fillRect(cx+a*P,top+b*P,P,P)},O='#3b2a5c';
 const H=d.boba?7:5,sleeve=d.cup==='#ffffff'?'#c98a5a':'#ffffff';
 for(let a=-2;a<=2;a++){px(a,-1,O);px(a,H,O);px(a,0,d.boba?'#ffffffd0':d.fill)}for(let b=0;b<H;b++){px(-3,b,O);px(3,b,O)}
 for(let b=1;b<H;b++)for(let a=-2;a<=2;a++)px(a,b,b===2||b===3?sleeve:d.cup);px(-2,1,'#ffffffaa');
 if(d.boba){for(let a=-2;a<=2;a++){px(a,2,d.fill);px(a,3,d.fill)}px(-1,5,O);px(1,6,O);px(0,5,O);px(-2,6,O);for(let b=-4;b<-1;b++)px(1,b,'#ff8fd8');px(2,-4,'#ff8fd8')}
 else{const hx=side>0?3:-3,s=side>0?1:-1;px(hx+s,1,O);px(hx+2*s,2,O);px(hx+2*s,3,O);px(hx+s,4,O);
  if(!reduced)for(let k=0;k<2;k++){const f=((t/800+k*.5+e.i)%1);g.globalAlpha=(1-f)*.75;px(-1+k*2,-2-Math.floor(f*4),'#ffffff');g.globalAlpha=1}}}
FURNI.barista=(i,j,w,d,t)=>{const P=room.P,[x0,y0]=iso(i+.5,j),hop=brewingNow()&&!reduced?Math.round(Math.abs(Math.sin(t/140))*room.TH*.18/P)*P:0;
 drawBlip(sprite('ember'),Math.round(x0/P)*P,Math.round((y0-room.TH*.75)/P)*P-hop,30*P,{flip:true})};
FURNI.counter=(i,j,w,d,t)=>{const {TH,P}=room,h=TH*.85;box(i,j,w,d,h,'#f0d2b2','#a8794a','#c9935f');
 // a pastry case at the front, cups waiting at the left and the espresso machine on the right
 g.save();g.translate(0,-h);box(i+.15,j+.2,1.2,.6,TH*.45,'#e6fbff99','#bfe8f088','#d6f5fa88');const [ca,cb]=iso(i+.25,j);['#ff9fd8','#ffe58a','#c98a5a'].forEach((c,k)=>{g.fillStyle=c;g.fillRect(Math.round((ca-room.TW*.22+k*room.TW*.18)/P)*P,Math.round((cb-TH*.18)/P)*P,3*P,2*P)});
 for(let k=0;k<3;k++)box(i+1.6+k*.28,j+.4,.18,.18,TH*.22,'#ffffff','#d9c3b0','#efe2d6');
 // espresso machine: coral body, steel top with cups warming on it, two spouts and a blinking ready light
 const mi=i+w-1,mh=TH*.7;box(mi,j+.15,.8,.6,mh,'#ff9a8b','#c4564a','#e0786a');g.save();g.translate(0,-mh);box(mi,j+.15,.8,.6,TH*.12,'#eef3f6','#a8b6c0','#c8d3da');box(mi+.15,j+.25,.2,.2,TH*.25,'#ffffff','#d9c3b0','#efe2d6');box(mi+.45,j+.25,.2,.2,TH*.25,'#ffffff','#d9c3b0','#efe2d6');g.restore();
 const [mx,my]=iso(mi-.1,j+.25),sx=x=>Math.round(x/P)*P,O='#3b2a5c';g.fillStyle='#e6eef2';g.fillRect(sx(mx-6*P),sx(my-mh*.62),8*P,2*P);g.fillStyle=O;g.fillRect(sx(mx-5*P),sx(my-mh*.62)+2*P,P,2*P);g.fillRect(sx(mx),sx(my-mh*.62)+2*P,P,2*P);
 g.fillStyle='#ffffff';g.fillRect(sx(mx-6*P),sx(my-mh*.3),3*P,2*P);g.fillStyle=brewingNow()?(Math.floor(t/250)%2?'#59f0ff':'#ffffff'):'#7be37b';g.fillRect(sx(mx+3*P),sx(my-mh*.85),P,P);
 const puffs=brewingNow()?6:2;if(!reduced)for(let k=0;k<puffs;k++){const f=(t/900+k/puffs)%1;g.globalAlpha=(1-f)*.8;g.fillStyle='#ffffff';g.fillRect(sx(mx+Math.sin(f*6+k)*room.TW*.08),sx(my-mh-TH*.5-f*TH*1.6),2*P,2*P)}g.globalAlpha=1;g.restore()};
// the menu board on the wall behind the counter
function drawCafeWall(wp){const {P}=room,wall=room.wall;quad(wp(.1,wall*.42),wp(.44,wall*.42),wp(.44,wall*.9),wp(.1,wall*.9),'#c9935f');quad(wp(.11,wall*.45),wp(.43,wall*.45),wp(.43,wall*.87),wp(.11,wall*.87),'#3a2e3a');
 Object.values(DRINKS).forEach((d,k)=>{const [x,y]=wp(.14,wall*(.8-k*.09));g.fillStyle=d.fill;g.fillRect(Math.round(x/P)*P,Math.round(y/P)*P,2*P,2*P);g.fillStyle='#f4ead8';const [x2,y2]=wp(.18,wall*(.8-k*.09));const [x3,y3]=wp(.18+(.12+k%2*.05),wall*(.8-k*.09));
  g.save();g.globalAlpha=.85;g.strokeStyle='#f4ead8';g.lineWidth=P;g.beginPath();g.moveTo(x2,y2+P);g.lineTo(x3,y3+P);g.stroke();g.restore()})}
function paintMenu(){$('menu-list').replaceChildren(...Object.entries(DRINKS).map(([k,d])=>{const b=document.createElement('button');b.type='button';b.className='nav-room';const n=document.createElement('span');n.textContent=d.name;const c=document.createElement('small');c.textContent=d.note;b.append(n,c);
 b.onclick=()=>{order(me,k);closePanels()};return b}))}
// Café and Penthouse bar orders in a shared Hang out: someone ordering for themselves plays out on everyone's screen
// (they walk up, the barista brews, they get the cup); a treat is announced to the room and lands in the friend's hand
// where they stand.
function orderEvent(v){if(!(theme.cafe||theme.bar||theme.lodge)||v.room!==roomKey||!DRINKS[v.drink])return;const from=ents.find(e=>e.id===v.from),fromName=from?.name||spacePeople.find(p=>p.id===v.from)?.name||'Someone';
 if(v.for===v.from){if(from&&!from.order)order(from,v.drink);return}
 const toMe=!!spaceMe&&v.for===spaceMe.id,to=toMe?me:ents.find(e=>e.id===v.for);if(!to)return;
 say(barista,`one ${DRINKS[v.drink].name.toLowerCase()} for ${toMe?'you':to.name}, from ${fromName}`);sfx.brew();
 if(toMe)setTimeout(()=>{me.cup=v.drink;sfx.ding();toast(`${fromName} treated you to a ${DRINKS[v.drink].name.toLowerCase()} ☕`);sayAll(`thank youuu ${fromName} (L)`)},2000)}
function openMenu(){closePanels();paintMenu();$('menu').hidden=false;$('btn-coffee').setAttribute('aria-expanded','true')}

// ---- The Club: one song for the whole room. Anyone can share the song they're playing in Spotify; when it's up, every
// listener's own Spotify plays it (with Blip Online; for now only your own shares are real). The guests' demo songs
// are little chiptunes the room makes itself, so the club is never silent. DJ Volt hosts.
const dj={name:'DJ Volt',i:4.5,j:0,colour:'#ffe58a'};
const DEMO=[{title:'Pixel Hearts',artist:'Low Battery',seed:1,bpm:118},{title:'Sprout Season',artist:'Tiny Garden',seed:2,bpm:124},{title:'Night Bus Home',artist:'The Static',seed:3,bpm:108},{title:'Bubble Pop',artist:'Peep Show',seed:4,bpm:128}];
let club={queue:[],cur:null,start:0,listen:true,demo:0,synced:false,asked:0};
// The Club's beat. While the real sound is being read, BlipBeat finds the tempo and phase of the kicks and this follows them (looking ahead by clubLead ms, because the sound is
// measured a moment after it was played); with no live sound it falls back to the old fixed clock (the song's assumed tempo counted from its start).
const beatTrack=BlipClubBeat.create();
let clubLead=(()=>{try{const v=Number(localStorage.getItem('blipClubLead'));return localStorage.getItem('blipClubLead')!==null&&v>=0&&v<=250?v:80}catch{return 80}})();
const clubBeatClock=now=>club.cur?(now-club.start)/(60000/(club.cur.bpm||120)):now/500;
const clubBeat=now=>beatTrack.locked(now)?beatTrack.beat(now+clubLead):clubBeatClock(now);
const clubBpm=()=>beatTrack.locked(performance.now())?beatTrack.bpm():club.cur?.bpm||120;
// The Club's default song (owner, 2026-10-31): when nobody has queued anything the room plays its own hardcore techno, made
// in the browser like the other chiptunes, so it needs no Spotify or any other account.
const TECHNO={title:'Concrete Heart',artist:'Hardware Failure',seed:7,bpm:174,style:'hardcore',ms:96000};
function demoFrom(k){const g=SPACE?null:ents[k%Math.max(1,ents.length)];club.demo++;const by=g?g.name:dj.name;
 // The default tracks alternate (club-sync.js MIXES); if a player failed lately (offline, blocked), the Club's own chiptune stands in for half an hour.
 if(club.mixOff>performance.now())return {...TECHNO,id:'demo'+club.demo+'-'+Math.floor(Math.random()*1e6),by};
 club.mixN=club.mixN==null?0:club.mixN+1;const m=ClubSync.mixFor(club.mixN);
 return {title:m.title,artist:m.artist,seed:7,bpm:124,ms:ClubSync.MIX_SEG_MS,src:{kind:'youtube',id:m.id},id:'mix'+club.mixN+'-'+Math.floor(Math.random()*1e6),by}}
const songId=()=>'u'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
function nextTrack(now){const was=club.cur;club.cur=club.queue.shift()||demoFrom(club.demo);if(club.cur?.by==='You'){const d=myDJ();d.songs=(d.songs||0)+1;writeLS('blipDJ',d);lastTracked=''}if(!SPACE&&club.cur)setTimeout(()=>{for(const e of ents)if(Math.random()<.5&&club.cur)clubVibe(club.cur.id,e.id)},2500+Math.random()*4000);club.start=now;while(club.queue.length<2)club.queue.push(demoFrom(club.demo));playCurrent(0);if(SPACE)broadcastClub()}
// Starts the current song here: DJ Volt announces it, your Spotify plays it (at the room's position when you arrive late),
// YouTube / SoundCloud play in the hidden player, and the room's own chiptune lines up with the song's start.
function playCurrent(late){say(dj,`next up: ${club.cur.title}, from ${club.cur.by==='You'?'you':club.cur.by} (8)`);clubSkips.clear();
 // The person whose song is on takes the DJ booth, even from another seat, and steps down when the next one isn't theirs
 // (owner, 2026-10-19). Everyone else sees it through your seat, like any other seat.
 if(theme.club){const deck=seatList().find(x=>x.dj);if(club.cur.by==='You'){if(deck&&!me.onSeat?.dj){me.path=[];me.sitAt=deck;me.autoDeck=true;sitNow(me)}} /* straight into the booth (owner, 2026-10-28: "the user whos tune it is becomes the dj") */else if(me.onSeat?.dj||me.sitAt?.dj){me.sitAt=null;const spot=[[4,4],[5,4],[4,5],[5,5],[3,4],[6,5]].find(([i,j])=>free(i,j))||freeSpot();me.ti=spot[0];me.tj=spot[1]}}
 paintQueue();nextNote=0;
 if(club.cur.uri&&club.listen&&window.worldWin?.music)window.worldWin.music('playtrack',club.cur.uri).then(()=>{if(late>2500)setTimeout(()=>window.worldWin.music('seek',late/1000).catch(()=>{}),700)}).catch(e=>toast(e.message));if(club.cur.src)startPlayer(club.cur);else stopPlayer()}
// The map covers the whole screen, so leaving the Club by the map felt like leaving it while its song played on until you picked a place
// (owner 2026-12-10: "music kept playing when i left the club"): the Club is quiet while the map is open, and back at the room's spot if you return.
function stepClub(now){if(!theme.club||MAP.open){if(player)stopPlayer();if(!theme.club)return}else if(!player&&club.cur?.src&&state==='room'&&!switching)startPlayer(club.cur);
 if(SPACE&&club.cur&&leadingClub()&&ClubSync.heartbeatDue(clubBeatAt,now,spacePeople.some(p=>p.room==='club')))broadcastClub();
 // In a shared Hang out only the person running The Club moves the queue on; everyone else asks for the state until it
 // arrives (and again if a song overruns, in case the runner left).
 // After entering, give the others' presence a moment to arrive before deciding who runs it.
 if(SPACE&&!spaceFailed&&performance.now()-roomSince<1500)return;
 if(SPACE&&!leadingClub()){const late=club.synced&&club.cur&&now>club.start+club.cur.ms+5000;if((!club.synced||late)&&now-club.asked>2500){club.asked=now;window.worldWin.space.send('club-sync',{}).catch(()=>{})}
  if(club.synced&&club.cur?.src&&!player)startPlayer(club.cur);return}
 if(club.cur?.src&&!player)startPlayer(club.cur);if(!club.cur||now>club.start+club.cur.ms)nextTrack(now)}
// ---- The Penthouse big screen (owner, 2026-10-18): anyone can queue a silly GIF; each plays for 15 seconds for everyone
// in the room (in a shared Hang out the link goes to the others too). Only Giphy, Tenor and Imgur GIF links; a Giphy page
// link becomes its GIF. The image plays off-screen (#gif-slot) so it keeps animating, and the screen draws its frames.
const GIF_MS=15000,bigScreen={now:null,queue:[],until:0};
// With nothing queued, the Penthouse screen idles like an old DVD player: a "blip" logo drifts and bounces, changing
// colour on every bounce, but always turns back a little short of the edges, so it never quite touches one.
const IDLE_COLS=['#59f0ff','#ff5fd2','#ffe58a','#7be37b','#a78bfa','#ff9f5a'];
function idleScreen(b,t){const TL=ptL(b,.04,.94),TR=ptL(b,.96,.94),BL=ptL(b,.04,.06),sw=Math.hypot(TR[0]-TL[0],TR[1]-TL[1]),sh=Math.hypot(BL[0]-TL[0],BL[1]-TL[1]);
 g.save();g.transform((TR[0]-TL[0])/sw,(TR[1]-TL[1])/sw,(BL[0]-TL[0])/sh,(BL[1]-TL[1])/sh,TL[0],TL[1]);g.fillStyle='#05030c';g.fillRect(0,0,sw,sh);
 const lw=sw*.34,lh=lw*.5,gap=Math.max(room.P*2,sh*.08),rx=sw-lw-gap*2,ry=sh-lh-gap*2,bounce=(p,r)=>{const f=p%2;return gap+(f<1?f:2-f)*r};
 const px=t/9000,py=t/6300,x=bounce(px,rx),y=bounce(py,ry),col=IDLE_COLS[(Math.floor(px)+Math.floor(py))%IDLE_COLS.length];
 g.fillStyle=col;g.font=`900 ${Math.round(lh*.62)}px ui-rounded,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='alphabetic';g.fillText('blip',x+lw/2,y+lh*.6);
 g.beginPath();g.ellipse(x+lw/2,y+lh*.82,lw*.42,lh*.15,0,0,Math.PI*2);g.fill();g.fillStyle='#05030c';g.font=`800 ${Math.round(lh*.2)}px ui-rounded,system-ui,sans-serif`;g.textBaseline='middle';g.fillText('world',x+lw/2,y+lh*.83);
 g.restore()}
function gifUrl(raw){let u;try{u=new URL(String(raw).trim())}catch{return null}if(u.protocol!=='https:')return null;const h=u.hostname.toLowerCase();
 const page=/^(?:www\.)?giphy\.com$/.test(h)&&u.pathname.match(/^\/(?:gifs|stickers)\/(?:[\w-]*-)?([A-Za-z0-9]{6,})\/?$/);if(page)return `https://i.giphy.com/${page[1]}.gif`;
 const ok=(/^(?:media\d?|i)\.giphy\.com$/.test(h)&&/\.(gif|webp)$/i.test(u.pathname))||(h==='media.tenor.com'&&/\.gif$/i.test(u.pathname))||(h==='i.imgur.com'&&/\.gif$/i.test(u.pathname));
 return ok&&/^[A-Za-z0-9_\-\/.]{1,200}$/.test(u.pathname)?u.origin+u.pathname:null}
// left: ms still to play when someone re-sends the current GIF to a person who just walked in (it plays first).
function queueGif(url,by,left=0){if(bigScreen.queue.length>=8)return false;const item={url,by,img:null,left:Math.max(0,Math.min(GIF_MS,left))};if(left){if(bigScreen.now?.url===url)return true;bigScreen.queue.unshift(item);bigScreen.until=0}else{if(bigScreen.now&&sameItem(bigScreen.now,url,by)||bigScreen.queue.some(x=>sameItem(x,url,by)))return true;bigScreen.queue.push(item)}paintGifs();return true}
// Animated GIFs: Chromium pauses an <img> it can't see, so the frames are decoded with ImageDecoder and drawn on time
// (2026-10-18: GIFs showed a still image). Falls back to a tiny on-screen <img> where ImageDecoder isn't available.
async function gifDecoder(item){try{if(!('ImageDecoder' in window))return;const r=await fetch(item.url,{mode:'cors'});if(!r.ok)return;const type=(r.headers.get('content-type')||'image/gif').split(';')[0];if(!await ImageDecoder.isTypeSupported(type))return;
 const dec=new ImageDecoder({data:r.body,type});await dec.completed;if(bigScreen.now!==item){dec.close();return}item.dec=dec;item.count=dec.tracks.selectedTrack.frameCount||1;item.idx=0;item.nextAt=0}catch{}}
function stepGifFrame(now){const it=bigScreen.now;if(!it?.dec||it.busy||now<it.nextAt)return;it.busy=true;it.dec.decode({frameIndex:it.idx}).then(({image})=>{if(bigScreen.now!==it){image.close();return}it.frame?.close();it.frame=image;it.nextAt=performance.now()+Math.max(20,(image.duration||100000)/1000);it.idx=(it.idx+1)%it.count}).catch(()=>{it.dec=null}).finally(()=>{it.busy=false})}
function endGif(it){try{it?.frame?.close();it?.dec?.close()}catch{}}
function stepScreen(now){if(screenPop)popFrame();if(!theme.bar){if(vframe)stopVideo();return}stepGifFrame(now);const cur=bigScreen.now;if(cur?.video&&!vframe&&now<bigScreen.until)startVideo(cur,(cur.at||0)+Math.round((Date.now()-cur.started)/1000));placeVideo();
 if(bigScreen.now&&now<bigScreen.until)return;const next=bigScreen.queue.shift();endGif(bigScreen.now);stopVideo();
 if(next?.video){next.started=Date.now();bigScreen.now=next;bigScreen.until=now+VIDEO_MS-(next.at||0)*1000;$('gif-slot').replaceChildren();startVideo(next,next.at||0);paintGifs()}
 else if(next){const img=new Image();img.crossOrigin='anonymous';img.src=next.url;img.onerror=()=>{if(bigScreen.now===next&&!next.dec)bigScreen.until=0};$('gif-slot').replaceChildren(img);next.img=img;next.started=Date.now();bigScreen.now=next;bigScreen.until=now+(next.left||GIF_MS);gifDecoder(next);paintGifs()}
 else if(bigScreen.now){bigScreen.now=null;$('gif-slot').replaceChildren();paintGifs()}}
function paintGifs(){const row=(x,on)=>{const b=document.createElement('div');b.className='nav-room'+(on?' on':'');const n=document.createElement('span'),site=x.video?videoLabel(x.video):'GIF',name=x.video?(x.failed?site+' (couldn’t play)':x.title||(x.title===''?'Loading title…':site+' video')):'GIF';n.textContent=name;n.className='g-title';if(x.title)b.title=x.title;
  const c=document.createElement('small');c.textContent=x.by==='You'?'you':x.by;c.className='g-by';b.append(n,c);return b};
 $('g-now').replaceChildren(...(bigScreen.now?[row(bigScreen.now,true)]:[]));if(!bigScreen.now){const p=document.createElement('p');p.textContent='Nothing yet. Add one below!';$('g-now').append(p)}
 $('g-list').replaceChildren(...bigScreen.queue.map(x=>row(x,false)))}
// ---- YouTube and Vimeo on the Penthouse screen (owner, 2026-10-19). A web player can't be painted onto the canvas, so a
// 480×270 player sits over the screen face, slanted to match it (people walking in front of the screen pass behind it).
// It plays until the video ends (10 minutes at most); whoever posted it tells newcomers how far in it is.
const VIDEO_MS=600000;let screenQuad=null,vframe=null;
const FILE_RE=/^https:\/\/[^\s?#]{4,260}\.(?:mp4|m4v|webm|mov|ogv)(?:\?[^\s#]{0,100})?$/i;
// Any other link goes to the main process (music-links.cjs), which finds the site's player; everyone who sees the link does the same for themselves.
async function videoFromLink(raw){const v=videoOf(raw);if(v)return v;if(!window.worldWin?.videoLink)throw Error('Paste a YouTube, Vimeo or direct video link (other sites work in the app).');
 const r=await window.worldWin.videoLink(String(raw).trim());if(r.kind==='file')return {kind:'file',url:r.url,title:r.title||undefined};if(r.kind==='embed')return {kind:'embed',embed:r.embed,url:r.page||String(raw).trim(),title:r.title||undefined};throw Error('I couldn’t find a video on that page.')}
const videoLabel=v=>v.kind==='youtube'?'YouTube':v.kind==='vimeo'?'Vimeo':v.kind==='file'?'Video':(()=>{try{return new URL(v.url).hostname.replace(/^www\./,'')}catch{return 'Video'}})();
function videoOf(raw){const s=String(raw||'').trim();let m=LINK_RE.yt.exec(s);if(m)return {kind:'youtube',id:m[1],url:`https://www.youtube.com/watch?v=${m[1]}`};if(FILE_RE.test(s))return {kind:'file',url:s};
 m=/^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{5,12})(?:[/?#]|$)/.exec(s);return m?{kind:'vimeo',id:m[1],url:`https://vimeo.com/${m[1]}`}:null}
// Titles (owner, 2026-11-05 playtest): each person's own app asks for the title of what is on the screen or queued, so nobody trusts a title a
// stranger sent. title: '' while loading, then the text, or null when none could be found (the row then names the site).
function fetchTitle(item){if(item.title!==undefined||!window.worldWin?.videoTitle){item.title??=null;return}item.title='';
 window.worldWin.videoTitle(item.video.kind==='embed'?(item.video.url||''):item.url).then(t=>{item.title=String(t||'').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]/g,'').trim().slice(0,120)||null}).catch(()=>{item.title=null}).finally(paintGifs)}
const sameItem=(x,url,by)=>x.url===url&&x.by===by;
function queueVideo(v,by,at=0){if(bigScreen.queue.length>=8)return false;const item={url:v.url,video:v,by,at:Math.max(0,Math.min(36000,Math.round(at))),title:v.title||undefined};
 if(at){if(bigScreen.now?.url===v.url)return true;bigScreen.queue.unshift(item);bigScreen.until=0}else{if(bigScreen.now&&sameItem(bigScreen.now,v.url,by)||bigScreen.queue.some(x=>sameItem(x,v.url,by)))return true;bigScreen.queue.push(item)}fetchTitle(item);paintGifs();return true}
function startVideo(it,off){stopVideo();const o=Math.max(0,Math.round(off||0));
 if(it.video.kind==='file'){const v=document.createElement('video');v.autoplay=true;v.playsInline=true;v.preload='auto';v.volume=VOL.music;v.src=it.video.url;v.title='Penthouse screen';
  v.onloadedmetadata=()=>{if(vframe===v&&o&&isFinite(v.duration)&&o<v.duration)v.currentTime=o};v.onended=()=>{if(vframe===v)bigScreen.until=0};
  v.onerror=()=>{if(vframe!==v)return;toast('That video can’t play here. Skipping.');if(v.item)v.item.failed=true;bigScreen.until=0};v.play?.().catch(()=>{});vframe=v;vframe.item=it;$('video-slot').replaceChildren(v);placeVideo();return}
 const f=document.createElement('iframe');f.allow='autoplay *; encrypted-media *';f.title='Penthouse screen';
 if(it.video.kind==='embed'){f.sandbox='allow-scripts allow-same-origin';f.referrerPolicy='no-referrer';f.src=it.video.embed;vframe=f;vframe.item=it;$('video-slot').replaceChildren(f);placeVideo();return}
 f.src=it.video.kind==='youtube'?`https://www.youtube-nocookie.com/embed/${it.video.id}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&controls=0&modestbranding=1&start=${o}`:`https://player.vimeo.com/video/${it.video.id}?autoplay=1&controls=0&title=0&byline=0&portrait=0#t=${o}s`;
 f.onload=()=>{if(vframe!==f)return;const post=m=>f.contentWindow?.postMessage(JSON.stringify(m),'*');if(it.video.kind==='youtube')post({event:'listening',id:2,channel:'widget'});else post({method:'addEventListener',value:'finish'})};
 vframe=f;vframe.item=it;$('video-slot').replaceChildren(f);placeVideo()}
function stopVideo(){if(!vframe)return;vframe=null;$('video-slot').replaceChildren()}
let screenPop=false;
function popScreen(on){screenPop=!!on;$('screen-pop').hidden=!screenPop;$('video-slot').classList.toggle('pop',screenPop);if(screenPop)closePanels();popFrame();placeVideo()}
function popFrame(){if(!screenPop)return;const img=$('screen-pop-img'),cur=bigScreen.now,url=cur&&!cur.video?cur.url:'';if(img.dataset.u!==url){img.dataset.u=url;if(url)img.src=url;else img.removeAttribute('src')}img.hidden=!url;$('screen-pop-empty').hidden=!!cur}
function placeVideo(){if(screenPop&&vframe){const w=Math.min(innerWidth*.88,innerHeight*.8*16/9),x=(innerWidth-w)/2,y=(innerHeight-w*9/16)/2,sc=w/480;vframe.style.transform=`matrix(${sc},0,0,${sc},${x},${y})`;return}if(!vframe||!screenQuad)return;const [A,B,C]=screenQuad;vframe.style.transform=`matrix(${(B[0]-A[0])/480},${(B[1]-A[1])/480},${(C[0]-A[0])/270},${(C[1]-A[1])/270},${A[0]},${A[1]})`}
// the player says when the video has ended (or can't be embedded), and the screen moves on
addEventListener('message',e=>{if(!vframe||e.source!==vframe.contentWindow)return;let d;try{d=typeof e.data==='string'?JSON.parse(e.data):e.data}catch{return}const it=vframe.item;
 if(d?.event==='onError'){toast('That video can’t play outside its site (its owner turned that off). Skipping.');if(it)it.failed=true;bigScreen.until=0}
 else if(d?.event==='infoDelivery'&&d.info?.playerState===0)bigScreen.until=0;
 else if(d?.event==='ready'&&it.video.kind==='vimeo')vframe.contentWindow.postMessage(JSON.stringify({method:'addEventListener',value:'finish'}),'*');
 else if(d?.event==='finish')bigScreen.until=0});
// ---- Vote to skip (owner, 2026-10-19): while a video plays, a small card under Leave lets anyone in the Penthouse vote
// to end it; a majority of the people in the room (you included) skips it for everyone. Alone, your vote is enough.
const skipVotes=new Map(),myVoteId=()=>spaceMe?.id||'me';
function skipNeeded(){const n=1+(SPACE?spacePeople.filter(p=>p.room===roomTag()).length:0);return Math.floor(n/2)+1}
function skipVote(url,id){const it=bigScreen.now;if(!it?.video||it.url!==url)return;let s=skipVotes.get(url);if(!s)skipVotes.set(url,s=new Set());s.add(id);
 if(s.size>=skipNeeded()){skipVotes.delete(url);bigScreen.until=0;toast('The room voted to skip the video.')}paintVote()}
function paintVote(){if(!$('vote'))return;const it=bigScreen.now,on=!!(theme.bar&&it?.video&&state==='room');$('vote').hidden=!on;if(!on)return;const s=skipVotes.get(it.url)||new Set(),mine=s.has(myVoteId());
 $('vote-n').textContent=`${s.size} of ${skipNeeded()}`;$('vote-btn').disabled=mine;$('vote-btn').textContent=mine?'Voted':'Vote to skip'}
setInterval(paintVote,500);
$('vote-btn').onclick=()=>{const it=bigScreen.now;if(!it?.video)return;const url=it.url;if(SPACE)window.worldWin.space.send('screen-vote',{url,room:roomTag()}).catch(()=>{});skipVote(url,myVoteId())};
function openGifs(){closePanels();paintGifs();$('gifq').hidden=false;$('btn-gif').setAttribute('aria-expanded','true');$('g-link').focus()}
$('btn-gif').onclick=()=>$('gifq').hidden?openGifs():closePanels();$('g-pop').onclick=()=>popScreen(true);$('screen-pop-close').onclick=()=>popScreen(false);
$('g-form').onsubmit=async e=>{e.preventDefault();const raw=$('g-link').value.trim();if(!raw)return;let v=videoOf(raw);
 if(!v&&!gifUrl(raw)){const btn=$('g-form').querySelector('button');if(btn)btn.disabled=true;toast('Looking for the video…');try{v=await videoFromLink(raw)}catch(err){toast(err.message||'That link didn’t work.');return}finally{if(btn)btn.disabled=false}}
 if(v){if(!queueVideo(v,'You')){toast('The screen queue is full. Try again in a bit.');return}$('g-link').value='';sayAll('video on the big screen 📺');toast('Your video is in the queue for the big screen.');if(SPACE)window.worldWin.space.send('gif',{url:v.url,room:roomTag()}).catch(()=>{});return}
 const url=gifUrl(raw);if(!url){toast('Paste a GIF (Giphy, Tenor, Imgur) or a video link from almost any site.');return}
 if(!queueGif(url,'You')){toast('The screen queue is full. Try again in a bit.');return}$('g-link').value='';sayAll('GIF incoming 📺');toast('Your GIF is in the queue for the big screen.');
 if(SPACE)window.worldWin.space.send('gif',{url,room:roomTag()}).catch(()=>{})};
// ---- The Club in a shared Hang out: one queue for everyone in the space. Whoever has been in The Club longest runs it
// (picks what plays next, takes everyone's songs) and sends the state: song, queue and start time on the wall clock. The
// others follow it, so the same song plays at the same point for everybody; if the runner leaves, the next one carries
// on from the same state. Nothing is stored: the queue lasts while someone is in The Club. One waiting song per person,
// in the order they were added, ahead of the room's own chiptunes.
let clubSince=0,clubRev=0,clubBeatAt=0;
function clubLeader(){const list=spacePeople.filter(p=>p.room==='club').map(p=>({id:p.id,since:p.since||Infinity}));if(theme.club&&spaceMe)list.push({id:spaceMe.id,since:clubSince||Infinity});
 list.sort((a,b)=>(a.since-b.since)||(a.id<b.id?-1:1));return list[0]?.id||null}
// Until the space is joined nobody knows who runs The Club, so wait (or run it here if joining failed).
const leadingClub=()=>!SPACE||(spaceMe?clubLeader()===spaceMe.id:spaceFailed);
const wire=tr=>tr&&{id:tr.id,title:tr.title,artist:tr.artist||'',by:tr.by==='You'?(spaceMe?.name||'Someone'):tr.by,byId:tr.by==='You'?spaceMe?.id:(tr.byId||null),uri:tr.uri,src:tr.src,seed:tr.seed,bpm:tr.bpm,ms:Math.round(tr.ms)};
const unwire=tr=>tr&&{...tr,by:spaceMe&&tr.byId===spaceMe.id?'You':tr.by};
const ownerKey=x=>x.by==='You'?'You':x.byId||null;
function broadcastClub(){if(!SPACE||!club.cur||!theme.club||!leadingClub())return;clubBeatAt=performance.now();const pos=Math.max(0,Math.round(performance.now()-club.start));window.worldWin.space.send('club',{cur:wire(club.cur),queue:club.queue.map(wire),startedAt:Date.now()-pos,pos,rev:++clubRev}).catch(()=>{})}
function insertSong(tr){const k=ownerKey(tr);if(k&&club.queue.some(x=>ownerKey(x)===k))return false;const at=club.queue.findIndex(x=>!ownerKey(x));club.queue.splice(at<0?club.queue.length:at,0,tr);return true}
// Your song: straight into the queue when you run The Club (or outside a shared Hang out), otherwise sent to whoever does.
// Someone's real song cuts in over the room's own chiptunes straight away instead of waiting for one to end (owner,
// 2026-10-19); a song after another person's still waits its turn.
function cutIn(){if(club.cur&&!ownerKey(club.cur)&&club.queue[0]&&ownerKey(club.queue[0])){nextTrack(performance.now());return true}return false}
// Whoever runs The Club confirms it, but your own app doesn't wait for that: when only the room's music is on, yours
// starts here at once and you take the booth (owner, 2026-10-28: "the minute a human cues up a track the default club
// music immediately stops"). The room's next update has the same song, so nothing restarts.
const clubOwnerHere=()=>{const id=club.cur?.byId;return id&&club.cur.by!=='You'?ents.find(e=>e.id===id)||null:null};
function queueMine(tr){if(SPACE&&!leadingClub()){window.worldWin.space.send('club-add',{track:wire(tr)}).catch(()=>{});if(theme.club&&(!club.cur||!ownerKey(club.cur))&&!club.queue.some(x=>ownerKey(x))){club.cur=tr;club.start=performance.now();playCurrent(0)}return true}if(!insertSong(tr))return false;if(!cutIn()){paintQueue();broadcastClub()}return true}
function clubEvent(v){if(!theme.club)return;
 if(v.event==='club-sync'){if(leadingClub())broadcastClub();return}
 if(v.event==='club-add'){if(!leadingClub())return;const tr=unwire(v.track);if(insertSong(tr)){say(dj,`${tr.by} queued ${tr.title} (8)`);if(!cutIn()){paintQueue();broadcastClub()}}return}
 if(v.event==='club-skip'){if(v.room===roomTag())clubSkip(String(v.id),v.from);return}
 if(v.event==='trade'){toast(`${String(v.name||'A friend').slice(0,40)} sent you a trade offer. Open the Shop › Trade.`);if(!$('shop').hidden&&shopTab==='trades')paintShop();return}
 if(v.event==='club-vibe'){if(v.room===roomTag())clubVibe(String(v.id),v.from);return}
 if(v.event==='club'){if(leadingClub()||v.from!==clubLeader())return;const fresh=!club.synced||!club.cur||club.cur.id!==v.cur.id,now=performance.now(),start=ClubSync.startFor(v,now,Date.now());
  if(fresh){club.cur=unwire(v.cur);club.queue=v.queue.map(unwire);club.start=start;club.synced=true;playCurrent(now-start);return}
  // the runner repeating itself (every 10 s): keep the song object our player is attached to, take the runner's queue, length and timing
  const how=ClubSync.correction(club.start,start);Object.assign(club.cur,unwire(v.cur));club.queue=v.queue.map(unwire);club.synced=true;
  if(how!=='keep')club.start=start;paintQueue();if(how==='reseek'&&club.cur.src&&player)startPlayer(club.cur)}}
// Skip vote (owner, 2026-10-19): the ✕ on the now-playing pill. More than half of The Club skips the song; the person who
// shared it skips it alone. Whoever runs The Club moves on and everyone follows, as with any song change.
const clubSkips=new Map();
function clubSkipNeeded(){const n=1+(SPACE?spacePeople.filter(p=>p.room===roomTag()).length:0);return Math.floor(n/2)+1}
function clubSkip(id,voter){if(!club.cur||club.cur.id!==id)return;let s=clubSkips.get(id);if(!s)clubSkips.set(id,s=new Set());s.add(voter);
 const owner=voter===myVoteId()?club.cur.by==='You':!!club.cur.byId&&club.cur.byId===voter;paintClubVote();
 if((owner||s.size>=clubSkipNeeded())&&leadingClub()){clubSkips.delete(id);toast(owner?'Skipped.':'The Club voted to skip that one.');nextTrack(performance.now())}}
// Vibes and DJ ranks (playtest build F7; turntable.fm's "awesome" votes and DJ points): one ♥ per listener per song. The
// song's sharer collects them; vibes add up to a DJ rank shown in the Club panel and on their card.
const clubVibes=new Map(),DJ_RANKS=[[0,'Opener'],[10,'Selector'],[50,'Resident'],[150,'Headliner'],[400,'Legend']];
const djRank=n=>DJ_RANKS.filter(r=>n>=r[0]).pop()[1];
function myDJ(){return readLS('blipDJ')||{vibes:0,songs:0}}
function clubVibe(id,from){if(!club.cur||club.cur.id!==id)return;let s=clubVibes.get(id);if(!s)clubVibes.set(id,s=new Set());if(s.has(from))return;s.add(from);
 if(club.cur.by==='You'&&from!==myVoteId()){const d=myDJ();d.vibes=(d.vibes||0)+1;writeLS('blipDJ',d);lastTracked='';if(d.vibes>=10)earn('vibes');const was=djRank(d.vibes-1),now=djRank(d.vibes);if(was!==now)toast(`New DJ rank: ${now}!`)}
 const e=from===myVoteId()?me:ents.find(x=>x.id===from);if(e){burstAt?.(e,'heart')}paintClubVote()}
function paintVibes(){const s=club.cur&&clubVibes.get(club.cur.id),n=s?.size||0,mine=!!s?.has(myVoteId());$('np-vibes').hidden=!n;$('np-vibes').textContent=n?String(n):'';$('np-vibe').classList.toggle('on',mine);$('np-vibe').disabled=mine||club.cur?.by==='You';$('np-vibe').title=club.cur?.by==='You'?'Your song: listeners send you vibes':mine?'You sent a vibe':'Send a vibe: you like this song';
 const d=myDJ();$('q-rank').textContent=`Your DJ rank: ${djRank(d.vibes||0)} · ${d.vibes||0} vibes from ${d.songs||0} songs`}
$('np-vibe').onclick=()=>{if(!club.cur||club.cur.by==='You')return;const id=club.cur.id;if(SPACE)window.worldWin.space.send('club-vibe',{id,room:roomTag()}).catch(()=>{});clubVibe(id,myVoteId());sfx.pop?.()};
function paintClubVote(){paintVibes();const s=club.cur&&clubSkips.get(club.cur.id),n=s?.size||0;$('np-votes').hidden=!n;$('np-votes').textContent=n?`${n} of ${clubSkipNeeded()}`:'';$('np-skip').disabled=!!s?.has(myVoteId());$('np-skip').title=s?.has(myVoteId())?'You voted to skip':'Vote to skip this song'}
$('np-skip').onclick=()=>{if(!club.cur)return;const id=club.cur.id;if(SPACE)window.worldWin.space.send('club-skip',{id,room:roomTag()}).catch(()=>{});clubSkip(id,myVoteId())};
// the room's own chiptune for demo songs: kick, hats, a bass line and an arpeggio in a minor pentatonic key per song
let clubOut=null,nextNote=0,step=0;
const midi=m=>440*2**((m-69)/12);
function voice(type,f,t,len,vol,slide){const o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+len);v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(v).connect(clubOut);o.start(t);o.stop(t+len+.02)}
function hat(t){const n=Math.floor(ac.sampleRate*.04),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const s=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain();s.buffer=b;f.type='highpass';f.frequency.value=7000;v.gain.value=.05;s.connect(f).connect(v).connect(clubOut);s.start(t)}
let clubDist=null;
function crush(){if(clubDist)return clubDist;const n=2048,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i*2/n-1;cv[i]=Math.tanh(x*5)}clubDist=ac.createWaveShaper();clubDist.curve=cv;clubDist.oversample='2x';const v=ac.createGain();v.gain.value=.5;clubDist.connect(v).connect(clubOut);return clubDist}
function noiseHit(t,len,type,freq,vol,dest){const n=Math.floor(ac.sampleRate*len),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const sr=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain();sr.buffer=b;f.type=type;f.frequency.value=freq;v.gain.value=vol;sr.connect(f).connect(v).connect(dest||clubOut);sr.start(t)}
// hardcore techno: a distorted kick on every beat, a clap on 2 and 4, an open hat on the off-beat, a rolling saw bass in the gaps
// and a screeching detuned stab every other bar (about 174 bpm; the pattern is 4 bars of 16 steps)
function playHardcore(s,t){const bar=Math.floor(s/16)%4,st=s%16,root=[43,43,46,41][bar];
 if(st%4===0){const o=ac.createOscillator(),v=ac.createGain();o.type='sine';o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(40,t+.14);v.gain.setValueAtTime(1,t);v.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(v).connect(crush());o.start(t);o.stop(t+.32)}
 if(st%8===4)noiseHit(t,.12,'bandpass',1800,.22);
 if(st%4===2)noiseHit(t,.07,'highpass',8000,.09);else if(st%2===1)noiseHit(t,.025,'highpass',9000,.035);
 if(st%4!==0){const o=ac.createOscillator(),v=ac.createGain(),f=ac.createBiquadFilter();o.type='sawtooth';o.frequency.value=midi(root-24+(st%4===3&&bar%2?12:0));f.type='lowpass';f.frequency.value=380+(s%64)*14;v.gain.setValueAtTime(.22,t);v.gain.exponentialRampToValueAtTime(.0001,t+.1);o.connect(f).connect(v).connect(clubOut);o.start(t);o.stop(t+.12)}
 if((st===0||st===6||st===10)&&bar%2){for(const d of[-9,0,9]){const o=ac.createOscillator(),v=ac.createGain();o.type='sawtooth';o.frequency.value=midi(root+12+(st===6?3:st===10?7:0));o.detune.value=d;v.gain.setValueAtTime(.045,t);v.gain.exponentialRampToValueAtTime(.0001,t+.22);o.connect(v).connect(crush());o.start(t);o.stop(t+.24)}}}
function playStep(s,t){const c=club.cur,root=[45,48,43,50][c.seed%4],sc=[0,3,5,7,10],hs=(s*7+c.seed*13)%17;
 if(c.style==='hardcore'){playHardcore(s,t);return}
 if(s%4===0)voice('sine',150,t,.16,.35,42);if(s%4===2)hat(t);
 if(s%2===0&&[0,3,6,8,11,14].includes(s%16))voice('triangle',midi(root-12+sc[[0,0,3,2][Math.floor(s/16)%4]]),t,.18,.12);
 if(hs%3!==0)voice('square',midi(root+12+sc[(s*c.seed+Math.floor(s/8))%5]+(s%16>11?12:0)),t,.09,.025)}
function scheduleClub(){if(!ac||state!=='room'||!theme.club||MAP.open||!club.cur||club.cur.uri||club.cur.src||!club.listen){return}
 if(!clubOut){clubOut=ac.createGain();clubOut.gain.value=.55;clubOut.connect(OUT.music)}if(ac.state==='suspended')ac.resume().catch(()=>{});
 const spb=60/club.cur.bpm/4;if(nextNote<ac.currentTime){nextNote=ac.currentTime+.05;step=Math.max(0,Math.floor((performance.now()-club.start)/1000/spb))%64}while(nextNote<ac.currentTime+.25){playStep(step,nextNote);nextNote+=spb;step=(step+1)%64}}
setInterval(scheduleClub,60);addEventListener('pointerdown',()=>{if(ac?.state==='suspended')ac.resume().catch(()=>{})});
// Links in The Club: paste a Spotify, SoundCloud or YouTube link. SoundCloud and YouTube are audio only (owner): each
// listener's own embed plays off-screen, started at the room's position, and the room shows the now-playing pill; Spotify plays on your own Spotify as before. The
// players report their length and when they finish over postMessage, so the queue moves on by itself.
const LINK_RE={yt:/^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,sc:/^https?:\/\/(?:www\.|m\.)?soundcloud\.com\/[A-Za-z0-9_-]{1,100}\/(?:sets\/)?[A-Za-z0-9_-]{1,200}/,sp:/^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]{2,8}\/)?track\/([A-Za-z0-9]{22})/};
async function resolveLink(url){if(window.worldWin?.musicLink)return window.worldWin.musicLink(url);let m;
 if((m=LINK_RE.yt.exec(url)))return {kind:'youtube',id:m[1],title:'YouTube video',artist:''};if((m=LINK_RE.sc.exec(url)))return {kind:'soundcloud',page:m[0],title:'SoundCloud track',artist:''};
 if((m=LINK_RE.sp.exec(url)))return {kind:'spotify',uri:'spotify:track:'+m[1],title:'Spotify track',artist:''};throw Error('Paste a song link: Spotify, SoundCloud, YouTube, Apple Music, Mixcloud, Bandcamp, untitled.stream or a direct audio file.')}
async function shareLink(){const box=$('q-link'),url=box.value.trim();if(!url)return;if(club.queue.some(x=>x.by==='You')){toast('Your song is already in the queue.');return}
 const verdict=ClubSync.linkVerdict(url);if(!verdict.ok){$('q-feedback').textContent=verdict.msg;box.setAttribute('aria-invalid','true');return}
 $('q-add').disabled=true;$('q-add').textContent='Checking…';$('q-feedback').textContent='Finding the player…';$('q-link').removeAttribute('aria-invalid');try{const l=await resolveLink(url);const tr={title:l.title,artist:l.artist||'',by:'You',bpm:120,ms:l.ms||4*60000};if(l.kind==='spotify')tr.uri=l.uri;else tr.src=l.kind==='youtube'?{kind:'youtube',id:l.id}:l.kind==='soundcloud'?{kind:'soundcloud',page:l.page}:l.kind==='audio'?{kind:'audio',url:l.url}:{kind:'embed',embed:l.embed};
  tr.id=songId();if(!queueMine(tr)){toast('Your song is already in the queue.');return}box.value='';$('q-feedback').textContent=`Added ${l.title} · ${srcLabel(tr.src)}. You’re in the queue.`;sharedSong(tr);emote(me,'wave');sayAll(`queued ${tr.title} (8)`);toast(`${tr.title} is in the queue (${srcLabel(tr.src)}). Shared with The Club.`)}
 catch(e){$('q-feedback').textContent=errText(e)||'That link didn’t work. Try another public song link.';$('q-link').setAttribute('aria-invalid','true')}finally{$('q-add').disabled=false;$('q-add').textContent='Add to queue'}}
let player=null;
$('q-player').onclick=()=>{const p=$('player-card'),on=!p.classList.contains('open');p.classList.toggle('open',on);p.setAttribute('aria-hidden',String(!on));$('q-player').setAttribute('aria-expanded',String(on))};
$('player-close').onclick=()=>{$('player-card').classList.remove('open');$('player-card').setAttribute('aria-hidden','true');$('q-player').setAttribute('aria-expanded','false');$('q-player').focus()};
const srcLabel=src=>src?.kind==='youtube'?'YouTube':src?.kind==='soundcloud'?'SoundCloud':src?.kind==='audio'?'an audio file':(()=>{try{return new URL(src?.embed).hostname.replace(/^(?:www|embed|player|w)\./,'')}catch{return 'the web'}})();
function stopPlayer(){if(player?.timer)clearInterval(player.timer);$('player-card').classList.remove('open');$('player-card').setAttribute('aria-hidden','true');if(player){if(player.kind==='audio'){try{player.frame.pause();player.frame.removeAttribute('src');player.frame.load()}catch{}}else player.frame.remove();player=null}}
function post(msg){try{player?.frame.contentWindow?.postMessage(typeof msg==='string'?msg:JSON.stringify(msg),'*')}catch{}}
// In-place re-sync (owner, 2026-11-06, "i want the music sync"). club.start says where the song should be; this checks where the PLAYER is every
// ClubSync.DRIFT_CHECK_MS and seeks it back when it has fallen behind (buffering, a stall) or run ahead. The decision is ClubSync.driftAction (tested).
let lastCatchUp=0;
function playerPosMs(now){const p=player;if(!p)return null;
 if(p.kind==='audio'){const a=p.frame;return{ms:a.currentTime*1000,playing:!a.paused&&!a.seeking&&a.readyState>=3}}
 const sy=p.sy;if(!sy||sy.posMs==null||now-sy.at>3000)return null;
 if(p.kind==='youtube')return{ms:sy.posMs+(sy.state===1?now-sy.at:0),playing:sy.state===1};
 return{ms:sy.posMs+(now-sy.at),playing:true}} // SoundCloud: the reading is only taken while we are listening, so it is playing
function seekPlayer(ms){const p=player;if(!p)return;if(p.kind==='audio'){try{p.frame.currentTime=ms/1000}catch{}}else if(p.kind==='youtube')post({event:'command',func:'seekTo',args:[ms/1000,true]});else post({method:'seekTo',value:Math.round(ms)})}
function syncTick(){const p=player;if(!p||!p.sy||!theme.club||!club.listen||!club.cur||p.tr!==club.cur)return;
 const now=performance.now();if(p.kind==='soundcloud')post({method:'getPosition'});
 const r=playerPosMs(now);if(!r)return;
 const atMs=ClubSync.mixAt(p.tr)*1000;
 const out=ClubSync.driftAction({wantMs:now-club.start+atMs,haveMs:r.ms,playing:r.playing,now,lastSeekAt:p.sy.last,strikes:p.sy.strikes,durMs:p.tr.ms>2000?p.tr.ms-1500+atMs:null});
 p.sy.strikes=out.strikes||0;if(out.act!=='seek')return;
 p.sy.last=now;seekPlayer(out.toMs);
 if(out.big&&now-lastCatchUp>30000){lastCatchUp=now;toast('Catching up with The Club…')}}
function armSync(){if(!player||player.sy)return;player.sy={last:null,strikes:0,posMs:null,at:0,state:null};player.timer=setInterval(syncTick,ClubSync.DRIFT_CHECK_MS)}
function startPlayer(tr){stopPlayer();if(!tr?.src||!theme.club)return;const off=Math.max(0,Math.floor((performance.now()-club.start)/1000))+ClubSync.mixAt(tr);
 if(tr.src.kind==='audio'){const a=new Audio();a.preload='auto';a.volume=VOL.music;a.src=tr.src.url;player={frame:a,kind:'audio',tr,off};armSync();
  a.onloadedmetadata=()=>{if(player?.frame!==a)return;if(isFinite(a.duration)&&a.duration>0)tr.ms=Math.round(a.duration*1000)+1500;if(off&&isFinite(a.duration)&&off<a.duration)a.currentTime=off};
  a.onended=()=>{if(player?.frame===a)tr.ms=performance.now()-club.start};a.onerror=()=>{if(player?.frame!==a)return;toast(`${tr.title} can’t be played from here. Skipping.`);tr.ms=performance.now()-club.start};
  if(club.listen)a.play().catch(()=>{});paintClubStatus();return}
 const f=document.createElement('iframe');
 if(tr.src.kind==='embed'){f.sandbox='allow-scripts allow-same-origin';f.allow='autoplay *; encrypted-media *';f.referrerPolicy='no-referrer';f.title=tr.title;f.src=tr.src.embed;player={frame:f,kind:'embed',tr,off};f.onload=()=>{if(!club.listen)setListen(false);paintClubStatus()};$('player-slot').replaceChildren(f);return}
 f.allow='autoplay; encrypted-media';f.referrerPolicy='strict-origin-when-cross-origin';f.title=tr.title;
 f.src=tr.src.kind==='youtube'?`https://www.youtube-nocookie.com/embed/${tr.src.id}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&start=${off}`:`https://w.soundcloud.com/player/?url=${encodeURIComponent(tr.src.page)}&auto_play=true&visual=false&hide_related=true&show_comments=false&show_teaser=false&color=%23ff5fd2`;
 player={frame:f,kind:tr.src.kind,tr,off};armSync();f.onload=()=>{if(!player||player.frame!==f)return;if(player.kind==='youtube')post({event:'listening',id:1,channel:'widget'});else{post({method:'addEventListener',value:'finish'});post({method:'getDuration'});if(off)post({method:'seekTo',value:off*1000})}if(!club.listen)setListen(false);paintClubStatus()};
 $('player-slot').replaceChildren(f)}
function setListen(on){if(!player)return;if(player.kind==='audio'){if(on)player.frame.play().catch(()=>{});else player.frame.pause();return}if(player.kind==='embed'){if(!on)player.frame.src='about:blank';else if(player.frame.src==='about:blank'||!player.frame.src)player.frame.src=player.tr.src.embed;return}if(player.kind==='youtube')post({event:'command',func:on?'playVideo':'pauseVideo',args:[]});else post({method:on?'play':'pause'})}
addEventListener('message',ev=>{if(!player||ev.source!==player.frame.contentWindow)return;let d=ev.data;try{if(typeof d==='string')d=JSON.parse(d)}catch{return}if(!d||typeof d!=='object')return;
 if(player.kind==='youtube'&&d.event==='onError'){if(ClubSync.isMix(player.tr))club.mixOff=performance.now()+30*60000;else toast(`${player.tr.title} can’t play outside YouTube (its owner turned that off). Skipping.`); /* the default mix falls back to the chiptune without a message */player.tr.ms=performance.now()-club.start;return}
 if(player.kind==='youtube'&&d.event==='infoDelivery'&&d.info){if(player.sy&&Number.isFinite(d.info.currentTime)){player.sy.posMs=d.info.currentTime*1000;player.sy.at=performance.now();if(d.info.playerState!=null)player.sy.state=d.info.playerState}if(d.info.duration>0){if(ClubSync.isMix(player.tr)){if(!SPACE||leadingClub())player.tr.ms=ClubSync.mixPieceMs(player.tr,d.info.duration*1000)}else player.tr.ms=Math.round(d.info.duration*1000)+1500}if(d.info.playerState===0)player.tr.ms=performance.now()-club.start}
 if(player.kind==='soundcloud'){if(d.method==='getPosition'&&player.sy&&Number.isFinite(d.value)){player.sy.posMs=d.value;player.sy.at=performance.now()}if(d.method==='getDuration'&&d.value>0)player.tr.ms=d.value+1500;if(d.method==='finish')player.tr.ms=performance.now()-club.start;if(d.method==='ready'){post({method:'addEventListener',value:'finish'});post({method:'getDuration'})}}});
function shareSong(){if($('queue').hidden)openQueue();setTimeout(()=>$('q-link')?.focus(),60)} // the one way to share is to paste a YouTube or SoundCloud link (club-sync.js linkVerdict)
function paintQueue(){if(!club.cur)return;const row=(x,on)=>{const b=document.createElement('div');b.className='nav-room'+(on?' on':'');const n=document.createElement('span');n.textContent=x.title+(x.artist?' · '+x.artist:'');const c=document.createElement('small');c.textContent=x.by==='You'?'you':x.by;b.append(n,c);return b};
 $('q-now').replaceChildren(row(club.cur,true));$('np-text').textContent=`${club.cur.uri?'♪ For those with Spotify open · ':''}${club.cur.title}${club.cur.artist?' · '+club.cur.artist:''} — shared by ${club.cur.by==='You'?'you':club.cur.by}`; /* the Spotify label comes first: the pill cuts off its end, and everyone who hears nothing should see why */$('q-list').replaceChildren(...club.queue.map(x=>row(x,false)));paintClubVote();$('q-listen').setAttribute('aria-pressed',String(club.listen));$('q-listen').textContent=club.listen?'Music on':'Music off';paintClubStatus();$('np').dataset.sty=djSty().p;if(club.cur?.by==='You'&&(SPACE?spacePeople.filter(p=>p.room===roomTag()).length+1:ents.length+1)>=3)earn('headliner')}
// One plain line for where the sound is (owner, 2026-10-29, audit J: "Listening" showed while nothing was audible).
// Spotify can't be sent to other people: each listener's own Spotify app is told to play the song (main.cjs world-music), so only
// people with it open hear it. Say so where it matters: to whoever shares one, and to each listener's own status line.
let spUp=null,spAsked=-1e9;
function checkSpotifyUp(){if(!window.worldWin?.music||performance.now()-spAsked<5000)return;spAsked=performance.now();
 window.worldWin.music('state').then(st=>{const up=!!st?.running;if(up!==spUp){spUp=up;paintClubStatus()}}).catch(()=>{})}
setInterval(()=>{if(club.cur?.uri&&!$('queue').hidden)checkSpotifyUp()},8000); // open Spotify (or quit it) while the panel is showing and the line follows
function paintClubStatus(){const el=$('q-status');if(!el)return;const c=club.cur;let t,k;
 if(!club.listen){t='The music is off for you. Press Music on to hear the room.';k='off'}
 else if(c?.uri){
  if(!window.worldWin?.music){t='Playing for those with Spotify open. This version can’t play Spotify, so you won’t hear it.';k='off'}
  else{checkSpotifyUp();
   if(spUp===false){t='Playing for those with Spotify open. Spotify isn’t open on your computer, so you won’t hear it. Open Spotify to listen.';k='off'}
   else{t='Playing for those with Spotify open, including you. Anyone without it won’t hear this one.';k='sp'}}}
 else if(c?.src?.kind==='embed'){t=/apple\.com$/.test(srcLabel(c.src))?'Apple Music plays in Apple’s own player: open the player and press play. Without an Apple Music subscription it plays a short preview, and it can’t be kept in time with the room.':`${srcLabel(c.src)} player ready. Open player to start or check playback. It can’t be kept in time with the room.`;k='on'}
 else if(c?.src){t=player&&player.tr===c?`Playing here from ${srcLabel(c.src)}.`:`Starting the ${srcLabel(c.src)} song…`;k='on'}
 else if(c){t='Playing here: Blip’s own beats.';k='on'}else{t='Nothing playing. Share a song below.';k='off'}
 el.textContent=t;el.dataset.k=k;const b=$('q-player');b.hidden=!c?.src;b.setAttribute('aria-expanded',String($('player-card').classList.contains('open')))}
function openQueue(){closePanels();paintQueue();$('queue').hidden=false;$('btn-music').setAttribute('aria-expanded','true')}
// The Club follows the style of whoever's song is playing (playtest build F5): their light show on the floor, their DJ
// booth and their now-playing pill. Blip's own songs use the defaults.
// Light shows with a shape (Lasers, Hearts) draw over the dance floor while a song plays; still when motion is reduced.
// A little confetti on a real drop (owner, 2026-11-07, "use them sparingly"): 40 pieces, at most once every 25 s, none with reduced motion.
const fxConf={p:[],at:-1,last:-1e9,t:0};
function drawClubConfetti(t){if(reduced)return;const {P,TH,wall}=room,now=performance.now(),dt=Math.min(.05,Math.max(0,(t-fxConf.t)/1000));fxConf.t=t;
 if(club.cur&&clubFx.dropAt>-1e8&&clubFx.dropAt!==fxConf.at){fxConf.at=clubFx.dropAt;if(now-fxConf.last>25000){fxConf.last=now;const pc=clubCols(),Lc=corner(0,N),Rc=corner(N,0),Tc=corner(0,0);
   for(let k=0;k<40;k++)fxConf.p.push({x:lerp(Lc[0],Rc[0],.1+Math.random()*.8),y:Tc[1]-wall*(.7+Math.random()*.7),vy:55+Math.random()*60,sw:Math.random()*6,a:Math.random()*3,c:pc[k%pc.length],s:Math.random()<.35?2:1})}}
 if(!fxConf.p.length)return;const floorY=corner(N,N)[1]+TH;fxConf.p=fxConf.p.filter(o=>o.y<floorY);
 for(const o of fxConf.p){o.y+=o.vy*dt;o.a+=dt*5;g.globalAlpha=.9;pxs(o.x+Math.sin(o.a+o.sw)*12,o.y,P*o.s*(Math.sin(o.a)>0?1.6:1),P*o.s,o.c)}g.globalAlpha=1}
function drawClubShow(t){if(!club.cur)return;const L=BlipStyle.LIGHTS[djSty().l];if(!L?.shape)return;const {P,TH,TW}=room,T=reduced?0:t;
 // Three more looks for the Club (owner, 2026-10-31, concepts 1, 3 and 4): Laser Hall, Lounge and Rave Cave. Flashes are limited to one
 // every other beat and a faint wash, and they stop entirely with reduced motion.
 if(L.shape==='hall'){const {wall}=room;g.save();for(let k=0;k<7;k++){const [ox,oy]=iso(1.2+k*1.1,0),u=Math.sin(T/1100+k*1.4)*.5+.5,[fx,fy]=iso(1+u*7,2+(k*3)%6),c=L.cols[k%3];g.strokeStyle=c;g.lineWidth=P*4;g.globalAlpha=.1;g.beginPath();g.moveTo(ox,oy-wall*.8);g.lineTo(fx,fy);g.stroke();g.lineWidth=P;g.globalAlpha=.5;g.stroke();g.globalAlpha=.9;pxs(fx-P,fy-P,P*2,P*2,c)}
  g.fillStyle='#ffffff';for(let k=0;k<5;k++){g.globalAlpha=.045;g.fillRect(0,H*.18+k*H*.12+Math.sin(T/1500+k)*6,W,P*3)}g.restore();return}
 if(L.shape==='rave'){const {wall}=room,bt=clubBeat(performance.now()),flash=!reduced&&Math.floor(bt)%2===0&&bt%1<.12;g.save();
  for(let k=0;k<4;k++){const [ox,oy]=iso(1.5+k*2.2,0),u=T/1300+k*1.7,[fx,fy]=iso(4+Math.sin(u)*3.4,4+Math.cos(u*.8)*3.2),c=L.cols[k%3];g.fillStyle=c;g.globalAlpha=.2;g.beginPath();g.moveTo(ox-P*2,oy-wall*.8);g.lineTo(ox+P*2,oy-wall*.8);g.lineTo(fx+TW*.7,fy);g.lineTo(fx-TW*.7,fy);g.closePath();g.fill();g.globalAlpha=.4;g.beginPath();g.ellipse(fx,fy,TW*.7,TH*.7,0,0,7);g.fill()}
  g.fillStyle='#ffffff';for(let k=0;k<5;k++){g.globalAlpha=.07;g.fillRect(((T/40+k*190)%(W+260))-130,H*.3+k*H*.1,260,P*3)}
  if(flash){g.globalAlpha=.1;g.fillRect(0,0,W,H)}g.restore();return}
 if(L.shape==='lounge'){g.save();for(const [gx,gy] of [[1.5,1.5],[7.5,1.5],[4.5,7.2]]){const [x,y]=iso(gx,gy),r=TW*(1.7+(reduced?0:Math.sin(T/1800+gx)*.08)),gr=g.createRadialGradient(x,y-TH,2,x,y-TH,r);gr.addColorStop(0,L.cols[1]+'66');gr.addColorStop(1,L.cols[1]+'00');g.fillStyle=gr;g.fillRect(x-r,y-TH-r,r*2,r*2)}
  g.globalAlpha=.07;g.fillStyle=L.cols[2];g.fillRect(0,0,W,H);g.restore();return}
 if(L.shape==='laser'){const [ox,oy]=iso(4.5,0);g.save();g.lineWidth=P;for(let k=0;k<3;k++){const u=Math.sin(T/900+k*2.1)*.5+.5,[fx,fy]=iso(3+u*4,3+((k+1)%3)*1.6);g.strokeStyle=L.cols[k];g.globalAlpha=.45;g.beginPath();g.moveTo(ox,oy-room.wall*.8);g.lineTo(fx,fy);g.stroke();g.globalAlpha=.9;pxs(fx-P,fy-P,P*2,P*2,L.cols[k])}g.restore();return}
 if(L.shape==='heart'){const H=['.k.k.','kaaak','kaaak','.kak.','..k..'];for(let n=0;n<6;n++){const life=((T/2600)+n/6)%1,[hx,hy]=iso(3.4+(n*1.37)%3.4,3.6+(n*2.3)%3);const y=hy-life*TH*4,x=hx+Math.sin(T/500+n)*TW*.1;g.globalAlpha=Math.min(1,(1-life)*1.6);const c=L.cols[n%3];
  for(let r=0;r<5;r++)for(let q=0;q<5;q++){const ch=H[r][q];if(ch==='.')continue;pxs(Math.round(x/P)*P+(q-2)*P,Math.round(y/P)*P+r*P,P,P,ch==='k'?'#1a1030':c)}}g.globalAlpha=1}}
function djSty(){if(!window.worldWin&&q.get('look')&&BlipStyle.LIGHTS[q.get('look')])return {...BlipStyle.DEFAULT,l:q.get('look')}; /* browser preview only: ?look=hall|rave|lounge */
 const by=club.cur?.by;if(!by)return BlipStyle.DEFAULT;if(by==='You')return mySty;const e=ents.find(x=>x.name===by);return e?.sty||BlipStyle.DEFAULT}
function clubCols(){const k=djSty().l;if(!BlipStyle.LIGHTS[k]||k==='classic')return ['#ff5fd2','#59f0ff','#ffe58a','#7be37b','#c9a8ff'];const c=BlipStyle.LIGHTS[k].cols;return [c[0],c[1],c[2],c[0],c[1]]}
FURNI.dancefloor=(i,j,w,d,t)=>{const b=Math.floor(clubBeat(performance.now())),on=clubBeat(performance.now())%1<.25,C=clubCols();
 for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++){g.globalAlpha=on&&(a+c+b)%2===0?1:.68;tile(a,c,C[(a*3+c*5+b)%5],'#120a2a',false)}g.globalAlpha=1;
 // disco ball light spots drifting over the floor
 for(let k=0;k<6;k++){const u=t/2400+k*1.05,[x,y]=iso(i+w/2-.5+Math.cos(u)*w*.4,j+d/2-.5+Math.sin(u*1.3)*d*.4);g.fillStyle='#ffffff';g.globalAlpha=.35;g.beginPath();g.ellipse(x,y,room.TW*.16,room.TH*.16,0,0,7);g.fill()}g.globalAlpha=1};
FURNI.speaker=(i,j,w,d,t)=>{const {TH,TW,P}=room;box(i+.1,j+.1,.8,.8,TH*2.4,'#2a1d4a','#140c28','#1e1438');const pump=on=>on?1.12:1,beat=clubBeat(performance.now())%1<.2;
 const [x,y]=iso(i-.1,j+.3);for(const [hy,r] of [[TH*1.75,TW*.13],[TH*.85,TW*.2]]){g.fillStyle='#0b0618';g.beginPath();g.ellipse(x,y-hy,r*pump(beat),r*pump(beat)*.9,0,0,7);g.fill();g.fillStyle='#3a2a6e';g.beginPath();g.ellipse(x,y-hy,r*.55*pump(beat),r*.5*pump(beat),0,0,7);g.fill();g.fillStyle=CYAN;g.fillRect(Math.round(x/P)*P,Math.round((y-hy)/P)*P,P,P)}};
FURNI.djbooth=(i,j,w,d,t)=>{const {TH,TW,P}=room,h=TH*.9,now=performance.now(),b=clubBeat(now);
 // DJ Volt behind the decks, bopping on the beat
 const [vx,vy]=iso(i+w/2-.5,j),bop=reduced?0:Math.round(Math.abs(Math.sin(b*Math.PI))*TH*.2/P)*P;drawBlip(sprite('volt'),Math.round(vx/P)*P,Math.round((vy-TH*1.15)/P)*P-bop,30*P,{flip:true});
 box(i,j+.35,w,.65,h,'#2a1d4a','#140c28','#1e1438');const A=corner(i,j+1),B=corner(i+w,j+1);g.strokeStyle='#ff5fd2';g.lineWidth=P;g.shadowColor='#ff5fd2';g.shadowBlur=8;g.beginPath();g.moveTo(A[0],A[1]-h*.5);g.lineTo(B[0],B[1]-h*.5);g.stroke();g.shadowBlur=0;
 g.save();g.translate(0,-h);for(const a of [i+.3,i+w-1.3]){const [x,y]=iso(a+.5,j+.6);g.fillStyle='#0b0618';g.beginPath();g.ellipse(x,y,TW*.28,TH*.28,0,0,7);g.fill();const r=(now/300)%(Math.PI*2);g.fillStyle='#ffffff';g.fillRect(Math.round((x+Math.cos(r)*TW*.18)/P)*P,Math.round((y+Math.sin(r)*TH*.18)/P)*P,P,P)}
 const [mx,my]=iso(i+w/2-.5,j+.6);for(let k=0;k<6;k++){g.fillStyle=['#ff5fd2','#59f0ff','#ffe58a'][(k+Math.floor(b))%3];g.globalAlpha=(k+Math.floor(b*2))%3?1:.3;g.fillRect(Math.round((mx-3*P+k*P)/P)*P,Math.round(my/P)*P,P,P)}g.globalAlpha=1;g.restore()};
// the big screen on the back wall: what's playing, who shared it, and an equaliser
function drawClubWall(wp,t){const {P,wall}=room,now=performance.now(),b=clubBeat(now);quad(wp(.2,wall*.22),wp(.8,wall*.22),wp(.8,wall*.96),wp(.2,wall*.96),'#ff5fd2');quad(wp(.21,wall*.25),wp(.79,wall*.25),wp(.79,wall*.93),wp(.21,wall*.93),'#0b0618');
 for(let k=0;k<16;k++){const lv=.12+.82*Math.abs(Math.sin(b*Math.PI*.5+k*1.7))*(club.cur?1:.2),[x0,y0]=wp(.235+k*.0345,wall*.3);g.fillStyle=k%3===0?'#ff5fd2':k%3===1?CYAN:'#ffe58a';const hh=Math.max(P,Math.round(lv*wall*.58/P)*P);g.fillRect(Math.round(x0/P)*P,Math.round(y0/P)*P-hh,2*P,hh)}}

// ---- Your Room: everyone has one. It starts with a bed, a rug, a desk, a lamp, plants and a beanbag; cosmetics are
// unlocked by the apps you use (cosmetics.cjs in the app: Chrome → Tab Tower, Spotify → Boombox, ...). Decorate to
// place or pick them up; the layout is saved. A friend's card has "Visit room" (a preview of theirs, for now).
const COS=(()=>{try{return JSON.parse(q.get('cos')||'null')}catch{return null}})()||{unlocked:['tabtower','boombox','lion','crystal'],placed:null,preview:true};
const CATALOG=[['tabtower','Tab Tower','Chrome'],['boombox','Boombox','Spotify'],['lion','Lion Plush','Brave'],['compass','Compass Rug','Safari'],['foxplush','Fox Plush','Firefox'],['headset','Headset Stand','Discord'],['shapes','Shape Sculpture','Figma'],['codedesk','Code Desk','VS Code or Cursor'],['crt','Retro Terminal','Terminal'],['bricks','Brick Tower','Roblox Studio'],['donut','Giant Donut','Blender'],['crystal','Crystal Shelf','Obsidian'],['spark','Spark Lamp','Claude'],['synth','Synth Keys','Logic, Ableton, FL Studio or GarageBand'],['minicab','Mini Arcade','Steam'],['easel','Paint Easel','Photoshop, Illustrator or Procreate'],['phonebooth','Phone Booth','Messages or WhatsApp'],
 ['stickywall','Sticky Note Board','Notes, Stickies or Notion'],['typewriter','Typewriter','Pages, Word, Scrivener or iA Writer'],['projector','Projector Screen','Keynote or PowerPoint'],['charttower','Chart Tower','Numbers or Excel'],['mailbox','Mailbox','Mail, Outlook or Spark'],['dirchair',"Director's Chair",'Final Cut, Premiere, DaVinci Resolve or iMovie'],['streammic','Stream Mic','OBS or Streamlabs'],['ringlight','Ring Light','Zoom, Teams or FaceTime'],['serverrack','Server Rack','Docker, Activity Monitor or a VM app'],['safe','Little Safe','1Password, Bitwarden or Passwords'],
 ['tallclock','Tall Clock','Calendar, Fantastical or Notion Calendar'],['orb','Thinking Orb','ChatGPT or Perplexity'],['pixelblock','Pixel Block','Minecraft'],['gamechair','Gaming Chair','Epic Games, Battle.net or League'],['camera','Camera Tripod','Photos, Lightroom or Capture One'],['jukebox','Jukebox','Apple Music or Tidal'],['bonsai','Branch Bonsai','GitHub Desktop, Fork or Tower'],['keycap','Giant Keycap','Xcode, Zed, Sublime or a JetBrains IDE'],['floppy','Floppy Stack','Finder (every Mac has it)']].map(([id,name,from])=>({id,name,from}));
const sx=v=>Math.round(v/room.P)*room.P;
const up=(h,f)=>{g.save();g.translate(0,-h);f();g.restore()};
// every decor piece: footprint, whether you can walk over it, and its pixel drawing
const DECOR={
 bed:{w:2,d:1,name:'Bed',draw:(i,j)=>{const {TH}=room;box(i,j,2,1,TH*.45,'#ffffff','#c9a8e8','#e2d0f5');box(i+1.45,j,.55,1,TH*.75,'#ffb3e2','#c4569a','#e07ab8');up(TH*.45,()=>{box(i+.1,j+.15,1.1,.7,TH*.12,'#c9a8ff','#8f6fd0','#a98ae0');box(i+1.15,j+.2,.3,.6,TH*.18,'#ffffff','#d9cde6','#ece4f4')})}},
 rug:{w:3,d:2,flat:true,name:'Rug',draw:(i,j,w,d)=>{for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++)tile(a,b,(a+b)%2?'#bff3f6':'#a6e9ef','#7fd8e0',false)}},
 desk:{w:1,d:1,name:'Desk',draw:(i,j,w,d,t)=>FURNI.desk(i,j,w,d,t)},
 lamp:{w:1,d:1,name:'Lamp',draw:(i,j,w,d,t)=>FURNI.lamp(i,j,w,d,t)},
 plant:{w:1,d:1,name:'Plant',draw:(i,j,w,d,t)=>FURNI.plant(i,j,w,d,t||0)}, // t: without it the leaves were drawn at NaN, leaving an empty pot
 beanbag:{w:1,d:1,name:'Beanbag',draw:(i,j)=>FURNI.beanbag(i,j)},
 // free basics added 2026-10-20 (owner): a couch, a flower pot and a little tree
 couch:{w:2,d:1,name:'Couch',draw:(i,j,w,d,t)=>drawCouch(i,j,w,d,'front')},
 flowerpot:{w:1,d:1,name:'Flower Pot',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,pot=[i+.3,j+.3,.4,.4,TH*.4];blk(...pot,'#d98a5a');onTop(pot,.1,.9,.1,.9,'#5a3a26');const [x,y]=iso(i,j),sw=reduced?0:Math.sin(t/1200+j)*TW*.015;g.strokeStyle='#3f8f3f';g.lineWidth=P;
  for(const [dx,h,c] of [[-.1,1.1,'#ff8fd8'],[.02,1.35,'#ffe58a'],[.12,1.05,'#ff7a7a']]){const fx=x+dx*TW+sw,fy=y-TH*h;g.beginPath();g.moveTo(x,y-TH*.45);g.lineTo(fx,fy);g.stroke();for(let a=0;a<4;a++)ell(fx+Math.cos(a*1.57)*P*1.4,fy+Math.sin(a*1.57)*P*1.4,P*1.3,P*1.3,c);ell(fx,fy,P,P,'#fff6c8')}
  ell(x-TW*.08,y-TH*.7,TW*.05,TH*.1,'#5fcf6f');ell(x+TW*.08,y-TH*.65,TW*.05,TH*.1,'#5fcf6f')}},
 tree:{w:1,d:1,name:'Tree',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,pot=[i+.25,j+.25,.5,.5,TH*.5];blk(...pot,'#e8e4f0');onTop(pot,.1,.9,.1,.9,'#5a3a26');const [x,y]=iso(i,j),sw=reduced?0:Math.sin(t/1600+i)*TW*.02;pxs(x-P,y-TH*1.9,P*2,TH*1.4,'#7a4a26');
  for(const [dx,dy,r,c] of [[0,2.3,.34,'#3f9f4f'],[-.16,2.05,.24,'#4fb35a'],[.17,2.1,.24,'#4fb35a'],[0,2.55,.24,'#5fcf6f'],[-.06,2.4,.12,'#7be37b']])ell(x+dx*TW+sw,y-dy*TH,TW*r,TH*r*1.5,c)}},
 // more app unlocks and computer things (owner, 2026-10-20); each is Blip's own object in the app's spirit, never a logo
 stickywall:{w:1,d:1,draw:(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.strokeStyle='#8a6a4a';g.lineWidth=P;g.beginPath();g.moveTo(x-TW*.22,y);g.lineTo(x-TW*.16,y-TH*1.1);g.moveTo(x+TW*.22,y);g.lineTo(x+TW*.16,y-TH*1.1);g.stroke();pxs(x-TW*.36,y-TH*2.4,TW*.72,TH*1.4,'#c9925a');pxs(x-TW*.32,y-TH*2.32,TW*.64,TH*1.24,'#e0b07a');
  ['#ffe58a','#ff8fd8','#9fd8ff','#7be37b','#ffb36b'].forEach((c,k)=>{const nx=x-TW*.28+(k%3)*TW*.2,ny=y-TH*2.22+Math.floor(k/3)*TH*.6+(k%2)*P;pxs(nx,ny,TW*.16,TH*.42,c);pxs(nx+P,ny+P*2,TW*.1,P,'#00000030')})}},
 typewriter:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room;blk(i+.15,j+.2,.7,.6,TH*.55,'#8a5a3a');const tw=[i+.22,j+.28,.56,.44,TH*.32,TH*.55];blk(...tw.slice(0,5),'#3a8a7a',{lift:tw[5],ao:false});onL(tw,.1,.9,.2,.6,'#1e4a42');
  for(let r=0;r<2;r++)for(let k=0;k<5;k++){const [kx,ky]=ptL(tw,.15+k*.16,.3+r*.2);pxs(kx-P/2,ky-P/2,P,P,'#f4f1fa')}const [px,py]=ptTop(tw,.5,.3);pxs(px-TW*.12,py-TH*.5,TW*.24,TH*.5,'#ffffff');const n=reduced?3:Math.floor(t/600)%4;for(let k=0;k<n;k++)pxs(px-TW*.09,py-TH*.42+k*P*1.5,TW*.16,P*.6,'#5a5a6a');pxs(px-TW*.2,py-P,TW*.4,P*2,'#2a2a36')}},
 projector:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.strokeStyle='#4a4458';g.lineWidth=P;g.beginPath();g.moveTo(x,y-TH*.4);g.lineTo(x-TW*.2,y);g.moveTo(x,y-TH*.4);g.lineTo(x+TW*.2,y);g.moveTo(x,y-TH*.4);g.lineTo(x,y-TH*1.3);g.stroke();pxs(x-TW*.4,y-TH*2.7,TW*.8,P*2,'#3a3548');pxs(x-TW*.37,y-TH*2.6,TW*.74,TH*1.3,'#f4f1fa');
  const s=reduced?0:Math.floor(t/2500)%3;if(s===0)[.3,.55,.4,.75].forEach((h,k)=>pxs(x-TW*.25+k*TW*.13,y-TH*1.45-TH*h,TW*.08,TH*h,['#4aa8ff','#ff8fd8','#ffc93d','#5fd068'][k]));
  else if(s===1){ell(x,y-TH*1.95,TW*.18,TH*.36,'#ffc93d');g.fillStyle='#ff8fd8';g.beginPath();g.moveTo(x,y-TH*1.95);g.ellipse(x,y-TH*1.95,TW*.18,TH*.36,0,0,1.9);g.fill()}
  else{pxs(x-TW*.25,y-TH*2.4,TW*.5,P*2,'#3a3548');for(let k=0;k<3;k++)pxs(x-TW*.25,y-TH*(2.05-k*.25),TW*(.4-k*.08),P,'#9a93ad')}}},
 charttower:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH}=room;aoShadow(i+.1,j+.28,.8,.44);[['#5fd068',.9],['#4aa8ff',1.5],['#ff8fd8',2.2]].forEach(([c,h],k)=>blk(i+.12+k*.26,j+.3,.22,.4,TH*h*(reduced?1:1+.05*Math.sin(t/700+k)),c,{ao:false}))}},
 mailbox:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,P}=room;blk(i+.45,j+.45,.1,.1,TH*.9,'#8a6a4a');const mb=[i+.25,j+.35,.5,.3,TH*.4,TH*.9];blk(...mb.slice(0,5),'#4aa8ff',{lift:mb[5],ao:false});onL(mb,.2,.8,.2,.8,'#2366b8');
  const flag=reduced||Math.sin(t/900)>0,[fx,fy]=ptR(mb,.3,1),fh=flag?TH*.5:TH*.2;pxs(fx,fy-fh,P,fh,'#ff5a5a');pxs(fx,fy-fh,P*3,P*2,'#ff5a5a');if(flag){const [lx,ly]=ptTop(mb,.5,.5);pxs(lx-P*2,ly-P*3,P*4,P*3,'#ffffff')}}},
 dirchair:{w:1,d:1,draw:(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);aoShadow(i+.2,j+.2,.6,.6);g.strokeStyle='#8a5a3a';g.lineWidth=P;g.beginPath();g.moveTo(x-TW*.22,y);g.lineTo(x+TW*.2,y-TH*.75);g.moveTo(x+TW*.22,y);g.lineTo(x-TW*.2,y-TH*.75);g.moveTo(x-TW*.22,y-TH*1.6);g.lineTo(x-TW*.22,y-TH*.75);g.moveTo(x+TW*.22,y-TH*1.6);g.lineTo(x+TW*.22,y-TH*.75);g.stroke();
  pxs(x-TW*.24,y-TH*.85,TW*.48,TH*.18,'#2a2636');pxs(x-TW*.24,y-TH*1.55,TW*.48,TH*.42,'#2a2636');pxs(x-TW*.12,y-TH*1.42,TW*.24,P*2,'#ffc93d')}},
 streammic:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y,TW*.18,TH*.14,'#2a2636');pxs(x-P/2,y-TH*1.6,P,TH*1.6,'#4a4458');g.strokeStyle='#4a4458';g.lineWidth=P;g.beginPath();g.moveTo(x,y-TH*1.6);g.lineTo(x+TW*.18,y-TH*1.95);g.stroke();
  const mx=x+TW*.2,my=y-TH*2.05;g.fillStyle='#2a2636';g.beginPath();g.roundRect(mx-TW*.07,my-TH*.4,TW*.14,TH*.5,TW*.07);g.fill();for(let k=0;k<3;k++)pxs(mx-TW*.05,my-TH*.3+k*P*1.5,TW*.1,P*.6,'#6a6480');
  const live=reduced||Math.floor(t/700)%2;pxs(x-TW*.34,y-TH*2.55,TW*.26,TH*.24,live?'#ff3a5a':'#6a2a3a');pxs(x-TW*.3,y-TH*2.47,TW*.18,P,live?'#ffd0d8':'#8a4a5a')}},
 ringlight:{w:1,d:1,draw:(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.strokeStyle='#4a4458';g.lineWidth=P;g.beginPath();g.moveTo(x,y-TH*.3);g.lineTo(x-TW*.18,y);g.moveTo(x,y-TH*.3);g.lineTo(x+TW*.18,y);g.moveTo(x,y-TH*.3);g.lineTo(x,y-TH*1.8);g.stroke();
  g.save();g.shadowColor='#fff6c8';g.shadowBlur=14;g.strokeStyle='#fffbe8';g.lineWidth=P*2.2;g.beginPath();g.ellipse(x,y-TH*2.35,TW*.26,TH*.55,0,0,7);g.stroke();g.restore();pxs(x-TW*.05,y-TH*2.4,TW*.1,TH*.3,'#2a2636')}},
 serverrack:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH}=room,b=[i+.15,j+.2,.7,.6,TH*2.3];blk(...b,'#3a3548');onL(b,.05,.95,.03,.97,'#1a1724');
  for(let k=0;k<6;k++){const v=.06+k*.155;onL(b,.08,.92,v,v+.12,'#2a2636');for(let n=0;n<3;n++){const on=reduced||Math.sin(t/(150+n*70)+k*2.3+n)>.2;onL(b,.14+n*.07,.18+n*.07,v+.04,v+.08,on?['#5fd068','#4aa8ff','#ffc93d'][n]:'#3a3548')}}}},
 safe:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.18,j+.22,.64,.56,TH*1.1];blk(...b,'#5a6478');onL(b,.08,.92,.08,.92,'#4a5266');const [dx,dy]=ptL(b,.45,.55);ell(dx,dy,TW*.09,TH*.15,'#c9c9d6');ell(dx,dy,TW*.06,TH*.1,'#8a90a0');
  const a=reduced?0:t/1500;pxs(dx+Math.cos(a)*TW*.04-P/2,dy+Math.sin(a)*TH*.07-P/2,P,P,'#ffc93d');const [hx,hy]=ptL(b,.82,.7);pxs(hx,hy,P,TH*.4,'#c9c9d6')}},
 tallclock:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.25,j+.3,.5,.4,TH*2.6];blk(...b,'#8a5a3a');onL(b,.15,.85,.08,.55,'#5a3a26');const [px,py]=ptL(b,.5,.52),sw=reduced?0:Math.sin(t/500)*.4,bx=px+Math.sin(sw)*TH*.6,by=py+Math.cos(sw)*TH*.6;
  g.strokeStyle='#ffc93d';g.lineWidth=P;g.beginPath();g.moveTo(px,py);g.lineTo(bx,by);g.stroke();ell(bx,by,P*1.6,P*1.6,'#ffc93d');const [cx,cy]=ptL(b,.5,.8);ell(cx,cy,TW*.13,TH*.22,'#fff3d6');
  const now=new Date(),hA=(now.getHours()%12+now.getMinutes()/60)/12*Math.PI*2,mA=now.getMinutes()/60*Math.PI*2;g.strokeStyle='#2a2636';g.lineWidth=Math.max(1,P*.7);g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.sin(hA)*TW*.06,cy-Math.cos(hA)*TH*.11);g.moveTo(cx,cy);g.lineTo(cx+Math.sin(mA)*TW*.1,cy-Math.cos(mA)*TH*.18);g.stroke()}},
 orb:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);blk(i+.3,j+.3,.4,.4,TH*.6,'#3a3548');const oy=y-TH*1.15+(reduced?0:Math.sin(t/800)*P*1.5);g.save();g.shadowColor='#59f0ff';g.shadowBlur=16;
  const gr=g.createRadialGradient(x-TW*.06,oy-TH*.1,1,x,oy,TW*.22);gr.addColorStop(0,'#ffffff');gr.addColorStop(.4,'#a6f4ff');gr.addColorStop(1,'#6a4ad0');g.fillStyle=gr;g.beginPath();g.arc(x,oy,TW*.2,0,7);g.fill();g.restore();
  for(let k=0;k<3;k++){const a=t/600+k*2.1;pxs(x+Math.cos(a)*TW*.12,oy+Math.sin(a)*TH*.18,P,P,'#ffffff')}}},
 pixelblock:{w:1,d:1,draw:(i,j)=>{const {TH}=room,b=[i+.15,j+.15,.7,.7,TH*1.35];blk(...b,'#8a5a3a');onTop(b,0,1,0,1,'#5fbf4a');onL(b,0,1,.8,1,'#5fbf4a');onR(b,0,1,.8,1,'#4aa83a');
  for(let k=0;k<6;k++){const u=(k*.37)%1*.85,v=(k*.53)%.6+.1;onL(b,u,u+.12,v,v+.1,'#6a4428');onR(b,.85-u,.97-u,v,v+.1,'#6a4428')}}},
 gamechair:{w:1,d:1,draw:(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y,TW*.25,TH*.18,'#1a1724');pxs(x-P,y-TH*.6,P*2,TH*.6,'#3a3548');const bk=[i+.2,j+.15,.6,.14,TH*1.4,TH*.75];blk(...bk.slice(0,5),'#2a2636',{lift:bk[5],ao:false});onL(bk,.35,.65,.1,.95,'#ff3a5a');onL(bk,.2,.8,.72,.82,'#ffffff');
  const s=[i+.2,j+.29,.6,.5,TH*.22,TH*.6];blk(...s.slice(0,5),'#2a2636',{lift:s[5],ao:false});onTop(s,.15,.85,.2,.8,'#ff3a5a')}},
 camera:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.strokeStyle='#4a4458';g.lineWidth=P;g.beginPath();for(const dx of [-.22,0,.22]){g.moveTo(x,y-TH*1.3);g.lineTo(x+dx*TW,y+(dx?0:TH*.15))}g.stroke();
  const c=[i+.3,j+.35,.4,.3,TH*.45,TH*1.3];blk(...c.slice(0,5),'#2a2636',{lift:c[5],ao:false});const [lx,ly]=ptL(c,.5,.5);ell(lx,ly,TW*.09,TH*.16,'#6a6480');ell(lx,ly,TW*.06,TH*.1,'#1a1724');pxs(lx-P,ly-P,P,P,'#bfe3ff');
  const fl=!reduced&&!thumbing&&t%4000<120,[tx,ty]=ptTop(c,.2,.3);pxs(tx,ty,P*2,P,fl?'#ffffff':'#ff5a5a');if(fl){g.globalAlpha=.4;ell(lx,ly,TW*.4,TH*.5,'#ffffff');g.globalAlpha=1}}},
 jukebox:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room,b=[i+.15,j+.25,.7,.5,TH*1.8];blk(...b,'#b02a2a');const [ax,ay]=ptTop(b,.5,.5);ell(ax,ay+TH*.05,TW*.33,TH*.33,'#ffc93d');onL(b,.1,.9,.08,.55,'#3a1a1a');
  for(let k=0;k<5;k++){const lv=reduced?.6:.3+.6*Math.abs(Math.sin(t/260+k*1.3));onL(b,.15+k*.15,.25+k*.15,.12,.12+.4*lv,['#ff5a5a','#ffc93d','#5fd068','#4aa8ff','#a77bff'][k])}onL(b,.15,.85,.62,.9,'#fff0a8');for(let k=0;k<4;k++)onL(b,.2+k*.17,.3+k*.17,.7,.82,'#b8860b')}},
 bonsai:{w:1,d:1,draw:(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);blk(i+.22,j+.3,.56,.4,TH*.3,'#4a5266');g.strokeStyle='#6a4428';g.lineWidth=P*1.5;g.beginPath();g.moveTo(x,y-TH*.35);g.lineTo(x,y-TH*1.1);g.lineTo(x-TW*.2,y-TH*1.5);g.moveTo(x,y-TH*.8);g.lineTo(x+TW*.18,y-TH*1.25);g.stroke();
  for(const [dx,dy,c] of [[-.2,1.6,'#5fd068'],[.18,1.35,'#5fe0c0'],[0,1.75,'#7be37b']])ell(x+dx*TW,y-dy*TH,TW*.16,TH*.24,c);for(const [dx,dy] of [[0,1.1],[-.2,1.5],[.18,1.25]])ell(x+dx*TW,y-dy*TH,P*1.3,P*1.3,'#ffffff')}},
 keycap:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH}=room,pr=reduced?0:Math.max(0,Math.sin(t/900))**20*TH*.12;blk(i+.12,j+.12,.76,.76,TH*.75-pr,'#e8e4f0');const tp=[i+.22,j+.22,.56,.56,TH*.12,TH*.75-pr];blk(...tp.slice(0,5),'#f4f1fa',{lift:tp[5],ao:false});
  const [kx,ky]=ptTop(tp,.5,.5);g.fillStyle='#4aa8ff';g.font=`bold ${Math.round(TH*.55)}px ui-monospace,monospace`;g.textAlign='center';g.textBaseline='middle';g.fillText('⌘',kx,ky);g.textAlign='left';g.textBaseline='alphabetic'}},
 floppy:{w:1,d:1,draw:(i,j)=>{const {TH}=room;['#4aa8ff','#ff5a5a','#3a3548','#ffc93d'].forEach((c,k)=>{const b=[i+.2+(k%2)*.06,j+.2-(k%2)*.04,.58,.58,TH*.12,TH*.13*k];blk(...b.slice(0,5),c,{lift:b[5],ao:!k});onTop(b,.25,.75,.05,.4,'#c9c9d6');onTop(b,.2,.8,.6,.95,'#ffffff')})}},
 tabtower:{w:1,d:1,draw:(i,j)=>{const {TH}=room;['#4285f4','#34a853','#fbbc05','#ea4335','#4285f4'].forEach((c,k)=>up(TH*.3*k,()=>box(i+.15+(k%2)*.08,j+.2,.65,.55,TH*.28,c,'#2a2a3a55','#00000022')));up(TH*1.5,()=>box(i+.3,j+.3,.35,.3,TH*.12,'#ffffff','#ccd','#eef'))}},
 boombox:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room;box(i+.1,j+.25,.8,.5,TH*.9,'#2b2b33','#121217','#1c1c22');const [x,y]=iso(i-.05,j+.25),pump=1+.12*Math.max(0,Math.sin(t/250));for(const dx of [-.16,.14]){g.fillStyle='#0b0b0f';g.beginPath();g.ellipse(x+dx*TW,y-TH*.45,TW*.13*pump,TH*.24*pump,0,0,7);g.fill();g.fillStyle='#1ed760';g.fillRect(sx(x+dx*TW),sx(y-TH*.45),room.P,room.P)}up(TH*.9,()=>box(i+.3,j+.4,.4,.15,TH*.3,'#3a3a44','#18181f','#26262e'))}},
 lion:{w:1,d:1,draw:(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW}=room,bob=Math.sin(t/900)*room.P;g.fillStyle='#c4702a';g.beginPath();g.ellipse(x,y-TH*.8+bob,TW*.3,TH*.62,0,0,7);g.fill();g.fillStyle='#ffb347';g.beginPath();g.ellipse(x,y-TH*.78+bob,TW*.2,TH*.42,0,0,7);g.fill();g.fillStyle='#3b2a5c';g.fillRect(sx(x-TW*.08),sx(y-TH*.9+bob),room.P,room.P);g.fillRect(sx(x+TW*.06),sx(y-TH*.9+bob),room.P,room.P);g.fillStyle='#ff8fa0';g.fillRect(sx(x-room.P/2),sx(y-TH*.72+bob),room.P*2,room.P)}},
 compass:{w:2,d:2,flat:true,draw:(i,j)=>{const [x,y]=iso(i+.5,j+.5),{TW,TH}=room;g.fillStyle='#2a6fd6';g.beginPath();g.ellipse(x,y,TW*.85,TH*.85,0,0,7);g.fill();g.fillStyle='#e6f1ff';g.beginPath();g.ellipse(x,y,TW*.72,TH*.72,0,0,7);g.fill();g.fillStyle='#ff4d4d';g.beginPath();g.moveTo(x,y-TH*.6);g.lineTo(x+TW*.08,y);g.lineTo(x-TW*.08,y);g.fill();g.fillStyle='#9aa8c0';g.beginPath();g.moveTo(x,y+TH*.6);g.lineTo(x+TW*.08,y);g.lineTo(x-TW*.08,y);g.fill()}},
 foxplush:{w:1,d:1,draw:(i,j)=>{const [x,y]=iso(i,j),{TH,TW}=room;g.fillStyle='#ff7a2a';g.beginPath();g.ellipse(x,y-TH*.55,TW*.24,TH*.45,0,0,7);g.fill();g.beginPath();g.moveTo(x-TW*.2,y-TH*.85);g.lineTo(x-TW*.12,y-TH*1.25);g.lineTo(x-TW*.02,y-TH*.9);g.moveTo(x+TW*.2,y-TH*.85);g.lineTo(x+TW*.12,y-TH*1.25);g.lineTo(x+TW*.02,y-TH*.9);g.fill();g.fillStyle='#fff3e6';g.beginPath();g.ellipse(x,y-TH*.42,TW*.12,TH*.2,0,0,7);g.fill();g.fillStyle='#ff7a2a';g.beginPath();g.ellipse(x+TW*.3,y-TH*.3,TW*.14,TH*.2,.6,0,7);g.fill();g.fillStyle='#ffffff';g.beginPath();g.ellipse(x+TW*.38,y-TH*.38,TW*.06,TH*.1,.6,0,7);g.fill()}},
 headset:{w:1,d:1,draw:(i,j)=>{const {TH,TW}=room;box(i+.4,j+.4,.2,.2,TH*1.1,'#3a3a4a','#1e1e28','#2a2a36');const [x,y]=iso(i,j);g.strokeStyle='#5865f2';g.lineWidth=room.P*2;g.beginPath();g.arc(x,y-TH*1.15,TW*.18,Math.PI,0);g.stroke();g.fillStyle='#5865f2';g.fillRect(sx(x-TW*.22),sx(y-TH*1.2),room.P*3,room.P*4);g.fillRect(sx(x+TW*.16),sx(y-TH*1.2),room.P*3,room.P*4)}},
 shapes:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room,[x,y]=iso(i,j);box(i+.2,j+.2,.6,.6,TH*.35,'#ffffff','#c9c9d6','#e3e3ec');const r=Math.sin(t/1200)*.2;g.fillStyle='#f24e1e';g.beginPath();g.arc(x-TW*.12,y-TH*.9,TW*.1,0,7);g.fill();g.fillStyle='#a259ff';g.save();g.translate(x+TW*.1,y-TH*.95);g.rotate(r);g.fillRect(-TW*.08,-TW*.08,TW*.16,TW*.16);g.restore();g.fillStyle='#0acf83';g.beginPath();g.moveTo(x,y-TH*1.55);g.lineTo(x+TW*.1,y-TH*1.15);g.lineTo(x-TW*.1,y-TH*1.15);g.fill()}},
 codedesk:{w:2,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room;box(i,j+.1,2,.8,TH*.7,'#3a3f55','#1e2233','#2a2f44');up(TH*.7,()=>{box(i+.5,j+.3,1,.2,TH*.9,'#1b1f2e','#0d0f18','#141826')});const [x,y]=iso(i+.5,j+.1);const cols=['#7aa2f7','#9ece6a','#e0af68','#bb9af7','#7dcfff'];for(let k=0;k<5;k++){g.fillStyle=cols[(k+Math.floor(t/700))%5];g.fillRect(sx(x-TW*.3+(k%2)*room.P*2),sx(y-TH*1.5+k*room.P*1.4),room.P*(4+(k*3)%5),room.P)}}},
 crt:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room;box(i+.1,j+.1,.8,.8,TH*1.1,'#e8dcc4','#a89a80','#c9bba0');const [x,y]=iso(i-.1,j+.3);g.fillStyle='#0b1a10';g.fillRect(sx(x-TW*.22),sx(y-TH*.95),sx(TW*.3),sx(TH*.45));g.fillStyle='#4dff88';g.fillRect(sx(x-TW*.18),sx(y-TH*.85),room.P*2,room.P);if(Math.floor(t/500)%2)g.fillRect(sx(x-TW*.18)+room.P*3,sx(y-TH*.85),room.P,room.P*2)}},
 bricks:{w:1,d:1,draw:(i,j)=>{const {TH}=room;['#e2231a','#0d69ab','#f5cd30','#4b974b'].forEach((c,k)=>up(TH*.32*k,()=>box(i+.18+(k%2?.1:0),j+.18,.6,.6,TH*.3,c,'#00000055','#00000033')));const [x,y]=iso(i,j);g.fillStyle='#4b974b';g.fillRect(sx(x-room.TW*.08),sx(y-TH*1.45),room.P*2,room.P);g.fillRect(sx(x+room.TW*.04),sx(y-TH*1.45),room.P*2,room.P)}},
 donut:{w:1,d:1,draw:(i,j)=>{const [x,y]=iso(i,j),{TH,TW}=room;g.fillStyle='#d9a066';g.beginPath();g.ellipse(x,y-TH*.45,TW*.38,TH*.5,0,0,7);g.fill();g.fillStyle='#ff8fd8';g.beginPath();g.ellipse(x,y-TH*.55,TW*.33,TH*.4,0,0,7);g.fill();g.fillStyle='#d9a066';g.beginPath();g.ellipse(x,y-TH*.55,TW*.1,TH*.12,0,0,7);g.fill();['#59f0ff','#ffe58a','#ffffff','#7be37b','#c9a8ff'].forEach((c,k)=>{g.fillStyle=c;const a=k*1.3;g.fillRect(sx(x+Math.cos(a)*TW*.22),sx(y-TH*.55+Math.sin(a)*TH*.26),room.P*2,room.P)})}},
 crystal:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room;box(i+.1,j+.2,.8,.6,TH*1.6,'#5a4a7a','#2e2442','#3e3258');const [x,y]=iso(i-.1,j+.2);for(let k=0;k<3;k++){g.fillStyle=['#a78bfa','#c4b5fd','#7c3aed'][k];g.globalAlpha=.8+.2*Math.sin(t/600+k);g.beginPath();const cx=x-TW*.15+k*TW*.14,cy=y-TH*(.6+(k%2)*.7);g.moveTo(cx,cy-TH*.35);g.lineTo(cx+TW*.06,cy);g.lineTo(cx-TW*.06,cy);g.fill()}g.globalAlpha=1}},
 spark:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room,[x,y]=iso(i,j);g.fillStyle='#8a6a5a';g.fillRect(x-1.5,y-TH*1.9,3,TH*1.8);g.save();g.translate(x,y-TH*2.1);g.rotate(t/3000);g.fillStyle='#d97757';g.shadowColor='#ffb38a';g.shadowBlur=14;for(let k=0;k<8;k++){g.rotate(Math.PI/4);g.fillRect(-room.P,-TW*.16,room.P*2,TW*.16)}g.shadowBlur=0;g.restore()}},
 synth:{w:2,d:1,draw:(i,j)=>{const {TH,TW}=room;box(i+.4,j+.4,.15,.2,TH*.6,'#3a3a44','#18181f','#26262e');box(i+1.45,j+.4,.15,.2,TH*.6,'#3a3a44','#18181f','#26262e');up(TH*.6,()=>{box(i,j+.25,2,.5,TH*.2,'#2b2b33','#121217','#1c1c22');const A=corner(i+.1,j+.75),B=corner(i+1.9,j+.75);for(let k=0;k<14;k++){const u=k/14;g.fillStyle=k%3===1?'#1a1a1f':'#ffffff';g.fillRect(sx(lerp(A[0],B[0],u)),sx(lerp(A[1],B[1],u)-room.TH*.2),room.P*2,room.P*2)}})}},
 minicab:{w:1,d:1,draw:(i,j,w,d,t)=>FURNI.cabinet(i,j,w,d,t)},
 easel:{w:1,d:1,draw:(i,j,w,d,t)=>{const {TH,TW}=room,[x,y]=iso(i,j);g.strokeStyle='#a8794a';g.lineWidth=room.P;g.beginPath();g.moveTo(x-TW*.2,y);g.lineTo(x,y-TH*2);g.lineTo(x+TW*.2,y);g.stroke();g.fillStyle='#ffffff';g.fillRect(sx(x-TW*.24),sx(y-TH*1.9),sx(TW*.48),sx(TH*.9));['#ff8fd8','#59f0ff','#ffe58a','#7be37b'].forEach((c,k)=>{g.fillStyle=c;g.fillRect(sx(x-TW*.18+k*TW*.1),sx(y-TH*(1.7-(k%2)*.3)),room.P*3,room.P*2)})}},
 phonebooth:{w:1,d:1,draw:(i,j)=>{const {TH,TW}=room;box(i+.1,j+.1,.8,.8,TH*2.6,'#34c759','#1f7a36','#28a048');const [x,y]=iso(i-.1,j+.3);g.fillStyle='#c9f7d6';g.fillRect(sx(x-TW*.2),sx(y-TH*2.1),sx(TW*.28),sx(TH*1.4));g.fillStyle='#ffffff';g.fillRect(sx(x-TW*.12),sx(y-TH*2.45),room.P*5,room.P*2)}}};
for(const [id,d] of Object.entries(DECOR))FURNI['d_'+id]=d.draw;
const DEFAULT_LAYOUT=[{id:'bed',i:0,j:0},{id:'desk',i:6,j:0},{id:'lamp',i:9,j:3},{id:'rug',i:3,j:4},{id:'beanbag',i:7,j:6},{id:'plant',i:0,j:9},{id:'plant',i:9,j:9}];
const readLS=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}},writeLS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let myLayout=Array.isArray(COS.placed)&&COS.placed.length?COS.placed:readLS('blipRoom')||DEFAULT_LAYOUT.slice(),homeOwner=null,decorating=false,placing=null;
const unlockedSet=new Set(COS.unlocked||[]),owned=id=>!!DECOR[id]&&(BASIC_IDS.includes(id)||unlockedSet.has(id));
const BASICS=[['bed','Bed'],['couch','Couch'],['rug','Rug'],['desk','Desk'],['beanbag','Beanbag'],['lamp','Lamp'],['plant','Plant'],['flowerpot','Flower Pot'],['tree','Tree']],BASIC_IDS=BASICS.map(b=>b[0]);
// a friend's room (preview): their own pick of cosmetics, the same every visit
function friendLayout(name){let h=7;for(const ch of name)h=(h*31+ch.charCodeAt(0))>>>0;ids=CATALOG.map(c=>c.id),pick=[ids[h%ids.length],ids[(h>>5)%ids.length],ids[(h>>10)%ids.length]];
 return [{id:'bed',i:0,j:0},{id:'rug',i:3,j:4},{id:'plant',i:9,j:9},{id:pick[0],i:6,j:0},{id:pick[1],i:9,j:4},{id:pick[2],i:1,j:7},{id:'beanbag',i:6,j:7}]}
function homeFurni(list){return list.filter(p=>DECOR[p.id]).map(p=>{const d=DECOR[p.id];return ['d_'+p.id+(p.b&&d.back?'#b':''),p.i,p.j,p.f?d.d:d.w,p.f?d.w:d.d,d.flat?-1:undefined,p.f?1:0,p]})}
function rebuildHome(){const h=ROOMS.home;h.furni=homeFurni(homeOwner?homeOwner.layout:myLayout);h.name=clubhouse?`${clubhouse.name} Clubhouse`:homeOwner?`${homeOwner.name}’s Room`:'Your Room';h.greet=homeOwner?`welcome to my room :D`:'home sweet home :)';if(theme===h)setBlocked()}
// Group clubhouses (owner, 2026-10-30, playtest build F8; Habbo room rights, everyone in the group by default): a group
// chat's shared room. With decorating rights, the room's layout stands in for yours while you're inside, so Decorate works
// as usual and saves go to the group; your own room comes back when you leave. Pieces remember who placed them.
let clubhouse=null,personalLayout=null,clubSaveT=0;
async function visitClub(g){if(switching)return;let v;try{v=await shopApi('club-get',{group:g.id})}catch(e){toast(cleanErr(e));return}if(!v||v.notReady){toast('Group clubhouses open soon for the playtest.');return}if(v.signedOut){toast('Sign in to Blip Online to visit your group’s clubhouse.');return}
 const layout=Array.isArray(v.layout)?v.layout:[];if(clubhouse)leaveClub();closePanels();
 if(v.can_edit){personalLayout=myLayout.slice();myLayout.length=0;myLayout.push(...layout);clubhouse={id:g.id,name:v.name||g.name,owner:!!v.owner,rights:v.rights||'all'};homeOwner=null}
 else{clubhouse={id:g.id,name:v.name||g.name,owner:!!v.owner,rights:v.rights||'all',view:true};homeOwner={id:g.id,name:v.name||g.name,layout,style:v.style||''}}
 switching={key:'home',start:performance.now(),club:true};sfx.door();toast(v.can_edit?`${clubhouse.name} Clubhouse: everyone in the group can decorate. Press Decorate.`:`${clubhouse.name} Clubhouse: only the group’s creator decorates here.`)}
function leaveClub(){if(!clubhouse)return;if(!clubhouse.view&&personalLayout){myLayout.length=0;myLayout.push(...personalLayout)}personalLayout=null;if(clubhouse.view)homeOwner=null;clubhouse=null;rebuildHome()}
function saveClub(){if(!clubhouse||clubhouse.view)return;const meId=spaceMe?.id||'';for(const p of myLayout)if(!p.by&&meId)p.by=meId;rebuildHome();clearTimeout(clubSaveT);
 clubSaveT=setTimeout(()=>shopApi('club-save',{group:clubhouse.id,layout:myLayout,style:styleId}).catch(e=>{toast(cleanErr(e));shopApi('club-get',{group:clubhouse.id}).then(v=>{if(clubhouse&&Array.isArray(v?.layout)){myLayout.length=0;myLayout.push(...v.layout);rebuildHome()}}).catch(()=>{})}),600)}
async function setClubRights(r){if(!clubhouse?.owner)return;try{await shopApi('club-rights',{group:clubhouse.id,rights:r});clubhouse.rights=r;toast(r==='owner'?'Only you decorate the clubhouse now.':'Everyone in the group can decorate the clubhouse.');openRoomInfo()}catch(e){toast(cleanErr(e))}}
function saveLayout(){if(clubhouse){saveClub();return}writeLS('blipRoom',myLayout);window.worldWin?.saveRoom?.(myLayout).catch(()=>{});if(SPACE&&spaceMe)window.worldWin.space.send('room-layout',{layout:myLayout,style:styleId}).catch(()=>{})}
// f: the piece is turned to face the other way (owner, 2026-10-20), which swaps its width and depth on the floor
const footprint=(id,i,j,f)=>{const d=DECOR[id],w=f?d.d:d.w,dd=f?d.w:d.d,out=[];for(let a=i;a<i+w;a++)for(let b=j;b<j+dd;b++)out.push([a,b]);return out};
function canPlace(id,i,j,f=false){const taken=new Set();for(const p of myLayout)if(!DECOR[p.id].flat||DECOR[id].flat)for(const [a,b] of footprint(p.id,p.i,p.j,p.f))taken.add(a+','+b);
 return footprint(id,i,j,f).every(([a,b])=>a>=0&&b>=0&&a<N&&b<N&&(DECOR[id].flat||!taken.has(a+','+b)))}
function decorAt(i,j){for(let k=myLayout.length-1;k>=0;k--){const p=myLayout[k];if(footprint(p.id,p.i,p.j,p.f).some(([a,b])=>a===i&&b===j))return k}return -1}
function paintDecor(){const list=$('dec-list');const counts={};for(const p of myLayout)counts[p.id]=(counts[p.id]||0)+1;
 const item=(id,name,sub,on,lock)=>{const b=document.createElement('button');b.type='button';b.className='nav-room'+(placing===id?' on':'')+(lock?' locked':'');b.disabled=lock;const n=document.createElement('span');n.textContent=name;const c=document.createElement('small');c.textContent=sub;b.append(n,c);
  b.dataset.id=id;b.onpointerdown=()=>{if(!lock){placing=id;dragList=true}};b.onclick=()=>{placing=placing===id?null:id;paintDecor();toast(placing?`Click a spot to place the ${name} (or drag it straight into the room). Drag anything you placed to move it; Delete puts it away.`:'Placing cancelled.')};return b};
 const base=[['bed','Bed'],['rug','Rug'],['desk','Desk'],['lamp','Lamp'],['plant','Plant'],['beanbag','Beanbag']].map(([id,name])=>item(id,name,counts[id]?`${counts[id]} placed`:'basic',true,false));
 const unl=CATALOG.filter(c=>unlockedSet.has(c.id)).map(c=>item(c.id,c.name,counts[c.id]?'placed':`from ${c.from}`,true,false));
 const locked=CATALOG.filter(c=>!unlockedSet.has(c.id)).map(c=>item(c.id,c.name,`use ${c.from} to unlock`,false,true));
 const head=t=>{const h=document.createElement('b');h.textContent=t;return h};
 list.replaceChildren(head('Basics'),...base,head(`Unlocked (${unl.length})`),...unl,head(`Locked (${locked.length})`),...locked);
 $('dec-note').textContent=COS.preview?'Preview: these unlocks are examples. In the app they come from the apps you use.':'Unlocked from the apps you use on this Mac. Only which cosmetics you have is kept.'}
function openDecor(){closePanels();decorating=true;placing=null;decMode='furnish';paintDecor();$('decor').hidden=false;$('btn-decor').setAttribute('aria-expanded','true')}
function decorClick(i,j){if(!decorating||homeOwner||!theme.home)return false;
 if(placing){if(!canPlace(placing,i,j)){toast('That spot is taken. Try another.');return true}myLayout.push({id:placing,i,j});saveLayout();rebuildHome();sfx.pop();placeOk(i,j);paintDecor();return true}
 const k=decorAt(i,j);if(k>=0){const [p]=myLayout.splice(k,1);saveLayout();rebuildHome();sfx.bump();toast(`Picked up the ${DECOR[p.id].name||CATALOG.find(c=>c.id===p.id)?.name||p.id}.`);paintDecor();return true}return false}
const placeOk=(i,j)=>{const [x,y]=iso(i,j);for(let k=0;k<10;k++)sparks.push({x,y,vx:(Math.random()-.5)*3,vy:-1-Math.random()*2,life:1,c:pick(['#ffe58a','#59f0ff','#ff8fd8'])})};
let sparks=[];
function drawSparks(){for(const s of sparks){s.x+=s.vx;s.y+=s.vy;s.vy+=.08;s.life-=.025;g.globalAlpha=Math.max(0,s.life);g.fillStyle=s.c;g.fillRect(s.x,s.y,3,3)}g.globalAlpha=1;sparks=sparks.filter(s=>s.life>0)}
for(const c of CATALOG)DECOR[c.id].name=c.name;

// ---- A game or a toy in every world (owner, 2026-10-16): Star Catch on the Rooftop, Whack-a-Blip in the Arcade, a
// Dance-off in the Club, wishes in the Plaza fountain, rubber ducks in the Hot Spring. (The Café has coffee, the Study
// its focus timer, your room decorating.) Scores are local for now; Blip Online would make them a shared board.
// The Arcade offers Whack-a-Blip again, the Café Latte Drop, and the Hot Spring Steam Breath or a rubber duck (owner plan,
// 2026-10-29: Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md; mini-games.js).
const GAMES={rooftop:['⭐','Star catch'],club:['🕺','Dance-off'],plaza:['🪙','Make a wish'],spring:['♨️','Unwind'],arcade:['🕹️','Arcade games'],cafe:['☕','Café games']};
const best=k=>+(readLS('blipBest')||{})[k]||0,setBest=(k,v)=>{const b=readLS('blipBest')||{};if(v>(+b[k]||0)){b[k]=v;writeLS('blipBest',b);return true}return false};
// In a shared Hang out the board is real: everyone's bests (they travel with presence), and a finished round is announced
// to the room. Elsewhere the stand-ins get friendly made-up scores, as before.
const GAME_NAMES={stars:'Star catch',dance:'Dance-off',ddr:'DDR',whack:'Whack-a-Blip',latte:'Latte Drop',flappy:'Flappy Blip',beat:'Beat Lane',duck:'Duck Drift',pinball:'Bloom Ball',comet:'Comet Cleanup',tower:'Blip Tower'},myBests=()=>Object.fromEntries(Object.keys(GAME_NAMES).map(k=>[k,best(k)]));
// Every game ends the same way (owner, 2026-10-29, audit H): one results card in the world kit with your score, your
// best, the room's leaderboard and Play again / Close. Online, the score also goes to the room (coins and quests come
// from Blip Online); offline, the board is just you.
// ---- Arcade stars (owner 2026-12-10, docs/proposal-stars-tickets.md): games pay stars like arcade tickets, 1 to 20 a round by
// score, up to 200 a day; the Star Counter in the Arcade trades them for the arcade prizes or for coins (4 stars = 1 coin).
// Part 1 keeps them in this browser (localStorage blipStars); the server part waits for the big Supabase update.
let starW=BlipStars.fresh(readLS('blipStars')||{});
function paintStars(bump){const n=$('star-count');if(n)n.textContent=starW.stars.toLocaleString();const b=$('btn-stars');if(b&&bump){b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}if(mini?.counter)paintCounter()}
function saveStars(){writeLS('blipStars',starW)}
// Web extras on the player's account (owner 2026-12-11, the big Supabase update; web-shop.js, supabase/proposed/2026-12-11_web_extras.sql):
// stars, the wish, the advent doors and the wish/advent cosmetics. null until the server answers; the desktop app and guests keep this browser's copy.
let extras=null;const extrasOn=()=>!!extras;
function takeExtras(v){if(!v||v.notReady||v.signedOut||typeof v.stars!=='number')return false;extras=v;starW={stars:v.stars,today:v.stars_today,day:BlipStars.dayOf()};
 arcadeOwned.clear();for(const id of [...(v.special||[]),...(v.prizes||[])]){arcadeOwned.add(String(id));shopSt.owned.add(String(id))}if(Number.isFinite(+v.coins)){shopSt.coins=+v.coins;paintCoins()}paintStars();return true}
let extrasAt=-1e9;function loadExtras(force){if(!window.worldWin?.shop||(!force&&performance.now()-extrasAt<20000))return Promise.resolve(extrasOn());extrasAt=performance.now();
 return Promise.resolve().then(()=>window.worldWin.shop('extras')).then(takeExtras).catch(()=>false)}
function payStars(key,score){if(extrasOn()){const can=BlipStars.forRound(key,score),want=Math.min(can,Math.max(0,BlipStars.DAILY-starW.today));
  window.worldWin.shop('stars-earn',{game:key,score}).then(v=>{if(v&&typeof v.stars==='number'){starW.stars=v.stars;starW.today=v.stars_today;paintStars(v.added>0)}}).catch(()=>{});
  return {added:want,capped:!want&&can>0}}
 const r=BlipStars.earn(starW,key,score);starW=r.wallet;saveStars();if(r.added)paintStars(true);return {added:r.added,capped:!r.added&&BlipStars.forRound(key,score)>0}}
function scoreboard(key,mine,unit,again){const newBest=setBest(key,mine);let rows=[['You',best(key)]],sent=null;const stars=payStars(key,mine);
 if(SPACE){rows=spacePeople.map(p=>[p.name,+(p.bests?.[key])||0]).filter(r=>r[1]>0).concat(rows).sort((a,b)=>b[1]-a[1]);sent=window.worldWin.space.send('score',{game:key,score:mine,best:newBest,room:roomTag()}).catch(()=>null)}
 const place=rows.findIndex(r=>r[0]==='You')+1;if(rows.length>1&&place===1&&mine>0)earn('champ');
 if(rows.length>1&&place===1){emote(me,'dance');(SPACE?sayAll:t=>say(me,t))(newBest?'new record (8)':'GG (8)')}else if(rows.length>1)(SPACE?sayAll:t=>say(me,t))('one more go?');
 showResult({unit,mine,newBest,best:best(key),rows,place,again,stars});
 // The server-wide board (public servers share one; a personal server keeps its own, saved on the server) replaces the live-room list once it arrives.
 if(sent)sent.then(r=>{const b=r&&r.board;if(!b||!Array.isArray(b.rows)||!b.rows.length||$('result-card').hidden)return;const my=spaceMe&&spaceMe.id;
  if(arcadeBoard&&b.game)arcadeBoard.games[b.game]=b.rows.slice(0,3);const rws=b.rows.map(x=>[x.id&&x.id===my?'You':x.name,x.score]),pl=b.me?b.me.rank:rws.length+1;
  showResult({unit,mine,newBest,best:b.me?b.me.score:best(key),rows:rws,place:pl,again,stars,sub:pl===1?(b.scope==='host'?'Top of this server':'Top of the public servers'):`#${pl} ${b.scope==='host'?'on this server':'on the public servers'}`})})}
let resultTimer=0;
function arrivalBadges(){earn('hatched');const v=new Set(readLS('blipVisited')||[]);v.add(roomKey);writeLS('blipVisited',[...v]);if(['rooftop','cafe','arcade','study','spring','club','plaza'].every(k=>v.has(k)))earn('explorer');const h=new Date().getHours();if(h<4)earn('nightowl');
 if(SPACE&&spacePeople.filter(p=>p.room===roomTag()&&myFriends.has(p.id)).length>=3)earn('crowd')}
function sharedSong(tr){earn('opening');writeLS('blipFavSong',`${tr.title}${tr.artist?' · '+tr.artist:''}`.slice(0,60));lastTracked=''}
function showResult({unit,mine,newBest,best:b,rows,place,again,sub,stars}){const card=$('result-card');clearTimeout(resultTimer);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
 const head=el('p','rc-unit',unit),big=el('b','rc-score',String(mine)),tag=el('span','rc-tag',newBest?'New best!':`Best ${b}`);if(newBest)tag.classList.add('new');
 const list=el('ol','rc-board');if(rows.length>1)for(const [n,v] of rows.slice(0,5)){const li=el('li',n==='You'?'me':'');li.append(el('span','',n),el('b','',String(v)));list.append(li)}
 const acts=el('div','rc-acts');if(again){const a=el('button','rc-again','Play again');a.type='button';a.onclick=()=>{hideResult();again()};acts.append(a)}const c=el('button','rc-close','Close');c.type='button';c.onclick=()=>{hideResult();if(!$('game').hidden)closeMini()};acts.append(c); /* Close ends the mini game too (owner 2026-12-10) */
 const side=!$('game').hidden,gr=side&&$('game').getBoundingClientRect();Object.assign(card.style,side?{left:Math.round(gr.left+gr.width/2)+'px',top:Math.round(gr.top+gr.height*.3)+'px'}:{left:'',top:''}); /* over a game: in its middle, below the game's own title and above its buttons */
 const st=stars?.added?el('span','rc-stars',`+${stars.added} star${stars.added===1?'':'s'}`):stars?.capped?el('span','rc-stars done','Today’s 200 stars are in'):null;
 card.replaceChildren(head,big,tag,...(st?[st]:[]),...(rows.length>1?[el('p','rc-sub',sub||(place===1?'Top of the room':`#${place} in this room`)),list]:[]),acts);card.hidden=false;requestAnimationFrame(()=>card.classList.add('in'));
 (again?card.querySelector('.rc-again'):c).focus({preventScroll:true});resultTimer=setTimeout(hideResult,again?15000:9000)}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('result-card').hidden){e.stopImmediatePropagation();hideResult()}},true);
function hideResult(){const card=$('result-card');clearTimeout(resultTimer);card.classList.remove('in');setTimeout(()=>{if(!card.classList.contains('in'))card.hidden=true},reduced?0:250)}
let game=null;
// Real Blip looks for game customers (Order Up): look i of BlipLooks.LOOKS, as drawn in the rooms.
window.blipLook=i=>{const L=BlipLooks.LOOKS;return sprite(L[((i|0)%L.length+L.length)%L.length].id)};
// The player's own Blip for the game screens (owner: the games use the real Blip, 2026-12-09): look, top and hat as in the
// room, on a transparent canvas 30 art pixels wide. game-scenes.js draws it where a still had the stand-in Blip.
{const cache={};window.blipMe=()=>{const k=myLook+'|'+(mySty.h||'');if(cache[k])return cache[k];const P=2,w=30*P,h=Math.round(w*ASPECT),top=12*P,c=document.createElement('canvas');c.width=w;c.height=h+top;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(sprite(myLook,mySty.h),0,top,w,h);
 if(mySty.h&&mySty.h!=='none'){try{const A=BlipFit.hat(art,myLook,mySty.h);BlipStyle.drawHat(x,mySty.h,w/2+(A.cx-15)*P,top+A.top*P,P,0,A.grow)}catch{}}return cache[k]=c}}
function startSocialGame(kind){lattePanel(kind==='stars'?'Star Catch':'Dance-off',kind);mini=BlipSocialGames.play($('minig'),kind,{reduced,beat:clubBeat,bpm:clubBpm,sfx:k=>k==='hit'?sfx.pop():sfx.bump(),onDone:score=>{closeMini();if(kind==='dance'&&score>=40)earn('dancer');scoreboard(kind,score,kind==='stars'?'Stars caught':'Dance score',()=>startSocialGame(kind))}})}
function startGame(){if(game)return;const k=roomKey;closePanels();
 if(k==='rooftop'){startSocialGame('stars');return}
 else if(k==='arcade'){arcadeMenu();return}
 else if(k==='club'){startSocialGame('dance');return}
 else if(k==='plaza'){wish();return}
 else if(k==='spring'){openSpring();return}
 else if(k==='cafe'){openCafe();return}
 paintGameBtn()}
function endGame(){const gm=game;game=null;paintGameBtn();if(gm.k==='rooftop')scoreboard('stars',gm.score,'Stars caught',()=>startGame());if(gm.k==='club'){me.emote=null;if(gm.score>=40)earn('dancer');scoreboard('dance',gm.score,'Dance score',()=>startGame())}}
function paintGameBtn(){const gk=GAMES[roomKey]&&!(roomKey==='home');$('btn-play').hidden=true;if(gk){$('btn-play').firstElementChild.textContent=GAMES[roomKey][0];$('btn-play').lastElementChild.textContent=game?'Playing…':GAMES[roomKey][1];$('btn-play').disabled=!!game}
 $('btn-decor').hidden=!(theme.home&&!homeOwner)}   // only in your own room (owner, 2026-10-29); the map/menu "Decorate my room" shortcut still takes you home and opens it
function stepGames(now){if(!game)return;if(game.mini){if(game.k!==roomKey)closeMini();return}if(game.k!==roomKey){if(game.mini){closeMini();return}game=null;paintGameBtn();return}if(now>game.until){endGame();return}
 if(game.k==='rooftop'){if(now>game.next){game.next=now+rr(350,750);const [L]=[corner(0,N)],[R]=[corner(N,0)];game.stars.push({x:rr(L[0]+20,R[0]-20),y:hole.top+10,vy:rr(1.6,3),spin:rr(0,6),caught:0})}
  const floor=room.oy+N*room.TH*.6;for(const s of game.stars){if(s.caught){s.caught+=.05;continue}s.y+=s.vy;s.spin+=.05;if(s.y>floor)s.gone=1}game.stars=game.stars.filter(s=>!s.gone&&s.caught<1)}}
function drawGames(now){if(!game||game.mini)return;g.save();
 if(game.k==='rooftop'){for(const s of game.stars){const r=11*(1+(s.caught||0)*1.5);g.globalAlpha=1-(s.caught||0);g.translate(s.x,s.y);g.rotate(s.spin);g.fillStyle='#ffe58a';g.shadowColor='#ffe58a';g.shadowBlur=12;g.beginPath();for(let k=0;k<10;k++){const a=k*Math.PI/5,rr2=k%2?r*.45:r;g.lineTo(Math.cos(a)*rr2,Math.sin(a)*rr2)}g.closePath();g.fill();g.shadowBlur=0;g.setTransform(DPR,0,0,DPR,0,0)}}
 if(game.k==='club'){const b=clubBeat(now),lx=hole.cx-170,ly=hole.bot-104,w=340,hitX=lx+30,sp=70;g.globalAlpha=.92;g.fillStyle='#120a2acc';g.beginPath();g.roundRect(lx,ly,w,34,17);g.fill();g.strokeStyle='#ff5fd2';g.lineWidth=1.5;g.stroke();
  g.strokeStyle='#ffffff';g.lineWidth=2;g.beginPath();g.arc(hitX,ly+17,11,0,7);g.stroke();
  for(let k=Math.ceil(b);k<b+5;k++){const x=hitX+(k-b)*sp;if(x>lx+w-12)break;g.fillStyle=k%4===0?'#ff5fd2':'#59f0ff';g.beginPath();g.arc(x,ly+17,7,0,7);g.fill()}
  g.font='700 12px -apple-system,system-ui,sans-serif';g.fillStyle='#ffffff';g.textAlign='right';g.fillText(`${game.score}  ×${game.combo}`,lx+w-14,ly+21);
  if(game.pop&&now-game.pop.t<600){g.textAlign='center';g.globalAlpha=1-(now-game.pop.t)/600;g.fillStyle=game.pop.c;g.font='800 14px -apple-system,system-ui,sans-serif';g.fillText(game.pop.text,hitX,ly-6-(now-game.pop.t)/30)}}
 g.restore()}
function danceHit(){if(!game||game.mini||game.k!=='club')return;const now=performance.now(),b=clubBeat(now),ms=Math.abs(b-Math.round(b))*(60000/clubBpm());
 const [text,c,pts]=ms<70?['PERFECT','#ffe58a',3]:ms<150?['GOOD','#59f0ff',1]:['MISS','#ff6b8a',0];if(pts){game.combo++;game.score+=pts*Math.min(4,1+Math.floor(game.combo/8))}else game.combo=0;game.pop={text,c,t:now};if(pts===3)sfx.pop();else if(!pts)sfx.bump()}
function gameClick(x,y){if(!game||game.mini)return false;if(game.k==='rooftop'){for(const s of game.stars)if(!s.caught&&Math.hypot(s.x-x,s.y-y)<22){s.caught=.01;game.score++;sfx.ding();return true}return true}
 if(game.k==='club'){danceHit();return true}return false}
// Whack-a-Blip: a little cabinet game in a panel, Blips popping out of nine holes for 20 seconds
function openWhack(){closeMini();closePanels();showPanel('whack');const box=$('whack'),board=el('div','whack-board');box.replaceChildren(board);const holes=[],timeouts=new Set();let stopped=false;const later=(fn,ms)=>{const id=setTimeout(()=>{timeouts.delete(id);if(!stopped)fn()},ms);timeouts.add(id)};
 for(let k=0;k<9;k++){const b=el('button','hole');b.type='button';b.setAttribute('aria-label','Whack hole '+(k+1));const img=document.createElement('img');img.alt='';img.draggable=false;b.append(img);board.append(b);holes.push(b)}board.addEventListener('mousedown',e=>{if(e.detail>1)e.preventDefault()});BlipArcadeArt.decorate(box,'whack');
 const looks=BlipLooks.LOOKS.map(l=>l.id);let score=0,end=performance.now()+20000,timer=null;game={k:'arcade',mini:'whack',until:Infinity};paintGameBtn();$('game-title').textContent='Whack-a-Blip';$('game-close').textContent='Close';$('game').hidden=false;
 const stop=()=>{stopped=true;clearInterval(timer);for(const t of timeouts)clearTimeout(t);timeouts.clear()};mini={stop};
 const tick=()=>{const now=performance.now();$('game-score').textContent=`${score} · ${Math.max(0,Math.ceil((end-now)/1000))}s`;box._referenceWhack?.(score,Math.max(0,Math.ceil((end-now)/1000)));if(now>end){closeMini();scoreboard('whack',score,'Blips whacked',()=>openWhack());return}const h=pick(holes);if(!h.classList.contains('up')){h.firstChild.src=BlipLooks.dataUrl(art,pick(looks)); /* real Blips pop up (owner 2026-12-09) */h.classList.add('up');h.setAttribute('aria-label','Hit Blip in hole '+(holes.indexOf(h)+1));later(()=>{h.classList.remove('up');h.setAttribute('aria-label','Whack hole '+(holes.indexOf(h)+1))},rr(650,1000))}};
 for(const h of holes)h.onclick=()=>{if(stopped||!h.classList.contains('up'))return;h.classList.remove('up');h.classList.add('hit');later(()=>h.classList.remove('hit'),200);score++;sfx.pop()};$('game-close').onclick=closeMini;timer=setInterval(tick,420);tick()}
// The game panel holds Whack-a-Blip's holes or a mini-games.js canvas (Latte Drop, Steam Breath).
// The game panel sits in the middle of the room, except when your Blip is standing at an Arcade machine: then it docks to the
// side away from them, so you can watch your Blip play (owner, 2026-10-29)
// Games sit in the middle of the space between the top bar and the bottom bar, scaled up to fill it (owner 2026-12-10:
// "make the games centered and larger if possible"); never past 1.6x, and shrunk a little only if they would not fit.
function fitGame(){const gm=$('game');if(!gm)return;const bar=$('bar'),bt=bar&&bar.offsetHeight?bar.getBoundingClientRect().top:H-14,top=96,bot=Math.max(top+200,bt-12);
 const w=gm.offsetWidth,h=gm.offsetHeight;if(!w||!h){gm.style.left=W/2+'px';gm.style.top=(top+bot)/2+'px';gm.style.transform='translate(-50%,-50%)';return}
 const k=Math.max(.8,Math.min(1.6,(bot-top)/h,(W-32)/w));gm.style.left=W/2+'px';gm.style.right='';gm.style.top=(top+bot)/2+'px';gm.style.transformOrigin='50% 50%';gm.style.transform=`translate(-50%,-50%) scale(${k.toFixed(3)})`}
function dockGame(){fitGame()} /* arcade cabinets too: every game is centred and scaled up (owner 2026-12-10) */
function showPanel(which){$('game-close').hidden=false;$('game').classList.remove('reference-popup');$('minig').classList.remove('reference-scene');$('whack').classList.remove('reference-scene','reference-whack');dockGame();$('game').classList.remove('pin');$('whack').style.display=which==='whack'?'':'none';$('minig').hidden=which!=='minig'}
let mini=null;
function closeMini(){if(match){matchSend(match.state==='asking'?'cancel':'leave');match=null}mini?.stop();mini=null;$('game').hidden=true;$('game-close').textContent='Stop';if(game&&game.mini){game=null;paintGameBtn()}}
function openMini(kind){closePanels();showPanel('minig');mini?.stop();game={k:roomKey,mini:kind,until:Infinity};paintGameBtn();$('game').hidden=false;
 const status=(score,title)=>{$('game-score').textContent=score;if(title)$('game-title').textContent=title};
 $('game-title').textContent=kind==='latte'?'Latte Drop':'Steam Breath';$('game-score').textContent='';$('game-close').textContent='Close';$('game-close').onclick=closeMini;
 const sound={drop:()=>sfx.pop(),win:()=>sfx.ding(),lose:()=>sfx.bump()};
 // soft rising and falling tones follow the breath when sound is on, so eyes can close
 mini=BlipMini.breath($('minig'),{reduced,status,onClose:closeMini,cue:k=>{if(k==='in')tone([[330,.9,392]],'sine',.025);else if(k==='top')tone([[392,.4,440]],'sine',.02);else if(k==='out')tone([[392,1.6,262]],'sine',.025);else if(k==='done')tone([[523,.25],[659,.5]],'sine',.03)},
  onDone:v=>{say(me,'ahh… so calm');toast(v.before&&v.after?`Steam Breath done · calm ${v.before} → ${v.after}`:'Steam Breath done. Nice and slow.')}})}
// Latte Drop is played with someone (owner, 2026-10-29: "meant to be a multiplayer experience"): challenge a person in
// the same room, then moves travel as 'match' messages that main.cjs relays only to the person named. Blip is the
// practice partner when no one is around.
let match=null; /* {id, game:'latte'|'beat', with:{id,name}, state:'asking'|'playing', cfg} */
const matchSend=(kind,extra={})=>{if(match)specNoteMine(kind,extra);return match&&window.worldWin?.space?.send?.('match',{to:match.with.id,game:match.game||'latte',kind,id:match.id,...extra})?.catch(()=>{})};
const nameIn=id=>spacePeople.find(p=>p.id===id)?.name||'A friend';
const GAME_LABEL={latte:'Latte Drop',flappy:'Flappy Blip',beat:'Beat Lane',ddr:'Dance Pads',duck:'Duck Drift',pinball:'Bloom Ball',comet:'Comet Cleanup'};
function lattePanel(title,kind='latte'){closePanels();mini?.stop();mini=null;showPanel('minig');$('game').classList.toggle('pin',kind==='pinball'||kind==='comet'||kind==='tower'||kind==='claw'); /* Bloom Ball's panel gets a gold frame (owner mock-up, 2026-10-29) */game={k:roomKey,mini:kind,until:Infinity};paintGameBtn();
 $('game-title').textContent=title;$('game-score').textContent='';$('game-close').textContent='Close';$('game-close').onclick=closeMini;$('game').hidden=false}
function pickRow(name,sub,fn){const b=el('button','mini-pick');b.type='button';b.append(el('b','',name),el('span','',sub));b.onclick=fn;return b}
function worldPrompt(title,copy,action,run){if(game)return;lattePanel(title,'prompt');const w=el('div','mini-lobby');w.append(el('p','mini-about',copy),pickRow(action,'',()=>{closeMini();run()}),pickRow('Not now','Keep enjoying the room',closeMini));$('minig').replaceChildren(w);w.querySelector('button')?.focus()}
// G14 approved still (owner 2026-12-09): the wish card is the still's plate (game-art/wish.png) with the coin flying in live and the fortune on the card
// The wish (owner 2026-12-10, docs/proposal-wish-and-frostfall.md): one free wish a day, then 25 coins each. The coin goes in,
// the water stills and rings spread, the lamps dim, a bubble rises; tap it and it pops into your reward. Every wish gives an
// affirmation; most give coins, some give a wish-only cosmetic (Rare, Epic, Legendary; one is guaranteed by the 30th wish).
// Rarity shows by shape as well as colour: more rays in the burst and more stars on the prize line.
// The web wallet is kept in this browser (fakeShop), so coins work like the rest of the web shop for now; the cosmetics you
// win are saved in blipWish. A server version (make_wish) needs the owner's go-ahead for the database change.
const WISH_COST=25,WISH_PITY=30;
const AFFIRM=['You’re doing better than you think.','Someone is glad you exist today.','Small steps still count as moving.','You don’t have to earn rest.','Your weird is someone’s favourite thing.','It’s okay to start again. Again.','You make rooms warmer just by being in them.','Today you only need to do the next small thing.','You are allowed to take up space.','The way you care about things is a gift.','You’ve survived every hard day so far.','Being gentle with yourself counts as progress.','Your pace is a fine pace.','You’re someone’s good news today.','You are more than what you got done.','It’s brave to keep showing up.','Your ideas are worth saying out loud.','You deserve the kindness you give away.','Good things are allowed to happen to you.','You’re learning, and that’s the whole point.','Rest is part of the work.','You bring something nobody else can.','Even slow growth is growth.','You’re a masterpiece and a work in progress.','Somebody smiled because of you this week.','Your feelings make sense.','You’re not behind. You’re on your path.','Tiny wins are still wins.','It’s okay to ask for help.','You’re a good friend to have.'];
const WISH_RAYS={coins:8,lucky:12,rare:16,epic:22,legendary:30},WISH_STARS={rare:3,epic:4,legendary:5};
function wishData(){const v=readLS('blipWish')||{};return {day:+v.day||0,since:+v.since||0,owned:Array.isArray(v.owned)?v.owned.filter(id=>SHOP.find(id)?.item.wish):[]}}
const wishFree=()=>extrasOn()?!!extras.wish_free:wishData().day!==dayKey();
function wishRoll(free){const st=wishData(),r=Math.random(),T=free?[.62,.87,.97,.995]:[.70,.91,.98,.998];
 let tier=r<T[0]?'coins':r<T[1]?'lucky':r<T[2]?'rare':r<T[3]?'epic':'legendary';if(WISH_RAYS[q.get('wishtier')])tier=q.get('wishtier'); /* preview: ?wishtier=lucky|rare|epic|legendary */if(st.since>=WISH_PITY-1&&(tier==='coins'||tier==='lucky'))tier='rare';
 const out={tier,coins:0,item:null,dup:false,affirm:pick(AFFIRM),fortune:pick(FORTUNES)};
 if(tier==='coins')out.coins=20+Math.floor(Math.random()*21);else if(tier==='lucky')out.coins=100;
 else{const pool=SHOP.entries(true).filter(e=>SHOP.BY[e.item].wish&&e.rarity===tier),e=pool[Math.floor(Math.random()*pool.length)];out.item=e.id;out.dup=st.owned.includes(e.id)||fakeW.owned.includes(e.id);
  if(out.dup)out.coins=SHOP.REFUND[tier];else{st.owned.push(e.id);fakeW.owned.push(e.id)}}
 st.since=out.item?0:st.since+1;if(free)st.day=dayKey();writeLS('blipWish',st);fakeW.coins+=out.coins;refreshShop();return out}
// the room's fountain: the free wish plays at once; after that the card asks first
function wishOrAsk(){if(match)return true;if(wishFree())return false;wishAsk();return true}
function wishAsk(){lattePanel('Make a wish','wish');const w=wishCard(),c=w.querySelector('canvas');paintWishPlate(c,{dim:0});w.aff.textContent='Your free wish is used for today.';w.aff.classList.add('on');
 w.fort.textContent='A new free wish arrives tomorrow';w.fort.classList.add('on');wishActions(w,false)}
function wishCard(){const w=el('div','wish-card'),cv=document.createElement('canvas'),aff=el('p','wish-aff'),prize=el('p','wish-prize'),fort=el('p','wish-fortune'),acts=el('div','wish-acts'),pop=el('button','wish-pop');
 cv.width=640;cv.height=480;cv.setAttribute('role','img');cv.setAttribute('aria-label','The Plaza fountain at night.');pop.type='button';pop.hidden=true;pop.setAttribute('aria-label','Pop the bubble');
 aff.setAttribute('aria-live','polite');prize.setAttribute('aria-live','polite');w.append(cv,prize,aff,fort,pop);$('minig').replaceChildren(w,acts);Object.assign(w,{cv,aff,prize,fort,acts,pop});$('game-close').hidden=true;return w}
function wishActions(w,after){const coins=shopSt.coins??fakeW.coins,go=el('button','',`Wish again · ${WISH_COST} ●`);go.type='button';go.disabled=coins<WISH_COST;if(go.disabled)go.title='Not enough coins yet';if(extrasOn()&&extras.wishes_left<=0){go.disabled=true;go.textContent='10 wishes today: back tomorrow'}
 go.onclick=()=>{if(extrasOn()){wishPanel(false);return}if(fakeW.coins<WISH_COST)return;fakeW.coins-=WISH_COST;refreshShop();wishPanel(false)};const done=el('button','',after?'Done':'Not now');done.type='button';done.onclick=closeMini;w.acts.replaceChildren(go,done);done.focus()} /* Done closes the wish (owner 2026-12-10: Done did nothing; the top-right Close is hidden on the wish card) */
function paintWishPlate(cv,o){const g=cv.getContext('2d'),pl=paintWishPlate.img||(paintWishPlate.img=Object.assign(new Image(),{src:'game-art/wish.png'}));g.imageSmoothingEnabled=false;g.setTransform(4,0,0,4,0,0);
 const draw=()=>{if(pl.complete&&pl.naturalWidth)g.drawImage(pl,0,0,160,120);if(o.dim){g.fillStyle=`rgba(12,6,32,${o.dim*.45})`;g.fillRect(0,0,160,78);g.fillStyle=`rgba(12,6,32,${o.dim*.5})`;for(const [lx,ly] of [[22,30],[138,30]])g.fillRect(lx-8,ly-8,16,16)}};
 if(pl.complete)draw();else pl.onload=draw;return {g,pl,draw}}
function wishPanel(free){if(match)return;if(!extrasOn()){wishShow(free,wishRoll(free));return}
 window.worldWin.shop('wish').then(v=>{if(!v||v.notReady||!v.tier){toast('The wish isn’t ready yet. Try again soon.');return}extras.wish_free=false;extras.wishes_left=v.wishes_left;
  if(Number.isFinite(+v.balance)){shopSt.coins=+v.balance;paintCoins()}if(v.item&&!v.dup){arcadeOwned.add(v.item);shopSt.owned.add(v.item)}
  wishShow(!!v.free,{tier:v.tier,coins:+v.coins||0,item:v.item||null,dup:!!v.dup,affirm:pick(AFFIRM),fortune:pick(FORTUNES)})}).catch(e=>toast(e.message))}
function wishShow(free,res){lattePanel('Make a wish','wish');const w=wishCard(),cv=w.cv,{g,pl,draw:plate}=paintWishPlate(cv,{dim:0});
 const still=reduced||matchMedia('(prefers-reduced-motion: reduce)').matches,t0=performance.now(),C=[80,64],coinArc=u=>[30+u*31,60-Math.sin(u*Math.PI*.62)*34],LAND=[61,60];
 const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()},px=(x,y,c,s=1)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),s,s)};
 let phase=still?'reveal':'coin',popAt=still?t0:0,rays=WISH_RAYS[res.tier],bub={y:60};const parts=[];
 const prizeText=res.item?`${'★'.repeat(WISH_STARS[res.tier])}  ${res.tier.toUpperCase()} · ${SHOP.find(res.item).name}${res.dup?`  (yours already: +${res.coins} ●)`:''}`:res.tier==='lucky'?`LUCKY COIN!  +${res.coins} ●`:`+${res.coins} ●`;
 const reveal=()=>{w.prize.textContent=prizeText;w.prize.className='wish-prize on t-'+res.tier;w.aff.textContent=res.affirm;w.aff.classList.remove('hint');w.aff.classList.add('on');w.fort.textContent='Fortune: '+res.fortune;w.fort.classList.add('on');w.pop.hidden=true;
  wishActions(w,true);if(res.item&&!res.dup){const slot=SHOP.find(res.item).item.slot,wear=el('button','wish-wear','Wear it');wear.type='button';wear.onclick=()=>{setFx(slot,true);wear.disabled=true;wear.textContent='Wearing it';toast(`${SHOP.find(res.item).name} is on. Switch it under Your effects in Style.`)};w.acts.prepend(wear)}
  try{sfx.ding()}catch{}};
 const pop=()=>{if(phase!=='bubble')return;phase='burst';popAt=performance.now();try{sfx.pop()}catch{}for(let k=0;k<20+rays*2;k++){const a=Math.random()*6.283,v=.4+Math.random()*1.4;parts.push({x:C[0],y:bub.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.3,life:1,c:pick(res.item?['#ffe58a','#ffffff','#ff7ac8','#bff3f6']:['#ffe58a','#ffffff','#fdf0a0'])})}setTimeout(reveal,450)};
 w.pop.onclick=pop;cv.onclick=pop;
 if(still){plate();reveal();return}
 const frame=now=>{if(!cv.isConnected)return;const t=(now-t0)/1000;const dim=phase==='coin'?0:Math.min(1,(t-1.1)/.6)*(phase==='reveal'?Math.max(0,1-(now-popAt)/900):1);  g.setTransform(4,0,0,4,0,0);if(pl.complete&&pl.naturalWidth)g.drawImage(pl,0,0,160,120);if(dim>0){g.fillStyle=`rgba(12,6,32,${dim*.45})`;g.fillRect(0,0,160,78)}
  if(phase==='coin'){const u=Math.min(1,t/1.1),n=Math.round(u*6);for(let i=0;i<n;i++){const [x,y]=coinArc(i/6);dot(x,y,.75,'#fdd94a')}const [cx,cy]=coinArc(u);dot(cx,cy,3.6,'#d8922a');dot(cx,cy,2.6,'#fdd94a');dot(cx-1,cy-1,1,'#fdf0a0');if(u>=1){phase='ripple';try{sfx.hop()}catch{}}}
  if(phase!=='coin'){const rt=t-1.1;for(let k=0;k<3;k++){const u=((rt-k*.45)%1.6)/1.6;if(rt-k*.45<0||u<0)continue;const r=2+u*22;g.globalAlpha=(1-u)*.9;for(let a=0;a<40;a++){const an=a/40*6.283,x=LAND[0]+Math.cos(an)*r,y=LAND[1]+Math.sin(an)*r*.28;if(((x-C[0])/33)**2+((y-C[1])/9.5)**2<1)px(x,y,u<.35?'#ffffff':'#bff3f6')}}g.globalAlpha=1}
  if(phase==='ripple'&&t>2){phase='bubble';w.pop.hidden=false;w.aff.textContent='Tap the bubble';w.aff.classList.add('on','hint')}
  if(phase==='bubble'||phase==='burst'){const bt=t-2,target=34;bub.y=phase==='bubble'?Math.max(target,60-bt*20)+Math.sin(t*2.4)*1.2:bub.y;if(phase==='bubble'){const r=7+Math.sin(t*3)*.4;g.globalAlpha=.35;dot(C[0],bub.y,r,'#7fd6f2');g.globalAlpha=1;
    for(let a=0;a<48;a++){const an=a/48*6.283;px(C[0]+Math.cos(an)*r,bub.y+Math.sin(an)*r,a%12<6?'#ffffff':'#bff3f6')}px(C[0]-3,bub.y-4,'#ffffff',2);px(C[0]-4,bub.y-2,'#ffffff')
    if(bt>6)pop()}}
  if(phase==='burst'||phase==='reveal'){const u=Math.min(1,(now-popAt)/700);g.globalAlpha=Math.max(0,1-u*.7);for(let k=0;k<rays;k++){const an=k/rays*6.283+.2,r0=4+u*6,r1=10+u*(18+rays*.6);for(let s=r0;s<r1;s+=1)px(C[0]+Math.cos(an)*s,bub.y+Math.sin(an)*s*.9,s%3?'#ffe58a':'#ffffff')}g.globalAlpha=1;
   if(u<.25){g.globalAlpha=1-u*4;g.fillStyle='#ffffff';g.fillRect(0,0,160,120);g.globalAlpha=1}
   // the prize over the fountain: a coin (two for a lucky coin) or a star badge for a cosmetic
   const k=Math.min(1,(now-popAt)/400),cy=bub.y-2+Math.sin(t*2)*1;g.globalAlpha=k;if(res.item){const R1=9,R2=4;g.fillStyle='#180c3a';g.beginPath();for(let a=0;a<10;a++){const an=-Math.PI/2+a*Math.PI/5,r=(a%2?R2:R1)+1.2;g.lineTo(C[0]+Math.cos(an)*r,cy+Math.sin(an)*r)}g.fill();g.fillStyle='#ffd84a';g.beginPath();for(let a=0;a<10;a++){const an=-Math.PI/2+a*Math.PI/5,r=a%2?R2:R1;g.lineTo(C[0]+Math.cos(an)*r,cy+Math.sin(an)*r)}g.fill();dot(C[0]-2,cy-2,1,'#fff0a8')}
   else{const two=res.tier==='lucky';for(const dx of two?[-5,5]:[0]){dot(C[0]+dx,cy,6.6,'#180c3a');dot(C[0]+dx,cy,5.6,'#d8922a');dot(C[0]+dx,cy,4.6,'#fdd94a');dot(C[0]+dx-1.5,cy-1.5,1.3,'#fdf0a0')}}g.globalAlpha=1;
   if(phase==='burst'&&now-popAt>450)phase='reveal'}
  for(const p of parts){p.x+=p.vx;p.y+=p.vy;p.vy+=.03;p.life-=.012;if(p.life>0){g.globalAlpha=p.life;px(p.x,p.y,p.c)}}g.globalAlpha=1;
  requestAnimationFrame(frame)};requestAnimationFrame(frame)}
// The bulletin board is the update log (owner 2026-12-10: "bulletin board can just be update logs in a nice way"): the
// approved board (game-art/bulletin.png) keeps its four notes; each note is one update, newest first, its date on the pink
// stamp. Newer / Older flip four at a time. Add new updates to the top of UPDATES.
// The update log (owner 2026-12-10): only the main news, events, places and limited cosmetics; small tweaks stay off the board.
const UPDATES=[
 ['2026-12-10','Sled Run','Race Mochi, Pip and Bean down the Sledding Hill. Carve, tuck, jump and grab snowflakes.'],
 ['2026-12-10','Pool at the Ski Lodge','Play 8-ball against Frost, or a friend on the same screen. Spin matters.'],
 ['2026-12-10','Frostfall is open','Cross the snowy bridge east of the Plaza to the Ski Lodge, then grab skis for the Sledding Hill. Until Jan 6.'],
 ['2026-12-10','Wish-only cosmetics','One free wish a day. The fountain can grant five looks the Shop never sells.'],
 ['2026-12-10','New Blips fall from the sky','Sign up and catch a shooting star. More tails means a rarer Blip.'],
 ['2026-12-10','Style and Shop','Style holds what you own. The Shop is for new things.'],
 ['2026-12-09','Arcade glow-up','Every cabinet has new art, and your own Blip is the one playing.'],
 ['2026-12-09','Blip is on the web','Play at bliponline.fun with your friends.']];
// What's new as one scrollable log (owner 2026-12-10: "bulletin can just be one scrollable log"): newest first, a pink date label
// and a short note per update, all in one list you scroll.
function openBulletin(){if(match)return;lattePanel('What’s new','bulletin');const w=el('div','bulletin-board bulletin-log'),list=el('ol','bulletin-list');
 const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],stampOf=d=>{const [,m,day]=d.split('-');return `${MON[+m-1]} ${+day}`};
 w.append(el('p','mini-muted','The main news, newest first'));
 for(const [date,title,copy] of UPDATES){const li=el('li','bulletin-item'),txt=el('div','bulletin-text');txt.append(el('h3','',title),el('p','',copy));li.append(el('span','bulletin-stamp',stampOf(date)),txt);list.append(li)}
 list.tabIndex=0;list.setAttribute('aria-label','Updates');w.append(list);$('minig').replaceChildren(w);$('game-close').focus()}
function ddrLobby(){lattePanel('Dance Pads','ddr');BlipBeat.lobby($('minig'),{dance:true,people:peopleHere(),onSolo:cfg=>startBeat({...cfg,mode:'dance'},null),onChallenge:(x,cfg)=>challenge(x,'ddr',{...cfg,mode:'dance'})})}
const peopleHere=()=>{const tag=roomTag();return SPACE?spacePeople.filter(p=>p.room===tag&&p.id!==spaceMe?.id):[]};
const backToLobby=()=>{if(game?.mini==='ddr')ddrLobby();else if(game?.mini==='flappy')flappyLobby();else if(game?.mini==='beat')beatLobby();else if(game?.mini==='duck')duckLobby();else if(game?.mini==='pinball')pinballLobby();else if(game?.mini==='comet')cometLobby();else if(game?.mini==='tower')towerLobby();else if(game?.mini==='order')orderLobby();else latteLobby()};
const inMini=()=>['latte','flappy','beat','ddr','duck','pinball','comet','tower','claw'].includes(game?.mini);
// The Arcade's button: Whack-a-Blip or Beat Lane
function arcadeMenu(){lattePanel('The Arcade','arcade');const w=el('div','mini-lobby');w.append(el('p','mini-about','Pick a cabinet.'),pickRow('Scores','Everyone’s top three, game by game',openArcadeScores),pickRow('Dance Pads','Rising arrows, solo or challenge a friend',ddrLobby),pickRow('Flappy Blip','Flap through the garden arches, solo or with a friend',flappyLobby),pickRow('Bloom Ball','Pinball with sleepy flower bumpers',pinballLobby),pickRow('Blip Tower','Run, jump and combo your way up the tower',towerLobby),pickRow('Prize Claw','60 coins a try for arcade-only room prizes',openClaw),pickRow('Whack-a-Blip','20 seconds, nine holes',()=>{closeMini();openWhack()}));$('minig').replaceChildren(w)}
function openArcadeScores(){lattePanel('Arcade Scores','arcade');const w=el('div','mini-lobby');$('minig').replaceChildren(w);arcadeBoardAt=-1e9;arcadeBoardBusy=false;loadArcadeBoard();
 const paint=()=>{const b=arcadeBoard,games=BOARD_ORDER.filter(k=>b?.games?.[k]?.length),my=spaceMe&&spaceMe.id,kids=[el('p','mini-about',b?(b.scope==='host'?'This server’s saved top scores.':'Saved top scores for every public server.'):'Loading the board…')];
  if(b&&!games.length)kids.push(el('p','mini-q','No scores yet. Play a cabinet to get on the board.'));
  for(const k of games){const row=el('div','score-row');row.append(el('b','',BOARD_TITLE[k]));b.games[k].slice(0,3).forEach((r,n)=>{const l=el('span',r.id&&r.id===my?'me':'',`${n+1}  ${r.name}  ${r.score}`);row.append(l)});kids.push(row)}
  kids.push(pickRow('Back','Pick a cabinet',arcadeMenu));w.replaceChildren(...kids)};
 paint();let tries=0;const t=setInterval(()=>{if($('minig').firstChild!==w||++tries>20){clearInterval(t);return}if(arcadeBoard)paint()},400)}
function latteLobby(){lattePanel('Latte Drop');const here=peopleHere(),wrap=el('div','mini-lobby');
 wrap.append(el('p','mini-about','Four in a row wins. You are blue; your opponent is yellow.'));
 if(here.length){wrap.append(el('p','mini-q',`Challenge someone in the ${theme.name||'room'}:`));for(const x of here.slice(0,6))wrap.append(pickRow(x.name,'Ask them to play',()=>challenge(x,'latte')))}
 else wrap.append(el('p','mini-muted',SPACE?'No one else is here right now. Invite a friend over, or practise with Blip.':'Hang out with friends to challenge them. Meanwhile, practise with Blip.'));
 wrap.append(pickRow('Practise with Blip','Easy, Normal or Hard',()=>startLatte(null)));$('minig').replaceChildren(wrap)}
// The Café's button: Latte Drop (with a friend) or Order Up (a solo shift)
function openCafe(){closePanels();mini?.stop();mini=null;showPanel('minig');$('game-title').textContent='Café games';$('game-score').textContent='';$('game-close').textContent='Close';$('game-close').onclick=closeMini;$('game').hidden=false;
 $('minig').replaceChildren(pickRow('Latte Drop','Four in a row, with a friend or Blip',()=>latteLobby()),pickRow('Order Up','Serve the customers before they lose patience',()=>orderLobby()))}
function orderLobby(){lattePanel('Order Up','order');BlipOrder.lobby($('minig'),{onSolo:cfg=>startOrder(cfg)})}
function startOrder(cfg){lattePanel('Order Up','order');const snd={pour:()=>tone([[500,.05,700]],'sine',.035),serve:()=>sfx.ding(),bump:()=>tone([[200,.07,140]],'triangle',.04),left:()=>tone([[300,.2,160]],'triangle',.04),end:()=>sfx.ding()};
 mini=BlipOrder.play($('minig'),cfg,{reduced,sfx:k=>snd[k]?.(),onDone:res=>{scoreboard('orderup',res.score,'Order Up points');say(me,res.outOfHearts?'phew… (8)':'order up! (8)')},onClose:closeMini,onAgain:()=>startOrder({seed:Math.floor(Math.random()*99999)})})}
function beatLobby(){lattePanel('Beat Lane','beat');BlipBeat.lobby($('minig'),{people:peopleHere(),onSolo:cfg=>startBeat(cfg,null),onChallenge:(x,cfg)=>challenge(x,'beat',cfg)})}
function flappyLobby(){lattePanel('Flappy Blip','flappy');BlipFlappy.lobby($('minig'),{people:peopleHere(),onSolo:cfg=>startFlappy(cfg,null),onChallenge:(x,cfg)=>challenge(x,'flappy',cfg)})}
// Blip Tower (blip-tower.js): solo climb; the score goes on the usual results card
function towerLobby(){lattePanel('Blip Tower','tower');BlipTower.lobby($('minig'),{onSolo:cfg=>startTower(cfg)})}
function startTower(cfg){lattePanel('Blip Tower','tower');mini=BlipTower.play($('minig'),cfg,{reduced,sfx:k=>k==='jump'?tone([[420,.05,760]],'triangle',.02):k==='land'?tone([[880,.04,1180]],'sine',.025):k==='combo'?sfx.ding():k==='faster'?tone([[660,.07],[880,.07],[1100,.09]],'square',.02):sfx.bump(),onDone:r=>scoreboard('tower',r.score,'Points'),onClose:closeMini,onAgain:()=>startTower({seed:Math.floor(Math.random()*99999)})})}
function startFlappy(cfg,vs){lattePanel(vs?`Flappy Blip · vs ${vs.name}`:'Flappy Blip','flappy');mini=BlipFlappy.play($('minig'),cfg,{reduced,versus:vs,sfx:k=>k==='point'?sfx.ding():k==='end'?sfx.bump():tone([[700,.035,950]],'triangle',.02),onScore:score=>{if(vs)matchSend('score',{score})},onDone:r=>{if(vs)matchSend('done',{score:r.score});scoreboard('flappy',r.score,'Gates cleared')},onClose:closeMini,onAgain:()=>startFlappy({seed:Math.floor(Math.random()*99999)},null)})}
// The Prize Claw (supabase/proposed/2026-10-29_arcade_crane.sql): the server rolls the grip; this only aims, asks and animates the answer
function openClaw(){lattePanel('Prize Claw','claw');const snd={drop:()=>tone([[300,.25,200]],'triangle',.04),slip:()=>tone([[400,.25,120]],'sawtooth',.04),release:()=>tone([[500,.06,300]],'square',.03),win:()=>tone([[523,.1],[659,.1],[784,.2]],'sine',.05),jackpot:()=>tone([[523,.1],[659,.1],[784,.1],[1047,.3]],'sine',.06),lose:()=>tone([[300,.2,200]],'sine',.04),nope:()=>tone([[200,.08]],'square',.03)};
 mini=BlipClaw.open($('minig'),{api:shopApi,day:()=>Math.floor(Date.now()/864e5),reduced,sfx:k=>snd[k]?.(),
  onResult:res=>{if(Number.isFinite(+res.coins)){shopSt.coins=+res.coins;paintCoins()}if(res.won&&res.item_id&&!res.duplicate){arcadeOwned.add(String(res.item_id));shopSt.owned.add(String(res.item_id));if(decorating)paintDecor();toast(`New in your Decorate menu: ${SHOP.find(res.item_id)?.name||'a prize'}!`)}},onClose:closeMini})}
function cometLobby(){lattePanel('Comet Cleanup','comet');BlipComet.lobby($('minig'),{people:peopleHere(),onSolo:cfg=>startComet(cfg,null),onChallenge:(x,cfg)=>challenge(x,'comet',cfg)})}
function pinballLobby(){lattePanel('Bloom Ball','pinball');BlipPinball.lobby($('minig'),{people:peopleHere(),onSolo:cfg=>startPinball(cfg,null),onChallenge:(x,cfg)=>challenge(x,'pinball',cfg)})}
function duckLobby(){lattePanel('Duck Drift','duck');BlipDuck.lobby($('minig'),{people:peopleHere(),onSolo:cfg=>startDuck(cfg,null),onChallenge:(x,cfg)=>challenge(x,'duck',cfg)})}
function challenge(x,gm,cfg){match={id:Math.random().toString(36).slice(2,10),game:gm,cfg,with:{id:x.id,name:x.name},state:'asking'};matchSend('ask',cfg?{song:cfg.song,level:cfg.level,seed:cfg.seed}:{});const wrap=el('div','mini-lobby'),cancel=el('button','mini-go','Cancel');cancel.type='button';
 cancel.onclick=()=>{matchSend('cancel');match=null;backToLobby()};wrap.append(el('p','mini-about',`Waiting for ${x.name} to say yes…`),cancel);$('minig').replaceChildren(wrap);
 const id=match.id;setTimeout(()=>{if(match?.id===id&&match.state==='asking'){matchSend('cancel');match=null;toast(`${x.name} didn’t answer this time.`);if(inMini())backToLobby()}},45000)}
function startLatte(vs){lattePanel(vs?`Latte Drop · vs ${vs.name}`:'Latte Drop · vs Blip');const sound={drop:()=>sfx.pop(),win:()=>sfx.ding(),lose:()=>sfx.bump()};
 mini=BlipMini.latte($('minig'),{reduced,status:()=>{},sfx:k=>sound[k]?.(),onWin:n=>{emote(me,'dance');say(me,'GG (8)');scoreboard('latte',n,'Latte Drop wins')},
  versus:vs?{name:vs.name,iStart:vs.iStart,send:c=>matchSend('move',{col:c}),next:()=>matchSend('next')}:null})}
// Beat Lane: the same song and chart for both players (the challenger picked song, level and seed); each starts a short count-in on arrival
function startBeat(cfg,vs){const mine=BlipBeat.prefs(),dance=cfg?.mode==='dance';cfg={...cfg,offset:mine.offset};const title=dance?'Dance Pads':'Beat Lane';lattePanel(vs?`${title} · vs ${vs.name}`:title,dance?'ddr':'beat');
 const hit={perfect:()=>tone([[880,.05,1320]],'square',.04),good:()=>tone([[660,.05]],'square',.03),miss:()=>tone([[170,.09,110]],'sawtooth',.03),tap:()=>tone([[300,.02]],'square',.012),end:()=>sfx.ding()};
 mini=BlipBeat.play($('minig'),cfg,{reduced,audio:ac?{ctx:ac,out:OUT.music}:null,sfx:k=>hit[k]?.(),versus:vs,
  onScore:sc=>matchSend('score',{score:sc}),onDone:res=>{if(vs)matchSend('done',{score:res.score});scoreboard(dance?'ddr':'beat',res.score,`${title} score`);if(res.rank==='S'){emote(me,'dance');say(me,'S rank (8)')}},
  onClose:closeMini,onAgain:()=>startBeat({...cfg,seed:Math.floor(Math.random()*99999)},null)})}
// Duck Drift: both players race the same pond (the challenger's seed); progress and the finishing score travel as 'match' messages
// Lodge Pool (owner, 2026-12-10): 8-ball at the Ski Lodge's table, against Frost or two players on one device
function openPool(){closePanels();mini?.stop();mini=null;showPanel('minig');$('game-title').textContent='Lodge Pool';$('game-score').textContent='';$('game-close').textContent='Close';$('game-close').onclick=closeMini;$('game').hidden=false;
 $('minig').replaceChildren(pickRow('Play Frost','8-ball against the lodge’s best player',()=>startPool('bot')),pickRow('Two players here','Take turns on this screen',()=>startPool('two')))}
function startPool(mode){lattePanel('Lodge Pool','pool');const snd={cue:p=>tone([[160+p*120,.05,90]],'triangle',.03+p*.03),ball:s=>tone([[900+Math.min(3,s)*200,.03]],'square',Math.min(.05,.008+s*.012)),rail:s=>tone([[180,.06,120]],'triangle',Math.min(.04,.006+s*.01)),pot:()=>tone([[330,.06],[220,.12]],'sine',.04)};
 mini=BlipPool.play($('minig'),{mode},{reduced,sfx:(k,s)=>snd[k]?.(s),onClose:closeMini,onDone:res=>{if(res.won===true){say(me,'cleared the table (H)');sfx.ding()}else if(res.won===false)say(me,'gg Frost')}})}
// Sled Run (Frostfall, the Sledding Hill): race Mochi, Pip and Bean down the hill; snowflakes are the score
// the advent calendar: coins go straight to your coins; the winter cosmetics wait for approval of their looks
// Christmas cosmetics from the calendar are kept on this device (like the wish) until the server side is approved; extras and
// decor join what you own, so Style › Extras and Decorate list them. The two hats wait for the owner's per-Blip fit approval.
function adventGrant(p){if(p.kind!=='cosmetic'||!SHOP.find(p.id))return;arcadeOwned.add(p.id);shopSt.owned.add(p.id);if(!fakeW.owned.includes(p.id))fakeW.owned.push(p.id)}
// The Star Counter: the arcade prizes for stars (a sure way to the one you want; the claw stays the lucky way), and a coin swap.
// Game pop-ups as cabinet cards (owner 2026-12-11 picked style A: "they dont seem clean or easy to initially read"): a striped banner with
// the game's name and your Blip peeking in, one line saying what to do, the keys drawn as keycaps, your best and the stars it pays, and one
// big play button. Each game's own lobby still builds the panel (songs, challenges); this rewrites its top. Stripes differ by brightness.
const CABS={
 flappy:{key:'flappy',bg:['#3a8fd8','#2a6fb0'],goal:'Flap through the garden arches.',how:[[['SPACE'],'or tap to flap'],[['+1'],'for each arch you pass']],go:'Fly!'},
 duck:{key:'duck',bg:['#2fa7a0','#1f7f7a'],goal:'Float down the spring. Lily pads slow you down.',how:[[['↑','↓'],'steer, or W S, or the mouse'],[['♨'],'steam patches speed you up']],go:'Float!'},
 ddr:{key:'ddr',bg:['#e0609f','#b03f7c'],goal:'Step on each arrow as it reaches the top.',how:[[['←','↓','↑','→'],'or A S W D']],go:'Dance!'},
 beat:{key:'beat',bg:['#8a5ae0','#6a3cbc'],goal:'Hit the falling notes on the beat.',how:[[['D','F','J','K'],'or the arrow keys']],go:'Play!'},
 comet:{key:'comet',bg:['#4a50b0','#33388a'],goal:'Clear the space junk and keep your clouds safe.',how:[[['←','↑','↓','→'],'move'],[['SPACE'],'fire']],go:'Launch!'},
 pinball:{key:'pinball',bg:['#e0aa40','#b8842a'],goal:'Light the targets and keep the ball in play.',how:[[['Z','/'],'flip, or ← →'],[['SPACE'],'launch'],[['N'],'nudge, three times']],go:'Play!'},
 tower:{key:'tower',bg:['#e07a40','#b85a28'],goal:'Climb the tower. Stay above the rising floor.',how:[[['←','→'],'run: faster runs jump higher'],[['SPACE'],'or ↑ to jump']],go:'Climb!'},
 order:{key:'orderup',bg:['#b07a48','#8a5a32'],goal:'Serve each customer the drinks they ask for.',how:[[['1','2','3','4'],'put drinks on the tray'],[['CLICK'],'the customer to serve']],go:'Open up!'}};
function cabCard(kind,title){const c=CABS[kind],box=$('minig'),w=box?.querySelector(':scope>.mini-lobby');if(!c||!w||box.querySelector('canvas.mini-canvas'))return;const solo=w.querySelector('.mini-go');if(!solo)return;
 $('game').classList.add('cab');const m=el('div','cab-marq');m.style.setProperty('--a',c.bg[0]);m.style.setProperty('--b',c.bg[1]);m.append(el('b','',title));
 const cv=document.createElement('canvas');cv.className='cab-blip';cv.width=64;cv.height=60;const x=cv.getContext('2d');x.imageSmoothingEnabled=false;
 try{const spr=sprite(myLook,null),P=2,ww=30*P,h=Math.round(ww*ASPECT);x.drawImage(spr,32-ww/2,60-h,ww,h)}catch{}m.append(cv);
 const how=el('div','cab-how');for(const [keys,txt] of c.how){const k=el('span','cab-keys');for(const t of keys)k.append(el('kbd',t.length>2?'wide':'',t));how.append(k,el('span','cab-t',txt))}
 const bl=el('div','cab-best'),b1=el('span','','Your best ');b1.append(el('b','',best(c.key)?best(c.key).toLocaleString():'–'));bl.append(b1);if(window.BlipStars?.PAR[c.key])bl.append(el('span','cab-st','★ up to 20 stars'));
 const about=w.querySelector('.mini-about');if(about)about.replaceWith(el('p','cab-goal',c.goal),how);else w.prepend(el('p','cab-goal',c.goal),how);
 w.querySelector('.mini-muted')?.classList.add('cab-small');solo.textContent=c.go;solo.classList.add('cab-go');solo.before(bl);w.prepend(m);w.classList.add('cab-card')}
{const base=lattePanel;lattePanel=function(title,kind){$('game').classList.remove('cab');const r=base.apply(this,arguments);if(CABS[kind]&&!/ · /.test(title))queueMicrotask(()=>cabCard(kind,title));return r}}
function openCounter(){lattePanel('Star Counter','counter');mini={counter:true,stop(){}};paintCounter()}
function paintCounter(){const box=$('minig'),own=id=>shopSt.owned.has(id)||arcadeOwned.has(id),server=!!window.worldWin?.shop&&!extrasOn(),P=BlipStars.PRICE,RK={common:0,rare:1,epic:2,legendary:3};
 starW=BlipStars.fresh(starW);const w=el('div','sc-wrap'),top=el('div','sc-top'),bal=el('b','sc-bal',starW.stars.toLocaleString());top.append(el('i','sc-star'),bal,el('span','sc-lbl','stars'),el('small','sc-day',`Today from games: ${starW.today} / ${BlipStars.DAILY}`));w.append(top);
 if(server)w.append(el('p','sc-note','Trading stars comes with the next update. Keep playing: your stars are saved on this computer.'));
 const sh=el('div','sc-shelf'),ids=[];for(const it of SHOP.ITEMS.filter(x=>x.arcade))for(const va of it.variants)ids.push(it.id+'.'+va.v);
 ids.sort((a,b)=>own(a)-own(b)||RK[rarityOf(a)]-RK[rarityOf(b)]);
 for(const id of ids){const f=SHOP.find(id),r=rarityOf(id),price=P[r],mine=own(id),t=el('div','sc-prize r-'+r+(mine?' own':''));t.append(thumb(id,44),el('span','sc-name',f.name),el('i','tl-r',r));
  const b=el('button','sc-get',mine?'Yours':starW.stars>=price?`Get · ${price}`:`${price}`);b.type='button';b.disabled=mine||server||starW.stars<price;
  if(!mine&&starW.stars<price){const bar=el('span','sc-need');bar.style.setProperty('--f',Math.min(1,starW.stars/price).toFixed(3));bar.title=`${price-starW.stars} more stars`;t.append(bar)}
  b.onclick=()=>{if(extrasOn()){b.disabled=true;window.worldWin.shop('stars-buy',{item:id}).then(v=>{if(!v||v.notReady)throw Error('The Star Counter isn’t ready yet.');starW.stars=v.stars;arcadeOwned.add(id);shopSt.owned.add(id);sfx.win?.();toast(`${f.name} is yours. Place it with Decorate.`);paintStars(true);paintCounter()}).catch(e=>{toast(e.message);b.disabled=false});return}const res=BlipStars.buy(starW,r);if(!res)return;starW=res.wallet;saveStars();arcadeOwned.add(id);shopSt.owned.add(id);if(!fakeW.owned.includes(id))fakeW.owned.push(id);sfx.win?.();toast(`${f.name} is yours. Place it with Decorate.`);paintStars(true)};
  t.append(b);sh.append(t)}
 w.append(el('p','sc-h','Prizes'),sh);
 const sw=el('div','sc-swap');sw.append(el('span','sc-h',`Swap for coins · ${BlipStars.SWAP} stars = 1 coin`));
 for(const n of [40,200,'all']){const k=n==='all'?starW.stars:n,c=Math.floor(Math.min(k,starW.stars)/BlipStars.SWAP),b=el('button','sc-sw',n==='all'?`All → ${c} coins`:`${n} → ${n/BlipStars.SWAP} coins`);b.type='button';b.disabled=server||c<1||(n!=='all'&&starW.stars<n);
  b.onclick=()=>{if(extrasOn()){b.disabled=true;window.worldWin.shop('stars-swap',{stars:k}).then(v=>{if(!v||v.notReady)throw Error('Swapping isn’t ready yet.');starW.stars=v.stars;shopSt.coins=v.coins;paintCoins();sfx.coin?.();toast(`+${v.coins_added} coins`);paintStars(true);paintCounter()}).catch(e=>{toast(e.message);b.disabled=false});return}const res=BlipStars.swap(starW,k);if(!res.coins)return;starW=res.wallet;saveStars();fakeW.coins+=res.coins;shopSt.coins=fakeW.coins;paintCoins();sfx.coin?.();toast(`+${res.coins} coins`);paintStars(true)};sw.append(b)}
 w.append(sw);box.replaceChildren(w)}
function openAdvent(){lattePanel('Advent calendar','advent');const srv=extrasOn()?{opened:extras.advent||{},open:d=>window.worldWin.shop('advent-open',{door:d}).then(v=>{if(!v||v.notReady||!v.kind)throw Error('The calendar isn’t ready yet.');(extras.advent=extras.advent||{})[d]=v;return v})}:null;
 mini=BlipAdvent.panel($('minig'),{reduced,server:srv,owned:[...new Set([...fakeW.owned,...shopSt.owned])],
 onPrize:p=>{if(p.kind==='coins'){if(srv)refreshShop();else{fakeW.coins+=p.coins;refreshShop()}}else adventGrant(p);sfx.ding()},
 canWear:p=>SHOP.find(p.id)?.item.kind==='extra'&&extraOk(p.id),extraReady:p=>extraOk(p.id),decorReady:p=>decorOk(p.id),onWear:p=>{const it=SHOP.find(p.id)?.item;if(it?.slot){setFx(it.slot,true);sfx.pop()}}})}
function startSled(seed){lattePanel('Sled Run','sled');const snd={crash:()=>tone([[140,.18,60]],'sawtooth',.04),jump:()=>tone([[300,.14,700]],'triangle',.04),land:()=>tone([[120,.06]],'square',.03),flake:()=>tone([[1320,.05],[1760,.07]],'sine',.03),gate:()=>tone([[660,.06],[990,.1]],'sine',.04),bump:()=>tone([[180,.05]],'triangle',.03),finish:()=>sfx.ding()};
 mini=BlipSled.play($('minig'),{seed:seed||Math.floor(Math.random()*1e9)},{reduced,sfx:k=>snd[k]?.(),onDone:res=>{say(me,res.place===1?'first down the hill!':`${['','1st','2nd','3rd','4th'][res.place]} place, ${res.flakes} snowflakes`);scoreboard('sled',res.flakes,'Snowflakes',()=>startSled())}})}
function startDuck(cfg,vs){lattePanel(vs?`Duck Drift · vs ${vs.name}`:'Duck Drift','duck');const snd={bump:()=>tone([[200,.07,140]],'triangle',.04),steam:()=>tone([[520,.12,880]],'sine',.04),end:()=>sfx.ding()};
 mini=BlipDuck.play($('minig'),cfg,{reduced,versus:vs,sfx:k=>snd[k]?.(),onProgress:p=>matchSend('score',{score:Math.round(p*10000)}),
  onDone:res=>{if(vs)matchSend('done',{score:res.score});scoreboard('duck',res.score,'Duck Drift points');say(me,'splash! (8)')},onClose:closeMini,onAgain:()=>startDuck({seed:Math.floor(Math.random()*99999)},null)})}
// Bloom Ball: both players play the same table and launches at the same time; scores travel as 'match' messages, the higher one wins
function startPinball(cfg,vs){lattePanel(vs?`Bloom Ball · vs ${vs.name}`:'Bloom Ball','pinball');const snd={bumper:()=>tone([[480+Math.random()*160,.06,900]],'square',.035),letter:()=>sfx.ding(),bloom:()=>tone([[523,.1],[659,.1],[784,.25]],'sine',.05),sling:()=>tone([[300,.05,520]],'triangle',.04),star:()=>tone([[880,.06],[1175,.08]],'sine',.04),sparkle:()=>tone([[784,.08],[988,.08],[1319,.2]],'sine',.05),drain:()=>tone([[200,.25,90]],'sawtooth',.04),launch:()=>tone([[200,.18,700]],'triangle',.05),nudge:()=>tone([[120,.05]],'square',.03),tilt:()=>tone([[110,.3,70]],'sawtooth',.05),saved:()=>tone([[660,.08],[880,.12]],'sine',.04),bigbumper:()=>tone([[330,.05,990],[990,.08,440]],'square',.04),kicker:()=>tone([[420,.05,760]],'triangle',.04),roll:()=>tone([[1047,.05],[1319,.06]],'sine',.035),rainbow:()=>tone([[523,.07],[659,.07],[784,.07],[1047,.07],[1319,.25]],'sine',.05),saucer:()=>tone([[500,.3,140]],'sine',.045),eject:()=>tone([[160,.07,1200],[1200,.12,600]],'square',.04),combo:()=>tone([[659,.06],[880,.06],[1175,.16]],'triangle',.05),kickback:()=>tone([[180,.06,1400],[1400,.1,700]],'square',.04),end:()=>sfx.ding()};
 mini=BlipPinball.play($('minig'),cfg,{reduced,versus:vs,sfx:k=>snd[k]?.(),onScore:sc=>matchSend('score',{score:sc}),
  onDone:res=>{if(vs)matchSend('done',{score:res.score});scoreboard('pinball',res.score,'Bloom Ball score')},onClose:closeMini,onAgain:()=>startPinball({seed:Math.floor(Math.random()*99999)},null)})}
// Comet Cleanup: both players get the same seeded swarms for 90 seconds; scores travel as 'match' messages, the higher one wins
function startComet(cfg,vs){cfg={...cfg,auto:BlipComet.prefs().auto};lattePanel(vs?`Comet Cleanup · vs ${vs.name}`:'Comet Cleanup','comet');const snd={fire:()=>tone([[900,.03,500]],'square',.012),split:()=>tone([[260,.08,160]],'triangle',.045),small:()=>tone([[520,.06,880]],'square',.03),dust:()=>tone([[1175,.05],[1568,.07]],'sine',.04),cloud:()=>tone([[180,.1,120]],'sine',.05),hit:()=>tone([[150,.3,60]],'sawtooth',.06),rescue:()=>tone([[660,.08],[880,.08],[1319,.2]],'sine',.05),power:()=>tone([[523,.08],[784,.15]],'sine',.05),wave:()=>tone([[392,.12],[523,.18]],'triangle',.04),end:()=>sfx.ding()};
 mini=BlipComet.play($('minig'),cfg,{reduced,versus:vs,expose:COS.preview?gm=>{window.blipTest.comet=gm}:null,sfx:k=>snd[k]?.(),onScore:sc=>matchSend('score',{score:sc}),
  onDone:res=>{if(vs)matchSend('done',{score:res.score});scoreboard('comet',res.score,'Comet Cleanup score')},onClose:closeMini,onAgain:()=>startComet({seed:Math.floor(Math.random()*99999)},null)})}
function matchEvent(v){if(v&&(v.game==='beat'||v.game==='comet'))return;const from=String(v.from||''),mine=match&&match.id===v.id&&match.with.id===from,name=mine?match.with.name:nameIn(from),gm=['flappy','beat','ddr','duck','pinball','comet'].includes(v.game)?v.game:'latte';
 if(v.kind==='ask'){if(match&&match.state==='playing'){window.worldWin.space.send('match',{to:from,game:gm,kind:'decline',id:v.id}).catch(()=>{});return}
  const pop=$('invite-pop');$('invite-text').textContent=`${name} challenged you to ${GAME_LABEL[gm]}`;$('invite-go').textContent='Play';$('invite-no').textContent='Not now';pop.hidden=false;pop.dataset.match=v.id;
  pop.style.left=Math.round((hole.left+hole.right)/2-pop.offsetWidth/2)+'px';pop.style.top=Math.round(hole.top+112)+'px';sfx.ding();
  $('invite-go').onclick=()=>{pop.hidden=true;if(match)closeMini();const cfg=gm==='beat'||gm==='ddr'?{song:v.song,level:v.level,seed:v.seed|0,mode:gm==='ddr'?'dance':undefined}:(gm==='flappy'||gm==='duck'||gm==='pinball'||gm==='comet')?{seed:v.seed|0}:null;match={id:v.id,game:gm,cfg,with:{id:from,name},state:'playing',first:from};matchSend('accept');if(gm==='beat'||gm==='ddr')startBeat(cfg,{name});else if(gm==='flappy')startFlappy(cfg,{name});else if(gm==='duck')startDuck(cfg,{name});else if(gm==='pinball')startPinball(cfg,{name});else if(gm==='comet')startComet(cfg,{name});else startLatte({name,iStart:false})};
  $('invite-no').onclick=()=>{pop.hidden=true;window.worldWin.space.send('match',{to:from,game:gm,kind:'decline',id:v.id}).catch(()=>{})};return}
 if(v.kind==='cancel'&&$('invite-pop').dataset.match===v.id){$('invite-pop').hidden=true;return}
 if(!mine)return;
 if(v.kind==='accept'&&match.state==='asking'){match.state='playing';match.first=spaceMe?.id||'';if(match.game==='beat'||match.game==='ddr')startBeat(match.cfg,{name:match.with.name});else if(match.game==='flappy')startFlappy(match.cfg,{name:match.with.name});else if(match.game==='duck')startDuck(match.cfg,{name:match.with.name});else if(match.game==='pinball')startPinball(match.cfg,{name:match.with.name});else if(match.game==='comet')startComet(match.cfg,{name:match.with.name});else startLatte({name:match.with.name,iStart:true})}
 else if(v.kind==='decline'&&match.state==='asking'){match=null;toast(`${name} can’t play right now.`);if(inMini())backToLobby()}
 else if(v.kind==='move'&&match.state==='playing'&&match.game==='latte'){specNoteTheirs(v);mini?.theirMove(Number(v.col))}
 else if(v.kind==='next'&&match.state==='playing'&&match.game==='latte')mini?.next();
 else if(v.kind==='score'&&match.state==='playing'&&match.game!=='latte'){specNoteTheirs(v);mini?.theirScore(v.score)}
 else if(v.kind==='done'&&match.state==='playing'&&match.game!=='latte'){specNoteTheirs(v);mini?.theirDone(v.score)}
 else if(v.kind==='leave'||v.kind==='cancel'){match=null;mini?.end(`${name} left the game.`)}}
if(COS.preview)window.blipTest={iso:(i,j)=>iso(i,j).concat(room.TH),pick:(x,y)=>{const s=seatPick(x,y);return s&&[s.i,s.j,s.station||'',s.then||'']},grid:(x,y)=>toGrid(x,roomY(y)).map(v=>+v.toFixed(2)),me:()=>({seated:!!me.onSeat,going:!!me.sitAt,i:me.i,j:me.j,seat:me.onSeat?[me.onSeat.i,me.onSeat.j]:null}),furni:()=>theme.furni.map(f=>f.slice(0,5).join(':')),stations:()=>seatList().filter(x=>x.station).map(x=>x.station),ownPrizes:()=>{for(const e of SHOP.arcadePrizes()){arcadeOwned.add(e.id);shopSt.owned.add(e.id)}if(decorating)paintDecor();return [...arcadeOwned]},startLatte,startBeat,startDuck,startPinball,startComet,matchEvent,seatAt,askArcade,setMatch:m=>{match=m},logChat,roomLines,nearBottom,CHAT_KEEP}; /* the browser preview only: lets a test play the friend's side */
// ---- Spectating (owner, 2026-11-05 playtest). See spectate.js. Players keep a small log of the match and send it to anyone who asks to watch, then relay
// their own scores and moves to them; a spectator is not in the match, takes no slot, and cannot play, score or earn from it.
const specs=new Set();let specLast=null,watching=null;
const specLog=()=>match.log||(match.log={scores:{},done:[],moves:[]});
const specSend=(to,msg)=>{if(SPACE)window.worldWin.space.send('spectate',{...msg,to,room:roomTag()}).catch(()=>{})};
function specNoteMine(kind,extra){if(!match||match.state!=='playing'||!spaceMe)return;const L=specLog(),id=spaceMe.id;
 if(kind==='score'||kind==='done'){L.scores[id]=Math.max(L.scores[id]||0,+extra.score||0);if(kind==='done'&&!L.done.includes(id))L.done.push(id)}
 else if(kind==='move'&&match.game==='latte')L.moves.push({by:id,col:+extra.col||0});
 const what=kind==='score'||kind==='done'||kind==='move'||kind==='next'?kind:null;if(!what||!specs.size)return;
 for(const to of specs)specSend(to,{k:'ev',mid:match.id,game:match.game||'latte',what,v:what==='move'?+extra.col||0:+extra.score||0})}
function specNoteTheirs(v){const L=specLog(),id=match.with.id;
 if(v.kind==='score'||v.kind==='done'){L.scores[id]=Math.max(L.scores[id]||0,+v.score||0);if(v.kind==='done'&&!L.done.includes(id))L.done.push(id)}
 else if(v.kind==='move')L.moves.push({by:id,col:+v.col||0})}
function specSnapshot(){const L=specLog();return {k:'snap',mid:match.id,game:match.game||'latte',players:[{id:spaceMe.id,name:spaceMe.name||'Someone'},{id:match.with.id,name:match.with.name}],first:match.first||'',scores:L.scores,done:L.done,moves:L.moves}}
function specEvent(v){const from=String(v.from||'');
 // a player: someone asks to watch, or stops
 if(v.k==='watch'){if(!SPACE||!spaceMe||!match||match.state!=='playing'||v.room!==roomTag()||!spacePeople.some(p=>p.id===from&&p.room===roomTag()))return;
  if(from===match.with.id||from===spaceMe.id||(!specs.has(from)&&specs.size>=BlipSpectate.MAX_SPECTATORS))return;specs.add(from);specLast={mid:match.id,game:match.game||'latte'};specSend(from,specSnapshot());return}
 if(v.k==='unwatch'){specs.delete(from);return}
 // a spectator: only the two players of the match being watched are believed
 if(!watching||v.room!==watching.room)return;
 if(v.k==='snap'&&!watching.w){if(from!==watching.target||!v.players?.some(p=>p.id===from))return;const other=v.players.find(p=>p.id!==from);if(!other)return;
  watching.w=new BlipSpectate.Watch(v.mid,v.game,v.players);watching.w.apply(v,from);specSend(other.id,{k:'watch',mid:v.mid,game:v.game});watching.other=other.id;paintSpec();return}
 if(watching.w&&watching.w.apply(v,from))paintSpec()}
function startWatch(e){if(!SPACE||!e||e.me||match||watching&&watching.target===e.id)return;stopWatch(true);closePanels();
 watching={target:e.id,name:e.name,room:roomTag(),w:null,other:null,at:performance.now()};specSend(e.id,{k:'watch',mid:'x',game:e.pl||'latte'});paintSpec()}
function stopWatch(quiet){if(!watching)return;const w=watching;watching=null;if(w.w)for(const id of [w.target,w.other])if(id)specSend(id,{k:'unwatch',mid:w.w.mid,game:w.w.game});$('spec').hidden=true;if(!quiet)sfx.pop?.()}
const SPEC_NAMES={latte:'Latte Drop',flappy:'Flappy Blip',beat:'Beat Lane',ddr:'Dance Pads',duck:'Duck Drift',pinball:'Bloom Ball',comet:'Comet Cleanup'};
function paintSpec(){const box=$('spec');if(!watching){box.hidden=true;return}box.hidden=false;const body=$('spec-body'),w=watching.w;
 if(!w){$('spec-title').textContent=`Watching ${watching.name}`;$('spec-status').textContent='Looking for their match…';body.replaceChildren();return}
 $('spec-title').textContent=`${SPEC_NAMES[w.game]||'Match'}: ${w.players[0].name} vs ${w.players[1].name}`;const r=w.result();$('spec-status').textContent=r.text;box.dataset.live=String(r.text==='Live');
 if(w.game==='latte'){const b=BlipSpectate.board(w.moves),grid=document.createElement('div');grid.className='spec-board';
  for(const row of b)for(const cell of row){const d=document.createElement('i');if(cell)d.className=cell===w.players[0].id?'a':'b';grid.append(d)}
  const legend=document.createElement('p');legend.className='spec-legend';for(const [k,p] of w.players.entries()){const s=document.createElement('span');s.className=k?'b':'a';s.textContent=p.name;legend.append(s)}body.replaceChildren(legend,grid);return}
 const top=Math.max(1,...w.players.map(p=>p.score));body.replaceChildren(...w.players.map((p,k)=>{const row=document.createElement('div');row.className='spec-row'+(r.winnerId===p.id?' win':'');
  const n=document.createElement('b');n.textContent=p.name;const sc=document.createElement('span');sc.textContent=p.score.toLocaleString()+(p.done?' ✓':'');const bar=document.createElement('i');bar.style.width=Math.round(p.score/top*100)+'%';bar.className=k?'b':'a';row.append(n,sc,bar);return row}))}
$('spec-stop').onclick=()=>stopWatch();
// players tell their spectators when the match is over; a spectator leaves when the room changes or a player does
setInterval(()=>{if(specs.size&&!(match&&match.state==='playing')&&specLast){const why=match&&!spacePeople.some(p=>p.id===match.with.id)?'left':'done';for(const to of specs)specSend(to,{k:'end',mid:specLast.mid,game:specLast.game,why});specs.clear();specLast=null}
 if(!watching)return;if(watching.room!==roomTag()||match){stopWatch(true);return}
 const w=watching.w;if(w&&!w.ended&&w.players.some(p=>!spacePeople.some(x=>x.id===p.id&&x.room===roomTag()))){w.ended=true;w.why='left';paintSpec()}
 else if(!w&&performance.now()-watching.at>6000){$('spec-status').textContent='They are not in a match right now.'}},700);
// ---- end spectating
function matchGone(){if(match&&!spacePeople.some(p=>p.id===match.with.id)){const n=match.with.name,was=match.state;match=null;if(was==='playing')mini?.end(`${n} left the game.`);else if(inMini())backToLobby()}}
// The Hot Spring's button: pick a calm breathing session or a rubber duck
function openSpring(){worldPrompt('A moment in the steam?','Settle into the water for a guided breathing break.','Start Steam Breath',()=>openMini('breath'))}


// Click an Arcade machine: a small prompt above it asks whether to play that machine's game. Yes: your Blip walks to the tile in
// front of it, stands there, and the game opens (owner, 2026-10-29). Not now, Esc, or clicking away closes the prompt.
let askedSeat=null;
function hideAsk(){$('play-ask').hidden=true;askedSeat=null}
function askArcade(s){if(game&&game.mini)return;const pop=$('play-ask'),name=ARCADE_NAME[s.game]||'this game',[x,y]=iso(s.i+.5,s.j+.5);askedSeat=s;pop.hidden=false;$('play-text').replaceChildren('Play ',Object.assign(document.createElement('b'),{textContent:name}),'?');
 pop.style.left=Math.round(Math.max(hole.left+110,Math.min(hole.right-110,x)))+'px';pop.style.top=Math.round(Math.max(hole.top+50,y-room.TH*2.6))+'px';
 $('play-go').onclick=()=>{const seat=askedSeat;hideAsk();if(seat)goSit(me,seat)};$('play-no').onclick=hideAsk}
function openArcadeGame(g2){if(g2==='flappy')flappyLobby();else if(g2==='ddr')ddrLobby();else if(g2==='pinball')pinballLobby();else if(g2==='duck')duckLobby();else if(g2==='latte')latteLobby();else if(g2==='tower')towerLobby();else if(g2==='claw')openClaw();else if(g2==='whack'){closeMini();openWhack()}}
if(!window.worldWin&&/[?&]lobby=/.test(location.search))setTimeout(()=>{const k=new URLSearchParams(location.search).get('lobby');if(k==='arcade')arcadeMenu();else if(k==='order')orderLobby();else if(k==='cafe')openCafe();else if(k==='club')openClub();else if(k==='dance')startGame();else openArcadeGame(k)},1600); /* preview only: open a game's panel for the UI audit */
// Plaza: toss a coin in the fountain, make a wish, get a fortune
const FORTUNES=['a friend is about to message you','your next song will slap','today’s a good day to start something small','someone is thinking about your Blip','drink some water, legend','you’ll find the thing you lost','big focus energy incoming','the next coffee is on someone else'];
let coin=null;function wish(){if(coin||wishOrAsk())return;const [fx,fy]=iso(4.5,4.5),[mx,my]=iso(me.i,me.j);coin={a:[mx,my-30],b:[fx,fy-room.TH*.6],t:performance.now()};say(me,'🪙 *makes a wish*');sfx.hop()}
function drawCoin(now){if(!coin)return;const u=(now-coin.t)/700;if(u>=1){const [x,y]=coin.b;for(let k=0;k<14;k++)sparks.push({x,y,vx:(Math.random()-.5)*3,vy:-1.5-Math.random()*2,life:1,c:pick(['#bff3f6','#ffffff','#ffe58a'])});sfx.ding();coin=null;setTimeout(()=>wishPanel(true),300);return}
 const x=lerp(coin.a[0],coin.b[0],u),y=lerp(coin.a[1],coin.b[1],u)-Math.sin(Math.PI*u)*80;g.fillStyle='#ffd24d';g.strokeStyle='#a8720f';g.lineWidth=1.5;g.beginPath();g.ellipse(x,y,5*Math.abs(Math.cos(u*12))+1.5,5,0,0,7);g.fill();g.stroke()}
// Hot Spring: rubber ducks bobbing around the pool (click one to squeak)
// Ducks are shared (owner, 2026-11-05 playtest): see duck-sync.js. A duck is {id, owner, seed, born}; its place is worked out from those, so
// everyone in the room sees the same ducks in the same places. Added, squeaked and removed ducks go to the room as small events.
const flock=new DuckSync.Flock(()=>performance.now());let duckSeq=0;const duckMe=()=>spaceMe?.id||'me';
const duckId=()=>`${duckMe().slice(0,8)}-${(++duckSeq).toString(36)}${Math.floor(Math.random()*1296).toString(36)}`;
const sendDuck=(msg,to)=>{if(SPACE)window.worldWin.space.send('duck',{...msg,room:roomTag(),...(to?{to}:{})}).catch(()=>{})};
function addDuck(){if(flock.list.length>=DuckSync.MAX_DUCKS){toast('That’s a lot of ducks. Click one to squeak it.');return}
 if(flock.mine(duckMe()).length>=DuckSync.PER_PERSON){toast('You already have three ducks out. Click one to squeak it.');return}
 const seed=1+Math.floor(Math.random()*999998),d=flock.add({op:'add',id:duckId(),seed,age:0},duckMe());if(!d)return;sendDuck({op:'add',id:d.id,seed:d.seed,age:0});sfx.pop();if(flock.list.length===1)setTimeout(()=>ents[0]&&say(ents[0],'is that… a duck? :D'),700)}
function duckEvent(v){if(!theme.spring||v.room!==roomTag())return;const from=String(v.from||'');
 if(v.op==='add')flock.add(v,from);else if(v.op==='squeak'){if(flock.squeak(String(v.id),performance.now()+180))tone([[1400,.04,900]],'square',.02)}else if(v.op==='remove')flock.remove(String(v.id),from)}
// people who come into the Hot Spring are sent your ducks (each once, with its age); people who leave take theirs with them
const duckPos=d=>flock.at(d,POOL);
function stepDucks(dt){flock.expire()}
function drawDucks(t){for(const d of flock.list){const p=duckPos(d),P=room.P,[x0,y0]=iso(p.i,p.j),x=sx(x0),y=sx(y0-room.TH*.25+Math.sin(t/500+p.i*3)*P)-(d.sq>t?2*P:0),px=(a,b,c)=>{g.fillStyle=c;g.fillRect(x+a*P,y+b*P,P,P)};d.sx=x0;d.sy=y0;
  for(let a=-3;a<=3;a++)for(let b=-1;b<=1;b++)px(a,b,'#ffd23f');for(let a=0;a<=2;a++)for(let b=-4;b<=-2;b++)px(a,b,'#ffd23f');px(p.di<0?-3:3,-3,'#ff8a2a');px(p.di<0?-4:4,-3,'#ff8a2a');px(1,-3,'#3b2a5c');for(let a=-3;a<=3;a++)px(a,2,'#e8b020');g.globalAlpha=.6;g.strokeStyle='#e8fbff';g.lineWidth=P;g.beginPath();g.ellipse(x,y+2*P,5*P,1.5*P,0,0,7);g.stroke();g.globalAlpha=1}}
function duckClick(x,y){for(const d of flock.list)if(d.sx!=null&&Math.hypot(d.sx-x,d.sy-room.TH*.3-y)<room.TW*.4){d.sq=performance.now()+180;sendDuck({op:'squeak',id:d.id});tone([[1400,.06,900],[1200,.05,800]],'square',.04);worldPrompt('A little duck race?','Follow this duck into Duck Drift, solo or with a friend.','Play Duck Drift',duckLobby);return true}return false}
rebuildHome();
// ---- Detail pass (owner, 2026-10-16: "as detailed as possible"). Every piece of furniture and every cosmetic is redrawn
// with shaded faces, lit top edges, a soft contact shadow and small parts (legs, drawers, knobs, screens, studs...).
// Helpers: blk() a shaded block, onL/onR/onTop paint a patch on a block's front-left / front-right face or its top.
const rgbOf=h=>{if(h.startsWith('rgb'))return h.match(/\d+/g).slice(0,3).map(Number); /* a tint() of a tint() */h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const n=parseInt(h.slice(0,6),16);return [n>>16&255,n>>8&255,n&255]};
const tint=(h,a)=>{const f=v=>Math.round(a>0?v+(255-v)*a:v*(1+a));const [r,gg,b]=rgbOf(h);return `rgb(${f(r)},${f(gg)},${f(b)})`};
function aoShadow(i,j,w,d,s=.1){quad(corner(i-s,j-s),corner(i+w+s,j-s),corner(i+w+s,j+d+s),corner(i-s,j+d+s),'#2a10301f')}
function blk(i,j,w,d,h,c,{lift=0,ao=true,rim=true}={}){if(ao&&!lift)aoShadow(i,j,w,d);up(lift,()=>{box(i,j,w,d,h,tint(c,.14),tint(c,-.3),tint(c,-.13));
 if(rim){const A=corner(i,j+d),B=corner(i+w,j+d),C=corner(i+w,j),P=room.P;g.strokeStyle=tint(c,.5);g.lineWidth=P;g.beginPath();g.moveTo(A[0]+P,A[1]-h+P*.5);g.lineTo(B[0],B[1]-h+P*.5);g.lineTo(C[0]-P,C[1]-h+P*.5);g.stroke()}})}
const fL=(i,j,w,d,h,u,v)=>{const A=corner(i,j+d),B=corner(i+w,j+d);return [lerp(A[0],B[0],u),lerp(A[1],B[1],u)-h*v]};
const fR=(i,j,w,d,h,u,v)=>{const A=corner(i+w,j+d),B=corner(i+w,j);return [lerp(A[0],B[0],u),lerp(A[1],B[1],u)-h*v]};
function onL(b,u0,u1,v0,v1,c){const [i,j,w,d,h,l=0]=b;up(l,()=>quad(fL(i,j,w,d,h,u0,v0),fL(i,j,w,d,h,u1,v0),fL(i,j,w,d,h,u1,v1),fL(i,j,w,d,h,u0,v1),c))}
function onR(b,u0,u1,v0,v1,c){const [i,j,w,d,h,l=0]=b;up(l,()=>quad(fR(i,j,w,d,h,u0,v0),fR(i,j,w,d,h,u1,v0),fR(i,j,w,d,h,u1,v1),fR(i,j,w,d,h,u0,v1),c))}
function onTop(b,a0,a1,b0,b1,c){const [i,j,w,d,h,l=0]=b,T=(a,bb)=>{const [x,y]=corner(i+a*w,j+bb*d);return [x,y-h]};up(l,()=>quad(T(a0,b0),T(a1,b0),T(a1,b1),T(a0,b1),c))}
const ptL=(b,u,v)=>{const [i,j,w,d,h,l=0]=b,[x,y]=fL(i,j,w,d,h,u,v);return [x,y-l]},ptR=(b,u,v)=>{const [i,j,w,d,h,l=0]=b,[x,y]=fR(i,j,w,d,h,u,v);return [x,y-l]};
const fLpt=(b,u,v)=>{const [i,j,w,d,h,l=0]=b,p=fL(i,j,w,d,h,u,v);return [p[0],p[1]-l]},fRpt=(b,u,v)=>{const [i,j,w,d,h,l=0]=b,p=fR(i,j,w,d,h,u,v);return [p[0],p[1]-l]};
const ptTop=(b,a,bb)=>{const [i,j,w,d,h,l=0]=b,[x,y]=corner(i+a*w,j+bb*d);return [x,y-h-l]};
// Couches (owner, 2026-11-03: "make sure other couchs have the same form"): every couch is drawn by couch-art.js, a
// sprite built from 3D boxes in the room's 2:1 view (61x49 game pixels standing on a 2x1 floor diamond whose top corner
// is sprite pixel (20,18)); each colourway is a palette. Cached per look; a turned couch is the same picture mirrored.
const couchCv=new Map();
function couchCanvas(opts){const key=JSON.stringify(opts);if(couchCv.has(key))return couchCv.get(key);const C=window.BlipCouch,rows=C.render(opts),F=C.frame(opts),c=document.createElement('canvas');c.width=F.W;c.height=F.H;const x=c.getContext('2d');
 rows.forEach((row,y)=>{for(let k=0;k<row.length;k++){const ch=row[k];if(ch==='.')continue;x.fillStyle=opts.pal[ch]||'#ff00ff';x.fillRect(k,y,1,1)}});couchCv.set(key,c);return c}
function drawCouch(i,j,w,d,view,o={}){if(!window.BlipCouch)return;const {P}=room,[X,Y]=corner(i,j),C=window.BlipCouch;aoShadow(i,j,w,d);g.save();g.imageSmoothingEnabled=false;if(w<d){g.translate(X,0);g.scale(-1,1);g.translate(-X,0)}
 const opts={view,pal:C.PINK,...o},F=C.frame(opts);g.drawImage(couchCanvas(opts),sx(X-F.ox*P),sx(Y-F.oy*P),F.W*P,F.H*P);g.restore()}
const pxs=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(sx(x),sx(y),Math.max(room.P,sx(w)),Math.max(room.P,sx(h)))};
const ell=(x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,Math.max(.5,rx),Math.max(.5,ry),0,0,7);g.fill()};
const legs=(i,j,w,d,h,c)=>{for(const [a,b] of [[i+.08,j+d-.08],[i+w-.08,j+d-.08],[i+w-.08,j+.08]]){const [x,y]=corner(a,b);pxs(x-room.P,y-h,room.P*2,h,c)}};

Object.assign(FURNI,{
 sofa:(i,j,w,d)=>{const {TH,P}=room,body='#dc5aa4',hi='#ff9fd8',deep='#c04a90';aoShadow(i,j,w,d);legs(i,j,w,d,TH*.12,'#7a3a62');
  // a sofa you can read at a glance (owner, 2026-10-31: "fix the couch design"): a tall back with two plump back cushions, a low
  // base, two seat cushions and arms that sit only a little above them, plus one throw pillow
  // 2026-11-03 ("couch cosmetic still weird looking"): the back cushions now sit inside the backrest instead of poking above it,
  // the seat is lower, and the throw pillow is a soft pink pillow leaning on the back, not a lavender cube
  // the Classic (owner approved couch concept 1, 2026-11-03): one padded backrest with a rolled top, two plump seat
  // cushions, rolled arms just above the seat and a small pale pillow
  blk(i+.04,j+.28,w-.08,d-.32,TH*.2,deep,{lift:TH*.12,ao:false});
  blk(i+.02,j,w-.04,.3,TH*.6,body,{lift:TH*.12,ao:false});blk(i+.06,j+.02,w-.12,.26,TH*.1,hi,{lift:TH*.7,ao:false});
  for(let k=0;k<w;k++){const b=[i+k+.12-(k?.06:0),j+.3,.82,d-.42,TH*.2,TH*.3];blk(...b.slice(0,5),hi,{lift:TH*.3,ao:false});onTop(b,.06,.94,.78,.96,'#ffd2ec')}
  for(const a of [i-.02,i+w-.24]){blk(a,j+.02,.26,d-.04,TH*.4,body,{lift:TH*.12,ao:false});blk(a+.02,j+.04,.22,d-.08,TH*.08,hi,{lift:TH*.52,ao:false})}
  blk(i+.3,j+.32,.32,.1,TH*.26,'#ffe4f2',{lift:TH*.5,ao:false})},
 beanbag:(i,j)=>{const [x,y]=iso(i,j),{TW,TH}=room;ell(x,y+TH*.05,TW*.36,TH*.3,'#2a103024');ell(x,y-TH*.3,TW*.34,TH*.55,'#5aa9e0');ell(x-TW*.02,y-TH*.38,TW*.31,TH*.48,'#9fd8ff');ell(x-TW*.08,y-TH*.55,TW*.15,TH*.2,'#c9ecff');ell(x+TW*.06,y-TH*.32,TW*.1,TH*.12,'#7cc4f0');
  g.strokeStyle='#5aa9e088';g.lineWidth=room.P;g.beginPath();g.ellipse(x,y-TH*.3,TW*.2,TH*.32,0,3.6,5.6);g.stroke();pxs(x-TW*.12,y-TH*.66,room.P*2,room.P,'#ffffff')},
 tv:(i,j,w,d,t)=>{const {TH,P}=room,st=[i+.05,j+.15,.9,.75,TH*.5];blk(...st,'#7a6a9a');onL(st,.08,.48,.18,.82,'#5c4d7a');onL(st,.52,.92,.18,.82,'#5c4d7a');for(const u of [.28,.72]){const [x,y]=ptL(st,u,.5);pxs(x-P/2,y-P/2,P,P,'#ffe58a')}
  const tvb=[i+.12,j+.22,.76,.5,TH*.85,TH*.5];blk(...tvb.slice(0,5),'#3a3350',{lift:TH*.5,ao:false});onL(tvb,.07,.93,.12,.88,'#171226');const on=Math.floor(t/2600)%3;onL(tvb,.12,.88,.18,.82,['#59f0ff','#ff8fd8','#7be37b'][on]);
  for(let k=0;k<5;k++){const [x,y]=ptL(tvb,.15,.25+k*.12);g.globalAlpha=.25;pxs(x,y,room.TW*.28,P,'#ffffff');g.globalAlpha=1}const [bx,by]=ptL(tvb,.5,.5);pxs(bx-P*2,by-P*2+Math.round(Math.sin(t/300))*P,P*4,P*3,'#ffffff');
  const [ax,ay]=ptTop(tvb,.5,.5);g.strokeStyle='#2a2440';g.lineWidth=P;g.beginPath();g.moveTo(ax,ay);g.lineTo(ax-room.TW*.15,ay-TH*.7);g.moveTo(ax,ay);g.lineTo(ax+room.TW*.12,ay-TH*.75);g.stroke();pxs(ax-room.TW*.15-P,ay-TH*.7-P,P*2,P*2,'#ff8fd8')},
 plant:(i,j,w,d,t)=>{const {TH,TW,P}=room,pot=[i+.24,j+.24,.52,.52,TH*.45];blk(...pot,'#d98a5a');onL(pot,0,1,.55,.7,'#ffffff30');blk(i+.2,j+.2,.6,.6,TH*.1,'#e89a68',{lift:TH*.45,ao:false});onTop([i+.25,j+.25,.5,.5,TH*.1,TH*.45],.1,.9,.1,.9,'#5a3a26');
  const [x,y]=iso(i,j),sway=reduced?0:Math.sin(t/1400+i)*TW*.02;g.strokeStyle='#3f8f3f';g.lineWidth=P;for(let k=0;k<4;k++){g.beginPath();g.moveTo(x,y-TH*.6);g.lineTo(x+(k-1.5)*TW*.08+sway,y-TH*(1.2+k%2*.3));g.stroke()}
  for(let a=0;a<7;a++){const lx=x+Math.cos(a*.95)*TW*.17+sway,ly=y-TH*1.15-Math.sin(a*1.6)*TH*.38;g.save();g.translate(lx,ly);g.rotate(a*.9);ell(0,P*.6,TW*.11,TH*.26,'#3f9f4f');ell(0,0,TW*.1,TH*.24,a%2?'#7be37b':'#5fcf6f');pxs(-P,-TH*.12,P,TH*.15,'#a8f0a8');g.restore()}
  pxs(x+TW*.08+sway,y-TH*1.62,P*2,P*2,'#ff8fd8');pxs(x-TW*.13+sway,y-TH*1.35,P*2,P*2,'#ffe58a')},
 lamp:(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room;ell(x,y+TH*.1,TW*.5,TH*.5,'#ffe58a22');ell(x,y,TW*.18,TH*.14,'#6b5a8a');ell(x,y-P,TW*.15,TH*.1,'#9a86c4');pxs(x-P,y-TH*2.1,P*2,TH*2.1,'#9a86c4');pxs(x-P,y-TH*2.1,P,TH*2.1,'#c9b8f0');pxs(x-P*2,y-TH*1.1,P*4,P*2,'#6b5a8a');
  g.fillStyle='#ffe58a';g.shadowColor='#ffe58a';g.shadowBlur=18;g.beginPath();g.moveTo(x-TW*.12,y-TH*2.7);g.lineTo(x+TW*.12,y-TH*2.7);g.lineTo(x+TW*.22,y-TH*2.05);g.lineTo(x-TW*.22,y-TH*2.05);g.closePath();g.fill();g.shadowBlur=0;
  g.fillStyle='#f0c84a';g.beginPath();g.moveTo(x+TW*.04,y-TH*2.7);g.lineTo(x+TW*.12,y-TH*2.7);g.lineTo(x+TW*.22,y-TH*2.05);g.lineTo(x+TW*.1,y-TH*2.05);g.fill();ell(x,y-TH*2.05,TW*.22,TH*.08,'#fff6c8');pxs(x-TW*.2,y-TH*2.2,TW*.4,P,'#ffffff55')},
 table:(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room;ell(x,y+TH*.05,TW*.34,TH*.26,'#2a103024');ell(x,y,TW*.16,TH*.12,'#6b4626');pxs(x-P*1.5,y-TH*.62,P*3,TH*.62,'#8f6238');pxs(x-P*1.5,y-TH*.62,P,TH*.62,'#b8834f');
  ell(x,y-TH*.58,TW*.4,TH*.4,'#a8794a');ell(x,y-TH*.64,TW*.4,TH*.4,'#e4b27f');ell(x-TW*.06,y-TH*.7,TW*.28,TH*.26,'#efc595');g.strokeStyle='#c4925f';g.lineWidth=P;g.beginPath();g.ellipse(x,y-TH*.64,TW*.3,TH*.3,0,0,7);g.stroke();
  if(theme.cafe){pxs(x-TW*.12,y-TH*.86,P*4,P*3,'#ffffff');pxs(x-TW*.12,y-TH*.86,P*4,P,'#c98a5a');pxs(x-TW*.12+P*4,y-TH*.84,P,P*2,'#ffffff');ell(x+TW*.12,y-TH*.7,TW*.07,TH*.06,'#ffffff');pxs(x+TW*.1,y-TH*.82,P*2,P*3,'#ff9fd8')}
  else{pxs(x-P,y-TH*1.05,P*2,TH*.38,'#bff3f6');pxs(x-P*2,y-TH*1.18,P*4,P*2,'#ff8fd8')}},
 cabinet:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j,.9,.78,TH*1.85];blk(...b,'#6b4fd6');const col=['#59f0ff','#ff8fd8','#ffe58a'][(i+Math.floor(t/600))%3];
  onR(b,.1,.9,.1,.9,'#4f3bb0');for(let k=0;k<3;k++)onR(b,.15+k*.25,.3+k*.25,.15,.85,k%2?'#ff8fd855':'#59f0ff55');
  onL(b,.06,.94,.84,.98,col);for(let k=0;k<6;k++){const [mx,my]=ptL(b,.18+k*.13,.91);pxs(mx,my,P,P,'#120a2a')}
  onL(b,.1,.9,.48,.8,'#120a2a');onL(b,.16,.84,.52,.76,'#1a3a4a');const fr=Math.floor(t/200);for(let k=0;k<3;k++){const [ix,iy]=ptL(b,.3+((fr+k*7)%10)/20,.7-k*.05);pxs(ix,iy,P*2,P,k?'#ff8fd8':'#7be37b')}{const [px2,py2]=ptL(b,.5+Math.sin(t/400)*.2,.56);pxs(px2,py2,P*2,P*2,'#ffe58a')}
  const cp=[i+.08,j+.72,.84,.22,TH*.1,TH*.82];blk(...cp.slice(0,5),'#3a2a8a',{lift:TH*.82,ao:false});const [jx,jy]=ptTop(cp,.25,.5);pxs(jx-P/2,jy-TH*.25,P,TH*.25,'#2a2440');ell(jx,jy-TH*.27,P*1.6,P*1.4,'#ff4d6d');
  ['#59f0ff','#ff8fd8','#ffe58a'].forEach((c2,k)=>{const [bx,by]=ptTop(cp,.5+k*.15,.5);ell(bx,by,P*1.2,P*.8,c2)});onL(b,.4,.6,.2,.28,'#ff9a3d');onL(b,.05,.95,0,.08,'#2a1d6a')},
 bigtv:(i,j,w,d,t)=>{const {TH,P}=room,b=[i+.15,j,.7,2,TH*2.1];blk(...b,'#2f2940');onR(b,.05,.95,.3,.95,'#120a2a');onR(b,.08,.92,.34,.91,'#0e3a4a');
  // the Wilds battle on the big screen: two Blips, HP bars, a hit flash now and then
  const hit=Math.floor(t/900)%4===0;onR(b,.12,.42,.82,.86,'#7be37b');onR(b,.58,.58+.3*(.4+.6*Math.abs(Math.sin(t/3000))),.82,.86,'#ff6b8a');
  const [ax,ay]=ptR(b,.28,.45),[bx,by]=ptR(b,.72,.55);drawBlip(sprite('volt'),sx(ax),sx(ay),12*P);drawBlip(sprite('ember'),sx(bx),sx(by),12*P,{flip:true});if(hit){g.globalAlpha=.6;onR(b,.08,.92,.34,.91,'#ffffff');g.globalAlpha=1}
  for(let k=0;k<6;k++)onR(b,.1+k*.14,.16+k*.14,.08,.22,'#1e1a2a');onL([i+.15,j,.7,2,TH*2.1],.15,.85,.4,.7,'#3a3350')},
 fountain:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i,j,2,2,TH*.4];blk(...b,'#dfe7ec');for(const v of [.33,.66])onL(b,0,1,v,v+.06,'#aab8c255'),onR(b,0,1,v,v+.06,'#aab8c255');for(let k=1;k<6;k++){onL(b,k/6,k/6+.02,0,.33,'#aab8c266');onR(b,k/6+.08,k/6+.1,.33,.66,'#aab8c266')}
  onTop(b,.1,.9,.1,.9,'#5fb8d8');onTop(b,.14,.86,.14,.86,'#7fd8f0');const [x,y]=iso(i+.5,j+.5),wy=y-TH*.4;
  for(let k=0;k<3;k++){const u=((t/1600)+k/3)%1;g.globalAlpha=(1-u)*.6;g.strokeStyle='#e8fbff';g.lineWidth=P;g.beginPath();g.ellipse(x,wy,TW*.15+u*TW*.5,TH*.15+u*TH*.5,0,0,7);g.stroke()}g.globalAlpha=1;
  pxs(x-TW*.06,wy-TH*1.25,TW*.12,TH*1.25,'#c4d0d8');pxs(x-TW*.06,wy-TH*1.25,P,TH*1.25,'#e6eef2');ell(x,wy-TH*1.25,TW*.3,TH*.2,'#aab8c2');ell(x,wy-TH*1.3,TW*.28,TH*.16,'#7fd8f0');pxs(x-P,wy-TH*1.75,P*2,TH*.45,'#c4d0d8');ell(x,wy-TH*1.8,TW*.06,TH*.05,'#bff3f6');
  for(let a=0;a<6;a++){const ang=a/6*Math.PI*2+t/3000;for(let s=0;s<6;s++){const u=((t/700)+s/6)%1,dx=Math.cos(ang)*TW*(.28+u*.3),dy=Math.sin(ang)*TH*(.2+u*.3);g.globalAlpha=.85-u*.5;pxs(x+dx,wy-TH*1.3+u*u*TH*1.1+dy*.4+dy*u,P,P,'#e8fbff')}}g.globalAlpha=1;
  for(let k=0;k<4;k++){const a=t/500+k*1.7;g.globalAlpha=.5+.5*Math.sin(t/200+k);pxs(x+Math.cos(a)*TW*.5,wy+Math.sin(a)*TH*.45,P*2,P,'#ffffff')}g.globalAlpha=1},
 bench:(i,j,w,d)=>{const {TH,P}=room;aoShadow(i,j,w,d);for(const a of [i+.15,i+w-.15]){for(const bb of [j+.15,j+d-.15]){const [x,y]=corner(a,bb);pxs(x-P,y-TH*.38,P*2,TH*.38,'#4a4a5a')}}
  for(let k=0;k<3;k++)blk(i,j+.1+k*.28,w,.22,TH*.08,'#d9a36f',{lift:TH*.36,ao:false});for(let k=0;k<2;k++)blk(i+.05,j+.02,w-.1,.08,TH*.16,'#c8925f',{lift:TH*(.62+k*.26),ao:false});
  for(const a of [i+.1,i+w-.18]){const [x,y]=corner(a,j+.06);pxs(x-P,y-TH*.95,P*2,TH*.6,'#4a4a5a')}},
 desk:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i,j,1,1,TH*.75];aoShadow(i,j,1,1);legs(i,j,1,1,TH*.75,'#7a5ca8');blk(i,j,1,1,TH*.12,'#d9c3f2',{lift:TH*.63,ao:false});const dr=[i+.5,j+.05,.45,.9,TH*.6];blk(...dr,'#c4a8e8');for(const v of [.12,.45,.78]){onL(dr,.12,.88,v,v+.25,'#b597dc');const [kx,ky]=ptL(dr,.5,v+.12);pxs(kx-P/2,ky,P,P,'#ffe58a')}
  const mon=[i+.25,j+.18,.45,.12,TH*.55,TH*.75];const [sx0,sy0]=ptTop([i+.4,j+.3,.15,.1,0,TH*.75],.5,.5);pxs(sx0-P,sy0-TH*.25,P*2,TH*.25,'#2f2940');blk(...mon.slice(0,5),'#2f2940',{lift:TH*.95,ao:false});onL([i+.25,j+.18,.45,.12,TH*.55,TH*.95],.08,.92,.1,.9,Math.floor(t/900+i)%7?'#59f0ff':'#bff3f6');
  for(let k=0;k<3;k++){const [cx2,cy2]=ptL([i+.25,j+.18,.45,.12,TH*.55,TH*.95],.18,.7-k*.2);pxs(cx2,cy2,TW*(.08+.05*((k+i)%3)),P,'#0e3a4a')}
  const kb=[i+.2,j+.55,.5,.2,TH*.05,TH*.75];blk(...kb.slice(0,5),'#4a4260',{lift:TH*.75,ao:false});for(let k=0;k<4;k++){const [kx,ky]=ptTop(kb,.15+k*.22,.5);pxs(kx,ky,P,P,'#c9b8f0')}
  const [mx,my]=ptTop([i,j,1,1,TH*.75],.85,.75);pxs(mx-P*1.5,my-P*3,P*3,P*3,'#ffffff');pxs(mx-P*1.5,my-P*3,P*3,P,'#c98a5a');if(!reduced){g.globalAlpha=.5;pxs(mx-P/2,my-P*5-((t/300)%3)*P,P,P,'#ffffff');g.globalAlpha=1}
  g.fillStyle='#ffe58a';g.globalAlpha=.18;g.beginPath();g.ellipse(...iso(i+.2,j),TW*.35,TH*.4,0,0,7);g.fill();g.globalAlpha=1},
 shelf:(i,j,w,d,t)=>{const {TH,P}=room,b=[i,j,1,1,TH*2.7];blk(...b,'#c9935f');onL(b,.07,.93,.04,.96,'#5a3a26');const C=['#ff8fd8','#59f0ff','#ffe58a','#7be37b','#c9a8ff','#ff9a6b','#9fd8ff'];
  for(let s=0;s<3;s++){const v0=.06+s*.32;onL(b,.07,.93,v0,v0+.03,'#a8794a');let u=.1,k=s*3;while(u<.86){const bw=.06+((k*7)%3)*.025,bh=.18+((k*5)%4)*.03;onL(b,u,u+bw,v0+.03,v0+.03+bh,C[k%C.length]);onL(b,u,u+.015,v0+.03,v0+.03+bh,'#00000033');u+=bw+.012;k++}}
  const [tx,ty]=ptTop(b,.3,.5);pxs(tx-P,ty-TH*.35,P*3,TH*.35,'#ffe58a');pxs(tx-P*2,ty-TH*.4,P*5,P*2,'#ffe58a');const [px2,py2]=ptTop(b,.7,.5);ell(px2,py2-P*2,P*3,P*2,'#d98a5a');ell(px2,py2-P*5,P*3,P*3,'#7be37b')},
 bench2:null});
delete FURNI.bench2;
// small finishing touches for the Café counter, Hot Spring props and the Club gear
{const counter=FURNI.counter;FURNI.counter=(i,j,w,d,t)=>{aoShadow(i,j,w,d);counter(i,j,w,d,t);const b=[i,j,w,d,room.TH*.85];for(let k=1;k<w*3;k++)onL(b,k/(w*3),k/(w*3)+.006,.08,.92,'#8f623855');onL(b,0,1,.9,.97,'#ffffff40');onL(b,0,1,0,.08,'#6b4626')}}
FURNI.buckets=(i,j)=>{const {TH,P}=room;for(const [a,bb,s,h] of [[i+.12,j+.12,.42,TH*.55],[i+.5,j+.45,.36,TH*.45]]){const b=[a,bb,s,s,h];blk(...b,'#c9935f');for(let k=1;k<4;k++)onL(b,k/4,k/4+.04,0,1,'#8f623866');for(const v of [.2,.75])onL(b,0,1,v,v+.1,'#9aa3b0');onTop(b,.12,.88,.12,.88,'#7fd0f2')}};
FURNI.towels=(i,j)=>{const {TH}=room,s=[i+.2,j+.2,.6,.6,TH*.4];blk(...s,'#c9935f');legs(i+.2,j+.2,.6,.6,0,'#8f6238');[['#ffffff',.4],['#ffb3e2',.58],['#bff3f6',.76]].forEach(([c,l])=>{const b=[i+.25,j+.25,.5,.5,TH*.18,TH*l];blk(...b.slice(0,5),c,{lift:TH*l,ao:false});onL(b,0,1,.4,.55,'#00000014');onTop(b,.1,.9,.45,.52,'#ffffff55')})};
FURNI.lantern=(i,j,w,d,t)=>{const {TH,P}=room;blk(i+.25,j+.25,.5,.5,TH*.18,'#8b95a5');blk(i+.36,j+.36,.28,.28,TH*.55,'#aab4c2',{lift:TH*.18,ao:false});const L=[i+.2,j+.2,.6,.6,TH*.5,TH*.73];blk(...L.slice(0,5),'#c4ccd8',{lift:TH*.73,ao:false});
 g.globalAlpha=.8+.2*Math.sin(t/300);onL(L,.2,.8,.2,.8,'#ffd27a');onR(L,.2,.8,.2,.8,'#ffbf4a');g.globalAlpha=1;onL(L,.48,.52,.2,.8,'#6b7486');onR(L,.48,.52,.2,.8,'#6b7486');blk(i+.08,j+.08,.84,.84,TH*.14,'#6b7486',{lift:TH*1.23,ao:false});blk(i+.3,j+.3,.4,.4,TH*.14,'#8b95a5',{lift:TH*1.37,ao:false});
 const [x,y]=iso(i,j);g.globalAlpha=.15;ell(x,y,room.TW*.6,TH*.6,'#ffd27a');g.globalAlpha=1};
{const sp=FURNI.speaker;FURNI.speaker=(i,j,w,d,t)=>{aoShadow(i+.1,j+.1,.8,.8);sp(i,j,w,d,t);const b=[i+.1,j+.1,.8,.8,room.TH*2.4];for(let r=0;r<12;r++)for(let c=0;c<5;c++){const [x,y]=ptR(b,.12+c*.18,.08+r*.075);pxs(x,y,room.P,room.P,'#3a2a6e')}onL(b,0,1,.96,1,'#ff5fd2')}}
{const df=FURNI.dancefloor;FURNI.dancefloor=(i,j,w,d,t)=>{df(i,j,w,d,t);g.strokeStyle='#ffffff22';g.lineWidth=room.P;for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++){const [x,y]=iso(a,c);g.beginPath();g.moveTo(x-room.TW*.38,y);g.lineTo(x,y-room.TH*.38);g.lineTo(x+room.TW*.38,y);g.stroke()}}}

// ---- Your Room's basics and the cosmetics, redrawn
const setDecor=(id,fn)=>{DECOR[id].draw=fn;FURNI['d_'+id]=fn};
setDecor('bed',(i,j)=>{const {TH,P}=room;aoShadow(i,j,2,1);legs(i,j,2,1,TH*.15,'#8f6238');blk(i,j,2,1,TH*.22,'#c9935f',{lift:TH*.12,ao:false});const m=[i+.04,j+.06,1.9,.88,TH*.18,TH*.34];blk(...m.slice(0,5),'#ffffff',{lift:TH*.34,ao:false});
 const bl=[i+.04,j+.04,1.25,.92,TH*.08,TH*.52];blk(...bl.slice(0,5),'#c9a8ff',{lift:TH*.52,ao:false});for(let k=1;k<5;k++)onTop(bl,k/5,k/5+.04,0,1,'#b08ae8');onTop(bl,.92,1,0,1,'#e6d8ff');onL(bl,0,1,0,1,'#a98ae0');
 const pl=[i+1.42,j+.18,.4,.64,TH*.14,TH*.52];blk(...pl.slice(0,5),'#fff6fb',{lift:TH*.52,ao:false});onTop(pl,.2,.8,.45,.55,'#f0d8e8');
 const hb=[i+1.84,j,.16,1,TH*1.1,TH*.12];blk(...hb.slice(0,5),'#e07ab8',{lift:TH*.12,ao:false});const [hx,hy]=ptL(hb,.5,.6);[[0,0],[2,0],[-1,1],[0,1],[1,1],[2,1],[3,1],[0,2],[1,2],[2,2],[1,3]].forEach(([a,b2])=>pxs(hx+(a-1)*P,hy+(b2-1)*P,P,P,'#ffd6ef'))});
setDecor('rug',(i,j,w,d)=>{for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++)tile(a,b,'#9fe3ea','#7fd0dc',false);const b=[i,j,w,d,0];onTop(b,.06,.94,.08,.92,'#ff9fd8');onTop(b,.1,.9,.14,.86,'#bff3f6');
 for(let k=0;k<5;k++){const a0=.2+k*.13;onTop(b,a0,a0+.08,.42,.58,k%2?'#ffe58a':'#c9a8ff')}for(let k=0;k<12;k++){const [x,y]=ptTop(b,k/11,1);pxs(x,y,room.P,room.P*2,'#ffffff')}});
setDecor('tabtower',(i,j,w,d,t)=>{const {TH,P}=room;aoShadow(i+.15,j+.2,.7,.6);['#4285f4','#34a853','#fbbc05','#ea4335','#4285f4'].forEach((c,k)=>{const b=[i+.15+(k%2)*.07,j+.2,.66,.55,TH*.26,TH*.3*k];blk(...b.slice(0,5),c,{lift:TH*.3*k,ao:false});onL(b,.06,.4,.55,.85,'#ffffff');onL(b,.08,.14,.62,.78,c);onL(b,.5,.92,.62,.72,'#ffffff88')});
 const b=[i+.3,j+.3,.35,.3,TH*.14,TH*1.5];blk(...b.slice(0,5),'#ffffff',{lift:TH*1.5,ao:false});const [x,y]=ptTop(b,.5,.5);ell(x,y,P*1.6,P*1,'#4285f4')});
setDecor('boombox',(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.08,j+.25,.84,.5,TH*.95];blk(...b,'#2b2b33');const beat=1+.15*Math.max(0,Math.sin(t/250));
 for(const u of [.24,.76]){const [x,y]=ptL(b,u,.48);ell(x,y,TW*.14*beat,TH*.26*beat,'#0b0b0f');ell(x,y,TW*.09*beat,TH*.17*beat,'#26262e');ell(x,y,TW*.03,TH*.05,'#1ed760')}
 onL(b,.4,.6,.3,.7,'#16161c');onL(b,.43,.57,.42,.58,'#3a3a44');for(let k=0;k<5;k++){const lv=.5+.5*Math.sin(t/180+k*1.4);onL(b,.12+k*.17,.18+k*.17,.84,.84+.1*lv,'#1ed760')}
 const hd=[i+.25,j+.4,.5,.12,TH*.08,TH*1.25];blk(...hd.slice(0,5),'#3a3a44',{lift:TH*1.25,ao:false});for(const a of [i+.27,i+.7]){const [x,y]=corner(a,j+.45);pxs(x-P/2,y-TH*1.25,P,TH*.3,'#3a3a44')}});
setDecor('lion',(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room,bob=reduced?0:Math.round(Math.sin(t/900))*P;ell(x,y+TH*.05,TW*.3,TH*.22,'#2a103024');ell(x,y-TH*.3,TW*.24,TH*.3,'#e8973c');ell(x-TW*.15,y-TH*.08,TW*.07,TH*.08,'#ffb347');ell(x+TW*.15,y-TH*.08,TW*.07,TH*.08,'#ffb347');
 for(let k=0;k<12;k++){const a=k/12*Math.PI*2;ell(x+Math.cos(a)*TW*.25,y-TH*.95+Math.sin(a)*TH*.42+bob,TW*.09,TH*.16,k%2?'#a8521e':'#c4702a')}ell(x,y-TH*.95+bob,TW*.21,TH*.38,'#ffb347');ell(x-TW*.14,y-TH*1.3+bob,TW*.05,TH*.08,'#ffb347');ell(x+TW*.14,y-TH*1.3+bob,TW*.05,TH*.08,'#ffb347');
 pxs(x-TW*.1,y-TH*1.05+bob,P*2,P*2,'#3b2a5c');pxs(x+TW*.06,y-TH*1.05+bob,P*2,P*2,'#3b2a5c');pxs(x-TW*.1+P,y-TH*1.05+bob,P,P,'#ffffff');pxs(x+TW*.06+P,y-TH*1.05+bob,P,P,'#ffffff');ell(x,y-TH*.82+bob,TW*.09,TH*.1,'#fff0d8');pxs(x-P,y-TH*.9+bob,P*2,P,'#a8521e');pxs(x-P*2,y-TH*.74+bob,P,P,'#a8521e');pxs(x+P,y-TH*.74+bob,P,P,'#a8521e');pxs(x-TW*.17,y-TH*.86+bob,P*2,P,'#ff9fb0');pxs(x+TW*.12,y-TH*.86+bob,P*2,P,'#ff9fb0')});
setDecor('compass',(i,j)=>{const [x,y]=iso(i+.5,j+.5),{TW,TH,P}=room;ell(x,y,TW*.9,TH*.9,'#1f58b0');ell(x,y,TW*.84,TH*.84,'#2a6fd6');ell(x,y,TW*.72,TH*.72,'#eef5ff');g.strokeStyle='#9ec2f0';g.lineWidth=P;g.beginPath();g.ellipse(x,y,TW*.55,TH*.55,0,0,7);g.stroke();
 for(let k=0;k<16;k++){const a=k/16*Math.PI*2,r=k%4?.62:.58;pxs(x+Math.cos(a)*TW*r,y+Math.sin(a)*TH*r,P,P,'#2a6fd6')}g.fillStyle='#ff4d4d';g.beginPath();g.moveTo(x,y-TH*.5);g.lineTo(x+TW*.07,y);g.lineTo(x-TW*.07,y);g.fill();g.fillStyle='#9aa8c0';g.beginPath();g.moveTo(x,y+TH*.5);g.lineTo(x+TW*.07,y);g.lineTo(x-TW*.07,y);g.fill();
 g.fillStyle='#ffd24d';g.beginPath();g.moveTo(x-TW*.45,y);g.lineTo(x,y-TH*.06);g.lineTo(x+TW*.45,y);g.lineTo(x,y+TH*.06);g.fill();ell(x,y,P*1.5,P*1.2,'#3b2a5c')});
setDecor('foxplush',(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room;ell(x,y+TH*.05,TW*.3,TH*.2,'#2a103024');g.save();g.translate(x+TW*.24,y-TH*.32);g.rotate(.7+(reduced?0:Math.sin(t/700)*.12));ell(0,0,TW*.15,TH*.26,'#ff7a2a');ell(0,-TH*.18,TW*.08,TH*.1,'#ffffff');g.restore();
 ell(x,y-TH*.42,TW*.22,TH*.36,'#ff7a2a');ell(x,y-TH*.34,TW*.12,TH*.22,'#fff3e6');ell(x,y-TH*.95,TW*.2,TH*.28,'#ff7a2a');g.fillStyle='#ff7a2a';g.beginPath();g.moveTo(x-TW*.2,y-TH*1.05);g.lineTo(x-TW*.14,y-TH*1.45);g.lineTo(x-TW*.03,y-TH*1.15);g.moveTo(x+TW*.2,y-TH*1.05);g.lineTo(x+TW*.14,y-TH*1.45);g.lineTo(x+TW*.03,y-TH*1.15);g.fill();
 g.fillStyle='#3b2a5c';g.beginPath();g.moveTo(x-TW*.15,y-TH*1.12);g.lineTo(x-TW*.14,y-TH*1.36);g.lineTo(x-TW*.08,y-TH*1.15);g.moveTo(x+TW*.15,y-TH*1.12);g.lineTo(x+TW*.14,y-TH*1.36);g.lineTo(x+TW*.08,y-TH*1.15);g.fill();ell(x,y-TH*.86,TW*.11,TH*.12,'#fff3e6');
 pxs(x-TW*.1,y-TH*1.02,P*2,P*2,'#3b2a5c');pxs(x+TW*.06,y-TH*1.02,P*2,P*2,'#3b2a5c');pxs(x-P,y-TH*.86,P*2,P,'#3b2a5c');pxs(x-TW*.08,y-TH*.18,P*3,P*2,'#3b2a5c');pxs(x+TW*.03,y-TH*.18,P*3,P*2,'#3b2a5c')});
setDecor('headset',(i,j,w,d,t)=>{const {TH,TW,P}=room;blk(i+.3,j+.3,.4,.4,TH*.1,'#2a2a36');const [x,y]=iso(i,j);pxs(x-P,y-TH*1.15,P*2,TH*1.05,'#3a3a4a');pxs(x-P,y-TH*1.15,P,TH*1.05,'#5a5a6e');
 g.strokeStyle='#5865f2';g.lineWidth=P*2.4;g.beginPath();g.arc(x,y-TH*1.12,TW*.18,Math.PI*1.05,Math.PI*1.95);g.stroke();g.strokeStyle='#8a93ff';g.lineWidth=P;g.beginPath();g.arc(x,y-TH*1.14,TW*.18,Math.PI*1.2,Math.PI*1.5);g.stroke();
 for(const s of [-1,1]){pxs(x+s*TW*.2-P*2,y-TH*1.2,P*4,P*6,'#3a3fbf');pxs(x+s*TW*.2-P*1.5,y-TH*1.15,P*3,P*5,'#5865f2');pxs(x+s*TW*.2-P/2,y-TH*1.05,P,P*2,Math.floor(t/600)%2?'#7be37b':'#1e9e4e')}g.strokeStyle='#2a2a36';g.lineWidth=P;g.beginPath();g.moveTo(x-TW*.2,y-TH*.92);g.quadraticCurveTo(x-TW*.24,y-TH*.6,x-TW*.06,y-TH*.62);g.stroke();pxs(x-TW*.07,y-TH*.66,P*2,P*2,'#3a3a4a')});
setDecor('shapes',(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.2,j+.2,.6,.6,TH*.4];blk(...b,'#f4f4f8');onL(b,.1,.9,.4,.5,'#e3e3ec');const [x,y]=ptTop(b,.5,.5),r=reduced?0:Math.sin(t/1200)*.25;
 ell(x-TW*.12,y-TH*.32,TW*.1,TH*.2,'#f24e1e');pxs(x-TW*.16,y-TH*.42,P*2,P,'#ff9a7a');g.save();g.translate(x+TW*.1,y-TH*.4);g.rotate(r);g.fillStyle='#a259ff';g.fillRect(-TW*.08,-TW*.08,TW*.16,TW*.16);g.fillStyle='#c79bff';g.fillRect(-TW*.08,-TW*.08,TW*.16,P);g.restore();
 g.fillStyle='#0acf83';g.beginPath();g.moveTo(x,y-TH*1.25);g.lineTo(x+TW*.1,y-TH*.75);g.lineTo(x-TW*.1,y-TH*.75);g.fill();g.fillStyle='#1abcfe';g.beginPath();g.arc(x,y-TH*1.45,TW*.06,0,7);g.fill()});
setDecor('codedesk',(i,j,w,d,t)=>{const {TH,TW,P}=room;aoShadow(i,j+.1,2,.8);legs(i,j+.1,2,.8,TH*.7,'#141826');blk(i,j+.1,2,.8,TH*.1,'#3a3f55',{lift:TH*.6,ao:false});
 for(const [a,cols,glow] of [[i+.15,['#7aa2f7','#9ece6a','#e0af68','#bb9af7','#7dcfff'],'#1b2440'],[i+1.05,['#f7768e','#7dcfff','#9ece6a'],'#22193a']]){const m=[a,j+.25,.8,.1,TH*.75,TH*.95];const [px2,py2]=ptTop([a+.35,j+.3,.1,.05,0,TH*.7],.5,.5);pxs(px2-P,py2-TH*.25,P*2,TH*.25,'#141826');
  blk(...m.slice(0,5),'#141826',{lift:TH*.95,ao:false});onL(m,.05,.95,.08,.92,glow);for(let k=0;k<6;k++){const [lx,ly]=ptL(m,.1+(k%3)*.05,.8-k*.12);pxs(lx,ly,TW*(.12+((k*5+Math.floor(t/800))%4)*.06),P,cols[(k+Math.floor(t/700))%cols.length])}}
 const kb=[i+.4,j+.6,1.2,.22,TH*.05,TH*.7];blk(...kb.slice(0,5),'#2a2f44',{lift:TH*.7,ao:false});for(let k=0;k<10;k++){const [kx,ky]=ptTop(kb,.05+k*.095,.5);pxs(kx,ky,P,P,k%4?'#6b7486':'#7aa2f7')}
 const [cx2,cy2]=ptTop([i,j+.1,2,.8,TH*.7],.92,.8);pxs(cx2-P,cy2-P*4,P*3,P*4,'#d97757');pxs(cx2-P,cy2-P*4,P*3,P,'#ffffff')});
setDecor('crt',(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.1,j+.1,.8,.75,TH*1.1];blk(...b,'#e8dcc4');onL(b,.08,.92,.18,.9,'#a89a80');onL(b,.12,.88,.24,.84,'#0b1a10');for(let k=0;k<5;k++)onL(b,.12,.88,.26+k*.12,.28+k*.12,'#4dff8811');
 const lines=['> blip','> ok','> _'];lines.forEach((s,k)=>{const [lx,ly]=ptL(b,.18,.74-k*.17);pxs(lx,ly,TW*.06*Math.min(s.length,5),P,'#4dff88')});if(Math.floor(t/500)%2){const [cx2,cy2]=ptL(b,.3,.4);pxs(cx2,cy2,P*2,P*2,'#4dff88')}
 for(let k=0;k<4;k++)onR(b,.2+k*.18,.28+k*.18,.6,.66,'#a89a80');const [ox,oy]=ptL(b,.82,.1);pxs(ox,oy,P,P,'#ff4d4d');blk(i+.15,j+.82,.7,.16,TH*.06,'#d8ccb0')});
setDecor('bricks',(i,j)=>{const {TH,P}=room;aoShadow(i+.15,j+.15,.7,.7);['#e2231a','#0d69ab','#f5cd30','#4b974b'].forEach((c,k)=>{const b=[i+.18+(k%2?.08:0),j+.18,.6,.6,TH*.3,TH*.32*k];blk(...b.slice(0,5),c,{lift:TH*.32*k,ao:false});onL(b,0,1,.75,.85,'#ffffff30');
  if(k===3)for(const [a,bb] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){const [x,y]=ptTop(b,a,bb);ell(x,y-P,P*2.2,P*1.4,tint(c,-.25));ell(x,y-P*2,P*2.2,P*1.4,tint(c,.2))}})});
setDecor('donut',(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room;ell(x,y+TH*.05,TW*.42,TH*.32,'#2a103024');ell(x,y-TH*.3,TW*.4,TH*.42,'#b07a42');ell(x,y-TH*.42,TW*.4,TH*.42,'#d9a066');g.fillStyle='#ff8fd8';g.beginPath();for(let k=0;k<=24;k++){const a=k/24*Math.PI*2,r=1+.06*Math.sin(k*2.3);g.lineTo(x+Math.cos(a)*TW*.35*r,y-TH*.5+Math.sin(a)*TH*.36*r)}g.fill();
 ell(x-TW*.1,y-TH*.62,TW*.12,TH*.08,'#ffc4ec');ell(x,y-TH*.5,TW*.11,TH*.12,'#b07a42');ell(x,y-TH*.53,TW*.09,TH*.09,'#2a1030');['#59f0ff','#ffe58a','#ffffff','#7be37b','#c9a8ff','#ff6b6b','#59f0ff','#ffe58a'].forEach((c,k)=>{const a=k*.8+.3;pxs(x+Math.cos(a)*TW*.24,y-TH*.5+Math.sin(a)*TH*.24,P*2,P,c)})});
setDecor('crystal',(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.1,j+.2,.8,.6,TH*1.7];blk(...b,'#5a4a7a');onL(b,.08,.92,.05,.95,'#2e2442');for(const v of [.33,.66])onL(b,.08,.92,v,v+.04,'#7a6a9a');
 for(let s=0;s<3;s++)for(let k=0;k<2;k++){const [cx2,cy2]=ptL(b,.3+k*.4,.06+s*.33),hh=TH*(.32+((s+k)%2)*.12);const glow=.7+.3*Math.sin(t/600+s+k);g.globalAlpha=glow;g.fillStyle=['#a78bfa','#c4b5fd','#7c3aed'][(s+k)%3];g.beginPath();g.moveTo(cx2,cy2-hh);g.lineTo(cx2+TW*.06,cy2-hh*.3);g.lineTo(cx2+TW*.04,cy2);g.lineTo(cx2-TW*.04,cy2);g.lineTo(cx2-TW*.06,cy2-hh*.3);g.fill();g.fillStyle='#ffffff';g.fillRect(sx(cx2-P),sx(cy2-hh*.7),P,P*2);g.globalAlpha=1}
 const [tx,ty]=ptTop(b,.5,.5);g.fillStyle='#8b5cf6';g.beginPath();g.moveTo(tx,ty-TH*.6);g.lineTo(tx+TW*.09,ty-TH*.15);g.lineTo(tx,ty);g.lineTo(tx-TW*.09,ty-TH*.15);g.fill();g.fillStyle='#c4b5fd';g.beginPath();g.moveTo(tx,ty-TH*.6);g.lineTo(tx-TW*.09,ty-TH*.15);g.lineTo(tx,ty-TH*.2);g.fill()});
setDecor('spark',(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.1,TW*.55,TH*.5,'#d9775722');blk(i+.3,j+.3,.4,.4,TH*.15,'#5a4038');pxs(x-P,y-TH*1.9,P*2,TH*1.8,'#8a6a5a');pxs(x-P,y-TH*1.9,P,TH*1.8,'#b08a78');
 g.save();g.translate(x,y-TH*2.15);g.rotate(reduced?0:t/3000);g.shadowColor='#ffb38a';g.shadowBlur=16;for(let k=0;k<12;k++){g.rotate(Math.PI/6);g.fillStyle=k%2?'#e08a6a':'#d97757';g.fillRect(-P,-TW*(k%2?.13:.2),P*2,TW*(k%2?.13:.2))}g.shadowBlur=0;ell(0,0,P*2.5,P*2.5,'#ffd8c4');g.restore()});
setDecor('synth',(i,j,w,d,t)=>{const {TH,TW,P}=room;aoShadow(i,j+.25,2,.5);for(const a of [i+.35,i+1.5]){const [x,y]=corner(a,j+.5);g.strokeStyle='#3a3a44';g.lineWidth=P*1.5;g.beginPath();g.moveTo(x-TW*.08,y);g.lineTo(x+TW*.08,y-TH*.6);g.moveTo(x+TW*.08,y);g.lineTo(x-TW*.08,y-TH*.6);g.stroke()}
 const k=[i,j+.25,2,.5,TH*.22,TH*.6];blk(...k.slice(0,5),'#2b2b33',{lift:TH*.6,ao:false});for(let n=0;n<16;n++){const [kx,ky]=ptTop(k,.03+n*.06,.85);pxs(kx,ky,P*1.5,P*2,'#ffffff');if(n%7!==2&&n%7!==6){const [bx,by]=ptTop(k,.07+n*.06,.72);pxs(bx,by,P,P*1.2,'#111')}}
 for(let n=0;n<6;n++){const [nx,ny]=ptTop(k,.05+n*.07,.3);ell(nx,ny,P*1.2,P*.9,n%2?'#ff8fd8':'#59f0ff')}const [sxx,syy]=ptTop(k,.6,.28);pxs(sxx,syy-P,TW*.3,P*2,'#0e3a4a');for(let n=0;n<6;n++){const lv=.5+.5*Math.sin(t/200+n);pxs(sxx+n*P*2,syy-P*lv,P,P,'#59f0ff')}
 const [mx,my]=ptL(k,.03,.5);pxs(mx,my-P*2,P,P*3,'#ff8fd8')});
setDecor('minicab',(i,j,w,d,t)=>FURNI.cabinet(i,j,w,d,t));
setDecor('easel',(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.05,TW*.3,TH*.2,'#2a103020');g.strokeStyle='#8f6238';g.lineWidth=P*1.5;g.beginPath();g.moveTo(x-TW*.22,y);g.lineTo(x-TW*.04,y-TH*2.1);g.moveTo(x+TW*.22,y);g.lineTo(x+TW*.04,y-TH*2.1);g.moveTo(x+TW*.04,y+TH*.1);g.lineTo(x+TW*.02,y-TH*1.8);g.stroke();
 pxs(x-TW*.26,y-TH*.95,TW*.52,P*1.5,'#a8794a');pxs(x-TW*.25,y-TH*2.05,TW*.5,TH*1.08,'#ffffff');pxs(x-TW*.25,y-TH*2.05,TW*.5,P,'#e8e0f0');
 ell(x-TW*.08,y-TH*1.45,TW*.12,TH*.22,'#9fd8ff');ell(x+TW*.1,y-TH*1.62,TW*.08,TH*.16,'#ffe58a');pxs(x-TW*.2,y-TH*1.15,TW*.4,P*2,'#7be37b');pxs(x+TW*.02,y-TH*1.85,P*2,P*2,'#ff8fd8');
 ell(x+TW*.28,y-TH*.4,TW*.12,TH*.12,'#e4b27f');['#ff6b6b','#59f0ff','#ffe58a','#7be37b'].forEach((c,k)=>pxs(x+TW*(.22+k*.035),y-TH*(.44+(k%2)*.06),P,P,c))});
setDecor('phonebooth',(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.1,j+.1,.8,.8,TH*2.6];blk(...b,'#34c759');onL(b,.12,.88,.12,.8,'#1f7a36');for(let r=0;r<3;r++)for(let c=0;c<2;c++)onL(b,.16+c*.37,.48+c*.37,.15+r*.22,.34+r*.22,'#c9f7d6');
 onR(b,.12,.88,.12,.8,'#1f7a36');onR(b,.18,.82,.4,.7,'#a8e8bc');const [px2,py2]=ptR(b,.5,.55);pxs(px2-P*2,py2-P*3,P*4,P*5,'#2a2a36');pxs(px2-P,py2-P*4,P*2,P,'#2a2a36');
 onL(b,.15,.85,.86,.96,'#ffffff');for(let k=0;k<4;k++){const [lx,ly]=ptL(b,.25+k*.15,.91);pxs(lx,ly,P*1.5,P,'#1f7a36')}blk(i+.05,j+.05,.9,.9,TH*.12,'#2aa84a',{lift:TH*2.6,ao:false});const [lx,ly]=ptTop([i+.05,j+.05,.9,.9,TH*.12,TH*2.6],.5,.5);pxs(lx-P,ly-P*2,P*2,P*2,Math.floor(t/700)%2?'#ffe58a':'#fff6c8')});
// ---- Clean-up pass (owner, 2026-10-16): no walking through furniture, correct layering, seats you snap onto, the DJ
// decks you stand behind, and a robot barista.
// Walking: a path over free tiles (8 directions, never cutting a blocked corner) instead of a straight line.
function findPath(si,sj,gi,gj){const key=(i,j)=>i*N+j,ok=(i,j)=>i>=0&&j>=0&&i<N&&j<N&&(ADMIN.flying||!blocked.has(i+','+j));if(!ok(gi,gj))return null;if(si===gi&&sj===gj)return [];
 const prev=new Map([[key(si,sj),-1]]),q=[[si,sj]];while(q.length){const [i,j]=q.shift();if(i===gi&&j===gj)break;
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const a=i+di,b=j+dj;if(!ok(a,b)||prev.has(key(a,b)))continue;if(di&&dj&&(!ok(i+di,j)||!ok(i,j+dj)))continue;prev.set(key(a,b),key(i,j));q.push([a,b])}}
 if(!prev.has(key(gi,gj)))return null;const out=[];let k=key(gi,gj);while(k!==key(si,sj)){out.unshift([Math.floor(k/N),k%N]);k=prev.get(k)}return out}
// Seats: sofas, benches, beanbags, cushions, beds, the DJ decks and the arcade cabinets. Click one and your Blip walks to
// the free tile beside it, then hops onto it (or behind it, for the decks).
// Which game each Arcade machine plays
const ARCADE_GAME={pink:'flappy',cyan:'whack',yellow:'duck',purple:'latte',green:'comet',orange:'tower',pinball:'pinball',claw:'claw'},ARCADE_NAME={flappy:'Flappy Blip',beat:'Beat Lane',whack:'Whack-a-Blip',duck:'Duck Drift',latte:'Latte Drop',pinball:'Bloom Ball',comet:'Comet Cleanup',tower:'Blip Tower',claw:'Prize Claw'};
function seatList(){const out=[];for(const f of theme.furni){const [kind,i,j,w,d]=f,k=kind.replace(/^d_/,'').split('.')[0].split(':')[0]; // shop pieces are "<item>.<variant>", room-kit pieces "<piece>:<variant>"
 if(k==='lounge'){for(const [a,b,side] of loungeCells(i,j,w,d))out.push({f,i:a+(side==='back'?0:.1),j:b+(side==='left'?0:.1),off:null,tiles:[[a,b]]})}
 else if(k==='cabana'){for(let n=0;n<w;n++)out.push({f,i:i+n,j:j+.45,off:[i+n,j+d],tiles:[[i+n,j],[i+n,j+1]],lie:true})}
 else if(k==='sofa'||k==='bench'||k==='couch'||k==='comfycouch'||k==='parkbench'){const along=w>=d;for(let n=0;n<(along?w:d);n++)out.push({f,i:along?i+n:i+.12,j:along?j+.12:j+n,off:along?[i+n,j+d]:[i+w,j+n],tiles:[[along?i+n:i,along?j:j+n]]})}
 else if(k==='beanbag'||k==='logseat'||k==='logseatj'||k==='cushion'||k==='beanchair'||k==='gamechair'||k==='pouf'||k==='armchair'||k==='eggchair'||k==='chair'||k==='plaidchair')out.push({f,i,j,off:null,tiles:[[i,j]]}); // beanchair: the shop's Bean Bag Chair (owner, 2026-10-20: Blip wouldn't sit on it)
 else if(k==='bed')for(let n=0;n<2;n++)out.push({f,i:i+n,j:j+.05,off:[i+n,j+1],tiles:[[i+n,j]],lie:true});
 else if(k==='djbooth')out.push({f,i:i+w/2-.5,j,off:[i+Math.floor(w/2),j+d],tiles:Array.from({length:w*d},(_,n)=>[i+n%w,j+Math.floor(n/w)]),dj:true});
 else if(k==='lounger')out.push({f,i:i+.05,j:j+.35,off:[i-1,j],tiles:[[i,j],[i,j+1]]})
 else if(k==='arcadecab'||k==='pinball'||k==='claw'){const v=kind.replace(/^d_/,'').split('.')[0].split(':')[1]||'',game=ARCADE_GAME[k==='arcadecab'?v:k]; /* a machine: click it, get asked, then your Blip walks to the tile in front and plays (owner, 2026-10-29) */
  out.push({f,i,j,off:k==='pinball'?[i+w,j]:[i,j+d],tiles:Array.from({length:w*d},(_,n)=>[i+n%w,j+Math.floor(n/w)]),stand:true,then:'arcade',game,label:`Play ${ARCADE_NAME[game]||'a game'}`})}
 else for(const [on,kinds,key,label] of STATIONS)if(on()&&kinds.includes(k)){out.push({f,i,j,off:null,tiles:Array.from({length:w*d},(_,n)=>[i+n%w,j+Math.floor(n/w)]),stand:true,then:'station',station:key,label});break}}return out}
// Stations (owner, 2026-10-29: "any drink or interaction should be on click for a location"): click the piece, anywhere on it, and its menu or game opens.
const STATIONS=[[()=>theme.cafe,['counter'],'drinks','Order a drink'],[()=>theme.bar,['bar'],'drinks','Order a drink'],[()=>theme.cafe,['table','cybertable'],'cafegames','Café games'],[()=>theme.bar,['bigscreen'],'screen','The big screen'],[()=>theme.bar,['firepit'],'stars','Star catch'],
 [()=>theme.club,['speaker'],'club','Dance-off'],[()=>theme.study,['desk'],'focus','Focus timer'],[()=>roomKey==='plaza',['noticeboard'],'bulletin','Read the bulletin board'],[()=>roomKey==='arcade',['ddr','ddrpad'],'ddr','Dance Pads'],[()=>roomKey==='arcade',['prizecounter'],'counter','Star Counter'],[()=>theme.spring,['duckbasket'],'ducks','Float a rubber duck'],[()=>roomKey==='plaza',['fountain'],'wish','Make a wish'],[()=>theme.lodge,['cocoabar'],'drinks','Order cocoa'],[()=>theme.lodge,['pooltable'],'pool','Play pool'],[()=>theme.hill,['hillslope','towhut'],'sled','Sled Run'],[()=>theme.lodge&&!!ROOMS.hill,['skirack'],'tohill','Grab skis for the Sledding Hill'],[()=>theme.hill,['signpost'],'tolodge','Back to the Ski Lodge'],[()=>theme.hill,['pondsign'],'topond','Skate on the Frozen Pond'],[()=>theme.hill,['lookoutsign'],'tolookout','Walk up to the Aurora Lookout'],[()=>theme.pond||theme.lookout,['backsign'],'tohill','Back to the Sledding Hill'],[()=>theme.lookout,['telescope'],'telescope','Look through the telescope'],[()=>theme.hut,['advent'],'advent','Open the advent calendar'],[()=>theme.hut,['bootmat'],'tolodge','Walk on to the Ski Lodge'],[()=>theme.lodge&&!!ROOMS.hut,['sled'],'tohut','Back to the Trailhead Hut']];
function openStation(key){closePanels();hideAsk();
 if(key==='bulletin'){openBulletin();return}if(key==='ddr'){ddrLobby();return}if(key==='ducks'){addDuck();return}
 if(key==='drinks')openMenu();else if(key==='screen')openGifs();else if(key==='stars')startGame();else if(key==='club')startGame(); /* the speakers are the game (owner, 2026-11-07); the decks open the music window (sitNow) */else if(key==='focus'){if(myFocus.active)stopFocus();else studyPrompt()}
 else if(key==='spring')openSpring();else if(key==='cafegames')openCafe();else if(key==='wish')wish();else if(key==='pool')openPool();else if(key==='sled')startSled();else if(key==='tohill')goRoom('hill');else if(key==='tolodge')goRoom('lodge');else if(key==='advent')openAdvent();else if(key==='tohut')goRoom('hut');else if(key==='topond')goRoom('pond');else if(key==='tolookout')goRoom('lookout');else if(key==='telescope')openScope();else if(key==='counter')openCounter()}
function openClub(){closePanels();mini?.stop();mini=null;showPanel('minig');$('game-title').textContent='The Club';$('game-score').textContent='';$('game-close').textContent='Close';$('game-close').onclick=closeMini;$('game').hidden=false;
 $('minig').replaceChildren(pickRow('Music','Share a song and see what is up next',()=>{closeMini();openQueue()}),pickRow('Dance-off','Hit the beat for 30 seconds',()=>{closeMini();startGame()}))}
// How tall each kind of piece looks on screen, so a click on any part of it counts (a chair's back, a cabinet's screen)
const seatH=s=>room.TH*(s.station==='screen'?5.5:s.then==='arcade'||s.then==='station'?2.7:s.dj?1.9:s.lie?1:1.6);
function seatPick(x,y){const cy=roomY(y);for(const dy of [0,.35,.7,1.05,1.4,1.75,2.1,2.5,3,3.5,4,4.5,5,5.5]){const [i,j]=toGrid(x,cy+dy*room.TH),s=seatAt(Math.round(i),Math.round(j));if(s&&(dy===0||dy*room.TH<=seatH(s)))return s}return null}
function seatAt(ti,tj){return seatList().find(s=>s.tiles.some(([a,b])=>a===ti&&b===tj))}
const seatTaken=(s,who)=>[me,...ents].some(e=>e!==who&&(e.onSeat||e.sitAt)&&Math.abs((e.onSeat||e.sitAt).i-s.i)<.01&&Math.abs((e.onSeat||e.sitAt).j-s.j)<.01);
const near=(i,j)=>{for(const [a,b] of [[i,j+1],[i+1,j],[i-1,j],[i,j-1],[i+1,j+1],[i-1,j+1]])if(free(a,b))return [a,b];return null};
function goSit(e,s){if(!s.stand&&seatTaken(s,e)){if(e.me)toast('Someone’s already sitting there.');return}const off=s.off&&free(...s.off)?s.off:near(Math.round(s.i),Math.round(s.j));if(!off){toast('Can’t reach that one right now.');return}
 if(e.onSeat){const o=e.onSeat;e.i=o.off?.[0]??e.i;e.j=o.off?.[1]??e.j;e.onSeat=null}e.ti=off[0];e.tj=off[1];e.sitAt={...s,off}}
function sitNow(e){const s=e.sitAt;e.sitAt=null;if(s.stand){e.dir=s.then==='ddr'?-1:1;if(s.then==='whack'&&e.me)openWhack();if(s.then==='ddr'&&e.me)startDDR();if(s.then==='arcade'){e.dir=1;if(e.me)openArcadeGame(s.game)}return}e.onSeat=s;e.i=e.ti=s.i;e.j=e.tj=s.j;e.dir=-1;if(!s.dj)emote(e,'sit');
 if(s.dj&&e.me){say(dj,'all yours, superstar (8)');toast('You’re on the decks. Click the floor to hop off.');if(!e.autoDeck)openQueue();e.autoDeck=false}} /* clicking the decks opens Share music (owner, 2026-11-03) */
// Layering: every piece of furniture and every Blip has a footprint on the floor; anything wholly behind another (lower
// i or lower j) is drawn first. Flat things (rugs, the pool, the dance floor) go first of all.
function sortByFootprint(items){const n=items.length,before=(a,b)=>a.fp[1]<=b.fp[0]+1e-6||a.fp[3]<=b.fp[2]+1e-6,depth=it=>(it.fp[0]+it.fp[1]+it.fp[2]+it.fp[3])/2,ind=new Array(n).fill(0),adj=items.map(()=>[]);
 for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){const A=items[a],B=items[b];if(A.flat||B.flat){if(A.flat&&!B.flat){adj[a].push(b);ind[b]++}else if(B.flat&&!A.flat){adj[b].push(a);ind[a]++}continue}
  let ab=before(A,B),ba=before(B,A);if(A.after===B)ab=false,ba=true;if(B.after===A)ab=true,ba=false;if(ab&&ba){ab=depth(A)<=depth(B);ba=!ab}if(ab){adj[a].push(b);ind[b]++}else if(ba){adj[b].push(a);ind[a]++}}
 const out=[],ready=[];for(let k=0;k<n;k++)if(!ind[k])ready.push(k);while(ready.length){ready.sort((x,y)=>depth(items[y])-depth(items[x]));const k=ready.pop();out.push(items[k]);for(const m of adj[k])if(!--ind[m])ready.push(m)}
 if(out.length<n)for(const it of items)if(!out.includes(it))out.push(it);return out}
// The barista is a robot: Beanbot, with a screen face, an apron and a blinking antenna
function drawRobot(x,y,t,P,busy){const px=(a,b,c,w=1,h=1)=>{g.fillStyle=c;g.fillRect(x+a*P,y+b*P,w*P,h*P)},O='#33405e',blink=Math.floor(t/120)%28===0,arm=busy&&!reduced?Math.round(Math.sin(t/120)*2):0;
 px(-1,-30,'#ff8fd8',2,2);if(Math.floor(t/500)%2)px(-1,-30,'#ffd6ef',1,1);px(0,-28,O,1,3);
 px(-7,-25,O,14,1);px(-8,-24,O,1,9);px(7,-24,O,1,9);px(-7,-24,'#e6edf7',14,9);px(-7,-24,'#ffffff',14,1);px(-6,-23,'#1b2a44',12,6);
 if(blink){px(-4,-20,'#59f0ff',2,1);px(2,-20,'#59f0ff',2,1)}else{px(-4,-21,'#59f0ff',2,2);px(2,-21,'#59f0ff',2,2);px(-4,-21,'#c9fbff',1,1);px(2,-21,'#c9fbff',1,1)}
 px(-2,-18,'#59f0ff',4,1);px(-3,-19,'#59f0ff',1,1);px(2,-19,'#59f0ff',1,1);px(-9,-21,'#9aa8c4',1,3);px(8,-21,'#9aa8c4',1,3);px(-7,-15,O,14,1);
 px(-2,-14,'#9aa8c4',4,1);px(-6,-13,O,12,1);px(-7,-12,O,1,10);px(6,-12,O,1,10);px(-6,-12,'#c9d3e6',12,10);px(-6,-12,'#e6edf7',12,1);
 px(-4,-10,'#8a5a3a',8,8);px(-4,-10,'#a8724a',8,1);px(-1,-8,'#3b2414',2,3);px(-2,-7,'#3b2414',1,1);px(1,-7,'#3b2414',1,1);
 px(-9,-11+arm,O,2,6);px(-9,-11+arm,'#c9d3e6',1,5);px(7,-11-arm,O,2,6);px(8,-11-arm,'#c9d3e6',1,5);if(busy){px(8,-14-arm,'#ffffff',3,3);px(8,-14-arm,'#c98a5a',3,1)}
 for(let k=0;k<3;k++)px(-5+k*2,-3,['#7be37b','#ffe58a','#ff8fd8'][(k+Math.floor(t/400))%3])}
FURNI.barista=(i,j,w,d,t)=>{const P=room.P,[x0,y0]=iso(i+.5,j),hop=brewingNow()&&!reduced?Math.round(Math.abs(Math.sin(t/140))*room.TH*.12/P)*P:0;drawRobot(Math.round(x0/P)*P,Math.round((y0-room.TH*.55)/P)*P-hop,t,P,brewingNow())};
barista.name='Beanbot';barista.colour='#7ff6ff';
// The DJ booth, redrawn: a lit desk with an LED strip, two turntables with tonearms, a mixer with faders and a laptop.
// Whoever is on the decks (DJ Volt, you, or a friend whose song is playing) stands behind it, drawn first so the desk
// covers their feet. (2026-10-19: a friend on the decks was drawn as DJ Volt and skipped everywhere else, so people in
// the same Club couldn't see each other.)
FURNI.djbooth=(i,j,w,d,t)=>{const {TH,TW,P}=room,now=performance.now(),b=clubBeat(now),bop=reduced?0:Math.round(Math.abs(Math.sin(b*Math.PI))*TH*.18/P)*P,[vx,vy]=iso(i+w/2-.5,j);
 const djE=theme.club?(me.onSeat?.dj?me:ents.find(e=>e.onSeat?.dj)||clubOwnerHere()):null;drawBlip(sprite(djE?(djE.me?myLook:djE.look||'blip'):'volt'),Math.round(vx/P)*P,Math.round(vy/P)*P-bop,30*P,{flip:!djE});
 const bk=djSty().k,bo=BlipStyle.BOOTHS[bk]||BlipStyle.BOOTHS.classic,desk=[i,j+d-.7,w,.7,TH*1.05];blk(...desk,bk==='classic'?'#4a3580':bo.deck);onL(desk,0,1,.06,.94,'#2e2052');onL(desk,0,1,.06,.14,bo.trim);for(let k=0;k<16;k++){const hue=(k*22+now/12)%360;onL(desk,k/16+.005,(k+1)/16-.005,.42,.52,`hsl(${hue},95%,${60+25*(Math.floor(b*2+k)%2)}%)`)}
 const top=[i,j+d-.7,w,.7,0,TH*1.05];onTop(top,.02,.98,.06,.94,'#3a2a6e');
 for(const a of [.17,.83]){const [x,y]=ptTop(top,a,.5);ell(x,y+P,TW*.36,TH*.34,'#0b0618');ell(x,y,TW*.34,TH*.32,'#1a1030');g.strokeStyle='#2e2052';g.lineWidth=P;g.beginPath();g.ellipse(x,y,TW*.24,TH*.22,0,0,7);g.stroke();ell(x,y,TW*.1,TH*.09,a<.5?bo.trim:'#59f0ff');
  const r=(now/(a<.5?260:300))%(Math.PI*2);pxs(x+Math.cos(r)*TW*.2,y+Math.sin(r)*TH*.18,P,P,'#ffffff');g.strokeStyle='#c9d3e6';g.lineWidth=P;g.beginPath();g.moveTo(x+TW*.3,y-TH*.2);g.lineTo(x+TW*.12,y+TH*.02);g.stroke();pxs(x+TW*.29,y-TH*.24,P*2,P*2,'#9aa8c4')}
 const mx=[i+w/2-.45,j+d-.58,.9,.46,TH*.12,TH*1.05];blk(...mx.slice(0,5),'#26194a',{lift:TH*1.05,ao:false});for(let k=0;k<4;k++){const [fx,fy]=ptTop(mx,.15+k*.23,.6);pxs(fx,fy-P*2,P,P*4,'#120a2a');pxs(fx-P/2,fy-P*(1+Math.round(1.5+1.5*Math.sin(now/400+k))),P*2,P,'#ffffff')}
 for(let k=0;k<4;k++){const [kx,ky]=ptTop(mx,.15+k*.23,.25);ell(kx,ky,P*1.1,P*.8,k%2?'#59f0ff':'#ffe58a')}
};
// Sofas against a side wall run along j: back on the wall side, cushions along the length
{const sofaH=FURNI.sofa;FURNI.sofa=(i,j,w,d,t)=>{if(w>=d)return sofaH(i,j,w,d,t);const {TH,P}=room,body='#dc5aa4',hi='#ff9fd8',deep='#c04a90';aoShadow(i,j,w,d);legs(i,j,w,d,TH*.12,'#7a3a62');
 blk(i+.28,j+.04,w-.32,d-.08,TH*.2,deep,{lift:TH*.12,ao:false});
 blk(i,j+.02,.3,d-.04,TH*.6,body,{lift:TH*.12,ao:false});blk(i+.02,j+.06,.26,d-.12,TH*.1,hi,{lift:TH*.7,ao:false});
 for(let k=0;k<d;k++){const c=[i+.3,j+k+.12-(k?.06:0),w-.42,.82,TH*.2,TH*.3];blk(...c.slice(0,5),hi,{lift:TH*.3,ao:false});onTop(c,.78,.96,.06,.94,'#ffd2ec')}
 for(const a of [j-.02,j+d-.24]){blk(i+.02,a,w-.04,.26,TH*.4,body,{lift:TH*.12,ao:false});blk(i+.04,a+.02,w-.08,.22,TH*.08,hi,{lift:TH*.52,ao:false})}
 blk(i+.32,j+.3,.1,.32,TH*.26,'#ffe4f2',{lift:TH*.5,ao:false})}}
// Seen from behind (owner, 2026-10-31): the backrest / headboard comes to the front and hides the seat or pillows.
{const setBack=(id,fn)=>{DECOR[id].back=fn;FURNI['d_'+id+'#b']=fn};const body='#dc5aa4',deep='#c04a90',hi='#ff9fd8';
 FURNI.sofaBack=(i,j,w,d,t)=>{const {TH}=room;aoShadow(i,j,w,d);legs(i,j,w,d,TH*.12,'#7a3a62');
  if(w>=d){blk(i+.04,j+.04,w-.08,d-.32,TH*.2,deep,{lift:TH*.12,ao:false});for(let k=0;k<w;k++)blk(i+k+.12-(k?.06:0),j+.12,.82,d-.42,TH*.2,hi,{lift:TH*.3,ao:false});
   for(const a of [i-.02,i+w-.24]){blk(a,j+.02,.26,d-.04,TH*.4,body,{lift:TH*.12,ao:false});blk(a+.02,j+.04,.22,d-.08,TH*.08,hi,{lift:TH*.52,ao:false})}
   blk(i+.02,j+d-.3,w-.04,.3,TH*.6,body,{lift:TH*.12,ao:false});blk(i+.06,j+d-.28,w-.12,.26,TH*.1,hi,{lift:TH*.7,ao:false})}
  else{blk(i+.04,j+.04,w-.32,d-.08,TH*.2,deep,{lift:TH*.12,ao:false});for(let k=0;k<d;k++)blk(i+.12,j+k+.12-(k?.06:0),w-.42,.82,TH*.2,hi,{lift:TH*.3,ao:false});
   for(const a of [j-.02,j+d-.24]){blk(i+.02,a,w-.04,.26,TH*.4,body,{lift:TH*.12,ao:false});blk(i+.04,a+.02,w-.08,.22,TH*.08,hi,{lift:TH*.52,ao:false})}
   blk(i+w-.3,j+.02,.3,d-.04,TH*.6,body,{lift:TH*.12,ao:false});blk(i+w-.28,j+.06,.26,d-.12,TH*.1,hi,{lift:TH*.7,ao:false})}};
 setBack('couch',(i,j,w,d,t)=>drawCouch(i,j,w,d,'back'));
 setBack('bed',(i,j)=>{const {TH}=room;box(i,j,2,1,TH*.45,'#ffffff','#c9a8e8','#e2d0f5');box(i,j,.55,1,TH*.75,'#ffb3e2','#c4569a','#e07ab8');up(TH*.45,()=>{box(i+.85,j+.15,1.1,.7,TH*.12,'#c9a8ff','#8f6fd0','#a98ae0');box(i+.55,j+.2,.3,.6,TH*.18,'#ffffff','#d9cde6','#ece4f4')})})}
// ---- Room rework (owner, 2026-10-16): the Penthouse, open-air Plaza, a reactive Club, DDR in the Arcade, an even rock
// ring in the Hot Spring, drag-and-drop decorating.
// Pools you can soak in: the Hot Spring's and the Penthouse lap pool.
const poolOf=()=>theme.spring?POOL:theme.pool||null,poolAt=(i,j)=>{const p=poolOf();return !!p&&i>=p.i0-.1&&i<=p.i1+.1&&j>=p.j0-.1&&j<=p.j1+.1};
// The Hot Spring rocks: one even ring, the same size and spacing all the way round (corners shared, never doubled)
function rimRing(){const {i0,j0,i1,j1}=POOL,a0=i0-.3,a1=i1+.3,b0=j0-.3,b1=j1+.3,W2=a1-a0,H2=b1-b0,L=2*(W2+H2),n=Math.round(L/.5),s=L/n,out=[];
 for(let k=0;k<n;k++){let d=k*s,p;if(d<W2)p=[a0+d,b0,0];else if((d-=W2)<H2)p=[a1,b0+d,1];else if((d-=H2)<W2)p=[a1-d,b1,1];else{d-=W2;p=[a0,b1-d,0]}out.push(p)}return out}
rimPoints=front=>rimRing().filter(p=>!!p[2]===front).map(([a,b])=>[a,b]);
// Drinks: the Café's coffee and the Penthouse bar's mocktails share one ordering system
const BAR_DRINKS={spritz:{name:'Sunset spritz',note:'orange, peach, bubbles',fill:'#ff9a5a',top:'#ffd27a',glass:true},lagoon:{name:'Blue lagoon',note:'citrus and coconut',fill:'#4fc3f7',top:'#bff3f6',glass:true},
 berry:{name:'Berry fizz',note:'raspberry soda',fill:'#c04fd8',top:'#ff8fd8',glass:true},lychee:{name:'Lychee cooler',note:'lychee, mint, ice',fill:'#ffd6ef',top:'#ffffff',glass:true}};
Object.assign(DRINKS,BAR_DRINKS);
// the Ski Lodge's cocoa bar (Frostfall, 2026-12-10): cocoa and three winter drinks, free like the café
const LODGE_DRINKS={cocoa:{...DRINKS.cocoa,note:'tiny marshmallows'},mintcocoa:{name:'Peppermint cocoa',note:'with a candy cane stirrer',cup:'#ffffff',fill:'#6b3a22'},smores:{name:'S’mores cocoa',note:'a toasted marshmallow on top',cup:'#ffd27a',fill:'#7a4a32'},cider:{name:'Hot apple cider',note:'cinnamon and steam',cup:'#ff9a6b',fill:'#e0a040'}};
for(const k of ['mintcocoa','smores','cider'])DRINKS[k]=LODGE_DRINKS[k];
const menuOf=()=>theme.lodge?LODGE_DRINKS:theme.bar?BAR_DRINKS:Object.fromEntries(Object.entries(DRINKS).filter(([k])=>!BAR_DRINKS[k]&&!(LODGE_DRINKS[k]&&k!=='cocoa')));
{const cup=drawCup;drawCup=(e,x,y,w,t)=>{const d=DRINKS[e.cup];if(!d?.glass)return cup(e,x,y,w,t);const P=room.P,side=e.dir<0?-1:1,sip=!reduced&&((t/1000+e.i*3)%8)<.45?2*P:0,cx=Math.round((x+side*w*.44)/P)*P,top=Math.round((y-w*.5)/P)*P-sip,px=(a,b,c)=>{g.fillStyle=c;g.fillRect(cx+a*P,top+b*P,P,P)},O='#3b2a5c';
 for(let b=0;b<8;b++){px(-3,b,O);px(3,b,O);for(let a=-2;a<=2;a++)px(a,b,b===0?'#ffffffaa':b<3?d.top:d.fill)}for(let a=-2;a<=2;a++)px(a,8,O);px(-2,2,'#ffffffcc');px(-2,5,'#ffffff66');for(let b=-4;b<1;b++)px(1+Math.floor((b+4)/3),b,'#ff5fd2');px(-3,-1,'#7be37b');px(-4,-2,'#7be37b');px(-3,0,'#ffe58a')}}
paintMenu=function(){$('menu-list').replaceChildren(...Object.entries(menuOf()).map(([k,d])=>{const b=document.createElement('button');b.type='button';b.className='nav-room';const n=document.createElement('span');n.textContent=d.name;const c=document.createElement('small');c.textContent=d.note;b.append(n,c);b.onclick=()=>{order(me,k);if(SPACE&&spaceMe)window.worldWin.space.send('order',{for:spaceMe.id,drink:k,room:roomKey}).catch(()=>{});closePanels()};return b}))};
order=function(e,drink,by){if(!theme.cafe&&!theme.bar&&!theme.lodge)return;const front=theme.counterFront||COUNTER_FRONT,spot=front.find(([i,j])=>![me,...ents].some(o=>o!==e&&Math.round(o.ti)===i&&Math.round(o.tj)===j))||front[0];e.ti=spot[0];e.tj=spot[1];e.emote=null;e.sitAt=null;e.order={drink,by,stage:'walk'}};
{const sc=stepCafe;stepCafe=now=>{if((theme.bar||theme.lodge)&&!theme.cafe){theme.cafe=true;try{sc(now)}finally{theme.cafe=false}}else sc(now)}}
function serverFor(){if(theme.lodge){barista.name='Cocoa urn';barista.i=2.4;barista.j=0;barista.colour='#ffb38a';return}if(theme.bar){barista.name='The bar';[barista.i,barista.j]=theme.barista||[0,6]}else{barista.name='Coffee machine';barista.i=4.5;barista.j=1}barista.colour='#ffe58a'}

// ---- New furniture
Object.assign(FURNI,{
 streetlight:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.08,TW*.55,TH*.5,'#fff2b833');blk(i+.32,j+.32,.36,.36,TH*.22,'#3f4a5c');pxs(x-P,y-TH*3.1,P*2,TH*2.9,'#4a5568');pxs(x-P,y-TH*3.1,P,TH*2.9,'#7a8699');
  pxs(x-P*2,y-TH*1.4,P*4,P*2,'#3f4a5c');g.strokeStyle='#4a5568';g.lineWidth=P*1.5;g.beginPath();g.moveTo(x,y-TH*3.05);g.quadraticCurveTo(x,y-TH*3.4,x+TW*.22,y-TH*3.35);g.stroke();
  const lx=x+TW*.24,ly=y-TH*3.3;g.fillStyle='#3f4a5c';g.beginPath();g.moveTo(lx-TW*.1,ly);g.lineTo(lx+TW*.1,ly);g.lineTo(lx+TW*.06,ly-TH*.2);g.lineTo(lx-TW*.06,ly-TH*.2);g.fill();g.fillStyle='#fff2b8';g.shadowColor='#ffe58a';g.shadowBlur=16;ell(lx,ly+P,TW*.08,TH*.07,'#fff2b8');g.shadowBlur=0;
  g.globalAlpha=.12;g.fillStyle='#fff2b8';g.beginPath();g.moveTo(lx-TW*.06,ly);g.lineTo(lx+TW*.06,ly);g.lineTo(x+TW*.55,y);g.lineTo(x-TW*.1,y);g.fill();g.globalAlpha=1},
 // Hot Spring touches: a bamboo pot (three jointed stalks with leaves) and a little stack of zen stones.
 bamboo:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.05,TW*.28,TH*.24,'#00000018');blk(i+.32,j+.32,.36,.36,TH*.32,'#6b4a3a');
  for(const [dx,h] of [[-TW*.07,TH*1.9],[TW*.02,TH*2.4],[TW*.1,TH*1.6]]){pxs(x+dx,y-TH*.3-h,P*1.5,h,'#7bbf5a');for(let n=1;n<4;n++)pxs(x+dx-P/2,y-TH*.3-h*n/4,P*2.5,P/2,'#4f8f3a');pxs(x+dx+P,y-TH*.3-h+P*2,P*3,P,'#9fd97a');pxs(x+dx-P*2.5,y-TH*.3-h*.55,P*3,P,'#9fd97a')}},
 stones:(i,j,w,d,t)=>{const {TH,TW}=room,[x,y]=iso(i,j);ell(x,y+TH*.04,TW*.3,TH*.2,'#00000020');ell(x,y-TH*.12,TW*.27,TH*.2,'#7f8695');ell(x,y-TH*.38,TW*.2,TH*.15,'#9aa1ae');ell(x,y-TH*.58,TW*.13,TH*.1,'#b6bcc7');ell(x-TW*.04,y-TH*.62,TW*.04,TH*.03,'#ffffff66')},
 lavalamp:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.05,TW*.4,TH*.38,'#ff5fd222');blk(i+.32,j+.32,.36,.36,TH*.3,'#c9d3e6');g.fillStyle='#ff5fd2';g.shadowColor='#ff5fd2';g.shadowBlur=14;
  g.beginPath();g.moveTo(x-TW*.08,y-TH*.3);g.lineTo(x+TW*.08,y-TH*.3);g.lineTo(x+TW*.12,y-TH*1.2);g.lineTo(x+TW*.05,y-TH*1.9);g.lineTo(x-TW*.05,y-TH*1.9);g.lineTo(x-TW*.12,y-TH*1.2);g.closePath();g.fill();g.shadowBlur=0;
  for(let k=0;k<3;k++){const u=reduced?.3+k*.2:(Math.sin(t/2200+k*2.1)*.5+.5);ell(x+Math.sin(t/1500+k)*TW*.03,y-TH*(.45+u*1.3),TW*(.05+k*.012),TH*(.1+k*.02),'#ffe58a')}pxs(x-TW*.05,y-TH*2.05,TW*.1,TH*.15,'#c9d3e6');pxs(x-TW*.08,y-TH*1.1,P,TH*.5,'#ffffff55')},
 ddr:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i,j,w,d,TH*2.6];blk(...b,'#2a1d5a');onR(b,.06,.94,.5,.92,'#120a2a');onR(b,.1,.9,.54,.88,'#1a1040');const k0=Math.floor(t/233);
  for(let c=0;c<4;c++){const col=['#ff5fd2','#59f0ff','#7be37b','#ffe58a'][c];for(let s=0;s<3;s++){const v=.58+(((t/900)+s/3+c*.17)%1)*.28;onR(b,.16+c*.18,.26+c*.18,v,v+.04,col)}onR(b,.16+c*.18,.26+c*.18,.83,.86,'#ffffff')}
  onR(b,.05,.95,.94,1,['#ff5fd2','#59f0ff','#ffe58a'][k0%3]);onR(b,.1,.9,.2,.42,'#3a2a7a');for(let k=0;k<4;k++){const [sx2,sy2]=ptR(b,.2+k*.2,.32);ell(sx2,sy2,TW*.06,TH*.07,'#0b0618')}onL(b,.15,.85,.05,.3,'#3a2a7a');
  for(const s of [-1,1]){const [px2,py2]=ptR(b,s<0?.04:.96,.6);pxs(px2-P,py2,P*2,TH*.8,['#ff5fd2','#59f0ff'][s<0?0:1])}},
 ddrpad:(i,j,w,d,t)=>{const {P}=room,on=game?.mini==='ddr',beat=on?ddrBeat(performance.now())%1<.25:Math.floor(t/400)%4===0;for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++)tile(a,c,'#3a3f55','#1e2233',false);
  const C=['#ff5fd2','#59f0ff','#7be37b','#ffe58a'];for(let c=0;c<d;c++){const [x,y]=iso(i,j+c);[[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],k)=>{const px2=x+(dx-dy)*room.TW*.17,py2=y+(dx+dy)*room.TH*.17;g.globalAlpha=beat&&k===(Math.floor(t/400)+c)%4?1:.55;ell(px2,py2,room.TW*.09,room.TH*.09,C[k]);g.globalAlpha=1})}},
 bigscreen:(i,j,w,d,t)=>{const {TH,TW,P}=room;for(const a of [i+.3,i+w-.3]){const [x,y]=corner(a,j+.5);pxs(x-P*1.5,y-TH*1.2,P*3,TH*1.2,'#2a2440')}const b=[i,j+.3,w,.35,TH*3.4*(theme.screenH||1),TH*1.1];blk(...b.slice(0,5),'#1e1a2a',{lift:TH*1.1,ao:false}); /* theme.screenH: a taller screen (Penthouse) */
  onL(b,.03,.97,.05,.95,'#05030c');const s=clubSig?.levels,lv=k=>s?s[k%s.length]:.4+.3*Math.sin(t/300+k);g.save();const cl=[ptL(b,.04,.06),ptL(b,.96,.06),ptL(b,.96,.94),ptL(b,.04,.94)];pathOf(cl);g.clip();
  const [ax,ay]=ptL(b,.04,.94),[bx2,by2]=ptL(b,.96,.06),gr=g.createLinearGradient(ax,ay,bx2,by2);gr.addColorStop(0,'#ff5fd2');gr.addColorStop(.5,'#8a5cff');gr.addColorStop(1,'#59f0ff');g.globalAlpha=.55;g.fillStyle=gr;pathOf(cl);g.fill();g.globalAlpha=1;
  const [sx0,sy0]=ptL(b,.5,.62);ell(sx0,sy0,TW*.5,TH*.5,'#ffe58acc');for(let k=0;k<24;k++){const u=.06+k*.037,h2=.08+lv(k)*.38;onL(b,u,u+.025,.08,.08+h2,'#ffffffaa')}
  for(let k=0;k<6;k++){const [hx,hy]=ptL(b,.1+k*.16,.6+Math.sin(t/900+k)*.04);pxs(hx,hy,TW*.3,P,'#00000066')}
  // A queued GIF covers the screen face (cropped to fill it, drawn in the screen's slant).
  if(theme.bar)screenQuad=[ptL(b,.04,.94),ptL(b,.96,.94),ptL(b,.04,.06)];
  const im=bigScreen.now?.frame||bigScreen.now?.img;if(theme.bar&&im&&(im.displayWidth||im.complete&&im.naturalWidth)){const TL=ptL(b,.04,.94),TR=ptL(b,.96,.94),BL=ptL(b,.04,.06),sw=Math.hypot(TR[0]-TL[0],TR[1]-TL[1]),sh=Math.hypot(BL[0]-TL[0],BL[1]-TL[1]),iw=im.displayWidth||im.naturalWidth,ih=im.displayHeight||im.naturalHeight,k=Math.max(sw/iw,sh/ih),cw=sw/k,ch=sh/k;
   g.save();g.transform(TR[0]-TL[0],TR[1]-TL[1],BL[0]-TL[0],BL[1]-TL[1],TL[0],TL[1]);try{g.drawImage(im,(iw-cw)/2,(ih-ch)/2,cw,ch,0,0,1,1)}catch{}g.restore()}
  else if(theme.bar&&bigScreen.now?.video){const [A,B2,C]=screenQuad;quad(A,B2,[B2[0]+C[0]-A[0],B2[1]+C[1]-A[1]],C,'#000')}
  else if(theme.bar)idleScreen(b,t);
  g.restore();onL(b,0,1,.96,1,'#3a3350')},
 lappool:(i,j,w,d,t)=>{const {TH,TW,P}=room,A=corner(i,j),B=corner(i+w,j),C=corner(i+w,j+d),D=corner(i,j+d);quad(corner(i-.15,j-.15),corner(i+w+.15,j-.15),corner(i+w+.15,j+d+.15),corner(i-.15,j+d+.15),'#e8e2f0');
  quad(A,B,C,D,'#2aa6d8');quad(A,B,[B[0],B[1]+TH*.4],[A[0],A[1]+TH*.4],'#1b7fb0');quad(D,A,[A[0],A[1]+TH*.4],[D[0],D[1]+TH*.4],'#2290c4');const lane=corner(i+w/2,j),lane2=corner(i+w/2,j+d);g.strokeStyle='#ffffff66';g.lineWidth=P;g.setLineDash([P*3,P*3]);g.beginPath();g.moveTo(...lane);g.lineTo(...lane2);g.stroke();g.setLineDash([]);
  for(let k=0;k<18;k++){const u=(k*.37+t/7000)%1,v=(k*.61)%1,[x,y]=iso(lerp(i-.3,i+w-.7,u),lerp(j-.3,j+d-.7,v));pxs(x,y,P*3,P,'#bff3f6')}for(let k=0;k<3;k++){const [x,y]=iso(i+w/2-.5,j+1+k*2);g.globalAlpha=.25;ell(x,y,TW*.5,TH*.4,'#bff9ff');g.globalAlpha=1}
  const [lx,ly]=corner(i+w,j+d-.4);pxs(lx-P,ly-TH*.9,P,TH*.9,'#c9d3e6');pxs(lx+TW*.08,ly-TH*.9,P,TH*.9,'#c9d3e6');for(let k=0;k<3;k++)pxs(lx-P,ly-TH*(.2+k*.25),TW*.1,P,'#c9d3e6')},
 fishtank:(i,j,w,d,t)=>{const {TH,TW,P}=room,st=[i+.05,j+.05,w-.1,d-.1,TH*.6];blk(...st,'#3a3350');onR(st,.1,.9,.2,.8,'#2a2440');const tk=[i+.05,j+.05,w-.1,d-.1,TH*1.4,TH*.6];blk(...tk.slice(0,5),'#5ac8f0',{lift:TH*.6,ao:false});
  onR(tk,.03,.97,.04,.9,'#1f8fc7');onL(tk,.03,.97,.04,.9,'#2aa0d8');onR(tk,.03,.97,0,.12,'#d9b96a');for(let k=0;k<4;k++){const [sx2,sy2]=ptR(tk,.15+k*.22,.1);pxs(sx2,sy2-TH*(.2+(k%2)*.25),P*2,TH*(.2+(k%2)*.25),'#3fbf6a')}
  ['#ff8a2a','#ffe58a','#ff5fd2','#59f0ff'].forEach((c,k)=>{const u=((t/(3500+k*700))+k*.3)%1,dir=Math.floor((t/(3500+k*700))+k*.3)%2?-1:1,uu=dir>0?u:1-u,[fx,fy]=ptR(tk,.1+uu*.8,.4+k*.12);pxs(fx,fy,P*3,P*2,c);pxs(fx+(dir>0?-P:P*3),fy,P,P*2,c);pxs(fx+(dir>0?P*2:0),fy,P,P,'#0b0618')});
  for(let k=0;k<5;k++){const u=((t/1400)+k*.2)%1,[bx2,by2]=ptR(tk,.2+(k%3)*.3,.1+u*.8);g.globalAlpha=1-u;pxs(bx2,by2,P,P,'#ffffff');g.globalAlpha=1}blk(...[i,j,w,d,TH*.1],'#2a2440',{lift:TH*2,ao:false});const [lx,ly]=ptTop([i,j,w,d,TH*.1,TH*2],.5,.5);g.globalAlpha=.4;ell(lx,ly+TH*.4,TW*.2,TH*.1,'#bff3f6');g.globalAlpha=1},
 bar:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i,j,w,d,TH*1.05];blk(...b,'#3a2a55');onR(b,0,1,.08,.9,'#2a1d40');for(let k=0;k<d*4;k++)onR(b,k/(d*4)+.01,(k+1)/(d*4)-.01,.12,.86,k%2?'#33254d':'#2e2146');onR(b,0,1,.9,.97,'#ffd27a');
  const top=[i-.05,j-.05,w+.1,d+.1,TH*.1,TH*1.05];blk(...top.slice(0,5),'#c9935f',{lift:TH*1.05,ao:false});const C=['#ff5fd2','#7be37b','#ffe58a','#59f0ff','#ff9a5a','#c9a8ff'];
  // Bottles (body, shoulder, neck, cap, label, shine) with a cocktail glass between each pair (owner: bottles or glasses).
  for(let k=0;k<d*3;k++){const [bx2,by2]=ptTop(top,.3,(k+.5)/(d*3)),c=C[k%C.length];
   if(k%3===1){pxs(bx2-P*1.5,by2-P*4,P*3,P*3,'#ffffff44');pxs(bx2-P*1.5,by2-P*3,P*3,P*2,c);pxs(bx2-P*2,by2-P*4,P*4,P/2,'#ffffffaa');pxs(bx2-P/2,by2-P,P,P,'#ffffff99');pxs(bx2-P,by2,P*2,P/2,'#ffffff99');pxs(bx2+P,by2-P*5,P/2,P*2,'#ff5fd2')}
   else{const h=TH*(.42+(k%2)*.12);pxs(bx2-P*1.5,by2-h,P*3,h,c);pxs(bx2-P,by2-h-P,P*2,P,c);pxs(bx2-P/2,by2-h-P*3,P,P*2,c);pxs(bx2-P/2,by2-h-P*4,P,P,'#2a1d40');pxs(bx2-P*1.5,by2-h*.55,P*3,P*2,'#fff4d6');pxs(bx2-P,by2-h+P,P/2,h*.4,'#ffffff77')}}
  for(let k=0;k<2;k++){const [tx,ty]=ptTop(top,.75,.3+k*.4);pxs(tx-P,ty-TH*.45,P*2,TH*.45,'#c9d3e6');pxs(tx-P*2,ty-TH*.5,P*4,P*2,'#9aa8c4')}
  g.globalAlpha=.25;for(let k=0;k<d;k++){const [gx,gy]=iso(i+w+.3,j+k);ell(gx,gy,TW*.35,TH*.3,'#ffd27a')}g.globalAlpha=1},
 lounger:(i,j,w,d,t)=>{const {TH,P}=room;aoShadow(i,j,w,d);legs(i,j,w,d,TH*.18,'#c9d3e6');const b=[i+.08,j+.05,w-.16,d-.1,TH*.12,TH*.18];blk(...b.slice(0,5),'#ffffff',{lift:TH*.18,ao:false});for(let k=1;k<6;k++)onTop(b,0,1,k/6,k/6+.02,'#59f0ff');
  blk(i+.1,j+.02,w-.2,.32,TH*.35,'#ffffff',{lift:TH*.3,ao:false});const tw=[i+.15,j+.6,w-.3,.5,TH*.04,TH*.3];blk(...tw.slice(0,5),'#ff8fd8',{lift:TH*.3,ao:false})},
 firepit:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.1,TW*.6,TH*.55,'#ffb34722');ell(x,y,TW*.38,TH*.32,'#4a4a5a');ell(x,y-P*2,TW*.32,TH*.26,'#6b6b7a');ell(x,y-P*2,TW*.24,TH*.19,'#2a2030');
  for(let k=0;k<7;k++){const f=reduced?.5:(Math.sin(t/120+k*1.7)*.5+.5),h=TH*(.3+f*.35);g.fillStyle=['#ff5f1f','#ffb347','#ffe58a'][k%3];g.beginPath();const fx=x+(k-3)*TW*.05;g.moveTo(fx-TW*.04,y-P*2);g.lineTo(fx,y-P*2-h);g.lineTo(fx+TW*.04,y-P*2);g.fill()}
  if(!reduced)for(let k=0;k<3;k++){const u=((t/900)+k/3)%1;g.globalAlpha=1-u;pxs(x+Math.sin(t/300+k)*TW*.1,y-TH*(.8+u*1.2),P,P,'#ffd27a');g.globalAlpha=1}},
 palm:(i,j,w,d,t)=>{const {TH,TW,P}=room,pot=[i+.25,j+.25,.5,.5,TH*.45];blk(...pot,'#f4f4f8');onTop([i+.3,j+.3,.4,.4,TH*.45],.1,.9,.1,.9,'#5a3a26');const [x,y]=iso(i,j),sw=reduced?0:Math.sin(t/1800+i)*TW*.03;
  for(let k=0;k<6;k++){const yy=y-TH*(.5+k*.32);pxs(x-P*1.5+sw*k/6,yy-TH*.32,P*3,TH*.32,k%2?'#a8794a':'#c9935f')}const tx=x+sw,ty=y-TH*2.4;
  for(let k=0;k<7;k++){const a=k/7*Math.PI*2;g.strokeStyle=k%2?'#3f9f4f':'#5fcf6f';g.lineWidth=P*2;g.beginPath();g.moveTo(tx,ty);g.quadraticCurveTo(tx+Math.cos(a)*TW*.25,ty-TH*.35,tx+Math.cos(a)*TW*.45,ty+Math.sin(a)*TH*.3+TH*.25);g.stroke()}ell(tx,ty,P*2,P*2,'#8a5a3a')}});
// The Penthouse balcony: glass railing along the two open edges (drawn as items so it sits in front of whoever's at the edge)
function railItems(){const out=[],P=room.P,{TH}=room;for(let k=0;k<N;k++){out.push({fp:[k-.5,k+.5,N-.55,N-.5],draw:()=>{const A=corner(k,N-.04),B=corner(k+1,N-.04);quad(A,B,[B[0],B[1]-TH*.9],[A[0],A[1]-TH*.9],'#bff3f62e');g.strokeStyle='#e6fdff99';g.lineWidth=P;g.beginPath();g.moveTo(A[0],A[1]-TH*.9);g.lineTo(B[0],B[1]-TH*.9);g.stroke();pxs(A[0]-P/2,A[1]-TH*.95,P,TH*.95,'#e8b84a');pxs(A[0]-P,A[1]-TH*1.02,P*2,P*2,'#fff2b8')}});
 out.push({fp:[N-.55,N-.5,k-.5,k+.5],draw:()=>{const A=corner(N-.04,k),B=corner(N-.04,k+1);quad(A,B,[B[0],B[1]-TH*.9],[A[0],A[1]-TH*.9],'#bff3f62e');g.strokeStyle='#e6fdff99';g.lineWidth=P;g.beginPath();g.moveTo(A[0],A[1]-TH*.9);g.lineTo(B[0],B[1]-TH*.9);g.stroke();pxs(A[0]-P/2,A[1]-TH*.95,P,TH*.95,'#e8b84a');pxs(A[0]-P,A[1]-TH*1.02,P*2,P*2,'#fff2b8')}})}return out}

// ---- The Club reacts to the music: the room's own chiptune is analysed directly; Spotify / SoundCloud / YouTube through
// the Mac's sound output (Screen Recording permission), falling back to the beat clock.
const clubSig=BlipViz.signal(16);let clubAn=null,clubLive=null,clubLiveTry=0;
// "React to this computer's audio" (item 9, off by default, remembered on this computer): the Club follows the system audio
// even with no Club song, using the visualizers' capture (BlipViz.listen).
let clubSys=(()=>{try{return localStorage.getItem('blipClubSys')==='1'}catch{return false}})();
function stepClubSig(now){if(!theme.club){if(clubLive&&clubLive!=='starting'&&clubSys){clubLive.stop();clubLive=null}return}const ext=clubSys||club.cur&&(club.cur.uri||club.cur.src);
 if(!ext&&clubOut&&!clubAn){clubAn=ac.createAnalyser();clubAn.fftSize=2048;clubOut.connect(clubAn)}
 if(ext&&!clubLive&&now>clubLiveTry&&window.worldWin){clubLiveTry=now+60000;clubLive='starting';BlipViz.listen().then(l=>{clubLive=l}).catch(()=>{clubLive=null})}
 clubSig.attach(ext?(clubLive&&clubLive!=='starting'?clubLive.analyser:null):clubAn);clubSig.step(now,clubSys||!!club.cur&&club.listen,club.cur?.title||'club',reduced);stepClubBeat(now)}
// Feed the beat tracker the kicks the signal detects (only from real sound; a made-up signal has no beat to find). A new song starts a new search.
let clubBeatSong='',clubBeatPrev=0;
function stepClubBeat(now){if(!clubSig.live||!club.cur){if(clubBeatSong){clubBeatSong='';beatTrack.reset()}clubBeatPrev=0;return}
 if(clubBeatSong!==club.cur.id){clubBeatSong=club.cur.id;beatTrack.reset();clubBeatPrev=0}
 const bt=clubSig.beat;if(bt>.7&&clubBeatPrev<=.7)beatTrack.feed(now);clubBeatPrev=bt}
$('q-lead').value=clubLead;$('q-lead-v').textContent=clubLead+' ms';$('q-lead').oninput=()=>{clubLead=+$('q-lead').value;$('q-lead-v').textContent=clubLead+' ms';try{localStorage.setItem('blipClubLead',String(clubLead))}catch{}};
$('q-sys').checked=clubSys;$('q-sys').onchange=()=>{clubSys=$('q-sys').checked;try{localStorage.setItem('blipClubSys',clubSys?'1':'0')}catch{}clubLiveTry=0;if(!clubSys&&clubLive&&clubLive!=='starting'&&!(club.cur&&(club.cur.uri||club.cur.src))){clubLive.stop();clubLive=null}toast(clubSys?'The Club now follows your computer’s audio. Allow Screen & System Audio Recording if asked.':'The Club follows the Club’s music again.')};
addEventListener('beforeunload',()=>{if(clubLive&&clubLive!=='starting')clubLive.stop()});
{const df=FURNI.dancefloor;FURNI.dancefloor=(i,j,w,d,t)=>{const s=clubSig,C=clubCols(),b=Math.floor(clubBeat(performance.now()));
 for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++){const lv=s.levels[((a-i)*d+(c-j))%s.levels.length]||0;g.globalAlpha=clamp(.25+lv*.9+s.beat*.35);tile(a,c,C[(a*3+c*5+b)%5],'#120a2a',false)}g.globalAlpha=1;
 g.strokeStyle='#ffffff33';g.lineWidth=room.P;for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++){const [x,y]=iso(a,c);g.beginPath();g.moveTo(x-room.TW*.38,y);g.lineTo(x,y-room.TH*.38);g.lineTo(x+room.TW*.38,y);g.stroke()}
 for(let k=0;k<6;k++){const u=t/2400+k*1.05,[x,y]=iso(i+w/2-.5+Math.cos(u)*w*.4,j+d/2-.5+Math.sin(u*1.3)*d*.4);g.globalAlpha=.25+.4*s.beat;ell(x,y,room.TW*.16,room.TH*.16,'#ffffff')}g.globalAlpha=1}}
// back wall (behind the decks): the equaliser screen follows the real bands, and the wall's light strips pulse
drawClubWall=function(wp,t){const {P,wall}=room,s=clubSig,pc=clubCols();quad(wp(.2,wall*.22),wp(.8,wall*.22),wp(.8,wall*.96),wp(.2,wall*.96),pc[0]);quad(wp(.21,wall*.25),wp(.79,wall*.25),wp(.79,wall*.93),wp(.21,wall*.93),'#0b0618');
 for(let k=0;k<16;k++){const lv=clamp(.08+s.levels[k]*1.1),[x0,y0]=wp(.235+k*.0345,wall*.3);g.fillStyle=pc[k%3];const hh=Math.max(P,Math.round(lv*wall*.58/P)*P);g.fillRect(Math.round(x0/P)*P,Math.round(y0/P)*P-hh,2*P,hh);g.fillStyle='#ffffff';g.fillRect(Math.round(x0/P)*P,Math.round(y0/P)*P-hh-P,2*P,P)}
 for(const a of [.06,.13,.87,.94]){const lv=clamp(.3+s.beat*.7+s.levels[1]*.4);g.globalAlpha=lv;quad(wp(a,wall*.15),wp(a+.025,wall*.15),wp(a+.025,wall*.95),wp(a,wall*.95),a<.5?pc[0]:pc[1]);g.globalAlpha=1}};
// back-left wall: an LED dot matrix of the spectrum, mirrored round a centre line, with a ring that kicks on the beat
function drawClubLeftWall(lp,t){const {P,wall}=room,s=clubSig,pc=clubCols(),cols=18,rows=9;quad(lp(.12,wall*.14),lp(.88,wall*.14),lp(.88,wall*.94),lp(.12,wall*.94),'#120a2a');
 for(let c=0;c<cols;c++){const lv=s.levels[Math.round(Math.abs(c-(cols-1)/2)/((cols-1)/2)*(s.levels.length-1))]||0,lit=Math.round(clamp(lv*1.2+.05)*(rows/2));
  for(let r=0;r<rows;r++){const dist=Math.abs(r-(rows-1)/2),on=dist<lit+.5;const [x,y]=lp(.15+c*.04,wall*(.2+r*.085));g.fillStyle=on?(dist<1.5?'#ffffff':dist<3?pc[0]:pc[3]):'#2a1d4a';g.fillRect(Math.round(x/P)*P,Math.round(y/P)*P,2*P,P*2)}}
 const [cx,cy]=lp(.5,wall*.56),r=wall*(.12+.18*s.beat);g.strokeStyle=pc[1];g.globalAlpha=.25+.6*s.beat;g.lineWidth=P;g.beginPath();g.ellipse(cx,cy,r*1.2,r,0,0,7);g.stroke();g.globalAlpha=1}

// ---- DDR in the Arcade: step on a pad and hit the arrows (← ↑ ↓ → or WASD) as they reach the line, 124 bpm, 30 s
const DDR_BPM=124,ddrBeat=now=>game?.k==='ddr'?(now-game.t0)/(60000/DDR_BPM):now/(60000/DDR_BPM);
const ARROWS=['←','↑','↓','→'],ARROW_KEY={ArrowLeft:0,a:0,ArrowUp:1,w:1,ArrowDown:2,s:2,ArrowRight:3,d:3};
function startDDR(){ddrLobby()}
function stepDDR(now){if(game?.k!=='ddr')return;const b=ddrBeat(now);for(let k=Math.max(0,Math.ceil(b));k<b+5;k++)if(k>game.last){game.last=k;if(k%4!==3||k%8===3)game.notes.push({beat:k,dir:(k*7+Math.floor(k/3))%4,hit:false})}
 for(const n of game.notes)if(!n.hit&&b-n.beat>.45){n.hit='miss';game.combo=0;game.pop={text:'MISS',c:'#ff6b8a',t:now}}game.notes=game.notes.filter(n=>b-n.beat<1);if(Math.floor(b)!==game.tick&&b>=0){game.tick=Math.floor(b);tone([[game.tick%4?880:1320,.03]],'square',.025)}}
function ddrKey(dir){if(game?.k!=='ddr')return false;const now=performance.now(),b=ddrBeat(now),n=game.notes.filter(x=>!x.hit&&x.dir===dir).sort((a,c)=>Math.abs(a.beat-b)-Math.abs(c.beat-b))[0],ms=n?Math.abs(n.beat-b)*(60000/DDR_BPM):999;
 if(n&&ms<180){n.hit=true;const [text,c,pts]=ms<70?['PERFECT','#ffe58a',3]:['GOOD','#59f0ff',1];game.combo++;game.score+=pts*Math.min(4,1+Math.floor(game.combo/8));game.pop={text,c,t:now};if(pts===3)sfx.pop()}else{game.combo=0;game.pop={text:'MISS',c:'#ff6b8a',t:now};sfx.bump()}return true}
function drawDDR(now){if(game?.k!=='ddr')return;const b=ddrBeat(now),lx=hole.cx-190,ly=hole.bot-112,w=380,hitX=lx+34,sp=74;g.save();g.globalAlpha=.94;g.fillStyle='#120a2acc';g.beginPath();g.roundRect(lx,ly,w,40,20);g.fill();g.strokeStyle='#59f0ff';g.lineWidth=1.5;g.stroke();
 g.strokeStyle='#ffffff';g.lineWidth=2;g.beginPath();g.arc(hitX,ly+20,13,0,7);g.stroke();g.font='800 16px -apple-system,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
 for(const n of game.notes){if(n.hit)continue;const x=hitX+(n.beat-b)*sp;if(x<lx+8||x>lx+w-60)continue;g.fillStyle=['#ff5fd2','#59f0ff','#7be37b','#ffe58a'][n.dir];g.beginPath();g.arc(x,ly+20,12,0,7);g.fill();g.fillStyle='#120a2a';g.fillText(ARROWS[n.dir],x,ly+21)}
 g.font='700 12px -apple-system,system-ui,sans-serif';g.fillStyle='#ffffff';g.textAlign='right';g.fillText(b<0?`ready… ${Math.ceil(-b*60/DDR_BPM)}`:`${game.score}  ×${game.combo}`,lx+w-14,ly+21);
 if(game.pop&&now-game.pop.t<600){g.textAlign='center';g.globalAlpha=1-(now-game.pop.t)/600;g.fillStyle=game.pop.c;g.font='800 14px -apple-system,system-ui,sans-serif';g.fillText(game.pop.text,hitX,ly-8-(now-game.pop.t)/30)}g.restore()}
{const eg=endGame;endGame=function(){if(game?.k==='ddr'){const sc=game.score;game=null;me.emote=null;paintGameBtn();scoreboard('ddr',sc,'DDR score',()=>startDDR());return}eg()}}

// ---- Your Room: the bed's head is against the wall (the low-i end), and decorating is drag and drop
setDecor('bed',(i,j)=>{const {TH,P}=room;aoShadow(i,j,2,1);legs(i,j,2,1,TH*.15,'#8f6238');const hb=[i,j,.16,1,TH*1.1,TH*.12];blk(...hb.slice(0,5),'#e07ab8',{lift:TH*.12,ao:false});
 blk(i+.12,j,1.88,1,TH*.22,'#c9935f',{lift:TH*.12,ao:false});const m=[i+.16,j+.06,1.8,.88,TH*.18,TH*.34];blk(...m.slice(0,5),'#ffffff',{lift:TH*.34,ao:false});
 const pl=[i+.22,j+.18,.4,.64,TH*.14,TH*.52];blk(...pl.slice(0,5),'#fff6fb',{lift:TH*.52,ao:false});onTop(pl,.2,.8,.45,.55,'#f0d8e8');
 const bl=[i+.7,j+.04,1.26,.92,TH*.08,TH*.52];blk(...bl.slice(0,5),'#c9a8ff',{lift:TH*.52,ao:false});for(let k=1;k<5;k++)onTop(bl,k/5,k/5+.04,0,1,'#b08ae8');onTop(bl,0,.08,0,1,'#e6d8ff');onL(bl,0,1,0,1,'#a98ae0');
 const [hx,hy]=ptR(hb,.5,.6);[[0,0],[2,0],[-1,1],[0,1],[1,1],[2,1],[3,1],[0,2],[1,2],[2,2],[1,3]].forEach(([a,b2])=>pxs(hx+(a-1)*P,hy+(b2-1)*P,P,P,'#ffd6ef'))});
// Decorating (owner, 2026-10-18): click an item in the Decorate menu and the menu steps aside until you click a spot in
// the room to place it; placed items show greyed out in the menu, and clicking one there takes it out of the room. Click
// something already in your room to pick it up and move it. Esc cancels (a moved piece goes back where it was).
let moving=null,placeFlip=false,placeBack=false; // placeBack: seen from behind (pieces with DECOR[id].back art)
const decorName=id=>DECOR[id]?.name||CATALOG.find(c=>c.id===id)?.name||id;
// Placed pieces get Move and Put away in the Decorate list, basics and shop pieces alike (owner, 2026-10-20: a placed
// shop piece only offered "add another"); while you hold one, Put away sits next to Turn.
function pickUpLast(id){const k=myLayout.map(p=>p.id).lastIndexOf(id);if(k<0)return;const [p]=myLayout.splice(k,1);moving=p;rebuildHome();sfx.bump();placeMode(p.id,p.f,p.b)}
function putAwayLast(id){const k=myLayout.map(p=>p.id).lastIndexOf(id);if(k<0)return;myLayout.splice(k,1);saveLayout();rebuildHome();sfx.bump();toast(`Put the ${decorName(id)} away.`);paintDecor()}
function putAwayHeld(){if(!moving)return;const n=decorName(moving.id);moving=null;saveLayout();endPlace();toast(`Put the ${n} away.`)}
function decActs(...acts){const box=document.createElement('span');box.className='dec-acts';for(const [label,fn] of acts){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=ev=>{ev.stopPropagation();fn()};box.append(b)}return box}
$('dec-away').onclick=putAwayHeld;
// Turning (owner, 2026-10-20): the piece you hold follows the pointer as a see-through preview and turns in front of
// you (R). Click a piece in your room to select it: a bar floats above it with Turn, Move, Put away and Done, and Turn
// spins it where it stands. A piece only turns when its turned footprint fits.
let picked=null,turnAnim=null,holdTurn=0;const TURN_MS=320;
function turnScale(p,fl){const end=fl?-1:1,a=turnAnim&&p&&turnAnim.p===p?(performance.now()-turnAnim.at)/TURN_MS:1;return a>=1||reduced?end:-end*Math.cos(Math.PI*a)}
function mirrored(i,j,s,fn){const X=iso(i-.5,j-.5)[0];g.save();g.translate(X,0);g.scale(s,1);g.translate(-X,0);fn();g.restore()}
function drawHeld(t){if(!placing||!hover||!DECOR[placing])return;const D=DECOR[placing],[i,j]=hover,a=reduced?1:(performance.now()-holdTurn)/TURN_MS,end=placeFlip?-1:1,s=a>=1?end:-end*Math.cos(Math.PI*a);
 g.save();g.globalAlpha*=canPlace(placing,i,j,placeFlip)?.6:.35;mirrored(i,j,s,()=>(placeBack&&D.back||D.draw)(i,j,D.w,D.d,t));g.restore()}
function placeMode(id,flip=false,back=false){selectPiece(null);placing=id;placeFlip=!!flip;placeBack=!!back&&!!DECOR[id]?.back;$('dec-away').hidden=!moving;toast(`Click a spot to place the ${decorName(id)}. R turns it as you go. Esc cancels.`)}
// Four facings for pieces with back art (owner, 2026-10-31: "allow full rotation"): front, front turned, back, back turned. Other pieces keep two.
const nextFacing=(id,f,b)=>{if(!DECOR[id]?.back)return [f?0:1,0];return !b?(f?[0,1]:[1,0]):(f?[0,0]:[1,1])};
function turnPiece(){if(!placing)return;const [f,b]=nextFacing(placing,placeFlip?1:0,placeBack?1:0);placeFlip=!!f;placeBack=!!b;holdTurn=performance.now();sfx.bump()}
$('dec-turn').hidden=true;
function endPlace(){placing=null;moving=null;placeFlip=false;placeBack=false;$('dec-away').hidden=true;if(decorating){paintDecor();$('decor').hidden=false}}
function selectPiece(p){picked=p||null;$('dec-float').hidden=!picked;if(picked)floatBar()}
function turnPicked(){const p=picked;if(!p)return;const k=myLayout.indexOf(p);if(k<0)return selectPiece(null);myLayout.splice(k,1);const [nf,nb]=nextFacing(p.id,p.f?1:0,p.b?1:0),ok=canPlace(p.id,p.i,p.j,!!nf);myLayout.splice(k,0,p);
 if(!ok){toast(`No room to turn the ${decorName(p.id)} here. Move it first.`);return}if(nf)p.f=1;else delete p.f;if(nb)p.b=1;else delete p.b;turnAnim={p,at:performance.now()};saveLayout();rebuildHome();sfx.bump()}
function movePicked(){const p=picked,k=myLayout.indexOf(p);if(k<0)return selectPiece(null);myLayout.splice(k,1);moving=p;rebuildHome();sfx.bump();placeMode(p.id,p.f,p.b)}
function awayPicked(){const p=picked,k=myLayout.indexOf(p);selectPiece(null);if(k<0)return;myLayout.splice(k,1);saveLayout();rebuildHome();sfx.bump();toast(`Put the ${decorName(p.id)} away.`);paintDecor()}
$('dec-f-turn').onclick=turnPicked;$('dec-f-move').onclick=movePicked;$('dec-f-away').onclick=awayPicked;$('dec-f-done').onclick=()=>selectPiece(null);
// the bar sits centred above the selected piece and follows it (the room bobs a little)
const TALL=new Set(['tree','bigtree','lamp','serverrack','tallclock','ringlight','projector','streammic','stickywall','polaroids','bookshelf','phonebooth','crystal','spark','easel','stringlights','jukebox','camera','lavalamp','tabtower','dirchair','gamechair','bonsai','goldplant','plant','bloompot','flowerpot','vase','cactus']);let floatAt='';function floatBar(){const p=picked;if(!p)return;if(!decorating||homeOwner||!theme.home||!myLayout.includes(p)){selectPiece(null);return}const D=DECOR[p.id],w=p.f?D.d:D.w,d=p.f?D.w:D.d,{TH}=room;
 const xs=[corner(p.i,p.j),corner(p.i+w,p.j),corner(p.i,p.j+d),corner(p.i+w,p.j+d)],cx=(Math.min(...xs.map(c=>c[0]))+Math.max(...xs.map(c=>c[0])))/2,top=Math.min(...xs.map(c=>c[1]))-TH*(D.flat?.3:D.wall?2.6:TALL.has(p.id.split('.')[0])?3:1.5);
 const el=$('dec-float'),x=Math.round(Math.max(hole.left+el.offsetWidth/2+8,Math.min(hole.right-el.offsetWidth/2-8,cx))),y=Math.round(Math.max(hole.top+8,top-el.offsetHeight-6)),k=x+','+y;if(k!==floatAt){floatAt=k;el.style.left=x+'px';el.style.top=y+'px'}}
decorClick=function(i,j){if(!decorating||homeOwner||!theme.home)return false;
 if(placing){if(!moving&&!BASIC_IDS.includes(placing)&&myLayout.some(q=>q.id===placing)){toast(`Your ${decorName(placing)} is already in your room. Click it to move it.`);endPlace();return true}
  if(!canPlace(placing,i,j,placeFlip)){toast('That spot is taken. Try another.');return true}const p={id:placing,i,j,...(placeFlip?{f:1}:{}),...(placeBack?{b:1}:{})};myLayout.push(p);saveLayout();if(myLayout.length>=5)earn('homemaker');rebuildHome();sfx.pop();placeOk(i,j);const n=decorName(placing);endPlace();selectPiece(p);toast(`Placed the ${n}. Turn it with the bar above it.`);return true}
 // the top of a tall piece covers tiles behind it, so a click there looks for a piece 1 tile in front (3 for tall ones)
 let k=-1;for(let n=0;n<=3&&k<0;n++){const c=decorAt(i+n,j+n);if(c>=0&&(n<=1||TALL.has(myLayout[c].id.split('.')[0])))k=c}if(k>=0){if(picked===myLayout[k]){movePicked();return true}selectPiece(myLayout[k]);sfx.pop();return true}if(picked){selectPiece(null);return true}return false};
addEventListener('keydown',ev=>{if(!decorating||placing||!picked||document.activeElement?.tagName==='INPUT'&&document.activeElement.value)return;
 if((ev.key==='r'||ev.key==='R')&&!ev.metaKey&&!ev.ctrlKey){ev.preventDefault();turnPicked()}else if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();awayPicked()}else if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();selectPiece(null)}},true);
addEventListener('keydown',ev=>{if(decorating&&placing&&(ev.key==='r'||ev.key==='R')&&!ev.metaKey&&!ev.ctrlKey&&!(document.activeElement?.tagName==='INPUT'&&document.activeElement.value)){/* the chat box has focus in the room: R turns unless you're typing */ev.preventDefault();turnPiece();return}if(decorating&&placing&&moving&&(ev.key==='Delete'||ev.key==='Backspace')){ev.preventDefault();const n=decorName(moving.id);moving=null;saveLayout();endPlace();toast(`Put the ${n} away.`);return}if(!decorating||!placing||ev.key!=='Escape')return;ev.preventDefault();ev.stopImmediatePropagation();if(moving){myLayout.push(moving);saveLayout();rebuildHome()}endPlace();toast('Cancelled.')},true);
// clicks outside the room fall through to whatever is under the overlay (the fractured screen, your apps, the menu bar
// and the Dock); clicking another app sends the world behind your windows, clicking back into the room brings it forward
const inHole=(x,y)=>{const p=hole.pts;let c=false;for(let a=0,b=p.length-1;a<p.length;b=a++)if((p[a][1]>y)!==(p[b][1]>y)&&x<(p[b][0]-p[a][0])*(y-p[a][1])/(p[b][1]-p[a][1])+p[a][0])c=!c;return c};
let through=null,lastMouse=[-1,-1];const setThrough=v=>{if(v===through)return;through=v;window.worldWin?.through?.(v)};
const updateThrough=()=>setThrough(WINDOWED||MAP.open?false:!(state==='room'&&inHole(...lastMouse))); /* the open map takes every click */
addEventListener('mousemove',ev=>{lastMouse=[ev.clientX,ev.clientY];updateThrough()});setInterval(updateThrough,250);
addEventListener('keydown',ev=>{if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='q'){ev.preventDefault();window.worldWin?.quit?.()}});
if(window.blipWorldPreview)blipWorldPreview.decor=list=>{myLayout=list;rebuildHome()}; // browser preview only: lay out a room

// ---- The Hot Spring: a rock-ringed pool in a sandy room under cliff walls. Walk into the water to soak (you sink to
// your nose), or drop in a rubber duck.
const POOL={i0:2,j0:2,i1:6,j1:5},inPool=(i,j)=>i>=POOL.i0-.1&&i<=POOL.i1+.1&&j>=POOL.j0-.1&&j<=POOL.j1+.1;
let npcs=[],wasSoaking=false;function placeNpcs(){npcs=[];wasSoaking=false}function stepSpring(){const soaking=!!theme.spring&&inPool(me.i,me.j);if(soaking&&!wasSoaking&&!game)worldPrompt('A moment in the steam?','You’re in the warm water. Would you like a guided Steam Breath?','Start Steam Breath',()=>openMini('breath'));wasSoaking=soaking;for(const [id,on] of [['bulletin-open',roomKey==='plaza'],['duck-spawn',!!theme.spring],['dance-pads',roomKey==='arcade']]){const b=$(id);if(b)b.hidden=state!=='room'||!on}if(theme.spring&&!SPACE&&!flock.list.length)addDuck()}
let rockAt=()=>({rx:room.TW*.17,ry:room.TH*.27});
function drawRock(a,b){const [x,y]=iso(a,b),{rx,ry}=rockAt(a,b),cy=y-room.TH*.14,P=room.P;g.fillStyle='#3f4756';g.beginPath();g.ellipse(x,cy,rx+P,ry+P,0,0,7);g.fill();
 g.fillStyle='#6b7486';g.beginPath();g.ellipse(x,cy,rx,ry,0,0,7);g.fill();g.fillStyle='#8f99aa';g.beginPath();g.ellipse(x-rx*.12,cy-ry*.18,rx*.8,ry*.7,0,0,7);g.fill();g.fillStyle='#c7cfdb';g.fillRect(Math.round((x-rx*.45)/P)*P,Math.round((cy-ry*.55)/P)*P,2*P,P)}
// the ring of rocks: back stones are part of the pool; front stones are sorted with people so they stand in front
function rimPoints(front){const {i0,j0,i1,j1}=POOL,a0=i0-.3,a1=i1+.3,b0=j0-.3,b1=j1+.3,pts=[];
 for(let a=a0;a<=a1+.01;a+=.5){if(front)pts.push([a,b1]);else pts.push([a,b0])}for(let b=b0+.5;b<=b1-.49;b+=.5){if(front)pts.push([a1,b]);else pts.push([a0,b])}if(!front)pts.push([a0,b1]);else pts.push([a1,b0]);return pts}
FURNI.spring=(i,j,w,d,t)=>{const {i0,j0,i1,j1}=POOL,P=room.P,A=iso(i0-.45,j0-.45),B=iso(i1+.45,j0-.45),C=iso(i1+.45,j1+.45),D=iso(i0-.45,j1+.45);
 quad(A,B,C,D,'#7fd0f2');quad(A,B,[B[0],B[1]+room.TH*.35],[A[0],A[1]+room.TH*.35],'#4f9cc8');quad(D,A,[A[0],A[1]+room.TH*.35],[D[0],D[1]+room.TH*.35],'#5aa9d4');
 // light on the water, little sparkle flowers and steam
 for(let k=0;k<14;k++){const u=(k*.37+t/9000)%1,v=(k*.61)%1,[x,y]=iso(lerp(i0-.2,i1+.2,u),lerp(j0-.2,j1+.2,v));g.fillStyle='#c4f0ff';g.fillRect(Math.round(x/P)*P,Math.round(y/P)*P,3*P,P)}
 for(let k=0;k<5;k++){const on=(Math.floor(t/600)+k)%4!==0,[x,y]=iso(lerp(i0,i1,(k*.29+.1)%1),lerp(j0,j1,(k*.53+.2)%1));if(!on)continue;const sx=Math.round(x/P)*P,sy=Math.round(y/P)*P;g.fillStyle='#ffffff';g.fillRect(sx,sy-P,P,P);g.fillRect(sx-P,sy,P,P);g.fillRect(sx+P,sy,P,P);g.fillRect(sx,sy+P,P,P);g.fillStyle='#e8f7ff';g.fillRect(sx,sy,P,P)}
 for(const [a,b] of rimPoints(false))drawRock(a,b);drawDucks(t);
 for(let k=0;k<8;k++){const f=(t/2600+k/8)%1,[x,y]=iso(lerp(i0,i1,(k*.41)%1),lerp(j0,j1,(k*.67)%1));g.globalAlpha=(1-f)*.45*(reduced?0:1);g.fillStyle='#ffffff';g.beginPath();g.arc(Math.round((x+Math.sin(f*5+k)*room.TW*.12)/P)*P,Math.round((y-f*room.TH*3.2)/P)*P,(2+f*4)*P,0,7);g.fill()}g.globalAlpha=1};
FURNI.cushion=(i,j)=>{const [x,y]=iso(i,j),P=room.P;g.fillStyle='#8a5a1a';g.beginPath();g.ellipse(x,y,room.TW*.34,room.TH*.42,0,0,7);g.fill();g.fillStyle='#e8b84a';g.beginPath();g.ellipse(x,y-P,room.TW*.31,room.TH*.36,0,0,7);g.fill();g.fillStyle='#ffe58a';g.beginPath();g.ellipse(x,y-2*P,room.TW*.2,room.TH*.2,0,0,7);g.fill();g.strokeStyle='#c4902a';g.lineWidth=P;g.beginPath();g.ellipse(x,y-P,room.TW*.2,room.TH*.24,0,0,7);g.stroke()};
FURNI.buckets=(i,j)=>{box(i+.15,j+.15,.4,.4,room.TH*.55,'#c9935f','#8f6238','#a8794a');box(i+.5,j+.45,.35,.35,room.TH*.45,'#d9a36f','#9a6a3c','#b8834f');const [x,y]=iso(i-.15,j-.15),P=room.P;g.fillStyle='#7fd0f2';g.fillRect(Math.round(x/P)*P-2*P,Math.round((y-room.TH*.62)/P)*P,4*P,P)};
FURNI.towels=(i,j)=>{box(i+.2,j+.2,.6,.6,room.TH*.4,'#c9935f','#8f6238','#a8794a');g.save();g.translate(0,-room.TH*.4);box(i+.25,j+.25,.5,.5,room.TH*.18,'#ffffff','#d9cde6','#ece4f4');g.translate(0,-room.TH*.18);box(i+.25,j+.25,.5,.5,room.TH*.18,'#ffb3e2','#c4569a','#e07ab8');g.translate(0,-room.TH*.18);box(i+.25,j+.25,.5,.5,room.TH*.18,'#bff3f6','#6fb2c6','#8fd0de');g.restore()};
FURNI.lantern=(i,j,w,d,t)=>{const {TH}=room;box(i+.3,j+.3,.4,.4,TH*.7,'#aab4c2','#6b7486','#8b95a5');g.save();g.translate(0,-TH*.7);box(i+.2,j+.2,.6,.6,TH*.5,'#c4ccd8','#6b7486','#8b95a5');const [x,y]=iso(i,j);g.fillStyle='#ffd27a';g.globalAlpha=.75+.25*Math.sin(t/300);g.shadowColor='#ffd27a';g.shadowBlur=12;g.fillRect(x-room.TW*.1,y-TH*.55,room.TW*.12,TH*.3);g.shadowBlur=0;g.globalAlpha=1;g.translate(0,-TH*.5);box(i+.1,j+.1,.8,.8,TH*.18,'#8b95a5','#4f5868','#6b7486');g.restore()};
// rocky cliff texture on the walls
function drawCliffWall(wp,lp){const {P,wall}=room;for(let k=0;k<46;k++){const h=Math.abs(Math.sin(k*91.7))*1000%1,h2=Math.abs(Math.sin(k*13.3))*1000%1,[x,y]=(k%2?wp:lp)(h,wall*(.12+h2*.8));
 g.fillStyle='#00000026';g.fillRect(Math.round(x/P)*P,Math.round(y/P)*P,(3+Math.floor(h2*3))*P,P);g.fillStyle='#ffffff1f';g.fillRect(Math.round(x/P)*P,Math.round(y/P)*P-P,2*P,P)}}

// ---- Your focus session in The Study: Blip's real focus timer (25 min) when the app is connected, a local one otherwise.
let myFocus={active:false,remaining:0,at:performance.now(),seat:null},lastFocusPoll=0,myBreakUntil=0;
const focusApi=(a,minutes)=>window.worldWin?.focus?window.worldWin.focus(minutes?{action:a,minutes}:a):Promise.resolve(a==='start'?{active:true,remaining:(minutes||25)*60000}:a==='stop'?{active:false,remaining:0}:{active:myFocus.active,remaining:Math.max(0,myFocus.remaining-(performance.now()-myFocus.at))});
// A random free desk (not the first): two people starting at the same moment used to pick the same one and stand on
// top of each other, so neither saw the other (playtest 2026-10-18). deskClash() settles it if it still happens.
const freeDesks=()=>seats().filter(s=>![...ents].some(e=>e.seat&&e.seat[0]===s[0]&&e.seat[1]===s[1]));
async function startFocus(minutes=25){const all=freeDesks(),free=all[Math.floor(Math.random()*all.length)];if(!free){toast('Every desk is taken. Grab the next one that frees up.');return}
 me.ti=free[0];me.tj=free[1];myFocus.seat=free;myBreakUntil=0;const v=await focusApi('start',minutes).catch(()=>null);if(!v)return;Object.assign(myFocus,{active:true,remaining:v.remaining,at:performance.now(),total:minutes});paintFocusUi();sfx.ding();toast(`Focus started: ${minutes} minutes. Chat is emotes-only while you work.`)}
async function stopFocus(ask=true){await focusApi('stop').catch(()=>{});Object.assign(myFocus,{active:false,remaining:0,seat:null});me.emote=null;paintFocusUi();if(ask){toast('Focus stopped.');studyPrompt()}}
// The Study is only for people focusing (owner, 2026-10-18): without a timer (or once a break is over) you're asked to
// pick one, 15, 25 or 50 minutes, or go back to the room you came from. While it's open you can't wander the Study.
let prevRoom='plaza';
function studyPrompt(){if(!theme.study||lookAround||myFocus.active||myBreakUntil>Date.now()||state!=='room'||switching)return;closePanels();$('study-pick').hidden=false;placeHud();$('study-pick').querySelector('button')?.focus()}
for(const b of document.querySelectorAll('#study-times button'))b.onclick=()=>{$('study-pick').hidden=true;startFocus(+b.dataset.min)};
$('study-leave').onclick=()=>{$('study-pick').hidden=true;if(switching)return;const k=prevRoom&&prevRoom!=='study'&&ROOMS[prevRoom]?prevRoom:'plaza';if(k==='home')homeOwner=null;switching={key:k,start:performance.now()};sfx.door()};
function finishFocus(){earn('focus');Object.assign(myFocus,{active:false,remaining:0,seat:null});myBreakUntil=Date.now()+5*60000;me.emote=null;emote(me,'wave');paintFocusUi();sfx.ding();focusDone();sayAll('done! break time')}
async function pollFocus(now){if(now-lastFocusPoll<1000)return;lastFocusPoll=now;const v=await focusApi('state').catch(()=>null);if(!v)return;const was=myFocus.active;Object.assign(myFocus,{active:v.active,remaining:v.remaining,at:performance.now()});if(was&&!v.active)finishFocus();else paintFocusUi()}
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function paintFocusUi(){const study=!!theme.study,on=myFocus.active;$('btn-focus').hidden=!(study&&on);$('btn-coffee').hidden=true;$('btn-coffee').lastElementChild.textContent=theme.bar?'Drinks':'Coffee';$('btn-music').hidden=true;$('btn-gif').hidden=true;$('np').hidden=!theme.club;paintGameBtn();if(state==='room')placeHud();$('btn-focus').setAttribute('aria-pressed',String(on));$('btn-focus').lastElementChild.textContent=on?'Stop':'Focus';
 const input=$('say-text');input.disabled=on&&study;input.placeholder=on&&study?'Focusing \u00b7 emotes only':'Say something';
 const focusing=ents.filter(e=>e.study?.mode==='focus').length+(on&&study?1:0);const n=SPACE?spacePeople.filter(p=>p.room===roomTag()).length+1:busy()[roomKey];$('room-who').textContent=theme.home&&!homeOwner?(n>1?`Private \u00b7 ${n} here`:'Private'):`${n} here`+(study?` \u00b7 ${focusing} focusing`:'')} /* your own room says it's private (audit I) */
let toastTimer=null;function toast(text){const t=$('toast');t.textContent=text;t.classList.toggle('reward',/^\+\d/.test(String(text))); /* U5: coin before a reward */t.hidden=false;t.classList.remove('in');void t.offsetWidth;t.classList.add('in'); /* M3: slide up 3 game pixels in 3 steps, each time */t.classList.remove('out');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(reduced){t.hidden=true;return}t.classList.remove('in');t.classList.add('out');toastTimer=setTimeout(()=>{t.hidden=true;t.classList.remove('out')},83)},4200)} /* M3: drops 1 game pixel for a frame, then goes */
function stepStudy(now,dt){if(!theme.study)return;
 for(const e of ents){const s=e.study;if(!s)continue;if(e.remote){s.left=s.ends-Date.now();if(s.left<=0)e.study=null;continue}s.left-=dt;
  if(s.left<=0){if(s.mode==='focus'){s.mode='break';s.left=rr(3,5)*60000;e.emote=null;const [i,j]=freeSpot();e.ti=i;e.tj=j;setTimeout(()=>say(e,['break ☕','stretch time','ok brain is fried :D'][Math.floor(rr(0,3))]),900)}
   else{s.mode='focus';s.left=25*60000;e.ti=e.seat[0];e.tj=e.seat[1];e.sitWhenThere=true}paintFocusUi()}
  if(e.sitWhenThere&&Math.hypot(e.ti-e.i,e.tj-e.j)<.03){e.sitWhenThere=false;emote(e,'sit')}}
 if(myFocus.active&&myFocus.seat&&Math.hypot(me.ti-me.i,me.tj-me.j)<.03&&me.emote?.kind!=='sit')emote(me,'sit');
 if(!myFocus.active&&myBreakUntil&&Date.now()>myBreakUntil){myBreakUntil=0;studyPrompt()}}
function timerPill(x,y,ms,on){g.save();g.font='600 11px -apple-system,system-ui,sans-serif';const text=on?mmss(ms):'break',w=g.measureText(text).width+24,h=18,bx=x-w/2,by=y-h;
 g.fillStyle=on?'#0b3a46e6':'#3a2a5ee6';g.beginPath();g.roundRect(bx,by,w,h,9);g.fill();const p=on?clamp(1-ms/(25*60000)):1;g.strokeStyle=on?CYAN:'#ffe58a';g.lineWidth=2;g.beginPath();g.arc(bx+10,by+h/2,4.5,-Math.PI/2,-Math.PI/2+p*Math.PI*2);g.stroke();
 g.fillStyle=on?'#d9fbff':'#ffe58a';g.fillText(text,bx+18,by+13);g.restore()}

// ---- Room kit (owner's reference art, 2026-10-28): the Study, Penthouse, Club, Hot Spring and Plaza rebuilt from one
// set of shared pieces, so a plant, pouf, lamp, lounge or lantern is drawn once and reused everywhere (and can become a
// cosmetic later). Variants are "<piece>:<variant>" (a pouf's colour, a pot's colour...). Every room keeps its
// interactions: desk timers, the bar and its drinks, the big screen, the pool, the dance floor, the hot spring, the
// fountain wish and all the seats.
const leaf=(x,y,a,len,wd,c)=>{g.save();g.translate(x+Math.cos(a)*len/2,y+Math.sin(a)*len/2);g.rotate(a);g.fillStyle=c;g.beginPath();g.ellipse(0,0,len/2,wd,0,0,7);g.fill();
 g.strokeStyle=tint(c,-.28);g.lineWidth=room.P;g.beginPath();g.moveTo(-len/2,0);g.lineTo(len/2,0);g.stroke();g.restore()};
// a cylinder standing at (x, y): poufs, pots, table stems
const cyl=(x,y,rx,ry,h,top,side)=>{ell(x,y,rx,ry,tint(side,-.12));g.fillStyle=side;g.fillRect(x-rx,y-h,rx*2,h);g.fillStyle=tint(side,-.12);g.fillRect(x-rx,y-h,rx*.35,h);ell(x,y-h,rx,ry,top)};
const glow=(x,y,r,c,a=.35)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,c);gr.addColorStop(1,'#00000000');g.globalAlpha=a;g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalAlpha=1};
// Frostfall: the Ski Lodge (proposal docs/proposal-wish-and-frostfall.md, owner said "start Frostfall" 2026-12-10). A still for
// approval: only ?frostfall opens it. Log walls, a stone fireplace with stockings, the cocoa bar, snowy windows, skis and a sled.
const LODGE={wood:'#8a4f2e',woodD:'#5e3220',woodL:'#c98a55',stone:'#9d93a6',stoneD:'#6f6478',stoneL:'#c4bccb',cream:'#fff4e3',red:'#d2414f',redD:'#9c2c3e',snow:'#ffffff',snowD:'#dbe4f5',cocoa:'#6b3a22',copper:'#d98a4a',ink:'#2a1620'};
// the hut's walls: upright pine boards, a frosty window on the right wall, scarves on pegs and a trail sign on the left wall
function drawHutWalls(wp,lp,t){const {P,wall,TH}=room,C=LODGE;
 for(const f of [wp,lp])for(let k=1;k<14;k++){const a=k/14;quad(f(a,0),f(a+.004,0),f(a+.004,wall),f(a,wall),'#00000026')}
 for(const f of [wp,lp]){quad(f(0,wall*.98),f(1,wall*.98),f(1,wall),f(0,wall),C.woodD);quad(f(0,0),f(1,0),f(1,wall*.08),f(0,wall*.08),'#a8673f')}
 {const a0=.72,a1=.9;quad(wp(a0,wall*.38),wp(a1,wall*.38),wp(a1,wall*.82),wp(a0,wall*.82),C.woodD);quad(wp(a0+.012,wall*.42),wp(a1-.012,wall*.42),wp(a1-.012,wall*.78),wp(a0+.012,wall*.78),'#9fc8ee');
  quad(wp(a0+.012,wall*.42),wp(a1-.012,wall*.42),wp(a1-.012,wall*.52),wp(a0+.012,wall*.47),'#fff');for(let k=0;k<7;k++){const u=a0+.02+((k*.37)%1)*(a1-a0-.04),v=.78-((((t/4000)+k*.13)%1)*.34);const [x,y]=wp(u,wall*v);pxs(x,y,P,P,'#fff')}
  const [mx,my]=wp((a0+a1)/2,wall*.78),[nx,ny]=wp((a0+a1)/2,wall*.42);pxs(mx-P,my,P*2,ny-my,C.woodD);quad(wp(a0,wall*.6),wp(a1,wall*.6),wp(a1,wall*.6-P*2),wp(a0,wall*.6-P*2),C.woodD)}
 // scarves on pegs (left wall): stripes, dots and plain, told apart by pattern
 quad(lp(.6,wall*.7),lp(.95,wall*.7),lp(.95,wall*.7-P*3),lp(.6,wall*.7-P*3),C.woodD);
 [[.65,'#d2414f','stripe'],[.75,'#3d6fd8','dot'],[.85,'#2fa866','plain']].forEach(([a,c,pat])=>{const [x,y]=lp(a,wall*.7);pxs(x-P,y-P*2,P*2,P*2,C.ink);for(let k=0;k<9;k++){const yy=y+k*P*2;pxs(x-P*2+Math.sin(k*.7)*P,yy,P*4,P*2,c);if(pat==='stripe'&&k%3===1)pxs(x-P*2+Math.sin(k*.7)*P,yy,P*4,P,'#fff');if(pat==='dot'&&k%2)pxs(x-P*.5+Math.sin(k*.7)*P,yy+P*.5,P,P,'#fff')}pxs(x-P*2,y+P*18,P,P*2,c);pxs(x+P,y+P*18,P,P*2,c)});
 // the trail sign over the door corner: plain capitals with room round them
 {const a0=.14,a1=.44;quad(lp(a0,wall*.5),lp(a1,wall*.5),lp(a1,wall*.7),lp(a0,wall*.7),C.ink);quad(lp(a0+.01,wall*.52),lp(a1-.01,wall*.52),lp(a1-.01,wall*.68),lp(a0+.01,wall*.68),C.cream);
  const [x0,y0]=lp(a0,0),[x1,y1]=lp(a1,0),sk=(y1-y0)/(x1-x0),[x,y]=lp((a0+a1)/2,wall*.6);g.save();g.translate(x,y);g.transform(1,sk,0,1,0,0);g.fillStyle='#38244d';g.font=`900 ${Math.round(TH*.3)}px -apple-system,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('TRAILHEAD',0,-P*.8);g.restore()}}
function drawLodgeWalls(wp,lp,t){const {P,wall,TH}=room,C=LODGE;
 // logs: a band every eighth of the wall, a dark seam under each and a light top edge, round log ends at the corner
 for(const f of [wp,lp])for(let k=1;k<8;k++){const h=wall*k/8;quad(f(0,h),f(1,h),f(1,h+P),f(0,h+P),'#00000033');quad(f(0,h+P),f(1,h+P),f(1,h+P*2),f(0,h+P*2),'#ffffff22')}
 const [tx,ty]=wp(0,0);for(let k=0;k<8;k++){const y=ty-wall*(k+.5)/8;ell(tx,y,P*3,wall/16-P*.5,C.woodL);ell(tx,y,P*1.6,wall/16-P*2,'#e0a86e');pxs(tx-P*.5,y-P*.5,P,P,C.woodD)}
 // the windows on the right wall: a snowy slope with pines and falling snow
 for(const [a0,a1] of [[.62,.76],[.82,.96]]){const fr=[wp(a0,wall*.3),wp(a1,wall*.3),wp(a1,wall*.82),wp(a0,wall*.82)];quad(...fr,C.woodD);
  const inn=[wp(a0+.012,wall*.34),wp(a1-.012,wall*.34),wp(a1-.012,wall*.78),wp(a0+.012,wall*.78)];quad(...inn,'#9fc8ee');
  quad(wp(a0+.012,wall*.34),wp(a1-.012,wall*.34),wp(a1-.012,wall*.5),wp(a0+.012,wall*.44),C.snow);
  for(let k=0;k<3;k++){const u=a0+.03+k*(a1-a0-.06)/2,[px,py]=wp(u,wall*(.42+(k%2)*.05)),h=wall*.16;g.fillStyle='#4f7f8f';g.beginPath();g.moveTo(px,py-h);g.lineTo(px+P*4,py);g.lineTo(px-P*4,py);g.closePath();g.fill();pxs(px-P*2,py-h*.55,P*2,P,C.snow);pxs(px,py-h*.3,P*3,P,C.snow)}
  for(let k=0;k<9;k++){const u=a0+.02+((k*.37)%1)*(a1-a0-.04),v=.78-((((t/4000)+k*.13)%1)*.42);const [sx2,sy2]=wp(u,wall*v);pxs(sx2,sy2,P,P,C.snow)}
  const [m1x,m1y]=wp((a0+a1)/2,wall*.78),[m2x,m2y]=wp((a0+a1)/2,wall*.34);pxs(m1x-P,m1y,P*2,m2y-m1y,C.woodD);quad(wp(a0,wall*.56),wp(a1,wall*.56),wp(a1,wall*.56-P*2),wp(a0,wall*.56-P*2),C.woodD);
  quad(wp(a0-.01,wall*.3),wp(a1+.01,wall*.3),wp(a1+.01,wall*.3-P*3),wp(a0-.01,wall*.3-P*3),C.woodL);quad(wp(a0,wall*.3+P*2),wp(a1,wall*.3+P*2),wp(a1,wall*.3),wp(a0,wall*.3),C.snow)}
 // the cocoa chalkboard over the bar: plain capitals with room all round, a mug drawn beside them
 const bd=[wp(.2,wall*.6),wp(.52,wall*.6),wp(.52,wall*.84),wp(.2,wall*.84)];quad(...bd,C.woodD);quad(wp(.21,wall*.62),wp(.51,wall*.62),wp(.51,wall*.82),wp(.21,wall*.82),'#2e3b36');
 {const [x0,y0]=wp(.21,0),[x1,y1]=wp(.51,0),sk=(y1-y0)/(x1-x0),[x,y]=wp(.33,wall*.72);g.save();g.translate(x,y);g.transform(1,sk,0,1,0,0);g.fillStyle='#f4efe6';g.font=`800 ${Math.round(TH*.36)}px -apple-system,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('COCOA',0,-room.P);g.restore();
  const [mx,my]=wp(.46,wall*.72);pxs(mx-P*3,my-P*3,P*5,P*5,C.cream);pxs(mx+P*2,my-P*2,P*2,P*3,C.cream);pxs(mx-P*2,my-P*3,P*3,P,C.cocoa);for(let k=0;k<2;k++)pxs(mx-P*2+k*P*2,my-P*6-((t/300+k)%3)*P,P,P*2,'#ffffffaa')}
 // the chimney up the left wall behind the hearth, stone courses with offset joints
 {const a0=.4,a1=.6;quad(lp(a0,0),lp(a1,0),lp(a1,wall),lp(a0,wall),C.stone);for(let r=0;r<10;r++){const h=wall*r/10;quad(lp(a0,h),lp(a1,h),lp(a1,h+P),lp(a0,h+P),C.stoneD);for(let c=0;c<4;c++){const a=a0+(c+(r%2)*.5)*(a1-a0)/4;if(a<=a0||a>=a1)continue;const [x,y]=lp(a,h);pxs(x,y-wall/10+P,P,wall/10-P,C.stoneD)}const [hx,hy]=lp(a0+.01,h+P*2);pxs(hx,hy-P,(a1-a0)*0+P*3,P,C.stoneL)}
  quad(lp(a0,0),lp(a0+.012,0),lp(a0+.012,wall),lp(a0,wall),C.stoneL)}
 // crossed skis and poles on the left wall
 {const [cx,cy]=lp(.78,wall*.55),L=wall*.3;g.lineCap='square';for(const [dx,c] of [[-1,C.red],[1,'#4aa8ff']]){g.strokeStyle=C.ink;g.lineWidth=P*4;g.beginPath();g.moveTo(cx-dx*L*.5,cy-L*.4);g.lineTo(cx+dx*L*.5,cy+L*.4);g.stroke();g.strokeStyle=c;g.lineWidth=P*2;g.stroke()}
  pxs(cx-P*2,cy-P*2,P*4,P*4,C.woodD);g.lineCap='butt'}}
FURNI.hearth=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE,h=TH*2.2,b=[i,j,w,d,h];blk(i,j,w,d,h,C.stone);
 for(let r=1;r<5;r++){onR(b,0,1,r/5,r/5+.02,C.stoneD);onL(b,0,1,r/5,r/5+.02,C.stoneD)}
 onR(b,.18,.82,.08,.66,C.ink);onR(b,.24,.76,.08,.58,'#3a1c22');
 // logs and fire inside the opening
 const fl=(u,v,r,c)=>{const [x,y]=ptR(b,u,v);ell(x,y,r,r*1.3,c)};const k=reduced?0:t/140;
 const [gx,gy]=ptR(b,.5,.25);glow(gx,gy,TH*2.6,'#ff9a3a',.45+(reduced?0:.08*Math.sin(t/180)));
 {const [ax,ay]=ptR(b,.3,.12),[bx,by]=ptR(b,.7,.12);g.strokeStyle=C.woodD;g.lineWidth=P*3;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke()}
 for(let n=0;n<3;n++){const u=.36+n*.14,s=1+.25*Math.sin(k+n*2);fl(u,.22,P*2.6*s,'#ff6a2a');fl(u,.28,P*1.8*s,'#ffb23a');fl(u,.3,P*.9*s,'#fff0a8')}
 // hearth step and the mantel with three stockings and two mugs
 blk(i+w,j-.1,.35,d+.2,TH*.16,C.stoneD,{ao:false});const m=[i-.05,j-.15,w+.2,d+.3,TH*.18,h];blk(m[0],m[1],m[2],m[3],m[4],C.wood,{lift:h,ao:false});
 [[.22,C.red],[.5,'#2fa866'],[.78,C.red]].forEach(([u,c],n)=>{const [x,y]=ptR([m[0],m[1],m[2],m[3],m[4],h],u,0);pxs(x-P*2,y,P*4,P*2,C.cream);pxs(x-P*2,y+P*2,P*4,P*5,c);pxs(x-P*4,y+P*6,P*5,P*3,c);pxs(x-P*4,y+P*8,P*2,P,C.cream)});
 for(const u of [.2,.75]){const [x,y]=ptTop([m[0],m[1],m[2],m[3],m[4],h],.5,u);pxs(x-P*2,y-P*4,P*4,P*4,C.cream);pxs(x-P*1.5,y-P*4,P*3,P,C.cocoa)}};
FURNI.cocoabar=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE,h=TH*1.15,b=[i,j,w,d,h];blk(i,j,w,d,h,C.wood);
 for(let k=1;k<w*2;k++)onL(b,k/(w*2),k/(w*2)+.008,.1,.9,C.woodD);onL(b,0,1,.86,1,C.woodL);onTop(b,0,1,0,1,C.woodL);onTop(b,0,1,.75,1,'#d99a62');
 // a copper cocoa urn, a row of mugs with steam, a marshmallow jar and a cream can
 {const [x,y]=ptTop(b,.14,.45);pxs(x-P*5,y-P*14,P*10,P*14,C.copper);pxs(x-P*5,y-P*14,P*2,P*14,'#f2b27a');pxs(x+P*3,y-P*14,P*2,P*14,'#a85f2e');for(const v of [3,10])pxs(x-P*5,y-P*v,P*10,P,'#8a4a22');ell(x,y-P*14,P*5,P*2,'#a85f2e');pxs(x-P,y-P*17,P*2,P*3,C.ink);pxs(x-P*2,y-P*6,P*4,P*2,C.ink);pxs(x-P,y-P*4,P*2,P*2,C.ink)}
 [.32,.42,.52].forEach((u,n)=>{const [x,y]=ptTop(b,u,.55),c=[C.red,C.cream,'#4aa8ff'][n];pxs(x-P*2,y-P*5,P*4,P*5,c);pxs(x+P*2,y-P*4,P*2,P*2,c);pxs(x-P*1.5,y-P*5,P*3,P,C.cocoa);pxs(x-P,y-P*6,P*2,P,C.snow);
  if(!reduced)for(let s=0;s<2;s++){const ph=((t/700+n*.4+s*.5)%1);g.globalAlpha=1-ph;pxs(x-P+s*P*2*(n%2?1:-1)*.5,y-P*8-ph*P*8,P,P*2,'#ffffff');g.globalAlpha=1}});
 {const [x,y]=ptTop(b,.68,.5);pxs(x-P*3.5,y-P*9,P*7,P*9,'#cfe8f2');for(let k=0;k<6;k++)pxs(x-P*2.5+(k%3)*P*2,y-P*7+Math.floor(k/3)*P*3,P*2,P*2,C.snow);pxs(x-P*3.5,y-P*10,P*7,P*2,C.red)}
 {const [x,y]=ptTop(b,.84,.5);pxs(x-P*2,y-P*9,P*4,P*9,C.snow);pxs(x-P*2,y-P*5,P*4,P*2,C.red);pxs(x-P,y-P*11,P*2,P*2,'#c4ccd8')}};
FURNI.skirack=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE;blk(i,j+.05,w,.25,TH*.25,C.woodD);
 [[.15,C.red],[.35,'#ffd27a'],[.6,'#4aa8ff'],[.82,'#2fa866']].forEach(([u,c])=>{const [x,y]=corner(i+u*w,j+.2),H=TH*3;g.fillStyle=C.ink;g.fillRect(x-P*2,y-H,P*4,H);g.fillStyle=c;g.fillRect(x-P,y-H+P,P*2,H-P*2);pxs(x-P,y-H+P,P*2,P*2,C.snow);pxs(x-P,y-H*.45,P*2,P,C.ink)});
 blk(i,j+.05,w,.25,TH*.12,C.wood,{lift:TH*2.2,ao:false})};
FURNI.sled=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE;blk(i+.1,j+.1,w-.2,d-.2,TH*.22,C.red,{lift:TH*.2});for(const u of [.12,.88]){blk(i+.05,j+.05+u*(d-.2),w-.1,.08,TH*.18,'#c4ccd8')}
 const b=[i+.1,j+.1,w-.2,d-.2,TH*.22,TH*.2];for(let k=1;k<4;k++)onTop(b,0,1,k/4,k/4+.04,C.redD);const [x,y]=ptTop(b,.2,.05);g.strokeStyle=C.cream;g.lineWidth=P;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-TH*.6,y+TH*.4,x-TH*.2,y+TH*.8);g.stroke()};
FURNI.plaidchair=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE;blk(i+.1,j+.1,.8,.8,TH*.55,C.red);blk(i+.68,j+.1,.22,.8,TH*.8,C.redD,{lift:TH*.55,ao:false});
 const s=[i+.1,j+.1,.8,.8,TH*.55];onTop(s,.45,.55,0,1,'#f2d27a');onTop(s,0,1,.45,.55,'#f2d27a');onL(s,.45,.55,0,1,'#f2d27a');blk(i+.1,j+.1,.6,.18,TH*.35,C.redD,{lift:TH*.55,ao:false});blk(i+.1,j+.72,.6,.18,TH*.35,C.redD,{lift:TH*.55,ao:false})};
// the lodge's pool table (Lodge Pool, lodge-pool.js): green cloth in a wooden frame, six pockets, a racked triangle and a cue
FURNI.pooltable=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE,h=TH*.9;for(const [a,b] of [[i+.15,j+.15],[i+w-.35,j+.15],[i+.15,j+d-.35],[i+w-.35,j+d-.35]])blk(a,b,.2,.2,h*.75,C.woodD);
 const top=[i,j,w,d,TH*.25,h*.75];blk(i,j,w,d,TH*.25,C.wood,{lift:h*.75,ao:false});onTop(top,.06,.94,.08,.92,'#1f5f52');onTop(top,.08,.92,.12,.88,'#2f7d6d');
 for(const [u,v] of [[.06,.08],[.5,.06],[.94,.08],[.06,.92],[.5,.94],[.94,.92]]){const [x,y]=ptTop(top,u,v);ell(x,y,P*2.2,P*1.3,'#0b0618')}
 const [fx,fy]=ptTop(top,.7,.5),cols=['#f4c534','#e2414f','#1b1630','#3d6fd8','#2fa866','#ff8a2a'];let k=0;for(let r=0;r<3;r++)for(let c=0;c<=r;c++){const x=fx+r*P*2.2,y=fy+(c-r/2)*P*2.4+r*P*1.1;ell(x,y,P*1.2,P*1.1,'#180c3a');ell(x,y-P*.2,P*1,P*.9,cols[k++%6])}
 {const [cx,cy]=ptTop(top,.28,.5);ell(cx,cy,P*1.2,P*1.1,'#180c3a');ell(cx,cy-P*.2,P,P*.9,'#fcfbf8')}
 {const [ax,ay]=ptTop(top,.1,.3),[bx,by]=ptTop(top,.5,.75);g.strokeStyle='#3a2440';g.lineWidth=P*2;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();g.strokeStyle='#c98a55';g.lineWidth=P;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke()}};
// ---- Sledding Hill ----
// The hill: a snow mound in the back corner with its peak toward the back, a groomed run down its front, a start gate with pennants on top.
FURNI.hillslope=(i,j,w,d,t)=>{const {TH,P}=room,H=TH*2.7,[px,py0]=corner(i+w*.24,j+d*.24),py=py0-H,A=corner(i,j),B=corner(i+w,j),C=corner(i+w,j+d),D=corner(i,j+d);
 const face=(p,q,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(px,py);g.quadraticCurveTo((px+p[0])/2+(p[0]-px)*.2,(py+p[1])/2-TH*.9,p[0],p[1]);g.lineTo(q[0],q[1]);g.quadraticCurveTo((px+q[0])/2+(q[0]-px)*.2,(py+q[1])/2-TH*.9,px,py);g.closePath();g.fill()};
 face(D,A,'#dfe7f7');face(A,B,'#e9effb');face(B,C,'#c9d5ee');face(C,D,'#f7f9ff');
 // ink rim along the visible ridges
 g.strokeStyle='#8f9fcb';g.lineWidth=P;for(const q of [B,C,D]){g.beginPath();g.moveTo(px,py);g.quadraticCurveTo((px+q[0])/2+(q[0]-px)*.2,(py+q[1])/2-TH*.9,q[0],q[1]);g.stroke()}
 g.beginPath();g.moveTo(B[0],B[1]);g.lineTo(C[0],C[1]);g.lineTo(D[0],D[1]);g.stroke();
 for(const [u,v] of [[.86,.18],[.7,.08],[.12,.84],[.06,.66]]){const [x,y]=corner(i+w*u,j+d*v),k=1-Math.hypot(u-.24,v-.24)*.6;g.save();g.translate(0,-TH*1.1*k);FURNI.pine(i+w*u-.5,j+d*v-.5,1,1,t);g.restore()}
 // the groomed run: a pale-blue lane from the gate to the front corner, with corduroy lines and two sled ruts
 const lane=(u,c,wd)=>{g.strokeStyle=c;g.lineWidth=wd;g.beginPath();g.moveTo(px+u*P*3,py+TH*.3);g.quadraticCurveTo((px+C[0])/2+u*P*6+TH*.2,(py+C[1])/2-TH*.5,C[0]+u*P*9,C[1]-TH*.15);g.stroke()};
 lane(0,'#cfe0f6',TH*.9);lane(0,'#e4eefb',TH*.62);lane(-.9,'#a9bfe4',P);lane(.9,'#a9bfe4',P);
 g.fillStyle='#bfd0ee';for(let k=1;k<9;k++){const u=k/9,x=(1-u)*(1-u)*px+2*u*(1-u)*((px+C[0])/2+TH*.2)+u*u*C[0],y=(1-u)*(1-u)*(py+TH*.3)+2*u*(1-u)*((py+C[1])/2-TH*.5)+u*u*(C[1]-TH*.15);g.fillRect(x-TH*.28*(1-u*.3),y,TH*.56*(1-u*.3),P*.6)}
 // dither of snow shade on the right face, so it reads as a curve not a flat plane
 g.fillStyle='#b5c3e4';for(let k=0;k<40;k++){const u=(k*.618)%1,v=(k*.381)%1,x=B[0]+(C[0]-B[0])*v+(px-B[0])*u*.55,y=B[1]+(C[1]-B[1])*v+(py-B[1])*u*.55;g.fillRect(Math.round(x/P)*P,Math.round(y/P)*P,P,P)}
 // start gate: two red posts, a crossbar and pennants told apart by shape (triangles)
 const gx=px,gy=py+TH*.2;for(const s of [-1,1]){g.fillStyle='#2a1620';g.fillRect(gx+s*TH*.55-P,gy-TH*1.3,P*3,TH*1.3);g.fillStyle=LODGE.red;g.fillRect(gx+s*TH*.55-P*.5,gy-TH*1.25,P*2,TH*1.2)}
 g.fillStyle='#2a1620';g.fillRect(gx-TH*.6,gy-TH*1.36,TH*1.2+P*2,P*3);g.fillStyle=LODGE.woodL;g.fillRect(gx-TH*.58,gy-TH*1.34,TH*1.16+P*2,P*1.6);
 for(let k=0;k<5;k++){const x=gx-TH*.5+k*TH*.25,y=gy-TH*1.22;g.fillStyle=k%2?'#ffe58a':'#ff7ac8';g.beginPath();g.moveTo(x,y);g.lineTo(x+TH*.2,y);g.lineTo(x+TH*.1,y+TH*.24+Math.sin(t/300+k)*P*.5);g.closePath();g.fill()}
 // a waiting sled at the gate and a few snowballs
 {const sx=gx+P,sy=gy+TH*.15;g.fillStyle='#2a1620';g.fillRect(sx-TH*.32,sy-P,TH*.64,P*4);g.fillStyle=LODGE.red;g.fillRect(sx-TH*.3,sy-P*.5,TH*.6,P*2.4);g.fillStyle='#c4ccd8';g.fillRect(sx-TH*.34,sy+P*2,TH*.7,P)}
 for(const [u,v] of [[.62,.2],[.2,.7],[.78,.55]]){const [x,y]=corner(i+w*u,j+d*v);ell(x,y-TH*.5,P*2,P*1.6,'#ffffff');ell(x+P*.5,y-TH*.5+P,P*1.4,P*.7,'#cdd8ee')}};
// The rope tow: a little wooden hut with a big wheel; the rope runs from its wheel up to the top of the hill, with T-bars
FURNI.towhut=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE;blk(i+.1,j+.1,.8,.8,TH*.9,C.wood);const r=[i+.1,j+.1,.8,.8,TH*.9];onTop(r,0,1,0,1,'#ffffff');
 const [wx,wy]=ptL(r,.5,.55);g.fillStyle='#2a1620';g.beginPath();g.arc(wx,wy,TH*.28,0,7);g.fill();g.fillStyle='#c4ccd8';g.beginPath();g.arc(wx,wy,TH*.22,0,7);g.fill();g.strokeStyle='#5b6478';g.lineWidth=P;
 const a=reduced?0:t/600;for(let k=0;k<4;k++){g.beginPath();g.moveTo(wx,wy);g.lineTo(wx+Math.cos(a+k*1.57)*TH*.22,wy+Math.sin(a+k*1.57)*TH*.22);g.stroke()}
 const [hx,hy0]=corner(1.5,1.5),hy=hy0-TH*3.1;g.strokeStyle='#3a2440';g.lineWidth=P*.8;g.beginPath();g.moveTo(wx,wy-TH*.2);g.lineTo(hx,hy);g.stroke();
 g.fillStyle='#2a1620';g.fillRect(hx-P,hy-P,P*2.5,TH*.9);
 for(let k=1;k<5;k++){const u=((k/5)+(reduced?0:t/9000))%1,x=wx+(hx-wx)*u,y=wy-TH*.2+(hy-wy+TH*.2)*u;g.fillStyle='#2a1620';g.fillRect(x-P*.4,y,P,TH*.34);g.fillRect(x-P*2.2,y+TH*.32,P*4.6,P*1.2)}};
FURNI.pine=(i,j,w,d,t)=>{const {TH,P}=room,[x,y]=iso(i+.5,j+.5);ell(x,y,TH*.5,TH*.22,'#00000018');g.fillStyle='#5e3220';g.fillRect(x-P,y-TH*.4,P*2.4,TH*.4);
 for(let k=0;k<3;k++){const by=y-TH*.3-k*TH*.62,hw=TH*(.62-k*.15),hh=TH*.9;g.fillStyle='#1f3d3a';g.beginPath();g.moveTo(x-hw-P,by+P);g.lineTo(x,by-hh-P);g.lineTo(x+hw+P,by+P);g.closePath();g.fill();
  g.fillStyle='#2f6656';g.beginPath();g.moveTo(x-hw,by);g.lineTo(x,by-hh);g.lineTo(x+hw,by);g.closePath();g.fill();g.fillStyle='#3f8270';g.beginPath();g.moveTo(x-hw*.2,by-hh*.25);g.lineTo(x,by-hh);g.lineTo(x-hw*.8,by);g.lineTo(x-hw*.5,by);g.closePath();g.fill();
  g.fillStyle='#ffffff';g.beginPath();g.moveTo(x-hw*.5,by-hh*.5);g.lineTo(x,by-hh);g.lineTo(x+hw*.5,by-hh*.5);g.lineTo(x+hw*.2,by-hh*.42);g.lineTo(x,by-hh*.55);g.lineTo(x-hw*.25,by-hh*.4);g.closePath();g.fill()}};
FURNI.snowman=(i,j,w,d,t)=>{const {TH,P}=room,[x,y]=iso(i+.5,j+.5);ell(x,y,TH*.45,TH*.2,'#00000018');
 for(const [dy,r] of [[-TH*.38,TH*.42],[-TH*.98,TH*.32],[-TH*1.45,TH*.24]]){ell(x,y+dy,r+P,r+P,'#8f9fcb');ell(x,y+dy,r,r,'#ffffff');ell(x+r*.3,y+dy+r*.3,r*.55,r*.45,'#e3e9f7')}
 g.fillStyle='#2a1620';g.fillRect(x-TH*.1,y-TH*1.52,P*1.4,P*1.4);g.fillRect(x+TH*.05,y-TH*1.52,P*1.4,P*1.4);g.fillStyle='#ff8a2a';g.beginPath();g.moveTo(x,y-TH*1.42);g.lineTo(x+TH*.26,y-TH*1.38);g.lineTo(x,y-TH*1.34);g.closePath();g.fill();
 g.fillStyle=LODGE.redD;g.fillRect(x-TH*.3,y-TH*1.24,TH*.6,P*2.4);g.fillStyle=LODGE.red;g.fillRect(x+TH*.08,y-TH*1.2,P*2.4,TH*.34);
 g.fillStyle='#2a1620';g.fillRect(x-TH*.22,y-TH*1.78,TH*.44,P*1.6);g.fillRect(x-TH*.14,y-TH*2.05,TH*.28,TH*.28);for(const v of [-.8,-1.0])g.fillRect(x-P*.5,y+TH*v,P*1.4,P*1.4);
 g.strokeStyle='#5e3220';g.lineWidth=P;g.beginPath();g.moveTo(x-TH*.3,y-TH*.98);g.lineTo(x-TH*.7,y-TH*1.25);g.moveTo(x+TH*.3,y-TH*.98);g.lineTo(x+TH*.66,y-TH*1.3);g.stroke()};
// a wooden signpost pointing back to the lodge, with a little mug painted on it
// ---- Trailhead Hut ----
FURNI.advent=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE,h=TH*2.4,b=[i,j,w,d,h];blk(i,j,w,d,h,C.wood);onTop(b,0,1,0,1,'#e8eefa');
 // the gable roof over the front, with a snow cap and a star on top
 const [lx,ly]=ptL(b,0,1),[rx,ry]=ptL(b,1,1),mx=(lx+rx)/2,my=(ly+ry)/2-TH*.9;g.fillStyle=C.ink;g.beginPath();g.moveTo(lx-P*2,ly+P);g.lineTo(mx,my-P*2);g.lineTo(rx+P*2,ry+P);g.closePath();g.fill();g.fillStyle=C.woodD;g.beginPath();g.moveTo(lx,ly);g.lineTo(mx,my);g.lineTo(rx,ry);g.closePath();g.fill();
 g.fillStyle='#fff';g.beginPath();g.moveTo(lx-P,ly-P);g.lineTo(mx,my-P*1.5);g.lineTo(rx+P,ry-P);g.lineTo(rx,ry+P);g.lineTo(mx,my+P*2);g.lineTo(lx,ly+P);g.closePath();g.fill();
 g.fillStyle='#ffe58a';g.save();g.translate(mx,my-P*4);g.rotate(t/2000);for(let k=0;k<5;k++){g.rotate(Math.PI*2/5);g.beginPath();g.moveTo(0,-P*4);g.lineTo(P*1.4,0);g.lineTo(-P*1.4,0);g.closePath();g.fill()}g.restore();
 // 24 little doors in a 6 by 4 grid on the front; the ones you've opened are dark, today's is gold
 let st={};try{st=JSON.parse(localStorage.getItem('blipAdvent')||'{}').opened||{}}catch{}const day=new Date().getMonth()===11?new Date().getDate():0,L=window.BlipAdvent?.rules.LAYOUT||[];
 for(let r2=0;r2<4;r2++)for(let c=0;c<6;c++){const n=L[r2*6+c],u0=.06+c*.148,v1=.92-r2*.215,col=st[n]?'#3a2440':n===day?'#ffe58a':n<day?'#fff4e3':'#d9c8b8';onL(b,u0-.01,u0+.128,v1-.19,v1+.01,C.ink);onL(b,u0,u0+.118,v1-.18,v1,col);
  if(!st[n]){const [x,y]=ptL(b,u0+.059,v1-.09);g.fillStyle=n===day?'#38244d':'#7a5a6a';g.font=`900 ${Math.round(TH*.2)}px -apple-system,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),x,y+P*.3)}}};
FURNI.stove=(i,j,w,d,t)=>{const {TH,P}=room,h=TH*1.1,b=[i+.15,j+.15,.7,.7,h];blk(...b,'#3a3550');onTop(b,.1,.9,.1,.9,'#2a2540');
 onL(b,.2,.8,.2,.7,'#180c3a');const f=.6+.4*Math.sin(t/180);onL(b,.25,.75,.25,.6,`rgba(255,${120+f*60|0},60,${.7+f*.3})`);glow(...ptL(b,.5,.4),TH*.9,'#ff9a3b');
 const [px,py]=ptTop(b,.5,.5);g.fillStyle='#180c3a';g.fillRect(px-P*2.5,py-TH*2.6,P*5,TH*2.6);g.fillStyle='#5b5470';g.fillRect(px-P*1.5,py-TH*2.6,P*3,TH*2.6);
 for(let k=0;k<3;k++){const a=((t/1600)+k/3)%1;ell(px+Math.sin(a*6+k)*P*3,py-TH*2.6-a*TH*1.2,P*2*(1-a)+P,P*2*(1-a)+P,`rgba(255,255,255,${.5*(1-a)})`)}};
FURNI.mapboard=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE,[ax,ay]=iso(i+.5,j+.2),[bx,by]=iso(i+.5,j+d-.2);for(const [x,y] of [[ax,ay],[bx,by]]){g.fillStyle=C.ink;g.fillRect(x-P*1.5,y-TH*1.8,P*3,TH*1.8);g.fillStyle=C.woodD;g.fillRect(x-P*.7,y-TH*1.78,P*1.4,TH*1.76)}
 const q=[[ax,ay-TH*1.9],[bx,by-TH*1.9],[bx,by-TH*.8],[ax,ay-TH*.8]];g.fillStyle=C.ink;g.beginPath();q.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
 const qi=q.map(([x,y],k)=>[x+(k===0||k===3?P*1.5:-P*1.5),y+(k<2?P*1.5:-P*1.5)]);g.fillStyle='#f3ead4';g.beginPath();qi.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
 // the trail: a dashed path past three stops, from the hut to the lodge and up the hill
 const L2=(u,v)=>[qi[0][0]+(qi[1][0]-qi[0][0])*u,qi[0][1]+(qi[1][1]-qi[0][1])*u+(qi[3][1]-qi[0][1])*v];g.strokeStyle='#d2414f';g.lineWidth=P;g.setLineDash([P*2,P*1.5]);g.beginPath();[[.1,.8],[.35,.55],[.6,.65],[.9,.2]].forEach(([u,v],k)=>{const [x,y]=L2(u,v);k?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();g.setLineDash([]);
 for(const [u,v,c] of [[.1,.8,'#3d6fd8'],[.6,.65,'#8a4f2e'],[.9,.2,'#2fa866']]){const [x,y]=L2(u,v);g.fillStyle=C.ink;g.fillRect(x-P*1.5,y-P*1.5,P*3,P*3);g.fillStyle=c;g.fillRect(x-P,y-P,P*2,P*2)}
 {const [x,y]=L2(.35,.3);g.fillStyle='#3f8270';g.beginPath();g.moveTo(x,y-P*3);g.lineTo(x+P*2,y+P);g.lineTo(x-P*2,y+P);g.closePath();g.fill()}};
FURNI.bootmat=(i,j,w,d,t)=>{const {TH,P}=room,b=[i+.1,j+.15,w-.2,d-.3,P];onTop(b,0,1,0,1,'#5e3220');onTop(b,.06,.94,.12,.88,'#7a4a2e');for(const [u,v] of [[.25,.45],[.4,.5],[.62,.4],[.75,.55]]){const [x,y]=ptTop(b,u,v);ell(x,y,P*2.5,P*1.4,'#2a1620');ell(x-P*.4,y-P*.4,P*1.4,P*.7,'#ffffff')}};
const SIGN_HOUSE=['....k....','...kRk...','..kRRRk..','.kRRRRRk.','kRRRRRRRk','.kwwwwwk.','.kwkdkwk.','.kwkdkwk.','.kkkkkkk.'];
// a wooden signpost with an arrow board; its picture is drawn large and centred on the board (owner 2026-12-10: "clearer and
// centred and vertically aligned"; the lodge sign shows a little house)
FURNI.signpost=(i,j,w,d,t,rows=SIGN_HOUSE,pal={k:'#2a1620',R:'#d2414f',w:'#f0c890',d:'#7a4a2e'})=>{const {TH,P}=room,C=LODGE,[x,y]=iso(i+.5,j+.5),bh=TH*.6,bw=TH*1.1,tip=TH*.26;ell(x,y,TH*.35,TH*.14,'#00000018');
 g.fillStyle=C.ink;g.fillRect(x-P*1.5,y-TH*1.7,P*3,TH*1.7);g.fillStyle=C.wood;g.fillRect(x-P*.8,y-TH*1.68,P*1.6,TH*1.68);
 const bx=x-bw*.5,by=y-TH*1.7-bh*.5;g.fillStyle=C.ink;g.beginPath();g.moveTo(bx-P,by-P);g.lineTo(bx+bw,by-P);g.lineTo(bx+bw+tip+P,by+bh/2);g.lineTo(bx+bw,by+bh+P);g.lineTo(bx-P,by+bh+P);g.closePath();g.fill();
 g.fillStyle=C.cream;g.beginPath();g.moveTo(bx,by);g.lineTo(bx+bw,by);g.lineTo(bx+bw+tip,by+bh/2);g.lineTo(bx+bw,by+bh);g.lineTo(bx,by+bh);g.closePath();g.fill();g.fillStyle='#fff';g.fillRect(bx,by-P*1.5,bw,P*1.5);
 const q=Math.min(bh*.78/rows.length,bw*.7/rows[0].length),L=bx+bw/2-rows[0].length*q/2,T=by+bh/2-rows.length*q/2;
 for(let r=0;r<rows.length;r++)for(let c=0;c<rows[0].length;c++){const col=pal[rows[r][c]];if(!col)continue;const x0=Math.round(L+c*q),y0=Math.round(T+r*q);g.fillStyle=col;g.fillRect(x0,y0,Math.round(L+(c+1)*q)-x0,Math.round(T+(r+1)*q)-y0)}};
// ---- Frozen Pond and Aurora Lookout pieces (2026-12-10) ----
// the rink: a raised snowbank lip, the ice set into it with a shadow under the back bank, long sheen streaks, a few hairline
// cracks, everyone's blade marks, and fairy lights along the bank that twinkle (brightness, not colour, tells them apart)
const pondMarks=new Map(),pondMark=id=>{let l=pondMarks.get(id);if(!l)pondMarks.set(id,l=[]);return l};
FURNI.pondice=(i,j,w,d,t)=>{const {TH,P}=room,cn=corner,o=.32;
 quad(cn(i-o,j-o),cn(i+w+o,j-o),cn(i+w+o,j+d+o),cn(i-o,j+d+o),'#ffffff');const A=cn(i,j),B=cn(i+w,j),C=cn(i+w,j+d),D=cn(i,j+d);
 quad(cn(i-o,j+d+o),cn(i+w+o,j+d+o),[cn(i+w+o,j+d+o)[0],cn(i+w+o,j+d+o)[1]+TH*.18],[cn(i-o,j+d+o)[0],cn(i-o,j+d+o)[1]+TH*.18],'#dbe4f5');quad(cn(i+w+o,j-o),cn(i+w+o,j+d+o),[cn(i+w+o,j+d+o)[0],cn(i+w+o,j+d+o)[1]+TH*.18],[cn(i+w+o,j-o)[0],cn(i+w+o,j-o)[1]+TH*.18],'#c9d5ee');
 quad(A,B,C,D,'#bfe0f2');quad(A,B,cn(i+w,j+.35),cn(i,j+.35),'#a9d2e9');quad(A,cn(i+.35,j),cn(i+.35,j+d),D,'#a9d2e9');
 for(let k=0;k<6;k++){const u=.1+k*.15,v0=.12+(k%3)*.08;quad(cn(i+w*u,j+d*v0),cn(i+w*(u+.04),j+d*v0),cn(i+w*(u+.12),j+d*(v0+.7)),cn(i+w*(u+.08),j+d*(v0+.7)),k%2?'#d3ecf8':'#cae7f6')}
 g.strokeStyle='#9cc6de';g.lineWidth=P*.6;const sc=w/8;for(const [a0,b0,pts] of [[2.2,6.1,[[.5,-.2],[.3,.4],[.6,.2]]],[6.3,2.4,[[-.4,.3],[.2,.5]]],[5.1,6.8,[[.4,.1],[.1,-.5]]],[3.6,3.3,[[.3,.3],[-.2,.4]]],[7.1,5.2,[[-.3,.2],[-.3,-.2]]]]){g.beginPath();let a=i-1+a0*sc,b=j-1+b0*sc;g.moveTo(...cn(a,b));for(const [da,db] of pts){a+=da*sc*.7;b+=db*sc*.7;g.lineTo(...cn(a,b))}g.stroke()}
 pondUnder(i,j,w,d,t);
 const now=performance.now(),MB=[],MS=[];g.lineCap='round';for(const list of pondMarks.values())for(const side of [-1,1]){let prev=null;for(const p of list){if(p.gap){prev=null;continue}const age=(now-p.t)/BlipPond.MARK_MS;if(age>=1){prev=null;continue}const xy=iso(p.x-Math.sin(p.h)*.05*side,p.y+Math.cos(p.h)*.05*side);
  if(prev){const hi=p.f>.5,b=Math.min(7,(age*8)|0);(MB[(hi?8:0)+b]||=[]).push(prev[0],prev[1],xy[0],xy[1]);if(hi&&!reduced&&((p.t/97)|0)%7===0)(MS[b]||=[]).push(xy[0],xy[1])}prev=xy}}
 /* the marks go out in at most 16 strokes (8 fade steps, bright and plain), not one stroke per segment: smoother on the big rink (owner 2026-12-10: frame drops) */
 for(let k=0;k<16;k++){const a=MB[k];if(!a)continue;const hi=k>7,f=1-((k&7)+.5)/8;g.strokeStyle=hi?`rgba(255,255,255,${f*.95})`:`rgba(250,253,255,${f*.6})`;g.lineWidth=hi?P*1.3:P*.75;g.beginPath();for(let q=0;q<a.length;q+=4){g.moveTo(a[q],a[q+1]);g.lineTo(a[q+2],a[q+3])}g.stroke()}
 for(let k=0;k<8;k++){const a=MS[k];if(!a)continue;g.fillStyle=`rgba(255,255,255,${1-(k+.5)/8})`;for(let q=0;q<a.length;q+=2)g.fillRect(a[q]-P,a[q+1]-P*3,P*2,P*2)}g.lineCap='butt';
 const L=[];for(let q=0;q<=w*2;q++)L.push([i-o*.6+q/2*(w+o*1.2)/w,j-o*.6]);for(let q=1;q<=d*2;q++)L.push([i+w+o*.6,j-o*.6+q/2*(d+o*1.2)/d]);for(let q=1;q<=w*2;q++)L.push([i+w+o*.6-q/2*(w+o*1.2)/w,j+d+o*.6]);for(let q=1;q<d*2;q++)L.push([i-o*.6,j+d+o*.6-q/2*(d+o*1.2)/d]);
 g.strokeStyle='#4a3a5a';g.lineWidth=P*.6;g.beginPath();L.forEach(([a,b],k)=>{const [x,y]=cn(a,b);k?g.lineTo(x,y-TH*.12):g.moveTo(x,y-TH*.12)});g.closePath();g.stroke();
 const cols=['#fff2b8','#ffb0c8','#b8e4ff','#c8ffb8','#ffd28a'];L.forEach(([a,b],k)=>{const [x,y]=cn(a,b),tw=reduced?1:.55+.45*Math.sin(t/260+k*1.7);g.globalAlpha=.35*tw;g.fillStyle=cols[k%5];g.beginPath();g.arc(x,y-TH*.12,P*3,0,7);g.fill();g.globalAlpha=1;g.fillStyle='#2a1630';g.fillRect(x-P,y-TH*.12-P,P*2,P*2.4);g.fillStyle=tw>.7?'#ffffff':cols[k%5];g.fillRect(x-P*.5,y-TH*.12-P*.5,P,P*1.6)})};
// ---- things in and under the ice (owner, 2026-12-10: "fun little easter eggs or reason to play and zone out") ----
// Things frozen into the ice, found by skating over them (kept in this browser). Fish under clear ice show as dark shapes
// just under the surface and scatter at sudden movement (looked up first): here they drift, come over when you stand
// still, and dart off when you skate past fast. Now and then a golden one swims by. Glints chime when you skate through.
const POND_FINDS=[{k:'duck',i:6,j:15,name:'a rubber duck',rows:['..yy....','.yyky...','.yyyyoo.','..yyy...','yyyyyyy.','yyyyyyyy','.yyyyyy.'],pal:{y:'#ffd84a',o:'#f08a3a',k:'#2a1620'}},
 {k:'mitten',i:15,j:5,name:'a lost red mitten',rows:['.rrr...','rrrrr..','rrrrr.r','rrrrrrr','.rrrrr.','.wwwww.','.wwwww.'],pal:{r:'#d2414f',w:'#fff4e3'}},
 {k:'coin',i:11,j:11,name:'an old gold coin',rows:['.YYY.','YyyyY','YyYyY','YyyyY','.YYY.'],pal:{Y:'#a8741e',y:'#ffd84a'}},
 {k:'bottle',i:17,j:16,name:"a bottle with a note: 'meet me at the lookout'",rows:['..bb..','..gg..','.gggg.','gwwwwg','gwwwwg','gggggg'],pal:{b:'#8a4f2e',g:'#9fd8b0',w:'#fff4e3'}},
 {k:'skate',i:4,j:6,name:'an old strap-on skate, wooden with a curled steel blade',rows:['..k....k..ss','.bbbbbbbbbbs','..s.....s..s','sssssssssss.'],pal:{k:'#4a2a1a',b:'#c98a55',s:'#9aa4b8'}},
 {k:'ornament',i:12,j:18,name:'a glass ornament',rows:['..cc..','.rrrr.','rwrrrr','rrrrrr','.rrrr.'],pal:{c:'#9aa4b8',r:'#d2414f',w:'#ffffff'}}];
const pond={earn:{},earned:0,gl:{},tr:{},fish:[],pops:[],finds:new Set(readLS('blipPondFinds')||[]),best:readLS('blipPondBest')||0,golden:!!readLS('blipPondGolden'),glints:0,loops:0,hud:''};
function pondPop(text,i,j,big){pond.pops.push({text,i,j,at:performance.now(),big});if(pond.pops.length>6)pond.pops.shift()}
const POND_NOTES=[523,587,659,784,880,1047,1175,1319,1568,1760,2093];
function pondEvents(ev){for(const e of ev){
 if(e.kind==='glint'){pond.glints++;const f=POND_NOTES[Math.min(e.n,POND_NOTES.length-1)];pluck([[f,.09],[f*2,.25]],{vol:.035});pondSpark(e.x,e.y)}
 else if(e.kind==='loop'){pond.loops++;pluck([[784,.06],[1047,.06],[1568,.16]],{vol:.04});pondPop(e.n>1?(['','','Double loop!','Triple loop!'][e.n]||`${e.n} loops!`):'Loop!',me.i,me.j,e.n>1)}
 else if(e.kind==='lap'){const sec=(e.ms/1000).toFixed(1);pondPop(e.best?`Lap ${sec}s · best!`:`Lap ${sec}s`,me.i,me.j,e.best);if(e.best){pond.best=e.ms;writeLS('blipPondBest',e.ms);sfx.ding()}else sfx.pop()}}}
const pondSparks=[];function pondSpark(i,j){for(let k=0;k<8;k++)pondSparks.push({i,j,a:k/8*6.283,at:performance.now()})}
// a minute of real skating: ask the wallet (the server works the amount out itself; it says what it actually added)
function pondPay(r){shopApi('earn-skate',{minute:r.n}).then(v=>{if(!v?.added)return;shopSt.coins=+v.coins;paintCoins();pond.earned+=v.added;pond.lastPay=v.added;pondPop(`+${v.added} coins`,me.i,me.j,true);sfx.coin?.()||pluck([[988,.06],[1319,.2]],{vol:.06})}).catch(()=>{})}
function pondCheck(now){const s=me.sk;if(!s)return;
 for(const f of POND_FINDS)if(!pond.finds.has(f.k)&&Math.hypot(f.i-s.x,f.j-s.y)<.9){pond.finds.add(f.k);writeLS('blipPondFinds',[...pond.finds]);sfx.win?.();
  toast(pond.finds.size===POND_FINDS.length?`Frozen in the ice: ${f.name}. You found everything in the pond!`:`Frozen in the ice: ${f.name} (${pond.finds.size} of ${POND_FINDS.length})`)}
 const gf=pond.fish.find(f=>f.gold&&f.vis>.5);if(gf&&!pond.golden&&Math.hypot(gf.x-s.x,gf.y-s.y)<1.3){pond.golden=true;writeLS('blipPondGolden',1);sfx.win?.();toast('You spotted the golden fish!')}}
function pondFish(now,dt){const R=BlipPond.RINK,c=(R.i0+R.i1)/2,s=me.sk,sp=s?BlipPond.speed(s):0;
 if(!pond.fish.length)for(let k=0;k<5;k++)pond.fish.push({x:c+Math.cos(k*1.3)*5,y:c+Math.sin(k*1.3)*5,h:k,v:.5,gold:k===4,vis:k===4?0:1,ph:k*1.7});
 for(const f of pond.fish){let want=f.h+Math.sin(now/2300+f.ph)*.9*dt/1000*2,vt=.45+.25*Math.sin(now/1700+f.ph);
  if(s){const dx=f.x-s.x,dy=f.y-s.y,d=Math.hypot(dx,dy);if(sp>2.2&&d<2.6){want=Math.atan2(dy,dx);vt=2.6}else if(sp<.4&&d<6&&d>1.1){want=Math.atan2(-dy,-dx);vt=.55}else if(sp<.4&&d<=1.1)vt=.08}
  const m=1.3;if(f.x<R.i0+m)want=0;if(f.x>R.i1-m)want=Math.PI;if(f.y<R.j0+m)want=Math.PI/2;if(f.y>R.j1-m)want=-Math.PI/2;
  const k=Math.min(1,dt/1000*(vt>2?8:2.2));f.h=BlipPond.wrap(f.h+BlipPond.wrap(want-f.h)*k);f.v+=(vt-f.v)*Math.min(1,dt/1000*3);
  f.x+=Math.cos(f.h)*f.v*dt/1000;f.y+=Math.sin(f.h)*f.v*dt/1000;
  if(f.gold){const on=(now/1000)%240<45;f.vis+=((on?1:0)-f.vis)*Math.min(1,dt/1500)}}}
function pondUnder(i,j,w,d,t){const {P,TW,TH}=room,now=performance.now();
 for(const f of POND_FINDS){const [x,y]=iso(f.i,f.j),R=f.rows;g.globalAlpha=pond.finds.has(f.k)?.75:.5;pxRows(R,f.pal,Math.round(x/P-R[0].length/2)*P,Math.round(y/P-R.length/2)*P,P);g.globalAlpha=.35;g.fillStyle='#e8f6ff';g.fillRect(Math.round(x/P-R[0].length/2)*P,Math.round(y/P-R.length/2)*P,P*2,P);g.globalAlpha=1}
 for(const f of pond.fish){if(f.vis<.02)continue;const [x,y]=iso(f.x,f.y),ux=(Math.cos(f.h)-Math.sin(f.h))*TW/2,uy=(Math.cos(f.h)+Math.sin(f.h))*TH/2,L=Math.hypot(ux,uy)||1,dx=ux/L,dy=uy/L,len=P*(f.gold?9:8),wig=Math.sin(now/(f.v>1.5?60:220)+f.ph)*P;
  g.globalAlpha=(f.gold?.85:.4)*f.vis;const col=f.gold?'#f2b33a':'#3e5c7a';
  for(let q=0;q<4;q++){const u=q/3,r=P*(2.6-u*1.4);ell(x+dx*len*(.5-u)-dy*wig*u,y+dy*len*(.5-u)+dx*wig*u,r,r*.8,col)}
  const tx=x-dx*len*.75-dy*wig,ty=y-dy*len*.75+dx*wig;g.fillStyle=col;g.beginPath();g.moveTo(tx+dx*P*2,ty+dy*P*2);g.lineTo(tx-dx*P*2-dy*P*2.5,ty-dy*P*2+dx*P*2.5);g.lineTo(tx-dx*P*2+dy*P*2.5,ty-dy*P*2-dx*P*2.5);g.fill();
  if(f.gold&&!reduced&&Math.sin(now/300+f.ph)>.6){g.globalAlpha=f.vis;g.fillStyle='#ffffff';g.fillRect(x+dx*len*.4-P,y+dy*len*.4-P*2,P*2,P*2)}g.globalAlpha=1}
 for(const o of pond.gl.list||[]){const [x,y]=iso(o.x,o.y),tw=reduced?.7:.5+.5*Math.sin(t/240+o.ph),a=Math.min(1,(now-o.born)/600);g.globalAlpha=.3*a*tw;g.fillStyle='#fff6c8';g.beginPath();g.arc(x,y-P*2,P*5,0,7);g.fill();g.globalAlpha=a;g.fillStyle='#ffffff';const r=Math.round(1+tw*2);g.fillRect(x-P*.5,y-P*2-P*r,P,P*(r*2+1));g.fillRect(x-P*r-P*.5,y-P*2,P*(r*2+1),P);g.globalAlpha=1}
 for(let k=pondSparks.length-1;k>=0;k--){const sp=pondSparks[k],u=(now-sp.at)/500;if(u>1){pondSparks.splice(k,1);continue}const [x,y]=iso(sp.i,sp.j);g.globalAlpha=1-u;g.fillStyle='#ffffff';g.fillRect(x+Math.cos(sp.a)*u*TW*.4-P,y-P*2+Math.sin(sp.a)*u*TH*.6-P,P*2,P*2);g.globalAlpha=1}
 const pops=pond.pops.filter(p=>now-p.at<1600);pond.pops=pops;if(pops.length)overlays.push(()=>{for(const p of pops){const u=(now-p.at)/1600,[x,y]=iso(p.i,p.j);g.save();g.globalAlpha=u<.8?1:(1-u)*5;g.font=`700 ${p.big?15:13}px -apple-system,system-ui,sans-serif`;g.textAlign='center';const w=g.measureText(p.text).width+20,yy=y-room.TW*1.15-u*24;g.fillStyle='#2a1246e6';g.beginPath();g.roundRect(x-w/2,yy-15,w,24,12);g.fill();g.strokeStyle=p.big?'#ffd84a':'#fff4e3';g.lineWidth=2;g.stroke();g.fillStyle='#fff4e3';g.fillText(p.text,x,yy+2);g.restore()}})}
// the pond's own bar (owner, 2026-12-10: "needs to look more exciting"): a big flow meter that fills and pulses when full,
// and four counters with pixel icons (shape, not colour, tells them apart) that pop when they go up. The how-to-skate card
// sits under it until you start skating or close it with its X (closing it keeps it closed).
const PH_ICON={coin:['..#####..','.#.....#.','#..###..#','#..#....#','#..###..#','#....#..#','#..###..#','.#.....#.','..#####..'],glint:['....#....', '....#....', '...###...', '..#####..', '#########', '..#####..', '...###...', '....#....', '....#....'],loop:['..####...', '.#....#..', '#......#.', '#.....###', '#......#.', '#........', '.#....#..', '..####...', '.........'],lap:['...###...', '....#....', '..#####..', '.#..#..#.', '#...#...#', '#...##..#', '#.......#', '.#.....#.', '..#####..'],find:['..####...', '.#....#..', '#......#.', '#......#.', '#......#.', '.#....#..', '..#####..', '......##.', '.......##']};
const phIcon=k=>{const R=PH_ICON[k];let r='';R.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='#')r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}));return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`};
const KEYCAP=k=>`<kbd>${k}</kbd>`;
let pondSkated=0,pondKeysClosed=!!readLS('blipPondKeysClosed');
function pondHud(dt=0){let el=$('pond-hud'),kc=$('pond-keys');if(!theme.pond){if(el)el.hidden=true;if(kc)kc.hidden=true;pondSkated=0;return}
 if(!el){pond.hud='';el=document.createElement('div');el.id='pond-hud';el.innerHTML=`<div class="ph-flow" data-tip="Flow: skate fast and smooth to fill it"><span class="ph-lbl">FLOW</span><span class="ph-track"><span class="ph-fill"></span></span></div>`+
  `<div class="ph-coin" data-k="coin" data-tip="Coins for skating: keep moving, steering and roaming; the rate grows each minute in a row">${phIcon('coin')}<span class="ph-cw"><b class="ph-v">+2 / min</b><span class="ph-t">Coins</span></span><span class="ph-min"><span></span></span></div>`+`<span class="ph-sep"></span>`+[['glint','Glints caught'],['loop','Loops skated'],['lap','Best lap round the pond'],['find','Hidden things found']].map(([k,t])=>`<div class="ph-chip" data-k="${k}" data-tip="${t}" aria-label="${t}">${phIcon(k)}<b class="ph-v">0</b></div>`).join('');document.body.append(el);pond.shown={}}
 if(!kc){kc=document.createElement('div');kc.id='pond-keys';kc.innerHTML=`<button class="pk-x" aria-label="Close">✕</button><p class="pk-h">How to skate</p><div class="pk-row"><div class="pk-pad">${KEYCAP('W')}<span>${KEYCAP('A')}${KEYCAP('S')}${KEYCAP('D')}</span></div><span class="pk-or">or</span><div class="pk-pad">${KEYCAP('↑')}<span>${KEYCAP('←')}${KEYCAP('↓')}${KEYCAP('→')}</span></div><span class="pk-or">or</span><p class="pk-hold">hold the mouse<br>on the ice</p></div><p class="pk-tip">Carve long smooth turns to fill your Flow. Skate through glints, spin loops, time a lap, and look for things frozen in the ice.</p>`;
  kc.querySelector('.pk-x').onclick=()=>{pondKeysClosed=true;writeLS('blipPondKeysClosed',1);kc.hidden=true};document.body.append(kc)}
 el.hidden=false;if(me.sk&&BlipPond.speed(me.sk)>1)pondSkated+=dt;kc.hidden=pondKeysClosed||pondSkated>2500;
 const f=me.sk?me.sk.flow:0,E=pond.earn||{},cc=el.querySelector('.ph-coin');
 /* write to the page only when something changed: every frame's style writes cost the rink smoothness (owner 2026-12-10: frame drops) */
 const st=[Math.round(f*100),f>.97,!!E.ok,E.ok?(E.n?`Earning · ${E.n} min streak`:'Earning'):({move:'Keep skating',steer:'Steer to earn',roam:'Roam the ice'}[E.why]||'Coins'),Math.round((E.active||0)/BlipPond.EARN.minute*100)].join('|');
 if(pond.hud!==st){pond.hud=st;const [fw,mx,ok,tx,mw]=st.split('|');el.querySelector('.ph-fill').style.width=fw+'%';el.querySelector('.ph-flow').classList.toggle('max',mx==='true');cc.classList.toggle('idle',ok!=='true');cc.querySelector('.ph-t').textContent=tx;cc.querySelector('.ph-min span').style.width=mw+'%'}
 const vals={coin:`+${BlipPond.coinRate((E.n||0)+1)} / min`,glint:pond.glints,loop:pond.loops,lap:pond.best?`${(pond.best/1000).toFixed(1)}s`:'–',find:`${pond.finds.size}/${POND_FINDS.length}`};
 for(const k in vals){const v=String(vals[k]);if(pond.shown[k]===v)continue;const c=el.querySelector(`[data-k="${k}"]`);c.querySelector('.ph-v').textContent=v;if(pond.shown[k]!=null){c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump')}pond.shown[k]=v}}
// a lamp post with a pine garland and a red bow, glowing
// the pond's really big Christmas tree in its top corner (owner, 2026-12-10): the rooms' big tree, drawn about 2 times the
// size, with presents at its foot. Shown all through Frostfall, not only while the rooms' Christmas look is on.
let pondTreeKit=null;
FURNI.pondtree=(i,j,w,d,t)=>{const T=pondTreeKit||(pondTreeKit=window.BlipXmasRooms?.install({g:()=>g,room:()=>room,blk,onL,onR,onTop,pxs,ell,glow,iso,free,reduced}));if(!T)return;const [x,y]=iso(i,j),big=(k,f)=>{g.save();g.translate(x,y);g.scale(k,k);g.translate(-x,-y);f();g.restore()};
 g.fillStyle='#00000018';g.beginPath();g.ellipse(x,y+room.TH*.1,room.TW*.78,room.TH*.78,0,0,7);g.fill();g.fillStyle='#dbe4f5';g.beginPath();g.ellipse(x,y+room.P*2,room.TW*.73,room.TH*.71,0,0,7);g.fill();g.fillStyle='#ffffff';g.beginPath();g.ellipse(x,y,room.TW*.7,room.TH*.66,0,0,7);g.fill(); /* the snow island it stands on */
 big(1.95,()=>T.bigTree(i,j,t));big(1.15,()=>{T.presents(i+.35,j-.15);T.presents(i-.15,j+.35)})};
FURNI.pondlamp=(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y,TH*.3,TH*.12,'#00000020');g.fillStyle='#2a1630';g.fillRect(x-P*1.5,y-TH*2.6,P*3,TH*2.6);g.fillStyle='#4a3a5a';g.fillRect(x-P*.5,y-TH*2.6,P,TH*2.6);
 g.globalAlpha=.3;g.fillStyle='#ffd27a';g.beginPath();g.arc(x,y-TH*2.85,TW*.42,0,7);g.fill();g.globalAlpha=1;g.fillStyle='#2a1630';g.fillRect(x-P*4,y-TH*3.25,P*8,P*2);g.fillRect(x-P*3.5,y-TH*3.1,P*7,TH*.5);g.fillStyle='#ffe58a';g.fillRect(x-P*2.5,y-TH*3.05,P*5,TH*.38);g.fillStyle='#2a1630';g.fillRect(x-P*.5,y-TH*3.05,P,TH*.38);
 for(let k=0;k<6;k++){g.fillStyle=k%2?'#2f6656':'#3f8270';g.fillRect(x-P*2+Math.sin(k*1.3)*P*1.5,y-TH*2.4+k*TH*.3,P*4,P*3)}g.fillStyle='#d2414f';g.fillRect(x-P*2,y-TH*2.55,P*4,P*2);g.fillRect(x-P*3,y-TH*2.45,P*2,P*3);g.fillRect(x+P,y-TH*2.45,P*2,P*3)};

FURNI.lanternpost=(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),fl=reduced?1:.85+.15*Math.sin(t/140)*Math.sin(t/233);ell(x,y,TH*.3,TH*.12,'#00000020');g.fillStyle='#2a1630';g.fillRect(x-P,y-TH*1.5,P*2,TH*1.5);
 g.globalAlpha=.28*fl;g.fillStyle='#ffc86a';g.beginPath();g.arc(x,y-TH*1.75,TW*.38,0,7);g.fill();g.globalAlpha=1;g.fillStyle='#2a1630';g.fillRect(x-P*3,y-TH*2.1,P*6,TH*.62);g.fillStyle=fl>.9?'#ffe9a8':'#ffd06a';g.fillRect(x-P*2,y-TH*2.02,P*4,TH*.46);g.fillStyle='#2a1630';g.fillRect(x-P*4,y-TH*2.2,P*8,P*2)};
// a brass telescope on a wooden tripod, tilted up at the sky
FURNI.telescope=(i,j,w,d,t)=>{const {TH,P}=room,[x,y]=iso(i,j);ell(x,y,TH*.45,TH*.18,'#00000022');g.strokeStyle='#2a1630';g.lineWidth=P*2.4;g.beginPath();for(const dx of [-.45,0,.45]){g.moveTo(x+dx*TH,y+(dx?0:TH*.12));g.lineTo(x,y-TH*1.15)}g.stroke();
 g.strokeStyle='#8a4f2e';g.lineWidth=P*1.2;g.beginPath();for(const dx of [-.45,0,.45]){g.moveTo(x+dx*TH,y+(dx?0:TH*.12));g.lineTo(x,y-TH*1.15)}g.stroke();
 g.save();g.translate(x,y-TH*1.25);g.rotate(-.55);g.fillStyle='#2a1630';g.fillRect(-TH*.75-P,-P*3.5,TH*1.5+P*2,P*7);g.fillStyle='#c9963a';g.fillRect(-TH*.75,-P*2.5,TH*1.5,P*5);g.fillStyle='#ffe58a';g.fillRect(-TH*.75,-P*2.5,TH*1.5,P*1.2);g.fillStyle='#8a6420';for(const u of [-.45,.1,.6])g.fillRect(u*TH,-P*2.5,P*1.4,P*5);g.fillStyle='#2a1630';g.fillRect(TH*.75,-P*3.5,P*2,P*7);g.fillStyle='#bfe0ff';g.fillRect(TH*.75+P*.4,-P*2,P,P*4);g.restore()};
// the overlook's split-rail fence along the two back edges, snow along the top rails
FURNI.lookrail=(i,j,w,d,t)=>{const {TH,P}=room,H=TH*1.1;const run=pts=>{for(let k=0;k<pts.length;k++){const [x,y]=pts[k];g.fillStyle='#2a1630';g.fillRect(x-P*2,y-H-P,P*4,H+P);g.fillStyle='#7a4a2a';g.fillRect(x-P,y-H,P*2,H);g.fillStyle='#ffffff';g.fillRect(x-P*2,y-H-P*2,P*4,P*2)}
  for(let k=1;k<pts.length;k++){const [ax,ay]=pts[k-1],[bx,by]=pts[k];for(const [hh,lw] of [[.45,P*2.4],[.85,P*2.4]]){g.strokeStyle='#2a1630';g.lineWidth=lw+P*1.2;g.beginPath();g.moveTo(ax,ay-H*hh);g.lineTo(bx,by-H*hh);g.stroke();g.strokeStyle='#a06a3e';g.lineWidth=lw;g.beginPath();g.moveTo(ax,ay-H*hh);g.lineTo(bx,by-H*hh);g.stroke()}
   g.strokeStyle='#ffffff';g.lineWidth=P*1.2;g.beginPath();g.moveTo(ax,ay-H*.85-P*1.6);g.lineTo(bx,by-H*.85-P*1.6);g.stroke()}};
 const a=[],b=[];for(let k=0;k<=w;k++)a.push(corner(i+k,j));for(let k=0;k<=d;k++)b.push(corner(i,j+k));run(a);run(b)};
// a campfire: a ring of stones, crossed logs, a flickering flame, sparks rising, and a warm pool of light on the snow
FURNI.campfire=(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),fl=reduced?1:.8+.2*Math.sin(t/90)*Math.sin(t/157);
 g.globalAlpha=.22*fl;ell(x,y,TW*1.3,TH*1.3,'#ffb35a');g.globalAlpha=.18*fl;ell(x,y,TW*.8,TH*.8,'#ffd27a');g.globalAlpha=1;
 for(let k=0;k<10;k++){const a=k/10*6.283,sx=x+Math.cos(a)*TW*.3,sy=y+Math.sin(a)*TH*.3;g.fillStyle='#2a1630';g.fillRect(sx-P*2.5,sy-P*2.5,P*5,P*4);g.fillStyle=k%2?'#8f8aa0':'#a9a4bb';g.fillRect(sx-P*1.5,sy-P*1.5,P*3,P*2);g.fillStyle='#ffffff';g.fillRect(sx-P*1.5,sy-P*2.5,P*3,P)}
 g.lineCap='round';for(const [dx,dy] of [[1,.5],[-1,.5]]){g.strokeStyle='#2a1630';g.lineWidth=P*4;g.beginPath();g.moveTo(x-dx*TH*.4,y-dy*TH*.2);g.lineTo(x+dx*TH*.4,y+dy*TH*.2-P*2);g.stroke();g.strokeStyle='#7a4a2a';g.lineWidth=P*2.4;g.stroke()}g.lineCap='butt';
 const fh=TH*(1.1+.25*Math.sin(t/120));for(const [col,sc] of [['#d2414f',1],['#f08a3a',.75],['#ffd84a',.5],['#fff4c8',.25]]){g.fillStyle=col;g.beginPath();g.moveTo(x-TH*.32*sc,y-P);g.quadraticCurveTo(x-TH*.4*sc,y-fh*sc*.6,x+Math.sin(t/140)*P*2*sc,y-fh*sc);g.quadraticCurveTo(x+TH*.4*sc,y-fh*sc*.6,x+TH*.32*sc,y-P);g.fill()}
 if(!reduced)for(let k=0;k<5;k++){const u=((t/1400)+k*.2)%1;g.globalAlpha=1-u;g.fillStyle=u<.5?'#ffe9a8':'#f08a3a';g.fillRect(x+Math.sin(u*9+k*2)*TH*.25-P*.5,y-fh*.6-u*TH*2.2,P,P);g.globalAlpha=1}};
// a log to sit on: bark, a pale cut end with rings, snow along the top
const logSeat=along=>(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),A=along?iso(i,j-.3):iso(i-.3,j),B=along?iso(i,j+.3):iso(i+.3,j),e=[B[0]-A[0],B[1]-A[1]];ell(x,y+P,TW*.3,TH*.22,'#00000020');g.lineCap='round';
 const ln=(c,lw,dy=0)=>{g.strokeStyle=c;g.lineWidth=lw;g.beginPath();g.moveTo(A[0],A[1]-P*3+dy);g.lineTo(B[0],B[1]-P*3+dy);g.stroke()};ln('#2a1630',P*8);ln('#7a4a2a',P*6);ln('#5e3220',P,P*2);g.lineCap='butt';
 const [ex,ey]=B[1]>A[1]?B:A;g.fillStyle='#2a1630';g.beginPath();g.ellipse(ex,ey-P*3,P*3,P*4,0,0,7);g.fill();g.fillStyle='#e8c89a';g.beginPath();g.ellipse(ex,ey-P*3,P*2,P*3,0,0,7);g.fill();g.fillStyle='#b8834f';g.fillRect(ex-P*.5,ey-P*4,P,P*2);
 g.strokeStyle='#ffffff';g.lineWidth=P*2;g.lineCap='round';g.beginPath();g.moveTo(A[0]+e[0]*.1,A[1]+e[1]*.1-P*6.5);g.lineTo(B[0]-e[0]*.2,B[1]-e[1]*.2-P*6.5);g.stroke();g.lineCap='butt'};
// a log to sit on: bark, a pale cut end with rings, snow along the top; two lie along each way round the fire
FURNI.logseat=logSeat(false);FURNI.logseatj=logSeat(true);
// signs on the Sledding Hill pointing to the pond and the lookout, and back down from each
const SIGN_SKATE=['kk.......','kwk......','kwwkkkk..','kwwwwwwk.','kkkkkkkk.','.k....k..','kkkkkkkkk'],SIGN_PINE=['...k...','..kgk..','.kgggk.','..kgk..','.kgggk.','kgggggk','kkkkkkk','...b...'],SIGN_STAR=['....k....','...kyk...','..kkykk..','kkyyyyykk','.kyyyyyk.','..kyyyk..','.kyk.kyk.','.kk...kk.'];
const signWith=(rows,pal)=>(i,j,w,d,t)=>FURNI.signpost(i,j,w,d,t,rows,pal);
FURNI.pondsign=signWith(SIGN_SKATE,{k:'#2a1620',w:'#bfe0f2'});FURNI.lookoutsign=signWith(SIGN_STAR,{k:'#2a1620',y:'#ffd84a'});FURNI.backsign=signWith(SIGN_PINE,{k:'#2a1620',g:'#3f8270',b:'#8a4f2e'});
FURNI.sledrack=(i,j,w,d,t)=>{const {TH,P}=room,C=LODGE;blk(i+.05,j+.6,w-.1,.2,TH*.7,C.woodD);for(let k=0;k<3;k++){const u=.15+k*.3,cols=[C.red,'#3d6fd8','#2fa866'];blk(i+u*w,j+.25,.32,.32,TH*.95,cols[k],{lift:TH*.05,ao:false});const b=[i+u*w,j+.25,.32,.32,TH*.95,TH*.05];onTop(b,0,1,0,1,'#ffffff')}};
FURNI.cocoatable=(i,j)=>{FURNI.table(i,j);const {TH,P}=room,[x,y]=iso(i,j),C=LODGE;for(const [dx,c] of [[-.12,C.red],[.1,C.cream]]){const mx=x+room.TW*dx,my=y-TH*.62;pxs(mx-P*2,my-P*4,P*4,P*4,c);pxs(mx-P*1.5,my-P*4,P*3,P,C.cocoa);pxs(mx-P,my-P*5,P*2,P,C.snow)}};
const POTS={white:'#f2eef0',wood:'#b8794a',stone:'#c9c3cc',purple:'#5a3d8a',terra:'#d98a5a'};
const POUFS={pink:'#ff9fc8',lilac:'#a88be8',cream:'#fff0d6',hot:'#ff5fa8',sakura:'#ffb3cf'};
const kit={
 // a broad-leaf plant in a square pot (every room)
 leafy:(v='white')=>(i,j,w,d,t)=>{const {TH,TW}=room,pot=[i+.22,j+.22,.56,.56,TH*.55];blk(...pot,POTS[v]||POTS.white);onTop(pot,.1,.9,.1,.9,'#5a3a26');
  const [x,y]=iso(i,j),sw=reduced?0:Math.sin(t/1500+i*2+j)*.06,yb=y-TH*.85;
  for(const [a,len,c] of [[-2.75,.75,'#2f8f4a'],[-2.35,1.05,'#3fae5a'],[-1.95,1.25,'#4fc46a'],[-1.2,1.3,'#3fae5a'],[-.75,1.05,'#4fc46a'],[-.4,.75,'#2f8f4a'],[-1.6,1.4,'#5fd67a'],[-2.1,.8,'#5fd67a'],[-1.0,.85,'#2f8f4a']])leaf(x,yb,a+sw,len*TH*1.25,TW*.075,c)},
 // a low box of flowers or a hedge (Plaza, Hot Spring)
 flowerbox:(v='stone')=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.08,j+.08,w-.16,d-.16,TH*.45];blk(...b,v==='hedge'?'#3fae5a':POTS[v]||POTS.stone);
  const T=(a,c)=>ptTop(b,a,c);for(let a=.15;a<.95;a+=.3/Math.max(1,w))for(let c=.2;c<.95;c+=.3/Math.max(1,d)){const [x,y]=T(a,c);ell(x,y-TH*.18,TW*.13,TH*.2,v==='hedge'?'#4fc46a':'#3fae5a');ell(x-P,y-TH*.3,TW*.07,TH*.1,'#5fd67a')}
  for(let k=0;k<5*w*d;k++){const h=Math.abs(Math.sin(k*12.9+i*7+j*3)),[x,y]=T(.12+(h*7%1)*.76,.15+(h*13%1)*.7);pxs(x-P,y-TH*.35,P*2,P*2,k%3?'#ffffff':k%2?'#ff9fc8':'#ffe58a');pxs(x-P/2,y-TH*.35+P/2,P,P,'#ffd27a')}},
 // a standing lamp with a warm shade (Study)
 floorlamp:()=>(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);glow(x,y-TH*2.7,TW*.9,'#ffd27a',.4);ell(x,y,TW*.15,TH*.12,'#6b4a3a');pxs(x-P,y-TH*2.6,P*2,TH*2.6,'#8a6a4a');
  g.fillStyle='#ffe9a8';g.beginPath();g.moveTo(x-TW*.12,y-TH*3.35);g.lineTo(x+TW*.12,y-TH*3.35);g.lineTo(x+TW*.2,y-TH*2.5);g.lineTo(x-TW*.2,y-TH*2.5);g.closePath();g.fill();
  g.fillStyle='#fff6d6';g.fillRect(x-TW*.08,y-TH*3.3,TW*.05,TH*.7);pxs(x-TW*.2,y-TH*2.55,TW*.4,P,'#f2c66a')},
 // a pouf (Study, Penthouse, Club): a single seat
 pouf:(v='pink')=>(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),c=POUFS[v]||POUFS.pink;ell(x,y+P,TW*.32,TH*.3,'#2a103026');cyl(x,y,TW*.28,TH*.27,TH*.5,tint(c,.18),c);
  for(const a of [0,1.6,3.2,4.8])ell(x+Math.cos(a)*TW*.13,y-TH*.5+Math.sin(a)*TH*.12,TW*.025,TH*.03,tint(c,-.2));ell(x,y-TH*.5,TW*.04,TH*.04,tint(c,-.25))},
 // a round table: tea set (Study), glowing orb (Club), mug (side table), candle (Penthouse)
 roundtable:(v='tea')=>(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i+(w-1)/2,j+(d-1)/2),dark=v==='orb'||v==='candle',r=v==='side'||v==='candle'?.26:.42,h=v==='side'?TH*.75:TH*.62,top=dark?'#3a2a55':'#a8693e';
  ell(x,y,TW*r*.8,TH*r*.7,'#2a103024');pxs(x-P,y-h,P*2,h,dark?'#c9a24a':'#7a4a2a');ell(x,y,TW*.14,TH*.1,dark?'#c9a24a':'#7a4a2a');cyl(x,y-h+TH*.1,TW*r,TH*r*.9,TH*.1,tint(top,.15),tint(top,-.15));if(dark){g.strokeStyle='#ffd27a';g.lineWidth=P;g.beginPath();g.ellipse(x,y-h,TW*r,TH*r*.9,0,0,7);g.stroke()}
  const ty=y-h;if(v==='tea'){cyl(x+TW*.08,ty-P,TW*.1,TH*.08,TH*.32,'#ffffff','#f2eef0');pxs(x+TW*.17,ty-TH*.28,TW*.07,P*2,'#f2eef0');ell(x+TW*.08,ty-TH*.38,TW*.04,TH*.03,'#d9cfe8');
   cyl(x-TW*.14,ty,TW*.05,TH*.04,TH*.1,'#c98a5a','#ffffff');cyl(x-TW*.02,ty+TH*.12,TW*.05,TH*.04,TH*.1,'#c98a5a','#ffffff');kit.leafy('white')}
  if(v==='side'){cyl(x,ty,TW*.06,TH*.05,TH*.16,'#c98a5a','#ffffff');pxs(x+TW*.06,ty-TH*.12,P,TH*.08,'#ffffff')}
  if(v==='orb'||v==='candle'){const c=v==='orb'?'#fff2b8':'#ffd27a';glow(x,ty-TH*.35,TW*.6,c,.55);ell(x,ty-TH*.3,TW*.08,TH*.15,c);pxs(x-P,ty-TH*.12,P*2,TH*.12,'#c9a24a')}},
 // an armchair facing the room, with a throw and a checked pillow (Study): a single seat
 armchair:()=>(i,j,w,d,t)=>{const {TH}=room,c='#fff0d6';blk(i+.06,j+.08,.24,.84,TH*1.15,c);blk(i+.06,j+.06,.88,.2,TH*.75,c);blk(i+.28,j+.24,.66,.6,TH*.42,c);blk(i+.06,j+.78,.88,.2,TH*.75,c);
  onTop([i+.28,j+.24,.66,.6,TH*.42],.25,1,.05,.95,'#a88be8');onR([i+.06,j+.78,.88,.2,TH*.75],.1,.9,.1,.85,'#a88be8');
  const p=[i+.18,j+.3,.12,.42,TH*.95];blk(...p,'#c9a8ff',{ao:false});onR(p,.15,.85,.25,.85,'#a88be8')},
 // a tall bookcase against a wall, books facing the room (Study); "left" stands on the left wall
 bookcase:(v='right')=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.05,w-.1,d-.1,TH*3.1],on=v==='left'?onR:onL,C=['#ff9fc8','#7fd0f2','#ffe58a','#a88be8','#7be37b','#ff8f8f','#c9a8ff'];
  blk(...b,'#a8693e');on(b,.08,.92,.06,.96,'#5a3a26');for(let s=0;s<4;s++){const v0=.08+s*.235;on(b,.08,.92,v0+.2,v0+.22,'#a8693e');
   if(s===3){on(b,.18,.82,v0+.02,v0+.16,'#efe6ff');continue}let u=.12;for(let k=0;u<.86;k++){const bw=.07+((k*7+s*3)%3)*.02,bh=.12+((k*5+s)%3)*.025;on(b,u,u+bw-.01,v0+.02,v0+bh,C[(k+s*2)%C.length]);u+=bw}}
  const [x,y]=ptTop(b,.5,.5);for(const [a,len,c] of [[-2.6,.7,'#3fae5a'],[-1.6,.8,'#4fc46a'],[-.6,.7,'#3fae5a']])leaf(x,y-TH*.2,a,len*TH,TW*.06,c);
  for(let k=0;k<4;k++){const [vx,vy]=on===onR?ptR(b,.08+k*.04,.95-k*.02):ptL(b,.92-k*.04,.95-k*.02);for(let s=0;s<6+k;s++)pxs(vx+(s%2?P:0),vy+s*P*3,P*2,P*2,s%3?'#3fae5a':'#4fc46a')}},
 // a study desk with drawers, monitor, lamp and pens, its purple chair in front (Study); "left" stands on the left wall
 studydesk:(v='right')=>(i,j,w,d,t)=>{const {TH,TW,P}=room,L=v==='left',b=[i+.06,j+.06,w-.12,d-.12,TH*.8],on=L?onR:onL;blk(...b,'#f6e8cf');
  for(const [u0,u1] of [[.04,.3],[.7,.96]]){on(b,u0,u1,.06,.92,'#e8d2ad');for(const v0 of [.12,.42,.7])on(b,u0+.02,u1-.02,v0,v0+.22,'#f6e8cf'),on(b,(u0+u1)/2-.03,(u0+u1)/2+.03,v0+.09,v0+.13,'#a8693e')}
  const rug=L?[i+1,j+.2,1,d-.4]:[i+.2,j+1,w-.4,1];quad(corner(rug[0],rug[1]),corner(rug[0]+rug[2],rug[1]),corner(rug[0]+rug[2],rug[1]+rug[3]),corner(rug[0],rug[1]+rug[3]),'#ffe6b0');
  const mon=L?[i+.12,j+d/2-.38,.16,.76,TH*.75,TH*.8]:[i+w/2-.38,j+.12,.76,.16,TH*.75,TH*.8];blk(...mon.slice(0,5),'#3a3350',{lift:mon[5],ao:false});
  const scr=Math.floor(t/1800+i+j)%3;on(mon,.08,.92,.1,.9,['#5fd0f2','#7fe0ff','#59f0ff'][scr]);for(let k=0;k<3;k++)on(mon,.25+k*.18,.33+k*.18,.15,.35+k*.15,'#2f8fcf');
  const [lx,ly]=ptTop(b,L?.3:.85,L?.85:.3);glow(lx,ly-TH*.8,TW*.7,'#ffd27a',.4);pxs(lx-P,ly-TH*.55,P*2,TH*.55,'#c9a24a');g.fillStyle='#ffe9a8';g.beginPath();g.moveTo(lx-TW*.08,ly-TH*.95);g.lineTo(lx+TW*.08,ly-TH*.95);g.lineTo(lx+TW*.12,ly-TH*.5);g.lineTo(lx-TW*.12,ly-TH*.5);g.closePath();g.fill();
  const [px,py]=ptTop(b,L?.6:.15,L?.15:.6);cyl(px,py,TW*.05,TH*.04,TH*.25,'#3a3350','#4a4260');for(const [dx,c] of [[-1,'#ff9fc8'],[0,'#ffe58a'],[1,'#7fd0f2']])pxs(px+dx*P*2,py-TH*.42,P,TH*.18,c);
  const [kx,ky]=ptTop(b,L?.62:.5,L?.5:.62);ell(kx,ky,TW*.12,TH*.06,'#ffffff');
  const ch=L?iso(i+1,j+(d-1)/2):iso(i+(w-1)/2,j+1),[cx,cy]=ch;pxs(cx-P,cy-TH*.5,P*2,TH*.5,'#2a2440');ell(cx,cy,TW*.16,TH*.1,'#2a2440');cyl(cx,cy-TH*.45,TW*.2,TH*.16,TH*.14,'#c9a8ff','#a88be8');
  if(L)blk(i+1.18,j+(d-1)/2-.2,.12,.42,TH*.95,'#a88be8',{ao:false});else blk(i+(w-1)/2-.2,j+1.18,.42,.12,TH*.95,'#a88be8',{ao:false})},
 // an L-shaped lounge (curved feel, pillows) around a fire pit or a lamp table: every cushion is a seat (Penthouse, Club)
 lounge:(v='white')=>(i,j,w,d,t)=>{const {TH,TW,P}=room,S={white:['#fff4ec','#ff9fc8'],purple:['#7a4fc4','#ff9fc8']}[v]||['#fff4ec','#ff9fc8'],[c,pil]=S;
  const cx=i+w/2+.25,cy=j+d/2+.25,[rx,ry]=iso(cx-.5,cy-.5);if(v==='white'){ell(rx,ry,TW*1.05,TH*1.05,'#6b2a5a');g.strokeStyle='#ffd27a';g.lineWidth=P;g.beginPath();g.ellipse(rx,ry,TW*1.05,TH*1.05,0,0,7);g.stroke()}else{ell(rx,ry,TW*.9,TH*.9,'#4a2a7a');g.strokeStyle='#7a4fc4';g.lineWidth=P*2;g.beginPath();g.ellipse(rx,ry,TW*.7,TH*.7,0,0,7);g.stroke()}
  // the sectional itself has the couches' form (couch-art.js, owner 2026-11-03: "do the lounges too")
  if(window.BlipCouch)drawCouch(i,j,w,d,'front',{shape:'L',w,d,pal:BlipCouch.palette(c,{pillow:pil})})
  const [fx,fy]=iso(cx-.5,cy-.5);if(v==='white'){cyl(fx,fy,TW*.42,TH*.38,TH*.3,'#2f2f3a','#4a4a5a');const fl=reduced?0:Math.sin(t/120);glow(fx,fy-TH*.6,TW*1.2,'#ffb347',.45);
   for(const [dx,h,c] of [[0,.95+fl*.08,'#ffb347'],[-.1,.7,'#ff7a3a'],[.1,.75-fl*.06,'#ff7a3a'],[0,.55,'#ffe58a']]){g.fillStyle=c;g.beginPath();g.moveTo(fx+dx*TW-TW*.07,fy-TH*.3);g.quadraticCurveTo(fx+dx*TW,fy-TH*(.3+h*1.1),fx+dx*TW+TW*.07,fy-TH*.3);g.fill()}}
  else kit.roundtable('orb')(cx-.5,cy-.5,1,1,t)},
 // a clear egg chair with a cushion (Penthouse): a single seat
 eggchair:()=>(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+P,TW*.34,TH*.3,'#2a103026');pxs(x-P,y-TH*.4,P*2,TH*.4,'#c9d3e6');g.globalAlpha=.85;ell(x,y-TH*1,TW*.38,TH*.95,'#7fd8ff');g.globalAlpha=1;
  ell(x+TW*.05,y-TH*.9,TW*.26,TH*.62,'#bff3ff');ell(x+TW*.05,y-TH*.72,TW*.2,TH*.16,'#ffffff');g.strokeStyle='#e6fdff';g.lineWidth=P;g.beginPath();g.ellipse(x,y-TH*1,TW*.38,TH*.95,0,0,7);g.stroke();pxs(x-TW*.22,y-TH*1.6,P*2,TH*.4,'#ffffffaa')},
 // a curtained day bed under a canopy with a lantern (Penthouse): two lying spots
 cabana:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,base=[i+.08,j+.08,w-.16,d-.16,TH*.5];blk(...base,'#a8693e');onTop(base,.05,.95,.05,.95,'#fff4ec');
  for(const [a,b] of [[.3,.25],[.62,.25]]){const [x,y]=ptTop(base,a,b);ell(x,y-TH*.15,TW*.16,TH*.12,'#ff9fc8')}onTop(base,.2,.95,.55,.85,'#ff9fc8');
  for(const [a,b] of [[i+.1,j+.1],[i+w-.1,j+.1],[i+.1,j+d-.1],[i+w-.1,j+d-.1]]){const [x,y]=corner(a,b);pxs(x-P,y-TH*2.5,P*2,TH*2.5,'#c98a4a')}
  quad(...[[i+.1,j+.1],[i+w-.1,j+.1],[i+w-.1,j+d-.1],[i+.1,j+d-.1]].map(([a,b])=>{const [x,y]=corner(a,b);return [x,y-TH*2.5]}),'#fff4ecdd');
  g.globalAlpha=.7;for(const [a0,b0,a1,b1] of [[i+.1,j+d-.1,i+.45,j+d-.1],[i+w-.1,j+.1,i+w-.1,j+.45]]){const A=corner(a0,b0),B=corner(a1,b1);quad(A,B,[B[0],B[1]-TH*2.4],[A[0],A[1]-TH*2.4],'#fff4ec')}g.globalAlpha=1;
  const [lx,ly]=corner(i+w-.1,j+d-.1);glow(lx,ly-TH*1.9,TW*.5,'#ffd27a',.5);pxs(lx-P*1.5,ly-TH*2.1,P*3,TH*.35,'#ffd27a')},
 // an aquarium along the back wall (Penthouse)
 aquarium:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,st=[i+.05,j+.1,w-.1,d-.2,TH*.7];blk(...st,'#3a3350');const tk=[i+.05,j+.1,w-.1,d-.2,TH*1.25,TH*.7];blk(...tk.slice(0,5),'#5fd0f2',{lift:tk[5],ao:false});
  onL(tk,.03,.97,.05,.95,'#2fa8d8');onL(tk,.03,.97,.75,.95,'#7fe0ff');for(let k=0;k<5;k++)onL(tk,.1+k*.18,.14+k*.18,.05,.3+(k%3)*.12,k%2?'#3fae5a':'#ff8fd8');
  for(let k=0;k<3;k++){const u=((t/(3000+k*700)+k*.37)%1),[fx,fy]=ptL(tk,.08+u*.84,.35+k*.17);pxs(fx,fy,P*3,P*2,['#ffb347','#ff8fd8','#ffe58a'][k])}const top=[i,j+.05,w,d-.1,TH*.2,TH*1.95];blk(...top.slice(0,5),'#3a3350',{lift:top[5],ao:false})},
 // a bar along the left edge: counter, back shelf of bottles, lanterns and stools in front (Penthouse)
 bar:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,sh=[i,j,.3,d,TH*2.2];blk(...sh,'#3a2a20');onR(sh,.02,.98,.05,.95,'#2a1d18');onR(sh,.02,.98,.62,.66,'#c9a24a');onR(sh,.02,.98,.3,.34,'#c9a24a');
  for(let k=0;k<d*3;k++)for(const v of [.66,.34]){const [x,y]=ptR(sh,.06+k/(d*3)*.9,v);const c=['#ff8fd8','#7fd0f2','#ffe58a','#7be37b','#c9a8ff'][(k+(v>.5?0:2))%5];pxs(x,y-TH*.42,P*2,TH*.42,c);pxs(x,y-TH*.5,P*2,TH*.08,'#ffffffaa')}
  for(const u of [0,1]){const [x,y]=ptR(sh,u?.98:.02,1);glow(x,y-TH*.2,TW*.5,'#ffd27a',.5);pxs(x-P*2,y-TH*.45,P*4,TH*.45,'#ffd27a')}
  const ct=[i+1.05,j+.05,.55,d-.1,TH*1.1];blk(...ct,'#4a3020');onR(ct,0,1,.05,.85,'#3a2418');onTop(ct,0,1,0,1,'#fff4ec');const [px,py]=ptTop(ct,.5,.3);for(const [a2,len,c] of [[-2.4,.5,'#3fae5a'],[-1.5,.6,'#4fc46a'],[-.7,.5,'#3fae5a']])leaf(px,py,a2,len*TH,TW*.05,c);
  for(let k=0;k<d;k++){const [x,y]=iso(i+w,j+k);ell(x,y,TW*.13,TH*.1,'#2a103030');pxs(x-P,y-TH*.55,P*2,TH*.55,'#c9a24a');cyl(x,y-TH*.5,TW*.16,TH*.12,TH*.12,'#fff4ec','#ffd27a')}},
 // a standing stone lantern with a warm window (Hot Spring)
 stonelantern:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,a=[i+.3,j+.3,.4,.4,TH*.5];blk(...a,'#7f8695');const b=[i+.22,j+.22,.56,.56,TH*.6,TH*.5];blk(...b.slice(0,5),'#9aa1ad',{lift:b[5],ao:false});
  onL(b,.25,.75,.2,.8,'#ffd27a');onR(b,.25,.75,.2,.8,'#ffc35a');const [x,y]=ptTop(b,.5,.5);glow(x,y+TH*.3,TW*.6,'#ffd27a',.4);g.fillStyle='#6b7280';g.beginPath();g.moveTo(x-TW*.38,y+TH*.05);g.lineTo(x+TW*.38,y+TH*.05);g.lineTo(x,y-TH*.7);g.closePath();g.fill();g.fillStyle='#8a919c';g.beginPath();g.moveTo(x-TW*.38,y+TH*.05);g.lineTo(x,y-TH*.7);g.lineTo(x,y+TH*.05);g.closePath();g.fill();pxs(x-P,y-TH*.95,P*2,TH*.3,'#7f8695')},
 // flat stepping stones (Hot Spring), walkable
 stepstone:()=>(i,j)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);quad([x-TW*.32,y],[x,y-TH*.32],[x+TW*.32,y],[x,y+TH*.32],'#8f97a3');quad([x-TW*.32,y-P],[x,y-TH*.32-P],[x+TW*.32,y-P],[x,y+TH*.32-P],'#aab1bc')},
 // a wooden tea deck with a low table and teapot (Hot Spring), walkable; its cushions are separate seats
 teadeck:()=>(i,j,w,d,t)=>{const {TH}=room,b=[i,j,w,d,TH*.18];blk(...b,'#b8794a');for(let k=1;k<w*3;k++)onTop(b,k/(w*3),k/(w*3)+.01,0,1,'#9a6236');const [x,y]=iso(i+(w-1)/2,j+(d-1)/2);
  const tb=[i+(w-1)/2-.3,j+(d-1)/2-.3,.6,.6,TH*.3,TH*.18];blk(...tb.slice(0,5),'#7a4a2a',{lift:tb[5],ao:false});const [tx,ty]=ptTop(tb,.5,.5);cyl(tx,ty,room.TW*.08,TH*.07,TH*.28,'#4fae7a','#3f8f5a');for(const dx of [-.16,.16])cyl(tx+dx*room.TW,ty+TH*.1,room.TW*.04,TH*.03,TH*.1,'#d9f0dc','#4fae7a')},
 // a row of bamboo in a planter (Hot Spring)
 bamboofence:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.1,w-.1,d-.2,TH*.35];blk(...b,'#9a6236');const n=Math.max(w,d)*4;for(let k=0;k<n;k++){const [x,y]=d>w?ptTop(b,.5,(k+.5)/n):ptTop(b,(k+.5)/n,.5),h=TH*(1.6+(k%3)*.25);
  pxs(x-P,y-h,P*2.5,h,k%2?'#5fbf4a':'#4fae3a');for(let s=1;s<4;s++)pxs(x-P,y-h*s/4,P*2.5,P,'#2f7f2a')}},
 // a pink blossom bush (Hot Spring)
 blossom:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);for(const [dx,dy,r] of [[-.12,.3,.2],[.12,.35,.2],[0,.55,.22]])ell(x+dx*TW,y-dy*TH*1.4,TW*r,TH*r*1.2,'#3fae5a');
  for(let k=0;k<7;k++){const a=k*.9,rr2=.15+(k%3)*.05;const fx=x+Math.cos(a)*TW*rr2,fy=y-TH*.7+Math.sin(a)*TH*rr2;for(const [ox,oy] of [[0,-1],[1,0],[0,1],[-1,0]])pxs(fx+ox*P,fy+oy*P,P*1.5,P*1.5,'#ffb3cf');pxs(fx,fy,P,P,'#ffe58a')}},
 // a vanity with stools along the left wall (Hot Spring)
 vanity:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.05,.55,d-.1,TH*.75];blk(...b,'#b8794a');onR(b,.02,.98,.1,.9,'#a8693e');for(let k=0;k<d;k++){const [x,y]=ptTop(b,.5,(k+.5)/d);pxs(x-P,y-TH*.3,P*2,TH*.3,'#ffffff');pxs(x+P*2,y-TH*.2,P*2,TH*.2,'#d9cfe8')}
  for(let k=0;k<d;k++){const [x,y]=iso(i+1,j+k);ell(x,y,TW*.14,TH*.1,'#2a103024');cyl(x,y,TW*.18,TH*.14,TH*.42,'#ffd27a','#e8a84a')}},
 // a cabinet of rolled towels (Hot Spring)
 towelshelf:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.08,j+.08,w-.16,d-.16,TH*1.9];blk(...b,'#b8794a');for(const [u0,v0,c] of [[.08,.55,'#ffb3cf'],[.52,.55,'#bfe9ff'],[.08,.12,'#ffb3cf'],[.52,.12,'#d9cfe8']]){onR(b,u0,u0+.4,v0,v0+.36,'#7a4a2a');for(let k=0;k<3;k++)onR(b,u0+.04+k*.12,u0+.14+k*.12,v0+.04,v0+.3,c)}
  const [x,y]=ptTop(b,.5,.5);for(const [a,len,c] of [[-2.4,.6,'#3fae5a'],[-1.5,.7,'#4fc46a'],[-.7,.6,'#3fae5a']])leaf(x,y,a,len*TH,TW*.06,c)},
 // a park bench, wooden slats on iron legs (Plaza): seats along it
 parkbench:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,along=w>=d;legs(i,j,w,d,TH*.4,'#2f2a3a');const s=[i+.1,j+.1,w-.2,d-.2,TH*.12,TH*.38];blk(...s.slice(0,5),'#c98a4a',{lift:s[5],ao:false});for(let k=1;k<4;k++)onTop(s,along?0:k/4,along?1:k/4+.02,along?k/4:0,along?k/4+.02:1,'#a8693e');
  const back=along?[i+.1,j+.05,w-.2,.12,TH*.5,TH*.62]:[i+.05,j+.1,.12,d-.2,TH*.5,TH*.62];blk(...back.slice(0,5),'#c98a4a',{lift:back[5],ao:false});for(const u of [.1,.9]){const [x,y]=along?corner(i+.1+u*(w-.2),j+.1):corner(i+.1,j+.1+u*(d-.2));pxs(x-P,y-TH*1.05,P*2,TH*.55,'#2f2a3a')}},
 // a black lamp post with a warm lantern (Plaza); bunting strings run between their tops
 lamppost:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.3,j+.3,.4,.4,TH*.45];blk(...b,'#e8e0d6');const [x,y]=ptTop(b,.5,.5);pxs(x-P,y-TH*3,P*2,TH*3,'#2f2a3a');glow(x,y-TH*3.4,TW*.8,'#ffd27a',.45);
  pxs(x-TW*.1,y-TH*3.7,TW*.2,TH*.6,'#2f2a3a');pxs(x-TW*.07,y-TH*3.6,TW*.14,TH*.42,'#ffe58a');pxs(x-TW*.12,y-TH*3.8,TW*.24,P*2,'#2f2a3a')},
 // a tree in a stone planter with flowers (Plaza)
 treeplanter:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.05,w-.1,d-.1,TH*.6];blk(...b,'#ece4da');onTop(b,.06,.94,.06,.94,'#3fae5a');const [x,y]=ptTop(b,.5,.5),sw=reduced?0:Math.sin(t/1800+i)*TW*.02;
  pxs(x-P*1.5,y-TH*2.2,P*3,TH*2.2,'#8a5a3a');for(const [dx,dy,r,c] of [[0,3,.62,'#3f9f4f'],[-.35,2.7,.42,'#4fb35a'],[.35,2.75,.42,'#4fb35a'],[0,3.4,.45,'#5fcf6f'],[-.15,3.2,.25,'#7be37b']])ell(x+dx*TW+sw,y-dy*TH,TW*r,TH*r*1.45,c);
  for(let k=0;k<9;k++){const h=Math.abs(Math.sin(k*9.1+i));pxs(x+(h*2-1)*TW*.45+sw,y-TH*(2.5+(h*7%1)*1.4),P*2,P*2,k%2?'#ffe58a':'#fff6d6')}
  for(let k=0;k<6;k++){const [fx,fy]=ptTop(b,.15+(k%3)*.35,k<3?.18:.82);pxs(fx,fy-TH*.2,P*2,P*2,k%2?'#ffffff':'#ff9fc8')}},
 // a bistro table with a flower vase and two chairs (Plaza)
 bistro:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);for(const [a,b] of [[-.32,0],[0,-.32]]){const [cx,cy]=iso(i+a,j+b);legs(i+a-.12,j+b-.12,.24,.24,TH*.4,'#5a3a26');blk(i+a-.14,j+b-.14,.28,.28,TH*.08,'#a8693e',{lift:TH*.4,ao:false});
   blk(i+a-.14,j+b-.14,a?.06:.28,a?.28:.06,TH*.5,'#a8693e',{lift:TH*.45,ao:false})}
  pxs(x-P,y-TH*.75,P*2,TH*.75,'#3a3350');cyl(x,y-TH*.7,TW*.24,TH*.2,TH*.08,'#a8693e','#7a4a2a');cyl(x,y-TH*.78,TW*.05,TH*.04,TH*.2,'#ffffff','#e8e0f0');for(const [dx,c] of [[-1,'#ff9fc8'],[1,'#ffe58a'],[0,'#ffffff']])pxs(x+dx*P*2,y-TH*1.15,P*2,P*2,c)},
 // a notice board with a little roof and pinned notes (Plaza)
 noticeboard:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.1,j+.35,w-.2,.3,TH*1.9,TH*.3];legs(i+.1,j+.35,w-.2,.3,TH*.3,'#7a4a2a');blk(...b.slice(0,5),'#a8693e',{lift:b[5],ao:false});onL(b,.08,.92,.1,.85,'#c98a4a');
  for(const [u,v,c] of [[.15,.45,'#ffe6f2'],[.45,.5,'#e6ffe8'],[.7,.4,'#fffbe0']])onL(b,u,u+.2,v,v+.32,c);onL(b,.2,.28,.55,.65,'#ff8fa8');onL(b,.5,.6,.55,.68,'#3fae5a');
  const roof=[i,j+.25,w,.5,TH*.18,TH*2.2];blk(...roof.slice(0,5),'#3f8f6a',{lift:roof[5],ao:false})},
 // velvet rope between gold posts (Club)
 rope:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,n=Math.max(w,d),pts=[];for(let k=0;k<=n;k++){const [x,y]=w>=d?corner(i+k,j+.5):corner(i+.5,j+k);pts.push([x,y]);ell(x,y,TW*.1,TH*.07,'#c9a24a');pxs(x-P,y-TH*1.3,P*2,TH*1.3,'#c9a24a');glow(x,y-TH*1.45,TW*.3,'#ffe58a',.5);ell(x,y-TH*1.45,TW*.07,TH*.12,'#fff2b8')}
  g.strokeStyle='#c4285a';g.lineWidth=P*2;for(let k=0;k<n;k++){const [a,b]=[pts[k],pts[k+1]];g.beginPath();g.moveTo(a[0],a[1]-TH*1.1);g.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2-TH*.55,b[0],b[1]-TH*1.1);g.stroke()}},
 // a flat rug: rectangle with a gold border (Penthouse) or round with stars (Study)
 rug:(v='round')=>(i,j,w,d,t)=>{const {TH,TW,P}=room;if(v==='rect'){const C=[corner(i,j),corner(i+w,j),corner(i+w,j+d),corner(i,j+d)];quad(...C,'#6b2a5a');g.strokeStyle='#ffd27a';g.lineWidth=P;g.beginPath();C.forEach((c,k)=>k?g.lineTo(...c):g.moveTo(...c));g.closePath();g.stroke();return}
  const [x,y]=iso(i+(w-1)/2,j+(d-1)/2),rx=TW*w*.5,ry=TH*d*.5;ell(x,y,rx,ry,v==='lilac'?'#c9a8f0':'#c9a8f0');ell(x,y,rx*.86,ry*.86,'#b894ea');g.strokeStyle='#e9dcff';g.lineWidth=P;g.beginPath();g.ellipse(x,y,rx*.92,ry*.92,0,0,7);g.stroke();
  for(let k=0;k<8;k++){const a=k*Math.PI/4,sx2=x+Math.cos(a)*rx*.62,sy=y+Math.sin(a)*ry*.62;pxs(sx2-P,sy,P*3,P,'#f2e8ff');pxs(sx2,sy-P,P,P*3,'#f2e8ff')}}};
const kinds={leafy:['white','wood','stone','purple','terra'],flowerbox:['stone','hedge','wood'],pouf:Object.keys(POUFS),roundtable:['tea','orb','side','candle'],bookcase:['left','right'],studydesk:['left','right'],lounge:['white','purple'],rug:['round','rect']};
for(const [k,f] of Object.entries(kit)){FURNI[k]=f();for(const v of kinds[k]||[])FURNI[k+':'+v]=f(v)}
// lounge seats: the back row and the left column of its footprint (the corner is in both)
function loungeCells(i,j,w,d){const out=[];for(let a=0;a<w;a++)out.push([i+a,j,a?'back':'corner']);for(let b=1;b<d;b++)out.push([i,j+b,'left']);return out}

// Walls, floors and the island under each rebuilt room
function drawStringLights(lp,wp,t,wall){const {P}=room,pts=[];for(let k=0;k<=8;k++)pts.push(lp(.08+k*.11,wall*(.86-(k%2)*.07)));for(let k=1;k<=4;k++)pts.push(wp(k*.09,wall*(.86-(k%2)*.07)));
 g.strokeStyle='#3a2a20';g.lineWidth=P;g.beginPath();pts.forEach((p,k)=>{if(!k)g.moveTo(...p);else{const q=pts[k-1];g.quadraticCurveTo((p[0]+q[0])/2,(p[1]+q[1])/2+room.TH*.25,p[0],p[1])}});g.stroke();
 pts.forEach(([x,y],k)=>{const on=reduced||Math.sin(t/700+k*1.3)>-.7;glow(x,y+P*3,room.TW*.35,'#ffd27a',on?.45:.2);pxs(x-P,y+P,P*3,P*4,on?'#ffe9a8':'#e8c87a')})}
// Something flat on a wall (a frame, clock, lantern or sign), drawn upright and then sheared onto that wall's slope so
// its edges follow the wall like the windows do (owner, 2026-10-28: "wall photos or windows arent in the right perspective").
function onWall(fn,u,h,draw){const A=fn(u,h),B=fn(u+.01,h),k=(B[1]-A[1])/(B[0]-A[0]);g.save();g.translate(A[0],A[1]);g.transform(1,k,0,1,0,0);g.translate(-A[0],-A[1]);try{draw(A)}finally{g.restore()}}
function wallFrame(at,w,h,frame,fill,draw){const [x,y]=at;pxs(x-w/2-room.P,y-h-room.P,w+room.P*2,h+room.P*2,frame);pxs(x-w/2,y-h,w,h,fill);if(draw)draw(x,y,w,h)}
function drawStudyWalls(wp,lp,t){const {P,wall,TW}=room;
 onWall(lp,.3,wall*.38,p=>wallFrame(p,TW*.55,wall*.36,'#7a4a2a','#d9b88a',(x,y,w,h)=>{pxs(x-w*.35,y-h*.8,w*.3,h*.4,'#ffe6f2');pxs(x+w*.05,y-h*.85,w*.3,h*.45,'#e6f4ff');pxs(x-w*.25,y-h*.7,P*2,P*2,'#ff8fa8')}));
 onWall(lp,.62,wall*.45,p=>wallFrame(p,TW*.4,wall*.45,'#a88be8','#3a2a7a',(x,y,w,h)=>{ell(x,y-h*.5,w*.2,w*.2,'#ffe58a');ell(x+w*.1,y-h*.55,w*.18,w*.18,'#3a2a7a');for(let k=0;k<4;k++)pxs(x-w*.35+k*w*.2,y-h*(.2+(k%2)*.55),P,P,'#ffffff')}));
 onWall(wp,.4,wall*.42,p=>wallFrame(p,TW*.6,wall*.38,'#7a4a2a','#d9b88a',(x,y,w,h)=>{pxs(x-w*.38,y-h*.85,w*.3,h*.45,'#e6f4ff');pxs(x-w*.02,y-h*.8,w*.32,h*.5,'#fffbe0');pxs(x+w*.1,y-h*.65,P*2,P*2,'#ffd27a')}));
 onWall(wp,.6,wall*.55,p=>wallFrame(p,TW*.3,wall*.42,'#5a3d8a','#f2eef0',(x,y,w,h)=>{for(const [a,len] of [[-1.2,.6],[-1.9,.6],[-1.55,.8]])leaf(x,y-h*.2,a,len*h,w*.08,'#4fae7a')}));
 onWall(wp,.75,wall*.68,([cx,cy])=>{ell(cx,cy,TW*.26,TW*.26,'#8a5a3a');ell(cx,cy,TW*.21,TW*.21,'#fff8ec');const tm=new Date(),hr=(tm.getHours()%12+tm.getMinutes()/60)/12*Math.PI*2,mn=tm.getMinutes()/60*Math.PI*2;
 g.strokeStyle='#3a2a20';g.lineWidth=P;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.sin(hr)*TW*.1,cy-Math.cos(hr)*TW*.1);g.moveTo(cx,cy);g.lineTo(cx+Math.sin(mn)*TW*.16,cy-Math.cos(mn)*TW*.16);g.stroke()});
 onWall(wp,.9,wall*.42,p=>wallFrame(p,TW*.45,wall*.36,'#7a4a2a','#d9b88a',(x,y,w,h)=>{pxs(x-w*.35,y-h*.8,w*.3,h*.4,'#ffe6f2');pxs(x+w*.05,y-h*.85,w*.32,h*.5,'#e6f4ff')}));
 drawStringLights(lp,wp,t,wall)}
function drawSpringWalls(wp,lp,t){const {P,wall,TW}=room;for(let k=0;k<30;k++){const u=k/30;g.globalAlpha=.25;const A=lp(u,0),B=lp(u,wall);pxs(A[0],B[1],P,A[1]-B[1],'#5a2a18');const C=wp(u,0),D=wp(u,wall);pxs(C[0],D[1],P,C[1]-D[1],'#5a2a18');g.globalAlpha=1}
 const shoji=(fn,u0,u1)=>{quad(fn(u0,wall*.08),fn(u1,wall*.08),fn(u1,wall*.86),fn(u0,wall*.86),'#7a4a2a');quad(fn(u0+.01,wall*.12),fn(u1-.01,wall*.12),fn(u1-.01,wall*.82),fn(u0+.01,wall*.82),'#fff4dc');
  for(let a=1;a<3;a++){const u=u0+(u1-u0)*a/3;quad(fn(u-.003,wall*.12),fn(u+.003,wall*.12),fn(u+.003,wall*.82),fn(u-.003,wall*.82),'#b8794a')}for(let b=1;b<4;b++){const h=wall*(.12+.7*b/4);quad(fn(u0,h),fn(u1,h),fn(u1,h+P),fn(u0,h+P),'#b8794a')}};
 shoji(wp,.62,.78);shoji(wp,.82,.96);shoji(lp,.3,.44);
 for(const [fn,u] of [[lp,.18],[lp,.62],[wp,.28]]){const [x,y]=fn(u,wall*.62);glow(x,y,TW*.6,'#ffd27a',.45);onWall(fn,u,wall*.62,()=>{pxs(x-TW*.08,y-TW*.14,TW*.16,TW*.22,'#3a2a20');pxs(x-TW*.06,y-TW*.11,TW*.12,TW*.16,'#ffe58a')})}}
function drawClubExtras(wp,lp,t){const {P,wall,TW,TH}=room,b=clubBeat(performance.now());
 for(const [fn,u,c] of [[lp,.1,'#ff5fd2'],[lp,.18,'#59f0ff'],[lp,.55,'#ffe58a'],[lp,.63,'#ff5fd2'],[wp,.12,'#59f0ff'],[wp,.9,'#ff5fd2'],[wp,.96,'#59f0ff']]){const A=fn(u,wall*.18),B=fn(u,wall*.8);g.save();g.shadowColor=c;g.shadowBlur=8;pxs(A[0]-P,B[1],P*2,A[1]-B[1],c);g.restore()}
 for(const [fn,u] of [[lp,.36],[wp,.04]])onWall(fn,u,wall*.55,([x,y])=>{ell(x,y,TW*.2,TW*.2,'#120a24');ell(x,y,TW*.18,TW*.18,'#1e1433');ell(x,y,TW*.07,TW*.07,'#ff5fd2');ell(x,y,P,P,'#120a24')})}
function drawClubCeiling(t){const {TW,TH,P,wall}=room,b=clubBeat(performance.now()),[bx,by0]=iso(4.5,2),by=by0-wall*1.05;if(!theme.noDisco){g.strokeStyle='#c9a8ff';g.lineWidth=P;g.beginPath();g.moveTo(bx,by-wall*.6);g.lineTo(bx,by-TW*.3);g.stroke()}
 for(const [sx2,c,sway] of [[-1.6,'#ff5fd2',1],[1.6,'#ffe58a',-1]]){const [lx,ly]=iso(4.5+sx2,0),hx=lx,hy=ly-wall*.95,a=reduced?0:Math.sin(t/900*sway+b)*.5,[fx,fy]=iso(4.5+Math.sin(a)*1.5,4.5+Math.cos(a)*1.2);
  g.globalAlpha=.16;g.fillStyle=c;g.beginPath();g.moveTo(hx,hy);g.lineTo(fx-TW*.7,fy);g.lineTo(fx+TW*.7,fy);g.closePath();g.fill();g.globalAlpha=1;pxs(hx-P*3,hy-P*2,P*6,P*4,'#2a2440');ell(hx,hy+P*2,P*2,P*2,c)}
 if(theme.noDisco)return; /* owner: no disco ball (the spotlights stay) */
 const r=TW*.32,spin=reduced?0:t/700;ell(bx,by,r,r,'#9a8cd8');for(let a=0;a<6;a++)for(let c=0;c<5;c++){const ang=spin+a*1.05,lat=(c-2)/2.5,px2=bx+Math.sin(ang)*r*Math.cos(lat*1.2)*.9,py=by+lat*r*.85;if(Math.cos(ang)<0)continue;pxs(px2-P,py-P,P*2,P*2,(a+c+Math.floor(b))%3?'#e6e0ff':'#ffffff')}
 glow(bx,by,r*2.4,'#c9a8ff',.25)}
// the floating island's edge: grass with hanging vines and little star lights (Study)
function drawVines(L,B,R,t){const {P,TH,TW}=room,edge=(A,C,n)=>{for(let k=0;k<n;k++){const u=(k+.5)/n,x=lerp(A[0],C[0],u),y=lerp(A[1],C[1],u);pxs(x-P*2,y-P,P*4,P*3,k%2?'#3fae5a':'#4fc46a');
  if(k%3===1){const len=TH*(1+((k*7)%5)*.4);for(let s=0;s<len/P/2;s++)pxs(x+(s%2?P:0),y+TH*.5+s*P*2,P*2,P*2,s%2?'#3fae5a':'#4fc46a');const on=reduced||Math.sin(t/600+k)>-.5;glow(x,y+TH*.6+len,TW*.25,'#ffe58a',on?.55:.25);pxs(x-P,y+TH*.5+len,P*3,P*3,'#ffe58a')}}};
 edge(L,B,26);edge(B,R,26)}
// the hot spring's bamboo spout pouring into the pool
FURNI.spout=(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);blk(i+.3,j+.3,.4,.4,TH*1.6,'#5fbf4a');for(let s=1;s<4;s++)onL([i+.3,j+.3,.4,.4,TH*1.6],0,1,s/4,s/4+.05,'#2f7f2a');
 const [ex,ey]=iso(i-.75,j+.1);g.strokeStyle='#4fae3a';g.lineWidth=P*3;g.beginPath();g.moveTo(x,y-TH*1.4);g.lineTo(ex,ey-TH*1.1);g.stroke();
 g.globalAlpha=.85;pxs(ex-P,ey-TH*1.1,P*2,TH*1.25,'#bff3ff');g.globalAlpha=1;const r=reduced?.5:(t/600)%1;g.strokeStyle='#e6fdff';g.lineWidth=P;for(const k of [r,(r+.5)%1]){g.globalAlpha=1-k;g.beginPath();g.ellipse(ex,ey+TH*.15,TW*.1+k*TW*.25,TH*.06+k*TH*.15,0,0,7);g.stroke()}g.globalAlpha=1};
// the Plaza fountain: a four-lobed stone basin, a two-tier bowl with arcing water, flower boxes at the corners
FURNI.fountain=(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i+.5,j+.5);for(const [a,b] of [[-.6,0],[.6,0],[0,-.6],[0,.6]]){const [lx,ly]=[x+(a-b)*TW*.5,y+(a+b)*TH*.5];ell(lx,ly,TW*.74,TH*.74,'#d9cfc4');ell(lx,ly-TH*.3,TW*.74,TH*.74,'#efe8de')}
 for(const [a,b] of [[-.6,0],[.6,0],[0,-.6],[0,.6]]){const [lx,ly]=[x+(a-b)*TW*.5,y+(a+b)*TH*.5];ell(lx,ly-TH*.3,TW*.6,TH*.6,'#7fd8f0')}ell(x,y-TH*.3,TW*.65,TH*.65,'#7fd8f0');
 const ph=reduced?0:t/500;for(let k=0;k<10;k++){const a=k*.63+ph*.2;g.globalAlpha=.6;pxs(x+Math.cos(a)*TW*.55,y-TH*.3+Math.sin(a)*TH*.45,P*2,P,'#ffffff')}g.globalAlpha=1;
 cyl(x,y-TH*.3,TW*.12,TH*.1,TH*1.1,'#efe8de','#d9cfc4');cyl(x,y-TH*1.3,TW*.38,TH*.3,TH*.18,'#bff3f6','#efe8de');cyl(x,y-TH*1.5,TW*.06,TH*.05,TH*.6,'#efe8de','#d9cfc4');cyl(x,y-TH*2.1,TW*.18,TH*.14,TH*.12,'#bff3f6','#efe8de');
 g.strokeStyle='#bff3ff';g.lineWidth=P;for(let k=0;k<6;k++){const a=k*Math.PI/3+(reduced?0:t/1500),ex=x+Math.cos(a)*TW*.42,ey=y-TH*1.3+Math.sin(a)*TH*.3;g.globalAlpha=.8;g.beginPath();g.moveTo(x,y-TH*2.3);g.quadraticCurveTo(x+Math.cos(a)*TW*.25,y-TH*2.7,ex,ey);g.stroke()}g.globalAlpha=1;
 for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])kit.flowerbox('stone')(i+.5+a*1.05-.22,j+.5+b*1.05-.22,.44,.44,t)};
// bunting strung between the Plaza's lamp posts
function drawBunting(chain,t){const {TH,TW,P}=room,top=([a,b])=>{const [x,y]=iso(a,b);return [x,y-TH*4.05]},C=roomKey==='plaza'&&spookyNow()?['#ff8a2a','#3a2560','#a85cf2','#7be37b']:['#ff9fc8','#7fd8a0','#ffd9a8','#ffe58a','#a8e0ff'];
 for(let k=0;k+1<chain.length;k++){const A=top(chain[k]),B=top(chain[k+1]),sag=TH*.9;g.strokeStyle='#6b4a3a';g.lineWidth=P;g.beginPath();g.moveTo(...A);g.quadraticCurveTo((A[0]+B[0])/2,(A[1]+B[1])/2+sag*2,B[0],B[1]);g.stroke();
  const n=7;for(let s=1;s<n;s++){const u=s/n,x=(1-u)*(1-u)*A[0]+2*u*(1-u)*(A[0]+B[0])/2+u*u*B[0],y=(1-u)*(1-u)*A[1]+2*u*(1-u)*((A[1]+B[1])/2+sag*2)+u*u*B[1],sw=reduced?0:Math.sin(t/700+s+k)*P;
   g.fillStyle=C[(s+k)%C.length];g.beginPath();g.moveTo(x-TW*.07,y);g.lineTo(x+TW*.07,y);g.lineTo(x+sw,y+TH*.45);g.closePath();g.fill()}}}

// The rebuilt rooms (owner's reference art, 2026-10-28). Positions are tiles on the 10x10 floor: i runs along the right
// wall, j along the left wall, (0,0) is the back corner.
Object.assign(ROOMS.study,{wallH:2.1,floor:['#e9def8','#dfd2f4'],line:'#cdbcea',walls:['#efe6fb','#f6f0ff'],trim:'#7a4a8a',studyWalls:true,base:'vines',slab:['#b79ad8','#cdb4e8'],
 furni:[['leafy:white',0,0,1,1],['studydesk:left',0,3,1,3],['bookcase:left',0,8,1,1],['studydesk:right',2,0,3,1],['studydesk:right',6,0,3,1],['bookcase:right',9,0,1,1],
  ['rug:round',2,7,2,2,-1],['armchair',2,7,1,1],['floorlamp',1,6,1,1],['roundtable:side',1,8,1,1],['rug:round',4,4,3,3,-1],['roundtable:tea',5,5,1,1],['pouf:pink',4,5,1,1],['pouf:cream',5,6,1,1],['pouf:lilac',6,5,1,1],
  ['leafy:wood',8,8,1,1],['leafy:white',8,4,1,1]]});
Object.assign(ROOMS.rooftop,{floor:['#3a3354','#332d4c'],line:'#4a4270',rug:null,counterFront:[[2,1],[2,2],[2,3],[2,4]],barista:[.62,2.5],pool:{i0:5,j0:6,i1:8,j1:7},slab:['#241c3c','#2e2450'],
 furni:[['leafy:white',1,0,1,1],['bar',0,1,2,4],['aquarium',2,0,2,1],['bigscreen',4,0,4,1],['leafy:white',8,0,1,1],['cabana',8,1,2,2],['palm',0,0,1,1],
  ['rug:rect',4,3,3,2,-1],['eggchair',4,3,1,1],['roundtable:candle',5,3,1,1],['eggchair',6,3,1,1],['lounge:white',1,6,3,3],['pouf:pink',4,7,1,1],['pouf:pink',3,9,1,1],
  ['lappool',5,6,4,2,-1],['lounger',9,4,1,2],['palm',9,6,1,1],['lounger',6,8,1,2],['lounger',8,8,1,2],['palm',0,9,1,1]]});
Object.assign(ROOMS.club,{wallH:1.9,floor:['#2a1f45','#251b3e'],line:'#3a2d5e',walls:['#2a1a4a','#33205a'],trim:'#ff5fd2',
 furni:[['djbooth',3,0,4,2],['speaker',2,0,1,1],['speaker',7,0,1,1],['dancefloor',3,3,4,4,-1],['palm',0,1,1,1],['palm',9,2,1,1],['lounge:purple',0,6,2,2],['pouf:hot',2,7,1,1],
  ['lounge:purple',7,6,2,2],['pouf:hot',6,8,1,1],['palm',6,9,1,1],['palm',9,9,1,1]]});
Object.assign(ROOMS.spring,{wallH:1.9,floor:['#f2dcb0','#ead2a2'],line:'#dcc08e',walls:['#a8653a','#b8754a'],trim:'#6b3a1e',slab:['#8a5a9a','#a87ab8'],
 furni:[['spring',2,2,5,4,-1],['leafy:wood',0,0,1,1],['towelshelf',0,1,1,2],['vanity',0,5,2,3],['bamboo',2,0,1,1],['stonelantern',6,0,1,1],['bamboo',7,0,1,1],['spout',7,2,1,1],
  ['blossom',7,4,1,1],['blossom',6,6,1,1],['bamboofence',9,2,1,3],['teadeck',7,6,3,3,-1],['cushion',8,6,1,1],['cushion',8,8,1,1],['stonelantern',3,0,1,1],
  ['stepstone',1,9,1,1,-1],['stepstone',2,8,1,1,-1],['stepstone',3,7,1,1,-1],['stepstone',4,8,1,1,-1],['leafy:stone',0,9,1,1],['leafy:stone',9,0,1,1]]});
Object.assign(ROOMS.plaza,{floor:['#fff2e2','#e6f4e2'],line:'#e8dccb',slab:['#d98ab8','#e8a8cc'],bunting:[[1,1],[4,0],[8,1]],
 tileOf:(i,j)=>{const r=Math.hypot(i-4.5,j-4.5);return r>1.7&&r<2.7?((i+j)%2?'#ffd9c4':'#ffe6d6'):(i+j)%2?'#e6f4e2':'#fff2e2'},
 furni:[['fountain',4,4,2,2],['lamppost',1,1,1,1],['lamppost',4,0,1,1],['lamppost',8,1,1,1],['lamppost',1,7,1,1],['lamppost',9,8,1,1],['parkbench',2,0,2,1],['noticeboard',5,0,2,1],
  ['treeplanter',0,3,1,1],['treeplanter',9,3,1,1],['bistro',1,5,1,1],['bistro',8,5,1,1],['parkbench',2,7,2,1],['parkbench',6,7,2,1],
  ['flowerbox:hedge',0,8,1,2],['flowerbox:hedge',2,9,2,1],['flowerbox:hedge',6,9,2,1],['flowerbox:hedge',9,6,1,2]]});

// ---- Room kit, round 2 (owner's notes, 2026-10-28): the Arcade and the Café get their own detailed pieces, café chairs
// that face their tables (the Plaza's bistro chairs looked broken), a bigger Plaza fountain and notice board, and lights
// strung over the Penthouse. All original pixel art.
const ARC={pink:'#ff5fd2',cyan:'#33f5ff',yellow:'#ffe58a',purple:'#a78bfa',green:'#7be37b',orange:'#ffa45f'};
// Each Arcade cabinet's screen shows its own game as a tiny pixel icon (after Codex's marquee reference, Art-Refs/arcade-marquees),
// so the machine tells you what it plays: pink Flappy Blip, cyan Whack-a-Blip, yellow Duck Drift, purple Latte Drop, green Bloom Ball
function cabScreen(v,b,t){const X=(x0,x1,y0,y1,c)=>onL(b,.15+.7*x0,.15+.7*x1,.43+.34*y0,.43+.34*y1,c),ph=reduced?0:t;
 if(v==='pink'){const cy=reduced?.5:.45+Math.sin(ph/420)*.12;X(.02,1,.02,1,'#17122e');X(.19,.4,cy,cy+.16,'#ffa6d6');X(.26,.34,cy-.07,cy,'#a5d677');for(const x of [.58,.9]){X(x,x+.12,.03,.28,'#7c6c8a');X(x,x+.12,.68,1,'#7c6c8a');X(x-.02,x+.14,.26,.31,'#b3aaac');X(x-.02,x+.14,.66,.71,'#b3aaac')}}
 else if(v==='cyan'){for(const x of [.06,.38,.7])X(x,x+.26,.04,.2,'#6a4326');const up=reduced?.6:Math.max(0,Math.sin(ph/500));X(.43,.65,.2,.2+.4*up,'#d9b8f5');if(up>.2){X(.48,.52,.38*up+.2,.42*up+.2,'#3b2a5c');X(.57,.61,.38*up+.2,.42*up+.2,'#3b2a5c')}X(.76,.94,.6,.9,'#ff8fd8');X(.8,.84,.3,.6,'#c98a5a')}
 else if(v==='yellow'){X(0,1,.02,.46,'#4a90d8');for(let k=0;k<3;k++){const o=reduced?0:Math.sin(ph/400+k*2)*.05;X(.08+k*.3+o,.28+k*.3+o,.28,.3,'#bff3ff')}X(.34,.64,.38,.6,'#ffd23f');X(.5,.72,.52,.82,'#ffd23f');X(.72,.84,.6,.68,'#ff8a2a');X(.6,.64,.7,.76,'#3b2a5c');if(Math.floor(ph/500)%2){X(.38,.42,.7,.96,'#ffffff88');X(.54,.58,.8,1,'#ffffff88')}}
 else if(v==='purple'){X(.3,.62,.1,.6,'#ffffff');X(.62,.78,.22,.46,'#ffffff');X(.34,.58,.14,.5,'#ff8fd8');X(.4,.46,.4,.52,'#ffffff');X(.5,.56,.4,.52,'#ffffff');for(let k=0;k<4;k++)X(.04+k*.07,.09+k*.07,.7,.88,['#ff8fd8','#ffe58a','#33f5ff','#7be37b'][k])}
 else if(v==='orange'){/* Blip Tower: ledges and a hopping Blip */const hop=reduced?0:Math.abs(Math.sin(ph/380))*.16;X(.02,1,.02,1,'#24164e');X(.08,.5,.82,.9,'#fde4cf');X(.5,.92,.56,.64,'#fde4cf');X(.14,.52,.3,.38,'#fdb5e7');X(.6,.9,.08,.14,'#fdb5e7');X(.6,.78,.38-hop,.54-hop,'#fd69be');X(.67,.71,.32-hop,.38-hop,'#74d46a')}
 else{const dx=reduced?0:Math.sin(ph/700)*.12;X(.4+dx,.64+dx,.06,.16,'#e6edf7');X(.46+dx,.58+dx,.14,.22,'#bff9ff');X(.1,.26,.58,.8,'#8a7aaa');X(.04,.12,.7,.76,'#ff9a5a');X(.64,.84,.5,.7,'#8a7aaa');X(.86,.94,.56,.62,'#ff5fd2');X(.48+dx,.5+dx,.3,.56,'#33f5ff');X(.3,.42,.38,.44,'#ffe58a')}}

Object.assign(kit,{
 // an arcade cabinet against the back wall: glowing marquee, a little game on the screen, joystick and buttons
 arcadecab:(v='pink')=>(i,j,w,d,t)=>{const {TH,TW,P}=room,C=ARC[v]||ARC.pink,b=[i+.1,j+.12,.8,.68,TH*2.5];blk(...b,'#2a1d52');onR(b,.08,.92,.06,.94,tint(C,-.45));for(let k=0;k<3;k++)onR(b,.15+k*.25,.22+k*.25,.1,.9,tint(C,-.15));
  onL(b,.05,.95,.84,.97,C);const [mx,my]=ptL(b,.5,.9);glow(mx,my,TW*.6,C,.35);onL(b,.3,.7,.87,.93,'#ffffffcc');
  onL(b,.12,.88,.4,.8,'#120a24');onL(b,.15,.85,.43,.77,'#05030c');cabScreen(v,b,t);const lg=[i+.1,j+.78,.8,.22,TH*.14,TH*1.05];blk(...lg.slice(0,5),'#3a2a6e',{lift:lg[5],ao:false});const [jx,jy]=ptTop(lg,.3,.5);pxs(jx-P/2,jy-TH*.3,P,TH*.3,'#c9d3e6');ell(jx,jy-TH*.32,TW*.04,TH*.06,'#ff4f6a');
  for(const [a,c] of [[.55,'#ffe58a'],[.68,'#59f0ff'],[.81,'#ff8fd8']]){const [bx,by]=ptTop(lg,a,.5);ell(bx,by,TW*.035,TH*.04,c)}onL(b,.4,.6,.08,.3,'#1a1030');onL(b,.45,.55,.18,.22,'#ff4f6a')},
 // a claw machine: plush in a glass box, a claw that drifts back and forth
 claw:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,base=[i+.1,j+.1,.8,.8,TH*.95];blk(...base,'#ff8fd8');onL(base,.35,.65,.2,.55,'#2a1d52');onL(base,.42,.58,.32,.42,'#ffe58a');onR(base,.1,.9,.75,.85,'#ffffff88');
  const C=['#ffe58a','#7fd0f2','#a78bfa','#7be37b','#ff9fc8'];for(let k=0;k<5;k++){const [x,y]=ptTop(base,.25+(k%3)*.25,.3+Math.floor(k/3)*.35);ell(x,y-TH*.15,TW*.11,TH*.15,C[k]);pxs(x-P*2,y-TH*.2,P,P,'#2a1d52');pxs(x+P,y-TH*.2,P,P,'#2a1d52')}
  const top=[i+.1,j+.1,.8,.8,TH*.3,TH*2.35],u=reduced?.5:(Math.sin(t/1100)+1)/2,[cx,cy]=ptTop([i+.1,j+.1,.8,.8,TH*2.35],.2+u*.6,.5);g.strokeStyle='#c9d3e6';g.lineWidth=P;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx,cy+TH*.55);g.stroke();
  for(const s of [-1,1]){g.beginPath();g.moveTo(cx,cy+TH*.55);g.lineTo(cx+s*TW*.06,cy+TH*.75);g.stroke()}
  g.globalAlpha=.22;blk(i+.1,j+.1,.8,.8,TH*1.4,'#bff3ff',{lift:TH*.95,ao:false,rim:false});g.globalAlpha=1;for(const [a,b2] of [[i+.1,j+.9],[i+.9,j+.9],[i+.9,j+.1]]){const [x,y]=corner(a,b2);pxs(x-P/2,y-TH*2.35,P,TH*1.4,'#ff8fd8')}
  blk(...top.slice(0,5),'#ff5fd2',{lift:top[5],ao:false});const [sx2,sy2]=ptL(top,.5,.5);glow(sx2,sy2,TW*.5,'#ffe58a',.4);onL(top,.2,.8,.25,.75,'#ffe58a')},
 // a pinball table with a light-up backbox
 pinball:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,on=k=>reduced||Math.floor(t/250+k)%3>0;legs(i+.12,j+.1,.76,d-.2,TH*.7,'#2a2440');const tb=[i+.12,j+.1,.76,d-.2,TH*.22,TH*.7];blk(...tb.slice(0,5),'#5a2a9a',{lift:tb[5],ao:false});
  onTop(tb,.08,.92,.04,.96,'#1a1040');for(const [a,b2,c,k] of [[.3,.3,'#ff5fd2',0],[.7,.35,'#59f0ff',1],[.5,.5,'#ffe58a',2],[.3,.7,'#7be37b',3],[.7,.75,'#ff8f5a',4]]){const [x,y]=ptTop(tb,a,b2);ell(x,y-P,TW*.07,TH*.07,on(k)?c:tint(c,-.5))}
  const [fx,fy]=ptTop(tb,.5,.92);pxs(fx-TW*.12,fy-P,TW*.09,P,'#ffffff');pxs(fx+TW*.04,fy-P,TW*.09,P,'#ffffff');
  const bb=[i+.12,j+.05,.76,.18,TH*1.3,TH*.9];blk(...bb.slice(0,5),'#5a2a9a',{lift:bb[5],ao:false});onL(bb,.08,.92,.1,.9,'#120a24');for(let k=0;k<5;k++)onL(bb,.12+k*.16,.22+k*.16,.65,.85,on(k)?['#ff5fd2','#59f0ff','#ffe58a','#7be37b','#a78bfa'][k]:'#3a2a6e');onL(bb,.25,.75,.2,.5,'#ff5fd2')},
 // a glass prize counter full of plush and stars
 prizecounter:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.15,w-.1,.7,TH*1.05];blk(...b,'#3a2a6e');onL(b,.02,.98,.12,.88,'#1e1638');const C=['#ffe58a','#7fd0f2','#a78bfa','#7be37b','#ff9fc8','#ff8f5a'];
  for(let k=0;k<w*4;k++){const u=.05+k/(w*4)*.9;onL(b,u,u+.06,.18,.42+(k%3)*.08,C[k%C.length]);if(k%3===1)onL(b,u+.01,u+.05,.55,.62,'#ffe58a')}onL(b,.02,.98,.85,.88,'#59f0ff');onTop(b,0,1,0,1,'#bff3ff66');
  const [rx2,ry2]=ptTop(b,.88,.5);blk(i+w-.45,j+.35,.3,.3,TH*.3,'#c9d3e6',{lift:TH*1.05,ao:false});pxs(rx2-P,ry2-TH*.5,P*2,P,'#59f0ff')},
 // a café chair facing its table ("left" sits to the table's left, "back" behind it)
 chair:(v='left')=>(i,j,w,d,t)=>{const {TH}=room,L=v==='left',s=[i+.22,j+.22,.56,.56,TH*.1,TH*.42];legs(i+.24,j+.24,.52,.52,TH*.42,'#7a4a2a');blk(...s.slice(0,5),'#c98a4a',{lift:s[5],ao:false});onTop(s,.1,.9,.1,.9,'#e8b07a');
  if(L)blk(i+.18,j+.22,.1,.56,TH*.75,'#c98a4a',{lift:TH*.5,ao:false});else blk(i+.22,j+.18,.56,.1,TH*.75,'#c98a4a',{lift:TH*.5,ao:false})},
 // the café counter: wood panels, an espresso machine, cups, a register and a glass case of pastries
 cafecounter:()=>(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.02,j+.1,w-.04,.8,TH*1.05];blk(...b,'#a8693e');for(let k=0;k<w*2;k++)onL(b,k/(w*2)+.015,(k+1)/(w*2)-.015,.12,.8,'#b8794a');onTop(b,0,1,0,1,'#f2e2c8');
  const em=[i+.3,j+.15,.7,.45,TH*.85,TH*1.05];blk(...em.slice(0,5),'#c9d3e6',{lift:em[5],ao:false});onL(em,.1,.9,.55,.85,'#3a3350');onL(em,.2,.35,.15,.45,'#2a2440');onL(em,.6,.75,.15,.45,'#2a2440');const [ex,ey]=ptTop(em,.5,.5);glow(ex,ey+TH*.4,TW*.4,'#ffd27a',.25);
  if(!reduced&&Math.floor(t/400)%4===0){g.globalAlpha=.6;pxs(ex-P,ey-TH*.4,P*2,TH*.3,'#ffffff');g.globalAlpha=1}
  for(let k=0;k<3;k++){const [cx,cy]=ptTop(b,.32+k*.04,.6);cyl(cx,cy-k*TH*.1,TW*.05,TH*.04,TH*.1,'#ffffff','#f2eef0')}
  const rg=[i+w*.55,j+.25,.3,.35,TH*.35,TH*1.05];blk(...rg.slice(0,5),'#3a3350',{lift:rg[5],ao:false});onL(rg,.15,.85,.5,.85,'#7be37b');
  const pc=[i+w-1.05,j+.12,.95,.75,TH*.6,TH*1.05];blk(...pc.slice(0,5),'#bff3ff',{lift:pc[5],ao:false});onL(pc,.04,.96,.08,.92,'#e8f8ff');for(let k=0;k<6;k++)onL(pc,.08+k*.15,.18+k*.15,.12+(k%2)*.4,.32+(k%2)*.4,['#ff9fc8','#ffd27a','#c98a5a','#ffffff','#a8693e','#ff8f8f'][k]);onTop(pc,0,1,0,1,'#ffffff88')}});
for(const k of ['arcadecab','claw','pinball','prizecounter','chair','cafecounter'])FURNI[k]=kit[k]();
for(const v of Object.keys(ARC))FURNI['arcadecab:'+v]=kit.arcadecab(v);for(const v of ['left','back'])FURNI['chair:'+v]=kit.chair(v);
// round tables for the Café (two coffees) and the Plaza (a flower vase)
{const rt=kit.roundtable;for(const v of ['cafe','vase'])FURNI['roundtable:'+v]=(i,j,w,d,t)=>{rt('side')(i,j,w,d,t);const {TH,TW,P}=room,[x,y]=iso(i,j),ty=y-TH*.75;
 if(v==='cafe'){for(const dx of [-.12,.12]){cyl(x+dx*TW,ty+TH*.02,TW*.05,TH*.04,TH*.1,'#8a5a3a','#ffffff')}pxs(x-P,ty-TH*.3,P*2,TH*.2,'#ffffff');pxs(x-P*2,ty-TH*.42,P*4,P*2,'#ff9fc8')}
 else{cyl(x,ty,TW*.05,TH*.04,TH*.22,'#bff3ff','#e6fdff');for(const [dx,c] of [[-1,'#ff9fc8'],[1,'#ffe58a'],[0,'#ffffff']])pxs(x+dx*P*2-P,ty-TH*.45,P*2,P*2,c)}}}
// a Cyber Café table with an open laptop on it
FURNI.cybertable=(i,j,w,d,t)=>{FURNI.table(i,j,w,d,t);const {TH,TW,P}=room,[x,y]=iso(i,j),ty=y-TH*.66;quad([x-TW*.16,ty],[x,ty-TH*.12],[x+TW*.16,ty],[x,ty+TH*.12],'#c9d3e6');
 const on=Math.floor(t/2200+i+j)%4;quad([x-TW*.16,ty],[x,ty-TH*.12],[x,ty-TH*.62],[x-TW*.16,ty-TH*.5],'#3a3350');quad([x-TW*.14,ty-TH*.06],[x-TW*.02,ty-TH*.15],[x-TW*.02,ty-TH*.55],[x-TW*.14,ty-TH*.46],['#59f0ff','#bff3ff','#7fd0f2','#c9a8ff'][on]);
 cyl(x+TW*.2,ty+TH*.05,TW*.05,TH*.04,TH*.12,'#8a5a3a','#ffffff')};
// the Plaza notice board, bigger: a little roof, lights along it and colourful posters
FURNI.noticeboard=(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.3,w-.1,.3,TH*2.4,TH*.35];for(const u of [.08,.92]){const [x,y]=corner(i+.05+u*(w-.1),j+.45);pxs(x-P,y-TH*.4,P*2,TH*.4,'#7a4a2a')}
 blk(...b.slice(0,5),'#a8693e',{lift:b[5],ao:false});onL(b,.04,.96,.06,.9,'#d9a36f');const C=['#ffe6f2','#e6ffe8','#fffbe0','#e6f4ff','#ffeede'];
 for(let k=0;k<5;k++){const u=.07+k*.18,v0=.15+(k%2)*.36;onL(b,u,u+.15,v0,v0+.36,C[k]);onL(b,u+.02,u+.13,v0+.24,v0+.31,['#ff8fa8','#3fae5a','#ffb347','#5fa8ff','#a78bfa'][k]);onL(b,u+.06,u+.09,v0+.3,v0+.36,'#ff4f6a')}
 const roof=[i-.05,j+.18,w+.1,.55,TH*.22,TH*2.75];blk(...roof.slice(0,5),'#3f8f6a',{lift:roof[5],ao:false});onL(roof,0,1,0,.4,'#2f7f5a');
 for(let k=0;k<6;k++){const [x,y]=ptL(roof,.08+k*.168,0);const on=reduced||Math.sin(t/500+k)>-.6;glow(x,y+P*2,TW*.25,'#ffd27a',on?.5:.2);pxs(x-P,y+P,P*2,P*2,on?'#ffe9a8':'#e8c87a')}};
// the Plaza fountain, scaled to its footprint (4x4 now): a big four-lobed basin, a ring of flowers, two tiers of arcing water
{const small=FURNI.fountain;FURNI.fountain=(i,j,w,d,t)=>{if(w<3)return small(i,j,w,d,t);const {TH,TW,P}=room,s=w/2.4,[x,y]=iso(i+(w-1)/2,j+(d-1)/2);
 for(const [a,b] of [[-.62,0],[.62,0],[0,-.62],[0,.62]]){const [lx,ly]=[x+(a-b)*TW*.5*s,y+(a+b)*TH*.5*s];ell(lx,ly,TW*.78*s,TH*.78*s,'#cfc5ba');ell(lx,ly-TH*.35,TW*.78*s,TH*.78*s,'#efe8de')}
 for(const [a,b] of [[-.62,0],[.62,0],[0,-.62],[0,.62]]){const [lx,ly]=[x+(a-b)*TW*.5*s,y+(a+b)*TH*.5*s];ell(lx,ly-TH*.35,TW*.64*s,TH*.64*s,'#6fd0ec')}ell(x,y-TH*.35,TW*.7*s,TH*.7*s,'#6fd0ec');ell(x,y-TH*.35,TW*.45*s,TH*.45*s,'#8fe0f4');
 const ph=reduced?0:t/600;for(let k=0;k<18;k++){const a=k*.35+ph*.3,r=.35+(k%3)*.15;g.globalAlpha=.65;pxs(x+Math.cos(a)*TW*r*s,y-TH*.35+Math.sin(a)*TH*r*s,P*2,P,'#ffffff')}g.globalAlpha=1;
 for(let k=0;k<14;k++){const a=k/14*Math.PI*2,fx=x+Math.cos(a)*TW*1.08*s,fy=y-TH*.3+Math.sin(a)*TH*1.08*s;ell(fx,fy,TW*.09,TH*.1,'#3fae5a');pxs(fx-P,fy-TH*.12,P*2,P*2,['#ff9fc8','#ffffff','#ffe58a'][k%3])}
 cyl(x,y-TH*.35,TW*.16,TH*.12,TH*1.5,'#efe8de','#d9cfc4');cyl(x,y-TH*1.85,TW*.55,TH*.42,TH*.22,'#9fe8f6','#efe8de');cyl(x,y-TH*2.07,TW*.08,TH*.06,TH*.8,'#efe8de','#d9cfc4');cyl(x,y-TH*2.87,TW*.26,TH*.2,TH*.14,'#9fe8f6','#efe8de');
 g.strokeStyle='#d6fbff';g.lineWidth=P;for(let k=0;k<8;k++){const a=k*Math.PI/4+(reduced?0:t/1800),ex=x+Math.cos(a)*TW*.62,ey=y-TH*1.85+Math.sin(a)*TH*.45;g.globalAlpha=.85;g.beginPath();g.moveTo(x,y-TH*3.1);g.quadraticCurveTo(x+Math.cos(a)*TW*.32,y-TH*3.6,ex,ey);g.stroke()}
 for(let k=0;k<10;k++){const a=k*Math.PI/5,ex=x+Math.cos(a)*TW*.95*s,ey=y-TH*.4+Math.sin(a)*TH*.85*s;g.beginPath();g.moveTo(x+Math.cos(a)*TW*.5,y-TH*1.85+Math.sin(a)*TH*.38);g.quadraticCurveTo(x+Math.cos(a)*TW*.85*s,y-TH*2.1,ex,ey);g.stroke()}g.globalAlpha=1;
 for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])kit.flowerbox('stone')(i+(w-1)/2+a*(w/2-.42)-.22,j+(d-1)/2+b*(d/2-.42)-.22,.44,.44,t)}}
// Penthouse: a pink float drifting in the pool and underwater lights (the gold ladder went, owner 2026-10-28); towels on the loungers
{const lp=FURNI.lappool;FURNI.lappool=(i,j,w,d,t)=>{lp(i,j,w,d,t);if(roomKey!=='rooftop')return;const {TH,TW,P}=room;for(const a of [.25,.75]){const [x,y]=iso(i+a*(w-1),j+(d-1)/2);glow(x,y,TW*.7,'#7fe0ff',.35)}
 const u=reduced?.4:(Math.sin(t/4000)+1)/2,[fx,fy]=iso(i+.5+u*(w-2),j+.5),bob=reduced?0:Math.sin(t/600)*P;g.strokeStyle='#ff8fc8';g.lineWidth=P*3;g.beginPath();g.ellipse(fx,fy-TH*.2+bob,TW*.22,TH*.2,0,0,7);g.stroke();g.strokeStyle='#ffffff';g.lineWidth=P;g.beginPath();g.ellipse(fx,fy-TH*.24+bob,TW*.22,TH*.2,0,3.6,4.6);g.stroke();
}}
{const lg=FURNI.lounger;FURNI.lounger=(i,j,w,d,t)=>{lg(i,j,w,d,t);if(roomKey==='rooftop')onTop([i+.08,j+.05,w-.16,d-.1,TH0()*.12,TH0()*.18],.15,.85,.5,.85,'#ff9fc8')}}
function TH0(){return room.TH}
// strings of warm bulbs over a room: chain = [[i, j, height in tiles], ...]
function drawFestoon(chains,t){const {TH,TW,P}=room,at=([a,b,h])=>{const [x,y]=iso(a,b);return [x,y-TH*h]};for(const chain of chains)for(let k=0;k+1<chain.length;k++){const A=at(chain[k]),B=at(chain[k+1]),sag=TH*.8;
 g.strokeStyle='#3a2a20';g.lineWidth=P;g.beginPath();g.moveTo(...A);g.quadraticCurveTo((A[0]+B[0])/2,(A[1]+B[1])/2+sag*2,B[0],B[1]);g.stroke();const n=Math.max(4,Math.round(Math.hypot(B[0]-A[0],B[1]-A[1])/(TW*.45)));
 for(let s=1;s<n;s++){const u=s/n,x=(1-u)*(1-u)*A[0]+2*u*(1-u)*(A[0]+B[0])/2+u*u*B[0],y=(1-u)*(1-u)*A[1]+2*u*(1-u)*((A[1]+B[1])/2+sag*2)+u*u*B[1],on=reduced||Math.sin(t/650+s*1.7+k)>-.7;glow(x,y+P*3,TW*.3,'#ffd27a',on?.45:.2);pxs(x-P,y+P,P*3,P*3,on?'#fff2b8':'#e8c87a')}}}
// pendant lamps hanging over tables (Café)
function drawPendants(list,t){const {TH,TW,P}=room;for(const [a,b] of list){const [x,y]=iso(a,b),sh=y-TH*3.2,top=sh-TH*1.6;g.strokeStyle='#3a2a20';g.lineWidth=P;g.beginPath();g.moveTo(x,top);g.lineTo(x,sh-TH*.4);g.stroke();
 g.fillStyle='#2f6f5a';g.beginPath();g.moveTo(x-TW*.06,sh-TH*.45);g.lineTo(x+TW*.06,sh-TH*.45);g.lineTo(x+TW*.18,sh);g.lineTo(x-TW*.18,sh);g.closePath();g.fill();glow(x,sh+TH*.4,TW*.7,'#ffd27a',.4);ell(x,sh+P,TW*.08,TH*.05,'#fff2b8')}}
// Arcade: neon on the walls (the confetti carpet went, owner 2026-10-28)
function neonText(fn,u,h,text,c,size){const {TW}=room,A=fn(u,h),B=fn(u+.01,h),k=(B[1]-A[1])/(B[0]-A[0]);g.save();g.translate(A[0],A[1]);g.transform(1,k,0,1,0,0);g.textAlign='center';g.textBaseline='middle';g.font=`900 ${Math.round(TW*size)}px -apple-system,system-ui,sans-serif`;
 g.shadowColor=c;g.shadowBlur=10;g.fillStyle=c;g.fillText(text,0,0);g.shadowBlur=0;g.fillStyle='#ffffffcc';g.fillText(text,0,0);g.restore()}
// The arcade wall's scoreboard (owner, 2026-11-08): the top three for each game on this server's saved board (public servers share one, a personal server keeps its own),
// one game at a time, changing every few seconds. Fetched from the server while the arcade is on screen (at most every 45 s) and after your own round.
let arcadeBoard=null,arcadeBoardAt=-1e9,arcadeBoardBusy=false;
const BOARD_ORDER=['flappy','whack','duck','latte','tower','pinball','ddr'] /* Beat Lane and Comet Cleanup removed from the game (owner, 2026-12-09) */,BOARD_TITLE={flappy:'FLAPPY BLIP',whack:'WHACK-A-BLIP',duck:'DUCK DRIFT',latte:'LATTE DROP',comet:'COMET CLEANUP',tower:'BLIP TOWER',pinball:'BLOOM BALL',ddr:'DANCE PADS',beat:'BEAT LANE',stars:'STAR CATCH',dance:'DANCE-OFF',orderup:'ORDER UP'};
function loadArcadeBoard(){if(arcadeBoardBusy||performance.now()-arcadeBoardAt<45000)return;
 if(!window.worldWin||/[?&]board\b/.test(location.search)){if(/[?&]board\b/.test(location.search)&&!arcadeBoard){arcadeBoard={scope:'public',games:{ddr:[{id:'a',name:'Kai',score:4820},{id:'b',name:'Sam',score:3110},{id:'c',name:'Jo',score:990}],flappy:[{id:'b',name:'Sam',score:41},{id:'a',name:'Kai',score:37}],comet:[{id:'c',name:'Jo',score:1200}]}}}return}
 if(!SPACE)return;arcadeBoardBusy=true;arcadeBoardAt=performance.now();window.worldWin.space.send('boards',{}).then(r=>{if(r&&r.games)arcadeBoard=r}).catch(()=>{}).finally(()=>{arcadeBoardBusy=false})}
function drawArcadeBoard(wp,t){const {P,wall,TW}=room;loadArcadeBoard();
 const games=BOARD_ORDER.filter(k=>arcadeBoard?.games?.[k]?.length),k=games.length?games[Math.floor(t/4500)%games.length]:null,rows=k?arcadeBoard.games[k]:[],my=spaceMe&&spaceMe.id;
 const u0=.03,u1=.285,h0=wall*.34,h1=wall*.93; /* the free back wall left of the cabinets (both side walls are hidden behind the machines) */
 quad(wp(u0,h0),wp(u1,h0),wp(u1,h1),wp(u0,h1),'#59f0ff');const e=.01;quad(wp(u0+e,h0+e*wall),wp(u1-e,h0+e*wall),wp(u1-e,h1-e*wall),wp(u0+e,h1-e*wall),'#0d0820');
 const A=wp(u0,h0),B=wp(u1,h0),sl=(B[1]-A[1])/(B[0]-A[0]),W=B[0]-A[0],H=wp(u0,h1)[1]-A[1]; /* pixels along the wall, and up it (negative) */
 g.save();g.translate(A[0],A[1]);g.transform(1,sl,0,1,0,0);g.textBaseline='middle';
 const F=n=>`900 ${Math.max(5,Math.round(TW*n))}px -apple-system,system-ui,sans-serif`,glow=(c,fn)=>{g.shadowColor=c;g.shadowBlur=5;g.fillStyle=c;fn();g.shadowBlur=0};
 g.textAlign='center';g.font=F(.075);glow('#59f0ff',()=>g.fillText('TOP SCORES',W/2,H*.92));
 {const tt=k?BOARD_TITLE[k]:'NO SCORES YET';let n=.06;g.font=F(n);while(n>.03&&g.measureText(tt).width>W*.9){n-=.004;g.font=F(n)}g.fillStyle='#ff8fd8';g.fillText(tt,W/2,H*.74)}
 if(!k){g.font=F(.052);g.fillStyle='#b9a6f0';g.fillText('PLAY A',W/2,H*.52);g.fillText('CABINET',W/2,H*.4)}
 else rows.slice(0,3).forEach((r,n)=>{const y=H*(.58-n*.18),c=['#ffe58a','#d9e6ff','#ffb27a'][n],me=r.id&&r.id===my;
  g.textAlign='left';g.font=F(.062);g.fillStyle=c;g.fillText(`${n+1}`,W*.06,y);g.font=F(.054);g.fillStyle=me?'#7dffb0':'#f1ecff';g.fillText(String(r.name||'Blip').toUpperCase().slice(0,7),W*.17,y);
  g.textAlign='right';g.font=F(.054);g.fillStyle=c;g.fillText(String(r.score),W*.95,y+H*.02*0)});
 g.restore()}
function drawArcadeWalls(wp,lp,t){const {P,wall,TW}=room;neonText(wp,.5,wall*.97,'ARCADE','#ff5fd2',.36);
 drawArcadeBoard(wp,performance.now());
 if(false)for(let k=0;k<5;k++){const [x,y]=lp(.1+k*.05,wall*.7);pxs(x-TW*.1,y,TW*.2,P*2,'#2a1d52');pxs(x-TW*.08,y-TW*.1,TW*.16,TW*.1,k%2?'#1e1638':'#2a1d52');pxs(x-TW*.06,y-TW*.08,TW*.12,P,['#ffe58a','#ff8fd8','#59f0ff','#7be37b','#a78bfa'][k])}
 for(const [fn,u,c] of [[wp,.9,'#a78bfa']])onWall(fn,u,wall*.7,([x,y])=>{g.save();g.shadowColor=c;g.shadowBlur=8;g.strokeStyle=c;g.lineWidth=P*2;g.beginPath();for(let a=0;a<10;a++){const r=a%2?TW*.09:TW*.2,an=a*Math.PI/5-Math.PI/2;a?g.lineTo(x+Math.cos(an)*r,y+Math.sin(an)*r):g.moveTo(x+Math.cos(an)*r,y+Math.sin(an)*r)}g.closePath();g.stroke();g.restore()})}
// Café: a chalk menu board, a shelf of mugs and a framed print
function drawCafeExtras(wp,lp,t){const {P,wall,TW}=room;quad(wp(.08,wall*.5),wp(.48,wall*.5),wp(.48,wall*.92),wp(.08,wall*.92),'#7a4a2a');quad(wp(.09,wall*.53),wp(.47,wall*.53),wp(.47,wall*.89),wp(.09,wall*.89),'#2f3a34');
 for(let k=0;k<4;k++){const h=wall*(.62+k*.065);quad(wp(.13,h),wp(.3,h),wp(.3,h+P),wp(.13,h+P),'#f2efe6');quad(wp(.36,h),wp(.43,h),wp(.43,h+P),wp(.36,h+P),['#ffd27a','#ff9fc8','#7fd0f2','#a8e0a0'][k])}
 quad(lp(.3,wall*.55),lp(.75,wall*.55),lp(.75,wall*.58),lp(.3,wall*.58),'#a8693e');for(let k=0;k<6;k++){const [x,y]=lp(.34+k*.07,wall*.58);cyl(x,y,TW*.05,TW*.035,TW*.1,'#5a3a26',['#ff9fc8','#ffffff','#7fd0f2','#ffd27a','#a8e0a0','#ffffff'][k])}
 onWall(lp,.55,wall*.78,([fx,fy])=>{pxs(fx-TW*.22,fy-TW*.18,TW*.44,TW*.32,'#7a4a2a');pxs(fx-TW*.19,fy-TW*.15,TW*.38,TW*.26,'#fff4dc');ell(fx,fy-TW*.02,TW*.08,TW*.06,'#c98a5a');ell(fx,fy-TW*.04,TW*.04,TW*.025,'#fff4dc')})}

// Room layouts, round 2
Object.assign(ROOMS.rooftop,{screenH:1.4,lights:[[[4.1,.35,4.9],[9.6,5,1.6]],[[8.9,.35,4.9],[4.5,9.6,1.6]],[[.2,1,2.6],[4.1,.35,4.9]]],
 furni:[['palm',0,0,1,1],['leafy:white',1,0,1,1],['bar',0,1,2,4],['aquarium',2,0,2,1],['bigscreen',4,0,5,1],['leafy:white',9,0,1,1],
  ['lounge:white',1,6,3,3],['pouf:pink',4,7,1,1],['pouf:pink',3,9,1,1],['lappool',5,6,4,2,-1],['lounger',9,4,1,2],['lounger',6,8,1,2],['roundtable:candle',7,9,1,1],['lounger',8,8,1,2],['palm',0,9,1,1],['palm',9,9,1,1]]});
Object.assign(ROOMS.club,{noDisco:true,furni:[['djbooth',3,0,4,2],['speaker',2,0,1,1],['speaker',7,0,1,1],['dancefloor',1,2,8,8,-1]]}); // a bigger dance floor (owner, 2026-11-07): 8 x 8 tiles in front of the booth, was 4 x 4
ROOMS.spring.furni=ROOMS.spring.furni.filter(f=>!['bamboofence','blossom','spout','teadeck','cushion'].includes(f[0])).concat([['teadeck',7,7,3,3,-1],['cushion',8,7,1,1],['cushion',7,8,1,1]]);
Object.assign(ROOMS.plaza,{bunting:[[0,2],[3,0],[7,0],[9,2]],tileOf:(i,j)=>{const r=Math.hypot(i-4.5,j-4.5);return r>2.6&&r<3.5?((i+j)%2?'#ffd9c4':'#ffe6d6'):(i+j)%2?'#e6f4e2':'#fff2e2'},
 furni:[['fountain',3,3,4,4],['treeplanter',0,0,1,1],['treeplanter',9,0,1,1],['noticeboard',4,0,3,1],['lamppost',3,0,1,1],['lamppost',7,0,1,1],['lamppost',0,2,1,1],['lamppost',9,2,1,1],
  ['parkbench',1,4,1,2],['parkbench',4,1,2,1],['roundtable:vase',8,5,1,1],['chair:left',7,5,1,1],['chair:back',8,4,1,1],['roundtable:vase',2,8,1,1],['chair:left',1,8,1,1],['chair:back',2,7,1,1],
  ['flowerbox:hedge',5,9,2,1],['flowerbox:hedge',9,6,1,2],['flowerbox:hedge',0,6,1,2],['lamppost',8,9,1,1]]});
Object.assign(ROOMS.cafe,{wallH:1.8,cafeExtras:true,floor:['#e8cfae','#dfc39e'],line:'#c9a982',walls:['#f6e3cc','#fbeedd'],trim:'#8a5a3a',pendants:[[3,5],[6,5],[6,8]],
 furni:[['cafecounter',1,1,4,1],['leafy:terra',0,0,1,1],['bookcase:left',0,3,1,1],['floorlamp',0,7,1,1],['armchair',0,8,1,1],['rug:round',1,7,2,2,-1],['roundtable:side',1,9,1,1],
  ['roundtable:cafe',3,5,1,1],['chair:left',2,5,1,1],['chair:back',3,4,1,1],['roundtable:cafe',6,5,1,1],['chair:left',5,5,1,1],['chair:back',6,4,1,1],['roundtable:cafe',6,8,1,1],['chair:left',5,8,1,1],['chair:back',6,7,1,1],
  ['leafy:terra',9,0,1,1],['leafy:wood',9,9,1,1],['leafy:terra',9,4,1,1]]});
Object.assign(ROOMS.arcade,{wallH:1.8,arcadeWalls:true,floor:['#1e1640','#221a48'],line:'#2e2560',
 furni:[['lavalamp',3,0,1,1],['arcadecab:pink',4,0,1,1],['arcadecab:cyan',5,0,1,1],['arcadecab:yellow',6,0,1,1],['arcadecab:purple',7,0,1,1],['arcadecab:orange',8,0,1,1], /* green Comet Cleanup cabinet removed (owner, 2026-12-09) */['claw',9,0,1,1],['claw',9,2,1,1],
  ['ddr',0,1,1,2],['ddrpad',1,1,1,2,-1],['ddr',0,5,1,2],['ddrpad',1,5,1,2,-1],['pinball',4,3,1,2],['pinball',6,3,1,2],['roundtable:candle',3,7,1,1],['pouf:hot',2,7,1,1],['pouf:lilac',3,8,1,1],
  ['prizecounter',6,8,3,1],['leafy:purple',0,9,1,1],['leafy:purple',9,9,1,1]]});

// Room layouts, round 3 (owner's annotated screenshots, 2026-10-28)
Object.assign(ROOMS.rooftop,{lights:null,furni:ROOMS.rooftop.furni.filter(f=>!(f[0]==='leafy:white'&&f[1]===1&&f[2]===0)&&!(f[0]==='palm'&&f[1]===9&&f[2]===9)&&!(f[0]==='lounger'&&f[1]===6&&f[2]===8))});
Object.assign(ROOMS.club,{floor:['#251b3e','#251b3e'],line:'#251b3e'});
ROOMS.arcade.furni=ROOMS.arcade.furni.filter(f=>!['roundtable:candle','pouf:hot','pouf:lilac'].includes(f[0])); /* the prize counter is back as the Star Counter (owner 2026-12-10) */
ROOMS.plaza.furni=ROOMS.plaza.furni.filter(f=>!['roundtable:vase','chair:left','chair:back'].includes(f[0])).map(f=>f[0]==='parkbench'&&f[1]===4&&f[2]===1?['parkbench',2,1,2,1]:f);
// the Study: two rows of three desks, bookcases and plants; standing lamp removed at the owner’s request.
Object.assign(ROOMS.study,{furni:[['desk',1,2,1,1],['desk',4,2,1,1],['desk',7,2,1,1],['desk',1,6,1,1],['desk',4,6,1,1],['desk',7,6,1,1],['bookcase:right',9,0,1,1],['bookcase:left',0,8,1,1],
 ['leafy:white',0,0,1,1],['leafy:wood',9,9,1,1]]}); /* the front plant by the door is gone (owner 2026-12-10) */
// the Cyber Café: the original room again, a little more detailed (laptops, chairs, plants)
Object.assign(ROOMS.cafe,{wallH:1,cafeExtras:false,pendants:null,floor:['#f3e2cf','#ead3b9'],line:'#d9bf9f',walls:['#ffe1cc','#fff0e3'],trim:'#d9a37f',
 furni:[['counter',1,1,4,1],['cybertable',3,4,1,1],['chair:left',2,4,1,1],['chair:back',3,3,1,1],['cybertable',6,4,1,1],['chair:left',5,4,1,1],['chair:back',6,3,1,1],
  ['cybertable',3,7,1,1],['chair:left',2,7,1,1],['chair:back',3,6,1,1],['cybertable',6,7,1,1],['chair:left',5,7,1,1],['chair:back',6,6,1,1],['leafy:terra',9,9,1,1],['leafy:terra',0,9,1,1],['leafy:wood',9,0,1,1]]});

// ---- Night Plaza (owner, 2026-10-28): from 7 pm to 6 am (BlipTravel.timeOf, or ?night) the Plaza sits under the starry
// sky, the square takes a moonlit tint, every lamp post throws a warm pool of light and the fountain glows from below.
// Time of day for the outdoor rooms (owner-approved 2026-12-09, suggestion 5): the Plaza and the Hot Spring follow the clock
// like the Travel map (BlipTravel.timeOf: dusk 5:30 to 7 pm and 6 to 7 am, night 7 pm to 6 am). ?tod=day|dusk|night (or the
// older ?night) shows a look at any hour.
const todPreview=(location.search.match(/[?&]tod=(day|dusk|night)\b/)||[])[1]||null;
const todNow=()=>todPreview||(/[?&]night\b/.test(location.search)?'night':window.BlipTravel?.timeOf?.()||'day');
const nightNow=()=>todNow()==='night';
// Halloween in the Plaza (owner, 2026-10-28: "add halloween decorations in the plaza room"), during the Spooky season
// (travel-map.js seasonOf, Oct 15 to Nov 3; ?spooky shows it any day): jack-o'-lanterns round the fountain and by the
// benches (they glow after dark), orange-and-purple flags, two little ghosts floating round the fountain, bats overhead
// and a low purple fog drifting over the edges.
const spookyNow=()=>/[?&]spooky\b/.test(location.search)||window.BlipTravel?.seasonOf?.()==='spooky';
// Christmas in the rooms (xmas-rooms.js; owner approved the big-tree look for all rooms, 2026-12-09): a tree with presents in
// every room and garlands on the walls, 1 December to 1 January (travel-map.js festiveOf). ?xmas shows it on any day, ?noxmas
// hides it; ?xmasroom=a or c shows the two concepts that were not chosen. var, so setBlocked can run before this line.
var XMK=(/[?&]xmasroom=([abc])\b/.exec(location.search)||[])[1]||(!/[?&]noxmas\b/.test(location.search)&&(/[?&]xmas\b/.test(location.search)||window.BlipTravel?.festiveOf?.())?'b':''),XM=XMK&&window.BlipXmasRooms?window.BlipXmasRooms.install({g:()=>g,room:()=>room,blk,onL,onR,onTop,pxs,ell,glow,iso,free,reduced}):null;
if(XM&&XMK==='b')for(const k of Object.keys(ROOMS))if(k!=='home')ROOMS[k].furni=window.BlipXmasRooms.clear(k,ROOMS[k].furni); // the pieces the tree stands in place of
// The Christmas tree in your own room is a piece of your room (owner, 2026-12-11: "cant move the tree in their own room"):
// it is put in once each season, then moves, turns and goes away like any other piece, and it is back in Furnish if you
// want it again. Out of season it is not drawn and not in the way.
const XTREE=!!(XM&&XMK==='b'),XTREE_YR=(()=>{const d=new Date();return d.getFullYear()-(d.getMonth()===0?1:0)})();
DECOR.xmastree={w:2,d:1,name:'Christmas Tree',draw:(i,j,w,d,t)=>{if(!XM)return;XM.bigTree(i,j,t);if(w>1)XM.presents(i+.5,j-.5);else XM.presents(i-.5,j+.5)}};FURNI.d_xmastree=DECOR.xmastree.draw;
if(XTREE){BASICS.push(['xmastree','Christmas Tree']);
 try{if(readLS('blipXmasTree')!==XTREE_YR+':away'&&!myLayout.some(p=>p.id==='xmastree')){let spot=null;for(const [a,b] of [[6,2],[5,2],[6,3],[2,6],[6,6],[3,1]])if(!spot&&canPlace('xmastree',a,b))spot=[a,b];
  for(let a=0;a<N&&!spot;a++)for(let b=0;b<N&&!spot;b++)if(canPlace('xmastree',a,b))spot=[a,b];if(spot){myLayout.push({id:'xmastree',i:spot[0],j:spot[1]});writeLS('blipRoom',myLayout)}}}catch{}}
else for(let k=myLayout.length-1;k>=0;k--)if(myLayout[k].id==='xmastree')myLayout.splice(k,1);
{const save=saveLayout;saveLayout=function(){save();if(XTREE&&!clubhouse)writeLS('blipXmasTree',XTREE_YR+(myLayout.some(p=>p.id==='xmastree')?':in':':away'))}}
rebuildHome();
const PUMPKINS=[[1.2,1.6,.9],[6.5,2.55,.8],[2.55,6.5,.85],[6.5,6.5,1.1],[1.4,8.3,1.2],[2.1,8.6,.75],[8.2,7.7,.9],[7.7,1.5,.8],[0.6,3.4,.7]];
function pumpkinFace(x,y,w,h,col){g.fillStyle=col;for(const d of [-1,1]){g.beginPath();g.moveTo(x+d*w*.38,y-h*.62);g.lineTo(x+d*w*.1,y-h*.62);g.lineTo(x+d*w*.24,y-h*.9);g.closePath();g.fill()}
 g.beginPath();g.moveTo(x-w*.44,y-h*.44);for(let k=0;k<=6;k++)g.lineTo(x-w*.44+k*w*.147,y-h*(k%2?.3:.44));for(let k=6;k>=0;k--)g.lineTo(x-w*.44+k*w*.147,y-h*(k%2?.14:.24));g.closePath();g.fill()}
function drawPumpkin(a,b,s,t){const {TW,P}=room,[x,y]=iso(a,b),w=TW*.3*s,h=TW*.34*s;
 ell(x,y,w*.95,h*.28,'#00000033');ell(x-w*.36,y-h*.55,w*.5,h*.56,'#c95a14');ell(x+w*.36,y-h*.55,w*.5,h*.56,'#e8701a');ell(x,y-h*.6,w*.58,h*.62,'#ff8a2a');
 ell(x-w*.3,y-h*.95,w*.16,h*.1,'#ffc078');pxs(x-w*.22,y-h*1.12,P,h*.98,'#e0681a');pxs(x+w*.22,y-h*1.12,P,h*.98,'#e0681a');
 pxs(x-P,y-h*1.38,P*2,h*.34,'#3f6a24');pxs(x+P,y-h*1.34,P*3,P,'#5fa83a');pumpkinFace(x,y,w,h,'#3a1a08')}
function drawSpookyPlaza(t){const {TW,TH,P}=room,u=reduced?0:t;
 if(nightNow()){g.save();for(const [a,b,s] of PUMPKINS){const [x,y]=iso(a,b),w=TW*.3*s,h=TW*.34*s,f=reduced?0:Math.sin(t/260+a*3)*.05;pumpkinFace(x,y,w,h,'#ffe27a');g.globalCompositeOperation='lighter';glow(x,y-h*.6,TW*.9*s,'#ff9a2a',.3+f);g.globalCompositeOperation='source-over'}g.restore()} /* lit faces over the night tint */
 g.save();for(let k=0;k<7;k++){const a=k/7*Math.PI*2+u/14000,r=4.6+Math.sin(u/3000+k)*.3,[x,y]=iso(4.5+Math.cos(a)*r,4.5+Math.sin(a)*r);g.globalAlpha=.16;ell(x,y,TW*1.4,TH*.7,'#b9a0ff')}g.restore();
 for(let k=0;k<2;k++){const a=u/5200+k*Math.PI,[x,y0]=iso(4.5+Math.cos(a)*2.7,4.5+Math.sin(a)*2.7),y=y0-TH*(2.3+Math.sin(u/500+k)*.25),r=TW*.2,face=Math.cos(a)>0?1:-1;
  g.save();g.globalAlpha=.9;ell(x,y0,r*.8,r*.25,'#00000022');ell(x,y,r,r,'#fbf8ff');pxs(x-r,y,r*2,r*.9,'#fbf8ff');for(let s=0;s<3;s++)ell(x-r*.66+s*r*.66,y+r*.9,r*.34,r*.26,'#fbf8ff');
  pxs(x+face*r*.15-r*.32,y-r*.2,P*2,P*3,'#2a1d40');pxs(x+face*r*.15+r*.12,y-r*.2,P*2,P*3,'#2a1d40');ell(x+face*r*.15,y+r*.3,r*.12,r*.1,'#2a1d40');g.restore();if(nightNow())glow(x,y,TW*.9,'#e6dcff',.22)}
 for(let k=0;k<3;k++){const [bx0,by0]=iso(-1+((u/9000+k*.37)%1)*12,-1+k*1.2),bx=bx0,by=by0-TH*(7+k*1.3)+Math.sin(u/400+k)*TH*.4,f=reduced?0:Math.floor(u/140+k)%2;
  pxs(bx-P,by,P*3,P*2,'#1a1030');pxs(bx-P*4,by+(f?-P:P),P*3,P,'#1a1030');pxs(bx+P*2,by+(f?-P:P),P*3,P,'#1a1030');pxs(bx-P*5,by+(f?-P*2:0),P,P,'#1a1030');pxs(bx+P*5,by+(f?-P*2:0),P,P,'#1a1030');pxs(bx,by,P,P,'#ff5f5f')}}
// Dusk: the same drawing under a warm pink-orange wash with a little plum in the shadows; the lamps come on softly.
// Night: the Plaza's moonlit wash. Hot Spring: stone lanterns glow warm and the pool glows from below.
function drawTimeOfDay(t){const tod=todNow();if(!tod||tod==='day')return;const {TW,TH}=room;
 if(tod==='dusk'&&(roomKey==='plaza'||roomKey==='spring')){g.save();g.globalCompositeOperation='source-atop';g.fillStyle='rgba(255,130,40,.24)';g.fillRect(-W,-H,W*3,H*3);g.fillStyle='rgba(70,24,96,.10)';g.fillRect(-W,-H,W*3,H*3);g.restore()}
 if(tod==='night'&&roomKey==='spring'){g.save();g.globalCompositeOperation='source-atop';g.fillStyle='rgba(18,22,70,.55)';g.fillRect(-W,-H,W*3,H*3);g.restore()}
 const k=tod==='night'?1:.45,flick=reduced?0:Math.sin(t/700)*.04;g.save();g.globalCompositeOperation='lighter';
 for(const [kind,i,j] of theme.furni){const [x,y]=iso(i+.5,j+.5);
  if(roomKey==='plaza'&&tod==='dusk'&&kind==='lamppost'){const [lx,ly]=iso(i,j);glow(lx,ly,TW*1.2,'#ffc86a',.16+flick);glow(lx,ly-TH*3.75,TW*.8,'#ffd27a',.4+flick)}
  if(roomKey==='spring'&&kind==='stonelantern'){glow(x,y,TW*1.3,'#ffb45a',(.22+flick)*k);glow(x,y-TH*1.05,TW*.6,'#ffd27a',(.6+flick)*k)}
  if(roomKey==='spring'&&kind==='spring'&&tod==='night'){const [px,py]=iso(i+theme.furni.find(f=>f[0]==='spring')[3]/2,j+theme.furni.find(f=>f[0]==='spring')[4]/2);glow(px,py,TW*2.6,'#59d8ff',.28);glow(px,py,TW*1.2,'#bff3ff',.22)}}
 g.restore()}
function drawPlazaNight(t){const {TW,TH}=room;g.save();g.globalCompositeOperation='source-atop';g.fillStyle='rgba(18,22,70,.55)';g.fillRect(-W,-H,W*3,H*3);g.restore();
 g.save();g.globalCompositeOperation='lighter';const flick=reduced?0:Math.sin(t/700)*.04;
 for(const [kind,i,j] of theme.furni){if(kind!=='lamppost')continue;const [x,y]=iso(i,j);glow(x,y,TW*1.5,'#ffc86a',.28+flick);glow(x,y-TH*3.75,TW*.9,'#ffd27a',.55+flick)}
 const [fx,fy]=iso(4.5,4.5);glow(fx,fy-TH*.6,TW*2.6,'#59d8ff',.32);glow(fx,fy-TH*2.4,TW*1.1,'#bff3ff',.35);g.restore()}

// ---- Season banner (owner, 2026-10-28: "when you open blip online... a pop up spooky banner that says spooky season is
// here, and then closes when you click"): a pixel sign drops in on the first arrival each season; any click closes it,
// and it stays closed for that season. ?banner shows it again.
const BANNERS={spooky:{title:'SPOOKY SEASON IS HERE!',sub:'Pumpkins, fog and bats are out in the Blip World',ink:'#ff8a2a',board:'#2a1d52',frame:'#ff8a2a',drip:'#7be37b'},
 winter:{title:'WINTER IS HERE!',sub:'Snow has fallen on the Blip World',ink:'#bff3ff',board:'#1e2a5a',frame:'#bff3ff',drip:'#ffffff'}};
// a slim ribbon at the top instead of the big board, gone by itself after 9 s (owner, 2026-11-03, first-room concept A)
function seasonRibbon(){const season=window.BlipTravel?.seasonOf?.(),B=BANNERS[season],key='blipBanner:'+season+':'+new Date().getFullYear();if(!B)return;
 if(readLS(key)&&!/[?&]banner\b/.test(location.search))return;writeLS(key,1);const r=document.createElement('button');r.type='button';r.id='season-ribbon';r.title='Close';
 r.append(Object.assign(document.createElement('b'),{textContent:(season==='spooky'?'🎃 ':'✦ ')+B.title.replace(/!$/,'!')}),Object.assign(document.createElement('span'),{textContent:B.sub}));r.style.setProperty('--ink',B.ink);
 r.onclick=()=>r.remove();document.body.append(r);setTimeout(()=>r.classList.add('out'),9000);setTimeout(()=>r.remove(),9600)}
function seasonBanner(){const season=window.BlipTravel?.seasonOf?.(),B=BANNERS[season],key='blipBanner:'+season+':'+new Date().getFullYear();if(!B)return;
 if(readLS(key)&&!/[?&]banner\b/.test(location.search))return;const AW=330,AH=90,btn=document.createElement('button');btn.id='season-banner';btn.type='button';btn.setAttribute('aria-label',B.title+' '+B.sub+'. Click to close.');btn.title='Click to close';
 const c=document.createElement('canvas');c.width=AW;c.height=AH;btn.append(c);
 /* the words are real text over the pixel board (owner, 2026-10-29: the pixel-font titles were hard to read) */
 const words=document.createElement('span');words.className='sb-words';const w1=document.createElement('b'),w2=document.createElement('span'),w3=document.createElement('small');w1.textContent=B.title;w1.style.color=B.ink;w2.textContent=B.sub;w3.textContent='Click to close';words.append(w1,w2,w3);btn.append(words);document.body.append(btn);const x=c.getContext('2d');let raf=0,t0=performance.now();
 const P=(px,py,pw,ph,col)=>{x.fillStyle=col;x.fillRect(Math.round(px),Math.round(py),pw,ph)};
 // words in the pixel font (gacha.js), so they stay sharp and readable (owner, 2026-10-28: "text isnt readable")
 const text=(s,scale,cx,cy,col,shadow)=>window.BlipGacha?.text(x,s,cx,cy,{scale,color:col,shadow,align:'center'});
 const pumpkin=(px,py)=>{const R=['...gg....','....g....','.ooooooo.','oaaabaaao','oaeabaeao','oaaabaaao','oameeemao','.aaabaaa.','..ooooo..'],C={o:'#4a1e08',a:'#ff8a2a',b:'#d9661a',e:'#ffe27a',m:'#ffe27a',g:'#4a7a2a'};R.forEach((r,j)=>[...r].forEach((ch,i)=>{if(ch!=='.')P(px+i,py+j,1,1,C[ch])}))};
 const flake=(px,py)=>{P(px,py-1,1,3,'#ffffff');P(px-1,py,3,1,'#ffffff')};
 const frame=now=>{const u=(now-t0)/1000;x.clearRect(0,0,AW,AH);
  P(4,6,AW-8,AH-10,'#1a1030');P(6,8,AW-12,AH-14,B.board);P(6,8,AW-12,2,B.frame);P(6,AH-8,AW-12,2,B.frame);P(6,8,2,AH-14,B.frame);P(AW-8,8,2,AH-14,B.frame);
  for(let k=0;k<(AW-16)/6;k++){const dx=10+k*6,len=2+((k*7)%4)+(reduced?0:Math.max(0,Math.sin(u*2+k))*1.5);P(dx,10,3,len,B.drip);P(dx+1,10+len,1,1,B.drip)}
  for(const [px,py] of [[12,AH-24],[AW-24,AH-24]]){if(season==='spooky')pumpkin(px,py);else{P(px+2,py,6,7,'#ffffff');P(px+3,py-3,4,3,'#ffffff');P(px+4,py-5,2,2,'#ff8a2a')}}

  if(season==='spooky')for(let k=0;k<3;k++){const bx=55+k*110+(reduced?0:Math.sin(u*1.3+k)*10),by=2+(k%2)*2,f=reduced?0:Math.floor(u*8+k)%2;P(bx,by+2,3,2,'#1a1030');P(bx-3,by+(f?0:3),3,1,'#1a1030');P(bx+3,by+(f?0:3),3,1,'#1a1030');P(bx-4,by+(f?1:2),1,1,'#1a1030');P(bx+6,by+(f?1:2),1,1,'#1a1030');P(bx+1,by+2,1,1,'#ff5f5f')}
  else for(let k=0;k<12;k++)flake((k*37+(reduced?0:u*12))%AW,(k*23+(reduced?0:u*18))%AH);
  if(!reduced&&btn.isConnected)raf=setTimeout(()=>requestAnimationFrame(frame),110)};
 frame(performance.now());requestAnimationFrame(()=>requestAnimationFrame(()=>btn.classList.add('in')));sfx.pop?.();
 const close=()=>{clearTimeout(raf);writeLS(key,1);btn.classList.remove('in');setTimeout(()=>btn.remove(),reduced?0:450);removeEventListener('keydown',esc,true)},esc=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();close()}};
 btn.onclick=close;addEventListener('keydown',esc,true);btn.focus({preventScroll:true})}

// ---- Drawing the room
const stars=Array.from({length:110},()=>[rnd(),rnd()*.6,.6+rnd(),rnd()*6]);
const HAND_CURSOR='url(game-art/cursor-hand.png) 9 1, pointer'; /* A1 pixel hand (art/tools/cursor-hand.py) */
let hover=null,hoverPlace=null,roomFade=1,switching=null,pills=[];
// The world behind each room (no more 80s synthwave): Dream sky (Rooftop), Cozy night (Study, Arcade), Window light
// (Café), Kawaii pastel (Plaza). Each has something under the room: a cloud, a grassy island or a soft shadow.
const BG_OF={rooftop:'city',home:'window',club:'night',spring:'sky',study:'starry',arcade:'night',cafe:'window',plaza:'kawaii'};
// The northern lights (Aurora Lookout, and the telescope): three slow curtains of thin vertical rays over a starry night.
// Each ray: a violet fringe at its foot, bright pale green above it, fading up through dim green into red at the top.
function auroraSky(c,X,Y,w,h,t,boost=0){const gr=c.createLinearGradient(0,Y,0,Y+h);gr.addColorStop(0,'#090c26');gr.addColorStop(.6,'#17204e');gr.addColorStop(1,'#283470');c.fillStyle=gr;c.fillRect(X,Y,w,h);
 for(const [u,v,sz,ph] of bgStars){c.globalAlpha=.35+.4*Math.sin(t/700+ph);c.fillStyle='#ffffff';c.fillRect(X+u*w,Y+v*h*.75,sz-1,sz-1)}c.globalAlpha=1;
 const band=[['#c79cff',.06,.5],['#a8ffcf',.14,.85],['#6cf0a6',.2,.65],['#3fc98c',.22,.4],['#2f8f78',.16,.25],['#b4507e',.12,.22],['#7a2e66',.1,.12]],rw=Math.max(2,Math.round(w/220));
 for(const [base,amp,len,sp,ph,a] of [[c===g?.36:.5,.07,c===g?.3:.36,1,0,1],[c===g?.27:.4,.05,.24,.7,2.1,.7],[c===g?.44:.6,.045,.2,1.25,4.2,.55]])for(let x=X;x<X+w;x+=rw){const u=(x-X)/w,yb=Y+h*(base+(boost*.04)+Math.sin(u*6.3+t/2600*sp+ph)*amp+Math.sin(u*17+t/1500*sp)*amp*.3),L=h*len*(.7+.3*Math.sin(u*40+t/900+ph)),br=(.5+.5*Math.sin(u*55+t/650*sp+ph))*(.55+.45*Math.sin(u*3.1+ph+t/4200))*a*(1+boost*.9);
  let y=yb;for(const [col,f,al] of band){const hh=L*f;c.globalAlpha=al*br;c.fillStyle=col;c.fillRect(x,y-hh,rw,hh);y-=hh}}c.globalAlpha=1}
// ---- Aurora Lookout life (owner, 2026-12-10: "Polish the lookout") ----
// Viewing sites gather round a campfire, and overlooks have split-rail fences (looked up first). Sit by the fire and the
// lights slowly grow brighter the longer you watch; shooting stars cross the sky now and then, more often while you
// watch, and you can click one to catch it (counted in this browser).
const look={watch:0,star:null,next:performance.now()+8000,caught:readLS('blipStarsCaught')||0,told:false};
function lookTick(now,dt){if(!theme.lookout){look.watch=0;return}const sitting=!!me.onSeat;look.watch=Math.max(0,Math.min(1,look.watch+(sitting?dt/45000:-dt/8000)));
 if(look.watch>=1&&!look.told){look.told=true;toast('The lights are dancing for you.')}
 if(!look.star&&now>look.next&&!reduced){const fromL=Math.random()<.5;look.star={u:fromL?.1+Math.random()*.4:.5+Math.random()*.4,v:.06+Math.random()*.22,dir:fromL?1:-1,at:now,dur:1100+Math.random()*500}}
 if(look.star&&now-look.star.at>look.star.dur){look.star=null;look.next=now+(sitting?6000+Math.random()*8000:14000+Math.random()*20000)}
 if(theme.lookout&&!reduced&&Math.random()<dt/2600)noise(.03,{vol:.025,freq:1800+Math.random()*1800,q:2})} // the fire crackles
function lookStarPos(X,Y,w,h){const s=look.star;if(!s)return null;const u=(performance.now()-s.at)/s.dur;return {u,x:X+w*(s.u+s.dir*u*.28),y:Y+h*(s.v+u*.1)}}
function lookStars(X,Y,w,h){const p=lookStarPos(X,Y,w,h);look.box=[X,Y,w,h];if(!p)return;const s=look.star,a=p.u<.15?p.u/.15:1-Math.max(0,p.u-.6)/.4;
 g.save();g.globalAlpha=a;const tl=w*.09;const gr=g.createLinearGradient(p.x,p.y,p.x-s.dir*tl,p.y-tl*.36);gr.addColorStop(0,'#ffffff');gr.addColorStop(1,'#ffffff00');g.strokeStyle=gr;g.lineWidth=3;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-s.dir*tl,p.y-tl*.36);g.stroke();
 g.fillStyle='#ffffff';g.beginPath();g.arc(p.x,p.y,3.5,0,7);g.fill();g.globalAlpha=a*.35;g.beginPath();g.arc(p.x,p.y,10,0,7);g.fill();g.restore()}
function catchStar(cx,cy){if(!theme.lookout||!look.star||!look.box)return false;const p=lookStarPos(...look.box);if(!p||Math.hypot(p.x-cx,p.y-cy)>48)return false;
 look.star=null;look.next=performance.now()+9000;look.caught++;writeLS('blipStarsCaught',look.caught);sfx.ding();toast(look.caught===1?'You caught a shooting star!':`You caught a shooting star! (${look.caught} caught)`);return true}
// the aurora's light moving over the snow, stronger the longer you watch
function lookGlow(i,j){const t=performance.now(),b=(.5+.5*Math.sin(t/2600+(i-j)*.45))*(.06+look.watch*.1);if(b<.01)return;const A=corner(i,j),B=corner(i+1,j),C=corner(i+1,j+1),D=corner(i,j+1);g.globalAlpha=b;quad(A,B,C,D,'#7dffc0');g.globalAlpha=1}
// Through the telescope: the sky up close, with a shooting star now and then. Click or Escape to look away.
function openScope(){closePanels();if($('scope'))return;const d=document.createElement('div');d.id='scope';const cv2=document.createElement('canvas'),cap=document.createElement('p');cap.textContent='The northern lights: green low down, red up high. Click to look away.';d.append(cv2,cap);document.body.append(d);
 let on=true,shoot=null;const close=()=>{on=false;d.remove();removeEventListener('keydown',esc,true)},esc=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();close()}};d.onclick=close;addEventListener('keydown',esc,true);
 const draw=now=>{if(!on)return;const S=Math.round(Math.min(innerWidth,innerHeight)*.78);if(cv2.width!==S){cv2.width=cv2.height=S}const c=cv2.getContext('2d');auroraSky(c,0,0,S,S,reduced?0:now,look.watch);c.fillStyle='#0b0f2a';c.beginPath();c.moveTo(0,S);for(let k=0;k<=40;k++){const u=k/40;c.lineTo(u*S,S*(.8+Math.sin(u*7)*.03))}c.lineTo(S,S);c.fill();for(let k=0;k<14;k++){const x=((k*0.137+.05)%1)*S,b=S*(.8+Math.sin(x/S*7)*.03)+2,hh=S*(.07+(k*37%11)/200);c.beginPath();c.moveTo(x,b-hh);c.lineTo(x+hh*.32,b);c.lineTo(x-hh*.32,b);c.fill()}
  if(!reduced){if(!shoot&&Math.random()<.006)shoot={x:Math.random()*S*.7+S*.2,y:Math.random()*S*.25,at:now};if(shoot){const u=(now-shoot.at)/700;if(u>1)shoot=null;else{c.strokeStyle='#ffffff';c.globalAlpha=1-u;c.lineWidth=2;c.beginPath();c.moveTo(shoot.x-u*S*.3,shoot.y+u*S*.12);c.lineTo(shoot.x-u*S*.3+S*.06,shoot.y+u*S*.12-S*.024);c.stroke();c.globalAlpha=1}}}
  requestAnimationFrame(draw)};requestAnimationFrame(draw);sfx.pop?.()}
const bgStars=Array.from({length:120},()=>[rnd(),rnd()*.7,rnd()<.15?3:2,rnd()*6]),bgBits=Array.from({length:18},()=>[rnd(),rnd(),rnd()<.5,rnd()*6]);
function drawVoid(t){const {cx,cy,rx,ry}=hole,X=cx-rx,Y=cy-ry,w=rx*2,h=ry*2,outdoor=roomKey==='plaza'||roomKey==='spring',dusk=outdoor&&todNow()==='dusk',kind=theme.lookout?'aurora':(theme.lodge||theme.hill||theme.hut||theme.pond)?'snowy':outdoor&&nightNow()?'starry':dusk?'sky':BG_OF[roomKey]||'sky';
 const L=corner(0,N),R=corner(N,0),B=corner(N,N),ux=room.ox,uy=(L[1]+R[1])/2+room.TH*2.2,urx=N*room.TW*.56,ury=N*room.TH*.42;
 const cloud=(x0,y0,s,col)=>{g.fillStyle=col;for(const [dx,dy,r] of [[0,0,1],[1.2,-.4,.8],[-1.1,.1,.7],[2,.2,.6],[-1.9,.3,.5]]){g.beginPath();g.arc(x0+dx*s,y0+dy*s,r*s,0,7);g.fill()}g.fillRect(x0-2.4*s,y0,4.8*s,.9*s)};
 if(kind==='sky'){const gr=g.createLinearGradient(0,Y,0,Y+h);gr.addColorStop(0,dusk?'#5a3a8e':'#b9a6f0');gr.addColorStop(.5,dusk?'#ff7a52':'#f4c6e6');gr.addColorStop(1,dusk?'#ffc35a':'#ffe3d0'); /* dusk (owner: "more orange like the sun's setting"): plum to sunset orange to gold */g.fillStyle=gr;g.fillRect(X,Y,w,h);if(dusk){const sx=X+w*.84,sy=Y+h*1.01,sr=h*.09;g.save();g.globalAlpha=.35;g.fillStyle='#ffd27a';g.beginPath();g.arc(sx,sy,sr*1.8,0,7);g.fill();g.globalAlpha=1;g.fillStyle='#ffdf8a';g.beginPath();g.arc(sx,sy,sr,0,7);g.fill();g.restore()} /* the setting sun, half under the horizon at the bottom of the window */
  const drift=reduced?0:(t/90)%(w+300);cloud(X+((w*.15+drift)%(w+300))-150,Y+h*.18,h*.05,dusk?'#ffc09acc':'#ffffffcc');cloud(X+((w*.75+drift*.6)%(w+300))-150,Y+h*.12,h*.04,dusk?'#ffc09aaa':'#ffffffaa');cloud(X+((w*.6+drift*.8)%(w+300))-150,Y+h*.8,h*.045,dusk?'#ffc09abb':'#ffffffbb');
  cloud(ux,uy,Math.min(urx/2.6,ury*1.6),dusk?'#ffb48a':'#ffffff')}
 else if(kind==='night'){const gr=g.createLinearGradient(0,Y,0,Y+h);gr.addColorStop(0,'#1d2a5c');gr.addColorStop(1,'#3b3a7a');g.fillStyle=gr;g.fillRect(X,Y,w,h);
  for(const [u,v,s,ph] of bgStars){g.globalAlpha=.5+.4*Math.sin(t/800+ph);g.fillStyle=s>2?'#ffe58a':'#ffffff';g.fillRect(X+u*w,Y+v*h,s,s)}g.globalAlpha=1;
  const mx=X+w-h*.16,my=Y+h*.14,mr=h*.06;g.fillStyle='#fff6d6';g.beginPath();g.arc(mx,my,mr,0,7);g.fill();g.fillStyle='#24306a';g.beginPath();g.arc(mx+mr*.38,my-mr*.3,mr*.92,0,7);g.fill();
  const au=g.createLinearGradient(0,Y+h*.08,0,Y+h*.45);au.addColorStop(0,'#7be3c000');au.addColorStop(.5,'#7be3c040');au.addColorStop(1,'#7be3c000');g.fillStyle=au;const sway=reduced?0:Math.sin(t/3000)*h*.03;
  g.beginPath();g.moveTo(X,Y+h*.3);g.bezierCurveTo(X+w*.3,Y+h*.1+sway,X+w*.6,Y+h*.42-sway,X+w,Y+h*.2);g.lineTo(X+w,Y+h*.36);g.bezierCurveTo(X+w*.6,Y+h*.56-sway,X+w*.3,Y+h*.26+sway,X,Y+h*.46);g.fill();
  g.fillStyle='#8a5a3a';g.beginPath();g.moveTo(ux-urx*.92,uy+ury*.2);g.lineTo(ux+urx*.92,uy+ury*.2);g.lineTo(ux,uy+ury*2.2);g.closePath();g.fill();g.fillStyle='#5fbf6a';g.beginPath();g.ellipse(ux,uy,urx,ury,0,0,7);g.fill();g.fillStyle='#7be37b';g.beginPath();g.ellipse(ux,uy-ury*.25,urx*.93,ury*.65,0,0,7);g.fill()}
 else if(kind==='starry'){const gr=g.createLinearGradient(0,Y,0,Y+h);gr.addColorStop(0,'#16205a');gr.addColorStop(1,'#2a2a78');g.fillStyle=gr;g.fillRect(X,Y,w,h); /* the Study: a starry night, purple clouds below, no island (the room floats on its vines) */
  for(const [u,v,s,ph] of bgStars){g.globalAlpha=.55+.4*Math.sin(t/800+ph);g.fillStyle=s>2?'#ffe58a':'#ffffff';g.fillRect(X+u*w,Y+v*h,s,s);if(s>2){g.fillRect(X+u*w-s,Y+v*h+1,s*3,1);g.fillRect(X+u*w+1,Y+v*h-s,1,s*3)}}g.globalAlpha=1;
  const mx=X+w-h*.14,my=Y+h*.13,mr=h*.06;g.fillStyle='#ffe9a8';g.beginPath();g.arc(mx,my,mr,0,7);g.fill();g.fillStyle='#16205a';g.beginPath();g.arc(mx+mr*.42,my-mr*.28,mr*.9,0,7);g.fill();
  const drift=reduced?0:(t/120)%(w+300);for(const [u,v,s,c] of [[.08,.78,.07,'#3a3a90'],[.3,.92,.09,'#33338a'],[.7,.86,.08,'#3a3a90'],[.92,.74,.06,'#33338a'],[.5,1.02,.1,'#2e2e80']])cloud(X+((w*u+drift*(.3+v*.2))%(w+300))-150,Y+h*v,h*s,c)}
 else if(kind==='city'){const gr=g.createLinearGradient(0,Y,0,Y+h);gr.addColorStop(0,'#120a2e');gr.addColorStop(.55,'#3b1f5c');gr.addColorStop(.85,'#c2457a');gr.addColorStop(1,'#ff9a6b');g.fillStyle=gr;g.fillRect(X,Y,w,h);
  for(const [u,v,s,ph] of bgStars){if(v>.45)continue;g.globalAlpha=.4+.4*Math.sin(t/900+ph);g.fillStyle='#ffffff';g.fillRect(X+u*w,Y+v*h,s-1,s-1)}g.globalAlpha=1;
  // two rows of skyline, the far one hazy, windows lit at random and twinkling slowly
  for(const [row,base,col,lit] of [[0,.78,'#2a1846',.25],[1,.9,'#170c2c',.45]]){let x=X;let k=row*31;while(x<X+w){const bw=w*(.03+((k*37)%7)/120),bh=h*(.1+((k*53)%11)/40);g.fillStyle=col;g.fillRect(x,Y+h*base-bh,bw,bh+h);
   for(let wy=Y+h*base-bh+6;wy<Y+h*base-6;wy+=9)for(let wx=x+4;wx<x+bw-4;wx+=7){const on=((Math.floor(wx*.7+wy*1.3+k))%9)<lit*9&&Math.sin(t/4000+wx+wy)>-.6;if(on){g.fillStyle=(k+wx)%3?'#ffd27a':'#ff8fd8';g.globalAlpha=.75;g.fillRect(wx,wy,3,4);g.globalAlpha=1}}x+=bw+2;k++}}
  // the penthouse tower under the room
  g.fillStyle='#1e1238';g.beginPath();g.moveTo(ux-urx*.75,uy-ury*.2);g.lineTo(ux+urx*.75,uy-ury*.2);g.lineTo(ux+urx*.62,Y+h);g.lineTo(ux-urx*.62,Y+h);g.closePath();g.fill();
  for(let r=0;r<12;r++)for(let c=-5;c<=5;c++){const wy=uy+r*16,wx=ux+c*urx*.11;if((r*7+c*3)%5===0)continue;g.fillStyle=(r+c)%4?'#ffd27a':'#59f0ff';g.globalAlpha=.5;g.fillRect(wx-3,wy,5,7);g.globalAlpha=1}}
 else if(kind==='aurora'){auroraSky(g,X,Y,w,h,reduced?0:t,look.watch);lookStars(X,Y,w,h);const hill=(y0,c,cs,f)=>{g.fillStyle=c;g.beginPath();g.moveTo(X,Y+h);for(let k=0;k<=24;k++){const u=k/24;g.lineTo(X+u*w,Y+h*(y0+Math.sin(u*f+1)*.04+Math.sin(u*f*2.7)*.02))}g.lineTo(X+w,Y+h);g.closePath();g.fill();g.strokeStyle=cs;g.lineWidth=3;g.beginPath();for(let k=0;k<=48;k++){const u=k/48,yy=Y+h*(y0+Math.sin(u*f+1)*.04+Math.sin(u*f*2.7)*.02);k?g.lineTo(X+u*w,yy):g.moveTo(X,yy)}g.stroke()};hill(.66,'#3a4482','#9aa6dc',5);hill(.76,'#5d68a8','#c4cdf0',8)}
 else if(kind==='snowy'){const gr=g.createLinearGradient(0,Y,0,Y+h);gr.addColorStop(0,'#7f95cf');gr.addColorStop(.6,'#c9d6f2');gr.addColorStop(1,'#eef3fc');g.fillStyle=gr;g.fillRect(X,Y,w,h); /* Frostfall: a pale winter sky, snowy peaks, pines and falling snow; the lodge stands on a snow bank */
  const peak=(x0,base,ww,hh,c,cs)=>{g.fillStyle=c;g.beginPath();g.moveTo(x0,base);g.lineTo(x0+ww/2,base-hh);g.lineTo(x0+ww,base);g.closePath();g.fill();g.fillStyle=cs;g.beginPath();g.moveTo(x0+ww/2,base-hh);g.lineTo(x0+ww*.62,base-hh*.68);g.lineTo(x0+ww*.54,base-hh*.72);g.lineTo(x0+ww*.46,base-hh*.64);g.lineTo(x0+ww*.38,base-hh*.7);g.closePath();g.fill()};
  for(const [u,s2] of [[-.05,.5],[.18,.7],[.42,.55],[.64,.8],[.86,.6]])peak(X+u*w,Y+h*.62,w*.34,h*.5*s2,'#a9b8e0','#ffffff');
  for(const [u,s2] of [[.04,.45],[.3,.38],[.74,.42]])peak(X+u*w,Y+h*.7,w*.26,h*.3*s2,'#93a6d6','#f4f7ff');
  g.fillStyle='#f4f7ff';g.fillRect(X,Y+h*.69,w,h*.31);
  for(let k=0;k<16;k++){const px=X+((k*.137+.05)%1)*w,py=Y+h*(.66+((k*7)%5)*.012),th=h*.07;g.fillStyle='#5f7fa0';g.beginPath();g.moveTo(px,py-th);g.lineTo(px+th*.32,py);g.lineTo(px-th*.32,py);g.closePath();g.fill()}
  g.fillStyle='#ffffff';g.beginPath();g.ellipse(ux,uy+ury*.15,urx*1.05,ury*.85,0,0,7);g.fill();g.fillStyle='#dbe4f5';g.beginPath();g.ellipse(ux,uy+ury*.55,urx*.95,ury*.35,0,0,7);g.fill();
  g.fillStyle='#ffffff';for(let k=0;k<70;k++){const sx2=X+((k*.618)%1)*w+Math.sin(t/1400+k)*10,sy2=Y+((((reduced?0:t/9000)+k*.0731)%1))*h,r=1.5+(k%3);g.globalAlpha=.85;g.fillRect(sx2,sy2,r,r)}g.globalAlpha=1}
 else if(kind==='kawaii'){g.fillStyle='#e3f6ec';g.fillRect(X,Y,w,h);g.fillStyle='#c9ecd8';const s=26;for(let yy=Y+10;yy<Y+h;yy+=s)for(let xx=X+10+((Math.round((yy-Y)/s))%2)*s/2;xx<X+w;xx+=s){g.beginPath();g.arc(xx,yy,3,0,7);g.fill()}
  g.fillStyle='#00000018';g.beginPath();g.ellipse(ux,uy,urx,ury*.7,0,0,7);g.fill()}
 else{const gr=g.createRadialGradient(cx,cy-h*.05,20,cx,cy,w*.7);gr.addColorStop(0,'#fff2e6');gr.addColorStop(.6,'#f6d6ea');gr.addColorStop(1,'#d9c6f2');g.fillStyle=gr;g.fillRect(X,Y,w,h);
  for(const [u,v,heart,ph] of bgBits){const yy=Y+((v*h-(reduced?0:t/40))%h+h)%h,xx=X+u*w+Math.sin(t/1200+ph)*8;g.globalAlpha=.55;
   if(heart){g.fillStyle='#ff9fd8';[[1,0],[3,0],[0,1],[1,1],[2,1],[3,1],[4,1],[1,2],[2,2],[3,2],[2,3]].forEach(([a,b])=>g.fillRect(xx+a*3,yy+b*3,3,3))}else{g.fillStyle='#ffffff';g.fillRect(xx,yy+3,9,3);g.fillRect(xx+3,yy,3,9)}}g.globalAlpha=1;
  g.fillStyle='#00000014';g.beginPath();g.ellipse(ux,uy,urx,ury*.7,0,0,7);g.fill()}}
// Rooms rebuilt from the owner's reference art have taller walls (theme.wallH × the usual height).
function drawRoom(t){const W0=room.wall;room.wall=Math.round(W0*(theme.wallH||1)/room.P)*room.P;try{drawRoomInner(t)}finally{room.wall=W0}}
let clubScreens=true; // The Club's look: Milkdrop wall screens instead of panelling and lights (see clubScreenWall). The browser preview can still show the old walls with ?wall=panels etc.
function drawRoomInner(t){const {TW,TH,wall}=room,L=corner(0,N),T=corner(0,0),R=corner(N,0),B=corner(N,N);
 quad(L,B,[B[0],B[1]+TH*.6],[L[0],L[1]+TH*.6],theme.slab?.[0]||(theme.neon?'#21163f':'#9b5f8f'));quad(B,R,[R[0],R[1]+TH*.6],[B[0],B[1]+TH*.6],theme.slab?.[1]||(theme.neon?'#2b1d52':'#c27aac'));if(theme.base==='vines')drawVines(L,B,R,t);
 const wp=(a,h)=>[lerp(T[0],R[0],a),lerp(T[1],R[1],a)-h],lp=(a,h)=>[lerp(L[0],T[0],a),lerp(L[1],T[1],a)-h],P=room.P;
 if(!theme.noWalls){
 quad(L,T,[T[0],T[1]-wall],[L[0],L[1]-wall],theme.walls[0]);quad(T,R,[R[0],R[1]-wall],[T[0],T[1]-wall],theme.walls[1]);
 g.strokeStyle=theme.trim;g.lineWidth=room.P;if(theme.neon&&!(theme.club&&clubScreens)){g.shadowColor=CYAN;g.shadowBlur=10}g.beginPath();g.moveTo(L[0],L[1]-wall);g.lineTo(T[0],T[1]-wall);g.lineTo(R[0],R[1]-wall);g.stroke();g.shadowBlur=0;
 // wall panel seams every two tiles, a pixel baseboard and a lit top trim
 g.fillStyle='#00000018';if(!(theme.club&&clubScreens))for(let k=2;k<N;k+=2){const [ax,ay]=corner(0,k),[bx,by]=corner(k,0);g.fillRect(ax,ay-wall,P,wall);g.fillRect(bx-P,by-wall,P,wall)}
 quad(L,T,[T[0],T[1]-P*2],[L[0],L[1]-P*2],'#00000026');quad(T,R,[R[0],R[1]-P*2],[T[0],T[1]-P*2],'#0000001f');
 if(!(theme.club&&clubScreens)){quad([L[0],L[1]-wall],[T[0],T[1]-wall],[T[0],T[1]-wall+P],[L[0],L[1]-wall+P],'#ffffff55');quad([T[0],T[1]-wall],[R[0],R[1]-wall],[R[0],R[1]-wall+P],[T[0],T[1]-wall+P],'#ffffff66');}
 if(theme.sky){const fr=[wp(.54,wall*.28),wp(.86,wall*.28),wp(.86,wall*.84),wp(.54,wall*.84)];quad(...fr,'#7a5aa8');quad(wp(.56,wall*.32),wp(.84,wall*.32),wp(.84,wall*.8),wp(.56,wall*.8),'#1c0d3d');
  for(let k=0;k<7;k++){const [sx,sy]=wp(.58+k*.04,wall*(.4+.06*((k*3)%5)));g.fillStyle='#e6fdff';g.globalAlpha=.5+.5*Math.sin(t/500+k);g.fillRect(sx,sy,P,P)}g.globalAlpha=1;
  const [mx1,my1]=wp(.7,wall*.32),[mx2,my2]=wp(.7,wall*.8);g.fillStyle='#7a5aa8';g.fillRect(mx1-P/2,my2,P,my1-my2);quad(wp(.56,wall*.57),wp(.84,wall*.57),wp(.84,wall*.57-P),wp(.56,wall*.57-P),'#7a5aa8')}
 if(theme.cafe)drawCafeWall(wp);if(theme.club){drawClubWall(wp,t);drawClubLeftWall(lp,t)}if(theme.spring)drawSpringWalls(wp,lp,t);if(theme.studyWalls)drawStudyWalls(wp,lp,t);if(theme.club)drawClubExtras(wp,lp,t);if(theme.arcadeWalls)drawArcadeWalls(wp,lp,t);if(theme.cafeExtras)drawCafeExtras(wp,lp,t);if(theme.lodge)drawLodgeWalls(wp,lp,t);if(theme.hut)drawHutWalls(wp,lp,t);}
 else{g.strokeStyle=theme.trim;g.globalAlpha=.6;g.lineWidth=room.P;g.beginPath();g.moveTo(...L);g.lineTo(...T);g.lineTo(...R);g.stroke();g.globalAlpha=1}
 if(XM&&!theme.noWalls)XM.walls(t,roomKey,XMK,wp,lp,room.wall);
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)tile(i,j,theme.tileOf?theme.tileOf(i,j):theme.floor[(i+j)%2],theme.line);
 if(theme.floorFx)for(let i=0;i<N;i++)for(let j=0;j<N;j++)theme.floorFx(i,j);
 if(theme.rug){const [i0,j0,w,d,c1,c2,l]=theme.rug;for(let i=i0;i<i0+w;i++)for(let j=j0;j<j0+d;j++)tile(i,j,(i+j)%2?c2:c1,l)}
 if(placing&&hover&&theme.home&&!homeOwner){const ok=canPlace(placing,hover[0],hover[1],placeFlip);for(const [a,b] of footprint(placing,hover[0],hover[1],placeFlip))if(a<N&&b<N)tile(a,b,ok?'#7be37b99':'#ff6b8a99',ok?'#3f8f1f':'#b8337f',false)}
 else if(hover&&free(hover[0],hover[1]))tile(hover[0],hover[1],'#59f0ff55','#59f0ff');
 if(picked&&!placing&&theme.home&&DECOR[picked.id])for(const [a,b] of footprint(picked.id,picked.i,picked.j,picked.f))if(a<N&&b<N)tile(a,b,'#59f0ff44','#59f0ff',false); // the selected piece
 const fitems=theme.furni.map(f=>{const [kind,i,j,w,d,k,fl]=f;return {f,fp:[i-.5,i+w-.5,j-.5,j+d-.5],flat:k===-1,draw:()=>{const s=turnScale(f[7],fl);if(s===1)return FURNI[kind](i,j,w,d,t);mirrored(i,j,s,()=>FURNI[kind](i,j,fl?d:w,fl?w:d,t))}}}),items=fitems.slice();
 // drinks and food on a desk draw after it (same tile, so the footprint sort can't tell)
 for(const it of fitems){const k=it.f[0].slice(2);if(!DECOR[k]?.small)continue;it.after=fitems.find(o=>o!==it&&SURFACES[o.f[0].slice(2)]&&it.f[1]>=o.f[1]&&it.f[1]<o.f[1]+o.f[3]&&it.f[2]>=o.f[2]&&it.f[2]<o.f[2]+o.f[4])||null}
 for(const e of [me,...ents]){if(theme.club&&(e.onSeat?.dj||e===clubOwnerHere()))continue;const seat=e.onSeat&&fitems.find(x=>x.f===e.onSeat.f);items.push({fp:seat?seat.fp:[e.i-.3,e.i+.3,e.j-.3,e.j+.3],after:seat||null,draw:()=>drawPerson(e,t)})}
 if(theme.balcony)items.push(...railItems());
 if(theme.spring)for(const [a,b] of rimPoints(true))items.push({fp:[a-.15,a+.15,b-.15,b+.15],draw:()=>drawRock(a,b)});
 if(roomKey==='plaza'&&spookyNow())for(const [a,b,s] of PUMPKINS)items.push({fp:[a-.2,a+.2,b-.2,b+.2],draw:()=>drawPumpkin(a,b,s,t)});
 if(XM&&roomKey!=='home')XM.items(items,t,roomKey,XMK);
 pills=[];const lit=!decorating&&hoverPlace?.f;sortByFootprint(items).forEach(it=>lit&&it.f===lit?glowDraw(it.draw,it.f):it.draw());if(theme.club){drawClubCeiling(t);drawClubShow(t);drawClubConfetti(t)}if(theme.lights)drawFestoon(theme.lights,t);if(theme.pendants)drawPendants(theme.pendants,t);if(theme.bunting)drawBunting(theme.bunting,t);if(roomKey==='plaza'&&nightNow())drawPlazaNight(t);drawTimeOfDay(t);if(roomKey==='plaza'&&spookyNow())drawSpookyPlaza(t);if(XM)XM.over(t,roomKey,XMK);if(theme.home&&!homeOwner)drawHeld(t);if(picked)floatBar();const ps=pills;overlays.push(()=>{for(const p of ps)timerPill(...p)})}  // timers go on top, crisp
function drawPerson(e,t){if(e.me&&(!showMe||hatchHideMe))return;const P=room.P,[x0,y0]=iso(e.i,e.j),x=Math.round(x0/P)*P,y=Math.round(y0/P)*P,w=30*P*(e.me?ADMIN.size:1),moving=Math.hypot(e.ti-e.i,e.tj-e.j)>.02,em=e.emote&&t<e.emote.until?e.emote.kind:null;
 // M1 (owner-approved 2026-12-09): held frames of 83 ms, whole game pixels. Walking: squash 2 frames, stretch 1, up 3 for 2,
 // down to 1, land squash 2, settle 1. Standing: up 1 for 5 frames, down for 7, each Blip on its own beat. Reduced motion: still.
 const F=Math.floor(t/83),HOP=[[0,-1],[0,-1],[0,1],[3,0],[3,0],[1,0],[0,-1],[0,-1],[0,0]];let gs=0,hop=0,tilt=0,squash=0,dy=0;
 if(moving&&!reduced){const [u,s]=HOP[F%9];hop=u*P;gs=s}
 else if(!reduced&&!em&&!poolAt(e.i,e.j)){let k=0;for(const c of String(e.id||e.name||''))k=(k*31+c.charCodeAt(0))%997;hop=(F+k)%12<5?P:0}
 if(e.sk&&theme.pond){hop=0;gs=0;if(!reduced){const hy=Math.cos(e.sk.h)+Math.sin(e.sk.h);tilt=e.sk.lean*(hy>0?-1:1);squash=(e.sk.push||0)*.22}} /* skating: no walking hop; lean into the turn, a little dip on each stride */
 const sty=styOf(e);
 if(em==='dance'&&!reduced){const d=sty.d;if(d==='spin'){hop=Math.abs(Math.sin(t/160))*room.TH*.2;e.dir=Math.sin(t/240)<0?-1:1}else if(d==='wiggle'){hop=Math.abs(Math.sin(t/120))*room.TH*.12;tilt=Math.sin(t/70)*.22}else if(d==='robot'){hop=(Math.floor(t/250)%2)*room.TH*.18;tilt=((Math.floor(t/500)%3)-1)*.12}else if(d==='float'){hop=(Math.sin(t/420)*.5+.5)*room.TH*.55;tilt=Math.sin(t/840)*.06}else{hop=Math.abs(Math.sin(t/180))*room.TH*.3;tilt=Math.sin(t/180)*.15}}
 if(theme.club&&club.cur&&!reduced&&!moving&&em!=='sit'&&e.i>=1&&e.i<9&&e.j>=2){ // Blips on the dance floor give a small bounce on the real beat, only while the beat is locked and the music is loud (sparingly, owner 2026-11-07)
  const nowB=performance.now();if(beatTrack.locked(nowB)){const loud=clamp(((clubSig.energy||0)-.28)*1.7);if(loud>0)hop=Math.max(hop,Math.abs(Math.sin(clubBeat(nowB)*Math.PI))*room.TH*.2*loud)}}
 if(em==='sit'){squash=.6;dy=e.onSeat||e.seat?room.TH*.3:-room.TH*.05} /* on a chair or at a desk: up on the seat (owner, 2026-10-28) */
 if(em==='wave'&&!reduced)hop=Math.abs(Math.sin((t-e.emote.start)/120))*room.TH*.2;
 const dw=gs<0?2*P:gs>0?-P:0,dh=gs<0?-P:gs>0?2*P:0;
 if(e.shake&&t<e.shake)tilt=Math.sin(t/25)*.25;
 const img=e.img||sprite(e.me?myLook:BlipLooks.accountLook(e.look,e.id),styOf(e).h);
 if(poolAt(e.i,e.j)){const h=w*ASPECT,wl=Math.round((y-room.TH*.2+(reduced?0:Math.sin(t/700+e.i*2)*P))/P)*P;g.save();g.beginPath();g.rect(x-w,wl-h*2,w*2,h*2);g.clip();drawBlip(img,x,wl+Math.round(h*(e.npc?5:6)/25/P)*P,w,{flip:e.dir<0,tilt});g.restore();
  g.strokeStyle='#e8fbff';g.globalAlpha=.85;g.lineWidth=P;g.beginPath();g.ellipse(x,wl,w*.4,room.TH*.2,0,0,7);g.stroke();g.globalAlpha=1}
 else{hop=Math.round(hop/P)*P;g.fillStyle='#00000030';g.beginPath();g.ellipse(x,y,Math.max(w*.32-hop,P*3),w*.12,0,0,7);g.fill(); /* M1: the shadow stays down and shrinks as you rise */
 drawBlip(img,x,y-hop-dy,w,{flip:e.dir<0,tilt,squash,dw,dh});if(fxOn(e).has('beard')){/* Santa Beard (owner, 2026-12-10): on the lower half of each Blip's face, from its head point in blip-fit.js */const k=1-squash*.3,A=BlipFit.anchor(art,e.me?myLook:BlipLooks.accountLook(e.look,e.id)),H=30*ASPECT,r0=A.top+(H-A.top)*.5;g.save();g.translate(x,y-hop-dy-dh);if(tilt)g.rotate(tilt);pxRows(SANTA_BEARD,{k:'#1a1030',w:'#ffffff',s:'#d8d4e8'},Math.round((A.cx-15)*P)-P*5,Math.round((-w*ASPECT*k+r0*P*k)/P)*P,P);g.restore()}if(sty.h!=='none'){const k=1-squash*.3;g.save();g.translate(x,y-hop-dy-dh);if(tilt)g.rotate(tilt);{const A=BlipFit.hat(art,e.me?myLook:BlipLooks.accountLook(e.look,e.id),sty.h);BlipStyle.drawHat(g,sty.h,Math.round((A.cx-15)*P),Math.round((-w*ASPECT*k+A.top*P*k)/P)*P,P,t,A.grow)} /* each form's own head height: blip-fit.js */;g.restore()}if(e.cup)drawCup(e,x,y-hop-dy,w,t)}
 if(em==='wave')overlays.push(()=>{if(!waveImg.complete||!waveImg.naturalWidth)return;g.save();g.imageSmoothingEnabled=false;g.drawImage(waveImg,10,13,60,64,Math.round((x+w*.45)/P-7.5)*P,Math.round((y-w*.75-hop)/P-16)*P,15*P,16*P);g.restore()}); // the approved gold hand from the Emotes menu (A2), 1 sheet unit = 1 game pixel
 if(theme.study){const live=e.me?myFocus.active:e.study?.mode==='focus',ms=e.me?myFocus.remaining-(performance.now()-myFocus.at):e.study?.left;if(e.me?myFocus.active||myBreakUntil>Date.now():e.study)pills.push([x,y-w*ASPECT-hop-6,ms,live])}
 overlays.push(()=>{g.save();g.font='600 11px -apple-system,system-ui,sans-serif';const label=e.me?'You':e.name,lw=g.measureText(label).width+12;g.fillStyle='#2a1246cc';g.beginPath();g.roundRect(x-lw/2,y+4,lw,16,8);g.fill();g.fillStyle=BlipStyle.nameColour(sty.n,e.colour||'#fff',reduced?0:t);if(sty.n==='glow'||sty.n==='gold'){g.shadowColor=sty.n==='gold'?'#ffc93d':'#59f0ff';g.shadowBlur=6}g.textAlign='center';g.fillText(label,x,y+16);g.shadowBlur=0;g.restore()})}

// A place you can click gets a 1-pixel pink outline while the pointer is on it (owner, 2026-10-29, audit E): the piece is
// drawn on its own layer, then stamped four times offset in pink under itself.
let glowCv=null;function glowDraw(fn,key){const c=glowCv||(glowCv=document.createElement('canvas')),base=g;if(c.width!==lowCv.width||c.height!==lowCv.height){c.width=lowCv.width;c.height=lowCv.height}
 const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.setTransform(base.getTransform());x.imageSmoothingEnabled=false;g=x;try{fn()}finally{g=base}
 /* A1 (approved 2026-12-09, Design/ui/a1-stations.png): a gold glow, no ink line: a pale gold ring 2 game pixels out,
    a gold ring 1 pixel out, the piece itself a little lit; the label sits above the piece (placeGlowTip) */
 const t=glowTint||(glowTint=document.createElement('canvas'));if(t.width!==c.width||t.height!==c.height){t.width=c.width;t.height=c.height}
 const y=t.getContext('2d'),tint=col=>{y.globalCompositeOperation='copy';y.drawImage(c,0,0);y.globalCompositeOperation='source-in';y.fillStyle=col;y.fillRect(0,0,t.width,t.height);y.globalCompositeOperation='source-over'};
 base.save();base.setTransform(1,0,0,1,0,0);base.imageSmoothingEnabled=false;
 tint('#fff2a8');base.globalAlpha=.75;for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)if((dx||dy)&&Math.abs(dx)+Math.abs(dy)<=3)base.drawImage(t,dx,dy);
 tint('#fdd94a');base.globalAlpha=1;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy)base.drawImage(t,dx,dy);
 base.filter='brightness(1.1)';base.drawImage(c,0,0);base.filter='none';base.restore();
 if(key!==glowKey||performance.now()-glowAt>400){glowKey=key;glowAt=performance.now();try{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let x0=1e9,y0=1e9,x1=-1;for(let yy=0;yy<c.height;yy++)for(let xx=0;xx<c.width;xx++)if(d[(yy*c.width+xx)*4+3]){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(yy<y0)y0=yy}glowBox=x1<0?null:{cx:(x0+x1+1)/2,top:y0}}catch{glowBox=null}}
 placeGlowTip()}
let glowTint=null,glowBox=null,glowKey=null,glowAt=0;
function placeGlowTip(){const tip=$('hint-tip');if(!hoverPlace||!glowBox||tip.hidden)return;const P=room.P;tip.classList.add('anchored');tip.style.left=Math.round(glowBox.cx*P)+'px';tip.style.top=Math.round((glowBox.top-3)*P)+'px'}
function drawPixelRoom(t){const P=room.P,w=Math.ceil(W/P)+1,h=Math.ceil(H/P)+1;if(lowCv.width!==w||lowCv.height!==h){lowCv.width=w;lowCv.height=h}
 lowG.setTransform(1/P,0,0,1/P,0,0);lowG.clearRect(0,0,W+P,H+P);lowG.imageSmoothingEnabled=false;overlays=[];g=lowG;try{drawRoom(t)}finally{g=G0}
 G0.save();G0.imageSmoothingEnabled=false;G0.drawImage(lowCv,0,0,w,h,0,0,w*P,h*P);G0.restore();for(const o of overlays)o()}

// open 0..1 breaks the pane out (pieces fall back into the monitor, nearest the impact first, and the world shows only
// where a piece has left); crack 0..1 is the impact: a flash and a jolt, then cracks run out from where Blip landed,
// along the pane edges and round the outline. Run backwards when leaving, the pieces fly back and the cracks close.
function setImpact(I){const h=hole;if(h.I&&h.I[0]===I[0]&&h.I[1]===I[1])return;h.I=I;const D=Math.max(...h.cells.map(c=>Math.hypot(c.c[0]-I[0],c.c[1]-I[1])));
 for(const c of h.cells){const d=Math.hypot(c.c[0]-I[0],c.c[1]-I[1])/D;c.crackAt=d*.8;c.delay=d*.5+c.jit*.08}
 let best=0,bd=1e9;h.pts.forEach(([x,y],k)=>{const d=Math.hypot(x-I[0],y-I[1]);if(d<bd){bd=d;best=k}});h.near=best}
function crackPath(seg,u){const n=(seg.length-1)*clamp(u);if(n<=0)return;g.moveTo(...seg[0]);const k=Math.floor(n),f=n-k;for(let i=1;i<=k;i++)g.lineTo(...seg[i]);if(f>0&&seg[k+1])g.lineTo(lerp(seg[k][0],seg[k+1][0],f),lerp(seg[k][1],seg[k+1][1],f))}
function glassStroke(w=1.3){g.lineCap='round';g.lineJoin='round';g.strokeStyle='#1a1030';g.globalAlpha=.45;g.lineWidth=w+1.6;g.stroke();g.strokeStyle='#ffffff';g.globalAlpha=.95;g.lineWidth=w;g.shadowColor=CYAN;g.shadowBlur=6;g.stroke();g.shadowBlur=0;g.globalAlpha=1}
function drawOpening(t,open,crack){const {pts,inner,V,cy,cells,I}=hole,P=pts,n=P.length;if(open<=0&&crack<=0)return;
 const entering=state==='entering',jolt=entering&&!reduced&&open<=0&&crack<.3?(1-crack/.3)*3:0;
 g.save();if(jolt)g.translate((Math.random()-.5)*jolt*2,(Math.random()-.5)*jolt*2);
 if(entering&&crack<.45){const a=1-crack/.45,r=24+crack*260,gr=g.createRadialGradient(I[0],I[1],0,I[0],I[1],r);gr.addColorStop(0,`rgba(255,255,255,${.75*a})`);gr.addColorStop(.4,`rgba(170,245,255,${.3*a})`);gr.addColorStop(1,'rgba(170,245,255,0)');g.fillStyle=gr;g.beginPath();g.arc(I[0],I[1],r,0,7);g.fill()}
 const live=cells.map(c=>[c,clamp((open-c.delay)/(1-c.delay))]),gone=live.filter(([,f])=>f>0);
 g.save();pathOf(pts);g.clip();
 if(gone.length||WINDOWED){g.save();g.beginPath();if(WINDOWED)g.rect(0,0,W,H);else for(const [c] of gone)g.rect(c.x-.5,c.y-.5,c.w+1,c.h+1);g.clip(); /* windowed: no pane pieces, the whole window is the room */
  g.save();pathOf(inner);g.clip();drawVoid(t);g.save();g.globalAlpha=clamp((open-.3)/.5)*roomFade;const slide=reduced?0:(1-easeOut(clamp((open-.3)/.5)))*room.TH*2;g.translate(0,slide+(reduced?0:Math.sin(t/1600)*2));drawPixelRoom(t);g.restore();drawBubbles();g.restore();
  // depth walls: the bottom edges catch the light, the top edges sit in shadow
  for(let k=0;k<n;k++){const a=P[k],b=P[(k+1)%n],ia=inner[k],ib=inner[(k+1)%n],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=Math.abs(b[0]-a[0]),dy=Math.abs(b[1]-a[1]);
   const lit=dx>dy?(my>cy?.95:.08):dy>dx*2?.35:my>cy?.7:.25,gr=g.createLinearGradient(mx,my,(ia[0]+ib[0])/2,(ia[1]+ib[1])/2);gr.addColorStop(0,`hsl(285 38% ${10+lit*30}%)`);gr.addColorStop(1,`hsl(265 45% ${5+lit*10}%)`);quad(a,b,ib,ia,gr)}
  if(!WINDOWED){g.save();pathOf(inner);g.strokeStyle=CYAN;g.globalAlpha=.45;g.lineWidth=1.2;g.shadowColor=CYAN;g.shadowBlur=10;g.stroke();g.restore()}g.restore()}
 // panes still in place: your real screen with cracks running along their edges; the next to go shiver first
 const s=snapScale;g.beginPath();
 const panes=[];for(const [c,f] of live){if(f>0||c.crackAt>crack*1.15)continue;const set=clamp((crack*1.15-c.crackAt)/.15);let x=c.x+(c.jit-.5)*3*set,y=c.y+c.rot*3*set;
  if(open>c.delay-.06&&!reduced){x+=(Math.random()-.5)*2.5;y+=(Math.random()-.5)*2.5}
  if(snap)g.drawImage(snap,c.x*s,c.y*s,c.w*s,c.h*s,x,y,c.w,c.h);g.fillStyle=`rgba(255,255,255,${(.03+c.jit*.07)*set})`;g.fillRect(x,y,c.w,c.h);panes.push([x,y,c])}
 g.beginPath();for(const [x,y,c] of panes)g.rect(x+.5,y+.5,c.w-1,c.h-1);
 glassStroke(1);
 // pieces breaking loose and falling toward the vanishing point
 for(const [c,f] of gone){if(f>=1)continue;const k=1-f*.75,px=V[0]+(c.c[0]-V[0])*k,py=V[1]+(c.c[1]-V[1])*k+f*f*40,w=c.w*k,h=c.h*k;
  g.save();g.translate(px,py);g.rotate(c.rot*f);g.globalAlpha=1-f*.85;
  if(snap)g.drawImage(snap,c.x*s,c.y*s,c.w*s,c.h*s,-w/2,-h/2,w,h);else{g.fillStyle='rgba(255,255,255,.14)';g.fillRect(-w/2,-h/2,w,h)}
  g.fillStyle=`rgba(255,255,255,${.1+f*.15})`;g.fillRect(-w/2,-h/2,w,h*.16);g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=1;g.strokeRect(-w/2+.5,-h/2+.5,w-1,h-1);g.restore()}
 g.restore();
 // the outline cracks round from the impact both ways, then fault lines run off across the screen
 const m=clamp(crack/.75)*n/2;g.beginPath();for(const dir of [1,-1]){let k=hole.near;g.moveTo(...P[k]);for(let i=0;i<m;i++){const a=P[(k+n)%n],b=P[(k+dir+n)%n],f=Math.min(1,m-i);g.lineTo(lerp(a[0],b[0],f),lerp(a[1],b[1],f));k+=dir}}glassStroke(1.4);
 g.beginPath();for(const seg of hole.rays)crackPath(seg,(crack-.35)/.65);glassStroke(1.3);
 if(open>0){g.save();g.globalAlpha=clamp(open/.6);pathOf(pts);g.strokeStyle='#fff6fb';g.lineWidth=2;g.shadowColor='#ffffff';g.shadowBlur=8;g.lineJoin='miter';g.stroke();g.restore()}
 g.restore()}


// ---- The walk: out of the LCD, hop down, hop to the opening, dive in (and the reverse).
const DESK_W=Math.max(72,lcd.r*1.6);
const ground=()=>[lcd.x+(lcd.x>W/2?-1:1)*lcd.r*.4,Math.min(H-50,lcd.y+lcd.r+110)];
const edgeTarget=()=>{let best=hole.perim[0],bd=1e9;for(const p of hole.perim){const d=Math.hypot(p[0]-lcd.x,p[1]-lcd.y);if(d<bd){bd=d;best=p}}return [best[0]+(hole.cx-best[0])*.04,best[1]+(hole.cy-best[1])*.04]};
const arc=(a,b,u,hgt)=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)-Math.sin(Math.PI*u)*hgt];
function hops(a,b,u,n,hgt){const k=Math.min(n-1,Math.floor(u*n)),f=u*n-k,p0=[lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)],p1=[lerp(a[0],b[0],(k+1)/n),lerp(a[1],b[1],(k+1)/n)];return {pos:arc(p0,p1,ease(f),hgt),land:f<.12||f>.9}}
function lcdStatic(a){if(a<=0)return;g.save();g.beginPath();g.arc(lcd.x,lcd.y,lcd.r*.98,0,7);g.clip();g.globalAlpha=a;for(let n=0;n<160;n++){g.fillStyle=Math.random()<.5?'#ffffff':'#1c0d3d';g.fillRect(lcd.x-lcd.r+Math.random()*lcd.r*2,lcd.y-lcd.r+Math.random()*lcd.r*2,3,2)}g.restore()}

// Entering (ms): 0 step out · 700 hop down · 1300 hops to the edge · 2200 she lands: flash, jolt, cracks run out · 2650 the pane breaks out · 3150 dive · 3750 in.
let state='entering',t0=performance.now(),last=t0,played={},showMe=false;
const once=(k,fn)=>{if(!played[k]){played[k]=true;fn()}};
// browser preview only: ?freeze=<ms> holds the entering timeline at that moment (add &leave=1 for the leaving one)
const FREEZE=!window.worldWin&&q.get('freeze')?+q.get('freeze'):-1;
// Keep the world fluid while people move or play. A settled room needs fewer full-canvas redraws, and a background
// world needs fewer still. The opening and exit animations retain their full rate. Movement uses elapsed time.
let lastInteraction=performance.now();
for(const event of ['pointerdown','keydown','wheel'])addEventListener(event,()=>{lastInteraction=performance.now()},{passive:true});
function roomFrameMs(now){if(document.hidden)return 250;if(!document.hasFocus())return 100; /* 4 fps hidden; 10 behind another app, so friends still move smoothly enough (Claude, 2026-10-29: was 4) */
 const moving=[me,...ents].some(e=>Math.abs(e.ti-e.i)>.02||Math.abs(e.tj-e.j)>.02||(e.sk&&BlipPond.speed(e.sk)>.05));
 return moving||game||switching||coin||sparks.length||bubbles.length||theme.club||now-lastInteraction<3000?32:66} /* settled: 15 fps keeps the water, lights and ghosts from stuttering */
function frame(now){requestAnimationFrame(frame);if(innerWidth!==W||innerHeight!==H)resize();if(state==='room'&&now-last<roomFrameMs(now))return;const dt=Math.min(250,now-last);last=now;const t=FREEZE>=0&&state===(q.get('leave')?'leaving':'entering')?FREEZE:now-t0;g.clearRect(0,0,W,H);
 if(state==='entering')enter(t,now);else if(state==='room')inRoom(now,dt);else if(state==='leaving')leave(t,now)}
function enter(t,now){if(reduced||WINDOWED||hatchHideMe){const o=clamp(t/400);drawOpening(now,o,1);if(o>=1)arrive();return}
 const G=ground(),T=edgeTarget();lcdStatic(clamp(1-t/1600)*.8);
 setImpact(T);drawOpening(now,clamp((t-2650)/800),clamp((t-2200)/450));if(t>2200){once('thud',sfx.bump);once('crack',sfx.crack)}if(t>2650)once('shatter',sfx.shatter);
 let pos,w=DESK_W,sq=0;const flip=T[0]<G[0];
 if(t<700){const u=easeOut(t/700);pos=[lcd.x,lcd.y+lcd.r*.15-u*8];w=lerp(lcd.r*1.55,DESK_W*1.15,u);once('pop',sfx.pop)}
 else if(t<1300){const u=(t-700)/600;pos=arc([lcd.x,lcd.y+lcd.r*.15-8],G,ease(u),70);w=lerp(DESK_W*1.15,DESK_W,u);once('hop0',sfx.hop)}
 else if(t<2200){const h=hops(G,T,(t-1300)/900,3,60);pos=h.pos;sq=h.land?.5:0;if(h.land)once('h'+Math.floor((t-1300)/300),sfx.hop)}
 else if(t<3150){pos=T;sq=t<2320?.8:0}
 else if(t<3750){const u=ease((t-3150)/600),[sx,sy]=iso(me.i,me.j);pos=arc(T,[sx,sy],u,140);w=lerp(DESK_W,30*room.P,u);once('dive',sfx.ding)}
 else{arrive();return}
 // stepping out of the LCD she's centred on it; once she lands, her feet are on the ground
 const off=t<700?w*ASPECT*.5:t<1300?lerp(w*ASPECT*.5,0,(t-700)/600):0;drawBlip(sprite(myLook),pos[0],pos[1]+off,w,{flip,squash:sq})}
function arrive(){if(!arrive.bannered&&!MAP.open){arrive.bannered=true;setTimeout(seasonRibbon,900)} /* the season banner, once per arrival in the world (after the opening map, when there is one) */
if(MAP.pending){const k=MAP.pending;MAP.pending=null;setTimeout(()=>{closeMap();goRoom(k)},0)} /* picked on the map while walking in */
 if(q.get('decor')==='1'&&theme.home&&!homeOwner)setTimeout(()=>{if($('decor').hidden)openDecor()},450); /* Travel map › Your Room › Decorate */
if(FREEZE>=0&&q.get('leave'))setTimeout(leaveStart,300);state='room';showMe=true;$('hud').hidden=false;placeHud();requestAnimationFrame(()=>$('hud').classList.add('on'));if(!theme.pond)$('say-text').focus();greet()}
function greet(){if(theme.club)setTimeout(offerMySong,1800);setTimeout(arrivalBadges,2600);if(theme.study)setTimeout(studyPrompt,700);if(SOLO){if(!greet.soloShown){greet.soloShown=true;setTimeout(()=>toast('Exploring on your own. Sign in to Blip Online in Settings to see your friends here.'),600)}return}if(SPACE){const n=ents.map(e=>e.name);setTimeout(()=>toast(n.length?`Hanging out with ${n.length<3?n.join(' and '):n.slice(0,-1).join(', ')+' and '+n[n.length-1]}.`:roomKey==='home'?(homeOwner?`${homeOwner.name}’s room. ${homeOwner.name} isn’t here right now.`:'Your room. Friends can drop by from the Rooms list or your card.'):(!spaceLabel||spaceLabel==='everyone online'?`Nobody else is in ${theme.name} right now. Anyone online who comes in shows up here (10 per server).`:/private server/.test(spaceLabel)?`Nobody else is in ${theme.name} yet. Friends can join from their Rooms menu.`:`Nobody else is in ${theme.name} yet. Friends from your chat appear when they press Hang out.`)),600);return}
 if(theme.study){const b=ents.find(e=>e.study?.mode==='break')||ents[0];if(b)setTimeout(()=>say(b,theme.greet),800);return} /* the timer picker opens by itself; no second hint (owner, 2026-11-03, Study A) */
 if(ents[0])setTimeout(()=>say(ents[0],'yo, you made it (Y)'),500);if(ents[1])setTimeout(()=>say(ents[1],theme.greet),1700);
 if(theme.club){setTimeout(()=>toast('The Club: click the decks to see what’s playing or share a song, and the speakers for the Dance-off. Everyone in here hears the same song.'),3200)}
 if(theme.spring){setTimeout(()=>toast('The Hot Spring: walk into the water to soak.'),3200)}
 if(theme.cafe){setTimeout(()=>say(barista,'hiii! what can I get you? ☕'),2600);if((readLS('blipRoomTips')||[]).includes('cafe'))setTimeout(()=>toast('The Café: click the counter to order a drink, or a table for games. Treat a friend from their card.'),3200)}} /* on a first visit the sparkles show the same thing (roomTips) */
let lastGuard=0;
// A4 room doors (owner-approved still Design/ui/a4-doors.png and M2 rules, 2026-12-09): every room change closes two plum
// doors in 3 steps (240 ms), shows the new room's name plate while shut (80 ms; the room swaps behind them), opens them in 3
// steps (240 ms), then a gold ring shows under you for a second. If the new room is not ready by 240 ms the doors stay shut
// with the plate until it is. Reduced motion keeps the old 500 ms fade.
function doorPlateName(s){if(s.club&&clubhouse)return `${clubhouse.name} Clubhouse`;if(s.key==='home')return homeOwner?`${homeOwner.name}’s room`:'Your room';return ROOMS[s.key]?.name||''}
function doorsRun(){let d=$('doors');if(!d){d=el('div','');d.id='doors';d.hidden=true;d.setAttribute('aria-hidden','true');
  const leaf=k=>{const l=el('div','door-leaf '+k);l.append(el('i','door-handle'));return l};
  const plate=el('div','door-plate');plate.append(el('i','door-sprout'),el('span','door-name'));d.append(leaf('l'),leaf('r'),plate);document.body.append(d)}
 if(!d.hidden)return;d.hidden=false;const s=switching;d.querySelector('.door-name').textContent=doorPlateName(s);
 /* its own frame loop, so the doors keep time even while the room loop is paused (the map closing) */
 const step=()=>{if(switching!==s){d.hidden=true;arriveRing();return}const t=performance.now()-s.start;let shut,named=false;
  if(!s.done||s.openAt==null||t<s.openAt){shut=t<80?1/3:t<160?2/3:1;named=t>=240}else{const k=t-s.openAt;shut=k<80?2/3:k<160?1/3:0}
  d.style.setProperty('--shut',shut);d.classList.toggle('named',named);requestAnimationFrame(step)};step()}
function arriveRing(){if(state!=='room'||!me)return;const [x,y]=iso(me.i,me.j),r=el('i','arrive-ring');r.style.left=Math.round(x)+'px';r.style.top=Math.round(y)+6+'px';$('hud').append(r);setTimeout(()=>r.remove(),1000)}
function inRoom(now,dt){if(now-lastGuard>1000){lastGuard=now;roomGuard(now)}if(switching){const D=!reduced;if(D&&!switching.doorsOn){switching.doorsOn=true;switching.start=now} /* the door clock starts when the room loop picks the change up (the map may still have been closing) */
 const t=now-switching.start,s=switching;if(D&&s.done&&s.openAt==null)s.openAt=Math.max(t,240)+80; /* name plate for 80 ms after the room has swapped */
 const u=D?(!s.done?Math.min(t/480,.5):t>=s.openAt+240?1:.75):t/500;if(D){roomFade=1;doorsRun()}else roomFade=u<.5?1-u*2:(u-.5)*2;if(u>=.5&&!switching.done){switching.done=true;if(clubhouse&&!switching.club)leaveClub();if(switching.key==='home')rebuildHome();prevRoom=roomKey;roomKey=switching.key;if(SPACE&&roomKey!=='home')srv=pickServer(roomKey);$('study-pick').hidden=true;theme=ROOMS[roomKey];bubbles=[];pan=[0,0];layoutRoom();placeEveryone();paintNav();paintFocusUi()}if(u>=1){switching=null;roomFade=1;greet();if(decorOnArrive){decorOnArrive=false;if(theme.home&&!homeOwner){openDecor();if(pendingPlace){const pid=pendingPlace;pendingPlace=null;placeMode(pid)}}}}}
 trackMe(now);stepScreen(now);stepBubbles(now,dt);stepStudy(now,dt);stepCafe(now);stepSpring(now);stepClub(now);stepClubSig(now);stepGames(now);stepDDR(now);if(theme.spring)stepDucks(dt);if(theme.study||myFocus.active)pollFocus(now);drawOpening(now,1,1);drawGames(now);drawDDR(now);drawCoin(now);drawSparks();for(const e of [me,...ents])move(e,dt);skateNet(now);if(theme.pond)pondFish(now,dt);pondHud(dt);lookTick(now,dt);
 if(!SPACE)for(const e of ents)if(now>e.next&&!e.order&&!(theme.study&&e.study?.mode==='focus')){e.next=now+rr(2500,6500);const roll=Math.random();if(theme.cafe&&!e.cup&&roll>.82)order(e,pick(Object.keys(DRINKS)));else if(theme.club&&roll<.5)emote(e,'dance');else if(roll>.86&&!theme.study){const s=pick(seatList().filter(x=>!x.dj&&!x.stand&&!seatTaken(x,e)));if(s)goSit(e,s)}else if(roll<.12)emote(e,'wave');else if(roll<.2)emote(e,'dance');else{const [i,j]=freeSpot();e.ti=i;e.tj=j;e.emote=null}}}
// On the Frozen Pond you skate instead of walking: frozen-pond.js moves you from the arrow keys / WASD or from holding the
// pointer on the ice (you skate toward it); other skaters glide between the reports they send five or so times a second.
const skKeys=new Set(),SK_KEY={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r',w:'u',s:'d',a:'l',d:'r',W:'u',S:'d',A:'l',D:'r'};let skPtr=null,skSentAt=0,skLast='';
addEventListener('keydown',ev=>{if(!theme.pond||state!=='room'||ev.metaKey||ev.ctrlKey)return;const k=SK_KEY[ev.key];if(!k)return;const inp=document.activeElement?.tagName==='INPUT'||document.activeElement?.tagName==='TEXTAREA';if(inp&&(ev.key.length===1||document.activeElement.value))return;skKeys.add(k);ev.preventDefault()});
addEventListener('keyup',ev=>{const k=SK_KEY[ev.key];if(k)skKeys.delete(k)});addEventListener('blur',()=>{skKeys.clear();skPtr=null});
function skateInput(){if(skKeys.size){const sx=(skKeys.has('r')?1:0)-(skKeys.has('l')?1:0),sy=(skKeys.has('d')?1:0)-(skKeys.has('u')?1:0);if(!sx&&!sy)return null;return {dx:sx+2*sy,dy:2*sy-sx}}
 if(skPtr){const [pi,pj]=toGrid(skPtr.x,roomY(skPtr.y)),dx=pi-me.i,dy=pj-me.j;if(Math.hypot(dx,dy)>.35)return {dx,dy}}return null}
function skateMove(e,dt){const s=e.sk,now=performance.now();
 if(e.me){const inp=skateInput();for(let rem=Math.min(dt,250)/1000;rem>1e-4;rem-=1/60)BlipPond.step(s,inp,Math.min(rem,1/60));e.ti=s.x;e.tj=s.y} /* small fixed steps, so a slow frame doesn't slow the skating */
 else if(e.skSnap&&now-e.skSnap.at<4000)BlipPond.follow(s,e.skSnap,now,dt/1000);
 else{const k=1-Math.exp(-dt/400);s.x+=(Math.max(BlipPond.RINK.i0,Math.min(BlipPond.RINK.i1,e.ti))-s.x)*k;s.y+=(Math.max(BlipPond.RINK.j0,Math.min(BlipPond.RINK.j1,e.tj))-s.y)*k}
 if(e.me){const sig=skKeys.size?'k'+[...skKeys].sort().join(''):skPtr?`p${Math.round(skPtr.x/40)},${Math.round(skPtr.y/40)}`:null,paid=BlipPond.earner(pond.earn,s,sig,dt/1000,now);if(paid)pondPay(paid);
  pondEvents(BlipPond.tricks(pond.tr,s,dt/1000,now));pondEvents(BlipPond.glints(pond.gl,s,now));pondCheck(now);pondCam(dt)}
 e.i=s.x;e.j=s.y;const hx=Math.cos(s.h)-Math.sin(s.h);if(Math.abs(hx)>.08)e.dir=hx>0?1:-1;BlipPond.mark(pondMark(e.me?'me':e.id),s,now)}
// the camera follows you round the big pond
function pondCam(dt){const [x,y]=iso(me.i,me.j),k=1-Math.exp(-dt/300),cy=(hole.top+hole.bot-64)/2;pan=[pan[0]+(hole.cx-x)*k,pan[1]+(cy-y)*k];layoutRoom()}
function skateNet(now){if(!SPACE||!theme.pond||!me.sk||now-skSentAt<180)return;const s=me.sk,c=BlipPond.clean({x:s.x,y:s.y,vx:s.vx,vy:s.vy,h:s.h,flow:s.flow}),k=JSON.stringify(c);if(k===skLast&&now-skSentAt<2000)return;skSentAt=now;skLast=k;window.worldWin.space.send('skate',{...c,room:roomTag()}).catch(()=>{})}
function move(e,dt){if(theme.pond&&!e.onSeat&&!e.sitAt){if(!e.sk){e.sk=BlipPond.create(e.i,e.j);e.path=[];if(e.me)pond.earn={}}skateMove(e,dt);return}else if(e.sk){e.sk=null;e.skSnap=null;e.i=e.ti=Math.round(e.i);e.j=e.tj=Math.round(e.j);pondMarks.clear()}
 if(e.onSeat){if(Math.abs(e.ti-e.i)<.01&&Math.abs(e.tj-e.j)<.01)return;const o=e.onSeat;e.onSeat=null;e.emote=null;if(o.off){e.i=o.off[0];e.j=o.off[1]}e.pathFor=null}
 const gi=Math.round(e.ti),gj=Math.round(e.tj),gk=gi+','+gj;if(Math.abs(e.ti-e.i)<.02&&Math.abs(e.tj-e.j)<.02){e.i=e.ti;e.j=e.tj;e.path=[];if(e.sitAt)sitNow(e);return}
 if(e.pathFor!==gk){e.pathFor=gk;ADMIN.flying=!!(e.me&&ADMIN.fly);e.path=Number.isInteger(e.ti)&&Number.isInteger(e.tj)?findPath(Math.round(e.i),Math.round(e.j),gi,gj):[];ADMIN.flying=false;if(!e.path){if(e.remote){e.i=e.ti;e.j=e.tj;e.path=[];return}e.ti=Math.round(e.i);e.tj=Math.round(e.j);e.path=[];e.sitAt=null;return}} // someone else: no walkable path on this side, so they jump there rather than freeze
 const wp=e.path.length?e.path[0]:[e.ti,e.tj],dx=wp[0]-e.i,dy=wp[1]-e.j,d=Math.hypot(dx,dy);if(d<.03){if(e.path.length)e.path.shift();else{e.i=e.ti;e.j=e.tj}return}
 if(e.emote&&e.emote.kind!=='wave')e.emote=null;const s=Math.min(d,dt/1000*2.4*(e.me?ADMIN.speed:1));e.i+=dx/d*s;e.j+=dy/d*s;const sx=dx-dy;if(Math.abs(sx)>.01)e.dir=sx>0?1:-1}
function leaveStart(){if(state!=='room')return;stopPlayer();state='leaving';t0=performance.now();played={};$('hud').classList.remove('on');closePanels()}
// Leaving: one fluid jump from where you stand straight into the device (0–1050 ms), the pane flying back into place
// behind her (250–950) and the cracks closing (850–1150).
function leave(t,now){if(reduced||WINDOWED){drawOpening(now,1-clamp(t/400),1-clamp(t/400));if(t>420)finish();return}
 const T=edgeTarget();setImpact(T);drawOpening(now,1-clamp((t-250)/700),1-clamp((t-850)/300));if(t>250)once('crack',sfx.crack);showMe=false;
 const D=1050;if(t<D){const u=t/D,e=ease(u),[sx,sy]=iso(me.i,me.j),L=[lcd.x,lcd.y+lcd.r*.15],flip=L[0]<sx,w=lerp(30*room.P,lcd.r*1.55,e);
  const pos=arc([sx,sy],L,easeOut(u)*.25+u*.75,Math.max(160,Math.hypot(L[0]-sx,L[1]-sy)*.4)),off=lerp(0,w*ASPECT*.5,clamp((u-.55)/.45));once('jump',sfx.hop);if(u>.9)once('pop',sfx.pop);
  drawBlip(sprite(myLook),pos[0],pos[1]+off,w,{flip,squash:u<.1?(1-u/.1)*.5:0,tilt:Math.sin(u*Math.PI)*.18*(flip?-1:1)})}
 else if(t>1200)finish()}
function finish(){if(state==='done')return;state='done';g.clearRect(0,0,W,H);if(window.worldWin)window.worldWin.done();else document.body.textContent=''}

// ---- HUD: room name + Leave on top; a compact Habbo bar at the bottom (Rooms, Wave, Dance, Sit, say); navigator; cards.
const REPLIES=['haha','omg yes','wait who brought snacks','(8) turn it up','lol','this room is so cute','brb',':D'];
$('say').onsubmit=ev=>{ev.preventDefault();const v=BlipWorldMessage.clean($('say-text').value);if(!v||$('say-text').disabled)return;sayAll(v);$('say-text').value='';if(SPACE)return;const chatty=ents.filter(x=>!(theme.study&&x.study?.mode==='focus')),e=chatty[Math.floor(rr(0,chatty.length))];if(e)setTimeout(()=>say(e,REPLIES[Math.floor(rr(0,REPLIES.length))]),rr(900,2200))};
$('btn-focus').onclick=()=>myFocus.active?askStop():(lookAround=false,studyPrompt());
for(const k of ['wave','dance','sit'])$('em-'+k).onclick=()=>{emote(me,k);if(k==='wave')sayAll('\u{1F44B}');closeEmotes();$('say-text').focus()};
// One Emotes button instead of three unlabelled icons (owner, 2026-10-31: "propose new menu bar icons/layout to make things clearer").
function closeEmotes(){$('emotes').hidden=true;$('btn-emotes').setAttribute('aria-expanded','false')}
$('btn-emotes').onclick=()=>{if(!$('emotes').hidden){closeEmotes();return}closePanels();const e=$('emotes'),b=$('btn-emotes');e.hidden=false;const room=(e.offsetParent?.clientWidth||innerWidth)-e.offsetWidth;e.style.left=Math.max(0,Math.min(b.offsetLeft,room))+'px';b.setAttribute('aria-expanded','true');e.querySelector('.em-moves button')?.focus()};
if($('em-close'))$('em-close').onclick=()=>{closeEmotes();$('btn-emotes').focus()}; /* A2 (owner-approved 2026-12-09): a close button in the title bar */
{const base=closePanels;closePanels=function(){base();closeEmotes()}}
$('emotes').addEventListener('keydown',ev=>{if(ev.key==='Escape'){closeEmotes();$('btn-emotes').focus()}});
// Invite (owner, 2026-10-28: "the rooms section doesnt need to exist anymore, just the invite to your room (make that
// invite)"): the room list went (Map and the doors already move you), so this panel is just inviting, then the servers.
function paintNav(){$('room-title').textContent=theme.name;const list=$('nav-list');list.replaceChildren();
 if(!SPACE){if(!window.worldWin&&q.has('friendsdemo')){friendsDemo(list);return} /* browser preview only */const p=document.createElement('p');p.className='nav-note';p.textContent='Sign in to Blip Online to see your friends here.';list.append(p);return}
 paintServers()}
let spaceKind='';
// A chat's hang out: everyone online can be added (main.cjs hangout-add: joins the group, or starts one from a 1:1).
function paintHangoutInvites(v){const list=$('nav-list'),here=new Set(spacePeople.map(p=>p.id)),can=(v.friends||[]).filter(f=>f.online&&!here.has(f.id));
 const h=document.createElement('p');h.className='nav-head';h.textContent=can.length?'Add friends who are online':'Everyone online is here';list.append(h);
 for(const f of can){const b=document.createElement('button');b.type='button';b.className='nav-room';const n=document.createElement('span');n.textContent=f.name;const c=document.createElement('small');c.textContent='Online · add to this hang out';b.append(n,c);
  b.onclick=async()=>{b.disabled=true;c.textContent='Adding…';try{const r=await window.worldWin.space.hangoutAdd(f.id);c.textContent='Invited';toast(r?.moved?`Started a group hang out with ${f.name}. Everyone’s moving there now.`:`${f.name} is invited to this hang out.`)}catch(e){b.disabled=false;c.textContent=String(e.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'')}};list.append(b)}}
async function paintServers(){const v=await window.worldWin.space.servers?.().catch(()=>null);if(v?.friends)myFriends=new Set(v.friends.map(f=>f.id));if(!v||$('nav').hidden)return;spaceKind=v.kind;serverHost=v.host;if(v.kind==='hangout'){paintHangoutInvites(v);return}const list=$('nav-list'),add=(label,sub,fn,on)=>{const b=document.createElement('button');b.type='button';b.className='nav-room'+(on?' on':'');const n=document.createElement('span');n.textContent=label;const c=document.createElement('small');c.textContent=sub;b.append(n,c);b.onclick=fn;list.append(b);return b};
 const head=t=>{const h=document.createElement('p');h.className='nav-head';h.textContent=t;list.append(h)};
 const m=await Promise.resolve(window.worldWin.mapInfo?.()).catch(()=>null);if($('nav').hidden)return;paintFriendsPanel(list,v,m)}
let serverPanel='',scrollToPanel=false;
const errText=e=>String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');
function copyCode(c){if(!c)return;try{navigator.clipboard.writeText(c)}catch{}toast(`Server code ${c} copied. Share it to invite people.`)}
// ---- Room invites (owner, 2026-10-18): your room is closed unless you invite someone. A pass is for that person and this
// session only: it ends when either of you leaves the server, or when you cancel it. Only the room's owner can invite.
const passes=new Set(),invitedTo=new Map(),seenGuest=new Set(),kickedAt=new Map();let serverHost=null,hostGoneAt=0;
// Rooms: open to everyone on a private server (a hang out, your own or one you joined); on a public server only to
// people you invite (owner, 2026-10-20).
const roomsOpen=()=>spaceKind==='hangout'||spaceKind==='mine'||spaceKind==='joined';
async function inviteToRoom(id,name){try{await window.worldWin.space.roomInvite(id);passes.add(id);toast(`Invited ${name} to your room.`);if(!$('nav').hidden)paintNav()}catch(e){toast(errText(e))}}
async function uninvite(id,name){passes.delete(id);seenGuest.delete(id);window.worldWin.space.roomUninvite(id).catch(()=>{});toast(`${name}'s invite is cancelled.`);if(!$('nav').hidden)paintNav()}
// here: "come hang out with me" (join their server and go to the room they're in), not a visit to their own room
function showInvite(from,name,elsewhere,here=false){const pop=$('invite-pop');$('invite-text').textContent=here?`${name} invited you to hang out`:`${name} invited you to their room`;$('invite-go').textContent=here?'Join':'Visit';$('invite-no').textContent='Not now';pop.hidden=false;pop.style.left=Math.round((hole.left+hole.right)/2-pop.offsetWidth/2)+'px';pop.style.top=Math.round(hole.top+112)+'px';
 $('invite-go').onclick=async()=>{pop.hidden=true;if(elsewhere&&!spacePeople.some(p=>p.id===from)){await moveServer('invite:'+from)}if(here)followTo(from,name);else visitRoom(from,name)};$('invite-no').onclick=()=>{pop.hidden=true}}
// Someone in one of your chats started a hang out: Join moves you into it and to the room they're in.
function showHangoutInvite(from,name,where){const pop=$('invite-pop');$('invite-text').textContent=`${name} invited ${where&&where!=='you'?where:'you'} to hang out in their world`;$('invite-go').textContent='Join';$('invite-no').textContent='Not now';pop.hidden=false;pop.style.left=Math.round((hole.left+hole.right)/2-pop.offsetWidth/2)+'px';pop.style.top=Math.round(hole.top+112)+'px';
 $('invite-go').onclick=async()=>{pop.hidden=true;await moveServer('invite:'+from);followTo(from,name)};$('invite-no').onclick=()=>{pop.hidden=true}}
// Go to the room someone is in once they show up in this space (they may still be connecting): up to 10 s.
function followTo(id,name){let n=0;const t=setInterval(()=>{const p=spacePeople.find(x=>x.id===id);if(!p&&++n<20)return;clearInterval(t);if(!p){toast(`${name} isn’t here yet. They’ll appear when they join.`);return}
 if(p.room.startsWith('home:')){visitRoom(p.room.slice(5),name);return}const k=baseOf(p.room);if(ROOMS[k]&&k!==roomKey&&!switching){switching={key:k,start:performance.now()};sfx.door();toast(`Going to ${ROOMS[k].name}, where ${name} is.`)}},500)}
// Host side of "Ask to join": a small prompt with Let in / Not now (Let in sends the server code to that friend only).
// Walk into The Club while Spotify is playing (owner, 2026-10-30, listen together): offer to put that song in the queue,
// once per visit. Saying no is one click and nothing is shared.
async function offerMySong(){return; /* retired 2026-11-06: only YouTube and SoundCloud are shared to the room (club-sync.js linkVerdict) */
 if(!theme.club||offerMySong.done===roomKey+srv||!window.worldWin?.music)return;offerMySong.done=roomKey+srv;
 const st=await window.worldWin.music('state').catch(()=>null),uri=/^spotify:track:[A-Za-z0-9]{22}$/.test(st?.id||'')?st.id:'';if(!st?.running||!st.title||!uri||!theme.club||club.queue.some(x=>x.by==='You')||club.cur?.uri===uri)return;
 const pop=$('invite-pop');$('invite-text').textContent=`Share “${st.title}” with the room?`;$('invite-go').textContent='Share';$('invite-no').textContent='No thanks';pop.hidden=false;pop.style.left=Math.round((hole.left+hole.right)/2-pop.offsetWidth/2)+'px';pop.style.top=Math.round(hole.top+112)+'px';
 $('invite-go').onclick=()=>{pop.hidden=true;shareSong()};$('invite-no').onclick=()=>{pop.hidden=true};setTimeout(()=>{if($('invite-text').textContent.startsWith('Share “'))pop.hidden=true},20000)}
function showAsk(from,name){const pop=$('invite-pop');$('invite-text').textContent=`${name} wants to join your server`;$('invite-go').textContent='Let in';$('invite-no').textContent='Not now';pop.hidden=false;pop.style.left=Math.round((hole.left+hole.right)/2-pop.offsetWidth/2)+'px';pop.style.top=Math.round(hole.top+112)+'px';
 $('invite-go').onclick=async()=>{pop.hidden=true;try{await window.worldWin.space.letIn(from);toast(`Let ${name} in.`)}catch(e){toast(errText(e))}};$('invite-no').onclick=()=>{pop.hidden=true}}
// The Travel map with the world already open (2026-10-28): walk through the door to the place picked, as the Rooms list does.
/* Owner admin window: powers for your own Blip, sent from main (owner-only). Nothing here changes anyone else. */
window.worldWin?.onAdmin?.(v=>{const n=v?.name,val=v?.value;
 if(n==='fly'||n==='ghost'){ADMIN[n]=val===true;toast(n==='fly'?(ADMIN.fly?'Flying: walk through anything.':'Walking normally.'):(ADMIN.ghost?'Invisible to others.':'Visible again.'));lastTrackAt=0}
 else if(n==='speed'||n==='size')ADMIN[n]=Number(val)||1;
 else if(n==='confetti'){burstAt(me,'pixel');burstAt(me,'heart')}
 else if(n==='dance'||n==='wave')emote(me,n);
 else if(n==='room'&&ROOMS[val]&&state==='room')goRoom(val);
 else if(n==='player'){const p=spacePeople.find(x=>x.id===val);if(!p)return toast('They are not in the world right now.');const base=baseOf(p.room);
  if(p.room===roomTag()){const [i,j]=nearFree(p.ti,p.tj);me.ti=i;me.tj=j;me.order=null;toast('Going to '+p.name+'.')}
  else if(ROOMS[base]&&state==='room'){goRoom(base);toast('Heading to '+p.name+'\u2019s room.')}else toast(p.name+' is in a private room.')}});
/* Announcement from the owner: a banner for everyone in the world, once per announcement. */
{let seen=0;try{seen=+localStorage.getItem('blipAnnSeen')||0}catch{}
 document.body.append($('announce')); /* out of the HUD, which stacks below the map */
 document.body.append($('toast')); /* U5: out of the HUD too, so a toast sits over the first-time coach tip */
 const ann=async()=>{if(state!=='room'&&!MAP.open)return;let a=null;try{a=await window.worldWin?.announcement?.()}catch{}if(!a||!a.id||a.id<=seen)return;seen=a.id;try{localStorage.setItem('blipAnnSeen',String(seen))}catch{}
  const b=$('announce');if(!b)return;const [ti,...rest]=String(a.text).split('||'),hasT=rest.length>0,body=(hasT?rest.join('||'):ti).trim(); /* "Title || message": the dashboard writes it this way */
  $('announce-title').textContent=hasT?ti.trim():'';$('announce-title').hidden=!(hasT&&ti.trim());$('announce-text').textContent=body;$('announce-text').hidden=!body;const im=$('announce-img');im.hidden=!a.image;if(a.image)im.src=a.image;else im.removeAttribute('src');b.hidden=false;clearTimeout(ann.t);ann.t=setTimeout(()=>{b.hidden=true},15000)};
 setInterval(ann,60000);setTimeout(ann,4000)}
window.worldWin?.onGo?.(k=>{if(k==='map'){openMap();return}if(k==='decorate'){if(state==='room')$('btn-decor').click();return}if(state!=='room')return;goRoom(k)});
function goRoom(k){if(!ROOMS[k]||switching)return;const visiting=k==='home'&&homeOwner;if(k===roomKey&&!visiting&&!clubhouse)return;if(k==='home')homeOwner=null;closePanels();switching={key:k,start:performance.now()};sfx.door()}
// ---- Travel map (owner, 2026-10-28): Travel opens the world on this map (room=map). Each place shows how many people are
// inside; hovering shows who and clicking goes there. Also the Map button (M) in the room. The town is travel-map.js.
var MAP={open:false,pending:null,hover:null,timer:0,info:{friends:[],plans:[]}};
// Friends and plans on the map (main mapInfo): a face per friend on the building they're in (or by the Plaza when the
// room isn't known), and a 📅 flag on a place with a group plan in the next week. Click a face to Join / Ask, and a live
// plan's flag to join your group there.
window.worldWin?.onMapInfo?.(v=>{MAP.info={friends:Array.isArray(v?.friends)?v.friends:[],plans:Array.isArray(v?.plans)?v.plans:[]};paintMarks()});
if(!window.worldWin&&/[?&]mapdemo\b/.test(location.search))MAP.info={friends:[{id:'k',name:'Kai',look:'tide',room:'club',mode:'join'},{id:'s',name:'Sam',look:'ember',room:'club',mode:'ask'},{id:'j',name:'Jo',look:'peep',room:'',mode:'full'}],plans:[{id:'e1',title:'LAN night',place:'arcade',at:Date.now()+864e5,group:'Crew',live:false},{id:'e2',title:'Study sprint',place:'study',at:Date.now()+300000,group:'Crew',live:true}]}; /* preview only */
const planWhen=t=>new Date(t).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'});
const planAt=k=>MAP.info.plans.filter(p=>p.place===k).sort((a,b)=>a.at-b.at)[0];
function paintMarks(){if(!MAP.open)return;let layer=$('map-marks');if(!layer){layer=document.createElement('div');layer.id='map-marks';$('map-box').append(layer)}
 const intro=!readLS('blipMapIntro'),hereKey=state==='room'&&!(roomKey==='home'&&homeOwner)?roomKey:null;
 const stamp=JSON.stringify([MAP.info,$('map-box').clientWidth,$('map-box').clientHeight,BlipTravel.bounds(),intro,hereKey,myLook]);if(layer.dataset.stamp===stamp)return;layer.dataset.stamp=stamp;
 const spot=k=>$('map-spots').querySelector(`[data-room="${k}"]`),pos=(b,fx,fy)=>({left:(b.offsetLeft+b.offsetWidth*fx)+'px',top:(b.offsetTop+b.offsetHeight*fy)+'px'});
 const marks=[],by=new Map();for(const f of MAP.info.friends){const k=placeOf(f.room)?f.room:'plaza';if(!by.has(k))by.set(k,[]);by.get(k).push(f)}
 for(const [k,list] of by){const b=spot(k);if(!b)continue;list.slice(0,4).forEach((f,n)=>{const m=document.createElement('button');m.type='button';m.className='map-face';Object.assign(m.style,{left:(b.offsetLeft+b.offsetWidth*.86-n*34)+'px',top:(b.offsetTop+b.offsetHeight*.14)+'px'});
   const img=document.createElement('img');img.src=BlipLooks.dataUrl(art,f.look||'blip');img.alt='';m.append(img);
   const act=f.mode==='join'?'Join':f.mode==='ask'?'Ask to join':f.mode==='full'?'Full':'';m.setAttribute('aria-label',`${f.name}${placeOf(f.room)?' is in '+placeOf(f.room).name:' is in a Blip world'}${act?'. '+act:''}`);m.title=m.getAttribute('aria-label');m.disabled=!act||act==='Full';
   m.onclick=()=>window.worldWin.mapAct(f.mode,f.id).then(()=>toast(f.mode==='ask'?`Asked ${f.name} to let you in.`:`Joining ${f.name}…`),e=>toast(String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'')));marks.push(m)});
  if(list.length>4){const m=document.createElement('span');m.className='map-more';m.textContent='+'+(list.length-4);Object.assign(m.style,{left:(b.offsetLeft+b.offsetWidth*.86-4*34)+'px',top:(b.offsetTop+b.offsetHeight*.14)+'px'});marks.push(m)}}
 for(const p of BlipTravel.PLACES){const ev=planAt(p.room),b=ev&&spot(p.room);if(!b)continue;const m=document.createElement('button');m.type='button';m.className='map-flag'+(ev.live?' live':'');Object.assign(m.style,pos(b,.14,.12));
  m.textContent=ev.live?'📅 Join':'📅';m.setAttribute('aria-label',`${ev.title}, ${ev.live?'on now':planWhen(ev.at)}, ${ev.group}${ev.live?'. Join':''}`);m.title=m.getAttribute('aria-label');
  m.onclick=()=>{if(ev.live)window.worldWin.mapAct('plan',ev.id).then(()=>toast(`Taking you to ${ev.title}…`),e=>toast(String(e?.message||e)));else toast(`${ev.title}: ${planWhen(ev.at)} at ${p.name}, with ${ev.group}.`)};marks.push(m)}
 mapPins(marks,spot,pos,intro,hereKey);layer.replaceChildren(...marks)}
// "You're here" on the place you're in, and on a first visit (until you pick your first place) a "Start here" pin on the
// Plaza and a ribbon you can close (owner, 2026-11-03, map concept A with the first-visit ribbon).
function mapPins(marks,spot,pos,intro,hereKey){const pin=(k,text,cls)=>{const b=spot(k);if(!b)return;const m=document.createElement('div');m.className='map-pin '+cls;Object.assign(m.style,pos(b,.5,0));
  const img=document.createElement('img');img.alt='';img.src=BlipLooks.dataUrl(art,myLook||'blip');m.append(img,Object.assign(document.createElement('span'),{textContent:text}));m.setAttribute('aria-hidden','true');marks.push(m)};
 if(intro)pin('plaza','Start here','start');
 // where you are: your own Blip standing at the place with a small "You" tag (owner, 2026-11-04: marker option C)
 if(hereKey&&!(intro&&hereKey==='plaza')){const b=spot(hereKey);if(b){const m=document.createElement('div');m.className='map-me';Object.assign(m.style,pos(b,.5,.58));const img=document.createElement('img');img.alt='';img.src=BlipLooks.dataUrl(art,myLook||'blip');m.append(img,Object.assign(document.createElement('span'),{textContent:'You'}));m.setAttribute('aria-hidden','true');marks.push(m)}}
 let rb=$('map-intro');if(intro&&!rb){rb=document.createElement('div');rb.id='map-intro';rb.setAttribute('role','status');rb.append(Object.assign(document.createElement('span'),{textContent:'✦ New here? Start at the Plaza ✦'}));
  const x=document.createElement('button');x.type='button';x.textContent='✕';x.setAttribute('aria-label','Close');x.onclick=()=>{writeLS('blipMapIntro',1);rb.remove();paintMarks()};rb.append(x);$('map-box').append(rb)}
 else if(!intro&&rb)rb.remove()}

const placeOf=k=>BlipTravel.PLACES.find(p=>p.room===k);
const mapPeople=k=>{if(!SPACE)return [];const tag=k==='home'?'home:'+(spaceMe?.id||''):k;return spacePeople.filter(p=>baseOf(p.room)===tag).map(p=>p.name||'Someone')};
// The pixel town (travel-map.js) is 256x160 and the page scales it up with hard pixels; a frame costs well under a
// millisecond. Places with people in them (not counting you) glow; the numbers only show in the hover tag.
// The look follows your clock (day, dusk, night) and the date (Spooky, winter); Your Room's roof is your own Blip.
const mapLook=()=>({time:/[?&]night\b/.test(location.search)?'night':BlipTravel.timeOf(),season:BlipTravel.seasonOf()}); /* ?night: try the night look any time */BlipTravel.load?.(); /* the town picture starts loading with the world */$('map-box').style.setProperty('--map-ar',`${BlipTravel.CW}/${BlipTravel.CH}`); /* wider while Frostfall's village is on the map */
const mapFrame=()=>{if(MAP.open&&!document.hidden)BlipTravel.render($('map-c'),{t:performance.now(),hover:MAP.hover,busy:MAP.busy||{},still:reduced,...MAP.look})};
const mapAnimation=BlipTravelNav.animator({draw:mapFrame,active:()=>MAP.open&&!document.hidden,frameMs:()=>document.hasFocus()?1000/30:100,request:fn=>requestAnimationFrame(fn),cancel:id=>cancelAnimationFrame(id)});
function paintMap(){if(!MAP.open)return;if(mapListOn)paintMapList();const counts=busy(),box=$('map-spots');MAP.look=mapLook();const bnd=BlipTravel.bounds?.(MAP.look);
 MAP.busy={};for(const p of BlipTravel.PLACES){const here=state==='room'&&p.room===roomKey&&!(p.room==='home'&&homeOwner);if((counts[p.room]||0)-(here?1:0)>0)MAP.busy[p.room]=true}mapFrame();
 if(!box.childElementCount)box.append(...BlipTravel.PLACES.map(p=>{const b=document.createElement('button');b.type='button';b.className='map-spot';b.dataset.room=p.room;b.style.setProperty('--x',p.x*100+'%');b.style.setProperty('--y',p.y*100+'%');b.dataset.k=String(BlipTravel.PLACES.indexOf(p)); /* name plates (owner, 2026-11-03, map concept A); what's there stays in the hover tip */
  const on=()=>{MAP.hover=p.room;mapTip(p.room,b);mapFrame()},off=()=>{if(MAP.hover===p.room){MAP.hover=null;$('map-tip').hidden=true;mapFrame()}};
  b.addEventListener('mouseenter',on);b.addEventListener('focus',on);b.addEventListener('mouseleave',off);b.addEventListener('blur',off);b.onclick=()=>{if(!MAPEDIT)pickPlace(p.room)};if(MAPEDIT)mapDrag(b,p.room);return b}));
 for(const b of box.children){if(b.dataset.extra)continue;const r=bnd?.[+b.dataset.k];if(r){b.classList.add('fit');Object.assign(b.style,{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'})} /* the hit area is the building itself */
  const k=b.dataset.room,n=counts[k]||0,name=placeOf(k).name;b.setAttribute('aria-label',`${name}: ${n?n+' here':'nobody here'}${state==='room'&&k===roomKey?', you are here':''}`)}
 if(MAP.hover){const b=box.querySelector(`[data-room="${MAP.hover}"]`);if(b)mapTip(MAP.hover,b)}paintMarks()}
function mapTip(k,b){const p=placeOf(k),n=busy()[k]||0,here=state==='room'&&k===roomKey&&!(k==='home'&&homeOwner),who=mapPeople(k),tip=$('map-tip');
 const line=(cls,text)=>{const d=document.createElement('div');if(cls)d.className=cls;d.textContent=text;return d};
 const ic=document.createElement('span');ic.className='mt-icon';ic.setAttribute('aria-hidden','true');ic.innerHTML=`<svg viewBox="0 0 24 24"><path d="${BlipTravel.ICONS?.[k]||''}"/></svg>`;
 const body=document.createElement('div');body.className='mt-body';body.append(Object.assign(document.createElement('b'),{textContent:p.name}),line('',n?`${n} here${here?' (you’re here)':''}`:'Nobody here yet'),...(who.length?[line('who',who.slice(0,4).join(', ')+(who.length>4?` +${who.length-4}`:''))]:[]),...(()=>{const fr=MAP.info.friends.filter(f=>f.room===k).map(f=>f.name),ev=planAt(k);return [...(fr.length?[line('who','Friends: '+fr.slice(0,4).join(', ')+(fr.length>4?` +${fr.length-4}`:''))]:[]),...(ev?[line('who',`📅 ${ev.title} · ${ev.live?'on now':planWhen(ev.at)} · ${ev.group}`)]:[])]})(),line('',p.blurb),line('go',here?'You’re here':MAP.pending===k?'Heading there…':'Click to go'));
 tip.replaceChildren(ic,body);
 tip.hidden=false;const box=$('map-box').getBoundingClientRect(),r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 /* under the building, its pointer up at it (above it when there's no room below) */
 /* no room below: beside it, on the roomier side (above would cover the beacon's pin) */
 let x=r.left-box.left+r.width/2-w/2,y=r.bottom-box.top+10,side='below';if(y+h>box.height-6){const left=r.left-box.left,right=box.right-r.right;side=right>=left?'right':'left';x=side==='right'?r.right-box.left+10:r.left-box.left-w-10;y=r.top-box.top+r.height/2-h/2}
 const lx=Math.max(6,Math.min(box.width-w-6,x)),ly=Math.max(6,Math.min(box.height-h-6,y));tip.style.left=lx+'px';tip.style.top=ly+'px';tip.dataset.side=side;tip.style.setProperty('--px',Math.max(16,Math.min(w-16,r.left-box.left+r.width/2-lx))+'px');tip.style.setProperty('--py',Math.max(14,Math.min(h-14,r.top-box.top+r.height/2-ly))+'px')}
// Map editing (world.html?room=map&mapedit): drag a place to move its cut-out (travel-map.js LAYOUT); letting go copies
// the new LAYOUT so it can be pasted into travel-map.js.
const MAPEDIT=/[?&]mapedit\b/.test(location.search);
function mapDrag(b,room){b.style.cursor='move';b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);const box=$('map-box').getBoundingClientRect(),k=BlipTravel.W/box.width,L=BlipTravel.layout()[room],x0=e.clientX,y0=e.clientY;
 const move=ev=>{BlipTravel.setOffset(room,L.dx+(ev.clientX-x0)*k,L.dy+(ev.clientY-y0)*k);paintMap();mapFrame()};
 const up=()=>{b.removeEventListener('pointermove',move);b.removeEventListener('pointerup',up);const lay=BlipTravel.layout(),txt='const LAYOUT = {\n'+Object.entries(lay).map(([r,v])=>`  ${(r+':').padEnd(9)}{x: ${v.x}, y: ${v.y}, w: ${v.w}, h: ${v.h}, dx: ${v.dx}, dy: ${v.dy}},`).join('\n')+'\n};';
  console.log(txt);navigator.clipboard?.writeText(txt).catch(()=>{});$('map-sub').textContent=`${placeOf(room).name}: dx ${lay[room].dx}, dy ${lay[room].dy} · LAYOUT copied`};
 b.addEventListener('pointermove',move);b.addEventListener('pointerup',up)})}
function pickPlace(k){writeLS('blipMapIntro',1);const p=placeOf(k)||{name:ROOMS[k]?.name||k};mapOnly=false;if(state==='room'){closeMap();goRoom(k);return}MAP.pending=k;$('map-sub').textContent=`Heading to ${p.name}…`;paintMap()}
// Which world: Public, My world, and friends' worlds right now (Decisions 2026-10-28). Your own world is listed but
// moving there from a friend's asks first (moveServer).
const worldMenu=BlipTravelNav.disclosure({trigger:$('map-worldbtn'),panel:$('map-worlds')});
// The explicit browser demo exercises the world picker without joining real servers.
const previewWorlds=!window.worldWin&&q.has('mapdemo');let previewWorldKind='public',previewWorldHost=null;
async function paintWorlds(){const box=$('map-worlds'),trigger=$('map-worldbtn');if(!SPACE&&!previewWorlds){worldMenu.close();trigger.hidden=true;return}const request=MAP.worldRequest=(MAP.worldRequest||0)+1,v=SPACE?await window.worldWin.space.servers?.().catch(()=>null):{kind:previewWorldKind,hosts:[{id:'preview-kai',name:'Kai',people:2,open:true}]};if(!MAP.open||!v||request!==MAP.worldRequest)return;if(v.friends)myFriends=new Set(v.friends.map(f=>f.id));
 const move=async to=>{if(SPACE)return moveServer(to,{keepMap:true});previewWorldKind=to==='public'?'public':to==='mine'?'mine':'joined';previewWorldHost=to.startsWith('friend:')?to.slice(7):null;return true};
 const pill=(label,on,fn,title)=>{const b=document.createElement('button');b.type='button';b.className='world-pill'+(on?' on':'');b.textContent=label;if(title)b.title=title;b.setAttribute('aria-pressed',String(!!on));b.onclick=async()=>{if(MAP.worldBusy)return;if(on){worldMenu.close(true);return}MAP.worldBusy=true;b.disabled=true;trigger.setAttribute('aria-busy','true');$('map-worldlabel').textContent='Switching…';$('map-sub').textContent='Switching world…';try{if(await fn()){paintMap();worldMenu.close(true)}}catch(e){toast(errText(e))}finally{MAP.worldBusy=false;b.disabled=false;trigger.removeAttribute('aria-busy');$('map-sub').textContent='Choose a world, then a place';paintWorlds();}};return b};
 const kind=v.kind,items=[pill('Public',kind==='public'||kind==='world',()=>move('public'),'Anyone can join'),pill('My world',kind==='mine',()=>move('mine'),'Your friends can join (Settings › Blip Online)')];
 for(const h of v.hosts||[])items.push(pill(`${h.name}’s world${h.people?' · '+h.people:''}`,kind==='joined'&&(SPACE?serverHost:previewWorldHost)===h.id,()=>h.open?move('friend:'+h.id):window.worldWin.space.askJoin(h.id).then(()=>{toast(`Asked ${h.name} to let you in.`);return false},e=>{toast(errText(e));return false}),h.open?'Join':'Ask to join'));
 for(const f of v.publicFriends||[])items.push(pill(`${f.name} · public`,false,()=>move('code:'+f.code),'Join the same public server'));
 const selected=items.find(b=>b.classList.contains('on')),label=selected?.textContent||(kind==='joined'?'Friend’s world':v.label||'World');
 $('map-worldlabel').textContent=label;trigger.hidden=false;trigger.title='Change world · '+label;trigger.setAttribute('aria-label','Change world · '+label);
 const focused=box.contains(document.activeElement)?document.activeElement.textContent:null;box.replaceChildren(...items);if(worldMenu.isOpen()&&focused)items.find(b=>b.textContent===focused)?.focus({preventScroll:true})}
// Opened from Blip's Travel button (?room=map), the map fills the whole window until you pick where to go; after that
// it's the pop-out over the room, and closing it leaves you where you are (owner, 2026-10-28).
function openMap(){closePanels();worldMenu.close();MAP.open=true;$('map').classList.toggle('full',!!mapOnly);(mapOnly?$('map'):$('map-box')).prepend($('map-bar'));window.worldWin?.mapInfo?.().then(v=>{if(v){MAP.info={friends:Array.isArray(v?.friends)?v.friends:[],plans:Array.isArray(v?.plans)?v.plans:[]} /* the web bridge answers {} */;paintMarks()}}).catch(()=>{});$('map').hidden=false;setMapList(mapListOn,false);paintWorlds();$('btn-map').setAttribute('aria-expanded','true');$('map-sub').textContent='Choose a world, then a place';requestAnimationFrame(paintMap);clearInterval(MAP.timer);MAP.timer=setInterval(paintMap,2000);mapAnimation.start(reduced);updateThrough()}
// Opened from Blip's Travel button just to pick a place (?room=map): closing the map without picking ends the visit, so
// no empty world window is left behind (owner, 2026-10-28).
var mapOnly=q.get('room')==='map';
function closeMapAndMaybeLeave(){const leaveToo=mapOnly&&!MAP.pending;MAP.pending=null;closeMap();if(!leaveToo)return;mapOnly=false;if(state==='room')leaveStart();else window.worldWin?.done?.()}
// The room list (owner, 2026-10-29, audit G, Habbo's navigator): the map's other view. Search, starred favourites,
// every place with how many are there (busiest first), and friends you can join.
let mapListOn=!!readLS('blipMapList');
let clubList=[];
function setMapList(on,focus=true){worldMenu.close();$('map-bar').classList.toggle('list-open',on);mapListOn=on;writeLS('blipMapList',on);$('map-list').hidden=!on;$('map-listbtn').setAttribute('aria-pressed',String(on));$('map-mapbtn').setAttribute('aria-pressed',String(!on));if(on){if(focus){paintMapList();$('ml-q').focus({preventScroll:true})}else requestAnimationFrame(paintMapList)}}
function paintMapList(){if(!MAP.open||!mapListOn)return;if(!paintMapList.asked){paintMapList.asked=true;shopApi('clubs').then(v=>{if(Array.isArray(v)){clubList=v;paintMapList()}}).catch(()=>{});setTimeout(()=>paintMapList.asked=false,30000)}const body=$('ml-body'),q=$('ml-q').value.trim().toLowerCase(),favs=readLS('blipFavRooms')||[],counts=busy(),hit=t=>!q||t.toLowerCase().includes(q);
 const stamp=JSON.stringify([q,favs,counts,roomKey,state,homeOwner,clubhouse?.id,clubList,MAP.info.friends]),resetScroll=paintMapList.query!==q;paintMapList.query=q;
 BlipTravelNav.sync(body,stamp,()=>{
 const head=t=>{const h=document.createElement('p');h.className='ml-head';h.textContent=t;return h};
 const place=k=>{const p=placeOf(k),here=state==='room'&&k===roomKey&&!(k==='home'&&(homeOwner||clubhouse)),n=counts[k]||0,row=document.createElement('div');row.className='ml-row'+(here?' on':'');
  const go=document.createElement('button');go.type='button';go.className='ml-go';const nm=document.createElement('span');nm.textContent=p.name;const sub=document.createElement('small');sub.textContent=here?'You’re here':k==='home'?'Your room':n?`${n} here`:'Nobody here yet';go.append(nm,sub);go.onclick=()=>{if(!here)pickPlace(k);else closeMap()};
  const star=document.createElement('button');star.type='button';star.className='ml-star'+(favs.includes(k)?' on':'');star.textContent=favs.includes(k)?'★':'☆';star.setAttribute('aria-label',(favs.includes(k)?'Remove ':'Add ')+p.name+(favs.includes(k)?' from':' to')+' favourites');
  star.onclick=()=>{const f=readLS('blipFavRooms')||[];writeLS('blipFavRooms',f.includes(k)?f.filter(x=>x!==k):f.concat(k));paintMapList()};
  const bar=document.createElement('i');bar.className='ml-fill';bar.style.setProperty('--f',Math.min(1,n/30));row.append(go,bar,star);return row};
 const rooms=BlipTravel.PLACES.map(p=>p.room).filter((k,n,a)=>a.indexOf(k)===n&&placeOf(k)&&hit(placeOf(k).name)),out=[];
 const fav=rooms.filter(k=>favs.includes(k));if(fav.length)out.push(head('Favourites'),...fav.map(place));
 if(clubList.length){const cl=clubList.filter(g=>hit(g.name));if(cl.length){out.push(head('Group clubhouses'));for(const g of cl){const row=document.createElement('div');row.className='ml-row'+(clubhouse?.id===g.id&&theme.home?' on':'');const go=document.createElement('button');go.type='button';go.className='ml-go';const nm=document.createElement('span');nm.textContent=g.name;const sub=document.createElement('small');sub.textContent='Your group’s shared room';go.append(nm,sub);go.onclick=()=>{closeMap();visitClub(g)};row.append(go);out.push(row)}}}
 if(rooms.length)out.push(head('Places'),...rooms.slice().sort((a,b)=>(counts[b]||0)-(counts[a]||0)).map(place));
 const fr=MAP.info.friends.filter(f=>hit(f.name)||hit(placeOf(f.room)?.name||''));
 if(fr.length){out.push(head('Friends'));for(const f of fr){const row=document.createElement('div');row.className='ml-row';const go=document.createElement('button');go.type='button';go.className='ml-go';const act=f.mode==='join'?'Join':f.mode==='ask'?'Ask to join':f.mode==='full'?'Full':'';
  const nm=document.createElement('span');nm.textContent=f.name;const sub=document.createElement('small');sub.textContent=`${placeOf(f.room)?'In '+placeOf(f.room).name:'In a Blip world'}${act?' · '+act:''}`;go.append(nm,sub);go.disabled=!act||act==='Full';
  go.onclick=()=>window.worldWin?.mapAct(f.mode,f.id).then(()=>toast(f.mode==='ask'?`Asked ${f.name} to let you in.`:`Joining ${f.name}…`),e=>toast(String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'')));row.append(go);out.push(row)}}
 if(!rooms.length&&!fr.length){const p=document.createElement('p');p.className='ml-empty';p.textContent='Nothing matches that.';out.push(p)}
 let section='';out.forEach(row=>{if(row.className==='ml-head')section=row.textContent;row.dataset.navKey=section+':'+(row.querySelector('.ml-go span')?.textContent||row.textContent)});return out;},{resetScroll})}
$('map-mapbtn').onclick=()=>setMapList(false);$('map-listbtn').onclick=()=>setMapList(true);$('ml-q').oninput=paintMapList;
function closeMap(){if(!MAP.open)return;worldMenu.close();MAP.open=false;$('map').classList.remove('full');if(!arrive.bannered&&state==='room'){arrive.bannered=true;setTimeout(seasonRibbon,900)}MAP.hover=null;$('map').hidden=true;$('map-tip').hidden=true;$('btn-map').setAttribute('aria-expanded','false');clearInterval(MAP.timer);mapAnimation.stop();updateThrough()}
$('btn-map').onclick=()=>MAP.open?closeMap():openMap();// Full screen (owner, 2026-10-28): the world opens in its own window; this scales it to the whole screen and back
// (so does the window's green button, or Esc on a Mac). The button follows whichever way it happened.
{const b=$('btn-window'),show=on=>{b.setAttribute('aria-pressed',String(!!on));b.title=on?'Exit full screen':'Full screen';b.setAttribute('aria-label',b.title)};b.hidden=!WINDOWED;
 b.onclick=()=>window.worldWin?.fullscreen?.().then(show).catch(()=>{});window.worldWin?.space?.onEvent?.(v=>{if(v?.event==='fullscreen')show(v.on)})}
$('map').addEventListener('mousedown',e=>{if(e.target===$('map'))closeMapAndMaybeLeave()}); /* the dimmed backdrop */
addEventListener('resize',()=>paintMap());
addEventListener('keydown',e=>{if(screenPop&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();popScreen(false);return}if(MAP.open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(worldMenu.isOpen())worldMenu.close(true);else closeMapAndMaybeLeave();return}
 if(e.key.toLowerCase()==='m'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||'')&&state==='room'){e.preventDefault();MAP.open?closeMap():openMap()}},true);
if(q.get('room')==='map')openMap();
function leaveRoom(msg){if(roomKey==='home'&&homeOwner&&!switching){homeOwner=null;switching={key:'plaza',start:performance.now()};sfx.door();toast(msg)}}
function roomGuard(now){if(!SPACE||!spaceMe||!spaceKind||roomsOpen())return;
 // as owner: people in your room without a pass are asked to leave; a guest who left the server loses their pass
 for(const p of spacePeople){if(p.room==='home:'+spaceMe.id&&!passes.has(p.id)&&now-(kickedAt.get(p.id)||0)>3000){kickedAt.set(p.id,now);window.worldWin.space.send('room-kick',{to:p.id}).catch(()=>{})}if(passes.has(p.id))seenGuest.add(p.id)}
 for(const id of [...seenGuest])if(!spacePeople.some(p=>p.id===id)){seenGuest.delete(id);passes.delete(id)}
 // as guest: if the room's owner leaves the server, their room closes
 if(roomKey==='home'&&homeOwner){if(spacePeople.some(p=>p.id===homeOwner.id))hostGoneAt=0;else if(!hostGoneAt)hostGoneAt=now;else if(now-hostGoneAt>6000){invitedTo.delete(homeOwner.id);leaveRoom(`${homeOwner.name} left, so their room closed.`);hostGoneAt=0}}}
// Visiting someone's room in a shared Hang out: their real layout comes from their Blip ('room-ask' → 'room-layout'),
// kept for quick revisits; until it arrives you see the starter room. Owners send their layout again whenever they
// redecorate, so visitors see changes live. Only the owner can decorate.
const roomCache=new Map(),roomStyles=new Map();
function visitRoom(id,name){if(switching)return;homeOwner={id,name,layout:roomCache.get(id)||DEFAULT_LAYOUT.slice(),style:roomStyles.get(id)||''};switching={key:'home',start:performance.now()};sfx.door();closePanels();
 if(SPACE)window.worldWin.space.send('room-ask',{to:id}).catch(()=>{})}
function roomEvent(v){if(v.event==='room-ask'){if(roomsOpen()||passes.has(v.from))window.worldWin.space.send('room-layout',{layout:myLayout,style:styleId}).catch(()=>{});return}
 roomCache.set(v.from,v.layout);roomStyles.set(v.from,v.style||'');if(homeOwner?.id!==v.from)return;homeOwner.layout=v.layout;homeOwner.style=v.style||'';rebuildHome();
 if(theme.home&&!free(Math.round(me.ti),Math.round(me.tj))){const [i,j]=freeSpot();me.i=me.ti=i;me.j=me.tj=j;me.onSeat=null;me.sitAt=null}}
function closePanels(){if(typeof hideAsk==='function')hideAsk();$('nav').hidden=true;$('card').hidden=true;$('card-bumps').hidden=true;$('card-why').hidden=true;$('menu').hidden=true;$('btn-coffee').setAttribute('aria-expanded','false');$('queue').hidden=true;$('btn-music').setAttribute('aria-expanded','false');$('gifq').hidden=true;$('btn-gif').setAttribute('aria-expanded','false');$('decor').hidden=true;$('btn-decor').setAttribute('aria-expanded','false');decorating=false;placing=null;$('btn-rooms').setAttribute('aria-expanded','false')}
$('btn-rooms').onclick=()=>{const open=$('nav').hidden;closePanels();if(open){paintNav();$('nav').hidden=false;$('btn-rooms').setAttribute('aria-expanded','true')}};
let cardFor=null;
// The profile card (playtest build F3): their Blip with hat in their card frame, last song they shared, and badges.
function paintCardExtras(e){const st=styOf(e),fr=BlipStyle.FRAMES[st.f]||BlipStyle.FRAMES.kit,card=$('card');card.style.setProperty('--fa',fr.a);card.style.setProperty('--fb',fr.b);card.dataset.frame=st.f;card.classList.toggle('self',!!e.me);$('card-gift').hidden=e.me||(SPACE?!myFriends.has(e.id):false);$('card-trade').hidden=$('card-gift').hidden;
 const c=$('card-av'),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.imageSmoothingEnabled=false;x.fillStyle=fr.b;x.fillRect(0,0,84,72);if(fr.stars){x.fillStyle='#fff';for(const [a,b] of [[8,8],[70,14],[20,60],[62,54],[40,6]])x.fillRect(a,b,2,2)}if(fr.holo){const gr=x.createLinearGradient(0,0,84,72);gr.addColorStop(0,'#59f0ff33');gr.addColorStop(.5,'#ff7ac833');gr.addColorStop(1,'#ffe58a33');x.fillStyle=gr;x.fillRect(0,0,84,72)}
 const P=2,w=30*P,h=Math.round(w*ASPECT),spr=sprite(e.me?myLook:BlipLooks.accountLook(e.look,e.id),st.h);x.drawImage(spr,42-w/2,68-h,w,h);if(st.h!=='none'){const A=BlipFit.hat(art,e.me?myLook:BlipLooks.accountLook(e.look,e.id),st.h);BlipStyle.drawHat(x,st.h,42+(A.cx-15)*P,68-h+A.top*P,P,performance.now(),A.grow)}
 const djv=e.me?(myDJ().vibes||0):(e.dj||0);const fav=e.me?(readLS('blipFavSong')||''):e.fav;$('card-fav').hidden=!fav&&!djv;$('card-fav').textContent=[fav?`♪ ${fav}`:'',djv?`DJ ${djRank(djv)} · ${djv} ♥`:''].filter(Boolean).join('  ·  ');
 const bd=e.me?myBadges:(e.bdg||[]);$('card-badges').replaceChildren(...bd.slice(0,15).map(id=>{const b=BlipStyle.BADGES[id],ic=BlipStyle.badgeCanvas(id,3);ic.title=`${b.name}: ${b.desc}`;ic.setAttribute('role','img');ic.setAttribute('aria-label',b.name);return ic}));$('card-badges').hidden=!bd.length}
function showCard(e,x,y){cardFor=e;if(SPACE){$('card-visit').hidden=!(roomsOpen()||invitedTo.has(e.id));$('card-invite').hidden=roomsOpen();$('card-invite').textContent=passes.has(e.id)?'Cancel room invite':'Invite to my room';$('card-remove').hidden=!(spaceKind==='mine'&&serverHost===spaceMe?.id);paintFriendAction(e);const other=/^[0-9a-f-]{36}$/i.test(String(e.id))&&e.id!==spaceMe?.id;$('card-mute').hidden=$('card-report').hidden=!other;const pp=spacePeople.find(p=>p.id===e.id);$('card-watch').hidden=!(other&&pp&&pp.pl&&pp.room===roomTag()&&!match&&!(game&&game.mini));$('card-mute').textContent=worldMuted.has(e.id)?'Unmute':'Mute';$('card-why').hidden=true}else $('card-friend').hidden=$('card-mute').hidden=$('card-report').hidden=true;paintCardExtras(e);$('card-name').textContent=e.me?'You':e.name;$('card-name').style.color=INK[e.colour]||'#4b2a5c';$('card-sub').textContent=SPACE?`In ${theme.name}`+(spaceKind==='joined'&&e.id!==serverHost&&!myFriends.has(e.id)?` · ${String(spaceLabel).replace(/’s (world|private server)$/,'')}’s friend`:''):`In ${theme.name} · Blip Online preview`; /* someone the host let in */$('card-coffee').hidden=!theme.cafe&&!theme.bar;
 const c=$('card');c.hidden=false;c.style.left=clamp(x-c.offsetWidth/2,hole.left+8,hole.right-c.offsetWidth-8)+'px';c.style.top=Math.max(hole.top+8,y-c.offsetHeight-12)+'px'}
// Bump opens the six styles (bump-fx.cjs); the chosen one plays big on their screen.
$('card-bump').onclick=()=>{if(!cardFor)return;if(SPACE){$('card-bumps').hidden=!$('card-bumps').hidden;return}cardFor.shake=performance.now()+450;sfx.bump();sayAll(`*bumps ${cardFor.name}*`);closePanels()};
for(const b of document.querySelectorAll('#card-bumps button'))b.onclick=()=>{if(!cardFor)return;cardFor.shake=performance.now()+450;sfx.bump();sayAll(`*bumps ${cardFor.name}*`);window.worldWin.space.send('bump',{to:cardFor.id,style:b.dataset.bump}).catch(()=>{});$('card-bumps').hidden=true;closePanels()};
$('btn-play').onclick=()=>startGame();var decorOnArrive=false;
$('btn-decor').onclick=()=>{if(theme.home&&!homeOwner){$('decor').hidden?openDecor():closePanels();return}if(switching)return;closePanels();homeOwner=null;decorOnArrive=true;switching={key:'home',start:performance.now()};sfx.door()};
$('card-invite').onclick=()=>{if(!cardFor)return;const f=cardFor;closePanels();passes.has(f.id)?uninvite(f.id,f.name):inviteToRoom(f.id,f.name)};
// Right-click a Blip › Add friend (owner, 2026-10-28): a request they answer in their Friends list, like a Blip code.
var friendAsked=new Set(),friendIncoming=new Set();
// Every accepted/request/removed change reaches the open world, not just the egg's Friends page.
function syncWorldFriends(rows){if(!Array.isArray(rows))return;myFriends=new Set(rows.filter(f=>f.relation==='friend').map(f=>f.id));friendAsked=new Set(rows.filter(f=>f.relation==='outgoing').map(f=>f.id));friendIncoming=new Set(rows.filter(f=>f.relation==='incoming').map(f=>f.id));
 if(cardFor&&!$('card').hidden){paintFriendAction(cardFor);paintCardExtras(cardFor)}if(!$('nav').hidden)paintNav();if(MAP.open)paintWorlds()}
function paintFriendAction(e){const b=$('card-friend'),other=/^[0-9a-f-]{36}$/i.test(String(e.id))&&e.id!==spaceMe?.id,friend=myFriends.has(e.id);b.hidden=!other;b.disabled=friend||friendAsked.has(e.id);b.textContent=friend?'Friends ✓':friendIncoming.has(e.id)?'Accept friend':friendAsked.has(e.id)?'Request sent':'Add friend'}
// Mute and Report (Social-Worlds-Audit rec 1, 2026-10-28): muting hides their chat and Bumps from you (main.cjs drops
// them); Report asks why, sends it to the Blip team and mutes them too. Three reports in a day pause their world chat.
var worldMuted=new Set();if(SPACE)window.worldWin.space.muted?.().then(l=>{worldMuted=new Set(l||[])},()=>{});
$('card-mute').onclick=async()=>{if(!cardFor)return;const f=cardFor,on=!worldMuted.has(f.id);try{worldMuted=new Set(await window.worldWin.space.mute(f.id,on));toast(on?`${f.name} is muted. You won’t see their chat or Bumps.`:`${f.name} is unmuted.`);closePanels()}catch(e){toast(errText(e))}};
$('card-report').onclick=()=>{if(!cardFor)return;$('card-bumps').hidden=true;$('card-why').hidden=!$('card-why').hidden};
for(const b of document.querySelectorAll('#card-why button'))b.onclick=async()=>{if(!cardFor)return;const f=cardFor;closePanels();try{const r=await window.worldWin.space.report(f.id,b.dataset.why);worldMuted.add(f.id);toast(r?.sent?`Thanks. ${f.name} is reported and muted for you.`:`${f.name} is muted for you. The report couldn’t reach the Blip team yet (Blip Online needs an update).`)}catch(e){toast(errText(e))}};
$('card-friend').onclick=async()=>{if(!cardFor)return;const f=cardFor,b=$('card-friend');b.disabled=true;try{const r=await window.worldWin.space.addFriend(f.id);if(r==='accepted'){myFriends.add(f.id);friendAsked.delete(f.id);friendIncoming.delete(f.id);toast(`You and ${f.name} are friends now!`);closePanels()}else{friendAsked.add(f.id);b.textContent='Request sent';toast(`Friend request sent to ${f.name}.`)}}catch(e){b.disabled=false;toast(errText(e))}};
$('card-remove').onclick=async()=>{if(!cardFor)return;const f=cardFor;closePanels();try{await window.worldWin.space.remove(f.id);toast(`${f.name} was removed from your server.`)}catch(e){toast(errText(e))}};
$('card-trade').onclick=()=>{if(!cardFor)return;tradeWith=cardFor.id;tradeGet.clear();closePanels();$('btn-shop').click();setTimeout(()=>{shopTab='trades';paintShop()},60)};
$('card-gift').onclick=()=>{if(!cardFor)return;giftTo=cardFor.id;const n=cardFor.name;closePanels();$('btn-shop').click();setTimeout(()=>[...document.querySelectorAll('#shop-tabs button')].find(b=>/^catalog$/i.test(b.textContent.trim()))?.click(),60);toast(`Pick something for ${n}, then press Gift to a friend.`)};
$('card-watch').onclick=()=>{if(!cardFor)return;const e=cardFor,pp=spacePeople.find(p=>p.id===e.id);$('card').hidden=true;startWatch({id:e.id,name:e.name,pl:pp&&pp.pl})};
$('card-visit').onclick=()=>{if(!cardFor||switching)return;if(SPACE){visitRoom(cardFor.id,cardFor.name);return}homeOwner={name:cardFor.name,layout:friendLayout(cardFor.name)};switching={key:'home',start:performance.now()};sfx.door();closePanels()};
$('btn-music').onclick=()=>$('queue').hidden?openQueue():closePanels();$('q-add').onclick=()=>shareLink();$('q-form').onsubmit=e=>{e.preventDefault();if(!$('q-add').disabled)shareLink()};$('q-link').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!$('q-add').disabled)shareLink()}};$('q-listen').onclick=()=>{club.listen=!club.listen;paintQueue();setListen(club.listen);if(club.listen&&club.cur?.uri&&window.worldWin?.music)window.worldWin.music('playtrack',club.cur.uri).catch(()=>{})};
$('btn-coffee').onclick=()=>$('menu').hidden?openMenu():closePanels();
$('card-coffee').onclick=()=>{if(!cardFor)return;const f=cardFor,drink=pick(Object.keys(menuOf()));sayAll(`☕ on me, ${f.name}`);
 if(SPACE){say(barista,`one ${DRINKS[drink].name.toLowerCase()} for ${f.name}, from you`);sfx.brew();window.worldWin.space.send('order',{for:f.id,drink,room:roomKey}).catch(()=>{});closePanels();return}
 order(f,drink,'you');closePanels()};
$('card-wave').onclick=()=>{if(!cardFor)return;emote(me,'wave');sayAll(`\u{1F44B} hey ${cardFor.name}`);if(!SPACE)setTimeout(()=>cardFor&&emote(cardFor,'wave'),600);closePanels()};
const roomY=y=>y-(reduced?0:Math.sin(performance.now()/1600)*2);
function personAt(x,y){y=roomY(y);let hit=null;for(const e of ents){const [ex,ey]=iso(e.i,e.j),w=30*room.P,h=w*ASPECT;if(x>ex-w/2&&x<ex+w/2&&y>ey-h&&y<ey+4)hit=e}return hit}
cv.addEventListener('mousemove',ev=>{if(state!=='room')return;const [i,j]=toGrid(ev.clientX,roomY(ev.clientY));hover=[Math.round(i),Math.round(j)];const hs=decorating?null:seatPick(ev.clientX,ev.clientY),tip=$('hint-tip');if(hs&&hs.label&&!personAt(ev.clientX,ev.clientY)){tip.textContent=hs.label;tip.style.left=ev.clientX+'px';tip.style.top=ev.clientY+'px';tip.hidden=false}else tip.hidden=true;hoverPlace=hs&&hs.label&&!personAt(ev.clientX,ev.clientY)?hs:null;if(!hoverPlace)tip.classList.remove('anchored');else if(glowKey===hoverPlace.f)placeGlowTip();cv.style.cursor=hs||personAt(ev.clientX,ev.clientY)||free(hover[0],hover[1])||(theme.cafe&&hover[0]>=1&&hover[0]<=4&&hover[1]>=0&&hover[1]<=1)?HAND_CURSOR:'default'});
cv.addEventListener('mouseleave',()=>{$('hint-tip').hidden=true;hoverPlace=null});
{let wheelAcc=0,drag=null,dragged=false;
 cv.addEventListener('wheel',ev=>{if(state!=='room'||MAP.open)return;ev.preventDefault();wheelAcc+=ev.ctrlKey?ev.deltaY*4:ev.deltaY;if(Math.abs(wheelAcc)>=90){zoomBy(wheelAcc<0?1:-1);wheelAcc=0}},{passive:false});
 cv.addEventListener('pointerdown',ev=>{if(state!=='room'||ev.button!==0||placing)return;if(theme.pond&&!seatPick(ev.clientX,ev.clientY)&&!personAt(ev.clientX,ev.clientY)){document.activeElement?.blur?.();skPtr={id:ev.pointerId,x:ev.clientX,y:ev.clientY};return}drag={x:ev.clientX,y:ev.clientY,p:pan.slice(),id:ev.pointerId};dragged=false});
 addEventListener('pointermove',ev=>{if(skPtr&&ev.pointerId===skPtr.id){skPtr.x=ev.clientX;skPtr.y=ev.clientY;return}if(!drag||ev.pointerId!==drag.id)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;if(!dragged&&Math.hypot(dx,dy)<7)return;if(!dragged){dragged=true;cv.style.cursor='grabbing';$('hint-tip').hidden=true}pan=[drag.p[0]+dx,drag.p[1]+dy];layoutRoom()});
 addEventListener('pointerup',ev=>{if(skPtr&&ev.pointerId===skPtr.id){skPtr=null;return}if(!drag||ev.pointerId!==drag.id)return;drag=null;if(dragged){cv.style.cursor='';setTimeout(()=>dragged=false,0)}});
 cv.addEventListener('click',ev=>{if(dragged){ev.stopImmediatePropagation();dragged=false}},true); /* a drag isn't a click: no walking */
 addEventListener('keydown',ev=>{if(state!=='room'||document.activeElement?.tagName==='INPUT')return;if(ev.key==='+'||ev.key==='=')zoomBy(1);else if(ev.key==='-'||ev.key==='_')zoomBy(-1);else if(ev.key==='0'){zoomStep=0;pan=[0,0];layoutRoom()}})}
cv.addEventListener('contextmenu',ev=>{if(state!=='room')return;const p=personAt(ev.clientX,ev.clientY);if(!p)return;ev.preventDefault();const [ex,ey]=iso(p.i,p.j);showCard(p,ex,ey-room.TW*.8)}); // right-click a Blip: invite them to your room and more
cv.addEventListener('click',ev=>{if(state!=='room'||!$('study-pick').hidden)return;hideAsk();if(gameClick(ev.clientX,ev.clientY))return;if(decorating&&theme.home&&!homeOwner){const [di,dj]=toGrid(ev.clientX,roomY(ev.clientY));if(decorClick(Math.round(di),Math.round(dj)))return}if(theme.spring&&duckClick(ev.clientX,roomY(ev.clientY)))return;const p=personAt(ev.clientX,ev.clientY);if(p){const [ex,ey]=iso(p.i,p.j);showCard(p,ex,ey-room.TW*.8);return}closePanels();
 if(catchStar(ev.clientX,ev.clientY))return;const [i,j]=toGrid(ev.clientX,roomY(ev.clientY)),ti=Math.round(i),tj=Math.round(j);if(decorClick(ti,tj))return;{const s=!decorating&&seatPick(ev.clientX,ev.clientY);if(s){if(s.then==='station'){openStation(s.station);return}if(s.stand&&s.then==='arcade'){askArcade(s);return}goSit(me,s);return}}if(theme.cafe&&ti>=1&&ti<=4&&tj>=0&&tj<=1){openMenu();return}if(theme.bar&&ti===0&&tj>=5&&tj<=7){openMenu();return}if(roomKey==='plaza'&&ti>=4&&ti<=5&&tj>=4&&tj<=5){wish();return}if(theme.pond)return;if(free(ti,tj)||(ADMIN.fly&&ti>=0&&tj>=0&&ti<N&&tj<N)){me.ti=ti;me.tj=tj;me.order=null}});
$('leave').onclick=()=>exitWorld($('leave')); /* Exit world (owner, 2026-11-03, ways-out A); the Map is on the bar */addEventListener('keydown',ev=>{if(game?.k==='ddr'&&ev.target.tagName!=='INPUT'&&ev.key in ARROW_KEY){ev.preventDefault();ddrKey(ARROW_KEY[ev.key]);return}if(ev.key===' '&&!game?.mini&&game?.k==='club'&&ev.target.tagName!=='INPUT'){ev.preventDefault();danceHit();return}if(ev.key==='Escape'){escapeKey()}});
// Escape closes whatever is open first (shop, volume, decorate, queues, a game, an invite); only with nothing open does it
// leave, and in a shared world it asks for a second Escape (2026-10-19 audit F2: Escape in the Shop left a hang out).
let escAt=0;
function escapeKey(){if(!$('play-ask').hidden){hideAsk();return}if(!$('game').hidden){$('game-close').click();return}if(!$('invite-pop').hidden){$('invite-pop').hidden=true;return}
 if(['nav','card','menu','queue','gifq','decor','shop','soundp','study-pick','chatlog','roominfo','style'].some(id=>$(id)&&!$(id).hidden)){closePanels();$('study-pick').hidden=true;return}
 if(SPACE&&spacePeople.length&&Date.now()-escAt>2500){escAt=Date.now();toast('Press Escape again to leave the world.');return}leaveStart()}
// The Friend Bar sits on the bottom bar's line, 28 px in from the left (owner, 2026-11-03: "isnt alligned with the bar");
// the bottom bar moves right just enough to clear it, and when there isn't room the Friend Bar goes above it.
function placeDaily(bar,right){const d=$('daily-peek');if(!d||d.hidden)return;const top=parseFloat(bar.style.top)||H-80;d.style.right=(W-right+14)+'px';d.style.bottom=(H-top+18)+'px'}
function placePeek(bar){const pk=$('chatpeek');if(!pk||pk.hidden)return;const fb=$('fbar'),barTop=parseFloat(bar.style.top)||H-80,fbTop=fb&&!fb.hidden&&fb.offsetWidth?fb.getBoundingClientRect().top:barTop;
 const r=bar.getBoundingClientRect(); /* sits on the bar's top-left corner, like a tab of the bar (owner 2026-12-10: "doesn't feel intentional") */
 pk.style.left=Math.max(8,Math.round(r.left))+'px';pk.style.bottom=(H-Math.min(barTop,fbTop)+10)+'px'}
function placeFbar(bar,cx,right){const fb=$('fbar');if(!fb)return;fb.style.bottom='';if(fb.hidden||!fb.offsetWidth)return;
 const top=parseFloat(bar.style.top)||0,w=bar.offsetWidth,clear=28+fb.offsetWidth+6+14;
 if(clear+w<=right-8){const c=Math.max(cx,clear+w/2);bar.style.left=c+'px';fb.style.bottom=(H-(top+bar.offsetHeight))+'px'}else fb.style.bottom=(H-top+16)+'px'}
function placeHud(){const {cx,left,right,top,bot}=hole;Object.assign($('dec-turn').style,{left:(cx-64)+'px',top:(top+12)+'px'});Object.assign($('dec-away').style,{left:(cx+64)+'px',top:(top+12)+'px'});Object.assign($('room-name').style,{left:(left+14)+'px',top:(top+12)+'px'});Object.assign($('np').style,{left:(left+14)+'px',top:(top+46)+'px'});Object.assign($('leave').style,{right:(W-right+14)+'px',top:(top+12)+'px'});Object.assign($('vote').style,{right:(W-right+14)+'px',top:(top+52)+'px'});
 const toastEl=$('toast');toastEl.style.left=cx+'px';toastEl.style.top=(top+(theme.club?84:52))+'px';toastEl.style.transform='translateX(-50%)';
 const bar=$('bar');bar.style.maxWidth=Math.max(320,right-left-16)+'px';bar.style.left=cx+'px';bar.style.top=(bot-8-Math.max(42,bar.offsetHeight))+'px';bar.style.transform='translateX(-50%)'; /* wraps onto two rows in a small window */placeFbar(bar,cx,right);placePeek(bar);placeDaily(bar,right);const nav=$('nav');nav.style.left=(cx-bar.offsetWidth/2)+'px';nav.style.bottom=(H-bot+58)+'px';const menu=$('menu');menu.style.left=nav.style.left;menu.style.bottom=nav.style.bottom;const qu=$('queue');qu.style.left=nav.style.left;qu.style.bottom=nav.style.bottom;const gq=$('gifq');gq.style.left=nav.style.left;gq.style.bottom=nav.style.bottom;const dc=$('decor');dc.style.left=nav.style.left;dc.style.bottom=nav.style.bottom;$('dec-list').style.maxHeight=Math.max(120,bot-top-250)+'px';dockGame();const sp=$('study-pick');sp.style.left=cx+'px';sp.style.top=(hole.cy-20)+'px';sp.style.transform='translate(-50%,-50%)'}
function resize(){W=innerWidth;H=innerHeight;const full=WINDOWED&&W>=screen.availWidth-8&&H>=screen.availHeight-8;
 DPR=Math.min(full?1.5:2,devicePixelRatio||1);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);g.setTransform(DPR,0,0,DPR,0,0);ov.width=cv.width;ov.height=cv.height;OG.setTransform(DPR,0,0,DPR,0,0);overUsed=false;buildHole();if(snap)snapScale=snap.width/W;if(state==='room')placeHud()}
// ---- The shop (owner, 2026-10-18): coins, rolls and 30 room / drink / food cosmetics in colour and style variants
// (cosmetics-shop.js), plus 6 extras (bubble text, glitter outline, pixel burst, rainbow trail, gift confetti, sparkle
// entrance). Coins, rolls and owned items live on Blip Online and change only through its shop_* functions; the
// browser preview (no worldWin) keeps a pretend wallet so the shop can be tried. Drinks and food go on the floor or on
// a desk.
const SHOP=window.BlipShop,shopApi=(action,args={})=>window.worldWin?.shop?window.worldWin.shop(action,args):fakeShop(action,args);
const arcadeOwned=new Set();
// firstPick: the server says a free first pick is waiting (shop_first_pick_state, supabase/proposed/2026-11-02_first_visit.sql); it stays
// false, and nothing shows, until that SQL is applied. coinsSeen: the last balance, to notice the first coins you earn.
let firstPick=false,firstChoice=null,coinsSeen=null,shopSel=null,starterSkip=false;
let shopSt={coins:null,owned:new Set(),pity:SHOP.PITY,gifts:[],signedOut:false,notReady:false},shopTab='today',lockSub='wear',shopCat='furniture',shopBusy=false;
// browser preview only: a pretend wallet so the shop, rolls and placing can be tried without an account
const fakeW={coins:SHOP.STARTER,owned:[],since:0},fakeC={tries:0,since:0,prizes:[]};
try{for(const id of (JSON.parse(localStorage.getItem('blipWish')||'{}').owned||[]))if(SHOP.find(id)?.item.wish&&!fakeW.owned.includes(id))fakeW.owned.push(id)}catch{}
try{const v=JSON.parse(localStorage.getItem('blipAdvent')||'null');for(const p of Object.values(v?.opened||{}))if(p?.kind==='cosmetic'&&SHOP.find(p.id)?.item.xmas){arcadeOwned.add(p.id);if(!fakeW.owned.includes(p.id))fakeW.owned.push(p.id)}}catch{} /* advent cosmetics, kept on this device */
function fakeShop(action,a){const st=()=>({coins:fakeW.coins,owned:fakeW.owned.slice(),rolls_to_pity:SHOP.PITY-fakeW.since,gifts:[]});
 if(action==='state')return Promise.resolve(st());
 if(action==='first-pick-state')return Promise.resolve({available:!fakeW.firstTaken});
 if(action==='first-pick'){if(fakeW.firstTaken)return Promise.reject(Error('your first pick is already used'));fakeW.firstTaken=true;fakeW.owned.push(a.item);return Promise.resolve(st())}
 if(action==='visit')return Promise.resolve(true);
 if(action==='earn-skate'){const now=Date.now();if(now-(fakeW.skateAt||0)<55000)return Promise.resolve({added:0,coins:fakeW.coins});fakeW.skateN=now-(fakeW.skateAt||0)>180000?1:(fakeW.skateN||0)+1;fakeW.skateAt=now;const add=BlipPond.coinRate(fakeW.skateN);fakeW.coins+=add;return Promise.resolve({added:add,coins:fakeW.coins})} /* same rules as shop_earn('skate') in supabase/proposed/2026-12-10_pond_coins.sql */
 if(action==='daily')return Promise.resolve(q.has('daily')&&!fakeW.dailyDone?{ready:true,step:Math.max(1,Math.min(7,+q.get('daily')||3)),opened_today:false,rewards:['50','75','roll','100','roll','150','big']}:{ready:false,step:1}); /* preview: ?daily=3 */
 if(action==='daily-open'){fakeW.dailyDone=true;const s=Math.max(1,Math.min(7,+q.get('daily')||3)),coins={1:50,2:75,4:100,6:150}[s];if(coins){fakeW.coins+=coins;return Promise.resolve({step:s,kind:'coins',coins_added:coins,coins:fakeW.coins})}
  const r=s===7?'rare':'common',pool=SHOP.entries().filter(e=>e.rarity===r),e=pool[Math.floor(Math.random()*pool.length)],dup=fakeW.owned.includes(e.id);if(dup)fakeW.coins+=SHOP.REFUND[r];else fakeW.owned.push(e.id);
  return Promise.resolve({step:s,kind:'item',item:{item_id:e.id,rarity:r,duplicate:dup,refund:dup?SHOP.REFUND[r]:0},coins:fakeW.coins})}
 if(action==='quests')return Promise.resolve({day:'preview',bonus:false,quests:[{id:'q001',text:'Spend 5 minutes in The Plaza',tier:'easy',coins:20,done:false,paid:false,progress:.4,label:'2 of 5 min',kind:'time_in',room:'plaza'},{id:'q031',text:'Say 5 things in The Club',tier:'medium',coins:35,done:false,paid:false,progress:.2,label:'1 of 5',kind:'say_in',room:'club'},{id:'q050',text:'Catch 10 stars in one round of Star Catch',tier:'hard',coins:60,done:false,paid:false,progress:.7,label:'7 of 10',kind:'score',game:'stars'}]}); /* preview */
 if(action==='roll'){if(fakeW.coins<SHOP.ROLL)return Promise.reject(Error('not enough coins'));fakeW.coins-=SHOP.ROLL;const x=Math.random()*100,O=SHOP.ODDS;let r=fakeW.since+1>=SHOP.PITY||x<O.legendary?'legendary':x<O.legendary+O.epic?'epic':x<O.legendary+O.epic+O.rare?'rare':'common';fakeW.since=r==='legendary'?0:fakeW.since+1;
  const pool=SHOP.entries().filter(e=>e.rarity===r),e=pool[Math.floor(Math.random()*pool.length)],dup=fakeW.owned.includes(e.id);if(dup)fakeW.coins+=SHOP.REFUND[r];else fakeW.owned.push(e.id);return Promise.resolve({item_id:e.id,rarity:r,duplicate:dup,refund:dup?SHOP.REFUND[r]:0,coins:fakeW.coins,rolls_to_pity:SHOP.PITY-fakeW.since})}
 if(action==='buy'){const e=SHOP.entries().find(x=>x.id===a.item);if(fakeW.owned.includes(e.id))return Promise.reject(Error('already yours'));if(fakeW.coins<e.price)return Promise.reject(Error('not enough coins'));fakeW.coins-=e.price;fakeW.owned.push(e.id);return Promise.resolve(st())}
 if(action==='arcade-state')return Promise.resolve({coins:fakeW.coins,price:60,tries_left:10-fakeC.tries,pity_in:8-fakeC.since,prizes:fakeC.prizes.slice(),odds:SHOP.CRANE.GRIP});
 if(action==='arcade-crane'){const e=SHOP.find(a.target);if(!e)return Promise.reject(Error('unknown prize'));if(fakeC.tries>=10)return Promise.reject(Error('that\'s 10 tries today; the claw rests until tomorrow'));if(fakeW.coins<60)return Promise.reject(Error('not enough coins'));
  fakeW.coins-=60;fakeC.tries++;let r=e.variant.rarity,item=e.id;const lucky=Math.random()*100<SHOP.CRANE.GRIP[r],pity=fakeC.since+1>=8,won=lucky||pity;if(won&&!lucky&&r==='legendary'){const eps=SHOP.arcadePrizes().filter(x=>x.rarity==='epic');item=eps[Math.floor(Math.random()*eps.length)].id;r='epic'}
  let dup=false,refund=0;if(won){if(fakeC.prizes.includes(item)){dup=true;refund=SHOP.REFUND[r];fakeW.coins+=refund}else fakeC.prizes.push(item)}fakeC.since=won?0:fakeC.since+1;
  return new Promise(res=>setTimeout(()=>res({won,aimed:a.target,item_id:won?item:null,rarity:r,duplicate:dup,refund,coins:fakeW.coins,tries_left:10-fakeC.tries,pity_in:won?8:8-fakeC.since}),700))}
 if(action==='friends')return Promise.resolve([{id:'00000000-0000-4000-8000-000000000001',name:'Mia'}]);
 // Clubhouses in the preview: one group, everyone decorates
 if(action==='clubs')return Promise.resolve([{id:'00000000-0000-4000-8000-0000000000c1',name:'Night Bus Crew'}]);
 if(action==='club-get')return Promise.resolve({layout:fakeW.club||[{id:'plant',i:2,j:2,by:'x'},{id:'lamp',i:7,j:1,by:'x'}],rights:fakeW.clubRights||'all',owner:true,can_edit:(fakeW.clubRights||'all')==='all'||true,name:'Night Bus Crew'});
 if(action==='club-save'){fakeW.club=a.layout;return Promise.resolve({ok:true})}
 if(action==='club-rights'){fakeW.clubRights=a.rights;return Promise.resolve({rights:a.rights})}
 // Trading in the preview: Mia owns a few things, one open offer from her
 if(action==='trade-items')return Promise.resolve(SHOP.entries().filter((x,k)=>k%9===2).slice(0,8).map(x=>x.id));
 if(action==='trade-list')return Promise.resolve(fakeW.offerGone?[]:[{id:'00000000-0000-4000-8000-0000000000aa',mine:false,with:'00000000-0000-4000-8000-000000000001',name:'Mia',give:[SHOP.entries()[11].id],get:[fakeW.owned[0]||SHOP.entries()[0].id],at:new Date().toISOString()}]);
 if(action==='trade-offer')return Promise.resolve('00000000-0000-4000-8000-0000000000bb');
 if(action==='trade-respond'||action==='trade-cancel'){fakeW.offerGone=true;return Promise.resolve({status:a.accept?'accepted':'declined'})}
 if(action==='gift'){const e=SHOP.entries().find(x=>x.id===a.item);if(fakeW.coins<e.price)return Promise.reject(Error('not enough coins'));fakeW.coins-=e.price;return Promise.resolve(st())}
 return Promise.reject(Error('Not in the preview.'))}
function shopTake(v){if(!v)return;if(v.signedOut){shopSt.signedOut=true;return}if(v.notReady){shopSt.notReady=true;return}shopSt.signedOut=shopSt.notReady=false;
 if(Number.isFinite(+v.coins))shopSt.coins=+v.coins;if(Array.isArray(v.owned))shopSt.owned=new Set([...v.owned.map(String),...arcadeOwned]);if(Number.isFinite(+v.rolls_to_pity))shopSt.pity=+v.rolls_to_pity;if(Array.isArray(v.gifts))shopSt.gifts=v.gifts;
 if(v.item_id&&!v.duplicate)shopSt.owned.add(String(v.item_id));paintCoins();
 if(Array.isArray(v.owned)&&window.worldWin){const special=id=>{const it=SHOP.find(id)?.item;return !!(it&&(it.wish||it.xmas||it.arcade))},keep=myLayout.filter(p=>!SHOP.find(p.id)||shopSt.owned.has(p.id)||(!extrasOn()&&special(p.id)));if(keep.length!==myLayout.length){myLayout.length=0;myLayout.push(...keep);saveLayout();rebuildHome()}}} // something traded away leaves your room too (playtest build F8)
const refreshShop=()=>{const main=shopApi('state').then(v=>{shopTake(v);loadExtras();if(!$('shop').hidden)paintShop();if(decorating)paintDecor()}).catch(()=>{});
 Promise.resolve(shopApi('first-pick-state')).then(v=>{const on=!!(v&&v.available);if(on!==firstPick){firstPick=on;if(!$('shop').hidden)paintShop()}}).catch(()=>{});
 // prizes won at the claw are kept apart from the shop's own owned list, then merged in so they show up in Decorate
 shopApi('arcade-state').then(v=>{if(v&&Array.isArray(v.prizes)){for(const id of v.prizes){arcadeOwned.add(String(id));shopSt.owned.add(String(id))}if(decorating)paintDecor()}}).catch(()=>{});return main};
function paintCoins(){const v=shopSt.coins==null?'–':shopSt.coins.toLocaleString();$('coin-count').textContent=v;$('shop-coins-n').textContent=v;$('quests-coins').textContent=v;
 // The first coins you earn (a small rise: game rounds, quests, a daily gift; not the invite starter) introduce the shop once.
 if(shopSt.coins!=null){const d=shopSt.coins-coinsSeen;if(coinsSeen!=null&&d>0&&d<=400)firstCoins();coinsSeen=shopSt.coins}}
function firstCoins(){if(readLS('blipShopEarned:1'))return;writeLS('blipShopEarned:1',1);window.armShopIntro?.()}
// A small dot on the Shop button while today's daily picks are unseen (cleared when the Today page is shown).
function paintShopDot(){const b=$('btn-shop');if(!b)return;const fresh=readLS('blipShopDay')!==dayKey();b.classList.toggle('fresh',fresh);
 if(fresh)b.setAttribute('aria-label','Shop and capsules, new daily picks');else b.removeAttribute('aria-label')}

// Drawing. Each item gets its variant's palette [main, shade, light] (pal2 = a second colour) and, from Rare up, motion.
const RAR_COL={common:'#9aa3b5',rare:'#4aa8ff',epic:'#b36bff',legendary:'#ffb020'};
const SURFACES={desk:.75,codedesk:.7}; // tile heights (× TH) things can stand on
let thumbing=false;
function surfaceAt(i,j){if(thumbing||!theme.home)return 0;const list=homeOwner?homeOwner.layout:myLayout;for(const p of list){const h=SURFACES[p.id];if(h&&DECOR[p.id]&&i>=p.i&&i<p.i+DECOR[p.id].w&&j>=p.j&&j<p.j+DECOR[p.id].d)return h}return 0}
const BIGCANE=(()=>{const W=13,H=29,inn=(c0,r0)=>{const c=c0-1,r=r0;/* one column and row of room so the outline closes round the hook's end (owner, 2026-12-10) */const dx=c-5.5,dy=r-6,d=Math.hypot(dx,dy);if(r<=6)return d>=2.6&&d<=5.6;if(c>=7.5&&c<=10.6)return true;return r<=10&&c>=.4&&c<=3.5};
 const out=[];for(let r=0;r<H;r++){let row='';for(let c=0;c<W;c++){const a=inn(c+.5,r+.5);if(!a){row+=[[1,0],[-1,0],[0,1],[0,-1]].some(([u,v])=>inn(c+u+.5,r+v+.5))?'k':'.';continue}row+=((r+c)%6<3)?'r':'w'}out.push(row)}return out})();
const GIFT_BOX=['.kk.kk.','kyykyyk','kkkkkkk','kccycck','kyyyyyk','kccycck','kkkkkkk'],BREATH_PUFF=[['.b.','bwb','.b.'],['.bbb.','bwwwb','bwwwb','.bbb.'],['..bb.bb.','.bwwbwwb','bwwwwwwb','bwwwwwwb','.bbbbbb.']];
const NUTCRACKER=['.....kkk.....','....kyyyk....','...kkkkkkk...','...kbbbbbk...','...kbbbbbk...','..kyyyyyyyk..','..kwfffffwk..','..kwfefefwk..','..kwpfffpwk..','..kwwkkkwwk..','..kwwwwwwwk..','.kkkwwwwwkkk.','kyyrrrrrrryyk','kyrrrryrrrryk','krrkrryrrkrrk','krrkrryrrkrrk','kfkwwwwwwwkfk','.kkBBBBBBBkk.','...kBBkBBk...','...kBBkBBk...','...kBBkBBk...','...kbbkbbk...','..kbbbkbbbk..','..kkkkkkkkk..'];
const WOOD_SLED=['.............................kk............','....................kk.....kkrrk...........','...................kyykk..krrrrrk..........','..................kyydyykkrrrkrrk..........','...................kyyyyyywrk.krk..........','....................kkyyyyyybkrrk......kk..','..................kkwwwwyyyyyywrk....kkrrk.','................kkwwwwwwbbyyyyyykkk.krrrrrk','..............kkwwwwwwbbRwwwyyyyyywkrrrkrrk','...........kkkwwwwwwbbkwwwwwwwyyyyyyrrk.krk','.........kkwwwwwwwbbkwwwwwwwbwwwyyyyyykkrrk','.......kkwwwwwwwbbkwwwwwwwbwwwwwwwyyydYkrrk','.....kkwwwwwwwbbkwwwwwwwbwwwwwwwwbRkyYrrrk.','...kkwwwwwwwbbkwwwwwwwbwwwwwwwwbbkRkkrrrk..','.kkwwwwwwwbbkwwwwwwbbwwwwwwwwbbkkkRrrrrk...','kwwwwwwwbbkwwwwwwbbkwwwwwwwbbkkkkrrrrkk....','kwwwwwbbkwwwwwwbbkwwwwwwwRbkkkkrrrrkk......','.kwwbbRwwwwwwbbkwwwwwwwbbRkkkrrrrkk........','..kbkwwwwwwbbkwwwwwwwbbkkRkrrrrkk..........','..kkkrwwwbbkwwwwwwwbbkkkkrrrrkk............','.krrrrrkbkwwwwwwRbbkkkkrrrrkk..............','.krrrkk.kkwwwwwbRkkkkrrrrkk................','..kkk.....kwwbbkRkkrrrrkk..................','...........kbkkkRrrrrkk....................','............kkkrrrrkk......................','...........krrrrrkk........................','...........krrrkk..........................','............kkk............................'];
const SH={
 // Christmas decor (owner 2026-12-10, approved list): only from the Trailhead Hut advent calendar
 // redrawn after the owner's review (2026-12-10: "make it a litte smaller and wider")
 minitree:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,pot=[i+.34,j+.34,.32,.32,TH*.24];blk(...pot,'#c4543e');onTop(pot,.12,.88,.12,.88,'#5a3a26');onL(pot,0,1,.7,.85,'#ffd84a');
  const [x,y]=iso(i,j),base=y-TH*.24,R=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(sx(a),sx(b),Math.max(P,sx(w)),Math.max(P,sx(h)))};R(x-P,base-P*2,P*2,P*2,'#5a3a26');const T=[];
  for(let k=0;k<3;k++){const top=base-P*2-TH*(1.12-k*.32),bot=top+TH*.46,hw=TW*(.14+k*.065);T.push([top,bot,hw]);for(let yy=top;yy<bot;yy+=P){const u=(yy-top)/(bot-top),half=Math.max(P,hw*u);R(x-half-P,yy,half*2+P*2,P,'#163f28');R(x-half,yy,half,P,'#4fae5e');R(x,yy,half,P,'#2f7f44')}R(x-hw,bot-P,hw*2,P,'#1f5a34');
   for(let q=-hw+P*2;q<hw-P;q+=P*3)R(x+q,bot-P*2,P*2,P,k%2?'#ffd84a':'#ff5a5a')}
  const bulbs=[[0,-.3],[1,.5],[1,-.45],[2,-.7],[2,.05],[2,.68]],cols=['#ff5a5a','#ffd84a','#4aa8ff','#ff7ac8'];
  bulbs.forEach(([k,u],n)=>{const on=reduced||(Math.floor(t/520)+n)%3!==0,[top,bot,hw]=T[k],bx=x+u*hw,by=top+(bot-top)*.55;R(bx-P/2,by,P,P,on?cols[n%4]:'#1f3a2a');if(on){g.globalAlpha=.35;R(bx-P*1.5,by-P,P*3,P*3,cols[n%4]);g.globalAlpha=1}});
  const st=[x,T[0][0]-P];R(st[0]-P*1.5,st[1]-P/2,P*3,P,'#ffd84a');R(st[0]-P/2,st[1]-P*1.5,P,P*3,'#ffd84a');R(st[0]-P/2,st[1]-P/2,P,P,'#fff6c8')},
 snowglobe:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,bs=[i+.3,j+.3,.4,.4,TH*.24];blk(...bs,'#8a5a3a');onL(bs,0,1,.35,.6,'#ffd84a');const [x,y]=iso(i,j),r=TW*.15,cy=sx(y-TH*.24-r*.9),cx=sx(x);
  g.fillStyle='#1a1030';g.beginPath();g.arc(cx,cy,r+P,0,7);g.fill();g.fillStyle='#cfe8fb';g.beginPath();g.arc(cx,cy,r,0,7);g.fill();g.save();g.beginPath();g.arc(cx,cy,r,0,7);g.clip();
  const R=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(sx(a),sx(b),Math.max(P,sx(w)),Math.max(P,sx(h)))};R(cx-r,cy+r*.35,r*2,r,'#ffffff');R(cx-r,cy+r*.35,r*2,P,'#e6eef8');
  R(cx-r*.55,cy-r*.05,r*.55,r*.42,'#c4543e');R(cx-r*.5,cy+r*.12,P*1.5,r*.22,'#5a3418');R(cx-r*.38,cy+r*.02,P*1.5,P*1.5,'#ffd84a');for(let q=0;q<4;q++)R(cx-r*.62+q*P*.5,cy-r*.05-q*P,r*.65-q*P,P,'#ffffff');
  for(let q=0;q<4;q++)R(cx+r*.28-q*P*.5,cy-r*.2+q*P*1.5,P+q*P,P*1.5,q%2?'#2f7f44':'#4fae5e');
  for(let k=0;k<10;k++){const ph=reduced?k*.13:(t/(2600+k*170)+k*.37)%1,fx=cx+Math.sin(ph*9+k*2.3)*r*.75,fy=cy-r+ph*r*1.4;R(fx,fy,P,P,'#ffffff')}
  g.restore();g.fillStyle='#ffffffcc';g.fillRect(sx(cx-r*.6),sx(cy-r*.55),P,sx(r*.4));g.fillRect(sx(cx-r*.45),sx(cy-r*.7),sx(r*.25),P)},
 presentpile:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,c2=va.pal2?va.pal2[0]:'#5fd068',gift=(a,b,w,d,h,c,r,lift=0)=>{const bb=[a,b,w,d,h,lift];blk(a,b,w,d,h,c,{lift,ao:!lift});onTop(bb,.42,.58,0,1,r);onTop(bb,0,1,.42,.58,r);onL(bb,.42,.58,0,1,r);onR(bb,.42,.58,0,1,r);
   const [bx,by]=ptTop(bb,.5,.5);g.fillStyle=r;g.fillRect(sx(bx-P*2),sx(by-P*2),P*2,P*2);g.fillRect(sx(bx),sx(by-P*2),P*2,P*2);g.fillStyle=tint(r,-.35);g.fillRect(sx(bx-P/2),sx(by-P),P,P)};
  gift(i+.08,j+.1,.5,.48,TH*.6,m,'#ffd84a');gift(i+.16,j+.2,.32,.3,TH*.36,'#ffffff','#e0443e',TH*.6);gift(i+.6,j+.16,.3,.3,TH*.42,c2,'#ffffff');gift(i+.18,j+.62,.3,.3,TH*.32,'#4aa8ff','#ffffff');gift(i+.56,j+.56,.36,.36,TH*.5,'#ffd84a','#e0443e')},
 // one big candy cane (owner, 2026-12-10); round 3: a proper pixel snow pile at the foot
 candycanes:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=ptTop([i+.4,j+.4,.2,.2,0],.5,.5);
  pxRows(BIGCANE,{k:'#1a1030',r:'#e0443e',w:'#ffffff'},sx(x-P*10),sx(y-P*31),P,false);pxRows(['......kkkkkkkk........','...kkkwwwwwwwwkkkk....','.kkwwwwwwwwwwwwwwwkk..','kwwwwwwwwwwwwwwwwwwwk.','kwwwwwwwwwwwwwwwwssswk','.ksswwwwwwwsssssssssk.','..kkkkkkkkkkkkkkkkkk..'],{k:'#8f9fcb',w:'#ffffff',s:'#dbe6f7'},sx(x-P*11),sx(y-P*6),P)},
 // round 3 (owner: "simplify, make it a mug"): just a red mug with a handle and cocoa, and steam
 hotcocoa:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=ptTop([i+.4,j+.4,.2,.2,0],.5,.5);ell(x,y,P*6,P*2,'#00000022');
  pxRows(['kkkkkkkkk....','kLcccccLk....','klrrrrrRkkk..','klrrrrrRrrRk.','klrrrrrRk.Rk.','klrrrrrRk.Rk.','klrrrrrRrrRk.','klrrrrrRkkk..','kRRRRRRRk....','.kkkkkkk.....'],{k:'#1a1030',c:'#6a3a1a',L:'#ff8a80',l:'#ff6a60',r:'#e0443e',R:'#a02a2a'},sx(x-P*5),sx(y-P*10),P);
  if(!reduced)for(let k=0;k<3;k++){const ph=(t/1800+k/3)%1;g.globalAlpha=(1-ph)*.7;g.fillStyle='#ffffff';g.fillRect(sx(x-P*3+k*P*2+Math.sin(ph*6+k)*P),sx(y-P*12-ph*TH*.8),P,P*2)}g.globalAlpha=1},
 // round 4 (owner: "research what a sled looks like"): a classic wooden sled. Slatted deck on struts, red steel runners that curl
 // up and back at the front, and a steering crossbar across the front
 woodsled:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,[x,y]=iso(i+.5,j+.5);ell(x,y,TH*.62,TH*.24,'#00000018');
  pxRows(WOOD_SLED,{k:'#1a1030',r:'#e0443e',R:'#a02a2a',w:'#d49a62',b:'#8a5230',y:'#7a4a26',Y:'#5a3418',d:'#1a1030'},sx(x-P*21),sx(y-P*20),P)},
 // the hill snowman, a little shorter (owner's review, 2026-12-10)
 snowman:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,[x,y]=iso(i,j);ell(x,y,TH*.45,TH*.2,'#00000018');
  for(const [dy,r] of [[-TH*.36,TH*.4],[-TH*.84,TH*.29],[-TH*1.2,TH*.22]]){ell(x,y+dy,r+P,r+P,'#8f9fcb');ell(x,y+dy,r,r,'#ffffff');ell(x+r*.3,y+dy+r*.3,r*.55,r*.45,'#e3e9f7')}
  g.fillStyle='#2a1620';g.fillRect(x-TH*.1,y-TH*1.27,P*1.4,P*1.4);g.fillRect(x+TH*.05,y-TH*1.27,P*1.4,P*1.4);g.fillStyle='#ff8a2a';g.beginPath();g.moveTo(x,y-TH*1.17);g.lineTo(x+TH*.24,y-TH*1.13);g.lineTo(x,y-TH*1.09);g.closePath();g.fill();
  g.fillStyle=LODGE.redD;g.fillRect(x-TH*.28,y-TH*1.02,TH*.56,P*2.4);g.fillStyle=LODGE.red;g.fillRect(x+TH*.08,y-TH*.98,P*2.4,TH*.3);
  g.fillStyle='#2a1620';g.fillRect(x-TH*.21,y-TH*1.5,TH*.42,P*1.6);g.fillRect(x-TH*.13,y-TH*1.74,TH*.26,TH*.26);for(const v of [-.68,-.86])g.fillRect(x-P*.5,y+TH*v,P*1.4,P*1.4);
  g.strokeStyle='#5e3220';g.lineWidth=P;g.beginPath();g.moveTo(x-TH*.28,y-TH*.86);g.lineTo(x-TH*.64,y-TH*1.1);g.moveTo(x+TH*.28,y-TH*.86);g.lineTo(x+TH*.6,y-TH*1.14);g.stroke()},
 wreath:(i,j,t,[m,s,l],va)=>{const {TW,TH,P}=room,right=thumbing||j===0,[cx,cy]=right?iso(i,j-.5):iso(i-.5,j),h=(room.wall||TH*4)*.55,r=TW*.2;
  g.save();g.translate(cx,cy-h);if(!thumbing)g.transform(1,right?.5:-.5,0,1,0,0);const R=(a,b,w,hh,c)=>{g.fillStyle=c;g.fillRect(Math.round(a/P)*P,Math.round(b/P)*P,w,hh)};
  for(let q=0;q<30;q++){const a=q/30*6.283,x=Math.cos(a)*r,y=Math.sin(a)*r;R(x-P*2,y-P*2,P*4,P*4,'#163f28')}
  for(let q=0;q<30;q++){const a=q/30*6.283,x=Math.cos(a)*r,y=Math.sin(a)*r,c=['#2f7f44','#4fae5e','#3f9a52'][q%3];R(x-P*1.5,y-P*1.5,P*3,P*3,c);if(Math.sin(a+2.3)>.3)R(x-P*.5,y-P*1.5,P,P,'#7bd08a')}
  for(let q=0;q<8;q++){const a=q/8*6.283+.3,x=Math.cos(a)*r*1.05,y=Math.sin(a)*r*1.05;R(x-P,y-P,P*2,P*2,'#1a1030');R(x-P,y-P,P,P,q%2?'#ff5a5a':'#e0443e')}
  const lit=reduced||Math.floor(t/600)%2;for(let q=0;q<5;q++){const a=q/5*6.283+1,x=Math.cos(a)*r*.85,y=Math.sin(a)*r*.85;R(x,y,P,P,(q+(lit?1:0))%2?'#ffd84a':'#8a6a2a')}
  pxRows(['kk.....kk','krk.k.krk','krrkrkrrk','kRrkkkrRk','.kk.k.kk.','...krk...','..krkRk..','..kk.kk..'],{k:'#1a1030',r:'#e0443e',R:'#a02a2a'},Math.round(-P*4.5),Math.round(r-P*2),P);g.restore()},
 lightreindeer:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),R=['.y..y.............','.yy.y..y..........','..yyy.yy..........','....yyy...........','....yy............','..yyyyy...........','yyy...y...........','yyyyy.y...........','....y.y...........','....y..yyyyyyyyy..','....y..........y.y','....y..........y..','....yyyyyyyyyyyy..','....y.y......y.y..','....y.y......y.y..','....y.y......y.y..','...yy.yy....yy.yy.'],on=reduced?1:.85+.15*Math.sin(t/400),x0=sx(x-P*9),y0=sx(y-P*17);ell(x,y,TW*.24,TH*.16,'#ffe58a30');
  g.save();g.globalAlpha=on;g.shadowColor='#ffd84a';g.shadowBlur=12;pxRows(R,{y:'#fff6c8'},x0,y0,P,true);g.shadowBlur=0;R.forEach((r,ri)=>[...r].forEach((c,ci)=>{if(c==='y'&&(ri*7+ci*3)%5===0){const tw=reduced||(Math.floor(t/350)+ri+ci)%3;g.fillStyle=tw?'#ffffff':'#ffd84a';g.fillRect(x0+(17-ci)*P,y0+ri*P,P,P)}}));g.restore()},
 // round 3 (owner denied the shelf twice): one big Christmas stocking hanging from a nail, fluffy cuff, white heel and toe
 stockingshelf:(i,j,t,[m,s,l],va)=>{const {TW,TH,P}=room,right=thumbing||j===0,[cx,cy]=right?iso(i,j-.5):iso(i-.5,j),h=(room.wall||TH*4)*.6;
  g.save();g.translate(cx,cy-h);if(!thumbing)g.transform(1,right?.5:-.5,0,1,0,0);const sw=reduced?0:Math.round(Math.sin(t/900)*.6)*P;g.fillStyle='#8a8aa0';g.fillRect(-P,-P*2,P*2,P*2);
  pxRows(['....kk......','...k..k.....','kkkkkkkkkk..','kwwswwwswk..','kwswwswwwk..','kkkkkkkkkk..','.krrrrrrk...','.krRrrrrk...','.krrrrRrk...','.krrrrrrk...','.kRrrrrrk...','.krrrRrrk...','.krrrrrrkkk.','.krrrrrrrwwk','.kwwrrrrrwwk','..kkkkkkkkk.'],{k:'#1a1030',w:'#ffffff',s:'#d8d4e8',r:'#e0443e',R:'#a02a2a'},-P*5+sw,-P,P);g.restore()},
 // new Christmas decor, round 3 (owner, 2026-12-10: "add a gingerbread man decoration ... more")
 gingerman:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,[x,y]=ptTop([i+.4,j+.4,.2,.2,0],.5,.5),bob=reduced?0:Math.round(Math.max(0,Math.sin(t/700))*1)*P;ell(x,y,P*6,P*2,'#00000022');
  pxRows(['....kkkkk....','...kccccck...','...kcwcwck...','...kccccck...','...kcwwwck...','kkkkccccckkkk','kcccccrccccck','kwcccccccccwk','kkkkccgcckkkk','...kccccck...','...kccwcck...','..kccccccck..','..kccckccck..','.kccck.kccck.','.kwwwk.kwwwk.','.kkkkk.kkkkk.'],{k:'#1a1030',c:'#c48a52',w:'#fff6ec',r:'#e0443e',g:'#5fd068'},sx(x-P*6.5),sx(y-P*16-bob),P)},
 // round 4 (owner: "refine"): tall black busby with a gold band, white hair and beard, a jaw that opens, gold epaulettes and buttons, white belt
 nutcracker:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,b=[i+.3,j+.3,.4,.4,TH*.1];blk(...b,'#3a5ab8');onL(b,0,1,.35,.6,'#ffd84a');onR(b,0,1,.35,.6,'#ffd84a');const [tx,ty]=ptTop(b,.5,.5),jaw=!reduced&&Math.floor(t/1600)%4===0,x0=sx(tx-P*6.5),y0=sx(ty-P*23);
  pxRows(NUTCRACKER,{k:'#1a1030',y:'#ffd84a',b:'#2a1a3a',B:'#3a5ab8',f:'#ffd3b0',e:'#1a1030',p:'#ff9a9a',w:'#ffffff',r:'#e0443e'},x0,y0,P);if(jaw){g.fillStyle='#1a1030';g.fillRect(x0+P*5,y0+P*9,P*3,P*2);g.fillStyle='#e0443e';g.fillRect(x0+P*6,y0+P*10,P,P)}},
 giftsack:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,[x,y]=ptTop([i+.4,j+.4,.2,.2,0],.5,.5);ell(x,y,P*8,P*2.5,'#00000022');
  pxRows(['...kkk..kkk...','...kgk..kbk...','..kkgkkkkbkk..','..kyyyyyyyyk..','...kRrrrrRk...','..kRrrrrrrRk..','.kRrrrrrrrrRk.','kRrrrrrrrrrrRk','kRrrrrwrrrrrRk','kRrrrrrrrrrrRk','kRRrrrrrrrrRRk','.kRRrrrrrrRRk.','..kkkkkkkkkk..'],{k:'#1a1030',g:'#5fd068',b:'#4aa8ff',y:'#ffd84a',r:'#e0443e',R:'#a02a2a',w:'#ffffff'},sx(x-P*7),sx(y-P*13),P)},
 // more variety (owner, 2026-10-20)
 comfycouch:(i,j,t,[m,s,l],va,w=2,d=1)=>{const C=window.BlipCouch;if(!C)return;const c2=va.pal2?va.pal2[0]:null,pal=C.palette(m,{pillow:c2&&va.v!=='patch'?c2:l,second:va.v==='patch'?c2:null});if(va.v==='velvet')pal.g=c2||'#ffd84a';
  drawCouch(i,j,w,d,'front',{pal,patch:va.v==='patch',tuft:va.v==='velvet'})},

 bloompot:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,c2=va.pal2?va.pal2[0]:l,pot=[i+.28,j+.28,.44,.44,TH*.5];blk(...pot,va.v==='moon'?'#3a3548':'#d98a5a');onTop(pot,.1,.9,.1,.9,'#5a3a26');const [x,y]=iso(i,j),sw=va.anim&&!reduced?Math.sin(t/700)*TW*.04:0;g.strokeStyle='#3f8f3f';
  if(va.v==='sunflower'){g.lineWidth=P*1.5;g.beginPath();g.moveTo(x,y-TH*.55);g.lineTo(x+sw,y-TH*1.8);g.stroke();ell(x-TW*.06,y-TH*1.1,TW*.08,TH*.1,'#5fcf6f');for(let a=0;a<10;a++)ell(x+sw+Math.cos(a*.63)*TW*.13,y-TH*1.9+Math.sin(a*.63)*TH*.22,TW*.06,TH*.09,a%2?m:tint(m,.2));ell(x+sw,y-TH*1.9,TW*.08,TH*.13,'#6a4428');return}
  g.lineWidth=P;[[-.13,1.2],[0,1.5],[.13,1.25],[-.05,1.02],[.07,1.05]].forEach(([dx,h],k)=>{const fx=x+dx*TW+sw*(k%2?1:-1),fy=y-TH*h;g.beginPath();g.moveTo(x,y-TH*.55);g.lineTo(fx,fy);g.stroke();
   if(va.v==='tulips'){const c=k%2?c2:m;pxs(fx-P*1.5,fy-P*3,P*3,P*3,c);pxs(fx-P*1.5,fy-P*4,P,P,c);pxs(fx+P*.5,fy-P*4,P,P,c)}else{for(let a=0;a<5;a++)ell(fx+Math.cos(a*1.26)*P*1.6,fy+Math.sin(a*1.26)*P*1.6,P*1.4,P*1.4,a%2?m:tint(m,.25));ell(fx,fy,P,P,va.fx?'#ffffff':'#ffe58a')}})},
 vase:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),c2=va.pal2?va.pal2[0]:null,sw=va.anim&&!reduced?Math.sin(t/600)*TW*.03:0,glass=va.v==='crystal'||va.v==='eternal';
  g.fillStyle=glass?'#bfe3ffaa':m;g.beginPath();g.moveTo(x-TW*.08,y-TH*.75);g.quadraticCurveTo(x-TW*.2,y-TH*.3,x-TW*.1,y);g.lineTo(x+TW*.1,y);g.quadraticCurveTo(x+TW*.2,y-TH*.3,x+TW*.08,y-TH*.75);g.closePath();g.fill();pxs(x-TW*.1,y-TH*.8,TW*.2,P,tint(m,-.2));pxs(x-TW*.08,y-TH*.5,P,TH*.3,'#ffffff66');
  const rose=va.v==='roses'||glass,heads=va.v==='eternal'?[[0,1.5]]:[[-.12,1.25],[0,1.5],[.12,1.3],[-.05,1.15],[.07,1.12]];g.strokeStyle='#3f8f3f';g.lineWidth=P;
  heads.forEach(([dx,h],k)=>{const fx=x+dx*TW+sw,fy=y-TH*h;g.beginPath();g.moveTo(x,y-TH*.75);g.lineTo(fx,fy);g.stroke();const c=rose?(va.v==='crystal'?'#9ff4ff':'#e8304a'):c2&&k%2?c2:['#ff8fd8','#ffe58a','#9fd8ff','#ffffff','#ff8a3d'][k];ell(fx,fy,P*2,P*1.8,tint(c,-.2));ell(fx,fy-P*.4,P*1.4,P*1.2,c)});
  if(va.v==='eternal'){g.globalAlpha=.25;ell(x,y-TH*1.2,TW*.22,TH*.55,'#bfe3ff');g.globalAlpha=1}},
 bigtree:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),pot=[i+.22,j+.22,.56,.56,TH*.55];blk(...pot,va.v==='bonsai'?'#3a3548':'#e8e4f0');onTop(pot,.1,.9,.1,.9,'#5a3a26');const sw=(va.anim||va.fx)&&!reduced?Math.sin(t/1300)*TW*.03:0;pxs(x-P,y-TH*2.1,P*2,TH*1.6,'#7a4a26');pxs(x-P,y-TH*1.5,P*4,P,'#7a4a26');
  const leaf=va.v==='cherry'?'#ffb3d9':m,dk=tint(leaf,-.2),lt=tint(leaf,.25);for(const [dx,dy,r,c] of [[0,2.5,.36,dk],[-.18,2.2,.26,leaf],[.19,2.25,.26,leaf],[0,2.8,.26,leaf],[-.07,2.6,.14,lt]])ell(x+dx*TW+sw,y-dy*TH,TW*r,TH*r*1.5,c);
  if(va.v==='lemon'||va.v==='cherry')for(let k=0;k<6;k++)ell(x+sw+Math.cos(k*1.1)*TW*.22,y-TH*2.45+Math.sin(k*1.7)*TH*.35,P*1.3,P*1.3,va.v==='cherry'?'#ffffff':va.pal2[0]);
  if(va.v==='cherry'&&!reduced&&!thumbing){for(let k=0;k<3;k++){const ph=(t/2200+k/3)%1;g.globalAlpha=1-ph;pxs(x+Math.sin(ph*6+k)*TW*.3,y-TH*(2.3-ph*2),P,P,'#ffb3d9')}g.globalAlpha=1}},
 rubberduck:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y0]=iso(i,j),y=y0+(va.anim&&!reduced?Math.sin(t/500)*P*1.5:0);ell(x,y0+TH*.05,TW*.38,TH*.26,'#2a103024');ell(x,y-TH*.5,TW*.38,TH*.6,s);ell(x-TW*.02,y-TH*.58,TW*.35,TH*.52,m);ell(x-TW*.1,y-TH*.75,TW*.12,TH*.14,l);ell(x-TW*.3,y-TH*.75,TW*.1,TH*.18,m);
  ell(x+TW*.12,y-TH*1.3,TW*.22,TH*.42,s);ell(x+TW*.1,y-TH*1.36,TW*.2,TH*.38,m);ell(x+TW*.04,y-TH*1.48,TW*.06,TH*.08,l);ell(x+TW*.3,y-TH*1.25,TW*.1,TH*.08,va.pal2&&va.v!=='captain'?va.pal2[0]:'#ff8a3d');pxs(x+TW*.14,y-TH*1.45,P*1.5,P*1.5,'#1a1424');
  if(va.v==='captain'){pxs(x-TW*.02,y-TH*1.78,TW*.26,TH*.12,va.pal2[0]);pxs(x+TW*.02,y-TH*1.92,TW*.18,TH*.16,va.pal2[0]);pxs(x+TW*.08,y-TH*1.84,P*2,P,'#ffffff')}
  if(va.v==='disco'){pxs(x+TW*.02,y-TH*1.42,TW*.22,P*2,'#1a1424');for(let k=0;k<6;k++){g.globalAlpha=reduced?1:.6+.4*Math.sin(t/200+k);pxs(x-TW*.25+k*TW*.08,y-TH*(.4+(k%3)*.15),P,P,['#ff8fd8','#59f0ff','#ffe58a'][k%3])}g.globalAlpha=1}},
 // one plush per creature: Avocado, Mushroom, Frog, Shark, Axolotl, Ghost, Alien
 plush:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),k=va.v,yy=y+(va.anim&&!reduced?Math.sin(t/600)*P:0),eye=(ex,ey)=>{pxs(ex,ey,P*1.2,P*1.6,'#1a1424');pxs(ex,ey,P*.6,P*.6,'#ffffff')};ell(x,y+TH*.05,TW*.3,TH*.22,'#2a103024');
  if(k==='avocado'){ell(x,y-TH*.7,TW*.28,TH*.75,'#3f7a2a');ell(x,y-TH*.68,TW*.24,TH*.68,'#c8f07a');ell(x,y-TH*.5,TW*.12,TH*.24,'#8a5a3a');eye(x-TW*.1,y-TH*1.05);eye(x+TW*.07,y-TH*1.05);pxs(x-TW*.17,y-TH*.92,P*2,P,'#ff8fa0')}
  else if(k==='mushroom'){pxs(x-TW*.14,y-TH*.75,TW*.28,TH*.75,'#fff3d6');ell(x,y-TH*.9,TW*.36,TH*.5,m);for(const [dx,dy] of [[-.18,1.05],[.05,1.2],[.2,.95]])ell(x+dx*TW,y-dy*TH,TW*.05,TH*.08,'#ffffff');eye(x-TW*.08,y-TH*.5);eye(x+TW*.05,y-TH*.5)}
  else if(k==='frog'){ell(x,y-TH*.45,TW*.32,TH*.5,m);ell(x-TW*.14,y-TH*.92,TW*.1,TH*.16,m);ell(x+TW*.14,y-TH*.92,TW*.1,TH*.16,m);eye(x-TW*.15,y-TH*.98);eye(x+TW*.12,y-TH*.98);pxs(x-TW*.12,y-TH*.62,TW*.24,P,s);ell(x,y-TH*.3,TW*.18,TH*.22,l)}
  else if(k==='shark'){ell(x,yy-TH*.5,TW*.4,TH*.42,m);ell(x+TW*.02,yy-TH*.38,TW*.3,TH*.25,'#ffffff');g.fillStyle=m;g.beginPath();g.moveTo(x-TW*.05,yy-TH*.85);g.lineTo(x+TW*.05,yy-TH*1.35);g.lineTo(x+TW*.15,yy-TH*.85);g.fill();g.beginPath();g.moveTo(x-TW*.36,yy-TH*.5);g.lineTo(x-TW*.52,yy-TH*.85);g.lineTo(x-TW*.5,yy-TH*.25);g.fill();
   eye(x+TW*.2,yy-TH*.62);for(let n=0;n<4;n++)pxs(x+TW*(.06+n*.05),yy-TH*.42,P,P*1.5,'#ffffff')}
  else if(k==='axolotl'){ell(x,yy-TH*.45,TW*.34,TH*.42,m);ell(x,yy-TH*.95,TW*.26,TH*.4,m);g.strokeStyle='#ff5fa0';g.lineWidth=P*1.4;for(const sd of [-1,1])for(let n=0;n<3;n++){const a=.5+n*.45+(reduced?0:Math.sin(t/300+n)*.1);g.beginPath();g.moveTo(x+sd*TW*.2,yy-TH*.95);g.lineTo(x+sd*(TW*.2+Math.sin(a)*TW*.16),yy-TH*(.95+.3*Math.cos(a)));g.stroke()}
   eye(x-TW*.12,yy-TH*1.02);eye(x+TW*.09,yy-TH*1.02);pxs(x-P,yy-TH*.82,P*2,P,'#c2408a')}
  else if(k==='ghost'){const gy=y-TH*.2+(reduced?0:Math.sin(t/700)*P*2);g.globalAlpha=.92;g.fillStyle=m;g.beginPath();g.arc(x,gy-TH*.9,TW*.26,Math.PI,0);g.lineTo(x+TW*.26,gy);for(let n=0;n<4;n++){g.lineTo(x+TW*(.26-(n+.5)*.13),gy-TH*.18);g.lineTo(x+TW*(.26-(n+1)*.13),gy)}g.closePath();g.fill();g.globalAlpha=1;
   eye(x-TW*.1,gy-TH*.95);eye(x+TW*.06,gy-TH*.95);ell(x,gy-TH*.62,TW*.04,TH*.08,'#1a1424')}
  else if(k==='alien'){ell(x,yy-TH*.4,TW*.2,TH*.4,m);ell(x,yy-TH*1.05,TW*.3,TH*.45,m);for(const sd of [-1,1]){g.fillStyle='#1a1424';g.beginPath();g.ellipse(x+sd*TW*.12,yy-TH*1.05,TW*.08,TH*.16,sd*.5,0,7);g.fill();pxs(x+sd*TW*.12-P/2,yy-TH*1.12,P,P,'#ffffff');pxs(x+sd*TW*.1,yy-TH*1.75,P,TH*.3,s);ell(x+sd*TW*.1+P/2,yy-TH*1.77,P*1.5,P*1.5,'#ffe58a')}}},
 flattv:(i,j,t,[m,s,l],va)=>{const {TH,P}=room,st=[i+.12,j+.3,.76,.4,TH*.45];blk(...st,va.v==='white'?'#e8e4f0':'#3a3548');const [nx,ny]=ptTop(st,.5,.5);pxs(nx-P,ny-TH*.12,P*2,TH*.12,'#2a2636');const tv=[i-.05,j+.42,1.1,.08,TH*.85,TH*.55];blk(...tv.slice(0,5),m,{lift:tv[5],ao:false});onL(tv,.04,.96,.06,.94,'#0b0a12');
  const k=va.v,sc=(u0,u1,v0,v1,c)=>onL(tv,u0,u1,v0,v1,c),T=reduced?0:t;
  if(k==='movie'){sc(.06,.94,.08,.92,['#2a3a6a','#6a2a4a','#2a5a3a'][Math.floor(T/1800)%3]);sc(.3,.5,.2,.6,'#ffe58a');sc(.55,.75,.2,.5,'#ffffff55')}
  else if(k==='game'){sc(.06,.94,.08,.92,'#1a1440');const px=.15+.6*((T/2000)%1);sc(px,px+.08,.2,.32,va.pal2[0]);sc(.1,.9,.08,.16,'#5fd068');for(let n=0;n<4;n++)sc(.2+n*.18,.3+n*.18,.6,.66,'#ffc93d')}
  else if(k==='anime'){sc(.06,.94,.08,.92,'#ffb3e2');sc(.3,.7,.15,.8,'#ffffff');sc(.38,.46,.5,.62,'#4aa8ff');sc(.54,.62,.5,.62,'#4aa8ff');sc(.06,.94,.08,.2,'#ff7ac8')}
  else if(k==='space'){sc(.06,.94,.08,.92,'#0b0618');for(let n=0;n<12;n++){const u=.08+((n*.37+T/9000)%1)*.82,v=.1+((n*.61)%1)*.78;sc(u,u+.02,v,v+.04,'#ffffff')}sc(.55,.75,.45,.75,'#a77bff')}
  else{sc(.06,.94,.08,.92,'#1a2a3a');sc(.1,.5,.6,.85,'#ffffff18')}onL(tv,.88,.92,.02,.05,'#ff5a5a')},
 lavalamp:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),mv=va.anim||va.rarity!=='common';box(i+.3,j+.3,.4,.4,TH*.35,'#4a4458','#2a2636','#3a3548');
  const gx=x,gy=y-TH*.35,gh=TH*1.5,gw=TW*.17;g.fillStyle=tint(l,-.05);g.beginPath();g.moveTo(gx-gw*.6,gy);g.lineTo(gx-gw,gy-gh*.55);g.lineTo(gx-gw*.55,gy-gh);g.lineTo(gx+gw*.55,gy-gh);g.lineTo(gx+gw,gy-gh*.55);g.lineTo(gx+gw*.6,gy);g.closePath();g.fill();
  g.save();g.clip();for(let k=0;k<4;k++){const ph=mv?t/(1600+k*500)+k*1.7:k*1.3,yy=gy-gh*(.15+.7*(.5+.5*Math.sin(ph))),r=gw*(.32+.12*Math.sin(ph*1.3+k));g.fillStyle=k%2?m:tint(m,.15);g.beginPath();g.ellipse(gx+Math.sin(ph*2)*gw*.25,yy,r,r*1.25,0,0,7);g.fill()}g.restore();
  g.fillStyle='#4a4458';g.fillRect(sx(gx-gw*.55),sx(gy-gh-P*3),sx(gw*1.1),P*3);g.fillStyle='#ffffff55';g.fillRect(sx(gx-gw*.5),sx(gy-gh*.85),P,sx(gh*.6))},
 // Neon signs hang on a back wall (tiles along j=0 are the right wall, i=0 the left); symbols only, in glowing tube
 neonsign:(i,j,t,[m,s,l],va)=>{const {TW,TH,P}=room,right=thumbing||j===0,[cx,cy]=right?iso(i,j-.5):iso(i-.5,j),h=(room.wall||TH*4)*.5,r=TW*.26;
  g.save();g.translate(cx,cy-h);if(!thumbing)g.transform(1,right?.5:-.5,0,1,0,0);g.fillStyle='#1a1424d0';g.beginPath();g.roundRect(-r*1.25,-r*1.15,r*2.5,r*2.3,r*.35);g.fill();
  const on=va.v==='flicker'&&!thumbing?(Math.sin(t/60)+Math.sin(t/23)>-1.2?1:.25):1,beat=va.v==='heart'?1+.14*Math.max(0,Math.sin(t/170))**6:1;g.globalAlpha=on;g.scale(beat,beat);
  g.lineWidth=Math.max(1.6,P*1.1);g.lineCap=g.lineJoin='round';g.strokeStyle=m;g.shadowColor=m;g.shadowBlur=12;neonSymbol({pink:'heart',blue:'star',green:'moon',duo:'smiley',flicker:'bolt',heart:'heart',holo:'planet'}[va.v]||'heart',r*.8,m,va.pal2?.[0]||l,t);
  g.shadowBlur=0;g.globalAlpha=1;g.restore()},
 aquarium:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,c2=va.pal2?va.pal2[0]:'#ff8a3d',lift=TH*.4,b=[i+.05,j+.12,.9,.76,TH*1.3,lift];blk(i+.05,j+.12,.9,.76,lift,'#6a5240');
  up(lift,()=>{g.globalAlpha=.5;box(b[0],b[1],b[2],b[3],b[4],tint(m,.6),tint(m,.35),tint(m,.48));g.globalAlpha=1});
  onL(b,.02,.98,0,.13,'#e8d9b0');onL(b,0,1,.86,.9,tint(m,.2));for(const [u,hh] of [[.86,.62],[.9,.45],[.12,.5]])onL(b,u,u+.025,.12,hh,'#3fae5a');
  const cols=[c2,'#ffe58a',va.v==='koi'?'#ffffff':'#ff5fa0'],moving=va.anim||!!va.fx;for(let k=0;k<3;k++){const ph=moving?t/(2200+k*500)+k*2.1:k*2.1,[x,y]=fL(b[0],b[1],b[2],b[3],b[4],.5+.34*Math.sin(ph),.32+k*.19);fish(x,y-lift,Math.cos(ph)>=0?1:-1,cols[k])}
  if(moving)for(let k=0;k<3;k++){const ph=(t/1400+k/3)%1,[x,y]=fL(b[0],b[1],b[2],b[3],b[4],.2+k*.1,.15+ph*.7);g.globalAlpha=1-ph;g.strokeStyle='#ffffffcc';g.lineWidth=1;g.beginPath();g.arc(x,y-lift,P*.9,0,7);g.stroke()}g.globalAlpha=1;
  onL(b,.06,.08,.2,.85,'#ffffff55')},
 goldplant:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),pot=va.pal2?va.pal2[0]:s;box(i+.3,j+.3,.4,.4,TH*.45,tint(pot,.15),tint(pot,-.25),pot);const sway=va.anim||va.fx?Math.sin(t/700)*.18:0;
  for(let k=0;k<5;k++){const a=-Math.PI/2+(k-2)*.45+sway;g.fillStyle=k%2?m:tint(m,.2);g.save();g.translate(x,y-TH*.55);g.rotate(a+Math.PI/2);g.beginPath();g.ellipse(0,-TH*.55,TW*.07,TH*.5,0,0,7);g.fill();g.fillStyle=l;g.fillRect(-P/2,-TH*.9,P,TH*.6);g.restore()}},
 // Arcade prizes: a pixel trophy, a joystick lamp for a desk and a capsule shelf (won at the Prize Claw)
 trophy:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),sh=va.anim&&!reduced?(Math.sin(t/450)+1)/2:0;blk(i+.26,j+.26,.48,.48,TH*.16,'#5a3a26');blk(i+.36,j+.36,.28,.28,TH*.1,'#7a5236',{lift:TH*.16,ao:false});
  pxs(x-P,y-TH*.62,P*2,TH*.3,s);ell(x,y-TH*1.05,TW*.2,TH*.32,s);ell(x,y-TH*1.1,TW*.19,TH*.3,m);ell(x-TW*.06,y-TH*1.16,TW*.05,TH*.1,l);g.strokeStyle=s;g.lineWidth=P;g.beginPath();g.arc(x-TW*.21,y-TH*1.05,TW*.07,Math.PI*.5,Math.PI*1.5);g.stroke();g.beginPath();g.arc(x+TW*.21,y-TH*1.05,TW*.07,-Math.PI*.5,Math.PI*.5);g.stroke();
  pxs(x-P/2,y-TH*1.62,P,P*3,l);pxs(x-P*1.5,y-TH*1.49,P*3,P,l);if(sh>.6)pxs(x+TW*.14,y-TH*1.4,P,P,'#ffffff')},
 joylamp:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),pulse=va.anim&&!reduced?.7+.3*Math.sin(t/260):1;ell(x,y+TH*.02,TW*.3,TH*.2,'#00000033');ell(x,y-TH*.08,TW*.22,TH*.15,'#2a2636');ell(x,y-TH*.13,TW*.2,TH*.13,'#4a4458');
  pxs(x-P/2,y-TH*.55,P,TH*.42,'#c9d3e6');glow(x,y-TH*.7,TW*.4*pulse,m,.4);ell(x,y-TH*.72,TW*.11,TH*.1,m);pxs(x-P*1.5,y-TH*.8,P*2,P,l);pxs(x+TW*.18,y-TH*.25,P*2,P*2,s)},
 prizeshelf:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,b=[i+.1,j+.14,.8,.7,TH*1.75],c2=va.pal2?va.pal2[0]:l;blk(...b,s);onL(b,.07,.93,.06,.94,tint(m,-.35));
  for(const v0 of [.34,.62])onL(b,.07,.93,v0,v0+.04,tint(m,.2));onL(b,.05,.95,.94,.98,m);
  const cols=[m,c2,l,'#ffe58a','#7be37b','#ff8fd8'];for(let r=0;r<3;r++)for(let k=0;k<4;k++){const u=.12+k*.2,v=.1+r*.28,tw=va.anim&&!reduced&&(k+r+Math.floor(t/500))%5===0;onL(b,u,u+.14,v,v+.15,cols[(k*2+r)%cols.length]);if(tw)onL(b,u+.03,u+.06,v+.09,v+.12,'#ffffff')}},
 floorrug:(i,j,t,[m,s,l],va,w=2,d=2)=>{const c2=va.pal2?va.pal2[0]:l;for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++){const c=va.v==='checker'?((a+b)%2?m:c2):va.v==='stripe'?(a%2?m:c2):m;tile(a,b,c,s,false)}
  const [x,y]=iso(i+.5,j+.5),{TW,TH}=room;g.strokeStyle=va.v==='checker'||va.v==='stripe'?s:l;g.lineWidth=room.P;g.beginPath();g.ellipse(x,y,TW*.55,TH*.55,0,0,7);g.stroke();if(va.fx){g.globalAlpha=.35+.25*Math.sin(t/500);g.fillStyle=l;g.beginPath();g.ellipse(x,y,TW*.4,TH*.4,0,0,7);g.fill();g.globalAlpha=1}},
 beanchair:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),sq=va.anim?1+.06*Math.sin(t/350):1,c2=va.pal2?va.pal2[0]:m;g.fillStyle=s;g.beginPath();g.ellipse(x,y-TH*.35,TW*.4*sq,TH*.55/sq,0,0,7);g.fill();g.fillStyle=m;g.beginPath();g.ellipse(x,y-TH*.45,TW*.36*sq,TH*.5/sq,0,0,7);g.fill();
  g.fillStyle=c2;g.beginPath();g.ellipse(x+TW*.05,y-TH*.75/sq,TW*.25*sq,TH*.32,0,0,7);g.fill();g.fillStyle=l;g.beginPath();g.ellipse(x-TW*.14,y-TH*.72/sq,TW*.07,TH*.1,-.5,0,7);g.fill()},
 retrotv:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,wood=va.pal2?va.pal2[0]:m,lift=TH*.28,b=[i+.12,j+.18,.76,.64,TH*1.05,lift];
  for(const [a,c] of [[.16,.22],[.78,.22],[.16,.74],[.78,.74]])box(i+a,j+c,.06,.06,lift,'#2a2636','#14121c','#1e1b28');blk(b[0],b[1],b[2],b[3],b[4],wood,{lift});
  onL(b,.06,.72,.12,.9,'#2a2636');onL(b,.1,.68,.18,.84,'#14121c');
  if(va.v==='static')for(let k=0;k<26;k++){const u=.1+Math.random()*.56,v=.18+Math.random()*.64;onL(b,u,u+.03,v,v+.04,Math.random()<.5?'#dddddd':'#666666')}
  else{const cols=['#ff5a5a','#ffc93d','#5fd068','#4aa8ff','#a77bff'],sh=va.fx?Math.floor(t/350):0;for(let k=0;k<5;k++)onL(b,.12+k*.108,.12+(k+1)*.108,.22,.8,cols[(k+sh)%5])}
  onL(b,.12,.2,.72,.8,'#ffffff30');for(const v of [.66,.42])onL(b,.78,.9,v,v+.12,'#e8dcc0');for(let k=0;k<3;k++)onL(b,.78,.9,.18+k*.06,.2+k*.06,'#00000055');
  const [x,y0]=iso(i,j),y=y0-lift-b[4];g.strokeStyle='#3a3548';g.lineWidth=Math.max(1,P*.8);g.beginPath();g.moveTo(x,y);g.lineTo(x-TW*.16,y-TH*.75);g.moveTo(x,y);g.lineTo(x+TW*.13,y-TH*.8);g.stroke();g.fillStyle='#3a3548';g.beginPath();g.ellipse(x,y,TW*.06,TH*.06,0,0,7);g.fill()},
 bookshelf:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,b=[i+.1,j+.25,.8,.55,TH*2.1];blk(b[0],b[1],b[2],b[3],b[4],m);onL(b,.05,.95,.04,.96,tint(m,-.5));
  const spines=va.v==='rainbow'?['#ff5a5a','#ffc93d','#5fd068','#4aa8ff','#a77bff','#ff7ac8']:va.fx==='sparkle'?['#6440c0','#a77bff','#2366b8','#c2408a','#ffc93d']:va.fx==='aurora'?['#ffc93d','#b8860b','#fff0a8','#c4561a']:['#c4561a','#2366b8','#2f8a3a','#b02a2a','#e8d9b0','#6a4a8a'];
  for(let r=0;r<3;r++){const v0=.07+r*.31;onL(b,.04,.96,v0-.035,v0,tint(m,.08));let u=.08,k=0;while(k<14){const w=.045+((k*37+r*11)%4)*.012,h=.17+((k*53+r*7)%5)*.018;if(u+w>.92)break;onL(b,u,u+w,v0,v0+h,spines[(k+r*2)%spines.length]);u+=w+.01;k++}}
  if(va.v==='cat'){const [x,y0]=iso(i,j+.025),y=y0-b[4],br=1+.08*Math.sin(t/600);g.fillStyle='#ff9a4a';g.beginPath();g.ellipse(x,y-TH*.12,TW*.17*br,TH*.18,0,0,7);g.fill();g.beginPath();g.moveTo(x-TW*.14,y-TH*.18);g.lineTo(x-TW*.1,y-TH*.42);g.lineTo(x-TW*.04,y-TH*.22);g.fill()}},
 stringlights:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.fillStyle='#6a5a4a';g.fillRect(sx(x-TW*.38),sx(y-TH*2.2),P,sx(TH*2.2));g.fillRect(sx(x+TW*.36),sx(y-TH*2.2),P,sx(TH*2.2));g.strokeStyle='#3a3548';g.lineWidth=1;g.beginPath();g.moveTo(x-TW*.38,y-TH*2.15);g.quadraticCurveTo(x,y-TH*1.4,x+TW*.37,y-TH*2.15);g.stroke();
  const multi=va.pal2?['#ff5a5a','#5fd068','#ffc93d','#4aa8ff']:[m];for(let k=0;k<9;k++){const u=k/8,bx=(1-u)*(1-u)*(x-TW*.38)+2*u*(1-u)*x+u*u*(x+TW*.37),by=(1-u)*(1-u)*(y-TH*2.15)+2*u*(1-u)*(y-TH*1.4)+u*u*(y-TH*2.15);
   const on=va.anim||va.fx?(.45+.55*Math.max(0,Math.sin(t/(va.fx==='neon'?150:400)-k*(va.fx==='neon'?.9:2.1)))):1;g.globalAlpha=on;g.fillStyle=multi[k%multi.length];g.shadowColor=g.fillStyle;g.shadowBlur=8;g.fillRect(sx(bx-P),sx(by),P*2,P*3)}g.shadowBlur=0;g.globalAlpha=1},
 recordshelf:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,b=[i+.1,j+.2,.8,.6,TH*.85];blk(b[0],b[1],b[2],b[3],b[4],m);onL(b,.05,.95,.08,.9,tint(m,-.5));
  const sl=va.pal2?[va.pal2[0],'#4aa8ff','#ffc93d','#5fd068']:['#e8d9b0','#c4561a','#2366b8','#b02a2a','#ffc93d'];for(let k=0;k<10;k++){const u=.08+k*.085;onL(b,u,u+.07,.1,.84-(k%3)*.07,sl[k%sl.length])}
  // the turntable sits centred on top (the box centre is tile (i,j))
  const lift=b[4];blk(i+.22,j+.28,.56,.44,TH*.12,'#2a2636',{lift});const [x,y0]=iso(i,j),y=y0-lift-TH*.12,spin=va.anim||va.fx?t/300:0;
  g.fillStyle=va.fx==='sparkle'?'#ffc93d':'#14121c';g.beginPath();g.ellipse(x,y,TW*.17,TH*.17,0,0,7);g.fill();g.strokeStyle='#ffffff22';g.lineWidth=1;g.beginPath();g.ellipse(x,y,TW*.12,TH*.12,0,0,7);g.stroke();
  g.fillStyle=va.pal2?va.pal2[0]:'#ff5a5a';g.beginPath();g.ellipse(x,y,TW*.05,TH*.05,0,0,7);g.fill();g.fillStyle='#ffffffaa';g.fillRect(sx(x+Math.cos(spin)*TW*.11),sx(y+Math.sin(spin)*TH*.11),P,P);
  g.strokeStyle='#c9c9d6';g.lineWidth=Math.max(1,P*.7);g.beginPath();g.moveTo(x+TW*.22,y-TH*.05);g.lineTo(x+TW*.2,y+TH*.1);g.lineTo(x+TW*.08,y+TH*.06);g.stroke()},
 // the same cabinet as the Arcade and the Club, recoloured per variant
 arcadecab:(i,j,t,[m,s,l],va)=>{const f={red:'hue-rotate(110deg)',blue:'hue-rotate(-30deg)',black:'saturate(.15) brightness(.62)',twin:`hue-rotate(${Math.round(40+Math.sin(t/900)*70)}deg)`,neon:'hue-rotate(70deg) saturate(1.5)',high:'hue-rotate(160deg) saturate(1.6) brightness(1.08)'}[va.v];
  g.save();if(f)g.filter=f;FURNI.cabinet(i,j,1,1,t);g.restore()},
 cactus:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);box(i+.3,j+.3,.4,.4,TH*.4,'#d07a4a','#8a4a2a','#b06038');const sw=va.v==='dance'?Math.sin(t/250)*.2:0;g.save();g.translate(x,y-TH*.45);g.rotate(sw);
  g.fillStyle=m;g.fillRect(-TW*.07,-TH*1.3,TW*.14,TH*1.3);g.fillRect(-TW*.2,-TH*.95,TW*.08,TH*.4);g.fillRect(-TW*.2,-TH*.95,TW*.15,TH*.1);g.fillRect(TW*.12,-TH*.8,TW*.08,TH*.35);g.fillRect(TW*.05,-TH*.55,TW*.15,TH*.1);g.fillStyle=l;for(let k=0;k<4;k++)g.fillRect(-P/2,-TH*(1.1-k*.28),P,P);
  if(va.pal2){g.fillStyle=va.pal2[0];g.beginPath();g.arc(0,-TH*1.35,TW*.07,0,7);g.fill();g.fillStyle='#ffe58a';g.fillRect(-P/2,-TH*1.38,P,P)}g.restore()},
 polaroids:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.strokeStyle='#8a6a4a';g.lineWidth=P;g.beginPath();g.moveTo(x-TW*.2,y);g.lineTo(x-TW*.12,y-TH*1.2);g.moveTo(x+TW*.2,y);g.lineTo(x+TW*.12,y-TH*1.2);g.stroke();g.fillStyle=tint(m,-.1);g.fillRect(sx(x-TW*.34),sx(y-TH*2.4),sx(TW*.68),sx(TH*1.3));
  const photos=['#ff8fd8','#59f0ff','#ffe58a','#7be37b','#ff8f78','#a77bff'],off=va.anim||va.fx?Math.floor(t/1200):0;for(let k=0;k<4;k++){const px=x-TW*.3+(k%2)*TW*.32,py=y-TH*2.3+Math.floor(k/2)*TH*.62;g.fillStyle=va.v==='fame'?'#ffc93d':'#ffffff';g.fillRect(sx(px),sx(py),sx(TW*.26),sx(TH*.55));g.fillStyle=photos[(k+off)%6];g.fillRect(sx(px+P),sx(py+P),sx(TW*.26-P*2),sx(TH*.38));if(va.pal2){g.fillStyle=va.pal2[0];g.fillRect(sx(px+TW*.08),sx(py-P),sx(TW*.1),P*2)}}},
 // food
 donutsnack:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);plate(i,j);g.fillStyle='#d9a066';g.beginPath();g.ellipse(x,y-TH*.22,TW*.22,TH*.22,0,0,7);g.fill();g.fillStyle=m;g.beginPath();g.ellipse(x,y-TH*.28,TW*.19,TH*.18,0,0,7);g.fill();g.fillStyle='#d9a066';g.beginPath();g.ellipse(x,y-TH*.28,TW*.06,TH*.05,0,0,7);g.fill();
  if(va.pal2||va.fx){const cols=va.fx?['#ffe58a','#ffffff','#59f0ff']:[va.pal2[0],'#ffe58a','#7be37b','#ffffff'];for(let k=0;k<7;k++){const a=k*.9+(va.fx?t/2000:0);g.fillStyle=cols[k%cols.length];g.fillRect(sx(x+Math.cos(a)*TW*.13),sx(y-TH*.28+Math.sin(a)*TH*.12),P,P)}}},
 pizza:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);plate(i,j);g.fillStyle='#e8b060';g.beginPath();g.moveTo(x-TW*.2,y-TH*.3);g.lineTo(x+TW*.22,y-TH*.38);g.lineTo(x+TW*.02,y-TH*.05);g.closePath();g.fill();g.fillStyle='#ffd24a';g.beginPath();g.moveTo(x-TW*.16,y-TH*.3);g.lineTo(x+TW*.17,y-TH*.36);g.lineTo(x+TW*.02,y-TH*.1);g.closePath();g.fill();
  for(let k=0;k<3;k++){g.fillStyle=m;g.beginPath();g.arc(x-TW*.06+k*TW*.08,y-TH*(.26-k%2*.05),TW*.025,0,7);g.fill()}if(va.anim)steam(x,y-TH*.4,t,va)},
 ramen:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);g.fillStyle=s;g.beginPath();g.ellipse(x,y-TH*.25,TW*.26,TH*.32,0,0,Math.PI);g.fill();g.fillStyle=m;g.beginPath();g.ellipse(x,y-TH*.3,TW*.26,TH*.14,0,0,7);g.fill();g.fillStyle='#e8a05a';g.beginPath();g.ellipse(x,y-TH*.3,TW*.22,TH*.11,0,0,7);g.fill();
  g.fillStyle='#fff3c0';for(let k=0;k<4;k++)g.fillRect(sx(x-TW*.14+k*TW*.07),sx(y-TH*.34),P*2,P);g.fillStyle='#ffffff';g.beginPath();g.ellipse(x+TW*.08,y-TH*.32,TW*.05,TH*.04,0,0,7);g.fill();g.fillStyle='#ffc93d';g.fillRect(sx(x+TW*.07),sx(y-TH*.33),P,P);g.strokeStyle='#8a5a2a';g.lineWidth=P*.7;g.beginPath();g.moveTo(x-TW*.05,y-TH*.3);g.lineTo(x+TW*.2,y-TH*.95);g.moveTo(x-TW*.01,y-TH*.3);g.lineTo(x+TW*.25,y-TH*.92);g.stroke();if(va.anim||va.fx)steam(x,y-TH*.4,t,va)},
 popcorn:(i,j,t,[m,s,l],va)=>{const {TH,TW,P}=room,[x,y]=iso(i,j),bw=TW*.17,bh=TH*.8;for(let k=0;k<5;k++){g.fillStyle=k%2?'#ffffff':m;g.beginPath();g.moveTo(x-bw+k*bw*.4,y-bh);g.lineTo(x-bw+(k+1)*bw*.4,y-bh);g.lineTo(x-bw*.8+(k+1)*bw*.32,y);g.lineTo(x-bw*.8+k*bw*.32,y);g.closePath();g.fill()}
  for(let k=0;k<9;k++){const pop=va.anim||va.fx?Math.max(0,Math.sin(t/200+k*1.7))*P*2:0;g.fillStyle=k%3?'#fff3c0':'#ffe58a';g.beginPath();g.arc(x-bw*.8+(k%5)*bw*.4,y-bh-TH*.05-Math.floor(k/5)*TH*.12-pop,P*1.6,0,7);g.fill()}}};
// neon tube symbols, drawn around (0,0) with radius r in the current transform
function neonSymbol(k,r,c,c2,t){g.beginPath();
 if(k==='heart'){g.moveTo(0,r*.75);g.bezierCurveTo(-r*1.5,-r*.15,-r*.55,-r*1.15,0,-r*.4);g.bezierCurveTo(r*.55,-r*1.15,r*1.5,-r*.15,0,r*.75);g.stroke()}
 else if(k==='star'){for(let a=0;a<10;a++){const rr=a%2?r*.42:r,an=-Math.PI/2+a*Math.PI/5;a?g.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):g.moveTo(Math.cos(an)*rr,Math.sin(an)*rr)}g.closePath();g.stroke()}
 else if(k==='moon'){g.arc(0,0,r*.85,Math.PI*.35,Math.PI*1.65);g.arc(r*.35,0,r*.68,Math.PI*1.45,Math.PI*.55,true);g.closePath();g.stroke()}
 else if(k==='smiley'){g.arc(0,0,r*.85,0,7);g.stroke();g.strokeStyle=g.shadowColor=c2;g.beginPath();g.arc(0,r*.05,r*.5,.25*Math.PI,.75*Math.PI);g.stroke();g.beginPath();g.moveTo(-r*.3,-r*.35);g.lineTo(-r*.3,-r*.15);g.moveTo(r*.3,-r*.35);g.lineTo(r*.3,-r*.15);g.stroke()}
 else if(k==='bolt'){g.moveTo(r*.2,-r);g.lineTo(-r*.45,r*.1);g.lineTo(r*.05,r*.1);g.lineTo(-r*.2,r);g.lineTo(r*.45,-r*.15);g.lineTo(-r*.05,-r*.15);g.closePath();g.stroke()}
 else if(k==='planet'){g.arc(0,0,r*.5,0,7);g.stroke();g.beginPath();g.ellipse(0,0,r*1.05,r*.32,-.35,0,7);g.stroke();g.fillStyle=c;g.fillRect(Math.cos(t/500)*r*.95-1,Math.sin(t/500)*r*.3-1,2,2)}}
// a fish facing dir (1 right, -1 left), about a tenth of a tile long
function fish(x,y,dir,c){const {TW,TH,P}=room,rx=TW*.085,ry=TH*.13;g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();g.beginPath();g.moveTo(x-dir*rx*.8,y);g.lineTo(x-dir*rx*1.6,y-ry);g.lineTo(x-dir*rx*1.6,y+ry);g.closePath();g.fill();
 g.strokeStyle='#00000040';g.lineWidth=1;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.stroke();g.fillStyle='#1a1424';g.fillRect(Math.round(x+dir*rx*.45-P/2),Math.round(y-ry*.35),Math.max(1,P),Math.max(1,P))}
function cup(x,y,r,h,glass,fill,lvl){const {TH,P}=room;g.fillStyle=glass;g.fillRect(sx(x-r),sx(y-h),sx(r*2),sx(h));g.fillStyle=fill;g.fillRect(sx(x-r+P*.5),sx(y-h*lvl),sx(r*2-P),sx(h*lvl-P*.5));g.fillStyle='#ffffff55';g.fillRect(sx(x-r+P),sx(y-h+P),P,sx(h-P*2))}
function plate(i,j){const [x,y]=iso(i,j),{TW,TH}=room;g.fillStyle='#e8e4f0';g.beginPath();g.ellipse(x,y-TH*.08,TW*.3,TH*.22,0,0,7);g.fill();g.fillStyle='#ffffff';g.beginPath();g.ellipse(x,y-TH*.1,TW*.24,TH*.16,0,0,7);g.fill()}
function steam(x,y,t,va){if(reduced||thumbing)return;const {TH,P}=room;g.fillStyle='#ffffff66';for(let k=0;k<3;k++){const ph=(t/1100+k/3)%1;g.globalAlpha=.6*(1-ph);g.fillRect(sx(x-P*2+k*P*2+Math.sin(ph*6+k)*P),sx(y-ph*TH*.8),P,P*2)}g.globalAlpha=1}
// Effects by variant: Epic and Legendary styles wrap the drawing (glow, colour cycling) and add particles around it.
function fxAround(i,j,fx,t,[m,s,l]){const {TH,TW,P}=room,[x,y]=iso(i,j),R=(k,n)=>((Math.sin(k*12.9898+n*78.233)*43758.5453)%1+1)%1;if(reduced&&fx!=='galaxy')return;
 if(fx==='sparkle'||fx==='starfall'){for(let k=0;k<5;k++){const ph=(t/(fx==='starfall'?1400:900)+R(k,1))%1,px=x+(R(k,2)-.5)*TW*.8,py=fx==='starfall'?y-TH*2.4+ph*TH*2.2:y-TH*(.4+R(k,3)*1.8),a=fx==='starfall'?1-ph:Math.sin(ph*Math.PI);g.globalAlpha=a;g.fillStyle=k%2?'#ffffff':l;g.fillRect(sx(px),sx(py-P),P,P*3);g.fillRect(sx(px-P),sx(py),P*3,P)}}
 else if(fx==='bubbles'){for(let k=0;k<4;k++){const ph=(t/1600+R(k,4))%1;g.globalAlpha=1-ph;g.strokeStyle=l;g.lineWidth=1;g.beginPath();g.arc(x+(R(k,5)-.5)*TW*.3,y-TH*(1.2+ph*1.4),P*(1+R(k,6)),0,7);g.stroke()}}
 else if(fx==='flame'){for(let k=0;k<6;k++){const ph=(t/500+R(k,7))%1;g.globalAlpha=1-ph;g.fillStyle=ph<.4?'#ffe58a':ph<.7?'#ff8a3d':'#ff3a3a';g.fillRect(sx(x+(R(k,8)-.5)*TW*.3+Math.sin(t/100+k)*P),sx(y-TH*(1.3+ph*.9)),P*2,P*2)}}
 else if(fx==='galaxy'){for(let k=0;k<7;k++){g.globalAlpha=.4+.6*Math.abs(Math.sin(t/(500+k*90)+k));g.fillStyle=k%3?'#ffffff':'#c4b5fd';g.fillRect(sx(x+(R(k,9)-.5)*TW*.7),sx(y-TH*(.2+R(k,10)*1.6)),P,P)}}
 else if(fx==='aurora'){g.globalAlpha=.25+.15*Math.sin(t/600);const gr=g.createLinearGradient(x-TW*.5,0,x+TW*.5,0);gr.addColorStop(0,'#5fe0c000');gr.addColorStop(.5,'#5fe0c0');gr.addColorStop(1,'#a77bff00');g.fillStyle=gr;g.fillRect(x-TW*.5,y-TH*(2.2+.15*Math.sin(t/400)),TW,TH*.35)}
 else if(fx==='holo'){g.globalAlpha=.18;g.fillStyle='#59f0ff';for(let k=0;k<6;k++)g.fillRect(x-TW*.4,y-TH*2.2+((t/30+k*12)%(TH*2.2)),TW*.8,1)}
 g.globalAlpha=1}
function drawShop(id,i,j,t,w,d){const f=SHOP.find(id);if(!f)return;const it=f.item,va=f.variant,fn=SH[it.id];if(!fn)return;const lift=it.small?surfaceAt(i,j)*room.TH:0,pal=va.fx==='galaxy'?['#3a2a6a','#1a1430','#c4b5fd']:va.pal;
 up(lift,()=>{g.save();if(va.fx==='rainbow'&&!reduced)g.filter=`hue-rotate(${(t/8)%360}deg)`;else if(va.fx==='aurora'&&!reduced)g.filter=`hue-rotate(${Math.sin(t/1500)*40}deg)`;else if(va.fx==='holo'){g.globalAlpha=.82}
  if(va.fx==='neon'||va.fx==='glow'){g.shadowColor=va.pal[2];g.shadowBlur=va.fx==='neon'?10+6*Math.sin(t/300):8}fn(i,j,t,pal,va,w,d);g.restore();if(va.fx&&!thumbing)fxAround(i,j,va.fx,t,va.pal)})}
for(const e of SHOP.entries(true)){const it=SHOP.BY[e.item];if(it.kind==='extra')continue;DECOR[e.id]={w:it.w,d:it.d,flat:!!(it.flat||it.wall),wall:!!it.wall,small:!!it.small,name:e.name,draw:(i,j,w,d,t)=>drawShop(e.id,i,j,t,w,d)};FURNI['d_'+e.id]=DECOR[e.id].draw}
// Drinks and food may share a desk's tile: placing allows it, and they draw after the desk.
{const base=canPlace;canPlace=function(id,i,j,f=false){if(DECOR[id]?.wall)return i>=0&&j>=0&&i<N&&j<N&&(i===0||j===0)&&!myLayout.some(p=>DECOR[p.id]?.wall&&p.i===i&&p.j===j);if(DECOR[id]?.small&&!myLayout.some(p=>DECOR[p.id]?.small&&p.i===i&&p.j===j)){const s=myLayout.find(p=>SURFACES[p.id]&&i>=p.i&&i<p.i+DECOR[p.id].w&&j>=p.j&&j<p.j+DECOR[p.id].d);if(s)return true}return base(id,i,j,f)}}
{const base=decorAt;decorAt=function(i,j){for(let k=myLayout.length-1;k>=0;k--){const p=myLayout[k];if(DECOR[p.id]?.small&&p.i===i&&p.j===j)return k}return base(i,j)}}

// Extras: what you've switched on goes out with your presence, so friends see your bubble, outline, trail and entrance.
const FX_SLOTS={bubble:'pinkbubble.pink',outline:'glitter.gold',bump:'pixelburst.multi',trail:'rainbowtrail.rainbow',wrap:'giftconfetti.confetti',entrance:'sparkleenter.sparkle',
 ripple:'ripplestep.water',penny:'pennybubble.gold',wishbubble:'wishbubble.pop',halo:'fountainhalo.drops',wishstar:'wishingstar.star',
 candybubble:'candycanebubble.stripe',gingerbubble:'gingerbubble.iced',jingle:'jinglebump.bells',peppermint:'peppermintwrap.swirl',snowtrail:'snowtrail.flakes',frostbubble:'frostybubble.ice',
 twinkle:'twinklelights.string',snowpop:'snowballpop.burst',sleighbell:'sleighbell.entrance',aurora:'aurora.outline',snowangel:'snowangel.wings',starsleigh:'starsleigh.trail',
 ornbubble:'ornamentbubble.bauble',beard:'santabeard.white',northstar:'northstar.gold',gifttrail:'gifttrail.presents',breath:'frostybreath.puff',mistletoe:'mistletoe.sprig',snowcloud:'snowcloud.flurry'}; /* the last sixteen come only from the advent calendar */
const FX_GROUP={bubble:'bub',candybubble:'bub',gingerbubble:'bub',frostbubble:'bub',trail:'trail',snowtrail:'trail',starsleigh:'trail',outline:'line',twinkle:'line',aurora:'line',bump:'bump',jingle:'bump',snowpop:'bump',entrance:'ent',sleighbell:'ent',snowangel:'ent',wrap:'wrap',peppermint:'wrap',ornbubble:'bub',mistletoe:'over',snowcloud:'over',northstar:'over',gifttrail:'trail',beard:'face',breath:'puff'}; /* the last five come only from the fountain */
let myFx=new Set((readLS('blipFx')||[]).filter(s=>FX_SLOTS[s]));const fxOn=e=>e?.me?myFx:new Set(Array.isArray(e?.fx)?e.fx:[]);
function setFx(slot,on){if(on){for(const o of [...myFx])if(o!==slot&&FX_GROUP[o]&&FX_GROUP[o]===FX_GROUP[slot])myFx.delete(o);myFx.add(slot)}else myFx.delete(slot);writeLS('blipFx',[...myFx]);lastTracked='';if(slot==='entrance'&&on)burstAt(me,'sparkle');if(slot==='wishbubble'&&on)burstAt(me,'bubble');if(on&&(slot==='sleighbell'||slot==='snowangel')){me._bell=false;me._ang=null}}
function burstAt(e,kind){const [x,y]=iso(e.i,e.j),P=room.P;for(let k=0;k<(kind==='pixel'?22:16);k++)sparks.push({x:x+(Math.random()-.5)*P*6,y:y-room.TW*.5,vx:(Math.random()-.5)*(kind==='pixel'?5:3),vy:-1.5-Math.random()*2.5,life:1,c:kind==='pixel'?pick(['#ff5a5a','#ffc93d','#5fd068','#4aa8ff','#a77bff','#ff7ac8']):kind==='heart'?pick(['#ff5a8a','#ff7ac8','#ffd0ec']):kind==='bubble'?pick(['#bff3f6','#ffffff','#7fd6f2']):pick(['#ffe58a','#ffffff','#fff0a8'])})}
{const base=drawPerson;drawPerson=function(e,t){const fx=fxOn(e),P=room.P;
  if(fx.has('trail')&&!reduced){e._trail=e._trail||[];const [x,y]=iso(e.i,e.j),last=e._trail[e._trail.length-1];if(!last||Math.hypot(last.x-x,last.y-y)>P*2)e._trail.push({x,y,at:t});e._trail=e._trail.filter(p=>t-p.at<900);
   for(const p of e._trail){const a=1-(t-p.at)/900;g.globalAlpha=a*.8;g.fillStyle=`hsl(${(p.at/4)%360},90%,62%)`;g.fillRect(Math.round(p.x/P)*P-P,Math.round(p.y/P)*P-P*2,P*2,P*2)}g.globalAlpha=1}
  if(fx.has('entrance')&&!e._entered){e._entered=true;burstAt(e,'sparkle')}
  if(fx.has('wishbubble')&&!e._bubbled){e._bubbled=true;burstAt(e,'bubble')}
  // Ripple Step (wish, rare): little water rings where you walk, widening as they fade
  if(fx.has('ripple')&&!reduced){e._rip=e._rip||[];const [x,y]=iso(e.i,e.j),last=e._rip[e._rip.length-1];if(!last||Math.hypot(last.x-x,last.y-y)>P*4)e._rip.push({x,y,at:t});e._rip=e._rip.filter(p=>t-p.at<1100);
   for(const p of e._rip){const u=(t-p.at)/1100,r=P*(2+u*6);g.globalAlpha=(1-u)*.85;g.fillStyle=u<.4?'#ffffff':'#7fd6f2';for(let k=0;k<12;k++){const a=k/12*6.283;g.fillRect(Math.round((p.x+Math.cos(a)*r)/P)*P,Math.round((p.y+Math.sin(a)*r*.42)/P)*P,P,P)}}g.globalAlpha=1}
  base(e,t);
  // Fountain Halo (wish, epic): a ring of water droplets turning over your head
  if(fx.has('halo')&&!reduced){const [x,y]=iso(e.i,e.j),cy=y-room.TW*.78;for(let k=0;k<10;k++){const a=t/900+k*.628,r=room.TW*.24;g.globalAlpha=1;g.fillStyle=k%2?'#7fd6f2':'#4aa8ff';const dx=Math.round((x+Math.cos(a)*r)/P)*P,dy=Math.round((cy+Math.sin(a)*r*.32)/P)*P;g.fillRect(dx-P,dy,P*2,P*2);g.fillStyle='#ffffff';g.fillRect(dx-P,dy,P,P)}g.globalAlpha=1}
  // Wishing Star (wish, legendary): a small star orbits you and leaves a sparkle behind
  if(fx.has('wishstar')&&!reduced){const [x,y]=iso(e.i,e.j),a=t/650,sx=Math.round((x+Math.cos(a)*room.TW*.38)/P)*P,sy=Math.round((y-room.TW*.5+Math.sin(a)*room.TW*.16)/P)*P;
   if(Math.random()<.25)sparks.push({x:sx,y:sy,vx:(Math.random()-.5),vy:-.4-Math.random()*.6,life:1,c:pick(['#ffe58a','#ffffff'])});
   g.fillStyle='#ffd84a';g.fillRect(sx-P,sy,P*3,P);g.fillRect(sx,sy-P,P,P*3);g.fillStyle='#ffffff';g.fillRect(sx,sy,P,P);g.fillStyle='#fff0a8';g.globalAlpha=.6;g.fillRect(sx-P*2,sy,P,P);g.fillRect(sx+P*2,sy,P,P);g.fillRect(sx,sy-P*2,P,P);g.fillRect(sx,sy+P*2,P,P);g.globalAlpha=1}
  if(fx.has('outline')&&!reduced){const [x,y]=iso(e.i,e.j);for(let k=0;k<6;k++){const a=t/700+k*1.05,r=room.TW*.32;g.globalAlpha=.5+.5*Math.sin(t/150+k*2);g.fillStyle=k%2?'#fff0a8':'#ffc93d';g.fillRect(Math.round((x+Math.cos(a)*r)/P)*P,Math.round((y-room.TW*.45+Math.sin(a)*r*1.1)/P)*P,P,P)}g.globalAlpha=1}}}
{const base=say;say=function(e,text){base(e,text);const b=bubbles[bubbles.length-1];if(b&&fxOn(e).has('bubble'))b.pink=true;if(b&&fxOn(e).has('penny'))b.penny=true;const f=fxOn(e);if(b)b.xs=f.has('candybubble')?'candy':f.has('gingerbubble')?'ginger':f.has('frostbubble')?'frost':f.has('ornbubble')?'orn':null}}
for(const b of document.querySelectorAll('#card-bumps button'))b.addEventListener('click',()=>{const k=bumpKind();if(k&&cardFor)k==='pixel'?burstAt(cardFor,'pixel'):xmasBurst(cardFor,k)});
$('card-bump').addEventListener('click',()=>{const k=bumpKind();if(!SPACE&&k&&cardFor)k==='pixel'?burstAt(cardFor,'pixel'):xmasBurst(cardFor,k)});
// Christmas extras (owner 2026-12-10, approved list; advent calendar only). One of each kind is on at a time: switching on Candy Cane
// Bubble switches off Pink Bubble Text, and so on (FX_GROUP).
const XC={ink:'#1a1030',red:'#e0443e',white:'#ffffff',ice:'#bfe3ff',ice2:'#8fd8ff',gold:'#ffd84a',goldD:'#b8860b',green:'#5fd068'};
function pxRows(rows,pal,x0,y0,s,flip=false){const w=rows[0].length;for(let r=0;r<rows.length;r++)for(let c=0;c<w;c++){const ch=rows[r][flip?w-1-c:c],col=pal[ch];if(!col)continue;g.fillStyle=col;g.fillRect(x0+c*s,y0+r*s,s,s)}}
// chat bubble skins: drawn on top of the usual bubble, in screen pixels
// the gingerbread cookie goes behind the bubble
// redrawn after the owner's review (2026-12-10: "make the candycane wrap symmetrical"): every stripe band is mirrored about the bubble's middle
// the gingerbread cookie goes behind the bubble; its icing is mirrored too
// round 2 (owner denied the cookie frame again): only a slim cookie edge behind the bubble
function gingerBack(x,y,w,h){const R=(a,bb,ww,hh,c)=>{g.fillStyle=c;g.fillRect(a,bb,ww,hh)};R(x-5,y-5,w+10,h+10,XC.ink);R(x-4,y-4,w+8,h+8,'#c48a52');R(x-4,y+h+2,w+8,2,'#7a4a26')}
function symBand(x,y,w,hh,a,b){const cx=w/2;for(let q=0;q<w;q++){g.fillStyle=Math.floor(Math.abs(q+.5-cx)/3)%2?b:a;g.fillRect(x+q,y,1,hh)}}
function xmasBubble(b,x,y,w,h){const R=(a,bb,ww,hh,c)=>{g.fillStyle=c;g.fillRect(a,bb,ww,hh)};
 if(b.xs==='candy'){symBand(x,y-2,w,2,XC.red,XC.white);symBand(x,y+h-3,w,3,XC.red,XC.white);
  pxRows(['.kkkk.','krwrwk','kwkkrk','kkk.kw','....kr','....kw','....kk'],{k:XC.ink,r:XC.red,w:XC.white},x+w-9,y-9,2);pxRows(['.kkkk.','krwrwk','kwkkrk','kkk.kw','....kr','....kw','....kk'],{k:XC.ink,r:XC.red,w:XC.white},x-3,y-9,2,true)}
 else if(b.xs==='ginger'){const cx=x+w/2,zig=(yy)=>{for(let q=0;q<w-2;q++){const u=Math.abs(q+.5-(w-2)/2);R(x+1+q,yy+(Math.floor(u/2)%2),1,1,'#fff6ec')}};zig(y-3);zig(y+h+1);
  pxRows(['...kkk...','..kckck..','..kcwck..','kkkcwckkk','kcccwccck','.kkcccKk.'],{k:XC.ink,c:'#c48a52',K:XC.ink,w:'#fff6ec'},Math.round(cx-9),y-13,2);R(Math.round(cx-3),y-9,2,2,'#e0443e');R(Math.round(cx+1),y-9,2,2,'#e0443e')}
 else if(b.xs==='orn'){for(let q=0;q<w;q+=4){R(x+q,y+h-3,4,3,(q/4)%2?'#2f7f44':'#4fae5e')}const cols=[XC.red,XC.gold,'#4aa8ff','#a77bff'];let n=0;
  for(let q=8;q<w-6;q+=16,n++){const c=cols[n%4],len=2+(n%2)*3;R(x+q,y+h+1,1,len,'#d8d4e8');pxRows(['.kkk.','kcwck','kcccK','.kkk.'],{k:XC.ink,K:XC.ink,c,w:XC.white},x+q-4,y+h+1+len,2)}}
 else if(b.xs==='frost'){R(x,y+h-3,w,3,XC.ice);R(x,y-2,w,2,XC.white);for(let q=4;q<w-4;q+=11){R(x+q,y-4,5,2,XC.white);R(x+q+1,y-5,3,1,XC.white)}
  const L=[5,3,7,4,6,3];let n=0;for(let q=5;q<w-4;q+=8,n++){const len=L[n%L.length];R(x+q-1,y+h+2,3,2,XC.ink);for(let k=0;k<len;k++){R(x+q,y+h+2+k,k<len-2?2:1,1,k%3?XC.ice:XC.white)}}}}
// a burst for bumps and entrances: bells, snow, peppermint
const XBURST={bell:[XC.gold,'#fff0a8',XC.red,XC.gold],snow:[XC.white,'#e6f7ff',XC.ice,XC.white],mint:[XC.red,XC.white,XC.red,'#ffd0d0']};
function xmasBurst(e,kind,n=18){const [x,y]=iso(e.i,e.j),P=room.P,c=XBURST[kind];for(let k=0;k<n;k++)sparks.push({x:x+(Math.random()-.5)*P*6,y:y-room.TW*.5,vx:(Math.random()-.5)*(kind==='snow'?4:3),vy:-1.2-Math.random()*2.4,life:1,c:c[k%c.length]})}
const bumpKind=()=>myFx.has('jingle')?'bell':myFx.has('snowpop')?'snow':myFx.has('bump')?'pixel':null;
const ELF=['....ky.','...kgk.','..kggk.','.kkkkkk','skefeks','.kfmfk.','..kkk..','.kgggk.','kfkrkfk','.kgggk.','.kwkrk.','.krkwk.','kGk.kGk'],ELF_PAL={k:'#1a1030',g:'#2f9a4a',G:'#5fd068',y:'#ffd84a',s:'#f2b48a',f:'#ffd3b0',e:'#1a1030',m:'#e0443e',r:'#e0443e',w:'#ffffff'};
const ANGEL_WING=['......kkkk.','....kkwwwwk','...kwwwwwwk','..kwwwbwwwk','.kwwwbwwwwk','kwwwbwwwbk.','kwwbwwwbwk.','kwwwwwbwk..','.kwwbwwwk..','.kwbwwbk...','..kwwwk....','..kwbk.....','...kk......'];
const SANTA_BEARD=['..kk..kk..','.kwwkkwwk.','kwwwwwwwwk','kwswwwwswk','kwwwwwwwwk','.kwwsswwk.','..kwwwwk..','...kkkk...'],NORTH_STAR=['....k....','...kyk...','...kyk...','kkkyWykkk','kyyWWWyyk','.kkyWykk.','..kyyyk..','.kyk.kyk.','.kk...kk.'];
const SLEIGH=['....ggbb.........','...kggbbwk........','..kkkkkkkkkkk..kk.','.kRrrrrrrrrrrkkrk.','.kRrrrrrrrrrrrrk..','..kRrrrrrrrrrrk...','..kyyyyyyyyyyyk...','....k......k......','.kyyyyyyyyyyyyyk..','..kkkkkkkkkkkkyyk.','...............k..'];
const SLEIGH_PAL={k:'#1a1030',r:'#e0443e',R:'#a02a2a',y:'#ffd84a',g:'#5fd068',b:'#4aa8ff',w:'#ffffff'};
{const base=drawPerson;drawPerson=function(e,t){const fx=fxOn(e),P=room.P,TW=room.TW;let [x,y]=iso(e.i,e.j);
  // Snow Angel Entrance (legendary; round 2 after the owner's review, 2026-12-10): when you arrive, snowy angel wings open behind you and flap
  // for a few seconds in a puff of snow, then fade. (The first version pressed a snow angel into the floor, hidden under the Blip.)
  if(fx.has('snowangel')&&!e._ang){e._ang={at:t};xmasBurst(e,'snow',26)}
  if(e._ang&&t-e._ang.at<4000){const age=t-e._ang.at,f=Math.min(1,age/250,(4000-age)/900),up=reduced?0:(Math.floor(age/220)%2)*P,wy=Math.round((y-TW*.5)/P)*P-up,wx=Math.round(x/P)*P;g.save();g.globalAlpha=f;
   const pal={k:'#9fb4dc',w:'#ffffff',b:'#dfe9fb'};pxRows(ANGEL_WING,pal,wx+P*4,wy,P,false);pxRows(ANGEL_WING,pal,wx-P*15,wy,P,true);g.restore()}
  if(fx.has('sleighbell')&&!e._bell){e._bell=true;xmasBurst(e,'bell',22);xmasBurst(e,'snow',12)}
  // Aurora Outline (epic): slow northern-lights ribbons around you, behind the Blip
  // redrawn after the owner's review (2026-12-10): curtains of northern lights rising behind you, green at the foot, blue, then violet at the top
  if(fx.has('aurora')){const n=15,half=TW*.48,cols=['#5fe0c0','#59f0ff','#a77bff'];for(let q=0;q<n;q++){const u=q/(n-1),px=Math.round((x-half+u*half*2)/P)*P,arch=Math.sin(u*Math.PI),wav=reduced?.5:.5+.5*Math.sin(t/520+q*.8),top=Math.round((y-TW*(.55+.45*arch+.12*wav))/P)*P,foot=Math.round((y-TW*.18)/P)*P;
    for(let yy=top;yy<foot;yy+=P){const v=(yy-top)/(foot-top),c=v>.66?cols[0]:v>.33?cols[1]:cols[2];g.globalAlpha=Math.min(.9,(.3+.6*Math.sin(v*Math.PI))*(.7+.3*wav)*(.55+.45*arch));g.fillStyle=c;g.fillRect(px,yy,P*2,P)}}g.globalAlpha=1}
  // Snowflake Trail (rare): snowflakes drift down where you walk
  if(fx.has('snowtrail')&&!reduced){e._sn=e._sn||[];const last=e._sn[e._sn.length-1];if(!last||Math.hypot(last.x-x,last.y-y)>P*3)e._sn.push({x:x+(Math.random()-.5)*P*5,y,at:t});e._sn=e._sn.filter(p=>t-p.at<1500);
   for(const p of e._sn){const u=(t-p.at)/1500,fx0=Math.round((p.x+Math.sin(u*5+p.at)*P*1.5)/P)*P,fy=Math.round((p.y-P*6+u*P*5)/P)*P;g.globalAlpha=(1-u);g.fillStyle=XC.white;g.fillRect(fx0-P,fy,P*3,P);g.fillRect(fx0,fy-P,P,P*3);g.fillStyle=XC.ice2;g.fillRect(fx0,fy,P,P);
    if(u<.6){g.fillStyle=XC.white;g.fillRect(fx0-P*2,fy-P*2,P,P);g.fillRect(fx0+P*2,fy+P*2,P,P);g.fillRect(fx0+P*2,fy-P*2,P,P);g.fillRect(fx0-P*2,fy+P*2,P,P)}}g.globalAlpha=1}
  // Twinkle Lights (rare): a string of lights wound round you; the back of each loop goes behind the Blip
  // refined after the owner's review (2026-12-10): a thin wire that droops between bulbs, small capped bulbs, a soft glow
  const ring=(front)=>{const cols=[XC.red,XC.green,XC.gold,'#4aa8ff'],cy0=y-TW*.12,rx=TW*.31,N=48,B=8;for(let q=0;q<N;q++){const a=q/N*6.283,isFront=Math.sin(a)>0;if(isFront!==front)continue;const seg=(q%(N/B))/(N/B),droop=Math.sin(seg*Math.PI)*P*1.5,px=Math.round((x+Math.cos(a)*rx)/P)*P,py=Math.round((cy0+Math.sin(a)*rx*.3+droop)/P)*P;
    g.fillStyle='#1f3a22';g.fillRect(px,py,P,P);if(q%(N/B))continue;const k=q/(N/B),on=reduced||(Math.floor(t/450)+k)%3!==0,c=cols[k%4];g.fillStyle='#4a5a4a';g.fillRect(px,py+P,P,P);g.fillStyle=on?c:tint(c,-.55);g.fillRect(px,py+P*2,P,P*2);
    if(on){g.fillStyle='#ffffffcc';g.fillRect(px,py+P*2,P,P);g.globalAlpha=.25;g.fillStyle=c;g.fillRect(px-P,py+P,P*3,P*4);g.globalAlpha=1}}};
  // Gift Trail (common; round 2 after the owner's review, 2026-12-10: bigger presents, dropped behind you and drawn behind your Blip)
  if(fx.has('gifttrail')&&!reduced){e._gt=e._gt||[];const back=e.dir<0?1:-1,last=e._gt[e._gt.length-1];const dd=last?Math.hypot(last.ox-x,last.oy-y):0;if(!last||dd>P*14){const nx=last?(x-last.ox)/dd:-back,ny=last?(y-last.oy)/dd:0;e._gt.push({ox:x,oy:y,x:x-nx*P*9,y:y-ny*P*9,at:t,c:pick([XC.red,XC.green,'#4aa8ff',XC.gold])})}e._gt=e._gt.filter(p=>t-p.at<1600);
   for(const p of e._gt){const u=(t-p.at)/1600,gx=Math.round(p.x/P)*P,gy=Math.round((p.y-P*7-Math.sin(Math.min(1,u*2)*Math.PI)*P*4)/P)*P;g.globalAlpha=u<.6?1:1-(u-.6)/.4;pxRows(GIFT_BOX,{k:'#1a1030',c:p.c,y:p.c===XC.gold?XC.red:'#ffffff'},gx-P*3,gy,P)}g.globalAlpha=1}
  if(fx.has('twinkle'))ring(false);
  base(e,t);
  if(fx.has('twinkle'))ring(true);
  // Mistletoe (epic): a sprig hangs over your head on a red ribbon, swaying a little
  // Mistletoe (epic; round 2 after the owner's review, 2026-12-10): bigger, hanging just over your head on a short ribbon, swaying a little
  if(fx.has('mistletoe')){const sw=reduced?0:Math.round(Math.sin(t/700)*1.4)*P,mx=Math.round(x/P)*P+sw,y0=Math.round((y-TW*.8)/P)*P-P*12;g.fillStyle='#e0443e';g.fillRect(mx,y0-P*4,P,P*4);
   pxRows(['....kk.kk....','...krRkRrk...','...krrkrrk...','....kkrkk....','.....krk.....','..kkkkrkkkk..','.kgGgkrkgGgk.','kgGggkrkggGgk','kggggkwkggggk','.kggkwwwkggk.','..kk.kwk.kk..','......k......'],{k:'#1a1030',r:'#e0443e',R:'#ff8a80',g:'#2f7f44',G:'#5fd068',w:'#ffffff'},mx-P*6,y0,P)}
  // North Star (epic, 2026-12-10): a gold star floats over your head, bobbing and twinkling
  if(fx.has('northstar')){/* centred on the Blip's own middle (owner, 2026-12-10) */const bob=reduced?0:Math.round(Math.sin(t/600)*1.5)*P,A=BlipFit.anchor(art,e.me?myLook:BlipLooks.accountLook(e.look,e.id)),cx=Math.round((x+(A.cx-15)*P)/P)*P+P/2,cy=Math.round((y-TW*.98)/P)*P+bob;g.save();if(!reduced){g.shadowColor='#ffd84a';g.shadowBlur=10+4*Math.sin(t/300)}pxRows(NORTH_STAR,{k:'#7a5a10',y:'#ffd84a',W:'#fff6c8'},Math.round(cx-P*4.5),cy,P);g.restore();
   if(!reduced&&Math.random()<.08)sparks.push({x:cx+(Math.random()-.5)*P*12,y:cy+P*4,vx:(Math.random()-.5)*.4,vy:.3,life:1,c:pick([XC.gold,'#fff0a8'])})}
  // Frosty Breath (common): every few seconds a small cloud of breath puffs out in front of your face
  if(fx.has('breath')&&!reduced){/* round 2 (owner: "refine"): a small round cloud with a pale blue edge that grows in three steps as it drifts out, then fades */const ph=(t%2800)/2800;if(ph<.5){const u=ph/.5,d=e.dir<0?-1:1,sp=BREATH_PUFF[u<.2?0:u<.45?1:2],hw=sp[0].length/2,bx=Math.round((x+d*(TW*.18+u*TW*.14))/P-hw)*P,by=Math.round((y-TW*.3-u*P*3)/P-sp.length/2)*P;g.globalAlpha=u<.6?1:1-(u-.6)/.4;pxRows(sp,{w:'#ffffff',b:'#a8c8f0'},bx,by,P,d<0);g.globalAlpha=1}}
  // Snow Cloud (legendary): your own little cloud, snowing on you
  if(fx.has('snowcloud')){const dr=reduced?0:Math.round(Math.sin(t/1100)*1.5)*P,cx=Math.round(x/P)*P+dr,cy=Math.round((y-TW*.98)/P)*P-P;
   pxRows(['.......kkkk...........','..kkk.kwwwwk..kkkk....','.kwwwkwwwwwwkkwwwwk...','kwwwwwwwwwwwwwwwwwwkk.','kwwwwwwwwwwwwwwwwwwwwk','kwwwwwwwwwwwwwwwwwwswk','.kssswwwssswwwsssssk..','..kkkkkkkkkkkkkkkkk...'],{k:'#5a6aa0',w:'#ffffff',s:'#c9d8ee'},cx-P*11,cy,P); /* wider after the owner's review (2026-12-10: "cloud a little wider") */
   if(!reduced&&Math.random()<.6)sparks.push({x:cx+(Math.random()-.5)*P*17,y:cy+P*7,vx:(Math.random()-.5)*.3,vy:.6+Math.random()*.5,life:1,c:pick([XC.white,'#e6f7ff'])})}
  // Little Elf (legendary; was the Starlight Sleigh until the owner's review, 2026-12-10: "maybe turn this into a small christmas elf"):
  // a small elf walks along behind you, hopping a little, and now and then a gold sparkle pops off the bell on its hat
  if(fx.has('starsleigh')){const s=e._sl||(e._sl={x:x-TW*.5,y,dir:1}),tx=x-(e.dir||1)*TW*.42,ty=y+P;s.x+=(tx-s.x)*.08;s.y+=(ty-s.y)*.08;if(Math.abs(tx-s.x)>P)s.dir=tx>s.x?1:-1;const moving=Math.abs(tx-s.x)>P*2,hop=reduced?0:moving?Math.round(Math.abs(Math.sin(t/120))*2)*P:Math.round(Math.max(0,Math.sin(t/500))*1)*P,ex=Math.round((s.x-3.5*P)/P)*P,ey=Math.round((s.y-P*13-hop)/P)*P; /* smaller after round 2 (owner: "make elf smaller") */
   ell(s.x,s.y,P*3,P,'#00000022');pxRows(ELF,ELF_PAL,ex,ey,P,s.dir<0);if(!reduced&&Math.random()<.04)sparks.push({x:ex+(s.dir<0?P*1.5:P*5.5),y:ey+P,vx:(Math.random()-.5)*.5,vy:-.5-Math.random()*.5,life:1,c:pick([XC.gold,'#fff0a8'])})}}}

// The shop window: Roll (odds shown before every roll, pity counter), Shop (every item and variant at a fixed price,
// buy or gift to a friend) and Extras (switch on the ones you own).
function thumb(id,size=56){const c=document.createElement('canvas');c.width=c.height=size*2;c.style.width=c.style.height=size+'px';const f=SHOP.find(id),dec=!f&&DECOR[id];if(!f&&!dec)return c;
 const out=c.getContext('2d'),keep={g,room},t=performance.now();thumbing=true;
 try{if(f&&f.item.kind==='extra'){g=out;g.scale(2,2);extraThumb(f,size)}
  // items differ a lot in height (a soda can vs a neon sign), so draw big on scratch, crop to what was painted, fit
  else{const S=240,sc=document.createElement('canvas');sc.width=sc.height=S;g=sc.getContext('2d');const w=(f?f.item.w:dec.w)||1,d=(f?f.item.d:dec.d)||1,big=Math.max(w,d)>1,TW=big?60:90;room={...room,P:3,TW,TH:TW/2,ox:S/2,oy:S*.62};const o=big?-.5:0;if(f)drawShop(id,o,o,t,w,d);else (window.thumbBack&&dec.back||dec.draw)(o,o,w,d,t);
   const px=g.getImageData(0,0,S,S).data;let x0=S,y0=S,x1=-1,y1=-1;for(let y=0;y<S;y++)for(let x=0;x<S;x++)if(px[(y*S+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
   if(x1>=0){const w=x1-x0+1,h=y1-y0+1,D=size*2*.86,k=Math.min(D/w,D/h,window.thumbMax||3);out.imageSmoothingEnabled=false;out.drawImage(sc,x0,y0,w,h,(size*2-w*k)/2,(size*2-h*k)/2,w*k,h*k)}}}catch{}
 thumbing=false;g=keep.g;room=keep.room;return c}
function extraThumb(f,size){const s=f.item.slot,x=size/2,y=size/2;g.font=`${Math.round(size*.5)}px -apple-system,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';
 if(s==='bubble'){g.fillStyle='#ff9ad5';g.beginPath();g.roundRect(size*.12,size*.28,size*.76,size*.36,10);g.fill();g.fillStyle='#fff';g.font=`600 ${Math.round(size*.18)}px -apple-system,system-ui,sans-serif`;g.fillText('hi!',x,y-size*.04)}
 else g.fillText({outline:'✨',bump:'💥',trail:'🌈',wrap:'🎁',entrance:'🌟',ripple:'🌊',penny:'🪙',wishbubble:'🫧',halo:'💧',wishstar:'🌠',candybubble:'🍬',gingerbubble:'🍪',jingle:'🔔',peppermint:'🍥',snowtrail:'❄️',frostbubble:'🧊',twinkle:'💡',snowpop:'⚪',icicle:'🧊',sleighbell:'🛎️',aurora:'🌌',snowangel:'👼',starsleigh:'🧝',beard:'🎅',northstar:'⭐',gifttrail:'🎁',breath:'💨',ornbubble:'🔴',mistletoe:'🌿',snowcloud:'🌨️'}[s]||'⭐',x,y);g.textAlign='left';g.textBaseline='alphabetic'}
function shopMsg(t){$('shop-msg').textContent=t||''}
function openShop(tab){closePanels();shopTab=tab||shopTab;$('shop').hidden=false;$('btn-shop').setAttribute('aria-expanded','true');paintShop();refreshShop();
 if(!openShop.visited){openShop.visited=true;Promise.resolve(shopApi('visit')).catch(()=>{})} /* the "look around the Shop" quest, once per visit to the world */}
// The Legendary meter (Social-Worlds-Audit rec 4, 2026-10-28): every roll without a Legendary fills one of the 30 lights;
// the last one always is. Shown on the machine so the guarantee is never hidden. Coins are only ever earned, never sold.
function pityMeter(){const P=SHOP.PITY,left=Math.max(1,Math.min(P,shopSt.pity)),n=P-left,box=el('div','pity'),bar=el('div','pity-bar');
 box.setAttribute('role','meter');box.setAttribute('aria-valuemin','0');box.setAttribute('aria-valuemax',String(P-1));box.setAttribute('aria-valuenow',String(n));box.setAttribute('aria-label','Legendary meter');
 bar.className='pity-fill';const fill=el('i');fill.style.width=Math.round(n/(P-1)*100)+'%';bar.append(fill); /* one chunky bar (owner, 2026-11-03, capsules A) */
 box.append(el('b','pity-head',left===1?'Your next roll is a Legendary!':`Legendary in ${left}`),bar,el('small','pity-say',`A Legendary is guaranteed within ${P} rolls`));return box}
// Trades (owner, 2026-10-30, playtest build F8; Habbo's trading): items for items with a friend, both confirm. The shop's
// Trades tab lists open offers (accept, decline, cancel) and builds a new one: you give 1-4, you get 1-4 of theirs.
let tradeWith=null,tradeGive=new Set(),tradeGet=new Set();
async function paintTrades(body){const name=id=>SHOP.find(id)?.name||id,chip=id=>{const w=el('span','tr-chip');w.append(thumb(id,28),el('span','',name(id)));return w};
 const list=await shopApi('trade-list').catch(()=>[]),offers=el('div','tr-offers');offers.append(el('b','tr-head','Open offers'));
 if(!Array.isArray(list)||!list.length)offers.append(el('p','shop-note','No open offers. Offers last 3 days.'));
 for(const t of Array.isArray(list)?list:[]){const row=el('div','tr-row'),top=el('p','tr-who',t.mine?`You offered ${t.name}:`:`${t.name} offers you:`),sides=el('div','tr-sides'),you=el('div','tr-side'),them=el('div','tr-side');
  you.append(el('small','',t.mine?'You give':'You get'),...t.give.map(chip));them.append(el('small','',t.mine?'You get':'You give'),...t.get.map(chip));sides.append(you,el('span','tr-arrow','⇄'),them);const acts=el('div','shop-acts');
  const act=async(fn,ok)=>{try{const r=await fn();shopMsg(ok(r));refreshShop();paintShop()}catch(e){shopMsg(cleanErr(e))}};
  if(t.mine){const c=el('button','','Cancel');c.type='button';c.onclick=()=>act(()=>shopApi('trade-cancel',{id:t.id}),()=>'Offer cancelled.');acts.append(c)}
  else{const y=el('button','tr-yes','Accept');y.type='button';y.onclick=()=>act(()=>shopApi('trade-respond',{id:t.id,accept:true}),r=>r?.status==='accepted'?`Traded with ${t.name}! Your new things are in Decorate.`:'That trade couldn’t happen: something changed hands since. It’s closed.');
   const n=el('button','','Decline');n.type='button';n.onclick=()=>act(()=>shopApi('trade-respond',{id:t.id,accept:false}),()=>'Offer declined.');acts.append(y,n)}
  row.append(top,sides,acts);offers.append(row)}
 const make=el('div','tr-new');make.append(el('b','tr-head','New trade'));const friends=await shopApi('friends').catch(()=>[]);
 if(!friends.length){make.append(el('p','shop-note','Add friends in Blip Online to trade.'));body.append(offers,make);return}
 const sel=el('select');for(const f of friends){const o=el('option','',f.name);o.value=f.id;sel.append(o)}if(tradeWith&&friends.some(f=>f.id===tradeWith))sel.value=tradeWith;tradeWith=sel.value;
 sel.onchange=()=>{tradeWith=sel.value;tradeGet.clear();paintShop()};make.append(sel);
 const grid=(ids,set,label)=>{const box=el('div','tr-grid');box.append(el('small','tr-lbl',label));if(!ids.length)box.append(el('p','shop-note','Nothing here yet.'));for(const id of ids){const b=el('button','tr-pick'+(set.has(id)?' on':''));b.type='button';b.title=name(id);b.setAttribute('aria-pressed',String(set.has(id)));b.append(thumb(id,36));b.onclick=()=>{if(set.has(id))set.delete(id);else if(set.size<4)set.add(id);else{shopMsg('Up to 4 on each side.');return}paintShop()};box.append(b)}return box};
 const theirs=await shopApi('trade-items',{user:tradeWith}).catch(()=>[]),mine=[...shopSt.owned].filter(id=>SHOP.find(id));
 for(const id of [...tradeGive])if(!shopSt.owned.has(id))tradeGive.delete(id);
 make.append(grid(mine,tradeGive,`You give (${tradeGive.size}/4)`),grid((Array.isArray(theirs)?theirs:[]).filter(id=>SHOP.find(id)&&!shopSt.owned.has(id)),tradeGet,`You get (${tradeGet.size}/4)`));
 const go=el('button','tr-yes',`Send offer to ${sel.selectedOptions[0]?.textContent||'your friend'}`);go.type='button';go.disabled=!tradeGive.size||!tradeGet.size;
 go.onclick=async()=>{go.disabled=true;try{await shopApi('trade-offer',{to:tradeWith,give:[...tradeGive],get:[...tradeGet]});shopMsg('Offer sent. They accept or decline from their Trades tab.');tradeGive.clear();tradeGet.clear();paintShop()}catch(e){shopMsg(cleanErr(e));go.disabled=false}};
 const a=el('div','shop-acts');a.append(go);make.append(a,el('p','shop-note','Items for items, never coins. Both of you confirm; if anything changes hands first, the trade just closes.'));body.append(offers,make)}
function paintShop(){paintCoins();for(const b of document.querySelectorAll('#shop-tabs button'))b.setAttribute('aria-pressed',String(b.dataset.tab===shopTab));const body=$('shop-body');body.replaceChildren();body.classList.toggle('rolltab',shopTab==='roll'&&!shopSt.signedOut&&!shopSt.notReady);
 if(shopTab==='locker'){paintLocker(body);return}
 if(shopSt.signedOut){body.append(el('p','shop-note','Sign in to Blip Online (Settings › Blip Online) to collect coins and cosmetics.'));return}
 if(shopSt.notReady){body.append(el('p','shop-note','The shop opens soon: coins and cosmetics are being switched on for the playtest.'));return}
 if(shopTab==='trades'){paintTrades(body);return}
 if(shopTab==='today'){paintToday(body);return}
 if(shopTab==='roll'){const O=SHOP.ODDS;const odds=el('div','shop-odds');for(const r of SHOP.RARITIES){const s=el('span','odd '+r,`${r[0].toUpperCase()+r.slice(1)} ${O[r]}%`);odds.append(s)}
  // the capsule machine (gacha.js): pixel art in the world's style; odds as little capsules
  odds.replaceChildren(...SHOP.RARITIES.map(r=>{const s=el('span','odd '+r),cv=document.createElement('canvas');cv.width=cv.height=48;const cg=cv.getContext('2d');cg.imageSmoothingEnabled=false;window.BlipGacha?.capsule(cg,12,12,11,BlipGacha.COLORS[r],{scale:2,rarity:r});s.append(cv,el('b','',`${r[0].toUpperCase()+r.slice(1)}`),el('small','',`${O[r]}%`));return s}));
  const mc=document.createElement('canvas');mc.className='gacha';mc.setAttribute('role','img');mc.setAttribute('aria-label','The Blip capsule machine');window.BlipGacha?.draw(mc);
  const btn=el('button','shop-roll',`Turn the crank · ${SHOP.ROLL} ●`);btn.type='button';btn.disabled=shopBusy||(shopSt.coins!=null&&shopSt.coins<SHOP.ROLL);btn.onclick=doRoll;
  body.append(mc,pityMeter(),odds,btn,el('p','shop-note',`Already have it? You get ${SHOP.REFUND.common}–${SHOP.REFUND.legendary.toLocaleString()} coins back instead.`),el('div','shop-reveal'));paintInside(body);return}
 const cats=el('div','shop-cats');for(const [k,n] of [...SHOP.CATS,['extras','Extras']]){const b=el('button','',n);b.type='button';b.setAttribute('aria-pressed',String(shopCat===k));b.onclick=()=>{shopCat=k;paintShop()};cats.append(b)}body.append(cats);
 if(shopCat==='extras'){paintExtrasRows(body,'shop');return}
 for(const it of SHOP.ITEMS.filter(x=>x.cat===shopCat&&!x.arcade)){const box=el('div','shop-item');box.append(el('b','',it.name));const grid=el('div','shop-vars');
  for(const va of it.variants){const id=it.id+'.'+va.v,own=shopSt.owned.has(id),b=el('button','shop-var r-'+va.rarity+(own?' own':''));b.type='button';b.title=`${SHOP.find(id).name} · ${va.rarity}${own?' · yours':` · ${SHOP.PRICE[va.rarity].toLocaleString()} coins`}`;b.dataset.id=id;if(id===shopSel)b.classList.add('on');b.append(thumb(id,48),el('span','tl-name',va.name),el('small','tl-price',own?'Yours':'● '+SHOP.PRICE[va.rarity].toLocaleString()),el('i','tl-r',va.rarity));b.onclick=()=>pickVariant(id);grid.append(b)}
  box.append(grid);body.append(box)}}
function paintExtrasRows(body,mode){const all=SHOP.ITEMS.filter(x=>x.kind==='extra'&&(mode==='style'||!(x.wish||x.xmas))),list=mode==='style'?all.filter(it=>shopSt.owned.has(it.id+'.'+it.variants[0].v)&&extraOk(it.id+'.'+it.variants[0].v)):all;
 if(mode==='style'&&!list.length){body.append(el('p','shop-note','No extras yet. Find them in the Shop › Catalog › Extras.'));return}
 for(const it of list){const id=it.id+'.'+it.variants[0].v,own=shopSt.owned.has(id),row=el('div','shop-row');row.append(thumb(id,40));const info=el('div','shop-info');info.append(el('b','',it.name),el('small','r-'+it.variants[0].rarity,it.variants[0].rarity));row.append(info);
   if(own&&mode!=='style'){const y=el('button','','Yours');y.type='button';y.disabled=true;y.title='Switch it on or off in Style';row.append(y);body.append(row);continue}
   const b=el('button','',own?(myFx.has(it.slot)?'On':'Off'):`${SHOP.PRICE[it.variants[0].rarity].toLocaleString()} ●`);b.type='button';if(own){b.setAttribute('aria-pressed',String(myFx.has(it.slot)));b.onclick=()=>{setFx(it.slot,!myFx.has(it.slot));paintShop()}}else b.onclick=()=>doBuy(id);row.append(b);body.append(row)}}

// ---- The Shop panel, front page and Locker (owner, 2026-10-31). Tabs: Today, Catalog, Capsules, Locker, Trade.
// Today is a front page: this week's featured pieces and a handful of daily picks. They are only featured, not limited: everything
// stays in the Catalog at its normal price, so nothing leaves and there is nothing to rush. Owned pieces sort last and say so.
const dayKey=(d=new Date())=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
const weekKey=(d=new Date())=>{const t=new Date(d.getFullYear(),d.getMonth(),d.getDate());t.setDate(t.getDate()-((t.getDay()+6)%7));return dayKey(t)};
const seeded=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const shopPool=()=>{const out=[];for(const it of SHOP.ITEMS){if(it.kind==='extra'||it.arcade)continue;for(const va of it.variants)out.push(it.id+'.'+va.v)}return out};
function pickSome(pool,seed,n){const r=seeded(seed),a=pool.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,n)}
const wishList=()=>{try{const v=JSON.parse(localStorage.getItem('blipWish')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'&&SHOP.find(x)).slice(0,60):[]}catch{return []}};
function toggleWish(id){const w=new Set(wishList());if(w.has(id))w.delete(id);else w.add(id);try{localStorage.setItem('blipWish',JSON.stringify([...w]))}catch{}}
const rarityOf=id=>SHOP.find(id)?.variant.rarity||'common';
function seasonOf(d=new Date()){const m=d.getMonth(),day=d.getDate();
 if(m===9&&day>=15||m===10&&day<=2)return ['Spooky Season','Candles, pumpkins and a little glow.'];
 if(m===11||m===0&&day<=6)return ['Winter Glow','Warm lights for the long nights.'];
 if(m>=2&&m<=4)return ['Spring Bloom','Fresh colours and green things.'];
 if(m>=5&&m<=7)return ['Summer Lounge','Bright, breezy and easy.'];
 return ['Autumn Lounge','Cosy corners for cooler days.']}
function shopTile(id,big){const own=shopSt.owned.has(id),r=rarityOf(id),box=el('div','tl'+(big?' big':'')+(own?' own':'')),b=el('button','shop-var r-'+r+(own?' own':''));b.type='button';
 b.title=`${SHOP.find(id).name} · ${r}${own?' · yours':` · ${SHOP.PRICE[r].toLocaleString()} coins`}`;b.dataset.id=id;if(id===shopSel)b.classList.add('on');b.append(thumb(id,big?64:48),el('span','tl-name',SHOP.find(id).name),el('small','tl-price',own?'Yours':'● '+SHOP.PRICE[r].toLocaleString()),el('i','tl-r',r));b.onclick=()=>pickVariant(id);
 const star=el('button','tl-star',wishList().includes(id)?'★':'☆');star.type='button';star.title='Wishlist';star.setAttribute('aria-label',(wishList().includes(id)?'Remove from':'Add to')+' your wishlist: '+SHOP.find(id).name);star.onclick=e=>{e.stopPropagation();toggleWish(id);paintShop()};box.append(b,star);return box}
// The free first pick (once per account, a Common piece; the server checks all of it): three choices, pick one, confirm.
function paintFirstPick(body,pool){const offer=pickSome(pool.filter(id=>rarityOf(id)==='common'&&!shopSt.owned.has(id)),dayKey(),3);if(!offer.length)return;
 const w=el('section','today-sec first-pick'),h=el('div','today-h');h.append(el('b','','Your first pick is free'),el('small','','Choose one Common piece, on the house. One time only.'));
 const g=el('div','today-grid');for(const id of offer){const f=SHOP.find(id),b=el('button','shop-var r-common'+(firstChoice===id?' on':''));b.type='button';b.setAttribute('aria-pressed',String(firstChoice===id));
  b.title=`${f.name} · free first pick`;b.append(thumb(id,48),el('span','tl-name',f.name),el('small','tl-price','Free'));b.onclick=()=>{firstChoice=firstChoice===id?null:id;paintShop()};g.append(b)}
 w.append(h,g);
 if(firstChoice&&offer.includes(firstChoice)){const row=el('div','first-confirm'),take=el('button','','Take it');take.type='button';take.onclick=()=>claimFirstPick(firstChoice);row.append(el('span','',`Take ${SHOP.find(firstChoice).name}? It’s yours to keep.`),take);w.append(row)}
 body.append(w)}
function claimFirstPick(id){const f=SHOP.find(id);shopApi('first-pick',{item:id}).then(v=>{if(!v||v.notReady||v.signedOut)throw Error('The free pick isn’t available right now.');shopTake(v);firstPick=false;firstChoice=null;shopSel=id;paintShop();toast(`${f.name} is yours, free.`)})
 .catch(e=>{toast(cleanErr(e));refreshShop()})}
function paintToday(body){const [season,line]=seasonOf(),pool=shopPool(),own=id=>shopSt.owned.has(id);
 writeLS('blipShopDay',dayKey());paintShopDot();if(starterOn()){paintStarter(body,pool);return}
 const ban=el('div','today-banner');ban.append(el('b','',season),el('small','',line));body.append(ban);
 { /* New for Christmas (owner 2026-12-10: "shop today should show new christmas items"): the winter pieces come only from the
    Trailhead Hut's advent calendar, so they show here with where to get them instead of a price; eight a day, ones you don't have first */
  const d=new Date(),on=d.getMonth()===11||d.getMonth()===0&&d.getDate()<=6,xm=on?SHOP.ITEMS.filter(it=>it.xmas).map(it=>it.id+'.'+it.variants[0].v):[];
  if(xm.length){const w=el('section','today-sec xmas-sec'),h=el('div','today-h');h.append(el('b','','New for Christmas'),el('small','','Open a door of the advent calendar in the Trailhead Hut each day'));
   const gr=el('div','today-grid');for(const id of pickSome(xm,dayKey(),xm.length).sort((a,b)=>own(a)-own(b)).slice(0,8)){const f=SHOP.find(id),mine=own(id),b=el('button','shop-var xmas-var r-'+rarityOf(id)+(mine?' own':''));b.type='button';
    b.title=`${f.name} · ${mine?'yours':'from the advent calendar'}`;b.append(thumb(id,48),el('span','tl-name',f.name),el('small','tl-price',mine?'Yours':'Advent calendar'),el('i','tl-r',rarityOf(id)));
    b.onclick=()=>toast(mine?`${f.name} is yours. Find it in Style.`:`${f.name} comes from the advent calendar in the Trailhead Hut, Frostfall.`);gr.append(b)}
   w.append(h,gr);body.append(w)}}
 if(firstPick&&!shopSt.signedOut&&!shopSt.notReady)paintFirstPick(body,pool);
 // featured: three Rare-or-better pieces, the same all week; daily: six more, the same all day. Pieces you own come last.
 const rich=pool.filter(id=>rarityOf(id)!=='common'),feat=pickSome(rich,weekKey(),12).sort((a,b)=>own(a)-own(b)).slice(0,3);
 const daily=pickSome(pool.filter(id=>!feat.includes(id)),dayKey(),14).sort((a,b)=>own(a)-own(b)).slice(0,6);
 const sec=(title,sub,ids,big)=>{const w=el('section','today-sec');const h=el('div','today-h');h.append(el('b','',title),el('small','',sub));const g=el('div','today-grid'+(big?' big':''));for(const id of ids)g.append(shopTile(id,big));w.append(h,g);body.append(w)};
 sec('Featured this week','Changes on Monday',feat,true);
 sec('Daily picks','Changes at midnight, your time',daily,false);
 const wish=wishList();if(wish.length)sec('Your wishlist','Tap ☆ on anything to save it here',wish.slice().sort((a,b)=>own(a)-own(b)).slice(0,8),false);
 else body.append(el('p','shop-note','Tap ☆ on anything to save it to a wishlist.'));
}
function paintLocker(body){if(lockSub==='room')lockSub='wear';
 /* one Style page, no Wear / Extras tabs (owner 2026-12-10: "remove extras tab"): the extras you own sit under your look */
 if(lockSub==='wear'||lockSub==='extras'){lockSub='wear';paintDress(body);const owned=SHOP.ITEMS.some(it=>it.kind==='extra'&&shopSt.owned.has(it.id+'.'+it.variants[0].v)&&extraOk(it.id+'.'+it.variants[0].v));
  if(owned){const h=el('div','today-h style-fx-h');h.append(el('b','','Your effects'),el('small','','Bubbles, trails and entrances you own: switch them on or off'));body.append(h);paintExtrasRows(body,'style')}return}
 if(lockSub==='extras'){paintExtrasRows(body,'style');return}
 const mine=[...shopSt.owned].filter(id=>{const f=SHOP.find(id);return f&&f.item.kind!=='extra'&&!f.item.arcade});
 if(!mine.length){body.append(el('p','shop-note',shopSt.signedOut?'Sign in to Blip Online to keep pieces for your room.':'Nothing here yet. Open Capsules or the Catalog to find your first piece.'));return}
 for(const [k,n] of SHOP.CATS){const ids=mine.filter(id=>SHOP.find(id).item.cat===k);if(!ids.length)continue;const w=el('section','today-sec'),h=el('div','today-h');h.append(el('b','',n),el('small','',`${ids.length} owned`));w.append(h);const g=el('div','today-grid');for(const id of ids)g.append(shopTile(id,false));w.append(g);body.append(w)}
 body.append(el('p','shop-note','Tap a piece to place it in your room or send it to a friend.'))}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function pickVariant(id){shopSel=id;for(const b of document.querySelectorAll('#shop-body .shop-var.on'))b.classList.remove('on');for(const b of document.querySelectorAll('#shop-body .shop-var'))if(b.dataset.id===id)b.classList.add('on');paintDetail();if(typeof coinTags==='function')coinTags()}
// A gift from someone's card (playtest build F6): the shop opens with them already picked as the friend.
let giftTo=null;
async function giftPick(id,acts){const friends=await shopApi('friends').catch(()=>[]);if(!friends.length){shopMsg('Add friends in Blip Online to send gifts.');return}const sel=el('select');for(const f of friends){const o=el('option','',f.name);o.value=f.id;sel.append(o)}
 if(giftTo&&friends.some(f=>f.id===giftTo))sel.value=giftTo;const go=el('button','',`Send · ${SHOP.PRICE[SHOP.find(id).variant.rarity].toLocaleString()}`);go.type='button';go.onclick=async()=>{shopBusy=true;go.disabled=true;try{shopTake(await shopApi('gift',{item:id,to:sel.value,wrap:myFx.has('wrap')}));shopMsg(`Gift sent to ${sel.selectedOptions[0].textContent}. You both got coins.`);sfx.pop();if(myFx.has('peppermint'))xmasBurst(me,'mint',24);earn('gifter');giftTo=null}catch(e){shopMsg(cleanErr(e));refreshShop()}shopBusy=false;go.disabled=false};acts.replaceChildren(sel,go)}
const cleanErr=e=>String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'').replace(/^not enough coins$/,'Not enough coins yet. Focus, check in, share songs and send gifts to earn more.');
async function doBuy(id){if(shopBusy)return;shopBusy=true;shopMsg('');try{shopTake(await shopApi('buy',{item:id}));shopMsg(`${SHOP.find(id).name} is yours. Place it from Decorate.`);sfx.pop();paintShop();pickVariant(id)}catch(e){shopMsg(cleanErr(e))}shopBusy=false}
// Where a new piece lives, and putting it in your room straight from the roll (owner, 2026-10-29)
function itemWhere(id){const f=SHOP.find(id),it=f?.item;if(!it)return {text:'',placeable:false};if(it.kind==='extra')return {text:'Switch it on in Style, under Your effects',placeable:false};const cat=SHOP.CATS.find(([k])=>k===decCatOf(id));return {text:`Find it in Decorate › ${cat?cat[1]:'Furniture'}`,placeable:!!DECOR[id]}}
let pendingPlace=null;
function placeFromShop(id){closePanels();if(theme.home&&!homeOwner){openDecor();placeMode(id);return}if(switching)return;pendingPlace=id;decorOnArrive=true;homeOwner=null;switching={key:'home',start:performance.now()};sfx.door();toast('Going to your room to place it.')}
async function doRoll(){if(shopBusy)return;shopBusy=true;shopMsg('');const btn=$('shop-body').querySelector('.shop-roll');if(btn)btn.disabled=true;const rv=$('shop-body').querySelector('.shop-reveal');
 try{const v=await shopApi('roll');shopTake(v);const f=SHOP.find(v.item_id),r=v.rarity||f.variant.rarity;rv.className='shop-reveal';rv.replaceChildren();sfx.hop();
  const mc=$('shop-body').querySelector('.gacha');if(mc&&window.BlipGacha)await BlipGacha.roll(mc,{rarity:r,prize:thumb(v.item_id,48),reduced,sound:{crack:sfx.crack,open:sfx.ding}});
  rv.className='shop-reveal r-'+r;const where=itemWhere(v.item_id),keep=el('button','','Keep rolling');keep.type='button';keep.onclick=()=>{rv.className='shop-reveal';rv.replaceChildren()};
  rv.replaceChildren(el('i','rv-burst'),el('span','rar-tag',v.duplicate?`${r} · duplicate`:`${r} · new!`),thumb(v.item_id,128),el('b','',f?.name||v.item_id),el('small','r-'+r,v.duplicate?`You had it: +${v.refund} coins back`:where.text));
  const acts=el('div','shop-acts');if(!v.duplicate&&where.placeable){const pb=el('button','shop-place','Place in my room');pb.type='button';pb.onclick=()=>placeFromShop(v.item_id);acts.append(pb)}keep.textContent=`Turn again · ${SHOP.ROLL}`;keep.className='rv-again';keep.disabled=shopSt.coins!=null&&shopSt.coins<SHOP.ROLL;keep.onclick=()=>{rv.className='shop-reveal';rv.replaceChildren();doRoll()};const done=el('button','rv-done','Done');done.type='button';done.onclick=()=>{rv.className='shop-reveal';rv.replaceChildren()};acts.append(keep,done);rv.append(acts);if(r==='legendary'||r==='epic')for(let k=0;k<3;k++)burstAt(me,'sparkle');sfx.pop();
  shopBusy=false;const b2=$('shop-body').querySelector('.shop-roll');if(b2)b2.disabled=shopSt.coins<SHOP.ROLL;$('shop-body').querySelector('.pity')?.replaceWith(pityMeter());paintInside($('shop-body'))}
 catch(e){shopMsg(cleanErr(e));shopBusy=false;if(btn)btn.disabled=false;refreshShop()}}
for(const b of document.querySelectorAll('#shop-tabs button'))b.onclick=()=>{shopTab=b.dataset.tab;paintShop()};
$('btn-shop').onclick=()=>$('shop').hidden||shopTab==='locker'?openShop('today'):closePanels(); // from Style, Shop switches over
function hideShopIntro(){writeLS('blipShopIntro:1',1);$('shop-intro').hidden=true}
$('shop-intro-close').onclick=hideShopIntro;
$('shop-intro-shop').onclick=()=>{hideShopIntro();openShop('today')};
$('shop-intro-capsules').onclick=()=>{hideShopIntro();openShop('roll')};
// The one-time shop card shows after your first coins, not on a timer (owner proposal, 2026-11-02): it waits until the room is quiet.
// armShopIntro runs when the first coins arrive (firstCoins), or a few seconds after you enter if you already earned some.
{let tries=0,calm=0,armed=0;const introduce=()=>{armed=0;if(readLS('blipShopIntro:1')||!readLS('blipShopEarned:1')||++tries>200)return;const busy=state!=='room'||MAP.open||document.getElementById('season-banner')||[...document.querySelectorAll('#shop,#nav,#menu,#queue,#decor,#game,#card,#quests')].some(n=>!n.hidden);if(busy){calm=0;armed=setTimeout(introduce,1500);return}
  /* the season banner is added ~0.9 s after you arrive, so one quiet look can land in the gap before it: wait for two */
  if(++calm<2){armed=setTimeout(introduce,1800);return}$('shop-intro').hidden=false};
 window.armShopIntro=()=>{if(armed||readLS('blipShopIntro:1'))return;tries=0;calm=0;armed=setTimeout(introduce,1500)};
 if(readLS('blipShopEarned:1'))setTimeout(window.armShopIntro,4500)}
paintShopDot();setInterval(paintShopDot,60000);$('shop-close').onclick=()=>closePanels();
{const base=closePanels;closePanels=function(){base();$('shop').hidden=true;$('btn-shop').setAttribute('aria-expanded','false')}}

// Daily quests in the world (owner, 2026-10-28: "quests pop up on the blip online world stylized ... any in game
// interactions should be pop ups or actions in game not on the outer main blip"). A pixel quest board in the shop's
// style: each quest has a capsule badge in its tier's colour (gacha.js), a lit progress bar and the coins it pays. It
// opens from Quests, and by itself once a day when you arrive (after the season banner). A finished quest drops a
// "QUEST COMPLETE!" sign into the world.
const QTIER={easy:['#7be37b','EASY'],medium:['#3f9dff','MEDIUM'],hard:['#ff7ac8','HARD']};
var questSt=null;
function questBadge(tier){ /* U4 Quests (approved 2026-12-09): a round badge in the tier colour with one, two or three pips, so the tier never rests on hue */
 const cv=document.createElement('canvas');cv.width=cv.height=20;cv.className='q-badge';const x=cv.getContext('2d'),col=(QTIER[tier]||QTIER.easy)[0],n=tier==='hard'?3:tier==='medium'?2:1;
 const disc=(r,c)=>{x.fillStyle=c;for(let y=-r;y<r;y++){const w=Math.round(Math.sqrt(r*r-(y+.5)*(y+.5)));x.fillRect(10-w,10+y,w*2,1)}};disc(10,'#180c3a');disc(8,col);x.fillStyle='#fcfbf8';x.fillRect(5,5,3,2);x.fillRect(5,7,2,1);
 x.fillStyle='#180c3a';const xs=n===1?[10]:n===2?[8,12]:[6,10,14];for(const px of xs)x.fillRect(px-1,10,2,2);return cv}
// words in the pixel font, on a small canvas shown at `scale` CSS pixels per font pixel; bold draws them twice a pixel apart
function pixelWord(str,scale,color,shadow){const G=window.BlipGacha,c=document.createElement('canvas');if(!G)return c;c.width=G.textWidth(str)+3;c.height=9;const x=c.getContext('2d');
 if(shadow)for(const dx of [1,2])G.text(x,str,dx,1,{color:shadow});for(const dx of [0,1])G.text(x,str,dx,0,{color});c.style.width=c.width*scale+'px';c.style.height=c.height*scale+'px';c.setAttribute('aria-hidden','true');return c}
function paintQuestBoard(){const body=$('quests-body');body.replaceChildren();paintCoins();
 if(!questSt||questSt.notReady||questSt.signedOut){body.append(el('p','shop-note',questSt?.signedOut?'Sign in to Blip Online (Settings › Blip Online) to get daily quests.':questSt?'Daily quests need Blip Online (Settings › Blip Online).':'Loading today’s quests…'));$('quests-foot').textContent='';return}
 const qs=questSt.quests||[];for(const q of qs){const [col,name]=QTIER[q.tier]||QTIER.easy,card=el('div','q-card'+(q.done?' done':''));card.style.setProperty('--t',col);
  const bar=el('div','q-bar'),lit=Math.round((q.done?1:Math.max(0,Math.min(1,q.progress||0)))*10);for(let i=0;i<10;i++)bar.append(el('i',i<lit?'on':''));
  const info=el('div','q-info');info.append(el('small','q-tier',name),el('b','',q.text),bar,el('small','q-label',q.done?(q.paid?'Done · coins added':'Done · adding coins…'):q.label));
  const side=el('div','q-side');side.append(el('span','q-coins',`+${q.coins}`));if(!q.done){const [lab,act]=questGo(q);if(lab){const b=el('button','q-go',lab);b.type='button';b.onclick=act;side.append(b)}else if(act)info.append(el('small','q-hint',act))}
  card.append(questBadge(q.tier),info,side);card.setAttribute('aria-label',`${name.toLowerCase()} quest: ${q.text}. ${q.done?'Done':q.label}. ${q.coins} coins.`);body.append(card)}
 const n=qs.filter(q=>q.done).length,bonus=el('div','q-bonus'+(questSt.bonus?' done':'')),track=el('div','q-track');track.setAttribute('aria-hidden','true');for(let i=0;i<3;i++){track.append(el('i',i<n?'on':'',i<n?'✓':String(i+1)));if(i<2)track.append(el('s',i<n-1?'on':''))}
 {const g=el('span','q-gift'+(questSt.bonus?' on':''));{const cv=document.createElement('canvas');cv.width=cv.height=56;cv.className='q-cap';const cg=cv.getContext('2d');cg.imageSmoothingEnabled=false;window.BlipGacha?.capsule(cg,14,14,13,'#fdd94a',{scale:2});g.append(cv)} /* U4 Quests: a gold capsule ends the track */g.append(el('b','','+50'));track.append(el('s',n>=3?'on':''),g)}
 bonus.append(el('b','',questSt.bonus?'Bonus earned!':`${n} of ${qs.length||3} done`),track);bonus.title=questSt.bonus?'All three done: +50 bonus coins':'Finish all three for +50 bonus coins';body.append(bonus);
 $('quests-foot').textContent=questCountdown()}
async function openQuestBoard(){closePanels();$('btn-quests').classList.remove('fresh');{const k='blipQuests:'+(questSt?.day||new Date().toDateString());writeLS(k,1)}$('quests').hidden=false;$('btn-quests').setAttribute('aria-expanded','true');paintQuestBoard();
 try{questSt=await shopApi('quests')||{notReady:true}}catch{questSt=questSt||{notReady:true}}if(!$('quests').hidden)paintQuestBoard()}
$('btn-quests').onclick=()=>$('quests').hidden?openQuestBoard():closePanels();$('quests-close').onclick=()=>closePanels();
{const base=closePanels;closePanels=function(){base();$('quests').hidden=true;$('btn-quests').setAttribute('aria-expanded','false')}}
function questPop(v){const s=el('div','q-pop');s.setAttribute('role','status');const add=(v.coins||0)+(v.bonus||0);
 s.append(pixelWord('QUEST COMPLETE!',3,'#ffe58a'),el('span','',v.text||'Quest done'),el('span','q-coins',`+${add}`+(v.bonus?' · bonus!':'')));document.body.append(s);sfx.ding?.();
 requestAnimationFrame(()=>requestAnimationFrame(()=>s.classList.add('in')));setTimeout(()=>{s.classList.remove('in');setTimeout(()=>s.remove(),reduced?0:500)},4200)}
// once a day on arrival: after the banner is gone and nothing else is open
{let tries=0;const arrive=()=>{if(++tries>40)return;const busyNow=document.getElementById('season-banner')||state!=='room'||MAP.open||[...document.querySelectorAll('#shop,#nav,#menu,#queue,#decor,#game,#card')].some(n=>!n.hidden);if(busyNow){setTimeout(arrive,1500);return}
  shopApi('quests').then(v=>{if(!v||v.notReady||v.signedOut||!v.quests?.length)return;questSt=v;const key='blipQuests:'+(v.day||new Date().toDateString());if(readLS(key)||v.quests.every(q=>q.done))return;$('btn-quests').classList.add('fresh')}).catch(()=>{})};setTimeout(arrive,2500)} /* a dot on Quests instead of opening by itself (owner, 2026-11-03, first-room concept A) */
// Decorate lists what you've collected from the shop under the basics, with a way into the shop.
// Decorate, organised by shelf (owner, 2026-10-20: not one long scroll). The same six shelves as the shop; each shows
// its free basics, what you own from the shop, what your apps unlocked and, last, the app ones still locked.
const DEC_CAT={xmastree:'plants',bed:'furniture',couch:'furniture',rug:'furniture',desk:'furniture',beanbag:'furniture',lamp:'glow',plant:'plants',flowerpot:'plants',tree:'plants',
 tabtower:'tech',boombox:'tech',lion:'fun',compass:'furniture',foxplush:'fun',headset:'tech',shapes:'glow',codedesk:'tech',crt:'tech',bricks:'fun',donut:'fun',crystal:'glow',spark:'glow',synth:'tech',minicab:'tech',easel:'glow',phonebooth:'fun',
 stickywall:'glow',typewriter:'tech',projector:'tech',charttower:'glow',mailbox:'fun',dirchair:'furniture',streammic:'tech',ringlight:'glow',serverrack:'tech',safe:'furniture',tallclock:'furniture',orb:'glow',pixelblock:'fun',gamechair:'furniture',camera:'tech',jukebox:'tech',bonsai:'plants',keycap:'fun',floppy:'tech'};
// Cozy Loft (decor set 1, owner approved the Codex board 2026-10-29: Art-Refs/cozy-loft/ref.png). Free for now: no server catalogue needed.
// The loft's bookshelf, string lights and rug already exist in the shop, so this adds the sofa bed, pouf, side table, mug, floor lamp and knit rug.
{const L={lilac:'#c9a8ff',lilacD:'#a98ae0',blush:'#ffb3dc',cream:'#fff5fb',wood:'#b8794a',woodL:'#d99a6a',glow:'#ffe58a',ink:'#5a3a76'};
 const entries={
  sofabed:{w:2,d:1,name:'Sofa Bed',draw:(i,j,w,d,t)=>{const C=window.BlipCouch;if(!C)return;const pal=C.palette(L.lilac,{pillow:L.cream});pal.x=L.blush;pal.y=tint(L.blush,.35);drawCouch(i,j,w,d,'front',{pal,pillows:2,blanket:true})}},
  knitpouf:{w:1,d:1,name:'Knit Pouf',draw:(i,j)=>{const [x,y]=iso(i,j),{TW,TH,P}=room;ell(x,y+TH*.06,TW*.32,TH*.28,'#2a103024');
   ell(x,y-TH*.18,TW*.3,TH*.42,tint(L.blush,-.2));ell(x,y-TH*.3,TW*.3,TH*.4,L.blush);ell(x,y-TH*.52,TW*.28,TH*.24,tint(L.blush,.3));
   g.strokeStyle=tint(L.blush,-.28);g.lineWidth=P;for(let k=-3;k<=3;k++){const bx=x+k*TW*.075;g.beginPath();g.moveTo(bx,y-TH*.42);g.lineTo(bx+k*P*.5,y-TH*.05);g.stroke()}
   pxs(x-TW*.1,y-TH*.56,P*2,P,'#ffffff');pxs(x+TW*.04,y-TH*.5,P,P,'#ffffff')}},
  sidetable:{w:1,d:1,name:'Side Table',draw:(i,j)=>{const {TH,P}=room,b=[i+.14,j+.14,.72,.72,TH*.5];blk(...b,L.wood);onTop(b,.06,.94,.06,.94,tint(L.woodL,.08));onL(b,.14,.86,.18,.52,L.woodL);const [kx,ky]=ptL(b,.5,.35);pxs(kx-P,ky-P/2,P*2,P,L.glow);onR(b,.1,.9,.12,.9,'#00000014')}},
  loftmug:{w:1,d:1,small:true,name:'Mug',draw:(i,j,w,d,t)=>{const {TH,P}=room,lift=(typeof surfaceAt==='function'?surfaceAt(i,j):0)*TH;up(lift,()=>{const b=[i+.36,j+.36,.28,.28,TH*.3];blk(...b,L.cream);onL(b,.3,.7,.3,.6,L.blush);const [hx,hy]=ptR(b,.9,.5);pxs(hx,hy-P,P*2,P*3,L.cream);pxs(hx+P,hy,P,P,tint(L.cream,-.3));
    const [tx,ty]=ptTop(b,.5,.5);pxs(tx-P,ty-P/2,P*2,P,'#8a5a3a');if(!reduced)for(let k=0;k<3;k++){const ph=(t/900+k*.33)%1;g.globalAlpha=.5*(1-ph);pxs(tx-P+Math.sin(ph*6+k)*P*2,ty-P*2-ph*TH*.7,P,P,'#ffffff')}g.globalAlpha=1})}},
  cozylamp:{w:1,d:1,name:'Cozy Floor Lamp',draw:(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room;ell(x,y+TH*.1,TW*.42,TH*.4,'#ffe58a1c');ell(x,y,TW*.17,TH*.13,tint(L.wood,-.2));ell(x,y-P,TW*.14,TH*.1,L.wood);
   pxs(x-P,y-TH*1.9,P*2,TH*1.9,L.wood);pxs(x-P,y-TH*1.9,P,TH*1.9,L.woodL);
   const top=y-TH*2.5,bot=y-TH*1.75,wt=TW*.13,wb=TW*.24;g.fillStyle=L.cream;g.beginPath();g.moveTo(x-wt,top);g.lineTo(x+wt,top);g.lineTo(x+wb,bot);g.lineTo(x-wb,bot);g.closePath();g.fill();
   g.fillStyle='#e8d8c8';g.beginPath();g.moveTo(x+wt*.2,top);g.lineTo(x+wt,top);g.lineTo(x+wb,bot);g.lineTo(x+wb*.2,bot);g.closePath();g.fill();ell(x,bot,wb,TH*.12,L.glow);ell(x,top,wt,TH*.07,tint(L.cream,.2));
   if(!thumbing){const gr=g.createRadialGradient(x,bot+TH*.2,2,x,bot+TH*.2,TW*.7);gr.addColorStop(0,'rgba(255,229,138,.32)');gr.addColorStop(1,'rgba(255,229,138,0)');g.fillStyle=gr;g.fillRect(x-TW*.7,bot-TW*.5,TW*1.4,TW*1.4)}}},
  knitrug:{w:3,d:2,flat:true,name:'Knit Rug',draw:(i,j,w,d)=>{for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++){const c=(a-i)%2?L.lilac:L.cream;tile(a,b,c,(a-i)%2?L.lilacD:'#e8d8e8',false)}}}};
 const cats={sofabed:'furniture',knitpouf:'furniture',sidetable:'furniture',loftmug:'fun',cozylamp:'glow',knitrug:'furniture'};
 for(const [id,e] of Object.entries(entries)){DECOR[id]=e;FURNI['d_'+id]=e.draw;DEC_CAT[id]=cats[id];BASICS.push([id,e.name]);BASIC_IDS.push(id)}
 SURFACES.sidetable=.5;if(typeof TALL!=='undefined'&&TALL.add)TALL.add('cozylamp');
}
// Garden Nook (decor set 2, owner approved the Codex board 2026-10-29: Art-Refs/garden-nook/ref.png). Free for now, like the Cozy Loft.
{const G={leaf:'#5fd068',leafD:'#2f8a3a',leafL:'#c8f5c0',terra:'#d98a5a',wood:'#b8794a',woodL:'#d99a6a',cream:'#fff5fb',pink:'#ff9fd8',sky:'#8fd8ff',sun:'#ffe58a',stone:'#b8b2c8',stoneD:'#8a849e',teal:'#2fc6d6',ink:'#5a3a76'};
 const bush=(x,y,r,c1,c2)=>{ell(x,y,r,r*.75,c1);ell(x-r*.25,y-r*.2,r*.65,r*.5,c2)};
 const entries={
  plantbox:{w:2,d:1,name:'Planter Box',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,b=[i+.05,j+.18,w-.1,.64,TH*.42];blk(...b,G.wood);onL(b,.03,.97,.2,.34,G.woodL);onL(b,.03,.97,.62,.74,tint(G.wood,-.15));onTop(b,.05,.95,.1,.9,'#5a3a26');
    for(let k=0;k<w*2;k++){const [x,y]=ptTop(b,(k+.5)/(w*2),.5),sw=reduced?0:Math.sin(t/1300+k+i)*P;bush(x+sw,y-TH*.1,TW*.09,k%2?G.leafD:G.leaf,k%2?G.leaf:G.leafL);if(k%3===1){pxs(x+sw-P/2,y-TH*.34,P*2,P*2,G.pink);pxs(x+sw+P,y-TH*.26,P*2,P*2,G.sun)}}}},
  trellis:{w:1,d:1,wall:true,flat:true,name:'Trellis',draw:(i,j,w,d,t)=>{const {TW,TH,P}=room,right=thumbing||j===0,[cx,cy]=right?iso(i,j-.5):iso(i-.5,j),h=(room.wall||TH*4)*.5,rw=TW*.3,rh=TH*1.15;
    g.save();g.translate(cx,cy-h);if(!thumbing)g.transform(1,right?.5:-.5,0,1,0,0);
    g.strokeStyle=G.wood;g.lineWidth=Math.max(2,P*1.4);g.strokeRect(-rw,-rh,rw*2,rh*2);g.lineWidth=Math.max(1.2,P);g.beginPath();for(let k=-3;k<=3;k++){g.moveTo(-rw,-rh+(k+3)*rh/3);g.lineTo(rw,-rh+(k+3)*rh/3-rh*1.05);g.moveTo(-rw,-rh+(k+3)*rh/3-rh*1.05);g.lineTo(rw,-rh+(k+3)*rh/3)}g.stroke();
    g.strokeStyle=G.leafD;g.lineWidth=Math.max(1.6,P);g.beginPath();g.moveTo(-rw*.6,rh);g.bezierCurveTo(-rw,rh*.3,rw*.3,rh*.4,-rw*.2,-rh*.2);g.bezierCurveTo(-rw*.8,-rh*.5,rw*.6,-rh*.6,rw*.5,-rh);g.stroke();
    for(const [x,y] of [[-.6,.5],[.1,.25],[-.3,-.1],[.5,-.45],[-.1,-.7]])bush(x*rw,y*rh,P*2.2,G.leaf,G.leafL);for(const [x,y] of [[-.3,.1],[.4,-.2],[0,-.62],[-.65,.65]]){pxs(x*rw-P,y*rh-P,P*2,P*2,G.pink);pxs(x*rw,y*rh,P,P,G.sun)}g.restore()}},
  gardenpond:{w:2,d:2,flat:true,name:'Mini Pond',draw:(i,j,w,d,t)=>{const {TW,TH,P}=room;for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++)tile(a,b,(a+b)%2?'#9fe0ff':G.sky,'#4a9ad0',false);
    const [x,y]=iso(i+.5,j+.5),ph=reduced?0:(t/1800)%1;g.strokeStyle='#ffffff';g.globalAlpha=.7*(1-ph);g.lineWidth=P;g.beginPath();g.ellipse(x+TW*.1,y+TH*.1,TW*.1+ph*TW*.12,TH*.08+ph*TH*.08,0,0,7);g.stroke();g.globalAlpha=1;
    ell(x-TW*.12,y+TH*.1,TW*.14,TH*.1,G.leafD);ell(x-TW*.12,y+TH*.07,TW*.12,TH*.08,G.leaf);pxs(x-TW*.1,y+TH*.01,P*2,P*2,G.pink);
    for(const [a,b,r] of [[i-.02,j+.05,.11],[i+w+.02,j+.3,.13],[i+.4,j+d+.02,.12],[i+w-.2,j+d+.03,.1],[i+.1,j+d-.2,.1],[i+w*.5,j-.02,.1]]){const [sx,sy]=iso(a,b);ell(sx,sy+P,TW*r,TH*r*.8,G.stoneD);ell(sx,sy,TW*r,TH*r*.8,G.stone);pxs(sx-P,sy-P,P*2,P,'#ffffff66')}}},
  gardenbench:{w:2,d:1,name:'Garden Bench',draw:(i,j,w,d,t)=>{const {TH,P}=room;aoShadow(i,j,w,d);legs(i,j,w,d,TH*.2,tint(G.wood,-.3));const seat=[i+.02,j+.3,w-.04,d-.34,TH*.1,TH*.2];blk(...seat.slice(0,5),G.woodL,{lift:TH*.2,ao:false});for(let k=1;k<4;k++)onTop(seat,0,1,k/4,k/4+.03,'#00000022');
    const back=[i+.02,j+.04,w-.04,.2,TH*.7,TH*.3];blk(...back.slice(0,5),G.wood,{lift:TH*.3,ao:false});for(let k=0;k<w*3;k++)onL(back,(k+.2)/(w*3),(k+.8)/(w*3),.18,.9,G.woodL);
    const cu=[i+w/2-.3,j+.38,.6,.42,TH*.12,TH*.3];blk(...cu.slice(0,5),G.cream,{lift:TH*.3,ao:false});onTop(cu,.1,.9,.45,.55,'#ffffff');onL(cu,.1,.9,.2,.5,G.pink)}},
  wateringcan:{w:1,d:1,small:true,name:'Watering Can',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,lift=(typeof surfaceAt==='function'?surfaceAt(i,j):0)*TH;up(lift,()=>{const [x,y]=iso(i,j);ell(x,y+P,TW*.16,TH*.12,'#2a103022');cyl(x,y,TW*.13,TH*.1,TH*.34,tint(G.teal,.2),G.teal);
    g.strokeStyle=tint(G.teal,-.2);g.lineWidth=P*1.4;g.beginPath();g.moveTo(x+TW*.1,y-TH*.18);g.lineTo(x+TW*.28,y-TH*.4);g.stroke();ell(x+TW*.29,y-TH*.42,TW*.04,TH*.03,tint(G.teal,.3));
    g.beginPath();g.ellipse(x-TW*.12,y-TH*.2,TW*.07,TH*.2,0,-1.6,1.6);g.stroke();if(!reduced&&!thumbing){const ph=(t/700)%1;g.globalAlpha=1-ph;pxs(x+TW*.32,y-TH*.38+ph*TH*.5,P,P*2,G.sky);g.globalAlpha=1}})}},
  steppingstones:{w:3,d:1,flat:true,name:'Stepping Stones',draw:(i,j,w,d)=>{const {TW,TH,P}=room;for(let k=0;k<w;k++){const [x,y]=iso(i+k+.5,j+.5+(k%2?.12:-.12)),r=.28;ell(x,y+P,TW*r,TH*r*.8,G.stoneD);ell(x,y,TW*r,TH*r*.8,G.stone);ell(x-TW*.05,y-P,TW*r*.5,TH*r*.35,'#ffffff55');pxs(x+TW*.1,y,P*2,P,G.leaf)}}},
  hangbasket:{w:1,d:1,name:'Hanging Basket',draw:(i,j,w,d,t)=>{const [x,y]=iso(i,j),{TH,TW,P}=room;ell(x,y+TH*.08,TW*.2,TH*.16,'#2a103022');pxs(x-P,y-TH*2.1,P*2,TH*2.1,G.wood);pxs(x-P,y-TH*2.1,P,TH*2.1,G.woodL);pxs(x-P*3,y-TH*.1,P*6,P*2,tint(G.wood,-.2));
    pxs(x,y-TH*2.1,TW*.2,P*2,G.wood);const sw=reduced?0:Math.sin(t/1100+i)*P,bx=x+TW*.22+sw,by=y-TH*1.62;g.strokeStyle='#5a3a26';g.lineWidth=P*.7;g.beginPath();g.moveTo(x+TW*.2,y-TH*2.1);g.lineTo(bx-TW*.1,by-TH*.2);g.moveTo(x+TW*.2,y-TH*2.1);g.lineTo(bx+TW*.1,by-TH*.2);g.stroke();
    ell(bx,by,TW*.12,TH*.18,G.terra);ell(bx,by-TH*.12,TW*.12,TH*.07,'#5a3a26');for(let k=0;k<6;k++){const a=k/6*6.28;bush(bx+Math.cos(a)*TW*.09,by-TH*.2+Math.sin(a)*TH*.07,P*2.2,G.leaf,G.leafL);pxs(bx+Math.cos(a)*TW*.1-P,by-TH*.28+Math.sin(a)*TH*.08,P*2,P*2,k%2?G.pink:G.sun)}
    for(let k=0;k<3;k++){pxs(bx-TW*.08+k*TW*.08,by+TH*.06+k%2*P*2,P*2,P*3+k*P,G.leaf);pxs(bx-TW*.08+k*TW*.08,by+TH*.1+k*P*2,P*2,P*2,G.pink)}}},
  gardenlantern:{w:1,d:1,name:'Garden Lantern',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,a=[i+.3,j+.3,.4,.4,TH*.5];blk(...a,G.stone);const b=[i+.22,j+.22,.56,.56,TH*.6,TH*.5];blk(...b.slice(0,5),'#fff0c0',{lift:b[5],ao:false});onL(b,.15,.85,.12,.88,G.sun);onR(b,.15,.85,.12,.88,'#ffd86a');
    const c=[i+.15,j+.15,.7,.7,TH*.16,TH*1.1];blk(...c.slice(0,5),G.stoneD,{lift:c[5],ao:false});const [x,y]=iso(i,j);pxs(x-P,y-TH*1.5,P*2,P*2,G.stone);
    if(!thumbing){const fl=.85+(reduced?0:Math.sin(t/220+i)*.08),gr=g.createRadialGradient(x,y-TH*.8,2,x,y-TH*.8,TW*.5);gr.addColorStop(0,`rgba(255,229,138,${.34*fl})`);gr.addColorStop(1,'rgba(255,229,138,0)');g.fillStyle=gr;g.fillRect(x-TW*.5,y-TH*.8-TW*.5,TW,TW)}}}};
 const cats={plantbox:'plants',trellis:'plants',gardenpond:'plants',gardenbench:'furniture',wateringcan:'plants',steppingstones:'plants',hangbasket:'plants',gardenlantern:'glow'};
 for(const [id,e] of Object.entries(entries)){DECOR[id]=e;FURNI['d_'+id]=e.draw;DEC_CAT[id]=cats[id];BASICS.push([id,e.name]);BASIC_IDS.push(id)}
 if(typeof TALL!=='undefined'&&TALL.add){TALL.add('hangbasket');TALL.add('gardenlantern')}
}
// Café Corner (decor set 3, owner approved the Codex board 2026-10-29: Art-Refs/cafe-corner/ref.png). Free for now, like the other sets.
{const K={esp:'#7a4a32',latte:'#c98a5a',cream:'#fff5fb',wood:'#b8794a',woodL:'#d99a6a',mint:'#bff3d8',blush:'#ffb3dc',slate:'#3a3550',brass:'#ffc93d',brassD:'#c4961a',glass:'#cfeeff',ink:'#5a3a76',glow:'#ffe58a'};
 const lift=(i,j)=>(typeof surfaceAt==='function'?surfaceAt(i,j):0)*room.TH;
 const entries={
  cafecounter:{w:2,d:1,name:'Mini Counter',draw:(i,j,w,d,t)=>{const {TH,P}=room,b=[i+.02,j+.12,w-.04,.76,TH*.7];blk(...b,K.wood);for(let k=0;k<w;k++)onL(b,k/w+.05,(k+1)/w-.05,.14,.84,K.woodL);onL(b,0,1,.9,1,tint(K.wood,-.25));
    const top=[i,j+.06,w,.88,TH*.1,TH*.7];blk(...top.slice(0,5),K.cream,{lift:TH*.7,ao:false});
    const rg=[i+w-.62,j+.3,.4,.34,TH*.24,TH*.8];blk(...rg.slice(0,5),'#8a849e',{lift:TH*.8,ao:false});onL(rg,.15,.85,.3,.7,'#59f0ff');const [bx,by]=ptTop([i+.3,j+.4,.2,.2,TH*.1,TH*.8],.5,.5);ell(bx,by,P*3,P*1.6,K.brass);pxs(bx-P,by-P*3,P*2,P*2,K.brassD)}},
  pastrycase:{w:1,d:1,name:'Pastry Case',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,base=[i+.08,j+.15,.84,.7,TH*.42];blk(...base,K.wood);onL(base,.06,.94,.2,.5,K.woodL);
    const gl=[i+.1,j+.17,.8,.66,TH*.75,TH*.42];up(0,()=>{blk(...gl.slice(0,5),K.glass,{lift:gl[5],ao:false,rim:false})});
    onL(gl,.05,.95,.06,.94,'#e8f8ff66');for(const v of [.4,.7])onL(gl,.05,.95,v,v+.04,'#ffffff');
    for(const [u,v,c] of [[.2,.28,'#d99a4a'],[.5,.28,'#ffb3dc'],[.78,.28,'#c98a5a'],[.3,.62,'#ff9fd8'],[.7,.62,'#ffe58a']]){const [x,y]=ptL(gl,u,v);ell(x,y,P*3,P*1.8,c);pxs(x-P,y-P*1.5,P*2,P,tint(c,.4))}
    onTop(gl,0,1,0,1,'#ffffff55');const [tx,ty]=ptTop(gl,.5,.5);pxs(tx-P,ty-P,P*2,P,K.brass)}},
  chalkboard:{w:1,d:1,wall:true,flat:true,name:'Chalkboard',draw:(i,j,w,d,t)=>{const {TW,TH,P}=room,right=thumbing||j===0,[cx,cy]=right?iso(i,j-.5):iso(i-.5,j),h=(room.wall||TH*4)*.5,rw=TW*.28,rh=TH*.95;
    g.save();g.translate(cx,cy-h);if(!thumbing)g.transform(1,right?.5:-.5,0,1,0,0);g.fillStyle=K.wood;g.fillRect(-rw-P*1.5,-rh-P*1.5,rw*2+P*3,rh*2+P*3);g.fillStyle=K.slate;g.fillRect(-rw,-rh,rw*2,rh*2);
    g.strokeStyle='#f4eee4';g.lineWidth=Math.max(1.2,P*.9);g.lineCap='round';g.beginPath();g.moveTo(-rw*.55,-rh*.4);g.bezierCurveTo(-rw*.9,-rh*.75,-rw*.2,-rh*.75,-rw*.55,-rh*.35);g.moveTo(-rw*.55,-rh*.35);g.bezierCurveTo(-rw*.9,-rh*.75,-rw*.2,-rh*.75,-rw*.55,-rh*.4);g.stroke();
    g.beginPath();g.rect(rw*.1,-rh*.2,rw*.45,rh*.4);g.moveTo(rw*.55,-rh*.05);g.lineTo(rw*.75,-rh*.05);g.lineTo(rw*.75,rh*.1);g.lineTo(rw*.55,rh*.1);g.moveTo(rw*.2,-rh*.35);g.quadraticCurveTo(rw*.1,-rh*.5,rw*.25,-rh*.65);g.moveTo(rw*.4,-rh*.35);g.quadraticCurveTo(rw*.3,-rh*.5,rw*.45,-rh*.65);g.stroke();
    for(const [x,y] of [[-.35,.45],[0,.62],[.4,.5]]){pxs(x*rw-P,y*rh-P,P*2,P*2,'#f4eee4');pxs(x*rw-P*2,y*rh,P*4,P,'#f4eee4')}g.restore()}},
  cafechair:{w:1,d:1,name:'Café Chair',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room;aoShadow(i+.1,j+.1,.8,.8);legs(i+.1,j+.1,.8,.8,TH*.3,tint(K.wood,-.3));const seat=[i+.14,j+.14,.72,.72,TH*.1,TH*.3];blk(...seat.slice(0,5),K.wood,{lift:TH*.3,ao:false});
    const cu=[i+.2,j+.2,.6,.6,TH*.08,TH*.4];blk(...cu.slice(0,5),K.blush,{lift:TH*.4,ao:false});onTop(cu,.15,.85,.4,.6,'#ffffff55');
    const bk=[i+.14,j+.14,.72,.1,TH*.8,TH*.4];blk(...bk.slice(0,5),K.woodL,{lift:TH*.4,ao:false});const [x,y]=ptL(bk,.5,.5);g.strokeStyle=K.wood;g.lineWidth=P;g.beginPath();g.ellipse(x,y,TW*.1,TH*.22,0,0,7);g.stroke()}},
  cafetable:{w:1,d:1,name:'Café Table',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+P,TW*.28,TH*.22,'#2a103022');ell(x,y,TW*.2,TH*.15,tint(K.esp,-.1));pxs(x-P,y-TH*.65,P*2,TH*.65,K.esp);pxs(x-P,y-TH*.65,P,TH*.65,K.latte);
    ell(x,y-TH*.62,TW*.34,TH*.27,tint(K.latte,-.15));ell(x,y-TH*.74,TW*.34,TH*.27,K.cream);ell(x-TW*.08,y-TH*.77,TW*.14,TH*.07,'#ffffff')}},
  espressomach:{w:1,d:1,small:true,name:'Espresso Machine',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room;up(lift(i,j),()=>{const b=[i+.2,j+.25,.6,.5,TH*.5];blk(...b,K.cream);onL(b,.06,.94,.08,.3,K.brass);onL(b,.12,.88,.4,.9,K.mint);const hd=[i+.25,j+.3,.5,.4,TH*.18,TH*.5];blk(...hd.slice(0,5),K.brass,{lift:hd[5],ao:false});
    const [x,y]=ptL(b,.5,.5);pxs(x-P*2,y-P,P*4,P*2,K.esp);pxs(x-P,y+P,P*2,P*3,K.latte);const [tx,ty]=ptTop(hd,.5,.5);pxs(tx-P*2,ty-P,P*4,P,K.brassD);
    if(!reduced&&!thumbing)for(let k=0;k<3;k++){const ph=(t/1000+k*.33)%1;g.globalAlpha=.55*(1-ph);pxs(tx+Math.sin(ph*6+k)*P*2,ty-P*2-ph*TH*.8,P*1.4,P*1.4,'#ffffff')}g.globalAlpha=1})}},
  pendantlamp:{w:1,d:1,name:'Pendant Lamp',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room,[x,y]=iso(i,j);ell(x,y+TH*.1,TW*.3,TH*.25,'#2a103022');ell(x,y,TW*.15,TH*.12,K.esp);pxs(x-P,y-TH*2.3,P*2,TH*2.3,K.esp);
    g.strokeStyle=K.esp;g.lineWidth=P*1.6;g.beginPath();g.moveTo(x,y-TH*2.3);g.quadraticCurveTo(x+TW*.3,y-TH*2.8,x+TW*.34,y-TH*2.1);g.stroke();pxs(x+TW*.34-P/2,y-TH*2.1,P,TH*.15,K.brassD);
    const lx=x+TW*.34,ly=y-TH*1.95;g.fillStyle=K.brass;g.beginPath();g.moveTo(lx-TW*.05,ly-TH*.2);g.lineTo(lx+TW*.05,ly-TH*.2);g.lineTo(lx+TW*.16,ly+TH*.1);g.lineTo(lx-TW*.16,ly+TH*.1);g.closePath();g.fill();g.fillStyle=K.brassD;g.beginPath();g.moveTo(lx+TW*.01,ly-TH*.2);g.lineTo(lx+TW*.05,ly-TH*.2);g.lineTo(lx+TW*.16,ly+TH*.1);g.lineTo(lx+TW*.03,ly+TH*.1);g.closePath();g.fill();ell(lx,ly+TH*.1,TW*.16,TH*.06,K.glow);
    if(!thumbing){const gr=g.createRadialGradient(lx,ly+TH*.3,2,lx,ly+TH*.3,TW*.6);gr.addColorStop(0,'rgba(255,229,138,.38)');gr.addColorStop(1,'rgba(255,229,138,0)');g.fillStyle=gr;g.fillRect(lx-TW*.6,ly-TW*.3,TW*1.2,TW*1.2)}}},
  cookiejar:{w:1,d:1,small:true,name:'Cookie Jar',draw:(i,j,w,d,t)=>{const {TH,TW,P}=room;up(lift(i,j),()=>{const b=[i+.32,j+.32,.36,.36,TH*.4];blk(...b,'#d8f0ff');onL(b,.1,.9,.1,.9,'#ffffff55');for(const [u,v,c] of [[.3,.2,'#c98a5a'],[.7,.22,'#a8693a'],[.5,.5,'#d99a4a'],[.3,.72,'#a8693a'],[.7,.7,'#c98a5a']]){const [x,y]=ptL(b,u,v);ell(x,y,P*2,P*1.4,c);pxs(x,y-P,P,P,'#5a3a26')}
    const lid=[i+.3,j+.3,.4,.4,TH*.1,TH*.4];blk(...lid.slice(0,5),K.wood,{lift:lid[5],ao:false});const [kx,ky]=ptTop(lid,.5,.5);pxs(kx-P,ky-P*2,P*2,P*2,K.woodL)})}}};
 const cats={cafecounter:'furniture',pastrycase:'furniture',chalkboard:'glow',cafechair:'furniture',cafetable:'furniture',espressomach:'tech',pendantlamp:'glow',cookiejar:'fun'};
 for(const [id,e] of Object.entries(entries)){DECOR[id]=e;FURNI['d_'+id]=e.draw;DEC_CAT[id]=cats[id];BASICS.push([id,e.name]);BASIC_IDS.push(id)}
 SURFACES.cafecounter=.8;SURFACES.cafetable=.6;if(typeof TALL!=='undefined'&&TALL.add)TALL.add('pendantlamp');
}
let decCat='furniture',decQ='',decAll=true; // All by default (owner, 2026-10-29: "what happened to all the other furniture"): owned first, then greyed pieces with how to get them
const decCatOf=id=>DEC_CAT[id]||SHOP.find(id)?.item.cat||'fun';
// The build tray (owner plan B4, 2026-10-29): a docked tray under the room, so the room stays visible while you furnish. Left rail of categories
// (the first one is what's already in your room), search, an Owned / All switch, and a grid of thumbnail tiles drawn from each piece's own code.
paintDecor=function(){const list=$('dec-list'),counts={};for(const p of myLayout)counts[p.id]=(counts[p.id]||0)+1;
 const ownedShop=new Set(shopSt.owned),mine=[...ownedShop].filter(id=>DECOR[id]),q=decQ.trim().toLowerCase(),inRoom=decCat==='room'&&!q;
 const shelves=[['room',`In your room${myLayout.length?' ('+myLayout.length+')':''}`],...SHOP.CATS.filter(([k])=>k!=='snacks'||mine.some(id=>decCatOf(id)==='snacks'))];if(!shelves.some(([k])=>k===decCat))decCat='furniture';
 const bar=$('dec-cats');bar.replaceChildren(...shelves.map(([k,n])=>{const b=el('button','',n);b.type='button';b.setAttribute('aria-pressed',String(decCat===k&&!q));b.onclick=()=>{decCat=k;decQ='';$('dec-q').value='';paintDecor();list.scrollTop=0};return b}));
 for(const b of $('dec-filter').children)b.setAttribute('aria-pressed',String((b.dataset.f==='all')===decAll));
 const place=(id,name)=>{placeMode(id);if(DECOR[id].wall)toast(`Click a tile against a back wall to hang the ${name}. Esc cancels.`);else if(DECOR[id].small)toast(`Click a spot or a desk for the ${name}. Esc cancels.`)};
 const tile=({id,name,sub,rar=null,lock=false,go=null})=>{const n=counts[id]||0,box=el('div','dtile'+(lock?' locked':'')+(rar?' rar-'+rar:'')+(!lock&&!BASIC_IDS.includes(id)&&n?' placed':'')),b=el('button','dt-main');b.type='button';
  // a piece you own once is in your room once: clicking it again moves that one (owner, 2026-11-03: "it makes a duplicate"). Free basics place as many times as you like.
  const one=!lock&&!BASIC_IDS.includes(id),out=one&&n>0;
  b.append(thumb(id,44),el('span','dt-name',name),el('small','dt-sub',out?'In your room · click to move':n&&!lock?`${n} placed`:sub));if(n&&!lock&&!one)b.append(el('i','dt-count',String(n)));
  b.title=lock?sub:out?`Move your ${name}`:`Place the ${name}`;b.onclick=lock?(go||(()=>{})):out?()=>pickUpLast(id):()=>place(id,name);box.append(b);
  if(inRoom&&n)box.append(decActs(['Move',()=>pickUpLast(id)],['Put away',()=>putAwayLast(id)]));return box};
 const all=[];const seen=new Set(),add=t=>{if(!seen.has(t.id)&&DECOR[t.id]&&decorOk(t.id)){seen.add(t.id);all.push(t)}};
 for(const [id,name] of BASICS)add({id,name,sub:'Free',cat:decCatOf(id)});
 for(const id of mine){const f=SHOP.find(id);add({id,name:f.name,sub:f.item.arcade?`Arcade · ${f.variant.rarity}`:f.variant.rarity,rar:f.variant.rarity,cat:decCatOf(id)})}
 for(const c of CATALOG)add(unlockedSet.has(c.id)?{id:c.id,name:c.name,sub:`From ${c.from}`,cat:decCatOf(c.id)}:{id:c.id,name:c.name,sub:`Use ${c.from} to unlock`,lock:true,cat:decCatOf(c.id)});
 if(decAll||q){const shown=new Set([...ownedShop].map(id=>SHOP.find(id)?.item.id));for(const e of SHOP.entries(true)){const it=SHOP.BY[e.item];if(!it||e.kind==='extra'||shown.has(e.item)||ownedShop.has(e.id))continue;shown.add(e.item);
  add({id:e.id,name:it.name,sub:it.arcade?'Won at the Arcade claw':'In the shop',lock:true,cat:decCatOf(e.id),go:it.arcade?null:()=>{shopCat=decCatOf(e.id);openShop('shop')}})}}
 let rows=all.filter(t=>q?t.name.toLowerCase().includes(q):inRoom?counts[t.id]:t.cat===decCat);
 if(!decAll&&!q)rows=rows.filter(t=>!t.lock||inRoom);
 rows.sort((a,b)=>(!!a.lock-!!b.lock)||a.name.localeCompare(b.name));
 const empty=el('p','dec-empty',inRoom?'Nothing placed yet. Pick a category and click a piece.':q?`Nothing matches "${decQ.trim()}".`:'Nothing owned here yet. Switch to All, or find more in the shop.');
 const more=el('button','dec-shop','Find more in the shop');more.type='button';more.onclick=()=>{shopCat=decCat==='room'?'furniture':decCat;openShop('shop')};
 list.replaceChildren(...(rows.length?rows.map(tile):[empty]),...(inRoom?[]:[more]));
 list.classList.toggle('room',inRoom);decSteps()};
// Three plain steps under the pieces (owner, 2026-12-11: "the decorate bottom pop up is a little too hard to understand"),
// and while you hold a piece, the one thing to do next.
function decSteps(){const n=$('dec-note');n.className='steps';if(placing){const st=el('span','now');st.append(el('i','','➜'),el('b','',`Click the floor to put down the ${decorName(placing)}.`),' R turns it. Esc cancels.');n.replaceChildren(st);return}
 const step=(k,t)=>{const x=el('span','');x.append(el('i','',String(k)),t);return x};
 n.replaceChildren(step(1,'Pick a piece below'),step(2,'Click the floor to put it down'),step(3,'Click any piece in your room to move, turn or put it away'))}
{const pm=placeMode;placeMode=function(...a){pm(...a);if(decorating&&decMode==='furnish')decSteps()}}
// Walls & Floor and Layouts (owner plan D7, 2026-10-29): colour sets for your room, and 3 saved layouts. Both are kept on this computer.
const HOME_BASE={floor:ROOMS.home.floor,line:ROOMS.home.line,walls:ROOMS.home.walls,trim:ROOMS.home.trim,slab:ROOMS.home.slab};
const ROOM_STYLES=[['pink','Blush Pink',null],['lilac','Lilac Dream',{floor:['#ece4ff','#ddd0f7'],line:'#c4b2ea',walls:['#cdbcf5','#dccfff'],trim:'#8f6fd0',slab:['#8a6ac0','#a98ae0']}],
 ['mint','Mint Garden',{floor:['#e6f8ea','#d4f0dc'],line:'#b4dcc0',walls:['#bfeccc','#d6f6df'],trim:'#4fae7a',slab:['#5a9a74','#7ac49a']}],['sky','Sky Blue',{floor:['#e4f2ff','#d2e8fb'],line:'#b2d2ee',walls:['#bfdcff','#d6e8ff'],trim:'#5a8fd0',slab:['#5a7ab8','#7a9ad8']}],
 ['sun','Sunny Cream',{floor:['#fff4d8','#fbe8bc'],line:'#e8d2a0',walls:['#ffe2a8','#ffeec8'],trim:'#d9a040',slab:['#c28a3a','#e0aa5a']}],['cocoa','Warm Cocoa',{floor:['#ead2b8','#e0c4a6'],line:'#c8a888',walls:['#b8794a','#c88a5a'],trim:'#6b3a1e',slab:['#7a4a2a','#9a6236']}],
 ['night','Midnight',{floor:['#3a3560','#322d56'],line:'#4d4880',walls:['#2c2750','#37315e'],trim:'#8f7fe0',slab:['#241f46','#2e2858']}],['peach','Peach Fizz',{floor:['#ffe8dc','#ffdcca'],line:'#f0c4b0',walls:['#ffc8b0','#ffdac8'],trim:'#e0805a',slab:['#d0704a','#f09a78']}]];
const SLOTS=3;let decMode='furnish',styleId=readLS('blipRoomStyle')||'pink';
const styleOf=id=>(ROOM_STYLES.find(x=>x[0]===id)||ROOM_STYLES[0])[2]||HOME_BASE;
function applyHomeStyle(){Object.assign(ROOMS.home,styleOf(homeOwner?homeOwner.style:styleId))}
const rebuildHome0=rebuildHome;rebuildHome=function(){applyHomeStyle();rebuildHome0()};
const slots=()=>{const a=readLS('blipRoomSlots');return Array.from({length:SLOTS},(_,i)=>Array.isArray(a)&&a[i]&&Array.isArray(a[i].layout)?a[i]:null)};
function styleThumb(st,size=44){const c=document.createElement('canvas');c.width=c.height=size*2;c.style.width=c.style.height=size+'px';const k=c.getContext('2d');k.scale(2,2);const cx=size/2,t=size*.18,B=size*.78,m=size*.5,w=size*.26,
  quad=(pts,col)=>{k.fillStyle=col;k.beginPath();pts.forEach(([x,y],n)=>n?k.lineTo(x,y):k.moveTo(x,y));k.closePath();k.fill()};
 quad([[cx,B],[cx-m*.9,m+.0],[cx,m-size*.14],[cx+m*.9,m]],st.floor[0]);quad([[cx-m*.9,m],[cx,m-size*.14],[cx,m-size*.14-w],[cx-m*.9,m-w]],st.walls[0]);quad([[cx,m-size*.14],[cx+m*.9,m],[cx+m*.9,m-w],[cx,m-size*.14-w]],st.walls[1]);
 quad([[cx-m*.9,m],[cx,B],[cx,B+size*.07],[cx-m*.9,m+size*.07]],st.slab?.[0]||'#9b5f8f');quad([[cx,B],[cx+m*.9,m],[cx+m*.9,m+size*.07],[cx,B+size*.07]],st.slab?.[1]||'#c27aac');
 k.strokeStyle=st.trim;k.lineWidth=1.5;k.beginPath();k.moveTo(cx-m*.9,m-w);k.lineTo(cx,m-size*.14-w);k.lineTo(cx+m*.9,m-w);k.stroke();return c}
function paintExtras(){const list=$('dec-list'),bar=$('dec-cats');
 for(const b of $('dec-mode').children)b.setAttribute('aria-pressed',String(b.dataset.m===decMode));
 if(decMode==='style'){list.replaceChildren(...ROOM_STYLES.map(([id,name])=>{const st=styleOf(id),box=el('div','dtile'+(styleId===id?' on':'')),b=el('button','dt-main');b.type='button';b.append(styleThumb(st),el('span','dt-name',name),el('small','dt-sub',styleId===id?'In use':'Walls & floor'));
   b.onclick=()=>{styleId=id;writeLS('blipRoomStyle',id);rebuildHome();paintExtras();sfx.pop();saveLayout()};box.append(b);return box}));
  $('dec-note').className='';$('dec-note').textContent='Pick a colour set for your walls and floor. Your pieces stay where they are.';return}
 const all=slots();list.replaceChildren(...all.map((sl,k)=>{const box=el('div','dtile slot'+(sl?'':' empty'));const head=el('span','dt-name',`Layout ${k+1}`),sub=el('small','dt-sub',sl?`${sl.layout.length} pieces · ${new Date(sl.at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}`:'Empty');
  const acts=el('span','dec-acts'),btn=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
  const save=()=>{const a=slots();a[k]={at:Date.now(),layout:JSON.parse(JSON.stringify(myLayout))};writeLS('blipRoomSlots',a);toast(`Saved this room as Layout ${k+1}.`);paintExtras()};
  acts.append(btn(sl?'Replace':'Save here',save));
  if(sl){acts.append(btn('Use',()=>{myLayout=JSON.parse(JSON.stringify(sl.layout)).filter(p=>DECOR[p.id]);saveLayout();rebuildHome();sfx.bump();toast(`Switched to Layout ${k+1}.`);paintExtras()}),btn('Clear',()=>{const a=slots();a[k]=null;writeLS('blipRoomSlots',a);paintExtras()}))}
  box.append(head,sub,acts);return box}));
 $('dec-note').className='';$('dec-note').textContent='Save how your room looks now, then switch back any time. Pieces you no longer have are skipped.'}
{const furnish=paintDecor;paintDecor=function(){$('decor').dataset.mode=decMode;for(const b of $('dec-mode').children)b.setAttribute('aria-pressed',String(b.dataset.m===decMode));if(decMode==='furnish')furnish();else paintExtras()}}
for(const b of $('dec-mode').children)b.onclick=()=>{decMode=b.dataset.m;paintDecor();$('dec-list').scrollTop=0};
{const q=$('dec-q');q.oninput=()=>{decQ=q.value;paintDecor();$('dec-list').scrollTop=0};for(const b of $('dec-filter').children)b.onclick=()=>{decAll=b.dataset.f==='all';paintDecor()};$('dec-close').onclick=()=>closePanels()}
// Coins earned elsewhere (focus, songs) show up here.
// ---- Volume (owner, 2026-10-19): sound effects and music & videos, each 0–100%, kept in localStorage. The web players
// (the Club's YouTube / SoundCloud, the Penthouse's YouTube / Vimeo) get it through their postMessage APIs; it's sent
// again every couple of seconds because a player that's still loading ignores it.
function frameVolume(f,kind,v){if(f instanceof HTMLMediaElement){f.volume=Math.max(0,Math.min(1,v));return}const m=kind==='youtube'?{event:'command',func:'setVolume',args:[Math.round(v*100)]}:kind==='vimeo'?{method:'setVolume',value:v}:{method:'setVolume',value:Math.round(v*100)};try{f?.contentWindow?.postMessage(JSON.stringify(m),'*')}catch{}}
function applyVolume(){if(ac)for(const k of ['sfx','music'])OUT[k].gain.value=VOL[k];if(player)frameVolume(player.frame,player.kind,VOL.music);if(vframe)frameVolume(vframe,vframe.item.video.kind,VOL.music)}
setInterval(applyVolume,2000);
for(const k of ['sfx','music']){const r=$('vol-'+k);r.value=Math.round(VOL[k]*100);r.oninput=()=>{VOL[k]=r.value/100;try{localStorage.setItem('blipVol',JSON.stringify(VOL))}catch{}applyVolume();if(k==='sfx')sfx.pop()}}
// Room info (owner, 2026-10-29, audit F): click the room's name for what you can do here (click one to go do it), who's
// here, and a star that adds it to the map's favourites.
function openRoomInfo(){closePanels();const k=roomKey,fav=(readLS('blipFavRooms')||[]).includes(k);$('ri-name').textContent=theme.name;
 $('ri-fav').textContent=fav?'★':'☆';$('ri-fav').classList.toggle('on',fav);$('ri-fav').setAttribute('aria-label',fav?'Remove from favourites':'Add to favourites');$('ri-fav').title=$('ri-fav').getAttribute('aria-label');
 $('ri-sub').textContent=clubhouse?(clubhouse.rights==='owner'?'Your group’s clubhouse. Only the group’s creator decorates.':'Your group’s clubhouse. Everyone in the group can decorate.'):theme.home&&!homeOwner?'Your room. Only people you invite can come in.':homeOwner?`${homeOwner.name}’s room.`:$('room-who').textContent;
 const seen=new Set(),todo=seatList().filter(x=>x.label&&!seen.has(x.label)&&seen.add(x.label));
 $('ri-do').replaceChildren(...(todo.length?todo.map(x=>{const b=document.createElement('button');b.type='button';b.className='nav-room';const n=document.createElement('span');n.textContent=x.label;b.append(n);b.onclick=()=>{closePanels();if(x.then==='station')openStation(x.station);else if(x.then==='arcade')askArcade(x);else goSit(me,x)};return b}):[Object.assign(document.createElement('p'),{className:'ri-none',textContent:theme.home?'Decorate it from the bar.':'Walk around and say hi.'})]));
 {const old=$('ri-rights');old?.remove();if(clubhouse?.owner&&theme.home){const b=document.createElement('button');b.type='button';b.id='ri-rights';b.className='nav-room';b.textContent=clubhouse.rights==='owner'?'Let everyone in the group decorate':'Only I decorate';b.onclick=()=>setClubRights(clubhouse.rights==='owner'?'all':'owner');$('ri-sub').after(b)}}
 const who=[me,...ents.filter(e=>!e.npc&&e.name)];
 $('ri-who').replaceChildren(...who.map(e=>{const b=document.createElement('button');b.type='button';b.className='ri-chip';b.textContent=e.me?'You':e.name;b.title='Open their card';b.onclick=()=>{const [ex,ey]=iso(e.i,e.j);closePanels();showCard(e,ex,ey-room.TW*.8)};return b}));$('roominfo').hidden=false}
$('ri-fav').onclick=()=>{const f=readLS('blipFavRooms')||[],k=roomKey;writeLS('blipFavRooms',f.includes(k)?f.filter(x=>x!==k):f.concat(k));openRoomInfo()};
$('room-name').setAttribute('role','button');$('room-name').tabIndex=0;$('room-name').title='About this room';
$('room-name').onclick=()=>$('roominfo').hidden?openRoomInfo():closePanels();$('room-name').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('room-name').click()}};
{const base=closePanels;closePanels=function(){base();$('roominfo').hidden=true}}
// Pixel icons for the bar (owner, 2026-10-30, playtest build F10; ui guidance: no emoji as icons, they differ per OS).
// 10x10 grids drawn as crisp SVG squares; each button keeps its words and title, so screen readers are unchanged.
{const PAL={k:'#1a1030',y:'#ffd84a',p:'#ff7ac8',c:'#59f0ff',w:'#f2ecff',g:'#7be37b',o:'#ff8f78',l:'#c9b8f0'};
 const ICONS={'btn-map':['...kkk....','..kpppk...','..kpwpk...','..kpppk...','kkkkpkkkkk','kgggkcccck','kggcccccgk','kcccccgggk','kkkkkkkkkk','..........'],
  'btn-rooms':['..kk...kk.','.kppk.kcck','.kppk.kcck','..kk...kk.','.kkkkkkkk.','kppppkccck','kppppkccck','kkkkkkkkkk','..........','..........'],
  'btn-quests':['..kkkkkk..','.kwwwwwwk.','.kwkkkkwk.','.kwwwwwwk.','.kwkkkwwk.','.kwwwwwwk.','.kwkkkkwk.','.kwwwwwwk.','.kkkkkkkk.','..........'],
  'btn-decor':['..........','..kkkkkk..','.kppppppk.','.kpkppkpk.','kkkkkkkkkk','kppppppppk','kppppppppk','kkkkkkkkkk','.k......k.','..........'],
  'btn-shop':['..k....k..','.kyk..kyk.','..kykkyk..','kkkkkkkkkk','kppppyppk.','kkkkykkkkk','.kppypppk.','.kppypppk.','.kppypppk.','.kkkkkkkk.'],
  'btn-style':['....y.....','....y.....','..yyyyy...','....y.....','....y...c.','.......ccc','.p......c.','ppp.......','.p........','..........'],
  'em-wave':['.k.k.k....','kwkwkwk...','kwkwkwk.k.','kwwwwwkkwk','kwwwwwwwk.','kwwwwwwk..','.kwwwwk...','..kwwk....','..kkkk....','..........'],
  'em-dance':['....kk....','...kppk...','....kk....','..kkppkk..','.k.kppk.k.','...kppk...','...k..k...','..k....k..','.k......k.','..........'],
  'em-sit':['.kkkkkk...','.kooook...','.kooook...','.kooook...','.kkkkkkkk.','.koooooook','.kkkkkkkk.','.k.....k..','.k.....k..','..........'],
  'btn-emotes':['.k.k.k....','kwkwkwk...','kwkwkwk.k.','kwwwwwkkwk','kwwwwwwwk.','kwwwwwwk..','.kwwwwk...','..kwwk....','..kkkk....','..........'],
  'btn-music':['....kk....','....kwk...','....kwwk..','....kw.wk.','....kw....','....kw....','.kkkkw....','kcccck....','kcccck....','.kkkk.....'],
  'btn-gif':['..k....k..','...k..k...','.kkkkkkkk.','.kccccwck.','.kcccccck.','.kcccccck.','.kkkkkkkk.','..k....k..','..........','..........'],
  'btn-coffee':['...k.k....','....k.k...','.kkkkkkk..','.kwwwwwkkk','.kwwwwwk.k','.kwwwwwk.k','.kwwwwwkkk','..kwwwwk..','..kkkkkk..','..........'],
  'btn-chat':['..........','.kkkkkkkk.','.kwwwwwwk.','.kwkwkwwk.','.kwwwwwwk.','.kkkwkkkk.','...kk.....','..k.......','..........','..........'],
  'btn-sound':['....k.....','...kk..k..','kkkck.k.k.','kccck..k.k','kccck..k.k','kkkck.k.k.','...kk..k..','....k.....','..........','..........']};
 const svg=rows=>{const NS='http://www.w3.org/2000/svg',el=document.createElementNS(NS,'svg');el.setAttribute('viewBox','0 0 10 10');el.setAttribute('aria-hidden','true');el.setAttribute('class','pix');el.setAttribute('shape-rendering','crispEdges');
  rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='.')return;const q=document.createElementNS(NS,'rect');q.setAttribute('x',x);q.setAttribute('y',y);q.setAttribute('width',1);q.setAttribute('height',1);q.setAttribute('fill',PAL[ch]);el.append(q)}));return el};
 for(const [id,rows] of Object.entries(ICONS)){const b=$(id),e=b?.querySelector('.emo');if(e)e.replaceWith(svg(rows))}}
// The Style panel (playtest build F5): every Plus cosmetic, unlocked for playtesters. A tab per slot, a live preview per
// item; picking one saves it and tells the room.
let styTab='h';
// a Christmas hat shows in Style once the advent calendar gave it to you AND the owner approved its fit on your Blip
// New shop decor only reaches Decorate once the owner approves it on the decor review (play.html?review=decor). Decor that was in the game before reviews began is in base.
function decorOk(id){const f=SHOP.find(id),R=window.BlipDecorReview;if(!f||!R||(R.base||[]).includes(f.item.id))return true;return (R.approved||[]).includes(f.id)}
// The decor review (owner, 2026-12-10: "would be good to also vett decorations in similar way"): every new decoration drawn by the game's own code, Approve or Deny,
// a note for what to change. Saves on this computer as you go; art/tools/decor-review-save.cjs writes the result into blip-decor-review.js.
function openDecorReview(){const KEY='blipDecorReview',R=window.BlipDecorReview||{base:[],approved:[],denied:[],notes:{}};let rev;try{rev=JSON.parse(localStorage.getItem(KEY)||'null')}catch{rev=null}
 if(!rev||rev.version!==1){rev={version:1,cells:{}};for(const id of R.approved||[])rev.cells[id]={s:'ok'};for(const id of R.denied||[])rev.cells[id]={s:'no'};for(const [id,n] of Object.entries(R.notes||{}))(rev.cells[id]||(rev.cells[id]={s:''})).note=n}
 const items=SHOP.entries(true).filter(e=>e.kind!=='extra'&&DECOR[e.id]&&!(R.base||[]).includes(e.item)),cell=id=>rev.cells[id]||(rev.cells[id]={s:''});
 const box=el('div','');box.id='decor-review';const head=el('header',''),count=el('span','dr-count'),todo=el('label','dr-todo'),cb=document.createElement('input');cb.type='checkbox';todo.append(cb,' Show only the ones not decided yet');
 const copy=el('button','','Copy my review'),msg=el('span','dr-msg'),hut=el('a','dr-link','See the Christmas pieces in the hut');copy.type='button';hut.href='?room=hut&review=xmas';
 head.append(el('h1','','Decoration review'),count,todo,hut,copy,msg);
 const help=el('p','dr-help','Each card is one decoration, drawn by the same code as the game. Press Approve to let it into Decorate, or Deny if it needs redrawing, and write what to change in the box. Your choices save on this computer as you go. Tell Claude when you are done.');
 const main=el('main','');box.append(head,help,main);
 const save=()=>{localStorage.setItem(KEY,JSON.stringify(rev));let ok=0,no=0;for(const e of items){const s=rev.cells[e.id]?.s;if(s==='ok')ok++;else if(s==='no')no++}count.textContent=`${ok} approved, ${no} denied, ${items.length-ok-no} left of ${items.length}`};
 const groups=[['Christmas · from the advent calendar',items.filter(e=>SHOP.BY[e.item].xmas)],['New in the shop',items.filter(e=>!SHOP.BY[e.item].xmas)]];
 for(const [title,list] of groups){if(!list.length)continue;main.append(el('h2','',title));const row=el('div','dr-row');main.append(row);
  for(const e of list){const f=SHOP.find(e.id),D=DECOR[e.id],card=el('div','dr-card'),state=el('div','dr-state'),pick=el('div','dr-pick'),ok=el('button','dr-ok','✓ Approve'),no=el('button','dr-no','✕ Deny'),note=document.createElement('textarea');
   ok.type=no.type='button';note.rows=2;note.placeholder='What to change (optional)';note.setAttribute('aria-label','What to change on the '+f.name);note.value=cell(e.id).note||'';
   const where=D.wall?'Hangs on a wall':D.small?'Small · sits on a desk or the floor':`Floor · ${D.w||1}×${D.d||1} tiles`;
   const paint=()=>{const c=cell(e.id);card.dataset.s=c.s;state.textContent=c.s==='ok'?'✓ APPROVED':c.s==='no'?'✕ DENIED':'Not decided';ok.setAttribute('aria-pressed',String(c.s==='ok'));no.setAttribute('aria-pressed',String(c.s==='no'))};
   ok.onclick=()=>{const c=cell(e.id);c.s=c.s==='ok'?'':'ok';save();paint()};no.onclick=()=>{const c=cell(e.id);c.s=c.s==='no'?'':'no';save();paint();if(c.s==='no')note.focus()};note.oninput=()=>{cell(e.id).note=note.value;save()};
   pick.append(ok,no);card.append(el('b','dr-name',f.name),thumb(e.id,120),el('small','dr-sub',`${f.variant.rarity[0].toUpperCase()+f.variant.rarity.slice(1)} · ${where}`),state,pick,note);row.append(card);paint()}}
 cb.onchange=()=>box.classList.toggle('todo',cb.checked);
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(rev));msg.textContent='Copied. Paste it to Claude.'}catch{msg.textContent='Could not copy. Claude can read it from this page.'}};
 document.body.append(box);save()}
// New Style extras work the same way (owner, 2026-12-10: "now let me do the cosmetics"): only approved ones show in Style or can be worn from the advent calendar.
function extraOk(id){const f=SHOP.find(id),R=window.BlipExtrasReview;if(!f||!R||(R.base||[]).includes(f.item.id))return true;return (R.approved||[]).includes(f.id)}
// The cosmetics review (play.html?review=extras): a panel down the left with the room still in view, so "Try it on" shows each effect on your own Blip.
function openExtrasReview(){const KEY='blipExtrasReview',R=window.BlipExtrasReview||{base:[],approved:[],denied:[],notes:{}};let rev;try{rev=JSON.parse(localStorage.getItem(KEY)||'null')}catch{rev=null}
 if(!rev||rev.version!==1){rev={version:1,kind:'extras',cells:{}};for(const id of R.approved||[])rev.cells[id]={s:'ok'};for(const id of R.denied||[])rev.cells[id]={s:'no'};for(const [id,n] of Object.entries(R.notes||{}))(rev.cells[id]||(rev.cells[id]={s:''})).note=n}
 const items=SHOP.ITEMS.filter(it=>it.kind==='extra'&&it.slot&&FX_SLOTS[it.slot]&&!(R.base||[]).includes(it.id)).map(it=>SHOP.find(it.id)),cell=id=>rev.cells[id]||(rev.cells[id]={s:''}),slots=items.map(f=>f.item.slot);
 const HOW={bub:['Chat bubble','Try it on and your Blip says something.'],bump:['Bump effect','Plays when you bump someone.'],ent:['Entrance','Plays when you arrive in a room.'],wrap:['Gift effect','Plays when you send a gift.'],trail:['Trail','Click around the room to walk and see it.'],line:['Outline','Glows around your Blip.'],over:['Over your head','Floats above your Blip.'],face:['On your face','Sits on your Blip. Check it on each Blip you use.'],puff:['Breath','Puffs out in front of your Blip every few seconds.']};
 const box=el('div','side');box.id='decor-review';const head=el('header',''),count=el('span','dr-count'),todo=el('label','dr-todo'),cb=document.createElement('input');cb.type='checkbox';todo.append(cb,' Only the ones not decided yet');
 const copy=el('button','','Copy my review'),off=el('button','','Take it off'),msg=el('span','dr-msg');copy.type=off.type='button';
 head.append(el('h1','','Cosmetics review'),count,todo,off,copy,msg);
 const help=el('p','dr-help','Press Try it on to see a cosmetic on your Blip in the room. Then Approve it for Style, or Deny it and write what to change. Your choices save on this computer as you go. Tell Claude when you are done.');
 const main=el('main','');box.append(head,help,main);const paints=[];let wearing=null;
 const save=()=>{localStorage.setItem(KEY,JSON.stringify(rev));let ok=0,no=0;for(const f of items){const s=rev.cells[f.id]?.s;if(s==='ok')ok++;else if(s==='no')no++}count.textContent=`${ok} approved, ${no} denied, ${items.length-ok-no} left of ${items.length}`};
 const strip=()=>{for(const sl of slots)setFx(sl,false);wearing=null};
 off.onclick=()=>{strip();paints.forEach(f=>f())};
 const row=el('div','dr-row');main.append(row);
 for(const f of items){const sl=f.item.slot,grp=FX_GROUP[sl]||(sl==='icicle'?'name':''),how=HOW[grp]||['Name tag','Frosts the name over your Blip.'],card=el('div','dr-card'),state=el('div','dr-state'),pick=el('div','dr-pick'),ok=el('button','dr-ok','✓ Approve'),no=el('button','dr-no','✕ Deny'),tr=el('button','dr-try','Try it on'),note=document.createElement('textarea');
  ok.type=no.type=tr.type='button';note.rows=2;note.placeholder='What to change (optional)';note.setAttribute('aria-label','What to change on the '+f.name);note.value=cell(f.id).note||'';
  const paint=()=>{const c=cell(f.id);card.dataset.s=c.s;card.classList.toggle('wearing',wearing===sl);tr.textContent=wearing===sl?'Wearing it · try again':'Try it on';state.textContent=c.s==='ok'?'✓ APPROVED':c.s==='no'?'✕ DENIED':'Not decided';ok.setAttribute('aria-pressed',String(c.s==='ok'));no.setAttribute('aria-pressed',String(c.s==='no'))};
  tr.onclick=()=>{strip();setFx(sl,true);wearing=sl;sfx.pop();
   if(grp==='bub')say(me,'Merry Christmas, everyone!');else if(grp==='bump')xmasBurst(me,bumpKind()||'snow');else if(grp==='wrap')xmasBurst(me,'mint',24);else if(grp==='trail')toast('Click around the room to walk and see the trail.');
   paints.forEach(p=>p())};
  ok.onclick=()=>{const c=cell(f.id);c.s=c.s==='ok'?'':'ok';save();paint()};no.onclick=()=>{const c=cell(f.id);c.s=c.s==='no'?'':'no';save();paint();if(c.s==='no')note.focus()};note.oninput=()=>{cell(f.id).note=note.value;save()};
  const r=f.variant.rarity;pick.append(ok,no);card.append(el('b','dr-name',f.name),thumb(f.id,48),el('small','dr-sub',`${r[0].toUpperCase()+r.slice(1)} · ${how[0]}`),el('small','dr-sub',how[1]),tr,state,pick,note);row.append(card);paints.push(paint);paint()}
 cb.onchange=()=>box.classList.toggle('todo',cb.checked);
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(rev));msg.textContent='Copied. Paste it to Claude.'}catch{msg.textContent='Could not copy. Claude can read it from this page.'}};
 strip();document.body.append(box);save();reviewSide=box.offsetWidth+10;layoutRoom()}
function xmasHatReady(id){const won=(()=>{try{return Object.values(JSON.parse(localStorage.getItem('blipAdvent')||'null')?.opened||{}).some(p=>p?.id===({santa:'santahat.red',antlers:'antlers.reindeer',snowcrown:'snowcrown.ice'})[id])}catch{return false}})();return won&&!!window.BlipHatFit?.approved?.[me.look||'blip']?.includes(id)}
function paintStyle(tabs=$('st-tabs'),grid=$('st-grid')){tabs.replaceChildren(...BlipStyle.SLOTS.map(sl=>{const b=document.createElement('button');b.type='button';b.role='tab';b.textContent=sl.label;b.setAttribute('aria-selected',String(sl.key===styTab));b.onclick=()=>{styTab=sl.key;paintStyle(tabs,grid)};return b}));
 const sl=BlipStyle.SLOTS.find(x=>x.key===styTab),t=performance.now();grid.dataset.slot=styTab;
 grid.replaceChildren(...Object.entries(sl.set).filter(([id,it])=>!it.xmas||xmasHatReady(id)).map(([id,it])=>{const b=document.createElement('button');b.type='button';b.className='st-tile'+(mySty[styTab]===id?' on':'');b.setAttribute('aria-pressed',String(mySty[styTab]===id));b.title=it.name;
  const c=document.createElement('canvas');c.width=72;c.height=56;const x=c.getContext('2d');x.imageSmoothingEnabled=false;stylePreview(x,styTab,id,it,t);const n=document.createElement('span');n.textContent=it.name;b.append(c,n);
  b.onclick=()=>{mySty=BlipStyle.save({...mySty,[styTab]:id});lastTracked='';paintStyle(tabs,grid);earn('stylist');if(styTab==='d')emote(me,'dance');else if(styTab==='h'||styTab==='n')burstAt?.(me,'sparkle');else if(styTab==='b')say(me,'new look (8)')};return b}))}
function stylePreview(x,slot,id,it,t){const spr=sprite(myLook,slot==='h'?id:null),P=2,w=30*P,h=Math.round(w*ASPECT);
 if(slot==='h'||slot==='d'){x.drawImage(spr,36-w/2,56-h,w,h);if(slot==='h'&&id!=='none'){const A=BlipFit.hat(art,myLook,id);BlipStyle.drawHat(x,id,36+(A.cx-15)*P,56-h+A.top*P,P,t,A.grow)}if(slot==='d'){x.fillStyle='#ffe58a';x.font='700 10px -apple-system,system-ui,sans-serif';x.textAlign='center';x.fillText({bounce:'↕',spin:'⟲',wiggle:'≈',robot:'▚',float:'☁'}[id]||'',62,14)}return}
 if(slot==='b'){const bs=it;x.fillStyle=bs.ink;x.fillRect(5,13,62,26);x.fillStyle=bs.fill;x.fillRect(6,14,60,24);x.fillStyle=bs.edge;x.fillRect(6,36,60,2);x.fillStyle=bs.text;x.font=`11px ${bs.mono?'Menlo,monospace':'-apple-system,system-ui,sans-serif'}`;x.fillText('hiii!',14,30);return}
 if(slot==='n'){x.fillStyle='#2a1246';x.fillRect(8,18,56,20);x.font='700 12px -apple-system,system-ui,sans-serif';x.textAlign='center';x.fillStyle=BlipStyle.nameColour(id,'#7ff6ff',t);if(id==='glow'||id==='gold'){x.shadowColor=id==='gold'?'#ffc93d':'#59f0ff';x.shadowBlur=6}x.fillText('You',36,32);return}
 if(slot==='l'){x.fillStyle='#120a24';x.fillRect(0,0,72,56);it.cols.forEach((c,k)=>{x.fillStyle=c;x.globalAlpha=.85;if(it.shape==='laser'||it.shape==='hall'||it.shape==='rave'){x.fillRect(8+k*24,0,2,56)}else if(it.shape==='heart'){x.font='14px system-ui';x.fillText('♥',10+k*20,22+k*10)}else x.fillRect(6+k*22,30,16,16)});x.globalAlpha=1;return}
 if(slot==='k'){x.fillStyle=it.deck;x.fillRect(8,22,56,24);x.fillStyle=it.trim;x.fillRect(8,22,56,3);x.fillStyle='#000';x.beginPath();x.arc(24,34,7,0,7);x.arc(48,34,7,0,7);x.fill();x.fillStyle=it.trim;x.fillRect(23,33,2,2);x.fillRect(47,33,2,2);return}
 if(slot==='p'){const col={kit:['#1e1640','#5a4a92'],cassette:['#3a2a1e','#ffc93d'],vinyl:['#111','#ff5fd2'],neon:['#0a1a2a','#59f0ff'],sunset:['#5a1d3a','#ff8f78']}[id];x.fillStyle=col[1];x.fillRect(4,20,64,18);x.fillStyle=col[0];x.fillRect(6,22,60,14);x.fillStyle=col[1];x.fillRect(10,26,3,6);x.fillRect(15,24,3,8);x.fillRect(20,28,3,4);return}
 if(slot==='f'){x.fillStyle=it.b;x.fillRect(10,4,52,48);x.fillStyle=it.a;x.fillRect(12,6,48,2);x.fillRect(12,48,48,2);x.fillRect(12,6,2,44);x.fillRect(58,6,2,44);if(it.stars){x.fillStyle='#fff';for(const [a,b] of [[20,14],[44,20],[30,38],[50,40]])x.fillRect(a,b,1,1)}x.drawImage(sprite(myLook),24,16,24,20)}}
// Style lives in the Locker now (owner, 2026-10-31: shop, Style, Extras, capsules and trades "feel disconnected"); this button opens it there.
$('btn-style').onclick=()=>{if(!$('shop').hidden&&shopTab==='locker'&&lockSub==='wear'){closePanels();return}lockSub='wear';openShop('locker');$('btn-style').setAttribute('aria-expanded','true')};
{const base=closePanels;closePanels=function(){base();$('style').hidden=true;$('btn-style').setAttribute('aria-expanded','false')}}
$('cp-head').onclick=()=>{peekOpen=!(peekOpen??true);if(peekOpen)peekNew=0;writeLS('blipChatPeek',peekOpen);paintPeek(false)};
$('btn-chat').onclick=()=>{if(!$('chatlog').hidden){closePanels();return}closePanels();paintChat();$('chatlog').hidden=false;$('btn-chat').setAttribute('aria-expanded','true')};
{const base=closePanels;closePanels=function(){base();$('chatlog').hidden=true;$('btn-chat').setAttribute('aria-expanded','false')}}
$('cl-close').onclick=()=>closePanels(); /* U3: the log's own close button */
$('btn-sound').onclick=()=>{if(!$('soundp').hidden){closePanels();return}closePanels();$('soundp').hidden=false;$('btn-sound').setAttribute('aria-expanded','true')};
{const base=closePanels;closePanels=function(){base();$('soundp').hidden=true;$('btn-sound').setAttribute('aria-expanded','false')}}
{const base=placeHud;placeHud=function(){base();const n=$('nav'),s=$('soundp');s.style.left=n.style.left;s.style.bottom=n.style.bottom}}
// Someone here is on an older Blip (main.cjs versionCheck): you may not see each other properly.
window.worldWin?.space?.onEvent?.(v=>{if(v?.event==='old-blip'&&Array.isArray(v.names)&&v.names.length){const n=v.names.map(x=>String(x).slice(0,30));toast(`${n.join(', ')} ${n.length>1?'are':'is'} on an older Blip, so you might not see each other. Ask them to update Blip.`)}});
// Blip's egg asked her to come home: leave the way the Leave button does
window.worldWin?.space?.onEvent?.(v=>{if(v?.event==='leave-now'&&state==='room')leaveStart()});
window.worldWin?.space?.onEvent?.(v=>{if(v?.event==='quests'){questSt=v;if(!$('quests').hidden)paintQuestBoard();return}if(v?.event==='quest-done'){if(Number.isFinite(+v.total)){shopSt.coins=+v.total;paintCoins()}questPop(v);return}if(v?.event==='coins'){shopSt.coins=+v.coins;paintCoins();if(v.kind==='focus'&&focusCoins(v.added))return;toast(`+${v.added} coins${v.kind==='focus'?' for focusing':v.kind==='song'?' for sharing a song':''}.`)}});
if(window.blipWorldPreview)blipWorldPreview.shop=fakeW; // browser preview only
refreshShop().then(()=>{if(theme.home)rebuildHome()});rebuildHome();
// Docked panels (owner, 2026-10-29, audit B): the room's menus (Rooms, drinks, music, big screen, sound, the Study's timers)
// open in one place, top right inside the room, as tall as the space above the bar allows, so the bar and the middle of the room stay clear.
const DOCKED=['nav','menu','queue','gifq','soundp','study-pick','chatlog','roominfo','style','quests'];
/* U2 room dock (approved 2026-12-09, option B, Design/ui/u2-dock-b.png and u2-dock-music.png): each room's panel is a menu
   board dressed for its room. Café: wood frame, awning, a row per drink with its picture, a dotted leader and a round mark.
   Club: violet frame, row of bulbs, wide. Study: dark wood, shelf of books. Every dock gets a close button. Art cut from
   the approved stills by art/tools/dock-art.py. */
{const close=(id,before)=>{const el=$(id);if(!el||el.querySelector('.dock-x'))return;const x=document.createElement('button');x.type='button';x.className='dock-x';x.setAttribute('aria-label','Close');x.textContent='×';x.onclick=()=>closePanels();const at=before?el.querySelector(before):null;if(at)at.after(x);else el.prepend(x)};
 close('menu','b');close('queue','#q-listen');close('study-pick','b');
 const ICON={latte:0,matcha:1,cocoa:2,boba:3};const base=paintMenu;paintMenu=function(){base();const list=$('menu-list'),m=menuOf();$('menu').dataset.kind=theme.bar?'bar':'cafe';
  [...list.children].forEach((b,i)=>{const k=Object.keys(m)[i];b.classList.add('dock-row');if(k in ICON&&!theme.bar){const ic=document.createElement('i');ic.className='dock-drink';ic.style.backgroundPositionX=(-ICON[k]*44)+'px';b.prepend(ic)}const lead=document.createElement('em');lead.className='dock-lead';lead.setAttribute('aria-hidden','true');const mk=document.createElement('i');mk.className='dock-mark';mk.setAttribute('aria-hidden','true');b.append(lead,mk)})}}
{const base=placeHud;placeHud=function(){base();{const b=$('bar');b.classList.remove('tight','two');if(b.offsetHeight>86){ /* U1 tiles are 58 px tall (2026-12-09) */b.classList.add('two');const row=[...b.children].filter(e=>e.id!=='say'&&e.offsetWidth).reduce((a,e)=>a+e.offsetWidth+4,0)+60;b.style.maxWidth=Math.min(parseFloat(b.style.maxWidth)||1e4,Math.max(row,440))+'px';if(b.offsetHeight>150)b.classList.add('tight')}b.style.top=(hole.bot-8-Math.max(42,b.offsetHeight))+'px';placeFbar(b,hole.cx,hole.right);placePeek(b);placeDaily(b,hole.right)} /* bar audit A (owner, 2026-11-03): the words never drop. Too narrow for one row: the Say box takes its own row under the buttons; narrower still, the tiles pack tighter */
 {const t=$('hud-tools');if(t)Object.assign(t.style,{right:(W-hole.right+14)+'px',top:(hole.top+12)+'px'})} /* full screen, volume and Exit world: one strip, top right */
 const top=hole.top+58,bar=$('bar'),barTop=bar.offsetTop||hole.bot-60,maxH=Math.max(160,barTop-top-14);
 for(const id of DOCKED){const el=$(id);if(!el)continue;el.classList.add('dock');Object.assign(el.style,{left:'',bottom:'',transform:'',right:(W-hole.right+14)+'px',top:top+'px',maxHeight:maxH+'px'})}Object.assign($('vote').style,{right:'',left:(hole.left+14)+'px',top:(hole.top+84)+'px'}) /* the skip vote moves left, under the now-playing pill */;$('np').style.maxWidth=Math.max(180,hole.right-hole.left-310)+'px';const t=$('toast');t.style.top='';t.style.bottom=(H-barTop+16)+'px';t.style.maxWidth=(hole.right-hole.left-40)+'px' /* notes sit just above the bar, clear of the dock */}}
// Bass rings, spectrum edge lights and overhead washes reuse the existing audio analyser and render loop.
{const ceiling=drawClubCeiling;drawClubCeiling=function(t){ceiling(t);const {TW,TH,P}=room,s=clubSig,pc=clubCols(),energy=reduced?.12:clamp(s.beat*.65+(s.levels[1]||0)*.5);
 g.save();for(const [i,j,c] of [[2,1,pc[1]],[8,1,pc[0]]]){const [x,y]=iso(i,j);g.globalAlpha=.1+energy*.35;g.strokeStyle=c;g.lineWidth=P*2;g.beginPath();g.ellipse(x,y-TH*1.2,TW*(.22+energy*.16),TH*(.2+energy*.1),0,0,Math.PI*2);g.stroke()}
 for(let k=0;k<12;k++){const lv=reduced?.15:clamp(s.levels[k%16]||0),a=corner(k*10/12,9.8),b=corner((k+1)*10/12,9.8);g.globalAlpha=.2+lv*.65;g.strokeStyle=k%2?pc[0]:pc[1];g.lineWidth=P*2;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()}
 for(const [i,c] of [[2,pc[1]],[7,pc[0]]]){const [x,y]=iso(i,5);g.globalAlpha=.04+energy*.1;g.fillStyle=c;g.beginPath();g.moveTo(x,y-TH*6);g.lineTo(x-TW*(.5+energy),y);g.lineTo(x+TW*(.5+energy),y);g.closePath();g.fill()}g.restore()}}
// ---- The Club, redesigned around the sound and the DJ (owner, 2026-10-31: "a bit of a redesign with focus more on the audio
// reactive aspect and dj"). Every kick sends a ripple across the floor from the booth, a new song or a sudden surge in loudness
// is a "drop" (a burst of light and rings, at most once every 9 seconds, none with reduced motion), the DJ stands in a spotlight
// over decks that draw the live waveform, and the LED wall draws it too. All of it reads the same signal the room already had.
const clubFx={ripples:[],prev:0,lastDrop:-1e9,dropAt:-1e9,avg:0,song:'',frameAt:-1};
const CLUB_SRC=[4.5,1.4]; // where the ripples start: just in front of the booth
function clubFxStep(now){if(clubFx.frameAt===now)return;clubFx.frameAt=now;const sg=clubSig,E=sg.energy||0;
 const ripple=()=>clubFx.ripples.push({t:now,p:Math.min(1,.45+((sg.levels[0]||0)+(sg.levels[1]||0))*.4)});
 if(beatTrack.locked(now)){const bi=Math.floor(beatTrack.beat(now+clubLead));if(clubFx.beatI!==bi){if(clubFx.beatI!=null&&!reduced)ripple();clubFx.beatI=bi}}   // locked: one wave on every beat, on time
 else{clubFx.beatI=null;if(sg.beat>.7&&clubFx.prev<=.7)ripple()}                                                                                          // otherwise: a wave on each kick as it is heard
 clubFx.prev=sg.beat;
 while(clubFx.ripples.length&&now-clubFx.ripples[0].t>1700)clubFx.ripples.shift();clubFx.avg+=(E-clubFx.avg)*.012;
 const id=club.cur?.id||'',fresh=!!id&&id!==clubFx.song;if(id)clubFx.song=id;
 if(!reduced&&now-clubFx.lastDrop>9000&&(fresh&&now-clubFx.lastDrop>3000||(E>clubFx.avg*1.55+.22&&sg.beat>.8))){clubFx.lastDrop=now;clubFx.dropAt=now}}
const dropK=now=>reduced?0:Math.max(0,1-(now-clubFx.dropAt)/1000);
FURNI.dancefloor=(i,j,w,d,t)=>{const now=performance.now();clubFxStep(now);const sg=clubSig,C=clubCols(),b=Math.floor(clubBeat(now)),dk=dropK(now);
 for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++){let rp=0;const dist=Math.hypot(a-CLUB_SRC[0],c-CLUB_SRC[1]);
  for(const R of clubFx.ripples){const age=(now-R.t)/1000;rp+=Math.max(0,1-Math.abs(dist-age*6.5)/1.15)*Math.max(0,1-age/1.7)*R.p}
  const ft=BlipClubBeat.floorTile(a,c,{i,j,w,d},sg.levels,rp,dk);g.globalAlpha=ft.alpha;tile(a,c,C[clubIdx(a,c,b)],'#120a2a',false);
  if(rp>.25||dk>.2){g.globalAlpha=clamp(rp*.35+dk*.45);tile(a,c,'#ffffff',null,false)}}
 g.globalAlpha=1;g.strokeStyle='#ffffff33';g.lineWidth=room.P;for(let a=i;a<i+w;a++)for(let c=j;c<j+d;c++){const [x,y]=iso(a,c);g.beginPath();g.moveTo(x-room.TW*.38,y);g.lineTo(x,y-room.TH*.38);g.lineTo(x+room.TW*.38,y);g.stroke()}
 // the treble: sparkles that drift above the floor and brighten with the top bands
 const hi=((sg.levels[11]||0)+(sg.levels[13]||0)+(sg.levels[15]||0))/3;for(let k=0;k<8;k++){const u=t/1800+k*.8,[x,y]=iso(i+((k*1.9+Math.sin(u))%w+w)%w-.5,j+((k*2.7+Math.cos(u*1.2))%d+d)%d-.5);g.globalAlpha=clamp(.12+hi*.9)*(.5+.5*Math.sin(u*3));pxs(Math.round(x/room.P)*room.P,Math.round((y-room.TH*(.6+hi))/room.P)*room.P,room.P,room.P,'#ffffff')}g.globalAlpha=1};
{const djb=FURNI.djbooth;FURNI.djbooth=(i,j,w,d,t)=>{djb(i,j,w,d,t);const now=performance.now(),{TH,TW,P}=room,sg=clubSig,h=TH*.9;
  // a spotlight on the DJ that swells with the kick, and a drop ring around the booth
  if(club.cur&&!clubScreens){const [cx,cy]=iso(i+w/2-.5,j+.5),k=.07+sg.beat*.16+dropK(now)*.25;g.save();g.fillStyle='#ffffff';g.globalAlpha=k;g.beginPath();g.moveTo(cx-P*2,cy-TH*6.5);g.lineTo(cx+P*2,cy-TH*6.5);g.lineTo(cx+TW*1.6,cy+TH*.4);g.lineTo(cx-TW*1.6,cy+TH*.4);g.closePath();g.fill();g.restore()}
  // the decks' screen: the live waveform along the front of the booth
  const A=corner(i+.15,j+1),B=corner(i+w-.15,j+1),wv=sg.wave,n=Math.min(48,wv.length);g.save();g.strokeStyle='#59f0ff';g.lineWidth=P;g.shadowColor='#59f0ff';g.shadowBlur=6;g.beginPath();
  for(let q=0;q<n;q++){const u=q/(n-1),x=A[0]+(B[0]-A[0])*u,y=A[1]+(B[1]-A[1])*u-h*.5+(reduced?0:(wv[Math.floor(q*wv.length/n)]||0)*TH*.55);q?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();g.restore();
  const dk=dropK(now);if(dk>0){const [cx,cy]=iso(i+w/2-.5,j+1);g.save();g.strokeStyle='#ffffff';g.lineWidth=P*2;g.globalAlpha=dk*.8;g.beginPath();g.ellipse(cx,cy,TW*(1+(1-dk)*3),TH*(1+(1-dk)*3),0,0,7);g.stroke();g.restore()}}}
{const wall=drawClubWall;drawClubWall=function(wp,t){wall(wp,t);const {P,wall:H}=room,sg=clubSig,now=performance.now(),wv=sg.wave;
  // the wave across the LED wall, and a white wash on a drop
  g.save();g.strokeStyle='#ffffff';g.lineWidth=P;g.globalAlpha=.85;g.beginPath();for(let k=0;k<64;k++){const u=.235+.53*k/63,[x,y]=wp(u,H*.5-(reduced?0:(wv[Math.floor(k*wv.length/64)]||0)*H*.16));k?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
  const dk=dropK(now);if(dk>0){g.globalAlpha=dk*.3;g.fillStyle='#ffffff';const a=wp(.21,H*.25),b2=wp(.79,H*.25),c2=wp(.79,H*.93),d2=wp(.21,H*.93);g.beginPath();g.moveTo(...a);g.lineTo(...b2);g.lineTo(...c2);g.lineTo(...d2);g.closePath();g.fill()}g.restore()}}
// Floor patterns for the Club (which tile gets which colour): checker, rings out from the booth, stripes across, a cross.
let clubPat='checker';
const clubIdx=(a,c,b)=>clubPat==='rings'?(Math.round(Math.hypot(a-5.5,c-3.5)*1.6)+b)%5:clubPat==='stripes'?(c+b)%5:clubPat==='cross'?((a<5?0:2)+(c<5?0:1)+b)%5:(a*3+c*5+b)%5;
// Browser preview only: ?clubstyle=1..7 tries a palette and floor pattern in the real room, so colour ideas can be compared in place.
if(!window.worldWin&&q.get('clubstyle')){const S={
 1:{n:'Neon Magenta (today)',pat:'checker'},
 2:{n:'Acid Green',pat:'rings',floor:['#08140f','#0b1a13'],line:'#14402a',walls:['#0a1a14','#0e2a1f'],trim:'#9dff4a',pal:['#9dff4a','#59f0ff','#e8ff6a','#2fe08a','#0fa070']},
 3:{n:'Sunset Disco',pat:'stripes',floor:['#2e1a2a','#35202f'],line:'#5a3248',walls:['#3a1a3e','#4a2248'],trim:'#ff8f78',pal:['#ff8f78','#ffc93d','#ff5a8a','#ff9f5a','#ffd0a0']},
 4:{n:'Ice Club',pat:'cross',floor:['#16264a','#1a2c54'],line:'#2e4a82',walls:['#142a4a','#1a3560'],trim:'#59f0ff',pal:['#59f0ff','#bfe6ff','#8fa8ff','#e8f6ff','#4a7aff']},
 5:{n:'Vaporwave',pat:'rings',floor:['#2a1a4a','#321f58'],line:'#5a3a8a',walls:['#3a2060','#4a2a78'],trim:'#ffb3e2',pal:['#ffb3e2','#8ff0e0','#c9a8ff','#ffe0f4','#7ad0ff']},
 6:{n:'Gold & Wine',pat:'checker',floor:['#1e1210','#26160f'],line:'#4a2a1a',walls:['#2a0e14','#3a1420'],trim:'#ffc93d',pal:['#ffc93d','#b02a4a','#ff9f5a','#7a1d3a','#fff0a8']},
 7:{n:'Mono + Red',pat:'cross',floor:['#101014','#16161c'],line:'#2a2a34',walls:['#121218','#1c1c24'],trim:'#ff2d55',pal:['#f2ecff','#ff2d55','#8a8aa0','#ffffff','#4a4a5a']}}[+q.get('clubstyle')];
 if(S){clubPat=S.pat;if(S.pal){const base=clubCols;clubCols=()=>S.pal}Object.assign(ROOMS.club,S.floor?{floor:S.floor,line:S.line,walls:S.walls,trim:S.trim}:{});window.clubStyleName=S.n}}
// Wall textures and whole-room floor patterns for the Club (owner, 2026-10-31: "love black floor, show more floor pattern and wall
// texture, i dont like the current wall reactive design"). Only reachable in the browser preview for now (?black=1&floor=&wall=).
// Milkdrop wall screens (owner, 2026-11-07: "remove all the paneling and lights, just the dance floor, and long screens on the walls ... milkdrop", then "make it the Club's
// real default"). One Milkdrop frame (the sandboxed Butterchurn page, fed the Club's own signal: the real system audio when Blip may listen) is drawn small and chunky on a shared
// canvas, then laid on both back walls with the wall's own slant, so one renderer feeds both screens. Everyone shows the same preset at the same moment (ClubSync.screenPreset).
// Nothing is rendered unless a Club song is playing here and the window is visible; if Milkdrop cannot run (reduced motion, no WebGL, an error) the screens show the spectrum instead.
const scr={cv:null,cx:null,t:-1,W:480,H:150,slot:-1,id:''};
function screenBars(cx,W,H,sg,t){const pc=clubCols();cx.fillStyle='#07040f';cx.fillRect(0,0,W,H);const n=32,bw=W/n;
 for(let k=0;k<n;k++){const u=k/(n-1)*(sg.levels.length-1),i0=Math.floor(u),lv=clamp(.04+((sg.levels[i0]||0)*(1-(u-i0))+(sg.levels[Math.min(sg.levels.length-1,i0+1)]||0)*(u-i0))*1.1),hh=Math.max(2,Math.round(lv*H*.9/4)*4);
  cx.fillStyle=pc[k%3];cx.fillRect(Math.round(k*bw)+1,H-hh,Math.max(2,Math.round(bw)-2),hh)}}
function screenFrame(W,H,t){const cx=scr.cx,sg=clubSig,R={x:0,y:0,w:W,h:H},now=performance.now();
 if(!club.cur||!club.listen||document.hidden){screenBars(cx,W,H,sg,t);return}                       // standby: no Milkdrop work at all
 BlipViz.milkdrop.hold(true);const info=BlipViz.milkdrop.info();
 if(info.state==='ready'&&info.names.length&&(scr.slot!==ClubSync.screenSlot(now-club.start)||scr.id!==club.cur.id)){scr.slot=ClubSync.screenSlot(now-club.start);scr.id=club.cur.id;BlipViz.milkdrop.select(info.names[ClubSync.screenPreset(scr.id,scr.slot,info.names.length)],true)}
 BlipViz.draw('milkdrop-presets',cx,R,t,sg);                                                             // (also starts Milkdrop the first time)
 if(BlipViz.milkdrop.info().state!=='ready')screenBars(cx,W,H,sg,t)}                                     // loading, reduced motion or an error: never text on a wall
// a small spectrum strip along the bottom of each screen
function screenStrip(cx,W,H,sg){if(!club.cur)return;const pc=clubCols(),n=40,bw=W/n;for(let k=0;k<n;k++){const s=Math.abs(k/(n-1)-.5)*2,lv=sg.levels[Math.min(sg.levels.length-1,Math.floor(s*sg.levels.length))]||0,hh=Math.max(2,Math.round(lv*H*.2/2)*2);cx.fillStyle=pc[k%pc.length];cx.globalAlpha=.85;cx.fillRect(Math.round(k*bw)+1,H-hh,Math.max(2,Math.round(bw)-2),hh)}cx.globalAlpha=1}
function clubScreenWall(p,t,left){const {wall}=room,a0=.06,a1=.94,h0=wall*.16,h1=wall*.9;
 const A=p(a0,h1),B=p(a1,h1),D=p(a0,h0),C=p(a1,h0),len=Math.hypot(B[0]-A[0],B[1]-A[1]),hgt=Math.hypot(D[0]-A[0],D[1]-A[1]);
 if(!scr.cv){scr.cv=document.createElement('canvas');scr.cx=scr.cv.getContext('2d');globalThis.BlipVizNoLabel=true}   // the preset's name is not drawn on a wall
 const W=scr.W,H=Math.max(64,Math.min(240,Math.round(W*hgt/len)));if(scr.cv.width!==W||scr.cv.height!==H){scr.cv.width=W;scr.cv.height=H;scr.H=H}
 if(scr.t!==t){scr.t=t;screenFrame(W,H,t);screenStrip(scr.cx,W,H,clubSig)}
 const pad=room.P*1.5;g.fillStyle='#07040f';g.beginPath();g.moveTo(A[0]-pad,A[1]-pad);g.lineTo(B[0]+pad,B[1]-pad);g.lineTo(C[0]+pad,C[1]+pad);g.lineTo(D[0]-pad,D[1]+pad);g.closePath();g.fill();
 g.save();g.imageSmoothingEnabled=false;g.transform((B[0]-A[0])/W,(B[1]-A[1])/W,(D[0]-A[0])/H,(D[1]-A[1])/H,A[0],A[1]);g.drawImage(scr.cv,0,0,W,H);g.restore();
 g.strokeStyle='#2a2150';g.lineWidth=room.P;g.beginPath();g.moveTo(A[0]-pad,A[1]-pad);g.lineTo(B[0]+pad,B[1]-pad);g.lineTo(C[0]+pad,C[1]+pad);g.lineTo(D[0]-pad,D[1]+pad);g.closePath();g.stroke();
 // the frame flashes on the real beat (gently, and only while the beat is locked: a made-up beat would flash off the music)
 {const nowF=performance.now();if(club.cur&&!reduced&&beatTrack.locked(nowF)){const bp=clubBeat(nowF),pulse=Math.max(0,1-(bp%1)*2.2),c=clubCols()[Math.floor(bp)%5];g.save();g.strokeStyle=c;g.globalAlpha=.25+pulse*.45;g.shadowColor=c;g.shadowBlur=8*pulse;g.lineWidth=room.P*(1+pulse*.5);g.beginPath();g.moveTo(A[0]-pad,A[1]-pad);g.lineTo(B[0]+pad,B[1]-pad);g.lineTo(C[0]+pad,C[1]+pad);g.lineTo(D[0]-pad,D[1]+pad);g.closePath();g.stroke();g.restore()}}}
function clubWallTex(kind,p,t,left){const {P,wall}=room,sg=clubSig,pc=clubCols(),beat=reduced?0:sg.beat,base=ROOMS.club.walls[left?0:1],hash=(a,b,c=0)=>{let h=(a*374761393+b*668265263+c*2147483647)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967295};
 const Q=(a0,h0,a1,h1,c)=>quad(p(a0,h0),p(a1,h0),p(a1,h1),p(a0,h1),c),poly=(pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach((q,k)=>k?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill()};
 if(kind==='panels'){const nx=10,ny=4;for(let x=0;x<nx;x++)for(let y=0;y<ny;y++){const a0=.05+x*.0905,a1=a0+.085,h0=wall*(.08+y*.225),h1=h0+wall*.21,A=p(a0,h0),B=p(a1,h0),C=p(a1,h1),D=p(a0,h1),M=p((a0+a1)/2,(h0+h1)/2);
   poly([A,B,M],'#3a3a50');poly([B,C,M],'#262636');poly([C,D,M],'#171722');poly([D,A,M],'#2f2f44')}
  g.globalAlpha=.1+beat*.35;for(let x=0;x<=nx;x++)Q(.047+x*.0905,wall*.08,.052+x*.0905,wall*.97,pc[x%2]);g.globalAlpha=1;return}
 if(kind==='curtain'){const n=36;Q(0,0,1,wall,'#2a0a14');for(let k=0;k<n;k++){const a0=.03+k*(.94/n),a1=a0+.94/n+.002,sh=Math.sin(k*1.7+(reduced?0:Math.sin(t/2200+k)*.25))*.5+.5;Q(a0,wall*.04,a1,wall*.84,tint('#6a1426',(sh-.5)*.55))}
  for(let k=0;k<n;k++){const a0=.03+k*(.94/n);poly([p(a0,wall*.84),p(a0+.94/n,wall*.84),p(a0+.47/n,wall*.78)],'#ffc93d')}Q(.03,wall*.84,.97,wall*.9,'#ffc93d');Q(.03,wall*.9,.97,wall*.93,tint('#ffc93d',-.3));
  g.globalAlpha=.1+beat*.25;Q(.03,wall*.04,.97,wall*.84,'#ff9aa8');g.globalAlpha=1;return}
 if(kind==='brick'){Q(0,0,1,wall,'#120a10');const rows=9,bw=.09;for(let r=0;r<rows;r++)for(let x=-1;x<12;x++){const a0=.02+x*(bw+.006)+(r%2?(bw+.006)/2:0),a1=a0+bw;if(a1<.02||a0>.98)continue;const h0=wall*(.02+r*.105),h1=h0+wall*.09,v=hash(x,r)*.22-.11;Q(Math.max(a0,.02),h0,Math.min(a1,.98),h1,tint('#3a1c26',v))}
  const k=.4+beat*.6;g.shadowColor=pc[0];g.shadowBlur=10*k;g.strokeStyle=pc[0];g.globalAlpha=.55+.45*k;g.lineWidth=P;const [x0,y0]=p(.3,wall*.62),[x1,y1]=p(.7,wall*.62),[x2,y2]=p(.7,wall*.38),[x3,y3]=p(.3,wall*.38);g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.lineTo(x2,y2);g.lineTo(x3,y3);g.closePath();g.stroke();g.shadowBlur=0;g.globalAlpha=1;return}
 if(kind==='bands'){Q(0,0,1,wall,tint(base,-.05));for(let k=0;k<5;k++){const h=wall*(.14+k*.17),a=reduced?.6:.35+.65*Math.max(0,Math.sin(t/520-k*.9)*.5+.5)*(.45+beat*.55);g.shadowColor=pc[k%3];g.shadowBlur=12*a;g.globalAlpha=.25+.75*a;Q(.03,h,.97,h+P*2.5,pc[k%3]);g.shadowBlur=0;g.globalAlpha=.07;Q(.03,h-P*7,.97,h,pc[k%3])}g.globalAlpha=1;return}
 if(kind==='mirror'){Q(0,0,1,wall,'#0d0d18');const nx=18,ny=6;for(let x=0;x<nx;x++)for(let y=0;y<ny;y++){const a0=.03+x*(.94/nx),a1=a0+.94/nx-.004,h0=wall*(.03+y*.155),h1=h0+wall*.15,tw=reduced?0:hash(x,y,Math.floor(t/260));const lit=tw>.93?1:0,v=.18+hash(x,y)*.22+lit*.6+beat*.1;Q(a0,h0,a1,h1,lit?'#ffffff':tint('#9aa6c8',v-.62))}return}
}
let clubFloorFx=null;
if(!window.worldWin&&(q.get('floor')||q.get('wall')||q.get('black'))){
 if(q.get('black'))Object.assign(ROOMS.club,{floor:['#06060a','#0a0a10'],line:'#1b1b27',walls:['#0b0b11','#12121a']});
 const FL=q.get('floor'),WL=q.get('wall'),acc=()=>clubCols();
 if(FL)ROOMS.club.floorFx=(i,j)=>{const pc=acc(),sg=clubSig,beat=reduced?0:sg.beat,[x,y]=iso(i,j),{TW,TH,P}=room;
  if(FL==='grid'){g.globalAlpha=.35+beat*.4;g.strokeStyle=pc[0];g.lineWidth=P;g.beginPath();g.moveTo(x-TW/2,y);g.lineTo(x,y-TH/2);g.lineTo(x+TW/2,y);g.stroke();g.globalAlpha=1}
  else if(FL==='rings'){const r=Math.round(Math.hypot(i-4.5,j-4.5)*1.1);if(r%2===0){g.globalAlpha=.2+beat*.25;tile(i,j,pc[r%3],null,false);g.globalAlpha=1}}
  else if(FL==='chevron'){if((i+j)%4===0){g.globalAlpha=.24+beat*.2;tile(i,j,pc[(i>>1)%3],null,false);g.globalAlpha=1}}
  else if(FL==='led'){const lv=(sg.levels[(i*3+j*5)%16]||0);g.globalAlpha=.18+lv*.8;g.fillStyle=pc[(i+j)%3];g.fillRect(Math.round(x/P)*P-P,Math.round(y/P)*P-P/2,P*2,P*2);g.globalAlpha=1}
  else if(FL==='runway'){if(i===4||i===5){g.globalAlpha=.22+beat*.3;tile(i,j,pc[0],null,false);g.globalAlpha=1;if(j%2===0){g.fillStyle='#ffffff';g.globalAlpha=.5;g.fillRect(Math.round(x/P)*P-P/2,Math.round(y/P)*P,P,P);g.globalAlpha=1}}}};
 if(WL&&WL!=='screens'){clubScreens=false;drawClubWall=function(wp,t){clubWallTex(WL,wp,t,false)};drawClubLeftWall=function(lp,t){clubWallTex(WL,lp,t,true)}}}
// the real default: applied last, after every earlier change to the Club's walls, extras and ceiling
if(clubScreens){ROOMS.club.walls=['#0d0818','#120a22'];drawClubWall=function(wp,t){clubScreenWall(wp,t,false)};drawClubLeftWall=function(lp,t){clubScreenWall(lp,t,true)};drawClubExtras=function(){};drawClubCeiling=function(){}}
// Room interactions also have labelled keyboard-accessible buttons in the existing action bar.
for(const [id,label,run] of [['bulletin-open','Bulletin board',openBulletin],['duck-spawn','Float a duck',addDuck],['dance-pads','Dance Pads',ddrLobby]]){const b=el('button','room-extra',label);b.id=id;b.type='button';b.hidden=true;b.onclick=run;if(id==='duck-spawn'){const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.innerHTML='<path fill="#ffe14a" stroke="#3c285b" stroke-width="1.5" d="M3 13q-1 8 9 8t9-8h-5v-2a5 5 0 1 0-8-4q0 3 3 5l-5 3z"/><path fill="#ff9a3b" d="m17 5 5 2-5 2z"/><circle cx="14" cy="6" r="1" fill="#21143d"/>';b.prepend(icon)}$('bar').append(b)}
// A visible poolside duck dispenser complements the labelled action-bar control.
FURNI.duckbasket=(i,j,w,d,t)=>{const [x,y]=iso(i,j),{P,TW,TH}=room;blk(i,j,w,d,TH*.35,'#b78350');ell(x,y-TH*.6,TW*.18,TH*.2,'#ffe14a');ell(x+TW*.1,y-TH*.9,TW*.1,TH*.14,'#ffe14a');pxs(x+TW*.18,y-TH*.9,P*2,P,'#ff9a3b');pxs(x+TW*.12,y-TH*.96,P,P,'#21143d')};ROOMS.spring.furni.push(['duckbasket',7,5,1,1]);
if(COS.preview)Object.assign(window.blipTest,{spec:{begin:(target,name)=>{watching={target,name,room:roomTag(),w:null,other:null,at:performance.now()};paintSpec()},event:specEvent,tag:()=>roomTag(),state:()=>watching&&{synced:!!watching.w,players:watching.w?.players,result:watching.w?.result(),hidden:$('spec').hidden}}});
if(COS.preview)Object.assign(window.blipTest,{ducks:{flock,event:duckEvent,add:addDuck,pos:d=>duckPos(d),tag:()=>roomTag()}});
if(COS.preview)Object.assign(window.blipTest,{screen:{queueVideo,videoOf,state:()=>({now:bigScreen.now&&{url:bigScreen.now.url,title:bigScreen.now.title,by:bigScreen.now.by},queue:bigScreen.queue.map(x=>({url:x.url,title:x.title,by:x.by})),playing:!!vframe,overUsed}),say:t=>say(me,t),ovPixels:()=>{const d=OG.getImageData(0,0,ov.width,ov.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n}},openBulletin,ddrLobby,openSpring,goRoom,duckLobby,soak:()=>{me.i=me.ti=4;me.j=me.tj=3},startDance:(cfg,vs)=>startBeat({...cfg,mode:'dance'},vs)});
addEventListener('resize',resize);resize();placeEveryone();paintNav();paintFocusUi();
{let fitRaf=0;const refit=()=>{if(fitRaf)return;fitRaf=requestAnimationFrame(()=>{fitRaf=0;if(!$('game').hidden)dockGame()})};if(typeof ResizeObserver!=='undefined')new ResizeObserver(refit).observe($('game'));addEventListener('resize',refit)} /* re-centre a game when its content or the window changes size */
if(COS.preview&&q.has('review')){const review={flappy:()=>startFlappy({seed:77},null),duck:()=>startDuck({seed:77},null),ddr:()=>startBeat({mode:'dance',song:'neon',level:'normal',seed:77},null),latte:()=>startLatte(null),whack:openWhack,stars:()=>startSocialGame('stars'),dance:()=>startSocialGame('dance'),order:()=>startOrder({seed:77}),claw:openClaw,wish:()=>wishPanel(true),bulletin:openBulletin,sled:()=>startSled(77),advent:openAdvent,decor:openDecorReview,extras:openExtrasReview,sledstill:()=>{lattePanel('Sled Run','sled');mini=BlipSled.still($('minig'),{reduced})},breath:()=>openMini('breath')};const b=el('button','mini-chip','Restart art review');b.type='button';b.id='review-restart';Object.assign(b.style,{position:'fixed',bottom:'4px',right:'4px',zIndex:9999});b.onclick=()=>{closeMini();hideResult();review[q.get('review')]?.()};document.body.append(b);setTimeout(()=>review[q.get('review')]?.(),1800)}
requestAnimationFrame(frame);
// Preview-only side-by-side review uses the actual game, including its live controls.
if(!window.worldWin&&COS.preview&&q.has('compare')){const k=q.get('review'),refs={flappy:['revised',0,0,2,1],duck:['revised',1,0,2,1],ddr:['arcade',0,0,2,2],latte:['arcade',0,1,2,2],whack:['social',0,0,2,2],stars:['social',1,0,2,2],dance:['social',0,1,2,2],order:['social',1,1,2,2]},r=refs[k];if(r){document.body.classList.add('art-comparison');const wrap=el('div','approved-reference'),crop=el('div','reference-crop'),im=document.createElement('img');im.src='game-art/reference-'+r[0]+'.png';im.alt='Approved '+k+' reference';Object.assign(im.style,{width:r[3]*100+'%',height:r[4]*100+'%',left:-r[1]*100+'%',top:-r[2]*100+'%'});crop.style.aspectRatio=k==='flappy'||k==='duck'?'1':'4/3';crop.append(im);wrap.append(el('b','','Approved reference'),crop);document.body.append(wrap,el('b','live-reference-label','Live game'));}}
if(document.body.classList.contains('art-comparison')){const nav=el('nav','art-review-nav');nav.setAttribute('aria-label','Game artwork comparisons');for(const [k,label,room]of [['ddr','Dance Pads','arcade'],['flappy','Flappy','arcade'],['latte','Latte Drop','cafe'],['duck','Duck Drift','spring'],['whack','Whack','arcade'],['stars','Star Catch','rooftop'],['dance','Dance-off','club'],['order','Order Up','cafe']]){const a=el('a','',label);a.href='?room='+room+'&solo=1&review='+k+'&compare=1';if(k===q.get('review'))a.setAttribute('aria-current','page');nav.append(a);}document.body.append(nav);}
// Browser preview only (?sheet=1): a contact sheet of every placeable piece, so the art can be reviewed in one look (and at each
// facing with &facing=0..3 once pieces turn). Not reachable in the app.
if(!window.worldWin&&COS.preview&&q.has('sheet')){window.thumbMax=+q.get('k')||3;window.thumbBack=q.get('back')==='1';const d=document.createElement('div');d.id='sheet';d.style.cssText='position:fixed;inset:0;z-index:99;background:#fdf3fa;overflow:auto;display:flex;flex-wrap:wrap;gap:6px;padding:8px;align-content:flex-start';
 const only=(q.get('only')||'').split(',').filter(Boolean),size=+q.get('size')||92;for(const id of Object.keys(DECOR).filter(k=>!only.length||only.includes(k))){const w=document.createElement('div');w.style.cssText=`width:${size+4}px;text-align:center;font:10px sans-serif;color:#333`;w.append(thumb(id,size),document.createTextNode(id));d.append(w)}document.body.append(d)}
// The Friend Bar (online friends along the bottom-left, 2026-11-02) is gone (owner, 2026-11-04: "remove this, it seems
// redundant"): the Friends panel, the map and the egg's Messenger already show who's online. #fbar stays, hidden, so the
// layout code that steps around it keeps working.
// Decorate as a bottom tray (owner, 2026-11-03, Decorate concept A: "the decorate window blocks cosmetics behind it"): while
// you decorate, the tray takes the bottom bar's place, the room moves up so all of it stays in view, and the tray stays
// open while you place a piece.
function trayOn(on){const was=document.body.classList.contains('decor-tray');document.body.classList.toggle('decor-tray',!!on);if(was!==!!on){layoutRoom();try{placeHud()}catch{}}}
{const open=openDecor;openDecor=function(){open();trayOn(true)};const close=closePanels;closePanels=function(){close();trayOn(!$('decor').hidden)}}
{const f=$('dec-filter');if(f){const own=f.querySelector('[data-f="own"]');if(own)own.textContent='Mine'}const d=$('dec-close');if(d){d.textContent='Done';d.setAttribute('aria-label','Done decorating')}}


// ---- The daily capsule (owner, 2026-11-03, gacha concept A "corner peek", with the streak): the first time you open the
// world on a day whose gift you haven't opened, the capsule machine slides in at the bottom right. Spinning opens today's
// daily gift (the 7-day cycle in supabase daily_gifts: coins, free rolls, a Big gift on day 7; missing a day starts again),
// played on the same machine as the shop. Later hides it until tomorrow. After the reveal only, one quiet line says what
// another spin costs and how to earn coins (no timers, no pressure; coins can't be bought yet).
const DAILY_LABEL={'50':'50 coins','75':'75 coins','100':'100 coins','150':'150 coins',roll:'a free capsule',big:'a Big gift (Rare or better)'};
let dailyShown=false;
async function dailyPeek(){if(dailyShown||readLS('blipDailyLater')===dayKey()||!window.BlipGacha)return;if(!window.worldWin&&!q.has('daily'))return;
 let v;try{v=await shopApi('daily')}catch{return}if(!v||!v.ready||v.notReady||v.signedOut||dailyShown)return;dailyShown=true;showDaily(v)}
function showDaily(v){let box=$('daily-peek');if(!box){box=el('div','');box.id='daily-peek';box.setAttribute('role','dialog');box.setAttribute('aria-label','Daily capsule');$('hud').append(box)}
 const rew=Array.isArray(v.rewards)&&v.rewards.length===7?v.rewards:['50','75','roll','100','roll','150','big'],step=Math.max(1,Math.min(7,+v.step||1));
 const head=el('div','dp-head');head.append(el('b','','Daily capsule'));const x=el('button','dp-x','✕');x.type='button';x.setAttribute('aria-label','Close');x.onclick=()=>hideDaily(true);head.append(x);
 const cv=document.createElement('canvas');cv.className='dp-machine';BlipGacha.draw(cv);
 const streak=el('ol','dp-streak');streak.setAttribute('aria-label',`Day ${step} of 7`);rew.forEach((r,k)=>{const li=el('li',k<step-1?'done':k===step-1?'now':'');li.append(el('small','',`Day ${k+1}`),el('span','',r==='roll'?'◓':r==='big'?'★':r));li.title=DAILY_LABEL[r]||r;streak.append(li)});
 const say=el('p','dp-say',`Day ${step}: ${DAILY_LABEL[rew[step-1]]||'a gift'}`),acts=el('div','dp-acts'),spin=el('button','dp-spin','Spin'),later=el('button','dp-later','Later');spin.type=later.type='button';
 later.onclick=()=>hideDaily(true);spin.onclick=()=>spinDaily(box,cv,spin,later);acts.append(spin,later);
 const odds=el('button','dp-odds','Odds');odds.type='button';odds.onclick=()=>{hideDaily(false);openShop('roll')};
 const foot=el('p','dp-foot',step===1?'Open one every day: miss a day and the streak starts again.':'Keep your streak: miss a day and it starts again.');foot.append(' ',odds);
 box.replaceChildren(head,cv,streak,say,acts,foot);box.hidden=false;box.classList.remove('in');void box.offsetWidth;box.classList.add('in');try{placeHud()}catch{}sfx.pop()}
function hideDaily(later){const b=$('daily-peek');if(b)b.hidden=true;if(later)writeLS('blipDailyLater',dayKey())}
async function spinDaily(box,cv,spin,later){spin.disabled=later.disabled=true;spin.textContent='…';let v;
 try{v=await shopApi('daily-open')}catch(e){spin.disabled=later.disabled=false;spin.textContent='Spin';toast(cleanErr(e));return}
 const item=v.kind==='item'&&v.item?v.item:null,r=item?.rarity||'common';sfx.hop();
 await BlipGacha.roll(cv,{rarity:r,prize:item?thumb(item.item_id,48):null,reduced});
 if(Number.isFinite(+v.coins)){shopSt.coins=+v.coins;paintCoins()}refreshShop();
 const f=item?SHOP.find(item.item_id):null,res=el('div','dp-result'+(item?' r-'+r:''));
 if(item){res.append(el('span','rar-tag',item.duplicate?`${r} · duplicate`:`${r} · new!`),thumb(item.item_id,64),el('b','',f?.name||item.item_id),el('small','',item.duplicate?`Duplicate turned into +${item.refund} coins`:itemWhere(item.item_id).text));
  if(!item.duplicate&&itemWhere(item.item_id).placeable){const pb=el('button','dp-spin','Place in my room');pb.type='button';pb.onclick=()=>{hideDaily(false);placeFromShop(item.item_id)};res.append(pb)}
  if(r==='epic'||r==='legendary')for(let k=0;k<3;k++)burstAt(me,'sparkle')}
 else res.append(el('span','rar-tag','Today’s gift'),el('b','dp-coins',`+${(+v.coins_added||0).toLocaleString()} coins`));
 if(v.buddy?.bonus)res.append(el('small','',`Buddy bonus +${v.buddy.bonus} with ${(v.buddy.names||[]).join(', ')}`));
 const have=shopSt.coins??0,more=el('p','dp-foot',`Another spin: ${SHOP.ROLL} coins (you have ${have.toLocaleString()}) · earn coins with focus and check-ins.`),go=el('button','dp-odds','Capsules');go.type='button';go.onclick=()=>{hideDaily(false);openShop('roll')};more.append(' ',go);
 const done=el('button','dp-later','Done');done.type='button';done.onclick=()=>hideDaily(false);
 box.querySelector('.dp-streak')?.querySelectorAll('li.now').forEach(li=>li.classList.replace('now','done'));
 box.querySelector('.dp-say')?.remove();box.querySelector('.dp-acts')?.replaceWith(res);box.querySelector('.dp-foot')?.replaceWith(more);res.after(done);sfx.pop();try{placeHud()}catch{}}
{let n=0;const tryPeek=()=>{if(state==='room'&&!switching&&!coachOn()&&!hatchHideMe)dailyPeek();else if(++n<120)setTimeout(tryPeek,1000)};setTimeout(tryPeek,2200)} /* after the first-visit tips */ /* once you've arrived in a room */

// ---- First visit, one thing at a time (owner, 2026-11-03, first-room concept A). The first time you're in a room: a
// "Welcome to <room>!" bubble over your Blip, then three tips, each waiting until you do it: walk (click the floor), make
// a wish at the fountain (only where there is one) and say hi. The daily capsule waits until they're done. Shown once.
let coach=null;const coachOn=()=>!!coach;
function coachStart(){if(coach||hatchHideMe||readLS('blipCoach')||state!=='room'||(theme.home&&homeOwner))return;
 const steps=[{k:'hi',text:`Welcome to ${theme.name||'the Blip World'}!`,at:'me',auto:2600}];
 if(roomKey==='plaza')steps.push({k:'wish',text:'Click the fountain to make a wish',at:'fountain'});steps.push({k:'say',text:'Say hi to everyone',at:'say'});
 const el=document.createElement('div');el.id='coach';el.setAttribute('role','status');document.body.append(el);
 coach={steps,i:0,el,start:[me.i,me.j],raf:0};coachShow()}
// Each tip appears once (owner 2026-12-10: "the game prompts like click the fountain only appear once"): a tip is remembered
// the moment it shows (blipCoachSeen), so leaving part way never brings the same tips back on the next visit.
function coachShow(){const c=coach;if(!c)return;let s=c.steps[c.i];const seen=readLS('blipCoachSeen')||[];
 while(s&&seen.includes(s.k)){c.i++;s=c.steps[c.i]}if(!s){coachEnd();return}writeLS('blipCoachSeen',seen.concat(s.k).slice(-20));
 c.el.className='coach-'+s.at;c.el.replaceChildren(Object.assign(document.createElement('span'),{textContent:s.text}));if(s.k!=='hi'){const n=c.steps.filter(x=>x.k!=='hi'),pos=n.indexOf(s)+1;c.el.prepend(Object.assign(document.createElement('i'),{textContent:pos}))}
 c.el.classList.remove('pop');void c.el.offsetWidth;c.el.classList.add('pop');if(s.k==='walk')c.start=[me.i,me.j];if(s.auto)setTimeout(()=>{if(coach&&coach.steps[coach.i]===s)coachNext()},s.auto);coachPlace()}
function coachNext(){if(!coach)return;coach.i++;sfx.pop();coachShow()}
function coachDone(k){if(coach&&coach.steps[coach.i]?.k===k)coachNext()}
function coachEnd(){if(!coach)return;cancelAnimationFrame(coach.raf);coach.el.remove();coach=null;writeLS('blipCoach',1)}
function coachPlace(){const c=coach;if(!c)return;const s=c.steps[c.i];if(!s)return;
 if(s.k==='wish'&&roomKey!=='plaza'){coachNext();return} /* left the Plaza: skip the fountain step (owner, 2026-11-04) */c.el.style.visibility=MAP.open||switching?'hidden':'';
 let x,y;if(s.at==='say'){const r=$('say-text')?.getBoundingClientRect();if(r){x=r.left+r.width/2;y=r.top-10}}else if(s.at==='fountain'){[x,y]=iso(4.5,4.5);y-=room.TH*2.2}else{[x,y]=iso(me.i,me.j);y-=room.TW*.85}
 if(x!=null)Object.assign(c.el.style,{left:Math.round(x)+'px',top:Math.round(y)+'px'});c.raf=requestAnimationFrame(coachPlace)}
{const w=wish;wish=function(...a){const r=w.apply(this,a);coachDone('wish');return r}}
{const s=say;say=function(e,text){s(e,text);if(e===me)coachDone('say')}}
{const g=greet;greet=function(){g();setTimeout(coachStart,1200)}}
// Daily quests, audit A (owner, 2026-11-03: "a"): the board docks top right like the other panels, and every quest gets
// one button that does it: travel there, then open the game or panel it needs. Quests done in your Blip chats (friends,
// Bumps, plans) say so instead, since the world can't open the chat window. Quest days end at local midnight (rewards-sync).
const Q_SHORT={home:'Your Room',rooftop:'Penthouse',cafe:'Café',arcade:'Arcade',study:'Study',spring:'Hot Spring',club:'Club',plaza:'Plaza'};
const Q_GAME={stars:['rooftop',()=>startSocialGame('stars')],dance:['club',()=>startSocialGame('dance')],ddr:['arcade',()=>ddrLobby()],whack:['arcade',()=>openWhack()]};
let questThen=null;
function questTravel(room,then){closePanels();if(roomKey===room&&!homeOwner&&!clubhouse){then?.();return}if(switching)return;questThen=then||null;goRoom(room)}
const questSay=()=>$('say-text').focus();
function questGo(q){const k=q.kind,r=q.room,here=r&&roomKey===r&&!homeOwner&&!clubhouse,go=r&&`Go to ${Q_SHORT[r]||'there'}`;
 if(q.social)return [null,'Do this in your Blip chats.'];
 if((k==='play'||k==='score')&&Q_GAME[q.game]){const [room,f]=Q_GAME[q.game];return ['Play',()=>questTravel(room,f)]}
 if(k==='time_in')return here?[null,'You’re here. Just hang out.']:[go,()=>questTravel(r)];
 if(k==='say_in')return [here?'Say something':go,()=>questTravel(r,questSay)];
 if(k==='say')return ['Say something',()=>{closePanels();questSay()}];
 if(k==='dance_time')return [here?'Dance':go,()=>questTravel(r,()=>$('em-dance').click())];
 if(k==='sit_time')return [here?'Sit':go,()=>questTravel(r,()=>$('em-sit').click())];
 if(k==='order'||k==='treat')return [roomKey==='cafe'?'Open the menu':'Go to Café',()=>questTravel('cafe',openMenu)];
 if(k==='emote'&&$('em-'+q.emote))return [{wave:'Wave',dance:'Dance',sit:'Sit'}[q.emote]||'Emotes',()=>{closePanels();$('em-'+q.emote).click()}];
 if(k==='club_add'||k==='club_skip')return [roomKey==='club'?'Open the music':'Go to Club',()=>questTravel('club',openQueue)];
 if(k==='gif')return [roomKey==='rooftop'?'Open the screen':'Go to Penthouse',()=>questTravel('rooftop',openGifs)];
 if(k==='screen_vote')return roomKey==='rooftop'?[null,'Vote when a video is playing.']:['Go to Penthouse',()=>questTravel('rooftop')];
 if(k==='focus')return ['Go to Study',()=>questTravel('study')];
 if(k==='daily_open'||k==='visit_shop')return ['Open Shop',()=>openShop('today')];
 if(k==='roll')return ['Open capsules',()=>openShop('roll')];
 if(k==='decorate')return ['Decorate',()=>$('btn-decor').onclick()];
 if(k==='invite_room')return ['Invite',()=>{closePanels();$('btn-rooms').click()}];
 if(k==='visit_places'||k==='public_join'||k==='with_people')return ['Open Map',()=>openMap()];
 if(k==='night_owl')return [null,'Counts after 9 pm.'];
 if(k==='bump_world')return [null,'Click someone, then Bump.'];
 if(k==='ask_blip')return [null,'Ask your desktop Blip.'];
 if(k==='morning')return [null,'Counts before 10 am.'];
 if(k==='room_ask')return [null,'Click someone, then ask to visit their room.'];
 if(k==='status_msg')return [null,'Do this in your Blip chats.'];
 if(k==='add_friend')return [null,'Click someone, then add them as a friend.'];
 return [null,''];}
function questCountdown(){const m=new Date();m.setHours(24,0,0,0);const left=Math.max(0,m-Date.now()),h=Math.floor(left/36e5),mm=Math.floor(left%36e5/6e4);return `New quests in ${h?h+'h ':''}${mm}m`}
setInterval(()=>{if(!$('quests').hidden)$('quests-foot').textContent=questCountdown()},30000);
{const g=greet;greet=function(){g();if(questThen){const f=questThen;questThen=null;setTimeout(f,500)}}}
// The Shop, audit A + C (owner, 2026-11-03: "go with A + C starter shelf"): every tile has a name, a coin price and a
// rarity label; the selected piece shows in a fixed pane beside the tiles, so nothing jumps; the Shop fits between the top
// of the room and the bar. On a first visit (a free pick waiting), Today is just the starter shelf: three named Common
// pieces with "Take this one", and a way to browse everything instead.
const starterOn=()=>shopTab==='today'&&firstPick&&!starterSkip&&!shopSt.signedOut&&!shopSt.notReady;
function paintStarter(body,pool){const offer=pickSome(pool.filter(id=>rarityOf(id)==='common'&&!shopSt.owned.has(id)),dayKey(),3);if(!offer.length){starterSkip=true;paintShop();return}
 const w=el('section','starter'),h=el('div','starter-h');h.append(el('b','','Pick your first piece, free'),el('small','','One piece for your room, on the house. It’s yours to keep.'));w.append(h);
 for(const id of offer){const f=SHOP.find(id),row=el('div','starter-row'),info=el('div','starter-info'),take=el('button','starter-take','Take this one');take.type='button';
  info.append(el('b','',f.name),el('small','','Common · '+(SHOP.CATS.find(([k])=>k===f.item.cat)?.[1]||'For your room')));take.onclick=()=>{take.disabled=true;claimFirstPick(id)};row.append(thumb(id,56),info,take);w.append(row)}
 const more=el('button','starter-more','Browse the whole shop first ▸');more.type='button';more.onclick=()=>{starterSkip=true;paintShop()};w.append(more);body.append(w)}
function detailOn(){if(shopSt.signedOut||shopSt.notReady||starterOn())return false;return shopTab==='today'||shopTab==='shop'||(shopTab==='locker'&&lockSub==='room')}
function paintDetail(){const d=$('shop-detail'),on=detailOn();$('shop-main').classList.toggle('solo',!on);if(!on){d.replaceChildren();return}
 const f=shopSel&&SHOP.find(shopSel);if(!f){d.replaceChildren(el('b','sd-empty-t','Pick anything'),el('p','sd-empty','Its name, price and what you can do with it show up here.'),el('p','sd-note','Everything in the Catalog is always here at the same price.'));return}
 const id=f.id,own=shopSt.owned.has(id),r=f.variant.rarity,price=SHOP.PRICE[r],acts=el('div','shop-acts'),where=itemWhere(id);
 d.replaceChildren(thumb(id,96),el('b','sd-name',f.name),el('span','sd-r r-'+r,r),el('span','sd-price',own?'Yours':'● '+price.toLocaleString()));
 if(own){if(where.placeable){const b=el('button','sd-main','Place in my room');b.type='button';b.onclick=()=>placeFromShop(id);acts.append(b)}else if(where.text)d.append(el('p','sd-note',where.text))}
 else{const short=shopSt.coins!=null&&shopSt.coins<price,b=el('button','sd-main',short?`Need ${(price-shopSt.coins).toLocaleString()} more ●`:`Buy · ${price.toLocaleString()}`);b.type='button';b.disabled=shopBusy||short;b.onclick=()=>doBuy(id);acts.append(b)}
 const gb=el('button','','Gift to a friend');gb.type='button';gb.onclick=()=>giftPick(id,acts);acts.append(gb);
 const w=wishList().includes(id),ws=el('button','',w?'★ On your wishlist':'☆ Save to wishlist');ws.type='button';ws.setAttribute('aria-pressed',String(w));ws.onclick=()=>{toggleWish(id);paintShop()};acts.append(ws);d.append(acts)}
{const base=paintShop;paintShop=function(){base();paintDetail()}}
// Shop B, "the shop counter" (owner 2026-12-11 picked it from three mockups: "lets do shop b", with a little more room between the
// awning and the shopkeeper's hat): a striped awning, a Blip shopkeeper at a counter whose speech bubble changes with the tab, items
// sitting on wooden shelves with paper price tags, and the picked piece on a cream card. The layout is CSS (#shop.sb); this adds the top.
const KEEPER={look:'bloom',hat:'beanie'};
function shopTop(){const s=$('shop');if(!s||s.querySelector('.sb-top'))return;s.classList.add('sb');const t=el('div','sb-top');t.setAttribute('aria-hidden','true');t.append(el('i','sb-awn'));
 const c=document.createElement('canvas');c.className='sb-keeper';c.width=100;c.height=100;const x=c.getContext('2d');x.imageSmoothingEnabled=false;
 try{const spr=sprite(KEEPER.look,KEEPER.hat),P=3,w=30*P,h=Math.round(w*ASPECT);x.drawImage(spr,50-w/2,100-h,w,h);const A=BlipFit.hat(art,KEEPER.look,KEEPER.hat);BlipStyle.drawHat(x,KEEPER.hat,50+(A.cx-15)*P,100-h+A.top*P,P,0,A.grow)}catch{}
 t.append(c,el('i','sb-counter'),el('p','sb-say'));s.prepend(t)}
const SHOP_SAY={today:()=>{const [s,l]=seasonOf();return `${s} is in! ${l}`},shop:()=>'Everything here is always in stock, always the same price.',roll:()=>'Turn the crank for a surprise piece!',locker:()=>'Here’s everything you own.',trades:()=>'Swap pieces with your friends.'};
const coinTags=()=>{for(const t of document.querySelectorAll('#shop.sb .tl-price,#shop.sb #shop-detail .sd-price')){const v=t.textContent;if(v.startsWith('● ')){t.textContent=v.slice(2);t.prepend(el('i','tg-coin'))}}};
{const base=paintShop;paintShop=function(){shopTop();const p=document.querySelector('#shop .sb-say');if(p)p.textContent=starterOn()&&shopTab==='today'?'Welcome in! Your first piece is on the house.':(SHOP_SAY[shopTab]||SHOP_SAY.today)();base();coinTags()}}
{const base=openShop;openShop=function(tab){base(tab);Promise.resolve(shopApi('friends')).then(f=>{const t=document.querySelector('#shop-tabs [data-tab="trades"]');if(!t)return;t.hidden=Array.isArray(f)&&!f.length;if(t.hidden&&shopTab==='trades'){shopTab='today';paintShop()}}).catch(()=>{})}} /* Trade only once you have a friend to trade with */
{const base=placeHud;placeHud=function(){base();const s=$('shop'),b=$('bar');if(!s)return;const top=hole.top+12;let bot=(parseFloat(b.style.top)||hole.bot-60)-14;if(bot-top<380)bot=hole.bot-12 /* a small window: use the whole room rather than squeeze */;Object.assign(s.style,{left:hole.cx+'px',top:Math.round((top+bot)/2)+'px',maxHeight:Math.max(280,bot-top)+'px'})}} /* between the top of the room and the bar */
// The Friends panel, audit A + C (owner, 2026-11-03: "go with A + C"): every friend shows where they are and one button
// that fits (Go there, Join, Ask to join, Invite here, Invite to my room); "Who can join you" says plainly which server you
// are on (choosing the other moves you); codes and the rest fold under "Server code & more". With no friends yet, a way to
// bring one: an invite to share (your playtest invite codes) and the people in this room to add.
var moreOpen=false; // var: paintNav can run before this line (load order)
function paintFriendsPanel(list,v,m){const add=(label,sub,fn,on)=>{const b=document.createElement('button');b.type='button';b.className='nav-room'+(on?' on':'');const n=document.createElement('span');n.textContent=label;const c=document.createElement('small');c.textContent=sub;b.append(n,c);b.onclick=fn;list.append(b);return b};
 const head=t=>list.append(el('p','nav-head',t)),where=new Map((m?.friends||[]).map(f=>[f.id,f])),mine=theme.home&&!homeOwner;
 const row=(name,sub,on,label,act,cls)=>{const r=el('div','fr-row'),info=el('div','fr-info');info.append(el('b','',name),el('small','',sub));r.append(el('i','fr-dot'+(on?' on':'')),info);
  if(label){const b=el('button','fr-go'+(cls?' '+cls:''),label);b.type='button';b.disabled=!act;if(act)b.onclick=async()=>{b.disabled=true;try{await act(b)}catch(e){toast(errText(e))}if(b.isConnected)b.disabled=false};r.append(b)}list.append(r)};
 if(!v.friends.length)paintBringFriend(list,row);
 else{head('Your friends');const rank=f=>spacePeople.some(p=>p.id===f.id)?0:where.get(f.id)?.mode?1:f.online?2:3;
  for(const f of v.friends.slice().sort((a,b)=>rank(a)-rank(b)||String(a.name).localeCompare(b.name))){const here=spacePeople.find(p=>p.id===f.id),w=where.get(f.id),inv=passes.has(f.id);
   if(here){const k=baseOf(here.room||''),pl=placeOf(k);if(k===roomKey&&!homeOwner)row(f.name,'Here with you',true);else if(mine)row(f.name,pl?'In '+pl.name:'In this world',true,inv?'Invited · cancel':'Invite to my room',()=>inv?uninvite(f.id,f.name):inviteToRoom(f.id,f.name),inv?'on':'') /* in your own room, bring them here */;else row(f.name,pl?'In '+pl.name:'In this world',true,pl?'Go there':null,pl?()=>{closePanels();goRoom(k)}:null)}
   else if(w?.mode){const pl=placeOf(w.room),full=w.mode==='full';row(f.name,pl?'In '+pl.name:'In a Blip world',true,full?'Full':w.mode==='join'?'Join':'Ask to join',full?null:()=>window.worldWin.mapAct(w.mode,f.id).then(()=>{toast(w.mode==='ask'?`Asked ${f.name} to let you in.`:`Joining ${f.name}…`);closePanels()}))}
   else if(f.online&&!mine)row(f.name,spaceKind==='public'?'Online · inviting starts your own server':'Online',true,'Invite here',async b=>{if(spaceKind==='public')await moveServer('mine') /* inviting from a public server starts your own (owner, 2026-10-20) */;await window.worldWin.space.inviteHere(f.id);b.textContent='Invited';toast(`Invited ${f.name} to hang out here.`)});
   else row(f.name,f.online?'Online':'Offline',!!f.online,inv?'Invited · cancel':'Invite to my room',()=>inv?uninvite(f.id,f.name):inviteToRoom(f.id,f.name),inv?'on':'')}}
 // which server you're on, said plainly; picking the other one moves you there
 head('Who can join you');const pub=v.kind==='public'||v.kind==='world',sp=pub?'public':'private';
 const choice=(on,label,sub,fn)=>{const b=el('button','fr-choice'+(on?' on':''));b.type='button';b.setAttribute('aria-pressed',String(on));b.append(el('span','',label),el('small','',sub));if(!on)b.onclick=fn;list.append(b)};
 if(v.kind==='joined')list.append(el('p','nav-note',`You’re on ${String(v.label||'a friend’s private server')}. Only people with its code can join.`));
 choice(pub,'Anyone',pub?'You’re on a public server':'Moves you to a public server',()=>moveServer('public'));
 choice(v.kind==='mine','Friends & code only',v.kind==='mine'?'Your own server · share its code':'Moves you to your own private server',()=>moveServer('mine'));
 const more=el('details','fr-more');more.open=moreOpen;more.ontoggle=()=>{moreOpen=more.open};more.append(el('summary','','Server code & more'));list.append(more);
 const panel=document.createElement('div');panel.className='srv-panel';const put=(label,sub,fn,on,cls)=>{const b=add(label,sub,fn,on);if(cls)b.classList.add(cls);panel.append(b);return b};const note=t=>{const p=document.createElement('p');p.className='nav-note';p.textContent=t;panel.append(p)};
 // A code joins any server, public or private.
 const codeJoin=()=>{const row=document.createElement('form');row.className='nav-code';const inp=document.createElement('input');inp.placeholder='e.g. K7Q-2MX';inp.maxLength=7;inp.setAttribute('aria-label','Server code');const go=document.createElement('button');go.type='submit';go.textContent='Join';row.append(inp,go);
  const lab=document.createElement('p');lab.className='nav-head';lab.textContent='Join with a code';panel.append(lab,row);note('Ask your friend for their server code. It works for public and private servers.');
  row.onsubmit=e=>{e.preventDefault();const c=inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==6){toast('A server code is 6 letters and numbers.');return}moveServer('code:'+c.slice(0,3)+'-'+c.slice(3))}};
 if(sp==='public'){note('A public server holds every world, up to 30 people. A new one opens when they\u2019re full. Your room stays private: right-click someone\u2019s Blip to invite them.');
  if(v.kind==='public'){const c=document.createElement('div');c.className='srv-code';c.innerHTML='<small>This public server</small>';const big=document.createElement('b');big.textContent=v.code||'…';c.append(big);panel.append(c);
   put('Copy code','Friends can join this server with it',()=>copyCode(v.code))}
  else put('Go to a public server','Leave this server for a public one',()=>moveServer('public'),false,'srv-main');
  codeJoin()}
 else if(sp==='private'){note('Invite only. Join with a code, or start your own.');
  if(v.kind==='mine'){const c=document.createElement('div');c.className='srv-code';c.innerHTML='<small>Your server code</small>';const big=document.createElement('b');big.textContent=v.code||'…';c.append(big);panel.append(c);
   put('Copy code','Send it to people you want to invite',()=>copyCode(v.code));put('New code','The old code stops working for new people',async()=>{try{const r=await window.worldWin.space.newCode();copyCode(r.code);paintNav()}catch(e){toast(errText(e))}});
   const close=put('Close server','Everyone goes to a public server',()=>{if(close.dataset.armed!=='1'){close.dataset.armed='1';close.querySelector('span').textContent='Press again to close';setTimeout(()=>{close.dataset.armed='';if(close.isConnected)close.querySelector('span').textContent='Close server'},4000);return}window.worldWin.space.closeServer().catch(()=>{}).finally(()=>moveServer('public'))})}
  else if(v.kind==='joined'){put(`You're in ${String(v.label).replace(/’s private server$/,'')}’s private server`,`Code ${v.code||''}`,()=>closePanels(),true);put('Leave server','Go to a public server',()=>moveServer('public'))}
  else put('Start my private server','You get a code to share. Only people with the code can join.',()=>moveServer('mine'),false,'srv-main');
  if(v.kind!=='mine'){codeJoin();
   const lab2=document.createElement('p');lab2.className='nav-head';lab2.textContent='Friends’ servers';panel.append(lab2);
   const hosts=(v.hosts||[]).filter(h=>h.id!==v.host);if(!hosts.length)note('Nobody is hosting right now.');
   for(const h of hosts)put(`${h.name}’s world`+(h.people?` · ${h.people} there`:''),h.open?'Join':'Ask to join',async()=>{if(h.open){moveServer('friend:'+h.id);return}try{await window.worldWin.space.askJoin(h.id);toast(`Asked ${h.name} to let you in.`);closePanels()}catch(e){toast(errText(e))}})}}
 more.append(panel)}
function paintBringFriend(list,row){const c=el('div','fr-bring'),tk=el('b','fr-ticket'),go=el('button','fr-main','Get an invite to share'),left=el('small','fr-left','');go.type='button';tk.hidden=true;
 c.append(el('b','fr-bring-t','Blip is better with friends'),el('small','','Send someone an invite, or add a Blip you meet here.'),tk,go,left);list.append(c);
 const api=window.worldWin?.space,copied=()=>toast('Invite copied. Paste it to a friend.');
 const show=(code,n)=>{tk.hidden=false;tk.textContent=code;go.textContent='Copy invite again';go.onclick=()=>Promise.resolve(api?.inviteCopy?.(code)).then(copied,e=>toast(errText(e)));if(n!=null)left.textContent=n?`${n} more to give`:'That was your last invite for now.'};
 go.onclick=async()=>{go.disabled=true;try{const r=await api?.inviteTake?.();if(!r?.code){left.textContent='No invites left right now.';go.disabled=true;return}show(r.code,r.left);copied()}catch(e){toast(errText(e))}go.disabled=false};
 Promise.resolve(api?.invites?.()).then(v=>{if(!v)return;if(v.taken)show(v.taken,v.left);else if(!v.left){go.disabled=true;left.textContent='No invites left right now.'}else left.textContent=v.left===1?'1 invite to give':`${v.left} invites to give`}).catch(()=>{});
 const near=spacePeople.filter(p=>p.id!==spaceMe?.id&&!myFriends.has(p.id)&&/^[0-9a-f-]{36}$/i.test(String(p.id))).slice(0,4);
 if(near.length){list.append(el('p','nav-head','Add someone you met'));for(const p of near)row(p.name||'Someone',placeOf(baseOf(p.room||''))?.name||'In this world',true,friendAsked.has(p.id)?'Request sent':'Add friend',friendAsked.has(p.id)?null:async b=>{const r=await window.worldWin.space.addFriend(p.id);if(r==='accepted'){myFriends.add(p.id);toast(`You and ${p.name} are friends now!`);paintNav()}else{friendAsked.add(p.id);b.textContent='Request sent';toast(`Friend request sent to ${p.name}.`)}})}}
// browser preview only (?friendsdemo, or ?friendsdemo=none for a player with no friends yet)
function friendsDemo(list){const none=q.get('friendsdemo')==='none';spacePeople=none?[{id:'11111111-1111-4111-8111-111111111111',name:'Sam',room:roomKey},{id:'22222222-2222-4222-8222-222222222222',name:'Jo',room:'plaza'}]:[{id:'k',name:'Kai',room:'club'}];
 paintFriendsPanel(list,{kind:'public',code:'K7Q-2MX',hosts:[],friends:none?[]:[{id:'k',name:'Kai',online:true},{id:'s',name:'Sam',online:true},{id:'r',name:'Rae',online:true},{id:'j',name:'Jo',online:false}]},{friends:none?[]:[{id:'r',name:'Rae',room:'arcade',mode:'join'}]})}
// Style, audit A inside My stuff (owner, 2026-11-03: "go with A inside My stuff"): the Style button opens My stuff › Wear
// as a dressing room: a live stage with your whole look (hat, a sample bubble, your name, your dance, your card frame as
// the backdrop), five tabs for what you wear, "Wearing" on your current pick, and the Club & DJ looks folded away.
const DRESS={h:'Hat',b:'Bubble',n:'Name',d:'Dance',f:'Card'},CLUBLOOK={l:'Club lights',k:'DJ booth',p:'Now playing'};
function paintDress(body){if(!(styTab in DRESS)&&!(styTab in CLUBLOOK))styTab='h';
 const w=el('div','dress'),left=el('div','dress-left'),stage=document.createElement('canvas'),side=el('div','dress-side'),tabs=el('div','dress-tabs'),grid=el('div','st-grid');
 stage.className='dress-stage';stage.width=180;stage.height=200;stage.setAttribute('role','img');stage.setAttribute('aria-label','Your Blip wearing your current look');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','What to change');
 const tab=(k,label,box)=>{const b=el('button','',label);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(styTab===k));b.onclick=()=>{styTab=k;paintShop()};box.append(b)};
 for(const [k,n] of Object.entries(DRESS))tab(k,n,tabs);
 paintStyle(el('div'),grid);   // the tiles for the current slot (paintStyle's own tab row is not shown)
 const club=el('details','dress-club'),ct=el('div','dress-tabs');club.open=styTab in CLUBLOOK;club.append(el('summary','','Club & DJ looks'),ct);for(const [k,n] of Object.entries(CLUBLOOK))tab(k,n,ct);
 left.append(stage,el('p','dress-note','Everyone in the room sees your look. Change it any time.'));side.append(tabs,grid,club);w.append(left,side);body.append(w);
 const loop=t=>{if(!stage.isConnected||$('shop').hidden)return;drawStage(stage,t);requestAnimationFrame(loop)};requestAnimationFrame(loop)}
function drawStage(c,t){const x=c.getContext('2d'),W=c.width,H=c.height,set=k=>BlipStyle.SLOTS.find(s=>s.key===k)?.set||{};x.imageSmoothingEnabled=false;
 const fr=set('f')[mySty.f];x.fillStyle=fr?.b||'#1e1640';x.fillRect(0,0,W,H);
 if(fr?.stars){x.fillStyle='#fff';for(const [a,b] of [[22,30],[150,22],[40,90],[160,110],[90,40]])x.fillRect(a,b,2,2)}
 if(fr?.a){x.fillStyle=fr.a;x.fillRect(0,0,W,4);x.fillRect(0,H-4,W,4);x.fillRect(0,0,4,H);x.fillRect(W-4,0,4,H)}
 const floor=H-40;x.fillStyle='#3a2a6e';x.fillRect(30,floor,W-60,10);x.fillStyle='#ff7ac8';x.fillRect(30,floor+10,W-60,3);
 const P=3,w=30*P,h=Math.round(w*ASPECT),cx=W/2,d=mySty.d;let hop=0,tilt=0,dir=1;
 if(d&&d!=='none'&&!reduced){if(d==='bounce')hop=Math.abs(Math.sin(t/220))*9;else if(d==='spin'){hop=Math.abs(Math.sin(t/160))*6;dir=Math.sin(t/240)<0?-1:1}else if(d==='wiggle')tilt=Math.sin(t/120)*.12;else if(d==='robot')tilt=(Math.floor(t/300)%2?.08:-.08);else if(d==='float')hop=6+Math.sin(t/400)*5}
 const top=floor-h-hop;x.save();x.translate(cx,floor-hop);x.rotate(tilt);x.scale(dir,1);x.drawImage(sprite(myLook,mySty.h),-w/2,-h,w,h);x.restore();
 if(mySty.h&&mySty.h!=='none'){const A=BlipFit.hat(art,myLook,mySty.h);BlipStyle.drawHat(x,mySty.h,cx+(A.cx-15)*P,top+A.top*P,P,t,A.grow)}
 // a sample chat bubble in your bubble style
 const bs=set('b')[mySty.b]||{fill:'#f2ecff',edge:'#c9b8f0',ink:'#1a1030',text:'#1a1030'},bx=cx-36,by=Math.max(8,top-40);
 x.fillStyle=bs.ink;x.fillRect(bx-2,by-2,76,26);x.fillStyle=bs.fill;x.fillRect(bx,by,72,22);x.fillStyle=bs.edge;x.fillRect(bx,by+19,72,3);x.fillStyle=bs.ink;x.fillRect(cx-3,by+24,6,4);
 x.fillStyle=bs.text;x.font=`700 12px ${bs.mono?'Menlo,monospace':'-apple-system,system-ui,sans-serif'}`;x.textAlign='center';x.textBaseline='middle';x.fillText('hiii!',cx,by+11);
 // your name with its effect
 x.font='800 14px -apple-system,system-ui,sans-serif';x.fillStyle=BlipStyle.nameColour(mySty.n,'#7ff6ff',t);if(mySty.n==='glow'||mySty.n==='gold'){x.shadowColor=mySty.n==='gold'?'#ffc93d':'#59f0ff';x.shadowBlur=8}x.fillText('You',cx,floor+27);x.shadowBlur=0;x.textBaseline='alphabetic'}
// the bar says which one you're in: Style for My stuff › Wear, Shop for the rest
// Style and Shop are two places (owner 2026-12-10: "why are there two shops, name them different things"): Style is what
// you own (Wear / Room / Extras) with no buying tabs; Shop is Today / Catalog / Capsules / Trade without the My stuff tab.
{const base=paintShop;paintShop=function(){base();const st=shopTab==='locker',box=$('shop');box.classList.toggle('as-style',st);
  const t=box.querySelector('.shop-head b');if(t)t.textContent=st?'Style':'Shop';box.setAttribute('aria-label',st?'Style':'Shop')}}
{const base=paintShop;paintShop=function(){base();if($('shop').hidden)return;const wear=shopTab==='locker';$('btn-style').setAttribute('aria-expanded',String(wear));$('btn-shop').setAttribute('aria-expanded',String(!wear))}}
// Capsules, audit B (owner, 2026-11-03: "go with A + B"): beside the machine, some of what it really holds (the same
// catalog the server rolls from: cosmetics-shop.js entries(), grouped by rarity, ones you don't have first, the same all
// day) and how much of it you have.
function paintInside(body){if(!body||shopTab!=='roll')return;body.querySelector('.cap-inside')?.remove();
 const pool=SHOP.entries().map(e=>e.id),have=pool.filter(id=>shopSt.owned.has(id)).length,box=el('aside','cap-inside'),grid=el('div','cap-grid');
 box.append(el('b','cap-h','In this machine'));
 for(const [r,n] of [['common',2],['rare',2],['epic',1],['legendary',1]]){const ids=pickSome(pool.filter(id=>rarityOf(id)===r),dayKey()+r.length,12).sort((a,b)=>shopSt.owned.has(a)-shopSt.owned.has(b)).slice(0,n);
  for(const id of ids){const t=el('div','cap-tile r-'+r+(shopSt.owned.has(id)?' own':''));t.title=`${SHOP.find(id).name} · ${r}${shopSt.owned.has(id)?' · you have it':''}`;t.append(thumb(id,40),el('small','',SHOP.find(id).name));grid.append(t)}}
 box.append(grid,el('p','cap-have',`You have ${have} of ${pool.length}`),el('small','cap-note','Any piece of the rolled rarity can come out.'));body.append(box)}
// The person card, audit A (owner, 2026-11-03: "go with A"): a chip says whether you're friends; one big button for the
// right next step (a stranger: Add friend; a friend: Visit their room, or Invite to my room); Wave, Bump, Gift and Trade
// in a row of four; everything else (and Mute and Report, always there) under "More". The buttons and their handlers
// are the same ones as before, only moved.
function arrangeCard(e){const card=$('card'),btns=card.querySelector('.card-btns');if(!btns)return;
 let main=card.querySelector('.card-main'),quick=card.querySelector('.card-quick'),more=card.querySelector('.card-more');
 if(!main){main=el('div','card-main');quick=el('div','card-quick');more=el('details','card-more');more.append(el('summary','','More ▾'),el('div','card-more-list'));btns.before(main,quick,more);btns.hidden=true}
 const list=more.querySelector('.card-more-list'),B=id=>$(id),vis=b=>b&&!b.hidden;more.open=false;
 const friend=SPACE&&myFriends.has(e.id),other=!e.me&&(!SPACE||/^[0-9a-f-]{36}$/i.test(String(e.id)));
 // relation chip
 let chip=card.querySelector('.card-rel');if(!chip){chip=el('span','card-rel');$('card-name').after(chip)}
 chip.hidden=e.me||!other;chip.className='card-rel'+(friend?' on':'');chip.textContent=friend?'Friend':SPACE&&friendAsked.has(e.id)?'Request sent':'Not friends yet';
 // the one big button
 const first=[];if(!friend&&vis(B('card-friend'))&&!B('card-friend').disabled)first.push(B('card-friend'));
 else if(vis(B('card-visit'))){B('card-visit').textContent=e.me?'Visit room':`Visit ${e.name}’s room`;first.push(B('card-visit'))}
 else if(vis(B('card-invite')))first.push(B('card-invite'));
 // A3 (owner-approved 2026-12-09): a guest (not signed in to Blip Online) gets one gold button that says why, and only Wave and Bump
 let signin=B('card-signin');if(!signin){signin=el('button','','Sign in to add friends');signin.id='card-signin';signin.type='button';signin.onclick=()=>toast('Sign in to Blip Online to add friends, gift and trade.')}
 if(!SPACE&&other&&!first.length)first.push(signin);
 main.replaceChildren(...first);main.hidden=!first.length;
 quick.replaceChildren(...['card-wave','card-bump','card-gift','card-trade'].map(B).filter(b=>b&&!first.includes(b)&&(SPACE||!['card-gift','card-trade'].includes(b.id))));
 B('card-gift').textContent='Gift';
 list.replaceChildren(...['card-watch','card-visit','card-invite','card-coffee','card-friend','card-remove','card-mute','card-report'].map(B).filter(b=>b&&!first.includes(b)));
 more.hidden=![...list.children].some(vis);
 // badges: a few, with their names
 const bd=$('card-badges'),ics=[...bd.querySelectorAll('canvas')];if(ics.length&&!bd.dataset.lab){bd.dataset.lab='1';const keep=ics.slice(0,5);bd.replaceChildren(...keep.map(ic=>{const w=el('span','card-badge');w.title=String(ic.title||'');w.append(ic,el('small','',String(ic.title||'').split(':')[0]));return w}));if(ics.length>5)bd.append(el('small','card-badge-more',`+${ics.length-5}`))}}
{const base=showCard;showCard=function(e,x,y){$('card-badges').dataset.lab='';base(e,x,y);arrangeCard(e)}}
// Ways out, audit A (owner, 2026-11-03: "go with A"): the top-right button is Exit world (back to your desktop; when
// other people share your world it asks once, like the double Escape), the room name shows it opens Room info, and the
// Map always has "← Back to <room>" and an Exit world link.
function exitWorld(btn){if(SPACE&&spacePeople.length&&btn&&btn.dataset.armed!=='1'){const lab=btn.querySelector('.lbl')||btn,t=lab.textContent;btn.dataset.armed='1';lab.textContent='Leave Blip World? Click again';setTimeout(()=>{btn.dataset.armed='';if(btn.isConnected)lab.textContent=t},3500);return}
 btn&&(btn.dataset.armed='');if(MAP.open)closeMap();mapOnly=false;if(state==='room')leaveStart();else window.worldWin?.done?.()}
$('map-back').onclick=()=>closeMapAndMaybeLeave();$('map-quit').onclick=()=>exitWorld($('map-quit'));
{const base=openMap;openMap=function(...a){const r=base.apply(this,a);const back=$('map-back'),there=state==='room'&&!mapOnly;back.hidden=!there;back.textContent=`← Back to ${theme.name}`;(mapOnly?$('map'):$('map-box')).append($('map-exit'));return r}}
// The map is always full screen and bigger than the screen (owner, 2026-12-09: "when you click map it should be full
// screen, where cursor reveals more of the map and we can zoom in and out", the controls of map-world.html): drag it,
// rest the cursor at an edge to slide over, scroll or use + / - to zoom. Exit world shows only when there is no room
// to go back to ("exit world doesnt need to be under the back to button"); in a room the top bar has its own.
const CAM={z:1,x:0,y:0,edge:null,raf:0,drag:null,moved:false,wheel:0,wheelAt:0},CAM_Z=[1,1.5,2,3],CAM_EDGE=44;
{const z=document.createElement('div');z.id='map-zoom';z.setAttribute('role','group');z.setAttribute('aria-label','Zoom');
 const btn=(id,txt,lab,d)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=txt;b.title=lab;b.setAttribute('aria-label',lab);b.onclick=()=>camZoom(d);return b};
 z.append(btn('map-zo','−','Zoom out',-1),btn('map-zi','+','Zoom in',1));$('map').append(z)}
// Left and right arrows on the map's sides (owner 2026-12-10: "add arrows on left and right of map so people can click that too"):
// each click slides the map most of a screen that way; an arrow greys out when the map can't go further.
{const NS='http://www.w3.org/2000/svg',mk=(id,dir,lab)=>{const b=document.createElement('button');b.type='button';b.id=id;b.className='map-pan';b.title=lab;b.setAttribute('aria-label',lab);
  const sv=document.createElementNS(NS,'svg');sv.setAttribute('viewBox','0 0 7 11');sv.setAttribute('shape-rendering','crispEdges');const pa=document.createElementNS(NS,'path');
  pa.setAttribute('d',dir<0?'M4 0h3v2h-2v1h-1v1h-1v3h1v1h1v1h2v2h-3v-1h-1v-1h-1v-1h-1v-1h-1v-3h1v-1h1v-1h1v-1h1z':'M0 0h3v1h1v1h1v1h1v1h1v3h-1v1h-1v1h-1v1h-1v1h-3v-2h2v-1h1v-1h1v-3h-1v-1h-1v-1h-2z');sv.append(pa);b.append(sv);
  b.onclick=()=>camSlide(dir);return b};
 $('map').append(mk('map-pl',-1,'Slide the map left'),mk('map-pr',1,'Slide the map right'))}
function camSlide(dir){const from=CAM.x,to=from-dir*innerWidth*.6;$('map-tip').hidden=true;if(reduced){CAM.x=to;camApply();return}const t0=performance.now();
 const go=now=>{const u=Math.min(1,(now-t0)/380),e=1-(1-u)**3;CAM.x=from+(to-from)*e;camApply();if(u<1&&MAP.open)requestAnimationFrame(go)};requestAnimationFrame(go)}
const camBase=()=>Math.max(innerWidth/BlipTravel.CW,innerHeight/BlipTravel.CH); /* the map is wider while Frostfall is on */
function camApply(){const s=camBase()*CAM.z,w=BlipTravel.CW*s,h=BlipTravel.CH*s;CAM.x=Math.min(0,Math.max(innerWidth-w,CAM.x));CAM.y=Math.min(0,Math.max(innerHeight-h,CAM.y));
 Object.assign($('map-box').style,{width:w+'px',height:h+'px',left:CAM.x+'px',top:CAM.y+'px'});$('map-zi').disabled=CAM.z>=CAM_Z.at(-1);$('map-zo').disabled=CAM.z<=CAM_Z[0];
 {const l=$('map-pl'),r=$('map-pr');if(l){l.disabled=CAM.x>=-1;r.disabled=CAM.x<=innerWidth-w+1}}}
function camZoom(d,sx=innerWidth/2,sy=innerHeight/2){const i=CAM_Z.indexOf(CAM.z),n=CAM_Z[Math.max(0,Math.min(CAM_Z.length-1,i+d))];if(n===CAM.z)return;const k=n/CAM.z;CAM.x=sx-(sx-CAM.x)*k;CAM.y=sy-(sy-CAM.y)*k;CAM.z=n;camApply();if(MAP.hover){const b=$('map-spots').querySelector(`[data-room="${MAP.hover}"]`);if(b)mapTip(MAP.hover,b)}}
function camEdge(){CAM.raf=0;if(!CAM.edge||!MAP.open)return;const v=Math.max(6,innerWidth/110);CAM.x+=CAM.edge[0]*v;CAM.y+=CAM.edge[1]*v;camApply();CAM.raf=requestAnimationFrame(camEdge)}
const camUi=t=>t.closest?.('#map-bar,#map-exit,#map-zoom,.map-pan');
$('map').addEventListener('mousemove',e=>{if(!MAP.open)return;let dx=0,dy=0;if(!camUi(e.target)&&!CAM.drag){if(e.clientX<CAM_EDGE)dx=1;else if(e.clientX>innerWidth-CAM_EDGE)dx=-1;if(e.clientY<CAM_EDGE)dy=1;else if(e.clientY>innerHeight-CAM_EDGE)dy=-1}CAM.edge=dx||dy?[dx,dy]:null;if(CAM.edge&&!CAM.raf)CAM.raf=requestAnimationFrame(camEdge)});
$('map').addEventListener('mouseleave',()=>CAM.edge=null);
$('map-box').addEventListener('pointerdown',e=>{if(e.button!==0||MAPEDIT||e.target.closest('#map-tip'))return;CAM.drag={x:e.clientX,y:e.clientY,cx:CAM.x,cy:CAM.y};CAM.moved=false});
addEventListener('pointermove',e=>{const d=CAM.drag;if(!d)return;const mx=e.clientX-d.x,my=e.clientY-d.y;if(!CAM.moved&&Math.hypot(mx,my)<5)return;if(!CAM.moved){CAM.moved=true;CAM.edge=null;$('map').classList.add('dragging');$('map-tip').hidden=true}CAM.x=d.cx+mx;CAM.y=d.cy+my;camApply()});
addEventListener('pointerup',()=>{if(!CAM.drag)return;CAM.drag=null;$('map').classList.remove('dragging');if(CAM.moved)setTimeout(()=>CAM.moved=false,0)});
$('map-box').addEventListener('click',e=>{if(CAM.moved){e.stopPropagation();e.preventDefault()}},true); /* a drag that ends on a place doesn't travel there */
$('map').addEventListener('wheel',e=>{if(!MAP.open||e.target.closest('#map-bar'))return;e.preventDefault();
 /* a two-finger trackpad swipe moves the map (owner 2026-12-10); a pinch (ctrlKey) or a mouse wheel (whole notches) still zooms */
 if(!e.ctrlKey&&!(e.deltaMode===1||(e.wheelDeltaY&&e.wheelDeltaY%120===0&&!e.deltaX))){CAM.x-=e.deltaX;CAM.y-=e.deltaY;$('map-tip').hidden=true;camApply();return}
 const now=performance.now();if(now-CAM.wheelAt>250)CAM.wheel=0;CAM.wheel+=e.deltaY;if(Math.abs(CAM.wheel)<40||now-CAM.wheelAt<160)return;CAM.wheelAt=now;camZoom(CAM.wheel<0?1:-1,e.clientX,e.clientY);CAM.wheel=0},{passive:false});
addEventListener('resize',()=>{if(MAP.open)camApply()});
{const base=openMap;openMap=function(...a){const r=base.apply(this,a);const m=$('map');m.classList.add('full');m.prepend($('map-bar'));m.append($('map-exit'),$('map-zoom'),$('map-pl'),$('map-pr'));if(player)stopPlayer(); /* the Club goes quiet under the map; stepClub picks the song up again if you come back */
 $('map-quit').hidden=state==='room'&&!mapOnly;CAM.z=CAM_Z[0];const s=camBase();CAM.x=(innerWidth-BlipTravel.CW*s)/2;CAM.y=(innerHeight-BlipTravel.CH*s)/2;camApply();return r}}
$('room-name').setAttribute('aria-haspopup','dialog');
// The Club panel, audit A (owner, 2026-11-03: "go what you recommend"): one now-playing card (with the vibe and skip
// buttons the pill has), then "Your turn" with where your song would land, then Up next; Music on/off instead of
// "Listening"; Spotify, the deck and audio options and your DJ rank folded under More options.
function paintQn(){const c=club.cur;$('qn-title').textContent=c?c.title+(c.artist?' · '+c.artist:''):'Nothing yet';$('qn-by').textContent=c?`shared by ${c.by==='You'?'you':c.by}`:'';
 const v=$('np-vibe'),k=$('np-skip'),n=$('np-vibes').textContent;$('qn-vibes').textContent=n||'';$('qn-vibe').disabled=v.disabled;$('qn-vibe').classList.toggle('on',v.classList.contains('on'));$('qn-vibe').title=v.title;
 $('qn-skip').disabled=k.disabled||!c||c.by==='You';$('qn-skip').textContent=k.disabled?'Skip voted':($('np-votes').textContent?`Vote skip · ${$('np-votes').textContent}`:'Vote skip');
 const mine=club.queue.findIndex(x=>x.by==='You'),ord=i=>['1st','2nd','3rd'][i-1]||i+'th';
 $('q-place').textContent=c?.by==='You'?'Your song is playing now.':mine>=0?`Your song is ${ord(mine+1)} in line.`:`Add one and you'd be ${ord(club.queue.length+1)} in line.`}
$('qn-vibe').onclick=()=>$('np-vibe').click();$('qn-skip').onclick=()=>$('np-skip').click();
{const base=paintQueue;paintQueue=function(){base();paintQn()}}
{const base=paintClubVote;paintClubVote=function(){base();paintQn()}}
// The Study, audit A (owner, 2026-11-03: "continue with your recommendations"): the picker says what you get; "Just look
// around" stays (the Focus button on the bar opens the picker again); while you focus a docked card shows a ring
// countdown with "Stop early", which asks first and says honestly what you keep (coins are paid per minute, main.cjs);
// the finish is a card with the minutes and the coins (no "Static Wilds" jargon).
var lookAround=false;
const FPM=SHOP?.EARN?.focusPerMin||1,FMAX=SHOP?.EARN?.focusMax||50;
const focusLeft=()=>Math.max(0,myFocus.remaining-(performance.now()-myFocus.at));
function paintFocusCard(){const c=$('focus-card');if(!theme.study||state!=='room'){c.hidden=true;return}if(c.dataset.mode==='ask'||c.dataset.mode==='done')return;
 if(!myFocus.active){c.hidden=true;return}c.hidden=false;c.dataset.mode='run';const total=(myFocus.total||25)*60000,left=focusLeft(),p=Math.max(0,Math.min(1,1-left/total));
 if(!c.querySelector('.fc-ring')){const r=el('div','fc-ring'),t=el('b','fc-time'),k=el('small','fc-k'),b=el('button','fc-stop','Stop early');b.type='button';b.onclick=askStop;r.append(t);c.replaceChildren(r,k,b)}
 c.querySelector('.fc-ring').style.setProperty('--p',p);c.querySelector('.fc-time').textContent=mmss(left);c.querySelector('.fc-k').textContent=`${myFocus.total||25}-minute focus`}
function askStop(){const c=$('focus-card');if(!myFocus.active)return;const done=Math.floor(((myFocus.total||25)*60000-focusLeft())/60000),keep=Math.min(FMAX,done*FPM);c.hidden=false;c.dataset.mode='ask';
 const go=el('button','fc-keep','Keep going'),stop=el('button','fc-stop','Stop');go.type=stop.type='button';go.onclick=()=>{c.dataset.mode='';c.replaceChildren();paintFocusCard()};stop.onclick=()=>{c.dataset.mode='';c.replaceChildren();c.hidden=true;stopFocus()};
 const row=el('div','fc-row');row.append(go,stop);c.replaceChildren(el('b','fc-h','Stop now?'),el('small','fc-k',keep?`You keep ${keep} coin${keep===1?'':'s'} for the time so far.`:'Under a minute so far, so no coins yet.'),row);go.focus()}
function focusDone(){const c=$('focus-card'),m=myFocus.total||25;c.hidden=false;c.dataset.mode='done';const ok=el('button','fc-keep','Nice');ok.type='button';ok.onclick=()=>{c.dataset.mode='';c.replaceChildren();c.hidden=true};
 c.replaceChildren(el('b','fc-h','Done!'),el('small','fc-k',`${m} minutes of focus`),el('span','fc-coins',`+${Math.min(FMAX,m*FPM)} coins`),el('small','fc-k','Take a 5-minute break.'),ok);setTimeout(()=>{if(c.dataset.mode==='done'){c.dataset.mode='';c.replaceChildren();c.hidden=true}},20000)}
function focusCoins(n){const c=$('focus-card');if(c.dataset.mode!=='done')return false;const t=c.querySelector('.fc-coins');if(t)t.textContent=`+${n} coins`;return true} /* the real amount from Blip Online (it can be capped for the day) */
$('study-look').onclick=()=>{lookAround=true;$('study-pick').hidden=true;toast('Press Focus on the bar whenever you want a desk.')};
{const base=paintFocusUi;paintFocusUi=function(){base();const study=!!theme.study;$('btn-focus').hidden=!study;if(!study){lookAround=false;$('focus-card').hidden=true;$('focus-card').dataset.mode=''}paintFocusCard()}}
setInterval(()=>{if(myFocus.active&&!$('focus-card').hidden)paintFocusCard()},1000);
DOCKED.push('focus-card');
{const b=$('btn-focus'),e=b.querySelector('.emo');if(e){const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg');sv.setAttribute('viewBox','0 0 10 10');sv.setAttribute('class','pix');sv.setAttribute('aria-hidden','true');sv.setAttribute('shape-rendering','crispEdges');
 ['...kkk....','..kkwkk...','.kwwwwwk..','kwwwkwwwk.','kwwwkwwwk.','kwwwkkwwk.','kwwwwwwwk.','.kwwwwwk..','..kkkkk...','..........'].forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='.')return;const q=document.createElementNS(NS,'rect');q.setAttribute('x',x);q.setAttribute('y',y);q.setAttribute('width',1);q.setAttribute('height',1);q.setAttribute('fill',ch==='k'?'#1a1030':'#f2ecff');sv.append(q)}));e.replaceWith(sv)}}
// Things to do, audit A (owner, 2026-11-03: "continue with your recommends"): the first time you're in a room, each kind
// of thing you can click (the same hotspots Room info lists: counters, games, screens, decks…) twinkles and shows its
// label for a few seconds, then fades. Once per room (blipRoomTips); not while the first-visit tips (coach) are showing.
function roomTips(){if(state!=='room'||switching||decorating||MAP.open)return;if(typeof coachOn==='function'&&coachOn()){setTimeout(roomTips,4000);return}
 const seen=readLS('blipRoomTips')||[];if(seen.includes(roomKey))return;writeLS('blipRoomTips',seen.concat(roomKey).slice(-40));
 const by=new Map(),cab=[];for(const s of seatList()){if(!s.label)continue;if(s.then==='arcade'){cab.push(s);continue}if(!by.has(s.label))by.set(s.label,s)}
 if(cab.length)by.set('Arcade games',{label:'Arcade games',then:'arcade',tiles:cab.flatMap(s=>s.tiles||[[s.i,s.j]])}) /* a row of cabinets: one label, not a pile */;if(!by.size)return;const key=roomKey;
 const tips=[...by.values()].slice(0,4).map(s=>{const t=s.tiles||[[s.i,s.j]],ci=t.reduce((a,p)=>a+p[0],0)/t.length,cj=t.reduce((a,p)=>a+p[1],0)/t.length,d=el('div','room-tip');d.setAttribute('aria-hidden','true');d.append(el('i','rt-spark'),el('span','',s.label));document.body.append(d);return {d,ci,cj,h:seatH(s)}});
 let raf=0;const end=()=>{cancelAnimationFrame(raf);for(const x of tips)x.d.remove()};
 const loop=()=>{if(state!=='room'||roomKey!==key||switching){end();return}const put=[];for(const x of tips){const [sx,sy]=iso(x.ci,x.cj);let y=Math.round(sy-x.h-6);for(const p of put)if(Math.abs(p[0]-sx)<130&&Math.abs(p[1]-y)<28)y=p[1]-30;put.push([sx,y]);x.d.style.left=Math.round(sx)+'px';x.d.style.top=y+'px'}raf=requestAnimationFrame(loop)};loop(); /* labels that would overlap stack upwards */
 setTimeout(()=>{for(const x of tips)x.d.classList.add('out');setTimeout(end,600)},6500)}
{const g=greet;greet=function(){g();setTimeout(roomTips,1600)}}
{const base=openMenu;openMenu=function(){base();{const t=$('menu').querySelector('b');if(t)t.textContent=theme.lodge?'Cocoa bar':theme.bar?'Bar menu':'Café menu';$('menu').setAttribute('aria-label',t?.textContent||'Menu')}$('menu-note').textContent=theme.lodge?'On the house · the urn is always hot':theme.bar?'On the house · the bar is pouring':'On the house · the coffee machine is brewing'}}
// Emotes, audit A (owner, 2026-11-03: "yes"): the Emotes panel has Moves (Wave, Dance, Sit) and all 24 of Blip's own
// animated faces (blip-emoticons.js). Hovering a face shows its name and typing code; clicking sends the code like a
// message, so every Blip sees it. A message that is just one face code pops that face over the Blip (not a text bubble);
// faces still work while focusing in the Study, where typing is locked ("chat turns to emotes").
const faceOf=t=>{t=String(t||'').trim();const hit=window.BlipEmo?.codes?.find(([k])=>k===t);return hit?BlipEmo.LIST.find(e=>e.id===hit[1])||null:null};
function facePop(e,f){const d=el('div','face-pop');d.setAttribute('aria-hidden','true');d.append(BlipEmo.canvas(f.id,40));document.body.append(d);const t0=performance.now(),key=roomKey;
 const loop=t=>{if(!d.isConnected)return;if(state!=='room'||switching||roomKey!==key){d.remove();return}const [x,head]=headOf(e);d.style.left=Math.round(x)+'px';d.style.top=Math.round(head-6)+'px';if(t-t0>3200){d.classList.add('out');setTimeout(()=>d.remove(),400);return}requestAnimationFrame(loop)};requestAnimationFrame(loop)}
{const base=say;say=function(e,text){const f=faceOf(BlipWorldMessage.clean(text));if(!f||!e)return base(e,text);facePop(e,f);logChat(e.me?'You':e.name,e.colour,`${f.name} ${f.code}`);sfx.chat();if(e===me&&typeof coachDone==='function')coachDone('say')}}
// A2 Emotes menu (owner-approved still Design/ui/a2-emotes.png, 2026-12-09): the faces are the approved pixel faces from
// game-art/ui-emotes.png (same order as BlipEmo.LIST); the hovered or focused one fills the preview strip with its name and code.
if(window.BlipEmo){const box=$('em-faces'),tip=$('em-tip'),nm=$('em-name'),big=$('em-big');
 const at=(i,k=1)=>`${-(i%6)*40*k}px ${-(48+Math.floor(i/6)*40)*k}px`,show=(f,i)=>{if(nm)nm.textContent=f.name;tip.textContent=`Type ${f.code}`;if(big){big.style.setProperty('--at',at(i,1.5));big.style.setProperty('--at1',at(i))}};
 box.replaceChildren(...BlipEmo.LIST.map((f,i)=>{const b=el('button','em-face');b.type='button';b.setAttribute('role','menuitem');b.setAttribute('aria-label',`${f.name} (${f.code})`);b.title=`${f.name} · ${f.code}`;
  const fi=el('i','em-fi');fi.setAttribute('aria-hidden','true');fi.style.setProperty('--at',at(i));b.append(fi);
  const go=()=>show(f,i);b.onmouseenter=go;b.onfocus=go;b.onclick=()=>{sayAll(f.code);closeEmotes()};return b}));show(BlipEmo.LIST[0],0)}
// Map overlays (owner, 2026-11-04: a text box "cut off at the top"): the map fills the window by cropping, so its own top
// and right edges can be off screen. The Where-to bar, the first-visit ribbon and Back / Exit world sit inside the part
// you can actually see.
function placeMapOverlays(){if(!MAP.open)return;const box=$('map-box'),r=box.getBoundingClientRect(),sc=(box.offsetWidth?r.width/box.offsetWidth:1)||1;
 const cutT=Math.max(0,-r.top)/sc,cutR=Math.max(0,r.right-innerWidth)/sc,cutL=Math.max(0,-r.left)/sc; /* how much of the map is off screen, in the box's own pixels */
 const put=(id,css)=>{const el=$(id);if(el&&el.parentNode===box)Object.assign(el.style,css)};
 put('map-intro',{top:(14+cutT)+'px'});put('map-exit',{top:(12+cutT)+'px',right:(12+cutR)+'px'});put('map-bar',{top:(12+cutT)+'px',left:(12+cutL)+'px'})}
{const base=openMap;openMap=function(...a){const r=base.apply(this,a);requestAnimationFrame(placeMapOverlays);return r}}
addEventListener('resize',()=>requestAnimationFrame(placeMapOverlays));setInterval(()=>{if(MAP.open)placeMapOverlays()},800);
if(MAP.open){$('map').append($('map-exit'));requestAnimationFrame(placeMapOverlays)} /* the first-arrival map opened before this file finished */
// The wallet tile (owner, 2026-11-04: coin count option C): a pixel coin over your coins; clicking opens the Shop.
$('btn-stars').onclick=()=>{if(roomKey==='arcade'){openCounter();return}toast('Trade your stars at the Star Counter in the Arcade.')};paintStars();
$('btn-wallet').onclick=()=>{if(!$('shop').hidden&&shopTab==='today'){closePanels();return}openShop('today')};
{const b=$('btn-wallet'),e=b.querySelector('.emo');if(e){const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg');sv.setAttribute('viewBox','0 0 10 10');sv.setAttribute('class','pix');sv.setAttribute('aria-hidden','true');sv.setAttribute('shape-rendering','crispEdges');
 const P={k:'#1a1030',y:'#ffd84a',w:'#fff1b8',o:'#e0a020'};['...kkkk...','..kyyyyk..','.kywwyyok.','kyywyyyyok','kyyyoyyyok','kyyyoyyyok','kyyyyyyyok','.kyyyyyok.','..kooook..','...kkkk...'].forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='.')return;const q=document.createElementNS(NS,'rect');q.setAttribute('x',x);q.setAttribute('y',y);q.setAttribute('width',1);q.setAttribute('height',1);q.setAttribute('fill',P[ch]);sv.append(q)}));e.replaceWith(sv)}}
// The top-right controls as one strip (owner, 2026-11-04: Exit world "seems like an after thought"): full screen, volume and
// Exit world share one frame like the bottom bar, the same height, with dividers; each has a pixel icon.
{const pix=(rows,pal)=>{const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg');sv.setAttribute('viewBox','0 0 10 10');sv.setAttribute('class','pix');sv.setAttribute('aria-hidden','true');sv.setAttribute('shape-rendering','crispEdges');
  rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='.')return;const q=document.createElementNS(NS,'rect');q.setAttribute('x',x);q.setAttribute('y',y);q.setAttribute('width',1);q.setAttribute('height',1);q.setAttribute('fill',pal[ch]);sv.append(q)}));return sv};
 const P={y:'#ffe58a',k:'#1a1030',w:'#c9b8f0',p:'#ff7ac8'};
 const box=document.createElement('div');box.id='hud-tools';$('hud').append(box);box.append($('btn-window'),$('btn-sound'),$('leave'));
 { /* Settings and Feedback (owner, 2026-12-11: "feedback button on home screen and in settings menu"). The web had no
    settings menu, so a gear before Exit world opens one: Send feedback, Volume, Support Blip on Ko-fi. Send feedback opens a card in the
    game's style whose answers go to the owner's Google Form (Very Normal Things: Game Feedback, game BLIPONLINE). */
  const gear=document.createElement('button');gear.id='btn-settings';gear.type='button';gear.title='Settings';gear.setAttribute('aria-label','Settings');gear.setAttribute('aria-expanded','false');
  gear.append(pix(['....yy....','.yy.yy.yy.','.yyyyyyyy.','..yy..yy..','yyy....yyy','yyy....yyy','..yy..yy..','.yyyyyyyy.','.yy.yy.yy.','....yy....'],P));$('leave').before(gear);
  const sp=document.createElement('div');sp.id='setp';sp.setAttribute('role','dialog');sp.setAttribute('aria-label','Settings');sp.hidden=true;$('hud').append(sp);
  const row=(icon,label,fn)=>{const b=document.createElement('button');b.type='button';b.className='set-row';const i=document.createElement('i');i.textContent=icon;i.setAttribute('aria-hidden','true');b.append(i,label);b.onclick=fn;return b};
  const tip=document.createElement('a');tip.className='set-row';tip.href='https://ko-fi.com/verynormalthings';tip.target='_blank';tip.rel='noopener';{const i=document.createElement('i');i.textContent='♥';i.setAttribute('aria-hidden','true');tip.append(i,'Support Blip on Ko-fi')}
  const head=document.createElement('b');head.textContent='Settings';
  sp.append(head,row('✎','Send feedback',()=>{closePanels();openFeedback()}),row('♪','Volume',()=>{closePanels();$('soundp').hidden=false;$('btn-sound').setAttribute('aria-expanded','true')}),tip);
  gear.onclick=()=>{const open=sp.hidden;closePanels();if(open){sp.hidden=false;gear.setAttribute('aria-expanded','true')}};
const FB_FORM='https://docs.google.com/forms/d/e/1FAIpQLSeY9huRVFNUKRM3ujrtKJGb_j_esDrmpov5pwEU7NM3Q3gEHw/formResponse',FB_KINDS=[['bug','I found a bug','Bug'],['idea','I have an idea','Idea'],['level',"It's too hard or too easy",'Too hard / easy'],['love','I loved it!','Loved it'],['hi','Just saying hi','Say hi']];
  function sendFeedbackForm(kind,text,email){const b=new URLSearchParams({'entry.317843983':'BLIPONLINE','entry.2094198103':kind,'entry.1496690299':text,'entry.1884896066':email||''});
    return fetch(FB_FORM,{method:'POST',mode:'no-cors',body:b})}
  const fb=document.createElement('form');fb.id='fbp';fb.setAttribute('role','dialog');fb.setAttribute('aria-label','Send feedback');fb.hidden=true;$('hud').append(fb);
  fb.innerHTML='<b>Send feedback</b><p class="fb-lead">Tell us what you loved, what broke, or what you want next. Every note gets read.</p><span class="fb-q">What kind is it?</span><div class="fb-kinds" role="radiogroup" aria-label="What kind is it?"></div><label for="fb-note" class="fb-q">Your feedback</label><textarea id="fb-note" maxlength="1700" rows="5" placeholder="Type here…"></textarea><label for="fb-email" class="fb-q">Your email <small>(optional, if you want a reply)</small></label><input id="fb-email" type="email" maxlength="120" autocomplete="email"><p id="fb-say" role="status" aria-live="polite"></p><div class="fb-acts"><button type="button" id="fb-cancel">Cancel</button><button type="submit" id="fb-send">Send</button></div>';
  const kinds=fb.querySelector('.fb-kinds'),ICON={bug:['..k..k..','...kk...','.kkkkkk.','kkkkkkkk','.kkkkkk.','kkkkkkkk','.kkkkkk.','k..kk..k'],idea:['..kkkk..','.kkkkkk.','.kkkkkk.','.kkkkkk.','..kkkk..','...kk...','..kkkk..','...kk...'],level:['...kk...','kkkkkkkk','k..kk..k','k..kk..k','kk.kk.kk','...kk...','...kk...','.kkkkkk.'],love:['.kk..kk.','kkkkkkkk','kkkkkkkk','kkkkkkkk','.kkkkkk.','..kkkk..','...kk...','........'],hi:['.k.k.k..','.k.k.k..','.k.k.kk.','.kkkkkk.','kkkkkkk.','.kkkkkk.','..kkkk..','..kkkk..']};let kind='';
  for(const [id,val,label] of FB_KINDS){const c=document.createElement('button');c.type='button';c.className='fb-kind';c.setAttribute('role','radio');c.setAttribute('aria-checked','false');c.dataset.v=val;
   const ic=document.createElementNS('http://www.w3.org/2000/svg','svg');ic.setAttribute('viewBox','0 0 8 8');ic.setAttribute('aria-hidden','true');ic.setAttribute('shape-rendering','crispEdges');ic.innerHTML=`<path fill="currentColor" d="${ICON[id].flatMap((r,y)=>[...r].map((ch,x)=>ch==='k'?`M${x} ${y}h1v1h-1z`:'')).join('')}"/>`;c.append(ic,label);c.onclick=()=>{kind=val;for(const o of kinds.children)o.setAttribute('aria-checked',String(o===c))};kinds.append(c)}
  const note=fb.querySelector('#fb-note'),mail=fb.querySelector('#fb-email'),say=fb.querySelector('#fb-say'),send=fb.querySelector('#fb-send');
  for(const el of [note,mail])el.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')closePanels();else if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))fb.requestSubmit()});
  fb.querySelector('#fb-cancel').onclick=()=>closePanels();
  window.openFeedback=function(){closePanels();say.textContent='';send.disabled=false;send.textContent='Send';fb.hidden=false;(kind?note:kinds.firstChild).focus()};
  fb.onsubmit=async e=>{e.preventDefault();const text=note.value.trim(),email=mail.value.trim();
   if(!kind){say.textContent='Pick what kind of feedback it is.';kinds.firstChild.focus();return}
   if(!text){say.textContent='Write something first.';note.focus();return}
   if(email&&!mail.checkValidity()){say.textContent='That email does not look right. Fix it or leave it empty.';mail.focus();return}
   send.disabled=true;send.textContent='Sending…';say.textContent='';
   try{await sendFeedbackForm(kind,`${text}\n\n— web · ${theme?.name||roomKey} · ${innerWidth}x${innerHeight}`,email);
    try{localStorage.setItem('blipFbNudge','sent')}catch{};$('fb-nudge')&&($('fb-nudge').hidden=true);note.value='';kind='';for(const o of kinds.children)o.setAttribute('aria-checked','false');fb.hidden=true;toast('Thanks! Your feedback went to the Blip team.')}
   catch{say.textContent='Could not send it right now. Check your internet and try again.';send.disabled=false;send.textContent='Send'}};
  { /* Playtest nudge (owner, 2026-12-11: "30 mins into playing ... a feedback popup just to encourage people to send it, make
      it appear cute but also easy to dismiss"). Counts time with the tab visible across visits; shows once, in the corner,
      never over a mini-game or an open card, and never after the player has sent feedback. */
   const LS_T='blipPlayTime',LS_N='blipFbNudge',AFTER=30*60;
   const nd=document.createElement('div');nd.id='fb-nudge';nd.setAttribute('role','status');nd.hidden=true;$('hud').append(nd);
   nd.innerHTML='<button type="button" class="nd-x" aria-label="Close">×</button><span class="nd-blip" aria-hidden="true"></span><div class="nd-txt"><b>Got a sec?</b><p>Blip is still in playtesting. A quick note about what you like or what broke helps a ton!</p><div class="nd-acts"><button type="button" class="nd-go">Send feedback</button><button type="button" class="nd-later">Keep playing</button></div></div>';
   const done=v=>{try{localStorage.setItem(LS_N,v)}catch{}},hide=()=>{nd.classList.remove('in');setTimeout(()=>nd.hidden=true,220)};
   nd.querySelector('.nd-x').onclick=nd.querySelector('.nd-later').onclick=()=>{done('later');hide()};
   nd.querySelector('.nd-go').onclick=()=>{done('opened');hide();openFeedback()};
   const busyNow=()=>!$('game').hidden||!fb.hidden||document.querySelector('#placing, body.decor-tray');
   const show=()=>{if(!nd.hidden)return;nd.hidden=false;void nd.offsetWidth;nd.classList.add('in')};
   window.blipFeedbackNudge=show;
   let t=+(localStorage.getItem(LS_T)||0);
   const tick=setInterval(()=>{if(document.hidden)return;t+=5;try{localStorage.setItem(LS_T,String(t))}catch{}
     if(localStorage.getItem(LS_N)){clearInterval(tick);return}
     if(t>=AFTER&&!busyNow()){clearInterval(tick);show()}},5000);
  }
  {const base=closePanels;closePanels=function(){base();sp.hidden=true;fb.hidden=true;gear.setAttribute('aria-expanded','false')}}}
 { /* room size (owner 2026-12-09: "change scale"): the same steps as the + - 0 keys, as buttons, remembered on this device */
  const mk=(id,label,rows,d)=>{const b=document.createElement('button');b.id=id;b.type='button';b.title=label;b.setAttribute('aria-label',label);b.append(pix(rows,P));b.onclick=()=>{zoomBy(d);try{localStorage.setItem('blipZoom',String(zoomStep))}catch{}};return b};
  $('btn-window').after(mk('btn-smaller','Make the room smaller (-)',['..........','..........','..........','..........','.yyyyyyyy.','.yyyyyyyy.','..........','..........','..........','..........'],-1),mk('btn-bigger','Make the room bigger (+)',['..........','....yy....','....yy....','....yy....','.yyyyyyyy.','.yyyyyyyy.','....yy....','....yy....','....yy....','..........'],1));
  try{const z=Math.round(+localStorage.getItem('blipZoom'));if(z&&z>=-2&&z<=6){zoomStep=z;layoutRoom()}}catch{}}
 const fs=$('btn-window');fs.replaceChildren(pix(['yyy....yyy','y........y','y........y','..........','..........','..........','..........','y........y','y........y','yyy....yyy'],P));
 const lv=$('leave');lv.replaceChildren(pix(['wwwwww....','wkkkkw....','wkkkkw..p.','wkkkkw..pp','wkkwkwpppp','wkkkkw..pp','wkkkkw..p.','wkkkkw....','wwwwww....','..........'],P),Object.assign(document.createElement('span'),{className:'lbl',textContent:'Exit world'}));lv.setAttribute('aria-label','Exit world');
 try{placeHud()}catch{}}
// Sound family wiring (owner, 2026-12-09: "Yes, wire them"). A panel coming up plays open (rising), going away plays close
// (falling); when one panel replaces another, only open plays. Any other button press plays a soft tap, unless that press
// already made a sound of its own, so nothing doubles up.
{const PANELS=new Set(['shop','style','quests','nav','menu','emotes','decor','card','soundp','queue','game'].map(id=>$(id)).filter(Boolean));
 new MutationObserver(recs=>{let opened=false,closed=false;for(const r of recs){if(!PANELS.has(r.target))continue;const was=r.oldValue!==null,now=r.target.hidden;if(was&&!now)opened=true;else if(!was&&now)closed=true}
  if(opened)sfx.open();else if(closed)sfx.close();panelMark()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
 // Tips pinned to the room (the "Click the fountain" coach, hover tips, room tips) never float over an open panel
 // (owner 2026-12-10: "click the fountain is floating on top, make sure these dont happen"): body.panel-open hides them.
 const MAPP=$('map');function panelMark(){document.body.classList.toggle('panel-open',[...PANELS].some(p=>!p.hidden)||!!(MAPP&&!MAPP.hidden))}
 if(MAPP)PANELS.has(MAPP)||new MutationObserver(panelMark).observe(MAPP,{attributes:true,attributeFilter:['hidden']});panelMark();
 document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(!b||b.disabled)return;const t0=performance.now();setTimeout(()=>{if(lastSound<t0-5)sfx.tap()},0)},true)}
// ---- The sign-up hatch, "Shooting star" (owner 2026-12-10; star-hatch.js, Design/hatch/b3-storyboard.png). A new account's
// first visit (signin.js rolled the Blip at sign-up and sent them to the Plaza): the night map, the falling star, the
// capsule over the real fountain, the reveal; then the Blip is saved to the account (web-auth.js claimLook). If saving fails
// the roll stays put and the hatch plays again next time, with the same Blip. ?starhatch=<look> or ?starhatch=roll plays
// it for checking on any page (nothing is saved).
{const A=window.BlipWebAuth,demo=q.get('starhatch'),pend=!demo&&q.get('transport')==='supabase'&&A?.pendingHatch?.(localStorage),sess=pend&&A.load(localStorage);
 const mine=!!(pend&&sess&&(!pend.email||pend.email===String(sess.session.user.email||'').toLowerCase()));
 const look=demo?(demo==='roll'?BlipHatch.roll().look:BlipLooks.valid(demo)):mine?pend.look:null;
 if(look&&window.BlipStarHatch){
  if(roomKey!=='plaza'){const u=new URL(location.href);u.searchParams.set('room','plaza');location.replace(u)}
  else{hatchHideMe=true;
   window.BlipStarHatch.run({look,hooks:{
    fountain(){if(state!=='room'||switching||roomKey!=='plaza')return null;const f=(theme.furni||[]).find(x=>x[0]==='fountain');if(!f)return null;
     const [x,y]=iso(f[1]+(f[3]-1)/2,f[2]+(f[4]-1)/2),r=$('world').getBoundingClientRect();return {x:r.left+x,y:r.top+y,w:f[3]*room.TW}},
    sprite:lk=>BlipLooks.canvas(art,BlipLooks.valid(lk),'Excited',1),
    dataUrl:lk=>BlipLooks.dataUrl(art,BlipLooks.valid(lk)),
    sfx:n=>{try{sfx[n]?.()}catch{}},
    reveal(lk){myLook=BlipLooks.valid(lk);lastTracked='';if(demo)return;try{localStorage.setItem('blipLook',myLook)}catch{}
     A.claimLook({request:window.BlipOnlineConfig.supabaseRequest,storage:localStorage,look:myLook}).then(got=>{if(got&&got!==myLook){myLook=BlipLooks.valid(got);lastTracked='';try{localStorage.setItem('blipLook',myLook)}catch{}}})
      .catch(()=>toast('Your Blip isn’t saved to your account yet. It will try again next time you come back.'))},
    done(){hatchHideMe=false;try{sfx.pop()}catch{}setTimeout(()=>{try{coachStart()}catch{}},700)}}})}}}
})();
