/* Browser screens and persistence. The match engine lives in engine.js. */
(function(){
'use strict';
const {ROSTER,OPPONENTS,CLASSES,ATTRS,RULES,TRAITS,TECHNIQUES,LEVELS,level,nextTechnique,overall,createMatch,step,factors}=Arena;
const $=id=>document.getElementById(id);
const SAVE='bronze-banner-phase1-v1';
const fresh=()=>({version:1,records:{},training:{},upgrades:{},history:[],techniques:{}});
let save=fresh(),canSave=true;
try{
  const raw=localStorage.getItem(SAVE);
  if(raw){const parsed=JSON.parse(raw);if(parsed.version===1 && parsed.records && parsed.training && parsed.upgrades && Array.isArray(parsed.history))save=parsed;}
}catch{canSave=false;}
function persist(){
  try{localStorage.setItem(SAVE,JSON.stringify(save));canSave=true;}
  catch{canSave=false;}
  $('saveStatus').textContent=canSave?'Progress saved on this browser.':'Browser storage unavailable; progress lasts for this session.';
}
let selected=ROSTER[0].id, match=null, timer=null, paused=false, speed=1;
const fighter=id=>{
  const base=ROSTER.find(f=>f.id===id);
  return {...base,techniques:{...base.techniques,...(save.techniques?.[id]||{})},attrs:Object.fromEntries(Object.entries(base.attrs).map(([k,v])=>[k,Math.min(RULES.trainingCap,v+(save.upgrades[id]?.[k]||0))]))};
};
const record=id=>save.records[id]||{win:0,loss:0,draw:0};
const points=id=>save.training[id]||0;
const abbreviations={power:'PWR',skill:'TEC',agility:'AGI',guard:'DEF',endurance:'END'};
function top(f){
  const c=CLASSES[f.loadout];
  return '<div class="fighter-top"><span class="portrait '+c.color+'" aria-hidden="true">'+(f.loadout==='bulwark'?'▣':'◈')+'</span><div><div class="fighter-name">'+f.name+'</div><div class="class-label">'+c.name+' · '+TRAITS[f.trait].name+'</div></div><div class="rating">'+overall(f)+'<small>OVR</small></div></div>';
}
function stats(f){return '<div class="stats">'+Object.entries(f.attrs).map(([k,v])=>'<div><small title="'+ATTRS[k]+'">'+abbreviations[k]+'</small><span>'+v+'</span></div>').join('')+'</div>';}
function detail(f){const c=CLASSES[f.loadout];return '<div class="selection">'+top(f)+stats(f)+'<div class="equipment">'+c.equipment+'</div><p>'+c.desc+'</p><p>'+TRAITS[f.trait].desc+'</p><p class="muted">'+TECHNIQUES[f.loadout].map(t=>t.name+': '+LEVELS[level(f,t)]).join(' · ')+'</p></div>';}
function renderHall(){
  const sums=ROSTER.reduce((s,f)=>{const r=record(f.id);return {win:s.win+r.win,loss:s.loss+r.loss,draw:s.draw+r.draw};},{win:0,loss:0,draw:0});
  $('summary').innerHTML=[['Gladiators',ROSTER.length],['Exhibitions',sums.win+sums.loss+sums.draw],['School wins',sums.win],['School losses',sums.loss]].map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  $('rosterCount').textContent=ROSTER.length+' available';
  $('roster').innerHTML=ROSTER.map(base=>{
    const f=fighter(base.id),r=record(f.id),c=CLASSES[f.loadout];
    return '<button class="fighter-card '+(f.id===selected?'active':'')+'" data-fighter="'+f.id+'" aria-pressed="'+(f.id===selected)+'">'+top(f)+stats(f)+'<div class="equipment">'+c.equipment+'</div><div class="record">'+r.win+'W · '+r.loss+'L · '+r.draw+'D</div></button>';
  }).join('');
  $('roster').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.fighter;renderHall(); $('roster').querySelector('[data-fighter="'+selected+'"]').focus();}));
  $('selected').innerHTML='<p class="eyebrow">YOUR CONTENDER</p>'+detail(fighter(selected));
  $('opponentDetail').innerHTML=detail(OPPONENTS.find(f=>f.id===$('opponent').value)||OPPONENTS[0]);
  $('trainingBalance').textContent=points(selected)+' points available';
  const f=fighter(selected);
  $('train').innerHTML='<p><strong>'+f.name+'</strong> · 1 point per attribute increase</p><div class="train-grid">'+Object.entries(f.attrs).map(([k,v])=>'<button data-train="'+k+'" '+(!points(f.id)||v>=RULES.trainingCap?'disabled':'')+'>'+ATTRS[k]+'<strong>'+v+' → '+Math.min(99,v+1)+'</strong> +1</button>').join('')+'</div>';
  $('train').innerHTML+='<h2 class="tech-heading">Technique development</h2><p class="muted">Unlock new abilities or improve mastery using the same training points. Each stage changes match behavior.</p>'+TECHNIQUES[f.loadout].map(t=>{const n=level(f,t),next=nextTechnique(f,t);return '<div class="selection tech-card"><strong>'+t.name+'</strong> · '+LEVELS[n]+'<p class="muted">'+t.family+' · '+t.desc+'</p><button data-tech="'+t.id+'" '+(!next.allowed||points(f.id)<next.cost?'disabled':'')+'>'+ (next.allowed?next.reason+' · '+next.cost+' points':next.reason)+'</button></div>';}).join('');
  $('train').querySelectorAll('[data-tech]').forEach(b=>b.addEventListener('click',()=>{const f=fighter(selected),t=TECHNIQUES[f.loadout].find(t=>t.id===b.dataset.tech),next=nextTechnique(f,t);if(!next.allowed||points(f.id)<next.cost)return;save.training[selected]=points(selected)-next.cost;save.techniques??={};save.techniques[selected]??={};save.techniques[selected][t.id]=level(f,t)+1;persist();renderHall();const nextButton=$('train').querySelector('[data-tech="'+t.id+'"]');if(nextButton&&!nextButton.disabled)nextButton.focus();else $('start').focus();}));
  $('train').querySelectorAll('[data-train]').forEach(b=>b.addEventListener('click',()=>{
    const k=b.dataset.train;if(points(selected)<1||fighter(selected).attrs[k]>=99)return;
    save.training[selected]=points(selected)-1;save.upgrades[selected]??={};save.upgrades[selected][k]=(save.upgrades[selected][k]||0)+1;persist();renderHall();
    const next=$('train').querySelector('[data-train="'+k+'"]');if(!next.disabled)next.focus();else $('start').focus();
  }));
  $('history').innerHTML=save.history.length?save.history.slice(0,8).map(h=>'<div class="history-row"><strong class="'+h.outcome+'">'+h.outcome.toUpperCase()+'</strong><span>'+h.fighter+' vs '+h.opponent+'</span><span class="muted">'+h.reason+'</span></div>').join(''):'<p class="muted">No exhibitions yet.</p>';
}
function renderMeters(){
  $('turnCount').textContent='EXCHANGE '+match.turn+' / '+RULES.maxTurns;
  $('fighters').innerHTML=match.sides.map(s=>'<div class="combatant">'+top(s.fighter)+['condition','stamina','momentum'].map(k=>'<div class="meter-label"><span>'+k[0].toUpperCase()+k.slice(1)+'</span><strong>'+Math.round(s[k])+' / 100</strong></div><div class="meter '+k+'" role="progressbar" aria-label="'+s.fighter.name+' '+k+'" aria-valuenow="'+Math.round(s[k])+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+s[k]+'%"></i></div>').join('')+'</div>').join('');
}
function appendEvent(e){
  const div=document.createElement('div');div.className='event';
  const heading=document.createElement('b');heading.textContent='EXCHANGE '+String(e.turn).padStart(2,'0');div.append(heading);
  for(const line of e.lines){const p=document.createElement('p');p.textContent=line;div.append(p);}
  $('feed').append(div);$('feed').scrollTop=$('feed').scrollHeight;
}
function tick(){
  if(!match||match.done||paused)return;
  appendEvent(step(match));renderMeters();
  if(match.done)finishMatch();else schedule();
}
function schedule(){clearTimeout(timer);if(!paused&&!match.done)timer=setTimeout(tick, speed===1?2200:550);}
function startMatch(){
  clearTimeout(timer);paused=false;speed=1;match=createMatch(fighter(selected),OPPONENTS.find(f=>f.id===$('opponent').value));
  $('hall').hidden=true;$('arena').hidden=false;$('result').hidden=true;
  $('pause').disabled=$('speed').disabled=$('skip').disabled=false;$('pause').textContent='Pause';$('speed').textContent='Speed: 1×';
  $('matchTitle').textContent=match.sides[0].fighter.name+' vs '+match.sides[1].fighter.name;
  $('feed').textContent='The exhibition begins. Both competitors are ready.';
  renderMeters();window.scrollTo(0,0);schedule();
}
function finishMatch(){
  clearTimeout(timer);$('pause').disabled=$('speed').disabled=$('skip').disabled=true;
  const [a,b]=match.sides;const id=a.fighter.id;const outcome=match.winner===null?'draw':match.winner===0?'win':'loss';
  const earned=outcome==='win'?2:1;
  save.records[id]=record(id);save.records[id][outcome]++;
  save.training[id]=points(id)+earned;
  save.history.unshift({fighter:a.fighter.name,opponent:b.fighter.name,outcome,reason:match.reason});save.history=save.history.slice(0,40);persist();
  const title=match.winner===null?'A draw':match.sides[match.winner].fighter.name+' wins';
  const rows=[['Successful challenges','landed'],['Attempts','attempts'],['Blocks','blocks'],['Recovery actions','rests'],['Pressure applied','pressure'],['First initiative','initiative']];
  $('result').innerHTML='<p class="eyebrow">FINAL RESULT · '+match.reason.toUpperCase()+'</p><h2 class="result-title">'+title+'</h2><p class="'+outcome+'">Your fighter: '+outcome.toUpperCase()+' · +'+earned+' training point'+(earned===1?'':'s')+'</p><table class="result-table"><thead><tr><th scope="col">Statistic</th><th scope="col">'+a.fighter.name+'</th><th scope="col">'+b.fighter.name+'</th></tr></thead><tbody>'+rows.map(([label,k])=>'<tr><th scope="row">'+label+'</th><td>'+a.stats[k]+'</td><td>'+b.stats[k]+'</td></tr>').join('')+'</tbody></table><h2>What stood out</h2><ul>'+factors(match).map(f=>'<li>'+f+'</li>').join('')+'</ul><p class="muted">At the time limit, condition remaining + 0.35 × pressure applied + 0.4 × successful challenges determines the decision (within 2 points is a draw).</p><div class="result-actions"><button id="back">Return to roster</button><button id="rematch" class="primary">Rematch →</button></div>';
  $('result').hidden=false;$('back').onclick=()=>{$('arena').hidden=true;$('hall').hidden=false;renderHall();window.scrollTo(0,0);$('start').focus();};$('rematch').onclick=startMatch;
  $('result').focus();
}
$('opponent').innerHTML=OPPONENTS.map(f=>'<option value="'+f.id+'">'+f.name+' · '+CLASSES[f.loadout].name+' · '+overall(f)+' OVR</option>').join('');
$('opponent').addEventListener('change',()=>{$('opponentDetail').innerHTML=detail(OPPONENTS.find(f=>f.id===$('opponent').value));});
$('start').onclick=startMatch;
$('pause').onclick=()=>{paused=!paused;clearTimeout(timer);$('pause').textContent=paused?'Resume':'Pause';if(!paused)schedule();};
$('speed').onclick=()=>{speed=speed===1?4:1;$('speed').textContent='Speed: '+speed+'×';if(!paused)schedule();};
$('skip').onclick=()=>{clearTimeout(timer);while(!match.done)appendEvent(step(match));renderMeters();finishMatch();};
renderHall();if(!canSave)$('saveStatus').textContent='Browser storage unavailable; progress lasts for this session.';

})();
