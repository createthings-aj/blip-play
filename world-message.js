(function(root){
const LIMIT=60;
const clean=text=>Array.from(String(text||'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim()).slice(0,LIMIT).join('');
function wrap(text,measure,width,maxLines=3){const lines=[];let line='';for(const word of String(text).split(/\s+/)){if(!word)continue;if(line&&measure(line+' '+word)<=width){line+=' '+word;continue}if(line){lines.push(line);line=''}for(const c of Array.from(word)){if(line&&measure(line+c)>width){lines.push(line);line=''}line+=c}}if(line)lines.push(line);if(lines.length>maxLines){lines.length=maxLines;let last=lines[maxLines-1];while(last&&measure(last+'…')>width)last=Array.from(last).slice(0,-1).join('');lines[maxLines-1]=last+'…'}return lines.length?lines:['']}
const api={LIMIT,clean,wrap};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BlipWorldMessage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
