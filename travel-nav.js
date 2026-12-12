// Keep presence refreshes from replacing the controls a person is using.
(function(root){'use strict';
const stamps=new WeakMap();
function disclosure({trigger,panel,document:doc=trigger.ownerDocument}){
 const isOpen=()=>!panel.hidden;
 function close(restore=false){panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(restore&&!trigger.hidden)trigger.focus({preventScroll:true});}
 function open(){if(trigger.hidden)return;panel.hidden=false;trigger.setAttribute('aria-expanded','true');(panel.querySelector('.on:not(:disabled)')||panel.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});}
 const toggle=()=>isOpen()?close():open(),outside=e=>{if(isOpen()&&!panel.contains(e.target)&&!trigger.contains(e.target))close();};
 const blur=e=>{if(e.relatedTarget&&!panel.contains(e.relatedTarget)&&!trigger.contains(e.relatedTarget))close();};
 trigger.addEventListener('click',toggle);doc.addEventListener('pointerdown',outside);panel.addEventListener('focusout',blur);close();
 return {open,close,isOpen,destroy(){close();trigger.removeEventListener('click',toggle);doc.removeEventListener('pointerdown',outside);panel.removeEventListener('focusout',blur);}};
}
function sync(container,stamp,build,{resetScroll=false}={}){
 if(stamps.get(container)===stamp)return false;
 const active=container.ownerDocument?.activeElement,inside=active&&container.contains(active),row=inside?active.closest('[data-nav-key]'):null;
 const key=row?.dataset?.navKey,star=inside&&active.classList.contains('ml-star'),label=inside&&active.getAttribute('aria-label'),top=resetScroll?0:container.scrollTop;
 container.replaceChildren(...build());stamps.set(container,stamp);
 if(inside){const rows=[...container.querySelectorAll('[data-nav-key]')],next=key?rows.find(n=>n.dataset.navKey===key)?.querySelector(star?'.ml-star':'.ml-go'):label?[...container.querySelectorAll('button')].find(n=>n.getAttribute('aria-label')===label):null;next?.focus({preventScroll:true});}
 container.scrollTop=top;return true;
}
function animator({draw,active,frameMs=()=>1000/30,request,cancel}){
 let id=null,last=-Infinity;
 function tick(now){id=null;if(active()&&now-last>=frameMs()-1){last=now;draw(now)}id=request(tick)}
 function stop(){if(id!==null)cancel(id);id=null;}
 return {start(still=false){stop();last=-Infinity;if(still){if(active())draw(0);return;}id=request(tick)},stop};
}
root.BlipTravelNav={sync,animator,disclosure};if(typeof module!=='undefined')module.exports={sync,animator,disclosure};
})(typeof self!=='undefined'?self:globalThis);
