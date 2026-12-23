/* Browser interface; Career owns the persistent rules and Arena owns simulation. */
(function(){
'use strict';
const E=Arena,C=Career,$=id=>document.getElementById(id);
let save,canSave=true,storageWarning='',selected=E.ROSTER[0].id,view='rosterView';
let treeView={tab:'signature',confirming:null};
let match=null,narrator=null,bookingId=null,timer=null,paused=false,speed=1;
try{save=C.load(localStorage);}catch{save=C.fresh();canSave=false;storageWarning='Existing storage could not be read. This session will not overwrite it.';}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persist(){
  if(!canSave){$('saveStatus').textContent=storageWarning||'Progress is session only.';return;}
  try{C.persist(save,localStorage);$('saveStatus').textContent='Progress saved on this browser.';}
  catch{ $('saveStatus').textContent='Could not save; storage may be full or blocked.';}
}
function notice(message=''){$('notice').textContent=message;}
function action(fn){try{fn();persist();renderHall();notice();}catch(err){notice(err.message);}}
const f=id=>C.fighter(save,id);
const record=id=>{const r=C.record(save,id);return r.win+'W · '+r.loss+'L · '+r.draw+'D';};
const readiness=id=>C.readyWeek(save,id)>save.week?'Recovering · W'+C.readyWeek(save,id):'Ready';
const classes=Object.keys(E.CLASSES);
function top(a){
  const c=E.CLASSES[a.loadout],stars=E.starRating(E.overall(a));
  return '<div class="fighter-top"><span class="portrait '+c.color+'" aria-hidden="true">'+['▣','◈','▱','◆','✦','⬡'][classes.indexOf(a.loadout)]+'</span><div class="fighter-identity"><div class="fighter-name">'+esc(a.name)+'</div><div class="class-label">'+c.name+'</div><div class="stars" aria-label="'+stars+' out of 5 stars">'+ '★'.repeat(Math.floor(stars))+(stars%1?'½':'')+' <span>'+stars+'/5</span></div></div><div class="rating">'+E.overall(a)+'<small>OVR</small></div></div>';
}
const traits=a=>a.traits.map(t=>'<span class="trait" title="'+esc(E.TRAITS[t].desc)+'">'+E.TRAITS[t].name+'</span>').join(' ');
function stats(a){return '<div class="profile-stats">'+Object.entries(a.attrs).map(([k,v])=>'<div><span>'+E.ATTRS[k]+'</span><strong>'+v+'</strong></div>').join('')+'</div>';}
function show(name){view=name;for(const id of ['rosterView','calendarView','profileView','rivalsView'])$(id).hidden=id!==view;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));}
function openProfile(id){if(id!==selected)treeView={tab:'signature',confirming:null};selected=id;renderHall();show('profileView');window.scrollTo(0,0);}
function renderHall(){
  $('weekTitle').textContent='Week '+save.week;
  const due=C.due(save).length;
  $('weekNote').textContent=due?due+' booked match'+(due===1?'':'es')+' to complete this week.':'No matches due. Book a match or advance the calendar.';
  $('advance').disabled=due>0;
  const sums=E.ROSTER.reduce((acc,a)=>{const r=C.record(save,a.id);return {win:acc.win+r.win,loss:acc.loss+r.loss,draw:acc.draw+r.draw};},{win:0,loss:0,draw:0});
  $('summary').innerHTML=[['Roster',E.ROSTER.length],['Ready now',E.ROSTER.filter(a=>C.readyWeek(save,a.id)<=save.week).length],['School record',sums.win+'–'+sums.loss+'–'+sums.draw],['Upcoming',save.bookings.filter(b=>b.status==='booked').length]].map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  $('rosterCount').textContent=E.ROSTER.length+' fighters';
  $('roster').innerHTML=E.ROSTER.map(base=>{const a=f(base.id),up=C.upcoming(save,a.id)[0],completed=save.bookings.find(b=>b.fighterId===a.id&&b.week===save.week&&b.status==='completed');
    return '<button class="fighter-card" data-profile="'+a.id+'">'+top(a)+'<div class="record">'+record(a.id)+'</div><div class="status-line">'+readiness(a.id)+'</div><div class="muted">'+(up?'Booked W'+up.week+' · '+esc(f(up.opponentId).name):completed?'Completed this week':'No upcoming match')+'</div><div class="muted">Training: '+C.points(save,a.id)+' pts</div></button>';
  }).join('');
  $('roster').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  renderCalendar();renderProfile();
  $('rivals').innerHTML=E.OPPONENTS.map(base=>{const a=f(base.id);return '<button class="fighter-card" data-profile="'+a.id+'">'+top(a)+'<div class="record">'+record(a.id)+'</div><div class="muted">'+readiness(a.id)+'</div></button>';}).join('');
  $('rivals').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  show(view);
}
function renderCalendar(){
  const offers=C.offers(save);
  $('calendar').innerHTML=Array.from({length:C.RULES.horizon},(_,i)=>save.week+i).map(w=>'<section class="calendar-week"><h3>Week '+w+(w===save.week?' · Current':'')+'</h3>'+offers.filter(o=>o.week===w).map(o=>{
    const rival=f(o.opponentId),b=o.booking;
    let controls;
    if(b){
      controls='<p><strong>'+esc(f(b.fighterId).name)+'</strong> · '+(b.status==='completed'?b.outcome.toUpperCase():b.status==='missed'?'Missed (recovery)':'Booked')+'</p>';
      if(b.status==='booked')controls+='<div class="booking-actions">'+(w===save.week?'<button class="primary" data-play="'+b.id+'">Watch match</button><button data-sim="'+b.id+'">Simulate</button>':'')+'<button data-cancel="'+b.id+'">Cancel</button></div>';
    }else{
      const eligible=E.ROSTER.filter(a=>!C.eligibility(save,a.id,o));
      controls=eligible.length?'<label for="choose-'+o.id+'">Choose fighter</label><select id="choose-'+o.id+'">'+eligible.map(a=>'<option value="'+a.id+'">'+esc(a.name)+' · '+E.overall(f(a.id))+' OVR</option>').join('')+'</select><button class="primary" data-book="'+o.id+'">Book match</button>':'<p class="muted">No eligible fighters or opponent unavailable.</p>';
    }
    return '<article class="opportunity"><div class="muted">'+o.venue+'</div>'+top(rival)+'<div class="record">'+record(rival.id)+'</div>'+controls+'</article>';
  }).join('')+'</section>').join('');
  $('calendar').querySelectorAll('[data-book]').forEach(b=>b.onclick=()=>action(()=>C.book(save,$('choose-'+b.dataset.book).value,b.dataset.book)));
  $('calendar').querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>action(()=>C.cancel(save,b.dataset.cancel)));
  $('calendar').querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>startMatch(b.dataset.play,false));
  $('calendar').querySelectorAll('[data-sim]').forEach(b=>b.onclick=()=>startMatch(b.dataset.sim,true));
}
function renderProfile(){
  const a=f(selected),own=E.ROSTER.some(x=>x.id===selected),c=E.CLASSES[a.loadout];
  $('profileSelect').innerHTML='<optgroup label="School">'+E.ROSTER.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</optgroup><optgroup label="Opponents">'+E.OPPONENTS.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</optgroup>';
  $('profileSelect').value=selected;
  $('profile').innerHTML='<div class="selection">'+top(a)+'<p>Age '+a.age+' · '+a.region+'</p><div class="trait-list">'+traits(a)+'</div><div class="profile-stats"><div><span>Record</span><strong>'+record(a.id)+'</strong></div><div><span>Potential (estimate)</span><strong>'+Math.max(a.potential,E.overall(a))+'</strong></div><div><span>Popularity</span><strong>'+a.popularity+'</strong></div><div><span>Readiness</span><strong>'+readiness(a.id)+'</strong></div></div><p>'+c.equipment+'</p><p class="muted">'+c.desc+'</p><h3>Attributes</h3>'+stats(a)+'<h3>Disciplines</h3><div class="profile-stats">'+Object.entries(a.skills).map(([k,v])=>'<div><span>'+E.DISCIPLINES[k]+'</span><strong>'+v+(E.proficiency(a,k)>v?' (+'+(E.proficiency(a,k)-v)+')':'')+'</strong></div>').join('')+'</div><h3>Techniques</h3><p>'+E.knownTechniques(a).map(t=>t.name+' · '+E.LEVELS[E.level(a,t)]).join(' / ')+'</p></div>';
  $('development').hidden=!own;$('trainingBalance').textContent=C.points(save,a.id)+' points';
  $('train').innerHTML='<p>Win: +2 points. Draw/loss: +1. Attributes and disciplines cost 1 point per upgrade.</p><h3>Attributes</h3><div class="train-grid">'+Object.entries(a.attrs).map(([k,v])=>trainButton('attribute',k,E.ATTRS[k],v,Math.min(99,v+1),1)).join('')+'</div>'+SkillTree.render(a,C.points(save,a.id),treeView);
  const train=$('train'),setTree=(change,focus)=>{Object.assign(treeView,change);renderProfile();train.querySelector(focus)?.focus({preventScroll:true});};
  train.querySelectorAll('[data-tree-tab]').forEach(b=>b.onclick=()=>setTree({tab:b.dataset.treeTab,confirming:null},'[data-tree-tab="'+b.dataset.treeTab+'"]'));
  train.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{
    const same='[data-key="'+b.dataset.key+'"]';
    if('choose' in b.dataset)return setTree({confirming:b.dataset.key},same);
    treeView.confirming=null;action(()=>C.train(save,selected,b.dataset.kind,b.dataset.key));
  });
  train.querySelectorAll('[data-choose-cancel]').forEach(b=>b.onclick=()=>setTree({confirming:null},'[data-key="'+treeView.confirming+'"]'));
  const rows=save.history.filter(h=>h.fighterId===a.id||h.opponentId===a.id);
  $('history').innerHTML=rows.length?rows.map(h=>{const ownSide=h.fighterId===a.id, result=ownSide?h.outcome:h.outcome==='win'?'loss':h.outcome==='loss'?'win':'draw';return '<div class="history-row"><strong class="'+result+'">'+result.toUpperCase()+'</strong><span>'+esc(ownSide?h.opponent:h.fighter)+' · '+esc(h.reason)+'</span><span class="muted">'+(h.week===null?'Legacy exhibition':'Week '+h.week)+'</span></div>';}).join(''):'<p class="muted">No recorded matches.</p>';
  const missed=save.bookings.filter(b=>b.status==='missed'&&(b.fighterId===a.id||b.opponentId===a.id));
  if(missed.length)$('history').innerHTML+='<h3>Missed bookings</h3>'+missed.map(b=>'<p class="muted">Week '+b.week+' · '+esc(f(b.fighterId===a.id?b.opponentId:b.fighterId).name)+' · Recovery conflict (no record change)</p>').join('');
}
function trainButton(kind,k,name,v,next,cost){return '<button data-kind="'+kind+'" data-key="'+k+'" '+(v>=99||C.points(save,selected)<cost?'disabled':'')+'>'+name+'<strong>'+v+' → '+next+'</strong></button>';}
function renderMeters(){
  $('turnCount').textContent='EXCHANGE '+match.turn+' / '+E.RULES.maxTurns;
  $('fighters').innerHTML=match.sides.map(s=>'<div class="combatant">'+top(s.fighter)+['condition','stamina','momentum'].map(k=>'<div class="meter-label"><span>'+k[0].toUpperCase()+k.slice(1)+'</span><strong>'+Math.round(s[k])+' / 100</strong></div><div class="meter '+k+'" role="progressbar" aria-label="'+esc(s.fighter.name)+' '+k+'" aria-valuenow="'+Math.round(s[k])+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+s[k]+'%"></i></div>').join('')+'</div>').join('');
}
function appendEvent(e){
  const div=document.createElement('div');div.className='event';const heading=document.createElement('b');heading.textContent='EXCHANGE '+String(e.turn).padStart(2,'0');div.append(heading);
  const lines=narrator.narrate(e);lines.forEach(l=>div.append(feedLine(l)));
  $('feed').append(div);$('feed').scrollTop=$('feed').scrollHeight;return lines.length;
}
function feedLine({text,detail,tone}){
  const p=document.createElement('p');p.className='say '+tone;p.textContent=text;
  if(detail){const small=document.createElement('small');small.textContent=detail;p.append(' ',small);}
  return p;
}
function tick(){if(!match||match.done||paused)return;const lines=appendEvent(E.step(match));renderMeters();if(match.done)finishMatch();else schedule(lines);}
// Busier exchanges stay up a little longer.
function schedule(lines=2){clearTimeout(timer);if(!paused&&!match.done)timer=setTimeout(tick,(2200+Math.max(0,lines-2)*700)/speed);}
function startMatch(id,instant){
  if(match&&!match.done)return;
  try{match=E.createMatch(...C.matchup(save,id));}catch(err){notice(err.message);return;}
  bookingId=id;clearTimeout(timer);paused=false;speed=1;
  $('hall').hidden=true;$('arena').hidden=false;$('result').hidden=true;
  $('pause').disabled=$('speed').disabled=$('skip').disabled=false;$('pause').textContent='Pause';$('speed').textContent='Speed: 1×';
  $('matchTitle').textContent=match.sides.map(s=>s.fighter.name).join(' vs ');
  narrator=Commentary.create(match);$('feed').replaceChildren(feedLine(narrator.intro()));renderMeters();window.scrollTo(0,0);
  if(instant)skip();else schedule();
}
function skip(){if(!match||match.done)return;clearTimeout(timer);while(!match.done)appendEvent(E.step(match));renderMeters();finishMatch();}
function finishMatch(){
  clearTimeout(timer);$('pause').disabled=$('speed').disabled=$('skip').disabled=true;
  const {outcome,earned}=C.complete(save,bookingId,match);persist();
  const [a,b]=match.sides,title=match.winner===null?'A draw':match.sides[match.winner].fighter.name+' wins';
  const rows=[['Successful challenges','landed'],['Attempts','attempts'],['Blocks','blocks'],['Recovery actions','rests'],['Pressure applied','pressure'],['First initiative','initiative']];
  $('result').innerHTML='<p class="eyebrow">FINAL RESULT · '+esc(match.reason.toUpperCase())+'</p><h2 class="result-title">'+esc(title)+'</h2><p class="'+outcome+'">Your fighter: '+outcome.toUpperCase()+' · +'+earned+' training points</p><p>Next available: '+esc(a.fighter.name)+' · Week '+C.readyWeek(save,a.fighter.id)+'; '+esc(b.fighter.name)+' · Week '+C.readyWeek(save,b.fighter.id)+'.</p><table class="result-table"><thead><tr><th scope="col">Statistic</th><th scope="col">'+esc(a.fighter.name)+'</th><th scope="col">'+esc(b.fighter.name)+'</th></tr></thead><tbody>'+rows.map(([label,k])=>'<tr><th scope="row">'+label+'</th><td>'+a.stats[k]+'</td><td>'+b.stats[k]+'</td></tr>').join('')+'<tr><th>Final condition</th><td>'+a.condition+'</td><td>'+b.condition+'</td></tr><tr><th>Final stamina</th><td>'+a.stamina+'</td><td>'+b.stamina+'</td></tr></tbody></table><h2>What stood out</h2><ul>'+E.factors(match).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p class="muted">Time limit score: condition + 0.35 × pressure + 0.4 × successful challenges. Difference below 2 is a draw.</p><button id="back" class="primary">Return to calendar</button>';
  $('result').hidden=false;$('back').onclick=()=>{match=null;$('arena').hidden=true;$('hall').hidden=false;view='calendarView';renderHall();window.scrollTo(0,0);};$('result').focus();
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{notice();show(b.dataset.view);});
$('profileSelect').onchange=()=>openProfile($('profileSelect').value);
$('advance').onclick=()=>action(()=>{C.advance(save);view='calendarView';});
$('pause').onclick=()=>{paused=!paused;clearTimeout(timer);$('pause').textContent=paused?'Resume':'Pause';if(!paused)schedule();};
$('speed').onclick=()=>{speed=speed===1?4:1;$('speed').textContent='Speed: '+speed+'×';if(!paused)schedule();};
$('skip').onclick=skip;
renderHall();persist();
if(save.legacyImported)notice('Prototype progress imported. Older exhibition details may be incomplete.');
})();
