// The browser version of the world's bridge, window.worldWin (Phase 1 spike of Other-Projects/Blip/Web-Transition-Plan, 2026-12-08).
// In the desktop app world.js talks to main.cjs through world-preload.cjs; in a browser this file stands in for that: the same
// function names, but joins, presence, chat and the other live events go straight to the transport. Two transports share one
// interface (joinChannel / track / sendChannel / leaveChannel):
//   - LocalTransport: BroadcastChannel between tabs of one browser. No account, no network: for developing and demoing.
//   - the real one: blip-live.cjs's Live class (Supabase Realtime), built for the browser by make-web-live.cjs.
// SPIKE LIMITS (see the report in the vault): only the events below are ported (say, bump, state, club-sync/skip/vibe, score,
// order); the rest are dropped with a console warning. What other players send is cleaned here, as main.cjs does on the desktop,
// because a browser has no trusted middle layer: server-side rules must also protect it before the web is opened to guests.
(function(root){
'use strict';
const ROOM_KEYS=['home','rooftop','cafe','arcade','study','spring','club','plaza','lodge','hill','hut','pond','lookout'],EMOTES=['wave','dance','sit'],
  DRINK_KEYS=['latte','matcha','cocoa','boba','spritz','lagoon','berry','lychee','mintcocoa','smores','cider'],FX_SLOTS=['bubble','outline','bump','trail','wrap','entrance','ripple','penny','wishbubble','halo','wishstar','candybubble','gingerbubble','jingle','peppermint','snowtrail','frostbubble','twinkle','snowpop','icicle','sleighbell','aurora','snowangel','starsleigh','ornbubble','mistletoe','snowcloud','beard','breath','gifttrail','northstar'],
  GAME_KEYS=['stars','dance','flappy','ddr','whack','latte','beat','duck','pinball','comet','orderup','tower'];
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,LOOK_RE=/^[a-z]{2,12}(-[a-z]{2})?(-k)?$/,ID_RE=/^[A-Za-z0-9_-]{1,40}$/;
// Frozen Pond skating reports, cleaned by the same rules as the game (frozen-pond.js)
const pondClean=p=>{const P=root.BlipPond||(typeof require==='function'?require('./frozen-pond.js'):null);return P?P.clean(p):null};
const toScore=v=>Math.max(0,Math.min(99999,Math.round(Number(v)||0)));
const cleanBests=b=>Object.fromEntries(GAME_KEYS.map(k=>[k,toScore(b?.[k])]));
// Browsers refuse setTimeout / setInterval called as a method of another object ("Illegal invocation"), which Node allows:
// so the timers handed to the transports are plain wrappers around the globals.
const defaultTimers=()=>({setTimeout:(...a)=>setTimeout(...a),clearTimeout:(...a)=>clearTimeout(...a),setInterval:(...a)=>setInterval(...a),clearInterval:(...a)=>clearInterval(...a)});
const STATE_EVENTS_EVERY_MS=300;
// world.js calls join() while it is still setting itself up, and its people callback needs variables declared later in the file: on the
// desktop the first people list arrives over the network, after the page has finished. So nothing is delivered until this long after join().
const READY_DELAY_MS=50; // at most one 'state' broadcast every 300 ms per person, as on the desktop

// What a player's state may contain: the same fields and limits as spaceState() in main.cjs (copied: a drift test compares them).
// deps: {style: BlipStyle, spectate: BlipSpectate}, the browser globals (or test doubles).
function spaceState(v,deps={},now=Date.now()){
  const n=x=>Math.max(0,Math.min(23,Math.round(Number(x)||0))),seat=Array.isArray(v?.seat)&&v.seat.length===2?v.seat.map(x=>Math.max(0,Math.min(10,Number(x)||0))):null;
  const since=Number(v?.since),ends=Number(v?.study?.ends),study=['focus','break'].includes(v?.study?.mode)&&Number.isFinite(ends)&&ends>now-60000&&ends<now+7200000?{mode:v.study.mode,ends}:null;
  const roomOk=ROOM_KEYS.includes(String(v?.room).replace(/~(?:[2-9]|[1-9]\d)$/,''))||/^home:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v?.room));
  return {room:roomOk?String(v.room).toLowerCase():'rooftop',ti:n(v?.ti),tj:n(v?.tj),seat,emote:EMOTES.includes(v?.emote)?v.emote:null,cup:DRINK_KEYS.includes(v?.cup)?v.cup:null,study,bests:cleanBests(v?.bests),
    since:Number.isFinite(since)&&since>0?since:0,look:String(v?.look||'blip').slice(0,12),name:String(v?.name||'').slice(0,40),fx:(Array.isArray(v?.fx)?v.fx:[]).filter(x=>FX_SLOTS.includes(x)).slice(0,32),
    sty:deps.style?.clean?deps.style.clean(v?.sty):null,bdg:deps.style?.cleanBadges?deps.style.cleanBadges(v?.bdg):[],
    fav:String(v?.fav||'').replace(/[\u0000-\u001f]/g,'').slice(0,60),dj:Math.max(0,Math.min(1e6,Math.floor(Number(v?.dj)||0))),
    ver:/^\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(String(v?.ver))?String(v.ver):'',pl:(deps.spectate?.GAMES||[]).includes(v?.pl)?v.pl:''};
}

