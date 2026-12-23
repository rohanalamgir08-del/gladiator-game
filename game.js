/* Browser interface; Career owns the persistent rules and Arena owns simulation. */
(function(){
'use strict';
const E=Arena,C=Career,P=People,V=WorldView,T=TrainingView,$=id=>document.getElementById(id);
let save,canSave=true,storageWarning='',selected,releasing=false,view='rosterView';
let worldView=V.start();
let training=T.start();
let match=null,narrator=null,bookingId=null,timer=null,paused=false,speed=1;
try{save=C.load(localStorage);}catch{save=C.fresh();canSave=false;storageWarning='Existing storage could not be read. This session will not overwrite it.';}
selected=(C.roster(save)[0]||Object.values(save.fighters)[0]).id;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persist(){
  if(!canSave){$('saveStatus').textContent=storageWarning||'Progress is session only.';return;}
  try{C.persist(save,localStorage);$('saveStatus').textContent='Progress saved on this browser.';}
  catch{ $('saveStatus').textContent='Could not save; storage may be full or blocked.';}
}
let noticeTimer=null;
// In the training screens the page is usually scrolled down, so the message floats and then fades.
function notice(message=''){
  const box=$('notice'),floats=view==='trainingView';clearTimeout(noticeTimer);
  box.textContent=message;box.classList.toggle('floating',floats);
  if(message&&floats)noticeTimer=setTimeout(()=>{box.textContent='';},5000);
}
// fn may return a message to show.
function action(fn){try{const message=fn();persist();renderHall();notice(typeof message==='string'?message:'');}catch(err){notice(err.message);}}
const f=id=>C.fighter(save,id);
const record=id=>{const r=C.record(save,id);return r.win+'W · '+r.loss+'L · '+r.draw+'D';};
const readiness=id=>C.readyWeek(save,id)>save.week?'Recovering · W'+C.readyWeek(save,id):f(id).retireWeek!==null?'Ready · retires W'+f(id).retireWeek:'Ready';
const classes=Object.keys(E.CLASSES);
function top(a){
  const c=E.CLASSES[a.loadout],stars=E.starRating(E.overall(a));
  return '<div class="fighter-top"><span class="portrait '+c.color+'" aria-hidden="true">'+['▣','◈','▱','◆','✦','⬡'][classes.indexOf(a.loadout)]+'</span><div class="fighter-identity"><div class="fighter-name">'+esc(a.name)+'</div><div class="class-label">'+c.name+'</div><div class="stars" aria-label="'+stars+' out of 5 stars">'+ '★'.repeat(Math.floor(stars))+(stars%1?'½':'')+' <span>'+stars+'/5</span></div></div><div class="rating">'+E.overall(a)+'<small>OVR</small></div></div>';
}
const traits=a=>a.traits.map(t=>'<span class="trait" title="'+esc(E.TRAITS[t].desc)+'">'+E.TRAITS[t].name+'</span>').join(' ');
function stats(a){return '<div class="profile-stats">'+Object.entries(a.attrs).map(([k,v])=>'<div><span>'+E.ATTRS[k]+'</span><strong>'+v+'</strong></div>').join('')+'</div>';}
function show(name){view=name;for(const id of ['rosterView','calendarView','profileView','trainingView','worldView'])$(id).hidden=id!==view;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));if(view==='worldView')renderWorld();}
function openProfile(id){selected=id;releasing=false;renderHall();show('profileView');window.scrollTo(0,0);}
function renderHall(){
  $('weekTitle').textContent='Week '+save.week;
  const due=C.due(save).length,roster=C.roster(save);
  $('yearLine').textContent=save.school.name.toUpperCase()+' · YEAR '+P.yearOf(save.week)+', WEEK '+P.weekOfYear(save.week)+' OF '+P.YEAR_WEEKS;
  $('weekNote').textContent=due?due+' booked match'+(due===1?'':'es')+' to complete this week.':'No matches due. Book a match or advance the calendar.';
  $('advance').disabled=due>0;
  const sums=save.school.record;
  $('summary').innerHTML=[['Roster',roster.length],['Ready now',roster.filter(a=>C.readyWeek(save,a.id)<=save.week).length],['School record',sums.win+'–'+sums.loss+'–'+sums.draw],['Upcoming',save.bookings.filter(b=>b.status==='booked').length]].map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  $('rosterCount').textContent=roster.length+' of '+C.RULES.rosterMax+' places filled';
  $('roster').innerHTML=roster.map(base=>{const a=f(base.id),up=C.upcoming(save,a.id)[0],completed=save.bookings.find(b=>b.fighterId===a.id&&b.week===save.week&&b.status==='completed');
    return '<button class="fighter-card" data-profile="'+a.id+'">'+top(a)+'<div class="record">'+record(a.id)+'</div><div class="status-line">'+readiness(a.id)+'</div><div class="muted">'+(up?'Booked W'+up.week+' · '+esc(f(up.opponentId).name):completed?'Completed this week':'No upcoming match')+'</div><div class="muted">'+a.xp+' XP · '+(a.goal?.length===3?'Goal: ':'')+esc(T.goalStatus(a).title)+'</div></button>';
  }).join('');
  $('roster').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  renderDigest();renderCalendar();renderProfile();renderTraining();
  show(view);
}
// What changed for the player's own fighters when the week turned.
function renderDigest(){
  const own=save.news.filter(n=>n.own&&n.week===save.week).map(n=>'<li>'+esc(n.text)+'</li>');
  const grown=save.digest.filter(d=>C.inSchool(save,d.id)).map(d=>'<li>'+esc(f(d.id).name)+': '+Object.entries(d.change).map(([k,v])=>E.ATTRS[k]+' '+(v>0?'+':'−')+Math.abs(v)).join(', ')+'</li>');
  $('digest').hidden=!own.length&&!grown.length;
  $('digest').innerHTML='<h3>This week at your school</h3><ul>'+own.join('')+grown.join('')+'</ul>';
}
function renderWorld(){
  const box=$('world');box.innerHTML=V.render(save,worldView);
  const set=(change,focus)=>{Object.assign(worldView,change);renderWorld();box.querySelector(focus)?.focus({preventScroll:true});};
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-world-tab]',b=>set({tab:b.dataset.worldTab,school:null},'[data-world-tab='+b.dataset.worldTab+']'));
  on('[data-school]',b=>{set({tab:'schools',school:b.dataset.school||null},'[data-school]');window.scrollTo(0,0);});
  on('[data-more]',()=>set({shown:worldView.shown+V.PAGE},'[data-more]'));
  box.querySelectorAll('[data-filter]').forEach(x=>x.onchange=()=>set({[x.dataset.filter]:x.value,shown:V.PAGE},'[data-filter='+x.dataset.filter+']'));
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
      const eligible=C.roster(save).filter(a=>!C.eligibility(save,a.id,o));
      controls=eligible.length?'<label for="choose-'+o.id+'">Choose fighter</label><select id="choose-'+o.id+'">'+eligible.map(a=>'<option value="'+a.id+'">'+esc(a.name)+' · '+E.overall(f(a.id))+' OVR</option>').join('')+'</select><button class="primary" data-book="'+o.id+'">Book match</button>':'<p class="muted">No eligible fighters or opponent unavailable.</p>';
    }
    return '<article class="opportunity"><div class="muted">'+o.venue+'</div>'+top(rival)+'<div class="muted">'+esc(V.schoolName(save,rival.schoolId))+'</div><div class="record">'+record(rival.id)+'</div>'+controls+'</article>';
  }).join('')+'</section>').join('');
  $('calendar').querySelectorAll('[data-book]').forEach(b=>b.onclick=()=>action(()=>C.book(save,$('choose-'+b.dataset.book).value,b.dataset.book)));
  $('calendar').querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>action(()=>C.cancel(save,b.dataset.cancel)));
  $('calendar').querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>startMatch(b.dataset.play,false));
  $('calendar').querySelectorAll('[data-sim]').forEach(b=>b.onclick=()=>startMatch(b.dataset.sim,true));
}
function renderProfile(){
  const a=f(selected),own=C.inSchool(save,selected),c=E.CLASSES[a.loadout];
  const group=(label,list)=>list.length?'<optgroup label="'+label+'">'+list.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</optgroup>':'';
  $('profileSelect').innerHTML=group('School',C.roster(save))+group('Former members',Object.values(save.fighters).filter(x=>x.id!==a.id&&(C.formerMember(save,x.id)||x.moves.some(m=>m.type==='retired'&&m.schoolId===save.school.id))))+(own?'':group('Viewing',[a]));
  $('profileSelect').value=selected;
  $('profile').innerHTML='<div class="selection">'+top(a)+'<p>Age '+a.age+' · '+P.stage(a)+' · '+esc(a.region)+'</p><p>'+(a.status==='retired'?'Retired. Peak overall '+a.peak+'.':esc(V.schoolName(save,a.schoolId)))+(a.retireWeek!==null&&a.status==='active'?' · Retires in week '+a.retireWeek:'')+'</p><div class="trait-list">'+traits(a)+'</div><div class="profile-stats"><div><span>Record</span><strong>'+record(a.id)+'</strong></div><div><span>Potential</span><strong>'+a.potential+'</strong></div><div><span>Popularity</span><strong>'+a.popularity+'</strong></div><div><span>Readiness</span><strong>'+readiness(a.id)+'</strong></div></div><p>'+c.equipment+'</p><p class="muted">'+c.desc+'</p><h3>Attributes</h3>'+stats(a)+'<h3>Disciplines</h3><div class="profile-stats">'+Object.entries(a.skills).map(([k,v])=>'<div><span>'+E.DISCIPLINES[k]+'</span><strong>'+v+(E.proficiency(a,k)>v?' (+'+(E.proficiency(a,k)-v)+')':'')+'</strong></div>').join('')+'</div><h3>Techniques</h3><p>'+E.knownTechniques(a).map(t=>t.name+' · '+E.LEVELS[E.level(a,t)]).join(' / ')+'</p></div>';
  $('development').hidden=!own;
  if(own){const g=T.goalStatus(a);$('development').innerHTML='<button class="primary" id="openTraining"><span>Train '+esc(a.name)+'</span><span>'+a.xp+' XP</span></button><p class="muted">'+(a.goal?.length===3?'Goal: ':'')+esc(g.title)+(g.detail?'. '+esc(g.detail):'')+'</p>';$('openTraining').onclick=()=>openTraining(a.id);}
  renderMembership(a,own);
  $('career').innerHTML=V.career(save,a);$('career').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  const rows=save.history.filter(h=>h.fighterId===a.id||h.opponentId===a.id);
  $('history').innerHTML=rows.length?rows.map(h=>{const ownSide=h.fighterId===a.id, result=ownSide?h.outcome:h.outcome==='win'?'loss':h.outcome==='loss'?'win':'draw';return '<div class="history-row"><strong class="'+result+'">'+result.toUpperCase()+'</strong><span>'+esc(ownSide?h.opponent:h.fighter)+' · '+esc(h.reason)+'</span><span class="muted">'+(h.week===null?'Legacy exhibition':'Week '+h.week)+'</span></div>';}).join(''):'<p class="muted">No matches on your calendar yet.</p>';
  const moves=a.moves.map(m=>'<p class="muted">'+V.when(m.week)+' · '+(m.type==='retired'?'Retired':(m.type==='left'?'Left ':'Joined ')+esc(V.schoolName(save,m.schoolId)))+'</p>').reverse().join('');
  if(moves)$('history').innerHTML+='<h3>School history</h3>'+moves;
  const missed=save.bookings.filter(b=>b.status==='missed'&&(b.fighterId===a.id||b.opponentId===a.id));
  if(missed.length)$('history').innerHTML+='<h3>Missed bookings</h3>'+missed.map(b=>'<p class="muted">Week '+b.week+' · '+esc(f(b.fighterId===a.id?b.opponentId:b.fighterId).name)+' · Recovery conflict (no record change)</p>').join('');
}
function renderMembership(a,own){
  const box=$('membership'),back=C.formerMember(save,a.id)&&a.status==='active';
  box.hidden=!own&&!back;if(box.hidden)return;
  const error=own?C.releaseError(save,a.id):C.joinError(save,a.id),pending=save.bookings.some(b=>b.status==='booked'&&(b.fighterId===a.id||b.opponentId===a.id));
  const cancels=pending?' Matches booked with them will be cancelled.':'';
  box.innerHTML='<h2>Place in the school</h2>'+(own&&releasing
    ?'<p>Release '+esc(a.name)+'? They keep their record and development, train on their own, and can appear as an opponent.'+cancels+' You can invite them back later.</p><div class="booking-actions"><button id="confirmRelease" class="primary">Release '+esc(a.name)+'</button><button id="keepFighter">Keep</button></div>'
    :'<p class="muted">'+(error?esc(error):own?'Release a fighter to free a place.':esc(a.name)+' used to fight for your school and can return.'+cancels)+'</p><button id="'+(own?'askRelease':'inviteBack')+'" '+(error?'disabled':'')+'>'+(own?'Release from school':'Invite back')+'</button>');
  const on=(id,fn)=>{if($(id))$(id).onclick=fn;};
  on('askRelease',()=>{releasing=true;renderProfile();$('confirmRelease').focus();});
  on('keepFighter',()=>{releasing=false;renderProfile();$('askRelease').focus();});
  on('confirmRelease',()=>{releasing=false;action(()=>C.release(save,a.id));});
  on('inviteBack',()=>action(()=>C.join(save,a.id)));
}
/* ---- Training ---- */
function openTraining(id){Object.assign(training,{fighter:id,node:null});renderTraining();show('trainingView');$('trainingView').scrollIntoView();}
function renderTraining(){
  const list=C.roster(save).map(x=>f(x.id)),box=$('trainingView');
  if(!list.some(x=>x.id===training.fighter))training.fighter=null;
  box.innerHTML=T.render(list,training);
  // Redraw after a change of view, keeping keyboard focus on the control that was used.
  const set=(change,focus)=>{Object.assign(training,change);renderTraining();box.querySelector(focus)?.focus({preventScroll:true});};
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  // The details panel sits over the bottom of the map, so keep the tapped node above it.
  const reveal=()=>{const node=box.querySelector('.picked'),panel=box.querySelector('.node-panel');if(node&&panel){const hidden=node.getBoundingClientRect().bottom+12-panel.getBoundingClientRect().top;if(hidden>0)window.scrollBy(0,hidden);}};
  const act=(fn,focus)=>{action(fn);box.querySelector(focus)?.focus({preventScroll:true});};
  on('[data-open]',b=>{notice();openTraining(b.dataset.open||null);});
  on('[data-step]',b=>{notice();const i=list.findIndex(x=>x.id===training.fighter);openTraining(list[(i+Number(b.dataset.step)+list.length)%list.length].id);box.querySelector('[data-step="'+b.dataset.step+'"]').focus({preventScroll:true});});
  on('[data-tab]',b=>set({tab:b.dataset.tab,node:null},'[data-tab='+b.dataset.tab+']'));
  on('[data-node]',b=>{const node=b.dataset.node;set({node:training.node===node?null:node},'[data-node="'+node+'"]');reveal();});
  on('[data-close]',()=>{const node=training.node;set({node:null},'[data-node="'+node+'"]');});
  on('[data-train]',b=>act(()=>C.train(save,training.fighter,...b.dataset.train.split(':')),'[data-train="'+b.dataset.train+'"]'));
  on('[data-goal]',b=>act(()=>C.setGoal(save,training.fighter,b.dataset.goal||null),'[data-goal]'));
  on('[data-train-goal]',b=>act(()=>C.trainGoal(save,b.dataset.trainGoal),'[data-train-goal="'+b.dataset.trainGoal+'"]'));
  on('[data-train-all]',()=>act(()=>C.trainAll(save),'[data-train-all]'));
  box.querySelectorAll('[data-auto]').forEach(x=>x.onchange=()=>act(()=>C.setAuto(save,training.fighter,x.checked),'[data-auto]'));
}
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
  narrator=Commentary.create(match);$('feed').replaceChildren(feedLine(narrator.intro()));renderMeters();
  // On a phone, start at the meters so the newest commentary line is on screen.
  if(innerWidth<=540)$('fighters').scrollIntoView();else window.scrollTo(0,0);
  if(instant)skip();else schedule();
}
function skip(){if(!match||match.done)return;clearTimeout(timer);while(!match.done)appendEvent(E.step(match));renderMeters();finishMatch();}
function finishMatch(){
  clearTimeout(timer);$('pause').disabled=$('speed').disabled=$('skip').disabled=true;
  const {outcome,earned,trained}=C.complete(save,bookingId,match);persist();
  const [a,b]=match.sides,title=match.winner===null?'A draw':match.sides[match.winner].fighter.name+' wins';
  const rows=[['Successful challenges','landed'],['Attempts','attempts'],['Blocks','blocks'],['Recovery actions','rests'],['Pressure applied','pressure'],['First initiative','initiative']];
  $('result').innerHTML='<p class="eyebrow">FINAL RESULT · '+esc(match.reason.toUpperCase())+'</p><h2 class="result-title">'+esc(title)+'</h2><p class="'+outcome+'">Your fighter: '+outcome.toUpperCase()+' · +'+earned+' XP'+(trained?' · '+esc(trained):'')+'</p><p>Next available: '+esc(a.fighter.name)+' · Week '+C.readyWeek(save,a.fighter.id)+'; '+esc(b.fighter.name)+' · Week '+C.readyWeek(save,b.fighter.id)+'.</p><table class="result-table"><thead><tr><th scope="col">Statistic</th><th scope="col">'+esc(a.fighter.name)+'</th><th scope="col">'+esc(b.fighter.name)+'</th></tr></thead><tbody>'+rows.map(([label,k])=>'<tr><th scope="row">'+label+'</th><td>'+a.stats[k]+'</td><td>'+b.stats[k]+'</td></tr>').join('')+'<tr><th>Final condition</th><td>'+a.condition+'</td><td>'+b.condition+'</td></tr><tr><th>Final stamina</th><td>'+a.stamina+'</td><td>'+b.stamina+'</td></tr></tbody></table><h2>What stood out</h2><ul>'+E.factors(match).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p class="muted">Time limit score: condition + 0.35 × pressure + 0.4 × successful challenges. Difference below 2 is a draw.</p><button id="back" class="primary">Return to calendar</button>';
  $('result').hidden=false;$('back').onclick=()=>{match=null;$('arena').hidden=true;$('hall').hidden=false;view='calendarView';renderHall();window.scrollTo(0,0);};$('result').focus();
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{notice();if(b.dataset.view==='trainingView')openTraining(null);else show(b.dataset.view);});
$('profileSelect').onchange=()=>openProfile($('profileSelect').value);
$('advance').onclick=()=>action(()=>{C.advance(save);view='calendarView';return save.news.filter(n=>n.own&&n.week===save.week).map(n=>n.text).reverse().join(' ');});
$('pause').onclick=()=>{paused=!paused;clearTimeout(timer);$('pause').textContent=paused?'Resume':'Pause';if(!paused)schedule();};
$('speed').onclick=()=>{speed=speed===1?4:1;$('speed').textContent='Speed: '+speed+'×';if(!paused)schedule();};
$('skip').onclick=skip;
renderHall();persist();
if(save.legacyImported)notice('Prototype progress imported. Older exhibition details may be incomplete.');
})();
