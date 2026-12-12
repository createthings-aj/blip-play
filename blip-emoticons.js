// Blip's emoticons (owner, 2026-10-18): 24 animated faces in the style of the classic messenger smileys, drawn here in
// code from scratch (no artwork copied from any emoticon set), in Blip's warmer colours. Typed codes such as :) ;) (H)
// stay as text in the message, so every Blip draws them and older copies still show the code.
// BlipEmo.LIST = [{id, code, name}], BlipEmo.canvas(id, px) -> an animated <canvas>, BlipEmo.render(text) -> a fragment.
(function(root){
const TAU=Math.PI*2;
const LIST=[
 ['smile',':)','Smile'],['grin',':D','Big grin'],['wink',';)','Wink'],['tongue',':P','Tongue out'],['sad',':(','Sad'],['cry',":'(",'Crying'],
 ['angry',':@','Angry'],['surprised',':O','Surprised'],['cool','(H)','Cool'],['blush',':$','Embarrassed'],['laugh',':))','Laughing'],['love','(luv)','Heart eyes'],
 ['kiss',':*','Kiss'],['sleepy','|-)','Sleepy'],['sick','+o(','Sick'],['confused',':S','Confused'],['nerd','8-|','Nerd'],['evil','(6)','Devil'],
 ['angel','(A)','Angel'],['party','<:o)','Party'],['yes','(Y)','Thumbs up'],['no','(N)','Thumbs down'],['heart','(L)','Heart'],['broken','(U)','Broken heart']
].map(([id,code,name])=>({id,code,name}));
const byId=Object.fromEntries(LIST.map(e=>[e.id,e]));
// Old spellings and aliases people type.
const ALIAS={':-)':'smile',':-D':'grin',';-)':'wink',':-P':'tongue',':p':'tongue',':-(':'sad',':-O':'surprised',':o':'surprised',':-$':'blush',':-S':'confused',':s':'confused','(Z)':'sleepy','(K)':'kiss','<3':'heart','(h)':'cool','(y)':'yes','(n)':'no','(l)':'heart','(u)':'broken','(a)':'angel',':-*':'kiss'};
const CODES=[...LIST.map(e=>[e.code,e.id]),...Object.entries(ALIAS)].sort((a,b)=>b[0].length-a[0].length);

// face colours: warm peach-gold instead of the classic lemon yellow
const FACE=['#ffe9a3','#ffc94d','#e89a1c'],LINE='#8a4b00';
function face(g,r,t,tint){const gr=g.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r);gr.addColorStop(0,tint?.[0]||FACE[0]);gr.addColorStop(.6,tint?.[1]||FACE[1]);gr.addColorStop(1,tint?.[2]||FACE[2]);
 g.beginPath();g.arc(0,0,r,0,TAU);g.fillStyle=gr;g.fill();g.lineWidth=r*.09;g.strokeStyle=LINE;g.stroke();g.beginPath();g.ellipse(-r*.35,-r*.5,r*.25,r*.13,-.5,0,TAU);g.fillStyle='#ffffffa0';g.fill()}
const dot=(g,x,y,rx,ry=rx,c='#3a1d00')=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=c;g.fill()};
const arc=(g,x,y,r,a0,a1,w,c='#3a1d00')=>{g.beginPath();g.arc(x,y,r,a0,a1);g.lineWidth=w;g.lineCap='round';g.strokeStyle=c;g.stroke()};
const blinkK=t=>(t%3200)<120?.15:1; // eyes close briefly every few seconds
function eyes(g,r,t,{open=1}={}){const k=blinkK(t)*open;dot(g,-r*.33,-r*.18,r*.1,r*.16*k);dot(g,r*.33,-r*.18,r*.1,r*.16*k)}
function heartPath(g,x,y,s){g.beginPath();g.moveTo(x,y+s*.35);g.bezierCurveTo(x-s*1.1,y-s*.35,x-s*.55,y-s*1.05,x,y-s*.45);g.bezierCurveTo(x+s*.55,y-s*1.05,x+s*1.1,y-s*.35,x,y+s*.35)}
function hand(g,r,t,up){const b=Math.sin(t/220)*r*.07;g.save();g.translate(0,b+(up?r*.15:-r*.15));if(!up)g.scale(1,-1);g.lineWidth=r*.09;g.strokeStyle=LINE;g.fillStyle=FACE[1];g.lineJoin='round';
 g.beginPath();g.roundRect(-r*.2,-r*1.0,r*.42,r*.95,r*.21);g.fill();g.stroke(); // thumb
 g.beginPath();g.roundRect(-r*.75,-r*.25,r*1.35,r*.95,r*.3);g.fill();g.stroke(); // fist
 for(const y of [.05,.3])g.beginPath(),g.moveTo(-r*.7,r*y),g.lineTo(-r*.25,r*y),g.stroke();g.restore()}