// Tabs of one browser as a "server": each tab announces itself and its state; peers that stop answering drop out after 15 s.
class LocalTransport{
  constructor({me,BC=root.BroadcastChannel,timers=defaultTimers(),now=()=>Date.now(),beatMs=5000,staleMs=15000}={}){
    Object.assign(this,{me,BC,timers,now,beatMs,staleMs,channels:new Map()});
  }
  joinChannel(topic,{onPresence=()=>{},onBroadcast=()=>{}}={}){
    if(!this.BC)return false;
    const ch={bc:new this.BC('blip-local:'+topic),onPresence,onBroadcast,peers:new Map(),state:null,beat:null};
    this.channels.set(topic,ch);
    ch.bc.onmessage=e=>this.receive(topic,e.data);
    this.announce(topic,'hello');
    ch.beat=this.timers.setInterval(()=>{this.announce(topic,'present');this.prune(topic)},this.beatMs);
    this.emit(topic);return true;
  }
  announce(topic,t){const ch=this.channels.get(topic);if(ch)ch.bc.postMessage({t,id:this.me.id,state:ch.state})}
  emit(topic){const ch=this.channels.get(topic);if(!ch)return;
    ch.onPresence([{key:this.me.id,...(ch.state||{})},...[...ch.peers].map(([id,p])=>({key:id,...(p.state||{})}))])}
  prune(topic){const ch=this.channels.get(topic);if(!ch)return;let changed=false;
    for(const [id,p] of ch.peers)if(this.now()-p.seen>this.staleMs){ch.peers.delete(id);changed=true}
    if(changed)this.emit(topic)}
  receive(topic,m){const ch=this.channels.get(topic);if(!ch||!m||typeof m!=='object')return;
    if(m.t==='ev'){ch.onBroadcast(String(m.event),m.payload&&typeof m.payload==='object'?m.payload:{});return}
    if(!UUID_RE.test(String(m.id))||m.id===this.me.id)return;
    if(m.t==='bye'){if(ch.peers.delete(m.id))this.emit(topic);return}
    const known=ch.peers.has(m.id);ch.peers.set(m.id,{state:m.state&&typeof m.state==='object'?m.state:null,seen:this.now()});
    if(m.t==='hello'||!known)this.announce(topic,'present'); // a newcomer learns who is here at once
    this.emit(topic);
  }
  track(topic,state){const ch=this.channels.get(topic);if(!ch)return false;ch.state=state;this.announce(topic,'state');this.emit(topic);return true}
  sendChannel(topic,event,payload){const ch=this.channels.get(topic);if(ch)ch.bc.postMessage({t:'ev',event,payload})}
  leaveChannel(topic){const ch=this.channels.get(topic);if(!ch)return;this.announce(topic,'bye');this.timers.clearInterval(ch.beat);ch.bc.close();this.channels.delete(topic)}
  stop(){for(const t of [...this.channels.keys()])this.leaveChannel(t)}
}

