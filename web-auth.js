// Web sign-in for Blip: keeps the session in this browser, refreshes it, and starts the live connection for ?transport=supabase.
// Account calls are the desktop's own blip-online.cjs (loaded as BlipOnlineModule by web-live.js), so the web and the app sign in identically.
// The session lives in localStorage (a browser has no OS key store): it is a refresh token for this one browser, and signing out clears it.
(function(root){
'use strict';
const KEY='blipWebSession',UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,LOOK_RE=/^[a-z0-9][a-z0-9-]{0,31}$/;
const REFRESH_EVERY_MS=10*60*1000,SIGNIN_PAGE='signin.html';

// {session,profile} from storage, or null when nothing usable is there.
function load(storage){
  try{
    const v=JSON.parse(storage.getItem(KEY)||'null'),s=v&&v.session;
    if(!s||typeof s.access_token!=='string'||typeof s.refresh_token!=='string'||!UUID_RE.test(String(s.user&&s.user.id)))return null;
    const p=v.profile||{};
    return {session:s,profile:{displayName:String(p.displayName||'').slice(0,40),look:LOOK_RE.test(String(p.look||''))?p.look:'blip'}};
  }catch{return null}
}
function save(storage,session,profile){try{storage.setItem(KEY,JSON.stringify({session,profile}));return true}catch{return false}}
function clear(storage){try{storage.removeItem(KEY)}catch{}}

// Signs in with email and password and stores the result. Rejects with a sentence a person can act on.
async function signIn({online,storage,email,password}){
  const session=await online.signIn({email,password});
  if(!session)throw new Error('Sign in did not work. Try again.');
  let profile=null;try{profile=await online.profile(session)}catch{}
  const p={displayName:(profile&&profile.displayName)||String(email).split('@')[0].slice(0,24),look:profile&&LOOK_RE.test(String(profile.look))?String(profile.look):'blip'};
  save(storage,session,p);
  return {session,profile:p};
}

// The sign-up hatch (star-hatch.js): the Blip rolled at sign-up becomes the account's. lock_blip
// (supabase/proposed/2026-10-29_hatch.sql) when the server has it: it keeps an account's existing Blip, so its answer wins.
// Without it, the profile's own look column (supabase/schema.sql lets a player update their own row). Returns the look kept.
const HATCH_KEY='blipHatchPending';
function pendingHatch(storage){try{const v=JSON.parse(storage.getItem(HATCH_KEY)||'null');return v&&LOOK_RE.test(String(v.look))?{email:String(v.email||''),look:String(v.look)}:null}catch{return null}}
function setPendingHatch(storage,email,look){try{storage.setItem(HATCH_KEY,JSON.stringify({email:String(email||'').trim().toLowerCase(),look}))}catch{}}
async function claimLook({request,storage,look}){
  const v=load(storage);if(!v||!LOOK_RE.test(String(look)))return null;const s=v.session;let got=null;
  try{got=await request('/rest/v1/rpc/lock_blip',{method:'POST',body:{p_look:look},token:s.access_token})}catch{}
  if(typeof got!=='string'||!LOOK_RE.test(got)){
    await request(`/rest/v1/profiles?id=eq.${encodeURIComponent(s.user.id)}`,{method:'PATCH',body:{look},token:s.access_token,headers:{Prefer:'return=minimal'}});got=String(look)}
  save(storage,s,{...v.profile,look:got});try{storage.removeItem(HATCH_KEY)}catch{}
  return got;
}

async function signOut({online,storage}){const v=load(storage);clear(storage);if(v)try{await online.signOut(v.session)}catch{}}

// A transport that can be handed to createWorldWin before the session is known to be fresh: calls wait for the real one.
function lazyTransport(ready){
  let real=null;const queue=[];
  const run=(m,a)=>{if(real)return real[m](...a);queue.push([m,a])};
  ready.then(t=>{real=t;for(const [m,a] of queue.splice(0))try{t[m](...a)}catch{}},()=>{});
  return {joinChannel:(...a)=>run('joinChannel',a),track:(...a)=>run('track',a),sendChannel:(...a)=>run('sendChannel',a),leaveChannel:(...a)=>run('leaveChannel',a),stop:()=>{queue.length=0;real&&real.stop&&real.stop()}};
}

// Keeps the stored session fresh and tells the live connection about new tokens. Returns a stop function.
function keepFresh({online,storage,getLive,onExpired,timers,now=()=>Date.now()}){
  let stopped=false;
  const tick=async()=>{
    const v=load(storage);if(!v||stopped)return;
    try{
      const s=await online.fresh(v.session,now());
      if(stopped)return;
      if(!s){clear(storage);onExpired();return}
      if(s!==v.session){save(storage,s,v.profile);const live=getLive();live&&live.updateToken&&live.updateToken(s)}
    }catch{/* offline: try again next time */}
  };
  const h=timers.setInterval(tick,REFRESH_EVERY_MS);
  return ()=>{stopped=true;timers.clearInterval(h)};
}

function boot({q,deps,createWorldWin,supabaseTransport,root:r=root}){
  const online=r.BlipOnlineModule,storage=r.localStorage,go=()=>r.location.replace(SIGNIN_PAGE);
  const v=load(storage);if(!v){go();return}
  const me={id:v.session.user.id,name:v.profile.displayName,look:v.profile.look};
  let live=null;
  const timers={setInterval:(...a)=>r.setInterval(...a),clearInterval:(...a)=>r.clearInterval(...a)};
  // refresh first when the token is about to expire, so the socket never starts with a dead token
  const ready=online.fresh(v.session).then(s=>{
    if(!s){clear(storage);go();throw new Error('expired')}
    if(s!==v.session)save(storage,s,v.profile);
    live=supabaseTransport(s);return live;
  });
  ready.catch(e=>{if(e.message!=='expired')r.console&&r.console.warn('Blip Online: '+e.message)});
  const transport=lazyTransport(ready);
  r.worldWin=createWorldWin({transport,me,label:'Blip Online',deps,storage,warn:m=>r.console&&r.console.warn(m)});
  // the shop, coins, stars, wishes and advent doors on the real account (web-shop.js)
  if(r.BlipWebShop&&r.BlipOnlineConfig)r.worldWin.shop=r.BlipWebShop.forSession({request:r.BlipOnlineConfig.supabaseRequest,token:()=>load(storage)?.session?.access_token});
  keepFresh({online,storage,getLive:()=>live,onExpired:go,timers});
  r.addEventListener('pagehide',()=>transport.stop());
  r.blipSignOut=async()=>{transport.stop();await signOut({online,storage});go()};
}

const api={KEY,HATCH_KEY,load,save,clear,signIn,signOut,lazyTransport,keepFresh,boot,pendingHatch,setPendingHatch,claimLook};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BlipWebAuth=api;
})(typeof globalThis!=='undefined'?globalThis:this);
