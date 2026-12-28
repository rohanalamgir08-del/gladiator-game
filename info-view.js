/* What a class, a build, a trait or a word from terms.js really does, and the small box that says so: on hover
   with a mouse, on tap or keyboard focus otherwise. Class and build lines are worked out from
   the numbers in engine.js and styles.js. Trait lines are written by hand here, because their effects are
   spread over the engine, so change them together. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./development.js'),require('./world-data.js'),require('./people.js'),require('./terms.js'),require('./temper.js'),require('./manner.js'),require('./body.js'));
  else root.InfoView=factory(root.Arena,root.Development,root.WorldData,root.People,root.Terms,root.Temper,root.Manner,root.Body);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,T,W,P,Terms,Temper,Manner,Body){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const and=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list[list.length-1];
  const attributes=keys=>and(keys.map(k=>E.ATTRS[k]));

  // [good, line]: whether a line helps (true), hurts (false) or is a matter of style (null).
  const TRAITS={
    steady:[[true,'Tiredness hurts them 22% less'],[true,'Loses 40% less of the upper hand when a match turns'],[true,'Yields less often between rounds'],[null,'Morale rises and falls 30% less']],
    driven:[[null,'Leads a little more often, and likes heavy attacks'],[true,'Heavy attacks hit harder'],[true,'Yields much less often between rounds'],[false,'Minds waiting for a match after 3 weeks']],
    patient:[[null,'Lets others come more often'],[true,'After waiting, attacks land more often and hit harder'],[true,'Waits 8 weeks for a match before minding']],
    adaptive:[[true,'Learns faster what works in a match, and what does not'],[true,'Attacks land more often from the second round']],
    prodigy:[[true,'Every skill point costs 40% less XP']],
    quick:[[true,'Every technique costs 30% less XP']],
    showman:[[true,'Gains 2 extra popularity from every match'],[true,'Morale rises more from feasts and grudge wins'],[null,'Cannot stand waiting in a match']],
    veteran:[[true,'Attacks land more often in the last round'],[true,'Tiredness hurts them 15% less']],
    impulsive:[[true,'Attacks land more often in the first eight exchanges'],[null,'Leads more often'],[false,'Keeps less to your orders']],
    specialist:[[true,'Fights as if the main weapon skill were 8 higher'],[true,'That weapon and its techniques cost 20% less XP']]
  };
  const CAREFUL=['patient','steady','veteran'],BOLD=['driven','impulsive','showman'];
  function traitLines(id){
    const [skill,attribute]=T.TRAIT_NATURE[id]||[],lines=[...TRAITS[id]];
    if(skill)lines.push([true,E.DISCIPLINES[skill]+' costs '+-T.PERCENT.traitSkill+'% less XP, and '+E.ATTRS[attribute]+' '+-T.PERCENT.traitAttribute+'% less']);
    if(CAREFUL.includes(id)||BOLD.includes(id))lines.push([true,'Learns '+(BOLD.includes(id)?'bold, attacking':'careful, defensive')+' techniques for less XP']);
    return lines;
  }
  function classLines(id){
    const c=E.CLASSES[id],lines=[],add=(good,text)=>lines.push([good,text]);
    const base=E.Styles.BASE[id],best=base.leans.indexOf(Math.max(...base.leans));
    add(null,'Likes to fight '+['from far away','at middle distance','up close'][Math.round(base.near)]);
    add(null,base.lead>=.6?'Usually starts the exchange':base.lead<=.45?'Usually lets the other come':'Starts about as often as they wait');
    add(null,'Often '+['blocks','steps away','stands firm','counters'][best]);
    if(c.block)add(true,'The shield helps to block');
    if(c.armor)add(true,'Armor takes '+c.armor+' off the force of every hit');
    if(c.impact)add(true,'Every attack hits with '+c.impact+' more force');
    if(!c.block)add(false,'No help from a shield');
    if(!c.armor)add(false,'No armor to soften hits');
    add(!c.burden,c.burden?'Gear makes every move cost about '+c.burden+' more stamina':'Light gear adds no stamina cost');
    add(true,attributes(c.lean)+' cost '+-T.PERCENT.classAttribute+'% less XP');
    add(true,E.DISCIPLINES[E.FOCUS[id][0]]+' costs '+-T.PERCENT.classSkill+'% less XP');
    return lines;
  }
  function buildLines(b){
    const {attack,demand,guard}=b.style,more=(x,what)=>{if(Math.abs(x-1)>=.04)lines.push([null,(x>1?'Keener':'Less keen')+' '+what+' ('+(x>1?'+':'−')+Math.round(Math.abs(x-1)*100)+'%)']);};
    const lines=[[true,attributes(b.up)+' start higher and grow faster'],[false,attributes(b.down)+' start lower and grow slower']];
    more(attack,'to lead');more(demand,'on heavy attacks');more(guard,'to wait for an attack');
    return lines;
  }
  const bodyLines=b=>{
    const at=sign=>Object.entries(b.price).filter(x=>x[1]*sign>0).map(([k,n])=>[sign<0,E.ATTRS[k]+' costs '+Math.abs(n)+'% '+(sign<0?'less':'more')+' XP']);
    return [...(Object.keys(b.price).length?[...at(-1),...at(1)]:[[null,'Every attribute costs the usual XP']]),[null,'Potential and the most an attribute can reach stay the same']];
  };
  // What a temper does: to confidence for everybody, and to morale, which only the player's own have.
  const FEELS={win:'Wins raise morale and confidence',loss:'Losses lower morale and confidence',grudgeWin:'Grudge wins raise morale',grudgeLoss:'Grudge losses lower morale',bench:'Waiting for a match lowers morale',cup:'Sharing a cup at the table raises morale',sour:'Quarrels lower morale',friendLeft:'Losing a friend lowers morale'};
  const GOOD=['win','grudgeWin','cup']; // More of these is good news.
  const temperLines=t=>Object.entries(t.feels).map(([k,n])=>[(n>1)===GOOD.includes(k),FEELS[k]+' '+Math.round(Math.abs(n-1)*100)+'% '+(n>1?'more':'less')]);
  // What to do about an editor's taste. It matters only if nobody is stopped first.
  const TASTE_TIPS={force:'Power counts for more here',skill:'Blocks, sidesteps and counters count here too, so waiting costs nothing',courage:'Whoever attacks more often is ahead here, so letting them come costs more'};
  // {kind, name, desc, lines} for a key such as class:bulwark, body:lean, build:bulwark:wall, trait:steady, hidden:loyal or taste:courage.
  function about(key){
    const [kind,id,sub]=key.split(':');
    if(kind==='class'){const c=E.CLASSES[id];return {kind:'Class',name:c.name,desc:c.equipment+'. '+c.desc,lines:classLines(id)};}
    if(kind==='style')return {kind:'Fighting style',name:E.Styles.title(id),desc:E.Styles.described(id),lines:[[null,'Comes from how they really fight, and changes with their matches, their training and their age']]};
    if(kind==='build'){const b=E.BUILDS[id][sub];return {kind:E.CLASSES[id].name+' build',name:b.name,desc:b.desc,lines:buildLines(b)};}
    if(kind==='body'){const b=Body.TYPES[id];return {kind:'Body type',name:b.name,desc:b.desc,lines:bodyLines(b)};}
    if(kind==='taste'){const t=E.TASTES.find(t=>t.id===id);return {kind:'What this editor rewards',name:t.name,desc:'If a match lasts all three rounds, the editor who hosts the games gives a palm branch to the winner. This one looks for '+t.rewards+'.',lines:[[null,TASTE_TIPS[id]]]};}
    if(kind==='term'){const t=Terms.ALL[id];return {kind:id in Terms.ATTRIBUTES?'Attribute':id in Terms.SKILLS?'Skill':'What it means',name:t.name,desc:t.text,lines:(t.helps||[]).map(x=>[true,x])};}
    if(kind==='temper'){const t=Temper.TEMPERS[id];return {kind:'Personality',name:t.name,desc:t.desc,lines:temperLines(t)};}
    if(kind==='hidden')return {kind:'Hidden trait',name:P.HIDDEN[id].name,desc:P.HIDDEN[id].desc,lines:[]};
    return {kind:'Fighting trait',name:E.TRAITS[id].name,desc:'',lines:traitLines(id)};
  }
  // The page of the Guide that says more.
  const guide=key=>{const [kind,id]=key.split(':');return {class:'classes',build:'classes',body:'attributes',style:'match',taste:'match',term:Terms.ALL[id]?.page}[kind]||'morale';};
  const box=key=>{
    const x=about(key);
    return '<p class="panel-kind">'+x.kind+'</p><h3>'+esc(x.name)+'</h3>'+(x.desc?'<p>'+esc(x.desc)+'</p>':'')+
      (x.lines.length?'<ul>'+x.lines.map(([good,text])=>'<li class="'+(good===null?'':good?'good':'bad')+'">'+esc(text)+'</li>').join('')+'</ul>':'')+'<button type="button" class="link" data-guide="'+guide(key)+'">More in the Guide</button>';
  };
  // Something with an explanation. Inside a button it can only be a span, which answers to hover alone.
  const word=(key,cls,plain,text)=>{const tag=plain?'span':'button';return '<'+tag+(plain?'':' type="button"')+' class="info '+cls+'" data-info="'+key+'">'+esc(text||about(key).name)+'</'+tag+'>';};
  // A word from terms.js, written as text where the place needs it shorter or longer.
  const term=(id,text,plain)=>word('term:'+id,'role',plain,text);
  const role=(f,plain)=>word('class:'+f.loadout,'role',plain)+' · '+word('style:'+Manner.code(f),'role',plain);
  const body=(f,plain)=>word('body:'+Body.of(f),'role',plain);
  const temper=(f,plain)=>word('temper:'+Temper.of(f),'trait temper',plain);
  const traits=(f,known)=>[...f.traits.map(t=>word('trait:'+t,'trait')),...(known?f.hiddenTraits.map(t=>word('hidden:'+t,'trait hidden-trait')):[])].join(' ');

  // Everything about somebody's character on their page, each kind under its own name: who they are, and how they fight.
  function nature(f,known){
    const group=(name,tags)=>tags?'<div class="trait-group"><small>'+name+'</small><div>'+tags+'</div></div>':'';
    return group('Personality',temper(f))+group('Body type',word('body:'+Body.of(f),'trait'))+group('Build',E.buildOf(f)?word('build:'+f.loadout+':'+f.build,'trait'):'')+group('Fighting traits',traits({...f,hiddenTraits:[]},false))+group('Hidden trait',known&&f.hiddenTraits.length?traits({...f,traits:[]},true):'');
  }

  // One line on who gives the verdict. ed comes from editor in circuits.js; mood is whom they seem to like so far.
  const editor=(ed,mood)=>'<p class="editor">'+esc(ed.name)+(mood?', who rewards ':' gives the verdict here, and rewards ')+word('taste:'+ed.taste,'role')+(mood?', '+esc(mood):'')+'.</p>';

  // One box serves the whole page.
  function start(document){
    const window=document.defaultView,el=document.createElement('div');
    el.id='info';el.className='info-box';el.hidden=true;el.setAttribute('role','tooltip');document.body.append(el);
    let at=null,held=false; // held: opened by a tap, so moving the mouse away does not close it.
    const close=()=>{if(!at)return;at.removeAttribute('aria-describedby');at=null;held=false;el.hidden=true;};
    function open(target){
      if(at===target)return;
      close();at=target;el.innerHTML=box(target.dataset.info);el.hidden=false;target.setAttribute('aria-describedby','info');
      const r=target.getBoundingClientRect(),edge=8,w=el.offsetWidth,h=el.offsetHeight,floor=window.innerHeight-edge;
      el.style.left=Math.max(edge,Math.min(r.left,document.documentElement.clientWidth-w-edge))+'px';
      el.style.top=(r.bottom+edge+h<=floor||r.top-edge-h<edge?Math.max(edge,Math.min(r.bottom+edge,floor-h)):r.top-edge-h)+'px';
    }
    const find=e=>e.target.closest?.('[data-info]');
    document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||held)return;const t=find(e);if(t)open(t);else if(!e.target.closest?.('#info'))close();});
    document.addEventListener('click',e=>{
      if(e.target.closest?.('#info'))return close(); // On a phone it can cover the word that opened it.
      const t=find(e);if(!t||t.tagName!=='BUTTON')return close();
      if(held&&at===t)return close();
      open(t);held=true;
    });
    document.addEventListener('focusin',e=>{const t=find(e);if(t?.matches(':focus-visible'))open(t);});
    document.addEventListener('focusout',e=>{if(find(e)===at&&!held)close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    window.addEventListener('scroll',close,{passive:true});window.addEventListener('resize',close);
  }
  return {word,TRAITS,about,guide,box,term,role,body,temper,traits,nature,editor,start};
});
