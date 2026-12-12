// Production artwork layered beneath live game state. These plates are derived from the owner's approved references.
// Coordinates are normalized against each complete cabinet image, independent of the physics coordinate system.
(function(root){'use strict';
const VIEW={
 flappy:{aspect:1,plate:true,field:[.039,.039,.922,.884],hud:{score:[.233,.094]}}, /* G3 approved plate */
 duck:{aspect:176/136,plate:true,field:[.0273,.239,.9455,.6426],hud:{time:[.15,.0845]}}, /* G7 approved plate */
 ddr:{aspect:112/122,plate:true,field:[.0268,.151,.875,.554],hud:{score:[.821,.08]}}, /* G4 approved still (art/looks.px.js look_game_plate) */
 latte:{aspect:4/3,plate:true,field:[.2335,.127,.533,.6765],hud:{score:[.1375,.45],friend:[.8625,.45]}}, /* G6 approved plate */
 stars:{aspect:4/3,plate:true,field:[.04,.132,.92,.809],hud:{score:[.21,.085],time:[.85,.085]}}, /* G1 approved plate (art/games.px.js game_stars_plate) */
 dance:{aspect:4/3,plate:true,field:[0,0,1,1],hud:{score:[.21,.085],time:[.85,.085]}}, /* G2 approved plate */
 order:{aspect:176/144,plate:true,field:[8/176,6/144,160/176,132/144],hud:{score:[.159,.0798],time:[.352,.0798]}} /* G8 approved plate: 1 game px = 1 still unit, offset 8, 6 */
};
// Live pieces cut from the approved stills by art/tools/game-plates.py (game-art/live.png); the table is written there.
const LIVE=/*live*/{"stars.star":[0,0,44,78],"stars.basket":[46,0,120,48],"dance.friend":[168,0,68,83],"dance.dot":[238,0,28,27],"flappy.lamp":[268,0,40,44],"flappy.up":[310,0,76,412],"flappy.down":[388,0,76,412],"ddr.a2":[466,0,60,57],"ddr.a0":[528,0,57,60],"ddr.a3":[587,0,57,60],"ddr.a1":[646,0,60,57],"ddr.friend":[708,0,68,71],"latte.btn":[778,0,24,23],"latte.you":[804,0,38,38],"latte.them":[844,0,38,38],"duck.duck":[884,0,120,63],"duck.pad":[1006,0,50,50],"duck.steam":[1058,0,64,60],"order.heart":[1124,0,34,33],"order.heartOff":[1160,0,34,33],"order.latte":[1196,0,45,40],"order.matcha":[1243,0,48,39],"order.cocoa":[1293,0,48,54],"order.boba":[1343,0,43,56]}/*/live*/;
function live(g,name,x,y,w,h){const r=LIVE[name],im=asset('live');if(!r||!loaded(im))return false;g.drawImage(im,r[0],r[1],r[2],r[3],x,y,w,h);return true}
// Part of a live piece: rows f0..f1 (0 = top, 1 = bottom) of it into the box, for columns of any height.
function liveCrop(g,name,f0,f1,x,y,w,h){const r=LIVE[name],im=asset('live');if(!r||!loaded(im)||h<=0)return false;const sy=r[1]+r[3]*f0,sh=Math.max(1,r[3]*(f1-f0));g.drawImage(im,r[0],sy,r[2],sh,x,y,w,h);return true}
// A live piece at its own size (4 still pixels = 1 unit), centred on cx, cy.
function liveC(g,name,cx,cy,k=1){const r=LIVE[name];if(!r)return false;const w=r[2]/4*k,h=r[3]/4*k;return live(g,name,cx-w/2,cy-h/2,w,h)}
// Look number i of the game's real Blips (world.js window.blipLook), feet on the bottom edge of the box.
function look(g,i,x,y,w,h){const c=root.blipLook?.(i);if(!c)return false;const s=Math.min(w/c.width,h/c.height),dw=c.width*s,dh=c.height*s;g.drawImage(c,x+(w-dw)/2,y+h-dh,dw,dh);return true}
// The player's own Blip (world.js window.blipMe), fitted into the box with its feet on the bottom edge.
function me(g,x,y,w,h){const c=root.blipMe?.();if(!c)return false;const s=Math.min(w/c.width,h/c.height),dw=c.width*s,dh=c.height*s*(g._blipSpriteRatio||1);g.drawImage(c,x+(w-dw)/2,y+h-dh,dw,dh);return true}
const images=new Map();let atlas=null,bounds=null;
function asset(name){if(images.has(name))return images.get(name);const image=new Image();image.src='game-art/'+name+'.png';images.set(name,image);return image}
function loaded(im){return !!im?.complete&&im.naturalWidth>0}
function atlasBounds(){atlas=atlas||asset('sprites');if(bounds||!loaded(atlas))return bounds;const cv=document.createElement('canvas');cv.width=atlas.naturalWidth;cv.height=atlas.naturalHeight;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(atlas,0,0);const w=cv.width,h=cv.height,cw=w/4,ch=h/4;bounds=[];
 try{const d=g.getImageData(0,0,w,h).data;for(let n=0;n<16;n++){const x0=Math.floor(n%4*cw);let y0=Math.floor(Math.floor(n/4)*ch),x1=Math.floor(x0+cw),y1=Math.floor(y0+ch);
 // Tall source ornaments cross the nominal row boundary; keep both caps without capturing them in the coins below.
 if(n>=8&&n<=10){y0=Math.floor(h*.48);y1=Math.floor(h*.79);}if(n>=12&&n<=14)y0=Math.floor(h*.79);if(n===6)x1=Math.floor(w*.77);
 let l=x1,r=x0,t=y1,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(d[(y*w+x)*4+3]>35){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}bounds.push(r>=l&&b>=t?{x:l,y:t,w:r-l+1,h:b-t+1}:{x:x0,y:y0,w:cw,h:ch})}}
 catch{for(let n=0;n<16;n++)bounds.push({x:n%4*cw,y:Math.floor(n/4)*ch,w:cw,h:ch})}return bounds}
function sprite(g,n,x,y,w,h,stretch=false){const b=atlasBounds()?.[n];if(!b)return false;let dw=w,dh=h;if(!stretch){const s=Math.min(w/b.w,h/b.h);dw=b.w*s;dh=b.h*s}dh*=g._blipSpriteRatio||1;g.drawImage(atlas,b.x,b.y,b.w,b.h,x+(w-dw)/2,y+(h-dh)/2,dw,dh);return true}
const faces=new Map();function face(n=0){if(faces.has(n))return faces.get(n);if(!atlasBounds())return null;const c=document.createElement('canvas');c.width=c.height=180;const g=c.getContext('2d');sprite(g,n,0,0,180,180);const url=c.toDataURL();faces.set(n,url);return url}
function column(g,x,y,w,h,topCap=false){const b=atlasBounds()?.[8];if(!b||h<=0)return false;const cap=Math.min(h,6),sourceCap=b.h*.14;g.drawImage(atlas,b.x,b.y+sourceCap,b.w,b.h-sourceCap*2,x,topCap?y+cap:y,w,Math.max(0,h-cap));g.drawImage(atlas,b.x,topCap?b.y:b.y+b.h-sourceCap,b.w,sourceCap,x,topCap?y:y+h-cap,w,cap);return true}
function number(g,value,x,y,scale=3){if(root.BlipGacha?.text){root.BlipGacha.text(g,String(value),x,y,{align:'center',scale,color:'#ffe799',shadow:'#271336'});return}g.fillStyle='#ffe799';g.font='bold 18px monospace';g.textAlign='center';g.fillText(String(value),x,y)}
function overlay(g,kind,values,S,T){
 if(kind==='duck'&&VIEW.duck.plate){const w=t=>root.BlipGacha?.text?.(g,t[0],t[1]*S,t[2]*T,{align:'center',scale:1.5,color:'#fcfbf8'});w(['YOU',.599,.0647]);w(['FRIEND',.625,.1058]);
  for(const [key,y,c,l] of [['progress',.0743,'#fdd94a','#fdf0a0'],['friendProgress',.1154,'#694db1','#b9a4ee']]){if(values[key]==null)continue;const f=Math.max(0,Math.min(1,values[key]));g.fillStyle=c;g.fillRect(S*.693,T*y,S*.2045*f,T*.0162);g.fillStyle=l;g.fillRect(S*.693,T*y,S*.2045*f,T*.004)}return}
 if(kind==='duck')for(const [key,y,c] of [['progress',.234,'#ffe568'],['friendProgress',.279,'#6cecff']]){if(values[key]==null)continue;g.fillStyle=c;g.fillRect(S*.523,T*y,S*.322*Math.max(0,Math.min(1,values[key])),T*.012)}
 if(kind==='ddr'&&VIEW.ddr.plate){const k=S/112,f=Math.max(0,Math.min(1,(values.combo||0)/30)),h=47.6*f*k;if(h>0){g.fillStyle='#d8922a';g.fillRect(97.7*k,84.8*k-h,4.6*k,h);g.fillStyle='#fdd94a';g.fillRect(97.7*k,84.8*k-h,3.6*k,h);g.fillStyle='#fdf0a0';g.fillRect(97.7*k,84.8*k-h,1.2*k,h)}
  me(g,22*k,76*k,24*k,33.4*k);live(g,'ddr.friend',61.5*k,91.4*k,17*k,17.75*k);return}
 if(kind==='ddr'){for(const x of [.139,.861])for(const [label,y]of [['COMBO',.321],['ACCURACY',.406]])number(g,label,S*x,T*y,1);number(g,'YOU',S*.139,T*.236,1);number(g,'FRIEND / BEST',S*.861,T*.236,1);number(g,values.accuracy==null?'—':values.accuracy+'%',S*.139,T*.435,1);number(g,'—',S*.861,T*.35,1);number(g,'—',S*.861,T*.435,1);}
 if(kind==='latte'&&VIEW.latte.plate){const k=S/160;number(g,'YOU',.1375*S,.281*T,2);number(g,String(values.them||'Blip').toUpperCase().slice(0,6),.8625*S,.281*T,2);for(let c=0;c<7;c++)number(g,c+1,(50+10*c)*k,.7835*T,1.5);
  if(values.hover>=0)live(g,'latte.btn',(47+10*values.hover)*k,101.7*k,6*k,5.75*k);g.save();g.beginPath();g.rect(0,0,S,80*k);g.clip();me(g,12*k,57*k,20*k,24.5*k);g.restore();return}
 if(kind==='latte'){for(const [x,n,c]of [[.155,11,'#171d46'],[.86,12,'#3c202d']]){g.fillStyle=c;g.fillRect((x-.039)*S,.345*T,.078*S,.102*T);sprite(g,n,(x-.028)*S,.358*T,.056*S,.072*T);}const words=(values.turn||'YOUR TURN').split(' ');number(g,words[0],S*.82,T*.565,1.5);number(g,words[1]||'',S*.82,T*.61,1.5);}
 if(kind==='dance'&&VIEW.dance.plate){number(g,'X'+(values.combo??0),S*.85,T*.882,2);if(root.BlipGacha?.text)root.BlipGacha.text(g,'TAP',S*.1375,T*.882,{align:'center',scale:2,color:'#180c3a'});return}
 if(kind==='dance'){for(const [x,label,val,color]of [[.20,'YOU',values.score,'#ff70d8'],[.80,'COMBO',values.combo,'#57e8ff']]){g.fillStyle='#21103cee';g.fillRect((x-.10)*S,.23*T,.20*S,.13*T);g.strokeStyle=color;g.lineWidth=2;g.strokeRect((x-.10)*S,.23*T,.20*S,.13*T);g.strokeStyle='#ffe6fb';g.lineWidth=.5;g.strokeRect((x-.095)*S,.235*T,.19*S,.12*T);number(g,label,x*S,.246*T,1);number(g,val??0,x*S,.28*T,3);}}
}
function create(cv,kind,{width,height}){const v=VIEW[kind];if(!v)return null;const im=asset(kind),S=512,T=S/v.aspect;cv.width=S*2;cv.height=T*2;cv.classList.add('reference-canvas');cv.style.width='';cv.style.height='';cv.style.aspectRatio=String(v.aspect);cv.style.setProperty('--reference-aspect',String(v.aspect));const g=cv.getContext('2d');g.imageSmoothingEnabled=false;let open=false;
 const api={kind,view:v,point(e){return mapPoint(e,cv.getBoundingClientRect(),v.field,width,height)},ready:()=>loaded(im),
 begin(){if(open){g.restore();open=false;}g._blipSpriteRatio=1;g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,S,T);if(!loaded(im)){g.fillStyle='#21133a';g.fillRect(0,0,S,T);g.fillStyle='#fff0d5';g.font='16px sans-serif';g.textAlign='center';g.fillText(im.complete?'Artwork unavailable':'Loading game artwork…',S/2,T/2);return false}g.drawImage(im,0,0,S,T);const [x,y,w,h]=v.field;g.save();g.beginPath();g.rect(x*S,y*T,w*S,h*T);g.clip();g.translate(x*S,y*T);g.scale(w*S/width,h*T/height);g._blipSpriteRatio=(w*S/width)/(h*T/height);open=true;return true},
 end(values={}){if(open){g.restore();open=false}g._blipSpriteRatio=1;for(const [key,pos]of Object.entries(v.hud)){let val=values[key];if(val==null)continue;if(key==='time')val=Number(val).toFixed(kind==='duck'?1:0);number(g,val,pos[0]*S,pos[1]*T,['ddr','stars','order','latte','duck','flappy','dance'].includes(kind)?2:3)}overlay(g,kind,values,S,T)},sprite:(...args)=>sprite(g,...args),live:(...args)=>live(g,...args),liveC:(...args)=>liveC(g,...args),look:(...args)=>look(g,...args),liveCrop:(...args)=>liveCrop(g,...args),me:(...args)=>me(g,...args),column:(...args)=>column(g,...args)};cv._referenceScene=api;asset('sprites');asset('live');return api}
function mapPoint(e,b,field,width,height){if(!b.width||!b.height)return null;const u=(e.clientX-b.left)/b.width,t=(e.clientY-b.top)/b.height,[x,y,w,h]=field;if(u<x||u>x+w||t<y||t>y+h)return null;return [(u-x)/w*width,(t-y)/h*height]}
function decorate(box,kind){const cv=box.querySelector('canvas.mini-canvas');if(!cv?._referenceScene)return false;box.classList.add('reference-scene');box.dataset.reference=kind;const game=box.closest('#game');if(game){game.classList.add('reference-popup');game.dataset.reference=kind}return true}
function whack(box){
 const board=box.querySelector('.whack-board');if(!board)return false;
 const image=asset('whack'),cv=document.createElement('canvas');cv.className='reference-canvas';cv.width=1024;cv.height=768;cv.style.setProperty('--reference-aspect','1.333333');cv.setAttribute('aria-hidden','true');box.prepend(cv);box.classList.add('reference-scene','reference-whack');box.closest('#game')?.classList.add('reference-popup');
 const holes=[...board.children];for(let k=0;k<holes.length;k++){const row=Math.floor(k/3),col=k%3;Object.assign(holes[k].style,{left:([.3125,.5,.6875][col]*100)+'%',top:([.355,.509,.663][row]*100)+'%',width:'15%',height:'13.4%'})}box.classList.add('plate'); /* G5 approved plate: a window above each hole the Blip rises through */
 let score=0,seconds=20;const draw=()=>{const g=cv.getContext('2d');g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,512,384);if(loaded(image)){g.drawImage(image,0,0,512,384);number(g,score,512*.21,384*.085,2);number(g,seconds,512*.85,384*.085,2)}};
 image.addEventListener('load',draw,{once:true});box._referenceWhack=(s,t)=>{score=s;seconds=t;draw()};draw();asset('sprites');return true;
}
root.BlipGameScenes={create,decorate,whack,sprite,face,VIEW,asset,loaded,mapPoint};if(typeof module!=='undefined')module.exports={VIEW,mapPoint};
})(typeof self!=='undefined'?self:globalThis);
