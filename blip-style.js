// Blip Style (owner, 2026-10-30, playtest build F5): the cosmetics people would pay for, free for every playtester until
// the pay system exists. One catalogue for the world, the pet and the messenger. Everything is chosen, visible to
// friends and kept. Nothing here is random or for sale yet, and none of it changes how a game plays.
// Sources: Discord's profile effects and decorations (its best-selling cosmetics), Bongo Cat's hats, turntable.fm's DJ
// perks (see Design/research/product-research-2026-10-29.md).
(function(root){
const PLAYTEST=true; // every Plus item is unlocked while Blip is in playtest
// Hats: pixel rows on Blip's 30-wide sprite grid, centred on the head; '.' is clear, letters are the hat's palette.
const HATS={
 none:{name:'No hat'},
 party:{name:'Party Hat',pal:{a:'#ff7ac8',b:'#ffe58a',c:'#59f0ff',k:'#1a1030'},rows:['....c....','...kak...','...aba...','..kbabk..','..ababa..','.kbababk.','.aaaaaaa.','kkkkkkkkk']},
 beanie:{name:'Beanie',pal:{a:'#ff5a5a',b:'#ffd0d0',k:'#1a1030'},rows:['.....b.....','....kkk....','..kaaaaak..','.kaaaaaaak.','kaaaaaaaaak','kbbbbbbbbbk','kkkkkkkkkkk']},
 crown:{name:'Crown',pal:{a:'#ffc93d',b:'#fff0a8',r:'#ff5a8a',k:'#1a1030'},rows:['k...k...k','kb.kak.bk','kakaaakak','kaarabraa','kaaaaaaak','kkkkkkkkk']},
 headphones:{name:'Headphones',pal:{a:'#6a55b0',b:'#ff7ac8',c:'#59f0ff',k:'#1a1030'},rows:['......kkkkkkkkkkkk......','....kkaaaaaaaaaaaakk....','...kaa............aak...','..ka................ak..','.ka..................ak.','kkkk................kkkk','kbbk................kbbk','kbck................kcbk','kbck................kcbk','kbbk................kbbk','kkkk................kkkk'],drop:9}, /* band hugs the head, cups at the sides beside the eyes (owner 2026-12-09: they sat on the eyes) */
 flower:{name:'Flower',pal:{a:'#ff9ad8',b:'#ffe58a',g:'#5fd068',k:'#1a1030'},rows:['..a.a..','.aaaaa.','aabbbaa','.aaaaa.','..a.a..','...g...','..gg...']},
 halo:{name:'Halo',pal:{a:'#fff0a8',b:'#ffc93d'},rows:['..aaaaaaa..','.ab.....ba.','..aaaaaaa..'],float:3,glow:'#ffe58a'},
 witch:{name:'Witch Hat',pal:{a:'#5a3a9a',b:'#ffc93d',k:'#1a1030'},rows:['.......kk..','......kak..','.....kaak..','....kaaak..','...kaaaak..','...kbbbbk..','..kaaaaaak.','kkaaaaaaaakk','kkkkkkkkkkkk']},
 cat:{name:'Cat Ears',pal:{a:'#3a3548',b:'#ff9ad8',k:'#1a1030'},rows:['k............k','kak........kak','kabk......kbak','kaak......kaak','kkkk......kkkk']}, /* on top of the head, not on the brow */
 cowboy:{name:'Cowboy Hat',pal:{a:'#b5794a',b:'#7a4a26',c:'#ffe58a',k:'#1a1030'},rows:['....kkkkkk....','...kaaaaaak...','...kaaaaaak...','...kccccccck..','kkkaaaaaaaaakkk','.kkbbbbbbbbbkk.']},
 cap:{name:'Backwards Cap',pal:{a:'#4aa8ff',b:'#ffffff',k:'#1a1030'},rows:['...kkkkkk...','..kaaaaaak..','.kaaaabaaak.','kaaaaaaaaaak','kkkkkkkkkkaa','..........kk']},
 bow:{name:'Big Bow',pal:{a:'#ff5a8a',b:'#ffd0e0',k:'#1a1030'},rows:['kk.....kk','kak...kak','kabkkkbak','kaakbkaak','kak.k.kak','kk.....kk']},
 // Christmas hats (owner 2026-12-10): advent calendar only (xmas), and each waits for the owner's fit approval on every Blip
 santa:{name:'Santa Hat',xmas:true,pal:{a:'#e0443e',b:'#a02a2a',w:'#ffffff',s:'#d8d4e8',k:'#1a1030'},rows:['......kkk.....','.....kaaak....','....kaaaabkkk.','...kaaaaabkwwk','..kaaaaaaakwsk','..kaaaaaabbkk.','.kkkkkkkkkkk..','kwwwwwwwwwwwk.','kwswwswwswwsk.','.kkkkkkkkkkk..']},
 antlers:{name:'Reindeer Antlers',xmas:true,pal:{a:'#b5794a',b:'#e8c49e',k:'#1a1030'},rows:['k.k........k.k','kbk.k....k.kbk','.kakbk..kbkak.','..kaak..kaak..','...kak..kak...','...kak..kak...','..kkkk..kkkk..']},
 snowcrown:{name:'Snowflake Crown',xmas:true,pal:{a:'#8fd8ff',b:'#ffffff',w:'#c9b8f0',k:'#1a1030'},rows:['b....b....b','kb..kbk..bk','.kak.a.kak.','..kaabaak..','.kaaaaaaak.','kwawawawawk','kkkkkkkkkkk']},
 sprout:{name:'Sprout Crown',pal:{a:'#5fd068',b:'#c8f5c0',k:'#1a1030'},rows:['.a.....a.','aba...aba','.ka.a.ak.','..kabak..','...kkk...']}};
// Chat bubbles: in the world and in the messenger
const BUBBLES={
 kit:{name:'Night Plum',fill:'#2a1d52',edge:'#4a3a82',ink:'#1a1030',text:'#f2ecff'},
 candy:{name:'Candy',fill:'#ff9ad8',edge:'#ff5aa8',ink:'#7a1d5a',text:'#3a0a2a'},
 cloud:{name:'Cloud',fill:'#ffffff',edge:'#c9d8ff',ink:'#5a6aa0',text:'#2a2a4a'},
 neon:{name:'Neon',fill:'#0a1a2a',edge:'#59f0ff',ink:'#59f0ff',text:'#e9fdff',glow:'#59f0ff'},
 terminal:{name:'Terminal',fill:'#050a05',edge:'#9dff4a',ink:'#2a4a10',text:'#9dff4a',mono:true},
 starry:{name:'Starry',fill:'#16123a',edge:'#ffe58a',ink:'#0a0820',text:'#fff7d6',stars:true},
 gold:{name:'Gold',fill:'#ffd84a',edge:'#e0a020',ink:'#5a3a06',text:'#3a2406'},
 mint:{name:'Mint',fill:'#c8f5e8',edge:'#5fe0c0',ink:'#2a6a5a',text:'#123a30'}};
// Name effects (name tag, bubble name, messenger name)
const NAMES={none:{name:'Plain'},rainbow:{name:'Rainbow'},glow:{name:'Glow'},gold:{name:'Gold'},sparkle:{name:'Sparkle'}};
// Dances (the Dance emote and the Dance-off)
const DANCES={bounce:{name:'Bounce'},spin:{name:'Spin'},wiggle:{name:'Wiggle'},robot:{name:'Robot'},float:{name:'Float'}};
// The Club's light show and the DJ booth while your song plays
const LIGHTS={classic:{name:'Classic',cols:['#ff5fd2','#59f0ff','#ffe58a']},aurora:{name:'Aurora',cols:['#5fe0c0','#a77bff','#59f0ff']},sunset:{name:'Sunset',cols:['#ff8f78','#ffc93d','#ff5a8a']},
 hearts:{name:'Hearts',cols:['#ff7ac8','#ffd0ec','#ff5a8a'],shape:'heart'},lasers:{name:'Lasers',cols:['#9dff4a','#59f0ff','#ff5fd2'],shape:'laser'},
 hall:{name:'Laser Hall',cols:['#59f0ff','#ff5fd2','#7be37b'],shape:'hall'},rave:{name:'Rave Cave',cols:['#ff2d55','#59f0ff','#a78bfa'],shape:'rave'},lounge:{name:'Lounge',cols:['#ffb27a','#ffd8a8','#ff8f78'],shape:'lounge'}};
const BOOTHS={classic:{name:'Classic',deck:'#2a2440',trim:'#ff5fd2'},neon:{name:'Neon',deck:'#0a1a2a',trim:'#59f0ff'},gold:{name:'Gold Vinyl',deck:'#3a2406',trim:'#ffc93d'},candy:{name:'Candy',deck:'#7a1d5a',trim:'#ffd0ec'},forest:{name:'Forest',deck:'#1a2e1a',trim:'#9dff4a'}};
// The now-playing pill
const PILLS={kit:{name:'Night Plum'},cassette:{name:'Cassette'},vinyl:{name:'Vinyl'},neon:{name:'Neon'},sunset:{name:'Sunset'}};
// Profile card frames
const FRAMES={kit:{name:'Pink Pixel',a:'#ff7ac8',b:'#1a1030'},gold:{name:'Gold',a:'#ffc93d',b:'#5a3a06'},galaxy:{name:'Galaxy',a:'#a77bff',b:'#0a0820',stars:true},holo:{name:'Holo',a:'#59f0ff',b:'#063345',holo:true},candy:{name:'Candy',a:'#ff9ad8',b:'#7a1d5a'},forest:{name:'Forest',a:'#9dff4a',b:'#1a2e1a'}};
const SLOTS=[
 {key:'h',label:'Hats',set:HATS,def:'none'},{key:'b',label:'Bubbles',set:BUBBLES,def:'kit'},{key:'n',label:'Name',set:NAMES,def:'none'},
 {key:'d',label:'Dance',set:DANCES,def:'bounce'},{key:'l',label:'Club lights',set:LIGHTS,def:'classic'},{key:'k',label:'DJ booth',set:BOOTHS,def:'classic'},
 {key:'p',label:'Now playing',set:PILLS,def:'kit'},{key:'f',label:'Card frame',set:FRAMES,def:'kit'}];
const DEFAULT={...Object.fromEntries(SLOTS.map(s=>[s.key,s.def])),s:'auto'};
const SCREENS=new Set(['auto','mint','butter','rose','sky','sunset','teal','slate','plum','midnight']);
// A style from anywhere (storage, a friend's presence): only known ids survive
function clean(v){const out={...DEFAULT};if(v&&typeof v==='object')for(const s of SLOTS)if(typeof v[s.key]==='string'&&s.set[v[s.key]])out[s.key]=v[s.key];if(v&&typeof v.s==='string'&&SCREENS.has(v.s))out.s=v.s;return out}
const KEY='blipStyle';
function load(){try{return clean(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{return {...DEFAULT}}}
function save(v){const c=clean(v);try{localStorage.setItem(KEY,JSON.stringify(c))}catch{}return c}
const unlocked=()=>PLAYTEST; // the pay system replaces this later; owned items stay owned
// Draw a hat. ctx: 2D context; cx: the sprite's centre x; top: the y of the top of Blip's head; px: one sprite pixel.
// grow: columns added (or, below 0, taken away) at the middle of the hat, so it sits wider or narrower on a Blip (blip-hat-fit.js).
function widen(rows,n){n=Math.max(-6,Math.min(8,Math.round(n)||0));if(!n)return rows;return rows.map(r=>{let s=r;for(let i=0;i<Math.abs(n);i++){const m=s.length>>1;if(n>0)s=s.slice(0,m)+s[m]+s.slice(m);else if(s.length>5)s=s.slice(0,m)+s.slice(m+1)}return s})}
function drawHat(ctx,id,cx,top,px,t=0,grow=0){const h=HATS[id];if(!h||!h.rows)return;const rows=widen(h.rows,grow),w=rows[0].length,H=rows.length,x0=Math.round(cx-w*px/2),lift=(h.float||0)*px+(h.float?Math.round(Math.sin(t/500))*px:0),y0=Math.round(top-H*px+(h.drop!=null?h.drop*px:h.wide?Math.round(H*.55)*px:px)-lift);
 ctx.save();if(h.glow){ctx.shadowColor=h.glow;ctx.shadowBlur=6*px}for(let r=0;r<H;r++)for(let c=0;c<w;c++){const ch=rows[r][c];if(ch==='.')continue;ctx.fillStyle=h.pal[ch]||'#000';ctx.fillRect(x0+c*px,y0+r*px,px,px)}ctx.restore()}
// A name's colour this frame (canvas) for an effect
function nameColour(fx,base,t){if(fx==='rainbow')return `hsl(${(t/8)%360},90%,70%)`;if(fx==='gold')return '#ffd84a';if(fx==='glow')return '#bff9ff';if(fx==='sparkle')return (Math.floor(t/180)%5)?base:'#ffffff';return base}
// The top of the head on the sprite: the first row at least 10 pixels wide (below the sprout), cached per art
let topCache=null;function headTop(art){if(topCache&&topCache.art===art)return topCache.v;const f=(art.frames&&(art.frames.Happy||Object.values(art.frames)[0]))||[];let v=0;for(let y=0;y<f.length;y++){const row=f[y];const n=typeof row==='string'?row.replace(/[. ]/g,'').length:Array.isArray(row)?row.filter(Boolean).length:0;if(n>=10){v=y;break}}topCache={art,v};return v}
// Badges (playtest build F4; Habbo's badges: status earned by doing, never bought). 7x7 pixel icons.
const BADGES={
 playtester:{name:'Playtester',desc:'Here before launch',pal:{a:'#ff7ac8',b:'#ffe58a',k:'#1a1030'},rows:['.kkkkk.','kaaaaak','kabbbak','kabkbak','kabbbak','kaaaaak','.kkkkk.']},
 hatched:{name:'Hatched',desc:'Hatched your Blip',pal:{a:'#fff3d6',b:'#5fd068',k:'#1a1030'},rows:['..kkk..','.kaaak.','kaabaak','kabbbak','kaabaak','.kaaak.','..kkk..']},
 explorer:{name:'Explorer',desc:'Visited every place on the map',pal:{a:'#59f0ff',b:'#ffffff',k:'#1a1030'},rows:['..kkk..','.kabak.','kaabaak','kbbkbbk','kaabaak','.kabak.','..kkk..']},
 opening:{name:'Opening Act',desc:'Shared a song in The Club',pal:{a:'#ff5fd2',b:'#ffffff',k:'#1a1030'},rows:['...kkk.','...kbak','...k.k.','...k...','.kkk...','kaaak..','.kkk...']},
 headliner:{name:'Headliner',desc:'Your song played to a room of 3 or more',pal:{a:'#ffc93d',b:'#fff0a8',k:'#1a1030'},rows:['k..k..k','kbkakbk','kaaaaak','kaabaak','kaaaaak','.kkkkk.','.......']},
 vibes:{name:'Good Vibes',desc:'Got 10 vibes as a DJ',pal:{a:'#ff5a8a',b:'#ffd0e0',k:'#1a1030'},rows:['.kk.kk.','kabkaak','kaaaaak','kaaaaak','.kaaak.','..kak..','...k...']},
 dancer:{name:'Floor Filler',desc:'Scored 40+ in a Dance-off',pal:{a:'#a77bff',b:'#59f0ff',k:'#1a1030'},rows:['...k...','..kak..','.kabak.','kaaaaak','.kabak.','.k.k.k.','k.....k']},
 champ:{name:'Top of the Room',desc:'First place on a room leaderboard',pal:{a:'#ffd84a',b:'#e0a020',k:'#1a1030'},rows:['kkkkkkk','kaaaaak','.kaaak.','..kak..','..kbk..','.kbbbk.','.kkkkk.']},
 focus:{name:'Deep Focus',desc:'Finished a focus session',pal:{a:'#7be37b',b:'#ffffff',k:'#1a1030'},rows:['..kkk..','.kaaak.','kaabaak','kaabbak','kaaaaak','.kaaak.','..kkk..']},
 homemaker:{name:'Home Maker',desc:'Placed 5 things in your room',pal:{a:'#ff8f78',b:'#fff3d6',k:'#1a1030'},rows:['...k...','..kak..','.kaaak.','kaaaaak','.kbkbk.','.kbkbk.','.kkkkk.']},
 stylist:{name:'Stylist',desc:'Picked a style',pal:{a:'#ff9ad8',b:'#ffffff',k:'#1a1030'},rows:['k.....k','.k...k.','..kbk..','...k...','..kak..','.kaaak.','.kkkkk.']},
 together:{name:'In Sync',desc:'Listened together from a chat',pal:{a:'#59f0ff',b:'#ff5fd2',k:'#1a1030'},rows:['.kk.kk.','kak.kbk','kak.kbk','kak.kbk','.k...k.','.......','.......']},
 crowd:{name:'Party of Four',desc:'In a room with 3 or more friends',pal:{a:'#5fd068',b:'#ffe58a',k:'#1a1030'},rows:['.k...k.','kak.kbk','.k...k.','.......','.k...k.','kbk.kak','.k...k.']},
 gifter:{name:'Generous',desc:'Sent a gift to a friend',pal:{a:'#ff5a5a',b:'#ffe58a',k:'#1a1030'},rows:['.kk.kk.','kkbkbkk','kaabaak','kkkbkkk','kaabaak','kaabaak','kkkkkkk']},
 nightowl:{name:'Night Owl',desc:'In Blip World after midnight',pal:{a:'#a77bff',b:'#ffe58a',k:'#1a1030'},rows:['..kkk..','.kaaak.','kbkakbk','kaaaaak','.kaaak.','..kkk..','.k...k.']}};
const BKEY='blipBadges';
function cleanBadges(v){return (Array.isArray(v)?v:[]).filter(id=>typeof id==='string'&&BADGES[id]).filter((id,n,a)=>a.indexOf(id)===n).slice(0,30)}
function loadBadges(){let v=[];try{v=cleanBadges(JSON.parse(localStorage.getItem(BKEY)||'[]'))}catch{}if(PLAYTEST&&!v.includes('playtester'))v.unshift('playtester');return v}
function earnBadge(id){if(!BADGES[id])return false;const v=loadBadges();if(v.includes(id))return false;v.push(id);try{localStorage.setItem(BKEY,JSON.stringify(v))}catch{}return true}
function drawIcon(ctx,rows,pal,x,y,px){for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){const ch=rows[r][c];if(ch==='.')continue;ctx.fillStyle=pal[ch]||'#000';ctx.fillRect(x+c*px,y+r*px,px,px)}}
const badgeCanvas=(id,px=3)=>{const b=BADGES[id],c=document.createElement('canvas');c.width=c.height=7*px;const x=c.getContext('2d');if(b)drawIcon(x,b.rows,b.pal,0,0,px);return c};
const api={BADGES,cleanBadges,loadBadges,earnBadge,drawIcon,badgeCanvas,PLAYTEST,HATS,BUBBLES,NAMES,DANCES,LIGHTS,BOOTHS,PILLS,FRAMES,SLOTS,DEFAULT,clean,load,save,unlocked,drawHat,nameColour,headTop};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BlipStyle=api;
})(typeof window!=='undefined'?window:globalThis);