// The real transport is blip-live.cjs's Live class itself (same method names), started with a signed-in session.
function supabaseTransport(session,{Live=root.BlipLiveModule?.Live,WebSocketImpl=root.WebSocket}={}){
  if(!Live)throw Error('web-live.js is not loaded');
  const live=new Live({WebSocketImpl,timers:defaultTimers()}); // the desktop class calls timers as methods: hand it wrappers
  if(!live.start(session))throw Error('Could not start the live connection.');return live;
}

// window.worldWin for the browser. me: {id,name,look}. storage: localStorage-like (mute list).
function createWorldWin({transport,me,topic='space:world',label='everyone online',deps={},storage=null,warn=()=>{},now=()=>Date.now(),timers=defaultTimers()}){
  const cb={people:[],event:[]};let base=[],fast=new Map(),people=[],mine=null,stateTimer=null,stateAt=0,joined=false;
  const mutedSet=()=>{try{const v=JSON.parse(storage?.getItem('blipWorldMuted')||'[]');return new Set(Array.isArray(v)?v.filter(x=>UUID_RE.test(String(x))):[])}catch{return new Set()}};
  const isMuted=id=>mutedSet().has(id);
  const clean=t=>deps.message?.clean?deps.message.clean(t):String(t||'').slice(0,60);
  let ready=false,pendingPeople=false;const pendingEvents=[];
  const publish=()=>{people=base.map(p=>({...p,...(fast.get(p.id)||{})}));if(!ready){pendingPeople=true;return}for(const f of cb.people)f(people)};
  const emit=v=>{if(!ready){pendingEvents.push(v);return}for(const f of cb.event)f(v)};
  const flush=()=>{ready=true;if(pendingPeople){pendingPeople=false;publish()}for(const v of pendingEvents.splice(0))emit(v)};
  const state=v=>spaceState(v,deps,now());
  const onPresence=list=>{
    const before=new Set(base.map(p=>p.id));
    base=(Array.isArray(list)?list:[]).filter(p=>UUID_RE.test(String(p?.key))&&p.key!==me.id).map(p=>{const st=state(p);return {...st,id:p.key,friend:false,name:st.name||'Someone'}});
    for(const id of [...fast.keys()])if(!base.some(p=>p.id===id))fast.delete(id);
    publish();
    // someone new arrived: tell them where we are now, since our presence can be up to 30 s behind
    if(mine&&base.some(p=>!before.has(p.id)))transport.sendChannel(topic,'state',{from:me.id,...mine});
  };
  const onBroadcast=(event,p)=>{
    const from=String(p?.from||'');if(!UUID_RE.test(from)||from===me.id||!base.some(x=>x.id===from))return;
    if((event==='say'||event==='bump')&&isMuted(from))return;
    const room=()=>state(p).room;
    if(event==='state'){const st=state(p);fast.set(from,{room:st.room,ti:st.ti,tj:st.tj,seat:st.seat,emote:st.emote,cup:st.cup,study:st.study,bests:st.bests,since:st.since,look:st.look,fx:st.fx,sty:st.sty,bdg:st.bdg,fav:st.fav,dj:st.dj,pl:st.pl});publish();return}
    if(event==='say')emit({event,from,room:room(),text:clean(p.text)});
    else if(event==='bump'&&p.to===me.id)emit({event,from});
    else if(event==='club-sync')emit({event,from});
    else if((event==='club-skip'||event==='club-vibe')&&ID_RE.test(String(p.id)))emit({event,from,id:String(p.id),room:room()});
    else if(event==='score'&&GAME_KEYS.includes(p.game))emit({event,from,game:p.game,score:toScore(p.score),best:!!p.best,room:room()});
    else if(event==='order'&&DRINK_KEYS.includes(p.drink)&&(p.for===from||p.for===me.id||base.some(x=>x.id===p.for)))emit({event,from,for:String(p.for),drink:p.drink,room:room()});
    else if(event==='skate'){const c=pondClean(p);if(c)emit({event,from,room:room(),...c})} // Frozen Pond: where someone is skating, about five times a second
    // not ported in the spike: club, club-add, gif, duck, spectate, screen-vote, room-*, server-kick, host-left, match, room-layout
  };
  const notYet=name=>()=>Promise.reject(Error(`${name} isn’t on the web yet.`));
  const space={
    async join(){if(!joined){joined=true;transport.joinChannel(topic,{onPresence,onBroadcast});timers.setTimeout(flush,READY_DELAY_MS)}return {me:{id:me.id,name:me.name,look:me.look},label}},
    // every call returns a Promise, as an IPC call does on the desktop: world.js chains .catch() onto track() and send()
    async track(v){
      const look=LOOK_RE.test(String(v?.look||''))?String(v.look):me.look||'blip';
      mine={...state(v),name:me.name||'',look};transport.track(topic,mine);
      if(!stateTimer){const send=()=>{stateTimer=null;stateAt=now();transport.sendChannel(topic,'state',{from:me.id,...mine})},wait=Math.max(0,STATE_EVENTS_EVERY_MS-(now()-stateAt));
        if(wait)stateTimer=timers.setTimeout(send,wait);else send()}
      return true;
    },
    async send(event,payload){
      const p=payload&&typeof payload==='object'?payload:{},ev=String(event);
      if(ev==='say')transport.sendChannel(topic,'say',{from:me.id,room:state(p).room,text:clean(p.text)});
      else if(ev==='bump'&&UUID_RE.test(String(p.to)))transport.sendChannel(topic,'bump',{from:me.id,to:String(p.to),style:'boop'});
      else if(ev==='club-sync')transport.sendChannel(topic,'club-sync',{from:me.id});
      else if((ev==='club-skip'||ev==='club-vibe')&&ID_RE.test(String(p.id)))transport.sendChannel(topic,ev,{from:me.id,id:String(p.id),room:state(p).room});
      else if(ev==='score'&&GAME_KEYS.includes(p.game))transport.sendChannel(topic,'score',{from:me.id,game:p.game,score:toScore(p.score),best:!!p.best});
      else if(ev==='order'&&DRINK_KEYS.includes(p.drink))transport.sendChannel(topic,'order',{from:me.id,for:String(p.for||me.id),drink:p.drink,room:state(p).room});
      else if(ev==='skate'){const c=pondClean(p);if(c)transport.sendChannel(topic,'skate',{from:me.id,room:state(p).room,...c})}
      else warn(`web-bridge: "${ev}" is not ported yet and was not sent`);
      return true;
    },
    onPeople(f){cb.people.push(f)},onEvent(f){cb.event.push(f)},
    async servers(){return {kind:'world',code:null,host:null,label,friends:[],hosts:[]}},
    async muted(){return [...mutedSet()]},
    async mute(v){const id=String(v?.id||'');if(!UUID_RE.test(id))throw Error('Pick someone to mute.');const s=mutedSet();v.on?s.add(id):s.delete(id);try{storage?.setItem('blipWorldMuted',JSON.stringify([...s]))}catch{}return [...s]},
    leave(){joined=false;ready=false;transport.leaveChannel?.(topic);base=[];fast.clear();pendingEvents.length=0;pendingPeople=false;for(const f of cb.people)f([])},
  };
  // anything else world.js may ask of the desktop answers "not on the web yet" instead of throwing
  const spaceProxy=new Proxy(space,{get:(t,k)=>k in t?t[k]:(typeof k==='string'&&/^on[A-Z]/.test(k)?()=>{}:notYet(String(k)))});
  // Exit world on the web (owner, 2026-12-09: "Exit world brings you back to the homepage"). The home page sends a
  // signed-in visitor straight back into the game, so a signed-in player is signed out on the way.
  const goHome=async()=>{if(typeof root.blipSignOut==='function')return root.blipSignOut();root.location?.replace?.('./')};
  return {
    space:spaceProxy,
    windowed:async()=>{},announcement:async()=>null,mapInfo:async()=>({}),onMapInfo:()=>{},onGo:()=>{},onAdmin:()=>{},onSnapshot:()=>{},
    done:async()=>goHome(),quit:async()=>goHome(),through:async()=>{},focus:async()=>{},saveRoom:async()=>true,snapshot:async()=>null,videoTitle:async()=>'',
    fullscreen:async on=>{try{if(on)await root.document?.documentElement?.requestFullscreen?.();else if(root.document?.fullscreenElement)await root.document.exitFullscreen()}catch{}},
    // not provided on the web: music (Spotify control), musicLink and videoLink (world.js resolves links itself), shop (its preview stand-in is used),
    // quests. Their absence is how world.js knows they are unavailable.
  };
}

