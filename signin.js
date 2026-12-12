// The front page: sign in, sign up (no invite code: owner 2026-12-09), or play as a guest.
// Guest play runs the world on this device only (play.html's local mode): online guests need anonymous sign-ins, which are
// off in Supabase, and turning them on is the owner's call in the Supabase dashboard.
(function(){
const A=window.BlipWebAuth,online=window.BlipOnlineModule,$=id=>document.getElementById(id);
const GAME='play.html?transport=supabase',GUEST='play.html?guest=1';
// A new account hatches its Blip in the Plaza first (star-hatch.js): rolled once at sign-up and kept until it is saved, so
// reloading, or confirming the email first, shows the same Blip.
const gameFor=email=>{const p=A.pendingHatch(localStorage);return p&&(!p.email||p.email===String(email||'').trim().toLowerCase())?GAME+'&room=plaza':GAME};
{const v=A.load(localStorage);if(v){location.replace(gameFor(v.session.user.email));return}}
const say=(t,ok)=>{$('msg').textContent=t||'';$('msg').classList.toggle('ok',!!ok)};
const busy=(on,...ids)=>ids.forEach(i=>$(i).disabled=on);
function showSignup(on){
  $('signup').hidden=!on;document.body.classList.toggle('signup-open',on);say('');
  if(on){$('reset').hidden=true;document.body.classList.remove('reset-open')}
  if(on){if($('email').value)$('su-email').value=$('email').value;$('su-name').focus()}
  else $('email').focus();
}
$('signin').addEventListener('submit',async e=>{
  e.preventDefault();busy(true,'go');say('Signing in…',true);
  try{await A.signIn({online,storage:localStorage,email:$('email').value,password:$('password').value});location.replace(gameFor($('email').value))}
  catch(err){say(err.message);busy(false,'go')}
});
$('to-signup').addEventListener('click',()=>showSignup(true));
// Forgot password (owner, 2026-12-11): sends the reset email; its link opens the account page to choose a new password.
function showReset(on){
  $('reset').hidden=!on;document.body.classList.toggle('reset-open',on);say('');
  if(on){$('signup').hidden=true;document.body.classList.remove('signup-open');if($('email').value)$('rs-email').value=$('email').value;$('rs-email').focus()}
  else $('email').focus();
}
$('to-reset').addEventListener('click',()=>showReset(true));
$('reset-back').addEventListener('click',()=>showReset(false));
$('reset').addEventListener('submit',async e=>{
  e.preventDefault();busy(true,'rs-go');say('Sending…',true);
  try{const r=await online.resetPassword($('rs-email').value);say(r.message,true);
    if(r.retryAfter){let n=r.retryAfter;const b=$('rs-go'),t=setInterval(()=>{n--;b.textContent=n>0?`Send again in ${n}s`:'Send reset link';if(n<=0){clearInterval(t);b.disabled=false}},1000);b.textContent=`Send again in ${n}s`;return}}
  catch(err){say(err.message)}
  busy(false,'rs-go');
});
$('to-signin').addEventListener('click',()=>showSignup(false));
$('guest').addEventListener('click',()=>location.assign(GUEST));
$('signup').addEventListener('submit',async e=>{
  e.preventDefault();busy(true,'su-go');say('Making your account…',true);
  const form={displayName:$('su-name').value,email:$('su-email').value,password:$('su-password').value,openSignup:true};
  try{
    const r=await online.signUp(form);
    {const p=A.pendingHatch(localStorage),em=String(form.email).trim().toLowerCase();if((!p||p.email!==em)&&window.BlipHatch)A.setPendingHatch(localStorage,em,window.BlipHatch.roll().look)}
    if(r&&r.confirm){say('Nearly there: check your email to confirm, then sign in.',true);busy(false,'su-go');return}
    await A.signIn({online,storage:localStorage,email:form.email,password:form.password});location.replace(gameFor(form.email));
  }catch(err){say(/invite code/i.test(err.message)?'New accounts are not open yet. Try again soon.':err.message);busy(false,'su-go')}
});
// Feedback (owner, 2026-12-11): answers go to the owner's Google Form (Very Normal Things: Game Feedback, game BLIPONLINE).
const FB_FORM='https://docs.google.com/forms/d/e/1FAIpQLSeY9huRVFNUKRM3ujrtKJGb_j_esDrmpov5pwEU7NM3Q3gEHw/formResponse',FB_KINDS=[['bug','I found a bug','Bug'],['idea','I have an idea','Idea'],['level',"It's too hard or too easy",'Too hard / easy'],['love','I loved it!','Loved it'],['hi','Just saying hi','Say hi']];
function sendFeedbackForm(kind,text,email){const b=new URLSearchParams({'entry.317843983':'BLIPONLINE','entry.2094198103':kind,'entry.1496690299':text,'entry.1884896066':email||''});
  return fetch(FB_FORM,{method:'POST',mode:'no-cors',body:b})}
let fbKind='';
const fb=$('fbp'),kinds=[...fb.querySelectorAll('.fb-kind')];
function showFeedback(on){
  fb.hidden=!on;$('fb-say').textContent='';$('fb-send').disabled=false;$('fb-send').textContent='Send';
  if(on)(fbKind?$('fb-note'):kinds[0]).focus();
}
$('to-feedback').addEventListener('click',()=>showFeedback(fb.hidden));
$('fb-cancel').addEventListener('click',()=>showFeedback(false));
for(const c of kinds)c.addEventListener('click',()=>{fbKind=c.dataset.v;for(const o of kinds)o.setAttribute('aria-checked',String(o===c))});
fb.addEventListener('keydown',e=>{if(e.key==='Escape')showFeedback(false);else if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))fb.requestSubmit()});
fb.addEventListener('submit',async e=>{
  e.preventDefault();const text=$('fb-note').value.trim(),email=$('fb-email').value.trim(),fsay=t=>$('fb-say').textContent=t;
  if(!fbKind){fsay('Pick what kind of feedback it is.');kinds[0].focus();return}
  if(!text){fsay('Write something first.');$('fb-note').focus();return}
  if(email&&!$('fb-email').checkValidity()){fsay('That email does not look right. Fix it or leave it empty.');$('fb-email').focus();return}
  $('fb-send').disabled=true;$('fb-send').textContent='Sending…';fsay('');
  try{await sendFeedbackForm(fbKind,text+'\n\n— web · front page · '+innerWidth+'x'+innerHeight,email);
    try{localStorage.setItem('blipFbNudge','sent')}catch{};$('fb-note').value='';fbKind='';for(const o of kinds)o.setAttribute('aria-checked','false');
    showFeedback(false);say('Thanks! Your feedback went to the Blip team.',true)}
  catch{fsay('Could not send it right now. Check your internet and try again.');$('fb-send').disabled=false;$('fb-send').textContent='Send'}
});
})();
