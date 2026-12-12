// Web loading screen (owner, 2026-12-09). Stays up until the page has loaded and you are in a room or on the map, then
// fades out; it never stays longer than 20 seconds.
(()=>{const b=document.getElementById('boot');if(!b)return;const t0=Date.now();let loadedAt=0;
 addEventListener('load',()=>{loadedAt=Date.now()});
 const inWorld=()=>document.getElementById('hud')?.classList.contains('on')||document.getElementById('map')?.hidden===false;
 const tick=setInterval(()=>{const now=Date.now();if(!(now-t0>20000||(loadedAt&&now-t0>700&&(inWorld()||now-loadedAt>5000))))return;
  clearInterval(tick);b.classList.add('done');b.setAttribute('aria-busy','false');setTimeout(()=>b.remove(),600)},100)})();
