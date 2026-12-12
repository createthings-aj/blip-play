// The website's shop on the player's real account (owner, 2026-12-11: the big Supabase update, "Yes, all of it").
// Signed-in web players (?transport=supabase) get the same shop the desktop app has: world.js calls worldWin.shop(action,args)
// and this turns each action into the same database function main.cjs calls, plus the web extras (stars, the wish, the advent
// calendar: supabase/proposed/2026-12-11_web_extras.sql). Visitors who are not signed in keep world.js's preview wallet.
// A function the database does not have yet answers {notReady:true}, as on the desktop, so world.js falls back gracefully.
(function(root){
'use strict';
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,ITEM_RE=/^[a-z]{2,24}\.[a-z0-9]{2,16}$/;
const netError=m=>/fetch failed|network|timed? ?out|aborted|offline|load failed/i.test(String(m));

// call(name, body) -> the function's answer (throws a readable Error); zone() -> the player's time zone; uuid() -> a request id
function make({call,zone=()=>'UTC',uuid=()=>root.crypto.randomUUID(),catalog=root.BlipShop}){
  let started=false;
  const rpc=async(name,body={})=>{try{return await call(name,body)}catch(e){const m=String(e&&e.message||e).replace(/^Blip Online \d+: /,'');
    if(/could not find the function|PGRST202|schema cache/i.test(m))return {notReady:true};throw new Error(m)}};
  // rolls, gifts, claw tries and wishes keep their request id until a definite answer, so a retry is never charged twice
  const pending=new Map();
  async function once(key,name,body){let req=pending.get(key);if(!req){req=uuid();pending.set(key,req)}
    try{const v=await rpc(name,{...body,p_req:req});pending.delete(key);return v}
    catch(e){if(!netError(e.message)){pending.delete(key);throw e}throw new Error('The connection dropped, so I can’t tell if that went through. Press it again: you won’t be charged twice.')}}
  const item=id=>{const s=String(id||''),f=catalog&&catalog.find(s);if(!ITEM_RE.test(s)||!f||f.id!==s)throw new Error('Unknown item.');return s};
  const user=(id,msg)=>{const s=String(id||'');if(!UUID_RE.test(s))throw new Error(msg);return s};
  const ids=v=>(Array.isArray(v)?v:[]).map(String).filter(id=>catalog&&catalog.find(id)&&catalog.find(id).id===id).slice(0,4);
  const A={
    async state(){if(!started){const v=await rpc('shop_claim_starter').catch(()=>null);if(v&&!v.notReady)started=true}return rpc('shop_state')},
    roll:()=>once('roll','shop_roll',{}),
    visit:async()=>true,
    'earn-skate':()=>rpc('shop_earn',{p_kind:'skate',p_amount:1}).catch(()=>({added:0})),
    'first-pick-state':()=>rpc('shop_first_pick_state'),
    'first-pick':a=>{const id=item(a.item),f=catalog.find(id);if(f.variant.rarity!=='common'||f.item.kind==='extra')throw new Error('Pick a Common piece.');return rpc('shop_first_pick',{p_item:id})},
    buy:a=>rpc('shop_buy',{p_item:item(a.item)}),
    open:a=>rpc('shop_open_gift',{p_gift:user(a.id,'Unknown gift.')}),
    gift:a=>{const id=item(a.item),to=user(a.to,'Pick a friend and an item.');return once('gift:'+to+':'+id,'shop_send_gift',{p_to:to,p_item:id,p_wrap:!!a.wrap})},
    drop:()=>once('drop','shop_drop',{}),
    'arcade-state':()=>rpc('arcade_state'),
    'arcade-crane':a=>{const t=String(a.target||'');if(!ITEM_RE.test(t))throw new Error('Pick a prize first.');return once('crane:'+t,'arcade_crane',{p_target:t})},
    daily:()=>rpc('daily_status',{p_tz:zone()}),
    'daily-open':()=>rpc('daily_open',{p_tz:zone()}),
    'trade-items':a=>rpc('trade_items',{p_user:user(a.user,'Pick a friend.')}),
    'trade-list':()=>rpc('trade_list'),
    'trade-offer':a=>{const to=user(a.to,'Pick a friend.'),give=ids(a.give),get=ids(a.get);if(!give.length||!get.length)throw new Error('Pick 1 to 4 things on each side.');return rpc('trade_offer',{p_to:to,p_give:give,p_get:get})},
    'trade-respond':a=>rpc('trade_respond',{p_trade:user(a.id,'That offer is gone.'),p_accept:!!a.accept}),
    'trade-cancel':a=>rpc('trade_cancel',{p_trade:user(a.id,'That offer is gone.')}),
    friends:async()=>[],clubs:async()=>[],quests:async()=>({notReady:true}),
    // web extras
    extras:()=>rpc('extras_state',{p_tz:zone()}),
    'stars-earn':a=>rpc('stars_earn',{p_game:String(a.game||'').slice(0,16),p_score:Math.max(0,Number(a.score)||0)}),
    'stars-buy':a=>{const t=String(a.item||'');if(!ITEM_RE.test(t))throw new Error('Pick a prize.');return rpc('stars_buy',{p_item:t})},
    'stars-swap':a=>rpc('stars_swap',{p_stars:Math.max(0,Math.floor(Number(a.stars)||0))}),
    wish:()=>once('wish','make_wish',{p_tz:zone()}),
    'advent-open':a=>{const d=Math.floor(Number(a.door));if(!(d>=1&&d<=24))throw new Error('Unknown door.');return rpc('advent_open',{p_door:d,p_tz:zone()})},
  };
  return async function shop(action,args={}){const f=A[String(action||'state')];if(!f)throw new Error('Not on the web yet.');return f(args||{})};
}

// The live version: calls go to Blip Online with the stored session's token (web-auth.js keeps it fresh).
function forSession({request,token,zone}){
  return make({call:(name,body)=>{const t=token();if(!t)return Promise.reject(new Error('Sign in first.'));return request('/rest/v1/rpc/'+name,{method:'POST',body,token:t})},
    zone:zone||(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{return 'UTC'}})});
}

const api={make,forSession};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BlipWebShop=api;
})(typeof globalThis!=='undefined'?globalThis:this);