const DRAW={
 smile(g,r,t){face(g,r);eyes(g,r,t);arc(g,0,r*.05,r*.5,.2*Math.PI,.8*Math.PI,r*.11)},
 grin(g,r,t){face(g,r);eyes(g,r,t);g.beginPath();g.moveTo(-r*.55,r*.12);g.quadraticCurveTo(0,r*.95,r*.55,r*.12);g.closePath();g.fillStyle='#5a1a00';g.fill();g.beginPath();g.moveTo(-r*.48,r*.17);g.lineTo(r*.48,r*.17);g.lineTo(r*.38,r*.32);g.lineTo(-r*.38,r*.32);g.fillStyle='#fff';g.fill()},
 wink(g,r,t){face(g,r);const w=(t%2000)<700;dot(g,-r*.33,-r*.18,r*.1,r*.16);if(w)arc(g,r*.33,-r*.12,r*.14,1.15*Math.PI,1.85*Math.PI,r*.09);else dot(g,r*.33,-r*.18,r*.1,r*.16);arc(g,0,r*.05,r*.5,.2*Math.PI,.8*Math.PI,r*.11)},
 tongue(g,r,t){face(g,r);eyes(g,r,t);arc(g,0,r*.1,r*.45,.15*Math.PI,.85*Math.PI,r*.1);const wag=Math.sin(t/180)*r*.06;g.beginPath();g.ellipse(r*.05+wag,r*.6,r*.18,r*.24,0,0,Math.PI);g.fillStyle='#ff6f9f';g.fill();g.lineWidth=r*.06;g.strokeStyle='#a3123f';g.stroke()},
 sad(g,r,t){face(g,r);eyes(g,r,t);arc(g,0,r*.75,r*.42,1.2*Math.PI,1.8*Math.PI,r*.11)},
 cry(g,r,t){face(g,r);arc(g,-r*.33,-r*.15,r*.12,1.1*Math.PI,1.9*Math.PI,r*.09);arc(g,r*.33,-r*.15,r*.12,1.1*Math.PI,1.9*Math.PI,r*.09);arc(g,0,r*.75,r*.4,1.2*Math.PI,1.8*Math.PI,r*.11);
  for(const s of [-1,1]){const f=((t/700)+(s>0?.5:0))%1;dot(g,s*r*.38,-r*.02+f*r*.8,r*.08,r*.12,'#59c6ff')}},
 angry(g,r,t){face(g,r,null,['#ffb3a0','#ff7a4d','#d4421f']);for(const s of [-1,1]){g.beginPath();g.moveTo(s*r*.55,-r*.45);g.lineTo(s*r*.15,-r*.28);g.lineWidth=r*.1;g.strokeStyle='#3a1d00';g.lineCap='round';g.stroke()}eyes(g,r,t);arc(g,0,r*.75,r*.35,1.25*Math.PI,1.75*Math.PI,r*.11);
  const p=(t/500)%1;g.globalAlpha=1-p;for(const s of [-1,1]){g.beginPath();g.arc(s*r*.75,-r*.9-p*r*.4,r*.12+p*r*.08,0,TAU);g.fillStyle='#ddd';g.fill()}g.globalAlpha=1},
 surprised(g,r,t){face(g,r);dot(g,-r*.33,-r*.2,r*.12,r*.19);dot(g,r*.33,-r*.2,r*.12,r*.19);const k=1+Math.sin(t/200)*.12;dot(g,0,r*.42,r*.16*k,r*.2*k,'#5a1a00')},
 cool(g,r,t){face(g,r);g.beginPath();g.roundRect(-r*.7,-r*.38,r*.62,r*.36,r*.12);g.roundRect(r*.08,-r*.38,r*.62,r*.36,r*.12);g.fillStyle='#1d1630';g.fill();g.fillRect(-r*.1,-r*.32,r*.2,r*.06);
  const sx=((t/1600)%1)*r*2-r;g.save();g.beginPath();g.roundRect(-r*.7,-r*.38,r*.62,r*.36,r*.12);g.roundRect(r*.08,-r*.38,r*.62,r*.36,r*.12);g.clip();g.fillStyle='#ffffff70';g.fillRect(sx,-r*.4,r*.12,r*.4);g.restore();arc(g,0,r*.1,r*.45,.25*Math.PI,.75*Math.PI,r*.1)},
 blush(g,r,t){face(g,r);eyes(g,r,t);const a=.45+.3*Math.sin(t/300);g.globalAlpha=a;dot(g,-r*.5,r*.18,r*.18,r*.1,'#ff6f9f');dot(g,r*.5,r*.18,r*.18,r*.1,'#ff6f9f');g.globalAlpha=1;g.beginPath();g.moveTo(-r*.25,r*.42);g.quadraticCurveTo(-r*.12,r*.34,0,r*.42);g.quadraticCurveTo(r*.12,r*.5,r*.25,r*.42);g.lineWidth=r*.09;g.strokeStyle='#3a1d00';g.stroke()},
 laugh(g,r,t){const s=Math.sin(t/90)*r*.05;g.save();g.translate(0,s);face(g,r);for(const x of [-1,1]){g.beginPath();g.moveTo(x*r*.5,-r*.3);g.lineTo(x*r*.18,-r*.18);g.lineTo(x*r*.5,-r*.06);g.lineWidth=r*.09;g.strokeStyle='#3a1d00';g.lineJoin='round';g.stroke()}
  g.beginPath();g.moveTo(-r*.55,r*.1);g.quadraticCurveTo(0,r*.9,r*.55,r*.1);g.closePath();g.fillStyle='#5a1a00';g.fill();g.restore()},
 love(g,r,t){face(g,r);const k=1+Math.sin(t/180)*.15;g.fillStyle='#ff3d7f';heartPath(g,-r*.33,-r*.12,r*.2*k);g.fill();heartPath(g,r*.33,-r*.12,r*.2*k);g.fill();arc(g,0,r*.08,r*.45,.2*Math.PI,.8*Math.PI,r*.1)},
 kiss(g,r,t){face(g,r);eyes(g,r,t,{open:.5});dot(g,r*.05,r*.38,r*.12,r*.1,'#ff3d7f');const f=(t/1200)%1;g.globalAlpha=1-f;g.fillStyle='#ff5fa2';heartPath(g,r*.4+f*r*.5,r*.25-f*r*.8,r*.16);g.fill();g.globalAlpha=1},
 sleepy(g,r,t){face(g,r);arc(g,-r*.33,-r*.16,r*.12,.1*Math.PI,.9*Math.PI,r*.08);arc(g,r*.33,-r*.16,r*.12,.1*Math.PI,.9*Math.PI,r*.08);dot(g,0,r*.4,r*.08,r*.08,'#5a1a00');
  const f=(t/1400)%1;g.globalAlpha=1-f;g.font=`900 ${Math.round(r*(.45+f*.3))}px system-ui,sans-serif`;g.fillStyle='#4b6bff';g.fillText('z',r*.55+f*r*.2,-r*.55-f*r*.5);g.globalAlpha=1},
 sick(g,r,t){face(g,r,null,['#e6ffb3','#b7e86b','#7fb83a']);arc(g,-r*.33,-r*.16,r*.12,1.1*Math.PI,1.9*Math.PI,r*.08);arc(g,r*.33,-r*.16,r*.12,1.1*Math.PI,1.9*Math.PI,r*.08);
  g.beginPath();for(let i=0;i<=8;i++){const x=-r*.4+i*r*.1,y=r*.4+(i%2?-1:1)*r*.06*Math.sin(t/150);i?g.lineTo(x,y):g.moveTo(x,y)}g.lineWidth=r*.09;g.strokeStyle='#3a1d00';g.stroke()},
 confused(g,r,t){face(g,r);eyes(g,r,t);g.beginPath();g.moveTo(-r*.3,r*.42);g.quadraticCurveTo(-r*.1,r*.3,r*.05,r*.45);g.quadraticCurveTo(r*.2,r*.55,r*.32,r*.38);g.lineWidth=r*.09;g.strokeStyle='#3a1d00';g.stroke();
  g.globalAlpha=.6+.4*Math.sin(t/250);g.font=`900 ${Math.round(r*.7)}px system-ui,sans-serif`;g.fillStyle='#8a4bff';g.fillText('?',r*.55,-r*.55);g.globalAlpha=1},
 nerd(g,r,t){face(g,r);for(const s of [-1,1]){g.beginPath();g.arc(s*r*.33,-r*.16,r*.24,0,TAU);g.fillStyle='#ffffffb0';g.fill();g.lineWidth=r*.08;g.strokeStyle='#3a1d00';g.stroke();dot(g,s*r*.33,-r*.16,r*.08,r*.1*blinkK(t))}
  g.beginPath();g.moveTo(-r*.1,-r*.16);g.lineTo(r*.1,-r*.16);g.stroke();arc(g,0,r*.12,r*.4,.25*Math.PI,.75*Math.PI,r*.09);g.fillStyle='#fff';g.fillRect(-r*.1,r*.48,r*.09,r*.12);g.fillRect(r*.01,r*.48,r*.09,r*.12)},
 evil(g,r,t){face(g,r,null,['#ff9fb0','#e8445f','#a3123f']);g.fillStyle='#a3123f';for(const s of [-1,1]){g.beginPath();g.moveTo(s*r*.55,-r*.7);g.quadraticCurveTo(s*r*.95,-r*1.05,s*r*.85,-r*1.25);g.quadraticCurveTo(s*r*.65,-r*1.0,s*r*.3,-r*.85);g.fill()}
  for(const s of [-1,1]){g.beginPath();g.moveTo(s*r*.55,-r*.4);g.lineTo(s*r*.15,-r*.25);g.lineWidth=r*.09;g.strokeStyle='#3a1d00';g.stroke()}eyes(g,r,t);g.beginPath();g.moveTo(-r*.45,r*.15);g.quadraticCurveTo(0,r*.65+Math.sin(t/300)*r*.05,r*.45,r*.15);g.lineWidth=r*.1;g.strokeStyle='#3a1d00';g.stroke()},
 angel(g,r,t){const b=Math.sin(t/300)*r*.06;g.beginPath();g.ellipse(0,-r*1.05+b,r*.5,r*.14,0,0,TAU);g.lineWidth=r*.12;g.strokeStyle='#ffe14d';g.shadowColor='#fff3a0';g.shadowBlur=r*.4;g.stroke();g.shadowBlur=0;face(g,r);arc(g,-r*.33,-r*.16,r*.12,.1*Math.PI,.9*Math.PI,r*.08);arc(g,r*.33,-r*.16,r*.12,.1*Math.PI,.9*Math.PI,r*.08);arc(g,0,r*.05,r*.45,.2*Math.PI,.8*Math.PI,r*.1)},
 party(g,r,t){face(g,r);eyes(g,r,t);arc(g,0,r*.05,r*.5,.15*Math.PI,.85*Math.PI,r*.11);g.beginPath();g.moveTo(-r*.35,-r*.8);g.lineTo(r*.05,-r*1.55);g.lineTo(r*.35,-r*.75);g.closePath();g.fillStyle='#59c6ff';g.fill();g.lineWidth=r*.07;g.strokeStyle='#1d5a8a';g.stroke();dot(g,r*.05,-r*1.55,r*.12,r*.12,'#ff5fa2');
  const C=['#ff5fa2','#ffe14d','#7be37b','#59c6ff'];for(let i=0;i<5;i++){const f=((t/900)+i/5)%1;g.fillStyle=C[i%4];g.fillRect(-r*.9+i*r*.45,-r*1.1+f*r*2.2,r*.1,r*.16)}},
 yes(g,r,t){hand(g,r,t,true)},
 no(g,r,t){hand(g,r,t,false)},
 heart(g,r,t){const k=1+Math.max(0,Math.sin(t/160))*.15;heartPath(g,0,r*.25,r*.95*k);const gr=g.createLinearGradient(0,-r,0,r);gr.addColorStop(0,'#ff6f9f');gr.addColorStop(1,'#d4134f');g.fillStyle=gr;g.fill();g.lineWidth=r*.08;g.strokeStyle='#7a0a2c';g.stroke()},
 broken(g,r,t){const o=Math.max(0,Math.sin(t/400))*r*.12;for(const s of [-1,1]){g.save();g.translate(s*o,0);g.beginPath();g.rect(s<0?-r*1.2:0,-r*1.2,r*1.2,r*2.4);g.clip();heartPath(g,0,r*.25,r*.95);g.fillStyle='#e8445f';g.fill();g.lineWidth=r*.08;g.strokeStyle='#7a0a2c';g.stroke();g.restore()}
  g.beginPath();g.moveTo(0,-r*.55);g.lineTo(-r*.12,-r*.2);g.lineTo(r*.1,0);g.lineTo(-r*.08,r*.3);g.lineWidth=r*.08;g.strokeStyle='#7a0a2c';g.stroke()}
};

