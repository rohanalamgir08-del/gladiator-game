/* Browser interface; Career owns the persistent rules and Arena owns simulation. */
(function(){
'use strict';
const E=Arena,C=Career,P=People,V=WorldView,M=Economy,S=SchoolView,T=TrainingView,$=id=>document.getElementById(id);
let save,canSave=true,storageWarning='',selected,releasing=false,warnedWeek=null,view='rosterView';
let worldView=V.start(),marketView=S.start();
let training=T.start();
let match=null,narrator=null,bookingId=null,timer=null,paused=false,inCorner=false,restedRound=0,hold=0,queue=[],shown=[];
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
  const c=E.CLASSES[a.loadout];
  return '<div class="fighter-top"><span class="portrait '+c.color+'" aria-hidden="true">'+['▣','◈','▱','◆','✦','⬡'][classes.indexOf(a.loadout)]+'</span><div class="fighter-identity"><div class="fighter-name">'+esc(a.name)+'</div><div class="class-label">'+c.name+'</div><div class="stars">'+S.stars(save,a)+'</div></div><div class="rating">'+E.overall(a)+'<small>OVR</small></div></div>';
}
const trait=(t,extra='')=>'<span class="trait'+extra+'" title="'+esc(t.desc)+'">'+t.name+'</span>';
const traits=a=>[...a.traits.map(t=>trait(E.TRAITS[t])),...(M.known(save,a)?a.hiddenTraits.map(t=>trait(P.HIDDEN[t],' hidden-trait')):[])].join(' ');
function stats(a){return '<div class="profile-stats">'+Object.entries(a.attrs).map(([k,v])=>'<div><span>'+E.ATTRS[k]+'</span><strong>'+v+'</strong></div>').join('')+'</div>';}
function show(name){view=name;for(const id of ['rosterView','calendarView','profileView','trainingView','schoolView','marketView','worldView'])$(id).hidden=id!==view;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));if(view==='worldView')renderWorld();if(view==='schoolView')renderSchool();if(view==='marketView')renderMarket();}
function openProfile(id){selected=id;releasing=false;renderHall();show('profileView');window.scrollTo(0,0);}
function renderHall(){
  $('weekTitle').textContent='Week '+save.week;
  const due=C.due(save).length,roster=C.roster(save);
  $('yearLine').textContent=save.school.name.toUpperCase()+' · YEAR '+P.yearOf(save.week)+', WEEK '+P.weekOfYear(save.week)+' OF '+P.YEAR_WEEKS;
  $('weekNote').textContent=due?due+' booked match'+(due===1?'':'es')+' to complete this week.':'No matches due. Book a match or advance the calendar.';
  $('advance').disabled=due>0;
  $('summary').innerHTML=[['Free to spend',S.coin(M.spare(save))],['Weekly wages',M.wages(save,save.school.id)+' / '+M.RULES.wageLimit],['Supporters',S.mood(save.school.fans)],['Ready now',roster.filter(a=>C.readyWeek(save,a.id)<=save.week).length+' of '+roster.length]].map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  $('rosterCount').textContent=roster.length+' of '+C.RULES.rosterMax+' places filled';
  $('roster').innerHTML=roster.map(base=>{const a=f(base.id),up=C.upcoming(save,a.id)[0],completed=save.bookings.find(b=>b.fighterId===a.id&&b.week===save.week&&b.status==='completed');
    return '<button class="fighter-card" data-profile="'+a.id+'">'+top(a)+'<div class="record">'+record(a.id)+'</div><div class="status-line">'+readiness(a.id)+'</div><div class="muted">'+(up?'Booked W'+up.week+' · '+esc(f(up.opponentId).name):completed?'Completed this week':'No upcoming match')+'</div><div class="muted">'+a.xp+' XP · '+a.contract.wage+' dn a week</div><div class="muted">'+(a.goal?.length===3?'Goal: ':'')+esc(T.goalStatus(a).title)+'</div></button>';
  }).join('');
  $('roster').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  renderDigest();renderCalendar();renderProfile();renderTraining();
  show(view);
}
// What changed for the player's own fighters when the week turned.
function renderDigest(){
  const own=save.news.filter(n=>n.own&&n.week===save.week).map(n=>'<li>'+esc(n.text)+'</li>');
  const talks=C.talks(save),names=list=>list.map(x=>'<button class="link" data-profile="'+x.id+'">'+esc(x.name)+'</button>').join(', ');
  if(talks.length)own.push('<li>Contracts ending with this year: '+names(talks)+'.</li>');
  if(save.school.money<0)own.push('<li>Your school is '+S.coin(-save.school.money)+' in debt.</li>');
  const grown=save.digest.filter(d=>C.inSchool(save,d.id)).map(d=>'<li>'+esc(f(d.id).name)+': '+Object.entries(d.change).map(([k,v])=>(k==='xp'?'XP':E.ATTRS[k])+' '+(v>0?'+':'−')+Math.abs(v)).join(', ')+'</li>');
  $('digest').hidden=!own.length&&!grown.length;
  $('digest').innerHTML='<h3>This week at your school</h3><ul>'+own.join('')+grown.join('')+'</ul>';
  $('digest').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
}
function renderSchool(){
  const box=$('school');box.innerHTML=S.school(save);
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  box.querySelectorAll('[data-upgrade]').forEach(b=>b.onclick=()=>action(()=>{const key=b.dataset.upgrade;C.upgradeFacility(save,key);return M.FACILITIES[key].name+' is now level '+M.level(save,key)+'.';}));
}
function renderMarket(){
  const box=$('market');box.innerHTML=S.market(save,marketView);
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  box.querySelectorAll('[data-market]').forEach(x=>x.onchange=()=>{const key=x.dataset.market;marketView[key]=x.value;renderMarket();box.querySelector('[data-market='+key+']').focus({preventScroll:true});});
}
function renderWorld(){
  const box=$('world');box.innerHTML=V.render(save,worldView);
  const set=(change,focus)=>{Object.assign(worldView,change);renderWorld();box.querySelector(focus)?.focus({preventScroll:true});};
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-world-tab]',b=>set({tab:b.dataset.worldTab,school:null},'[data-world-tab='+b.dataset.worldTab+']'));
  on('[data-school]',b=>{set({tab:'schools',school:b.dataset.school||null},'[data-school]');window.scrollTo(0,0);});
  on('[data-list]',b=>set({list:b.dataset.list,shown:V.PAGE},'[data-list="'+b.dataset.list+'"]'));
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
    return '<article class="opportunity"><div class="muted">'+o.venue+'</div>'+top(rival)+'<div class="muted">'+esc(V.schoolName(save,rival.schoolId))+'</div><div class="record">'+record(rival.id)+'</div>'+(b&&b.status!=='booked'?'':'<div class="muted">Prize '+S.coin(M.prize(rival))+' to win, '+M.prize(rival,'loss')+' if you lose, plus crowd takings</div>')+controls+'</article>';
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
  $('profile').innerHTML='<div class="selection">'+top(a)+'<p>Age '+a.age+' · '+P.stage(a)+' · '+esc(a.region)+'</p><p>'+(a.status==='retired'?'Retired. Peak overall '+a.peak+'.':esc(V.schoolName(save,a.schoolId)))+(a.retireWeek!==null&&a.status==='active'?' · Retires in week '+a.retireWeek:'')+'</p><div class="trait-list">'+traits(a)+'</div><div class="profile-stats"><div><span>Record</span><strong>'+record(a.id)+'</strong></div><div><span>Potential</span><strong>'+(a.status==='retired'?a.potential:S.potential(save,a))+'</strong></div><div><span>Rankings</span><strong>'+V.places(save,a)+'</strong></div><div><span>Popularity</span><strong>'+a.popularity+'</strong></div><div><span>Readiness</span><strong>'+readiness(a.id)+'</strong></div></div><p>'+c.equipment+'</p><p class="muted">'+c.desc+'</p></div><div id="membership"></div><div class="selection"><h3>Attributes</h3>'+stats(a)+'<h3>Disciplines</h3><div class="profile-stats">'+Object.entries(a.skills).map(([k,v])=>'<div><span>'+E.DISCIPLINES[k]+'</span><strong>'+v+(E.proficiency(a,k)>v?' (+'+(E.proficiency(a,k)-v)+')':'')+'</strong></div>').join('')+'</div><h3>Techniques</h3><p>'+E.knownTechniques(a).map(t=>t.name+' · '+E.LEVELS[E.level(a,t)]).join(' / ')+'</p></div>';
  $('development').hidden=!own;
  if(own){const g=T.goalStatus(a);$('development').innerHTML='<button class="primary" id="openTraining"><span>Train '+esc(a.name)+'</span><span>'+a.xp+' XP</span></button><p class="muted">'+(a.goal?.length===3?'Goal: ':'')+esc(g.title)+(g.detail?'. '+esc(g.detail):'')+'</p>';$('openTraining').onclick=()=>openTraining(a.id);}
  renderMembership(a,own);
  $('career').innerHTML=V.career(save,a);$('career').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  const rows=save.history.filter(h=>h.fighterId===a.id||h.opponentId===a.id);
  $('history').innerHTML=rows.length?rows.map(h=>{const ownSide=h.fighterId===a.id, result=ownSide?h.outcome:h.outcome==='win'?'loss':h.outcome==='loss'?'win':'draw';return '<div class="history-row"><strong class="'+result+'">'+result.toUpperCase()+'</strong><span>'+esc(ownSide?h.opponent:h.fighter)+' · '+esc(E.ending(h))+'</span><span class="muted">'+(h.week===null?'Legacy exhibition':'Week '+h.week)+'</span></div>';}).join(''):'<p class="muted">No matches on your calendar yet.</p>';
  const moves=a.moves.map(m=>'<p class="muted">'+V.when(m.week)+' · '+(m.type==='retired'?'Retired':(m.type==='left'?'Left ':'Joined ')+esc(V.schoolName(save,m.schoolId)))+'</p>').reverse().join('');
  if(moves)$('history').innerHTML+='<h3>School history</h3>'+moves;
  const missed=save.bookings.filter(b=>b.status==='missed'&&(b.fighterId===a.id||b.opponentId===a.id));
  if(missed.length)$('history').innerHTML+='<h3>Missed bookings</h3>'+missed.map(b=>'<p class="muted">Week '+b.week+' · '+esc(f(b.fighterId===a.id?b.opponentId:b.fighterId).name)+' · Recovery conflict (no record change)</p>').join('');
}
function renderMembership(a,own){
  const box=$('membership');box.hidden=a.status!=='active';if(box.hidden)return;
  let html=S.contract(save,a);
  if(own){
    const error=C.releaseError(save,a.id),pending=save.bookings.some(b=>b.status==='booked'&&b.fighterId===a.id);
    html+=releasing
      ?'<p>Release '+esc(a.name)+'? This costs '+S.coin(M.severance(a))+'. They become a free agent that any school can sign, and keep their record and development.'+(pending?' Matches booked with them will be cancelled.':'')+'</p><div class="booking-actions"><button id="confirmRelease" class="primary">Release '+esc(a.name)+'</button><button id="keepFighter">Keep</button></div>'
      :'<button id="askRelease" '+(error?'disabled':'')+'>Release from school</button>'+(error?'<p class="muted">'+esc(error)+'</p>':'');
  }
  box.innerHTML=html;
  const on=(id,fn)=>{if($(id))$(id).onclick=fn;};
  on('askRelease',()=>{releasing=true;renderProfile();$('confirmRelease').focus();});
  on('keepFighter',()=>{releasing=false;renderProfile();$('askRelease').focus();});
  on('confirmRelease',()=>{releasing=false;action(()=>C.release(save,a.id));});
  box.querySelectorAll('[data-sign]').forEach(b=>b.onclick=()=>action(()=>{
    const t=C.sign(save,a.id,Number(b.dataset.sign));
    return a.name+(own?' renews':' joins your school')+' to the end of year '+t.until+' for '+S.coin(t.wage)+' a week.';
  }));
  box.querySelectorAll('[data-scout]').forEach(b=>b.onclick=()=>action(()=>{
    const known=C.scout(save,a.id);
    return known.name+' can reach '+known.potential+' overall'+(known.hiddenTraits.length?', and is '+P.HIDDEN[known.hiddenTraits[0]].name.toLowerCase()+': '+P.HIDDEN[known.hiddenTraits[0]].desc:', with no hidden trait.');
  }));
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
const METERS=['condition','stamina','momentum'];
// shown is what the viewer has seen so far; it catches up with the match card by card.
function renderMeters(){
  shown=match.sides.map(s=>Object.fromEntries(METERS.map(k=>[k,s[k]])));
  $('fighters').innerHTML=match.sides.map(s=>'<div class="combatant">'+top(s.fighter)+METERS.map(k=>'<div class="meter-label"><span>'+k[0].toUpperCase()+k.slice(1)+'</span><strong data-value="'+k+'"></strong></div><div class="meter '+k+'" role="progressbar" aria-label="'+esc(s.fighter.name)+' '+k+'" aria-valuemin="0" aria-valuemax="100"><i></i></div>').join('')+'</div>').join('');
  updateMeters();
}
// Changes numbers in place, so the bars can move.
function updateMeters(){
  $('fighters').querySelectorAll('.combatant').forEach((box,i)=>METERS.forEach(k=>{
    const v=Math.round(shown[i][k]),bar=box.querySelector('.meter.'+k);
    box.querySelector('[data-value='+k+']').textContent=v+' / 100';bar.setAttribute('aria-valuenow',v);bar.firstElementChild.style.width=v+'%';
  }));
}
function showClock(left,round=match.round){$('turnCount').textContent='ROUND '+round+' OF '+E.RULES.rounds+' · '+(left?E.clock(left)+' LEFT':'BREAK');}

/* ---- Live playback ----
   One exchange becomes a few cards, shown one at a time. How long each stays depends on how much it matters. */
const HOLD={plain:330,edge:500,story:650,score:650,hurt:1200,down:1900,bell:1100,end:1500,finish:1800};
const FEEDS={highlights:['Highlights',['hurt','down','bell','end','finish']],play:['Play by play',['score','hurt','down','edge','story','bell','end','finish']],all:['All actions',Object.keys(HOLD)]};
const SPEEDS=[1,2,4],VIEW_KEY='bronze-banner-match-view';
// Playback choices belong to the viewer, not to a career.
function loadViewing(){
  try{const v=JSON.parse(localStorage.getItem(VIEW_KEY));if(SPEEDS.includes(v?.speed)&&Object.hasOwn(FEEDS,v?.feed||''))return {speed:v.speed,feed:v.feed};}catch{}
  return {speed:1,feed:'all'};
}
function setViewing(change){
  Object.assign(viewing,change);try{localStorage.setItem(VIEW_KEY,JSON.stringify(viewing));}catch{}
  showViewing();
}
function showViewing(){
  $('speed').textContent='Speed: '+viewing.speed+'×';$('feed').dataset.feed=viewing.feed;
  $('feedSwitch').innerHTML=Object.entries(FEEDS).map(([k,[name]])=>'<button data-feed-mode="'+k+'" aria-pressed="'+(k===viewing.feed)+'">'+name+'</button>').join('');
  $('feedSwitch').querySelectorAll('[data-feed-mode]').forEach(b=>b.onclick=()=>{setViewing({feed:b.dataset.feedMode});$('feedSwitch').querySelector('[aria-pressed=true]').focus();$('feed').scrollTop=$('feed').scrollHeight;});
}
const viewing=loadViewing();
const visible=line=>FEEDS[viewing.feed][1].includes(line.tone);
function feedLine({text,detail,tone},stamp=''){
  const p=document.createElement('p');p.className='say '+tone;
  if(stamp){const time=document.createElement('span');time.className='stamp';time.textContent=stamp;p.append(time,' ');}
  p.append(text);
  if(detail){const small=document.createElement('small');small.textContent=detail;p.append(' ',small);}
  return p;
}
// Runs the next exchange and lines up its cards.
function nextExchange(){
  const e=E.step(match),stamp='R'+e.round+' '+E.clock(e.left);
  const lines=narrator.narrate(e);
  queue=lines.map((line,i)=>({line,stamp:line.tone==='bell'?'':stamp,left:e.left,round:e.round,meters:i===lines.length-1?e.meters:null}));
}
function showCard({line,stamp,left,round,meters},quiet){
  $('feed').append(feedLine(line,stamp));
  if(quiet)return;
  showClock(left,round);
  if(line.loss){
    shown[line.loss.fighter].condition=Math.max(0,shown[line.loss.fighter].condition-line.loss.amount);
    if(['hurt','down'].includes(line.tone)){
      const box=$('fighters').children[line.loss.fighter];box.classList.remove('struck');void box.offsetWidth;box.classList.add('struck');
    }
  }
  if(meters)shown=meters.map(m=>({...m}));
  updateMeters();$('feed').scrollTop=$('feed').scrollHeight;
}
function tick(){
  if(!match||paused||inCorner)return;
  if(!queue.length){
    if(match.done)return finishMatch();
    if(match.rounds.length===match.round&&restedRound<match.round)return cornerBreak();
    nextExchange();
  }
  const card=queue.shift();showCard(card);
  // Cards the viewer has switched off take almost no time.
  hold=visible(card.line)?HOLD[card.line.tone]:60;schedule();
}
function schedule(){clearTimeout(timer);if(!paused&&!inCorner)timer=setTimeout(tick,hold/viewing.speed);}
function closeCorner(){inCorner=false;$('corner').hidden=true;$('feedPanel').hidden=false;$('pause').disabled=$('speed').disabled=false;}
function openCorner(options){
  inCorner=true;clearTimeout(timer);$('pause').disabled=$('speed').disabled=true;
  const fighter=match.sides[0].fighter;
  PlanView.mount($('corner'),{fighter,plan:match.sides[0].plan,...options,onGo:plan=>{
    E.setPlan(match,0,plan);C.setBattlePlan(save,fighter.id,plan);persist();closeCorner();options.then();
  }});
  $('corner').hidden=false;$('corner').focus({preventScroll:true});
}
function beforeMatch(){
  $('feedPanel').hidden=true;
  const [a,b]=match.sides.map(s=>s.fighter);
  openCorner({title:'Plan the match',go:'Enter the arena',back:'Back to calendar',onBack:()=>{closeCorner();leaveArena();},then:()=>{showFight();schedule();},
    lines:'<p><strong>'+esc(b.name)+'</strong> · '+E.CLASSES[b.loadout].name+' · '+record(b.id)+'<br><span class="muted">'+esc(E.CLASSES[b.loadout].desc)+'</span></p><p>'+traits(b)+'</p>'+(E.hasPlan(E.cleanPlan(a.battlePlan))?'<p class="muted">This is the plan '+esc(a.name)+' used last.</p>':'')});
}
function cornerBreak(){
  if(!match||match.done||paused)return;
  restedRound=match.round;
  const [a,b]=match.sides,line=s=>'<li><strong>'+esc(s.fighter.name)+'</strong>: '+PlanView.shape(s)+'. <span class="muted">Condition '+s.condition+', stamina '+s.stamina+' +'+E.breakGain(s)+' in the break</span></li>';
  openCorner({title:'Corner break after round '+match.round,go:'Start round '+(match.round+1),then:()=>{showFight();schedule();},lines:'<ul>'+line(a)+line(b)+'</ul><p>'+PlanView.count(match,0)+'</p>'});
  $('corner').scrollIntoView();
}
// On a phone, start at the meters so the newest commentary line is on screen.
function showFight(){if(innerWidth<=540)$('fighters').scrollIntoView();else window.scrollTo(0,0);}
function leaveArena(){match=null;$('arena').hidden=true;$('hall').hidden=false;view='calendarView';renderHall();window.scrollTo(0,0);}
function startMatch(id,instant){
  if(match&&!match.done)return;
  try{match=E.createMatch(...C.matchup(save,id));}catch(err){notice(err.message);return;}
  E.setPlan(match,0,match.sides[0].fighter.battlePlan);
  bookingId=id;restedRound=0;clearTimeout(timer);paused=false;queue=[];hold=600;
  $('hall').hidden=true;$('arena').hidden=false;$('result').hidden=true;
  $('pause').disabled=$('speed').disabled=$('skip').disabled=false;$('pause').textContent='Pause';showViewing();
  $('matchTitle').textContent=match.sides.map(s=>s.fighter.name).join(' vs ');
  narrator=Commentary.create(match);$('feed').replaceChildren(feedLine(narrator.intro()));renderMeters();showClock(E.RULES.roundSeconds);
  window.scrollTo(0,0);
  if(instant)skip();else beforeMatch();
}
function skip(){
  if(!match||match.done&&!queue.length)return;
  clearTimeout(timer);closeCorner();
  do{while(queue.length)showCard(queue.shift(),true);if(!match.done)nextExchange();}while(queue.length);
  finishMatch();
}
// The strikes that mattered most, as they were recorded.
function keyMoments(){
  const list=E.moments(match),name=i=>esc(match.sides[i].fighter.name);
  return list.length?'<h2>Key moments</h2><ul class="moments">'+list.map(m=>'<li><span class="stamp">R'+m.round+' '+E.clock(m.left)+'</span> '+name(m.fighter)+(m.down?' floors ':' hurts ')+name(1-m.fighter)+' <small>'+E.technique(match.sides[m.fighter].fighter,m.technique).name+' · −'+m.amount+' condition</small></li>').join('')+'</ul>':'';
}
// Each judge's card, then what they had to go on. A round that was cut short has no score.
function roundTable(){
  const rounds=match.rounds,totals=E.totals(match),scored=rounds.some(r=>r.cards),cell=pair=>pair.join('–');
  const row=(label,cells,last)=>'<tr><th scope="row">'+label+'</th>'+cells.map(c=>'<td>'+c+'</td>').join('')+'<td>'+last+'</td></tr>';
  const facts=[['Clean scores','landed'],['Significant strikes','significant'],['Pressure','pressure'],['Knockdowns','knockdowns']];
  return '<h2>Round by round</h2><p class="muted">'+match.sides.map(s=>esc(s.fighter.name)).join(' – ')+'</p><table class="result-table rounds"><thead><tr><th scope="col">Judge</th>'+rounds.map(r=>'<th scope="col">R'+r.round+'</th>').join('')+'<th scope="col">Total</th></tr></thead><tbody>'+
    (scored?E.JUDGES.map((j,i)=>row(j.name,rounds.map(r=>r.cards?cell(r.cards[i]):'·'),'<strong>'+cell(totals[i])+'</strong>')).join(''):'')+
    facts.map(([label,k])=>row(label,rounds.map(r=>cell(r.stats.map(x=>x[k]))),cell(match.sides.map(s=>s.stats[k])))).join('')+'</tbody></table>'+
    '<p>Your plan: '+PlanView.history(rounds.map(r=>r.plans[0]))+'.</p>'+
    '<p class="muted">'+(scored?'A judge gives a round 10–9, or 10–8 if it was one-sided. Two of the three must agree on a winner. '+E.JUDGES.map(j=>'The '+j.name+' looks at '+j.looks+'.').join(' '):'It ended before a round could be scored.')+'</p>';
}
function finishMatch(){
  clearTimeout(timer);$('pause').disabled=$('speed').disabled=$('skip').disabled=true;
  renderMeters();$('turnCount').textContent='FINISHED';$('feed').scrollTop=$('feed').scrollHeight;
  const {outcome,earned,income,trained}=C.complete(save,bookingId,match);persist();
  const [a,b]=match.sides,title=match.winner===null?'A draw':match.sides[match.winner].fighter.name+' wins';
  const rows=[['Clean scores','landed'],['Significant strikes','significant'],['Attempts','attempts'],['Blocks','blocks'],['Recovery actions','rests'],['Pressure applied','pressure'],['Knockdowns','knockdowns'],['First initiative','initiative']];
  $('result').innerHTML='<p class="eyebrow">FINAL RESULT · '+esc(E.ending(E.summary(match)).toUpperCase())+'</p><h2 class="result-title">'+esc(title)+'</h2><p class="'+outcome+'">Your fighter: '+outcome.toUpperCase()+' · +'+earned+' XP · +'+S.coin(income.prize)+' prize · +'+S.coin(income.crowd)+' from the crowd'+(trained?' · '+esc(trained):'')+'</p><p>Next available: '+esc(a.fighter.name)+' · Week '+C.readyWeek(save,a.fighter.id)+'; '+esc(b.fighter.name)+' · Week '+C.readyWeek(save,b.fighter.id)+'.</p>'+keyMoments()+roundTable()+'<h2>Whole match</h2><table class="result-table"><thead><tr><th scope="col">Statistic</th><th scope="col">'+esc(a.fighter.name)+'</th><th scope="col">'+esc(b.fighter.name)+'</th></tr></thead><tbody>'+rows.map(([label,k])=>'<tr><th scope="row">'+label+'</th><td>'+a.stats[k]+'</td><td>'+b.stats[k]+'</td></tr>').join('')+'<tr><th>Final condition</th><td>'+a.condition+'</td><td>'+b.condition+'</td></tr><tr><th>Final stamina</th><td>'+a.stamina+'</td><td>'+b.stamina+'</td></tr></tbody></table><h2>What stood out</h2><ul>'+E.factors(match).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><button id="back" class="primary">Return to calendar</button>';
  $('result').hidden=false;$('back').onclick=leaveArena;$('result').focus();
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{notice();if(b.dataset.view==='trainingView')openTraining(null);else show(b.dataset.view);});
$('profileSelect').onchange=()=>openProfile($('profileSelect').value);
$('advance').onclick=()=>action(()=>{
  // One warning before contracts run out; a second press goes ahead.
  const leaving=C.lastChance(save);
  if(leaving.length&&warnedWeek!==save.week){warnedWeek=save.week;view='schoolView';return 'The year ends this week. Without a new contract you lose: '+leaving.map(a=>a.name).join(', ')+'. Renew from their profile, or press Advance week again.';}
  C.advance(save);view='calendarView';return save.news.filter(n=>n.own&&n.week===save.week).map(n=>n.text).reverse().join(' ');});
$('pause').onclick=()=>{paused=!paused;clearTimeout(timer);$('pause').textContent=paused?'Resume':'Pause';if(!paused)schedule();};
$('speed').onclick=()=>{setViewing({speed:SPEEDS[(SPEEDS.indexOf(viewing.speed)+1)%SPEEDS.length]});schedule();};
$('skip').onclick=skip;
renderHall();persist();
if(save.legacyImported)notice('Prototype progress imported. Older exhibition details may be incomplete.');
})();