// Where a browser tab takes its identity from while there are no web accounts yet (local mode): one per tab.
function localIdentity({storage,params,crypto=root.crypto,lookIds=[]}){
  let id=null;try{id=storage?.getItem('blipWebId')}catch{}
  if(!UUID_RE.test(String(id))){id=crypto.randomUUID();try{storage?.setItem('blipWebId',id)}catch{}}
  const name=String(params.get('name')||('Guest-'+id.slice(0,4))).slice(0,24);
  const asked=String(params.get('look')||''),pick=lookIds.length?lookIds[parseInt(id.slice(0,4),16)%lookIds.length]:'blip';
  return {id,name,look:LOOK_RE.test(asked)?asked:pick};
}

function boot(){
  const q=new URLSearchParams(root.location.search);
  if(q.get('space')!=='1'){q.set('space','1');if(!q.has('room'))q.set('room','plaza');root.location.replace(root.location.pathname+'?'+q);return}
  const deps={style:root.BlipStyle,spectate:root.BlipSpectate,message:root.BlipWorldMessage};
  if(q.get('transport')==='supabase'){root.BlipWebAuth.boot({q,deps,createWorldWin,supabaseTransport,root});return}
  const lookIds=(root.BlipLooks?.LOOKS||[]).map(l=>l?.id||l).filter(x=>typeof x==='string'&&LOOK_RE.test(x)&&x!=='aj'&&!x.startsWith('floaty'));
  const me=localIdentity({storage:root.sessionStorage,params:q,lookIds});
  const transport=new LocalTransport({me});
  root.worldWin=createWorldWin({transport,me,label:'this browser (local test)',deps,storage:root.localStorage,warn:m=>root.console?.warn(m)});
  if(q.has('debug')){ // ?debug=1 records every call the world makes in window.__bridgeCalls, and turns on world.js's preview hooks (blipWorldPreview.people / .tap)
    root.blipWorldPreview=root.blipWorldPreview||{};
    const errors=root.__bridgeErrors=[];root.addEventListener('error',e=>errors.push(String(e.message)+' @'+String(e.filename||'').split('/').pop()+':'+e.lineno));
    root.addEventListener('unhandledrejection',e=>errors.push('rejection: '+String(e.reason?.message||e.reason)));
    const calls=root.__bridgeCalls=[],sp=root.worldWin.space;
    for(const name of ['join','track','send','servers','muted','mute'])if(typeof sp[name]==='function'){const f=sp[name];sp[name]=function(...a){const c={t:Math.round(root.performance?.now?.()||0),name,arg:JSON.stringify(a).slice(0,120)};calls.push(c);const r=f.apply(this,a);Promise.resolve(r).then(()=>{c.out='ok'},e=>{c.out='REJECTED: '+String(e?.stack||e).slice(0,300)});return r}}
  }
  root.addEventListener('pagehide',()=>transport.stop());
}

const api={spaceState,defaultTimers,READY_DELAY_MS,LocalTransport,supabaseTransport,createWorldWin,localIdentity,ROOM_KEYS,GAME_KEYS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.BlipWebBridge=api;boot()}
})(typeof globalThis!=='undefined'?globalThis:this);