// One animation loop for every emoticon on the page; canvases that leave the page are dropped.
const live=new Set();let looping=false;
function loop(t){looping=live.size>0;if(!looping)return;for(const c of live){if(!c.isConnected){live.delete(c);continue}paint(c,t)}requestAnimationFrame(loop)}
function paint(c,t){const g=c.getContext('2d'),s=c.width;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,s,s);g.translate(s/2,s/2+s*.04);const r=s*.36;(DRAW[c.dataset.emo]||DRAW.smile)(g,r,t+c._off)}
function canvas(id,px=20){const dpr=Math.min(2,root.devicePixelRatio||1),c=document.createElement('canvas');c.width=c.height=Math.round(px*dpr*1.15);c.style.width=c.style.height=Math.round(px*1.15)+'px';c.className='blip-emo';c.dataset.emo=byId[id]?id:'smile';c._off=Math.random()*3000;
 c.setAttribute('role','img');c.setAttribute('aria-label',byId[id]?.name||'emoticon');c.title=byId[id]?`${byId[id].name}  ${byId[id].code}`:'';paint(c,performance.now());live.add(c);if(!looping){looping=true;requestAnimationFrame(loop)}return c}
// Text -> fragment with animated emoticons for every code (longest codes first); everything else stays plain text.
function render(text,px=20){const frag=document.createDocumentFragment();let s=String(text??''),buf='';
 while(s.length){const hit=CODES.find(([code])=>s.startsWith(code));if(hit){if(buf){frag.append(buf);buf=''}frag.append(canvas(hit[1],px));s=s.slice(hit[0].length)}else{buf+=s[0];s=s.slice(1)}}
 if(buf)frag.append(buf);return frag}
root.BlipEmo={LIST,canvas,render,codes:CODES};
})(typeof window!=='undefined'?window:globalThis);
