// Blip's room cosmetics shop (owner, 2026-10-18; trimmed 2026-10-19 to 13 decor and 4 food; 7 more decor 2026-10-20): room and food items, each in 4 to 8 colour/style variants,
// plus 6 extras. One catalogue for the world (drawing), the shop window and the database seed (supabase/proposed), so
// the prices and rarities the server enforces are the ones the shop shows. Coins only; no payments in this build.
// Rarity by variant: Common = one colour, still; Rare = two or three colours or an idle animation; Epic = a distinct
// animated style; Legendary = a unique animated effect.
(function(root){
const RARITIES=['common','rare','epic','legendary'];
const PRICE={common:300,rare:900,epic:2000,legendary:4500};
const ODDS={common:60,rare:28,epic:10,legendary:2}; // percent, shown before every roll
// the invite starter (owner, 2026-10-20): 10,000 for a code the owner handed out, 5,000 for a friend's pass-on code
const ROLL=150,PITY=30,STARTER=10000,STARTER_GUEST=5000;
// a duplicate from a roll turns back into some coins instead
const REFUND={common:40,rare:120,epic:300,legendary:700};
const EARN={focusPerMin:1,focusMax:50,checkin:20,gift:5,song:10,dayCap:300};
// colourways: [main, shade, light]
const C={orange:['#ff8a3d','#c4561a','#ffd27a'],blue:['#4aa8ff','#2366b8','#bfe3ff'],green:['#5fd068','#2f8a3a','#c8f5c0'],pink:['#ff7ac8','#c2408a','#ffd0ec'],
 purple:['#a77bff','#6440c0','#e0d0ff'],gold:['#ffc93d','#b8860b','#fff0a8'],red:['#ff5a5a','#b02a2a','#ffc4c4'],mint:['#5fe0c0','#2a9a80','#cffff2'],
 white:['#f4f1fa','#b8b2c8','#ffffff'],black:['#3a3548','#1a1724','#6a6480'],teal:['#2fc6d6','#167f8c','#bdf6fc'],brown:['#b5794a','#7a4a26','#e8c49e'],
 cream:['#fff3d6','#d6b98a','#ffffff'],lilac:['#d4b8ff','#9a78d6','#f3eaff'],sky:['#8fd8ff','#4a9ad0','#e6f7ff'],coral:['#ff8f78','#c4543e','#ffd8cc']};
// A variant: {v, name, rarity, pal, anim (idle motion), fx (special effect: glow, bubbles, sparkle, neon, rainbow, galaxy, aurora, flame, holo, starfall)}
const V=(v,name,rarity,pal,o={})=>({v,name,rarity,pal,anim:!!o.anim,fx:o.fx||null,pal2:o.pal2||null});
// the usual spread for room decor: 3 Common colours, 2 Rare, 1 Epic, 1 Legendary (7)
function decor(colours,rare,epic,leg){return [...colours.map(c=>V(c,cap(c),'common',C[c])),...rare.map(([v,name,c,c2,anim])=>V(v,name,'rare',C[c],{pal2:c2?C[c2]:null,anim})),V(epic[0],epic[1],'epic',C[epic[2]],{anim:true,fx:epic[3]}),V(leg[0],leg[1],'legendary',C[leg[2]],{anim:true,fx:leg[3]})]}
// drinks and food: 2 Common, 1 Rare, 1 Epic (4)
function snack(colours,rare,epic){return [...colours.map(c=>V(c,cap(c),'common',C[c])),V(rare[0],rare[1],'rare',C[rare[2]],{anim:true,pal2:rare[3]?C[rare[3]]:null}),V(epic[0],epic[1],'epic',C[epic[2]],{anim:true,fx:epic[3]})]}
const cap=s=>s[0].toUpperCase()+s.slice(1);
const ITEMS=[
 // Room decor (13)
 {id:'lavalamp',cat:'glow',name:'Lava Lamp',kind:'decor',w:1,d:1,variants:[V('orange','Classic Orange','common',C.orange),V('blue','Blue','common',C.blue),V('green','Green','common',C.green),V('pink','Pink','common',C.pink),
  V('purple','Purple Bubbles','rare',C.purple,{anim:true,fx:'bubbles'}),V('gold','Gold Sparkle','rare',C.gold,{anim:true,fx:'sparkle'}),V('blacklight','Black Light','epic',C.purple,{anim:true,fx:'neon'}),V('rainbow','Rainbow','legendary',C.pink,{anim:true,fx:'rainbow'})]},
 // Neon signs hang on the walls (owner, 2026-10-19): symbols only, no words
 {id:'neonsign',cat:'glow',name:'Neon Sign',kind:'decor',w:1,d:1,wall:true,variants:[V('pink','Pink Heart','common',C.pink),V('blue','Blue Star','common',C.blue),V('green','Green Moon','common',C.green),
  V('duo','Smiley','rare',C.pink,{pal2:C.blue}),V('flicker','Flicker Bolt','rare',C.orange,{anim:true}),V('heart','Beating Heart','epic',C.red,{anim:true,fx:'neon'}),V('holo','Hologram Planet','legendary',C.teal,{anim:true,fx:'holo'})]},
 {id:'aquarium',cat:'fun',name:'Mini Aquarium',kind:'decor',w:1,d:1,variants:decor(['blue','teal','green'],[['tropic','Tropical','teal','orange',true],['koi','Koi Pond','blue','red',true]],['jelly','Jellyfish Glow','purple','neon'],['abyss','Deep Abyss','black','galaxy'])},
 {id:'goldplant',cat:'plants',name:'Gold Plant',kind:'decor',w:1,d:1,variants:decor(['gold','green','white'],[['rose','Rose Gold','coral','gold',false],['sway','Swaying','green',null,true]],['crystal','Crystal Leaf','teal','sparkle'],['sun','Sun Bloom','gold','flame'])},
 {id:'floorrug',cat:'furniture',name:'Floor Rug',kind:'decor',w:2,d:2,flat:true,variants:decor(['red','blue','cream'],[['checker','Checker','black','white',false],['stripe','Stripes','pink','sky',false]],['shag','Glow Shag','purple','neon'],['magic','Magic Carpet','red','aurora'])},
 {id:'beanchair',cat:'furniture',name:'Bean Bag Chair',kind:'decor',w:1,d:1,variants:decor(['pink','blue','green'],[['two','Two-Tone','orange','cream',false],['squish','Squishy','lilac',null,true]],['cloud','Cloud Puff','white','sparkle'],['galaxy','Galaxy','black','galaxy'])},
 {id:'retrotv',cat:'tech',name:'Retro TV',kind:'decor',w:1,d:1,variants:decor(['brown','cream','red'],[['static','Static','black',null,true],['wood','Walnut & Gold','brown','gold',false]],['cartoon','Cartoon Hour','blue','neon'],['vapor','Vaporwave','pink','holo'])},
 {id:'bookshelf',cat:'furniture',name:'Bookshelf',kind:'decor',w:1,d:1,variants:decor(['brown','white','black'],[['rainbow','Rainbow Spines','white','pink',false],['cat','Cat Nap','brown',null,true]],['spell','Spellbooks','purple','sparkle'],['library','Endless Library','gold','aurora'])},
 {id:'stringlights',cat:'glow',name:'String Lights',kind:'decor',w:1,d:1,variants:decor(['gold','white','pink'],[['multi','Multicolour','red','green',false],['twinkle','Twinkle','sky',null,true]],['chase','Chase Lights','purple','neon'],['fairy','Fairy Lights','mint','starfall'])},
 {id:'recordshelf',cat:'furniture',name:'Record Shelf',kind:'decor',w:1,d:1,variants:decor(['brown','black','white'],[['color','Coloured Vinyl','black','pink',false],['spin','Now Spinning','brown',null,true]],['gold','Gold Records','gold','sparkle'],['beats','Visualiser','purple','rainbow'])},
 {id:'arcadecab',cat:'tech',name:'Mini Arcade Cabinet',kind:'decor',w:1,d:1,variants:decor(['red','blue','black'],[['attract','Attract Mode','purple',null,true],['twin','Two Player','red','blue',false]],['neon','Neon Runner','pink','neon'],['high','High Score','gold','starfall'])},
 {id:'cactus',cat:'plants',name:'Cactus Pot',kind:'decor',w:1,d:1,variants:decor(['green','mint','teal'],[['bloom','In Bloom','green','pink',false],['dance','Dancing Cactus','green',null,true]],['glow','Glow Cactus','mint','neon'],['desert','Desert Sunset','orange','flame'])},
 {id:'polaroids',cat:'glow',name:'Polaroid Wall',kind:'decor',w:1,d:1,variants:decor(['white','cream','black'],[['tape','Washi Tape','white','pink',false],['flip','Flip Through','sky',null,true]],['fame','Hall of Fame','gold','sparkle'],['memories','Living Memories','lilac','holo'])},
 // More variety (owner, 2026-10-20): couches, flowers, trees, weird plush and a flat TV
 {id:'comfycouch',cat:'furniture',name:'Couch',kind:'decor',w:2,d:1,variants:decor(['blue','green','cream'],[['velvet','Velvet & Gold','purple','gold',false],['patch','Patchwork','orange','sky',false]],['cloud','Cloud Couch','white','sparkle'],['galaxy','Galaxy Lounge','black','galaxy'])},
 {id:'bloompot',cat:'plants',name:'Flower Pot',kind:'decor',w:1,d:1,variants:decor(['red','pink','gold'],[['tulips','Tulip Mix','red','gold',false],['sunflower','Nodding Sunflower','gold',null,true]],['moon','Moonflower','lilac','glow'],['phoenix','Phoenix Bloom','orange','flame'])},
 {id:'vase',cat:'plants',name:'Flower Vase',kind:'decor',w:1,d:1,small:true,variants:decor(['white','sky','coral'],[['bouquet','Wild Bouquet','white','pink',false],['roses','Swaying Roses','red',null,true]],['crystal','Crystal Roses','teal','sparkle'],['eternal','Eternal Rose','red','starfall'])},
 {id:'bigtree',cat:'plants',name:'Potted Tree',kind:'decor',w:1,d:1,variants:decor(['green','mint','orange'],[['cherry','Cherry Blossom','pink','brown',true],['lemon','Lemon Tree','green','gold',false]],['bonsai','Glow Bonsai','mint','neon'],['world','World Tree','teal','aurora'])},
 {id:'rubberduck',cat:'fun',name:'Giant Rubber Duck',kind:'decor',w:1,d:1,variants:decor(['gold','pink','blue'],[['captain','Captain Duck','gold','blue',false],['bob','Bobbing Duck','gold',null,true]],['disco','Disco Duck','purple','neon'],['cosmic','Cosmic Duck','black','galaxy'])},
 // one plush per creature, weirder as it gets rarer
 {id:'plush',cat:'fun',name:'Plush',kind:'decor',w:1,d:1,variants:[V('avocado','Avocado','common',C.green),V('mushroom','Mushroom','common',C.red),V('frog','Frog','common',C.mint),
  V('shark','Shark','rare',C.sky,{anim:true}),V('axolotl','Axolotl','rare',C.pink,{anim:true}),V('ghost','Ghost','epic',C.white,{anim:true,fx:'glow'}),V('alien','Alien','legendary',C.green,{anim:true,fx:'starfall'})]},
 {id:'flattv',cat:'tech',name:'Flat TV',kind:'decor',w:1,d:1,variants:decor(['black','white','blue'],[['movie','Movie Night','black',null,true],['game','Game On','black','pink',true]],['anime','Anime Marathon','purple','neon'],['space','Window to Space','black','galaxy'])},
 // Food (4): on the floor or on a desk
 {id:'donutsnack',cat:'snacks',name:'Donut',kind:'food',w:1,d:1,small:true,variants:snack(['pink','brown'],['sprinkle','Sprinkles','pink','sky'],['glaze','Glazed Galaxy','purple','galaxy'])},
 {id:'pizza',cat:'snacks',name:'Pizza Slice',kind:'food',w:1,d:1,small:true,variants:snack(['red','gold'],['steam','Fresh Out','red'],['spicy','Extra Spicy','red','flame'])},
 {id:'ramen',cat:'snacks',name:'Ramen Bowl',kind:'food',w:1,d:1,small:true,variants:snack(['red','white'],['steam','Steaming','orange'],['dragon','Dragon Bowl','gold','flame'])},
 {id:'popcorn',cat:'snacks',name:'Popcorn Bucket',kind:'food',w:1,d:1,small:true,variants:snack(['red','blue'],['pop','Popping','red'],['movie','Movie Night','purple','starfall'])},
 // Arcade prizes (12; owner plan 2026-10-29, A4): won at the Prize Claw and nowhere else. `arcade:true` keeps them out of the shop,
 // the capsule machine, gifts and the database seed (shop-seed.cjs); the claw's own functions (supabase/proposed/2026-10-29_arcade_crane.sql)
 // grant them. They still draw in rooms, so friends can see them.
 {id:'trophy',cat:'fun',name:'Pixel Trophy',kind:'decor',w:1,d:1,arcade:true,variants:[V('bronze','Bronze','common',C.brown),V('silver','Silver','rare',C.white,{anim:true}),V('gold','Gold','epic',C.gold,{anim:true,fx:'sparkle'}),V('rainbow','Rainbow','legendary',C.pink,{anim:true,fx:'rainbow'})]},
 {id:'joylamp',cat:'glow',name:'Joystick Lamp',kind:'decor',w:1,d:1,small:true,arcade:true,variants:[V('pink','Pink','common',C.pink),V('cyan','Cyan','common',C.teal),V('neon','Neon','rare',C.mint,{anim:true,fx:'neon'}),V('rgb','Colour Cycle','epic',C.purple,{anim:true,fx:'rainbow'})]},
 {id:'prizeshelf',cat:'furniture',name:'Capsule Shelf',kind:'decor',w:1,d:1,arcade:true,variants:[V('wood','Wood','common',C.brown),V('pastel','Pastel','rare',C.lilac,{pal2:C.pink}),V('candy','Candy','epic',C.coral,{anim:true,fx:'sparkle'}),V('galaxy','Galaxy','legendary',C.purple,{anim:true,fx:'galaxy'})]},
 // Extras (6): one style each
 {id:'pinkbubble',name:'Pink Bubble Text',kind:'extra',slot:'bubble',variants:[V('pink','Pink Bubble Text','common',C.pink)]},
 {id:'glitter',name:'Glitter Outline',kind:'extra',slot:'outline',variants:[V('gold','Glitter Outline','rare',C.gold,{anim:true,fx:'sparkle'})]},
 {id:'pixelburst',name:'Pixel Burst',kind:'extra',slot:'bump',variants:[V('multi','Pixel Burst','rare',C.pink,{anim:true})]},
 {id:'rainbowtrail',name:'Rainbow Trail',kind:'extra',slot:'trail',variants:[V('rainbow','Rainbow Trail','legendary',C.pink,{anim:true,fx:'rainbow'})]},
 {id:'giftconfetti',name:'Gift Box Confetti',kind:'extra',slot:'wrap',variants:[V('confetti','Gift Box Confetti','rare',C.gold,{anim:true})]},
 {id:'sparkleenter',name:'Sparkle Entrance',kind:'extra',slot:'entrance',variants:[V('sparkle','Sparkle Entrance','epic',C.gold,{anim:true,fx:'sparkle'})]},
 // Wish cosmetics (owner 2026-12-10, docs/proposal-wish-and-frostfall.md): only the Plaza fountain gives these. `wish:true` keeps
 // them out of the shop, the capsule machine, gifts and the claw, like the arcade prizes.
 {id:'ripplestep',name:'Ripple Step',kind:'extra',slot:'ripple',wish:true,variants:[V('water','Ripple Step','rare',C.blue,{anim:true})]},
 {id:'pennybubble',name:'Penny Bubble',kind:'extra',slot:'penny',wish:true,variants:[V('gold','Penny Bubble','rare',C.gold)]},
 {id:'wishbubble',name:'Wishing Bubble',kind:'extra',slot:'wishbubble',wish:true,variants:[V('pop','Wishing Bubble','rare',C.blue,{anim:true})]},
 {id:'fountainhalo',name:'Fountain Halo',kind:'extra',slot:'halo',wish:true,variants:[V('drops','Fountain Halo','epic',C.blue,{anim:true})]},
 {id:'wishingstar',name:'Wishing Star',kind:'extra',slot:'wishstar',wish:true,variants:[V('star','Wishing Star','legendary',C.gold,{anim:true,fx:'sparkle'})]},
 // Christmas cosmetics (owner 2026-12-10, approved list in docs/proposal-wish-and-frostfall.md part 3): only the Trailhead Hut advent
 // calendar gives these. `xmas:true` keeps them out of the shop, the capsule machine, gifts, the claw and the database seed. The two
 // hats (Santa Hat, Reindeer Antlers) live in blip-style.js HATS and wait for the owner's per-Blip fit approval.
 {id:'candycanebubble',name:'Candy Cane Bubble',kind:'extra',slot:'candybubble',xmas:true,variants:[V('stripe','Candy Cane Bubble','common',C.red)]},
 {id:'gingerbubble',name:'Gingerbread Bubble',kind:'extra',slot:'gingerbubble',xmas:true,variants:[V('iced','Gingerbread Bubble','common',C.brown)]},
 {id:'jinglebump',name:'Jingle Bump',kind:'extra',slot:'jingle',xmas:true,variants:[V('bells','Jingle Bump','common',C.gold)]},
 {id:'peppermintwrap',name:'Peppermint Wrap',kind:'extra',slot:'peppermint',xmas:true,variants:[V('swirl','Peppermint Wrap','common',C.red)]},
 {id:'snowtrail',name:'Snowflake Trail',kind:'extra',slot:'snowtrail',xmas:true,variants:[V('flakes','Snowflake Trail','rare',C.white,{anim:true})]},
 {id:'frostybubble',name:'Frosty Bubble',kind:'extra',slot:'frostbubble',xmas:true,variants:[V('ice','Frosty Bubble','rare',C.sky)]},
 {id:'twinklelights',name:'Twinkle Lights',kind:'extra',slot:'twinkle',xmas:true,variants:[V('string','Twinkle Lights','rare',C.gold,{anim:true})]},
 {id:'snowballpop',name:'Snowball Pop',kind:'extra',slot:'snowpop',xmas:true,variants:[V('burst','Snowball Pop','rare',C.white,{anim:true})]},
 {id:'sleighbell',name:'Sleigh Bell Entrance',kind:'extra',slot:'sleighbell',xmas:true,variants:[V('entrance','Sleigh Bell Entrance','epic',C.gold,{anim:true})]},
 {id:'aurora',name:'Aurora Outline',kind:'extra',slot:'aurora',xmas:true,variants:[V('outline','Aurora Outline','epic',C.mint,{anim:true})]},
 {id:'snowangel',name:'Snow Angel Entrance',kind:'extra',slot:'snowangel',xmas:true,variants:[V('wings','Snow Angel Entrance','legendary',C.white,{anim:true,fx:'sparkle'})]},
 {id:'starsleigh',name:'Little Elf',kind:'extra',slot:'starsleigh',xmas:true,variants:[V('trail','Little Elf','legendary',C.gold,{anim:true,fx:'sparkle'})]},
 {id:'minitree',cat:'plants',name:'Mini Tree',kind:'decor',w:1,d:1,small:true,xmas:true,variants:[V('decor','Mini Tree','common',C.green,{anim:true})]},
 {id:'stockingshelf',cat:'furniture',name:'Christmas Stocking',kind:'decor',w:1,d:1,wall:true,xmas:true,variants:[V('decor','Christmas Stocking','common',C.red)]},
 {id:'snowglobe',cat:'fun',name:'Snow Globe',kind:'decor',w:1,d:1,small:true,xmas:true,variants:[V('decor','Snow Globe','common',C.sky,{anim:true})]},
 {id:'presentpile',cat:'fun',name:'Present Pile',kind:'decor',w:1,d:1,xmas:true,variants:[V('decor','Present Pile','rare',C.red,{pal2:C.green})]},
 // ten more (owner 2026-12-10: "create another 10 cosmetics, candy canes, snowflake crown, christmas wreath, sled, snowman etc."); the crown is a hat in blip-style.js
 {id:'candycanes',cat:'fun',name:'Candy Cane',kind:'decor',w:1,d:1,xmas:true,variants:[V('decor','Candy Cane','common',C.red)]},
 {id:'hotcocoa',cat:'snacks',name:'Hot Cocoa',kind:'decor',w:1,d:1,small:true,xmas:true,variants:[V('decor','Hot Cocoa','common',C.brown,{anim:true})]},
 {id:'woodsled',cat:'fun',name:'Wooden Sled',kind:'decor',w:1,d:1,xmas:true,variants:[V('decor','Wooden Sled','common',C.red)]},
 {id:'wreath',cat:'glow',name:'Christmas Wreath',kind:'decor',w:1,d:1,wall:true,xmas:true,variants:[V('decor','Christmas Wreath','rare',C.green,{anim:true})]},
 {id:'snowman',cat:'fun',name:'Snowman',kind:'decor',w:1,d:1,xmas:true,variants:[V('decor','Snowman','rare',C.white,{anim:true})]},
 {id:'ornamentbubble',name:'Ornament Bubble',kind:'extra',slot:'ornbubble',xmas:true,variants:[V('bauble','Ornament Bubble','rare',C.red)]},
 {id:'mistletoe',name:'Mistletoe',kind:'extra',slot:'mistletoe',xmas:true,variants:[V('sprig','Mistletoe','epic',C.green,{anim:true})]},
 {id:'lightreindeer',cat:'glow',name:'Light-up Reindeer',kind:'decor',w:1,d:1,xmas:true,variants:[V('decor','Light-up Reindeer','epic',C.gold,{anim:true,fx:'glow'})]},
 {id:'gingerman',cat:'fun',name:'Gingerbread Man',kind:'decor',w:1,d:1,small:true,xmas:true,variants:[V('decor','Gingerbread Man','common',C.brown,{anim:true})]},
 {id:'giftsack',cat:'fun',name:"Santa's Sack",kind:'decor',w:1,d:1,xmas:true,variants:[V('decor',"Santa's Sack",'common',C.red)]},
 {id:'nutcracker',cat:'fun',name:'Nutcracker',kind:'decor',w:1,d:1,xmas:true,variants:[V('decor','Nutcracker','rare',C.red,{anim:true})]},
 {id:'santabeard',name:'Santa Beard',kind:'extra',slot:'beard',xmas:true,variants:[V('white','Santa Beard','rare',C.white)]},
 {id:'frostybreath',name:'Frosty Breath',kind:'extra',slot:'breath',xmas:true,variants:[V('puff','Frosty Breath','common',C.white,{anim:true})]},
 {id:'gifttrail',name:'Gift Trail',kind:'extra',slot:'gifttrail',xmas:true,variants:[V('presents','Gift Trail','common',C.red,{anim:true})]},
 {id:'northstar',name:'North Star',kind:'extra',slot:'northstar',xmas:true,variants:[V('gold','North Star','epic',C.gold,{anim:true,fx:'glow'})]},
 {id:'snowcloud',name:'Snow Cloud',kind:'extra',slot:'snowcloud',xmas:true,variants:[V('flurry','Snow Cloud','legendary',C.white,{anim:true,fx:'sparkle'})]}];
// shelves in the shop and in Decorate (owner, 2026-10-20: organised, not one long scroll)
const CATS=[['furniture','Furniture'],['plants','Plants'],['fun','Plush & fun'],['tech','Tech'],['glow','Glow & art'],['snacks','Snacks']];
const BY=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
// every buyable thing: "lavalamp.blacklight"
// every buyable thing: "lavalamp.blacklight" (arcade prizes only when asked for: they are never for sale)
function entries(withArcade){const out=[];for(const it of ITEMS){if((it.arcade||it.wish||it.xmas)&&!withArcade)continue;for(const v of it.variants)out.push({id:it.id+'.'+v.v,item:it.id,v:v.v,name:it.variants.length>1&&v.name!==it.name?joinName(v.name,it.name):v.name,rarity:v.rarity,price:PRICE[v.rarity],kind:it.kind})}return out}
// a variant's name in front of the item's, sharing a word where they overlap: Rose Gold + Gold Plant = Rose Gold Plant (not "Gold Gold Plant")
function joinName(v,n){const a=v.split(' '),b=n.split(' ');for(let k=Math.min(a.length,b.length);k>0;k--)if(a.slice(-k).join(' ').toLowerCase()===b.slice(0,k).join(' ').toLowerCase())return [...a,...b.slice(k)].join(' ');return v+' '+n}
function find(id){const [item,v]=String(id||'').split('.');const it=BY[item];if(!it)return null;const va=it.variants.find(x=>x.v===v)||it.variants[0];return {item:it,variant:va,id:it.id+'.'+va.v,name:it.variants.length>1&&va.name!==it.name?joinName(va.name,it.name):va.name}}
// The Prize Claw (decisions D1: 60 coins a try, 10 tries a day, a grab is a roll with posted odds by prize rarity, and a prize is guaranteed by the 8th try)
const CRANE={PRICE:60,DAILY:10,PITY:8,GRIP:{common:40,rare:28,epic:15,legendary:6}};
const arcadePrizes=()=>entries(true).filter(e=>BY[e.item].arcade);
// the eight prizes in the machine today: 4 common, 2 rare, 1 epic, 1 legendary, shuffled by the day so the machine changes (the server accepts any arcade prize)
function clawPrizes(day){const all=arcadePrizes(),by=r=>all.filter(e=>e.rarity===r),pick=(arr,n,seed)=>{const a=arr.slice();let h=(seed*2654435761)>>>0;for(let k=a.length-1;k>0;k--){h=(Math.imul(h,1664525)+1013904223)>>>0;const j=h%(k+1);[a[k],a[j]]=[a[j],a[k]]}return a.slice(0,n)},d=Math.floor(Number(day)||0);
 const out=[...pick(by('common'),4,d+1),...pick(by('rare'),2,d+2),...pick(by('epic'),1,d+3),...pick(by('legendary'),1,d+4)];return pick(out,out.length,d+9)}
const api={RARITIES,PRICE,ODDS,ROLL,PITY,STARTER,STARTER_GUEST,CATS,REFUND,EARN,ITEMS,BY,entries,find,COLOURS:C,CRANE,arcadePrizes,clawPrizes};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BlipShop=api;
})(typeof window!=='undefined'?window:globalThis);
