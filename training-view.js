/* Training screens: the whole roster at a glance, then one fighter's attributes and
   skill maps. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./development.js'));
  else root.TrainingView=factory(root.Arena,root.Development);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,T){
  'use strict';
  const TABS={attributes:'Attributes',weapons:'Weapons',combat:'Combat'};
  // What each number does in a match. Keep in step with engine.js.
  const ATTRIBUTE_HELP={power:'Attacks hit harder.',speed:'Moves first more often and is harder to hit.',endurance:'Attacks cost less stamina, breath returns faster, and recovery between matches is shorter.',resilience:'Blocks more and takes less from each hit.',strength:'Blocks more, hits a little harder and carries heavy gear better.',dexterity:'Attacks land more often.',iq:'Attacks land more often, with fewer wasteful attacks when tired.'};
  const SKILL_HELP={footwork:'Moves first more often and is harder to hit.',defense:'Guards more often and blocks more.',conditioning:'Attacks cost less stamina, and breath returns faster.',awareness:'Attacks land more often.',control:'Attacks hit harder.',sword:'Sword moves land more often.',shield:'Blocks more attacks.',polearm:'Trident and spear moves land more often.',dual:'Moves with paired blades land more often.',net:'Net moves land more often.',armor:'Takes less from each hit.'};
  // Names short enough for a third of a phone screen.
  const SHORT={awareness:'Awareness',control:'Arena control',sword:'Swords',shield:'Shields',polearm:'Polearms',dual:'Paired blades',net:'Nets',armor:'Heavy armor'};
  const start=()=>({fighter:null,tab:'weapons',node:null});
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const xp=n=>n.toLocaleString('en-US')+' XP';
  const STAGE_VERB=['','Learn','Practice','Master'];

  /* ---- Maps ---- */
  // One column per skill: the skill on top, the techniques it opens below.
  function columns(f,tab){
    const moves=E.TECHNIQUES[f.loadout];
    return (tab==='weapons'?E.CLASSES[f.loadout].skills:E.focusFor(f)).map(skill=>({skill,techniques:[...moves.filter(t=>t.skill===skill),...E.DISCIPLINE_TREES[skill].filter(t=>t.path)]}));
  }
  const affordable=(f,kind,key)=>{const q=T.quote(f,kind,key);return !q.error&&q.cost<=f.xp;};
  const ready=(f,tab)=>columns(f,tab).flatMap(c=>c.techniques).filter(t=>affordable(f,'technique',t.id)).length;
  const isGoal=(f,t)=>T.chosenGoal(f)&&f.goal[1]===t.id;
  const pips=n=>'<span class="pips" aria-hidden="true">'+[1,2,3].map(i=>'<i'+(i<=n?' class="on"':'')+'></i>').join('')+'</span>';
  function skillNode(f,key,picked){
    const v=E.proficiency(f,key),full=!!T.quote(f,'skill',key).error;
    return '<button class="node node-skill'+(picked?' picked':'')+'" data-node="skill:'+key+'" aria-pressed="'+picked+'"><strong>'+(SHORT[key]||E.DISCIPLINES[key])+'</strong><b class="node-value">'+v+'</b><span class="node-bar" aria-hidden="true"><i style="width:'+v+'%"></i></span><small>'+(full?'At limit':xp(T.cost(f,'skill',key)))+'</small></button>';
  }
  function techniqueNode(f,t,picked){
    const s=T.status(f,t),blocked=s.needs.find(n=>!n.met),can=affordable(f,'technique',t.id);
    const state=s.level===3?'mastered':!s.open?'locked':can?'ready':s.level?'known':'open';
    const line=s.level===3?'Mastered':s.closed?'Closed':blocked?(blocked.kind==='skill'?'Needs '+blocked.need:'Locked'):xp(T.cost(f,'technique',t.id));
    return '<li class="'+(s.open||s.level?'met':'')+'"><button class="node node-tech '+state+(picked?' picked':'')+'" data-node="technique:'+t.id+'" aria-pressed="'+picked+'">'+(isGoal(f,t)?'<em class="goal-flag">Goal</em>':'')+'<strong>'+esc(t.name)+'</strong>'+pips(s.level)+'<span class="sr-only">'+E.LEVELS[s.level]+'.</span><small>'+line+'</small></button></li>';
  }
  function map(f,view){
    const list=columns(f,view.tab);
    return '<div class="skill-map" style="--columns:'+Math.min(3,list.length)+'">'+list.map(c=>'<section class="skill-column" aria-label="'+E.DISCIPLINES[c.skill]+'">'+skillNode(f,c.skill,view.node==='skill:'+c.skill)+'<ul>'+c.techniques.map(t=>techniqueNode(f,t,view.node==='technique:'+t.id)).join('')+'</ul></section>').join('')+'</div>';
  }

  /* ---- The panel for one tapped node ---- */
  const discounts=(f,kind,key)=>{
    const list=T.strengths(f,kind,key);if(!list.length)return '';
    const total=T.percent(f,kind,key),capped=list.reduce((a,x)=>a+x.percent,0)<total;
    return '<p class="discount">'+-total+'% off'+(capped?', the most possible':'')+': '+list.map(x=>esc(x.label)).join(', ')+'</p>';
  };
  function buyButton(f,kind,key,label){
    const q=T.quote(f,kind,key);
    return '<button class="primary" data-train="'+kind+':'+key+'"'+(q.error||q.cost>f.xp?' disabled':'')+'><span>'+label+'</span><span>'+xp(q.cost)+'</span></button>'+(q.cost>f.xp?'<p class="muted">'+xp(q.cost-f.xp)+' short.</p>':'');
  }
  function skillPanel(f,key){
    const v=f.skills[key],bonus=E.proficiency(f,key)-v,q=T.quote(f,'skill',key),perk=E.DISCIPLINE_TREES[key].find(t=>t.foundation),n=E.level(f,perk),next=perk.stages[n];
    const opens=columns(f,'weapons').concat(columns(f,'combat')).flatMap(c=>c.techniques).filter(t=>t.skill===key&&t.minSkill>E.proficiency(f,key));
    return '<h3>'+E.DISCIPLINES[key]+'</h3><p class="panel-kind">Skill · '+v+(bonus?' + '+bonus+' bonus':'')+' of '+Math.max(v,T.skillCap(f))+'</p><p>'+SKILL_HELP[key]+'</p>'+
      '<p><strong>'+esc(perk.name)+':</strong> '+esc(perk.desc)+' '+(n===3?'At full strength.':(n?'Grows stronger':'Comes free')+' at '+next+'.')+'</p>'+
      (opens.length?'<p>Opens '+opens.map(t=>esc(t.name)+' at '+t.minSkill).join(', ')+'.</p>':'')+discounts(f,'skill',key)+
      (q.error?'<p class="muted">'+esc(q.error)+'</p>':buyButton(f,'skill',key,'+1 '+E.DISCIPLINES[key]));
  }
  function techniquePanel(f,t){
    const s=T.status(f,t),n=s.level,goal=isGoal(f,t),way=n<3?T.route(f,t.id,n+1):null;
    const grows=t.path?'Practiced is 1.5 times as strong as Learned, and Mastered twice.':t.defense?'Each stage makes the guard firmer and restores more stamina.':'Each stage lands more often, hits harder and costs less stamina.';
    const other=t.path&&T.RULES.exclusivePaths&&!n&&!s.closed?'<p class="need">Learning this closes '+esc(E.technique(f,t.excludes).name)+' for good.</p>':'';
    return '<h3>'+esc(t.name)+'</h3><p class="panel-kind">'+(t.path?'Technique':'Class move')+' · '+(n||!s.open?E.LEVELS[n]:'Not learned')+' '+pips(n)+'</p><p>'+esc(t.desc)+' <span class="muted">'+grows+'</span></p>'+
      (n<3?s.needs.map(x=>'<p class="need'+(x.met?' met':'')+'">'+(x.met?'✓ ':'Needs ')+esc(x.name)+(x.kind==='skill'?' '+x.need+(x.met?'':' (now '+x.have+')'):x.met?'':' learned')+'</p>').join(''):'')+other+
      (s.closed?'<p class="need">Closed: '+esc(E.technique(f,t.excludes).name)+' was chosen.</p>':'')+(n<3?discounts(f,'technique',t.id):'')+
      (s.open?buyButton(f,'technique',t.id,STAGE_VERB[n+1]):'')+
      (n===3?'<p class="muted">Nothing more to learn here.</p>':way.error?'<p class="muted">'+esc(way.error)+'</p>':goal?'<button data-goal="">Clear goal</button>':'<button data-goal="'+t.id+'">Set as goal · '+xp(way.cost)+' in all</button>');
  }
  function panel(f,view){
    if(!view.node)return '<p class="map-hint">Tap a skill or technique to see what it does and train it.</p>';
    const [kind,key]=view.node.split(':');
    return '<section class="node-panel" aria-label="Details"><button class="panel-close" data-close aria-label="Close details">×</button>'+(kind==='skill'?skillPanel(f,key):techniquePanel(f,E.technique(f,key)))+'</section>';
  }

  function attributes(f){
    return '<p class="muted">Overall '+E.overall(f)+' of a possible '+f.potential+'.'+(T.room(f)<1?' This fighter has reached that limit, but skills and techniques can still improve.':'')+'</p>'+Object.entries(f.attrs).map(([k,v])=>{
      const q=T.quote(f,'attribute',k);
      return '<div class="attribute-row"><div><strong>'+E.ATTRS[k]+'</strong> <b>'+v+'</b><span class="node-bar" aria-hidden="true"><i style="width:'+v+'%"></i></span><p>'+ATTRIBUTE_HELP[k]+'</p>'+discounts(f,'attribute',k)+'</div><button data-train="attribute:'+k+'" aria-label="'+E.ATTRS[k]+' plus 1'+(q.error?', at limit':', '+xp(q.cost))+'"'+(q.error||q.cost>f.xp?' disabled':'')+'>'+(q.error?'At limit':'+1<small>'+xp(q.cost)+'</small>')+'</button></div>';
    }).join('');
  }

  /* ---- Goals ---- */
  const goalName=f=>STAGE_VERB[f.goal[2]]+' '+E.technique(f,f.goal[1]).name;
  const stepName=(kind,key,f)=>kind==='technique'?STAGE_VERB[E.level(f,E.technique(f,key))+1]+' '+E.technique(f,key).name:'+1 '+E.DISCIPLINES[key];
  function goalStatus(f){
    if(!T.chosenGoal(f))return {title:f.auto?'Trains by itself':'No goal set',detail:'',can:false};
    const way=T.route(f,f.goal[1],f.goal[2]);if(way.error)return {title:goalName(f),detail:way.error,can:false};
    const step=T.nextStep(f),cost=T.quote(f,...step).cost;
    return {title:goalName(f),detail:xp(way.cost)+' to go. Next: '+stepName(...step,f)+', '+xp(cost),can:cost<=f.xp};
  }
  function goalBox(f){
    const g=goalStatus(f);
    return '<div class="goal-box"><div><strong>'+(T.chosenGoal(f)?'Goal: ':'')+esc(g.title)+'</strong><small>'+esc(g.detail||(f.auto?'Set a goal on any technique to have it trained first.':'Set a goal on any technique, then train towards it from here.'))+'</small></div>'+(T.chosenGoal(f)&&!f.auto?'<button data-train-goal="'+esc(f.id)+'"'+(g.can?'':' disabled')+'>Train</button>':'')+
      '<label class="auto"><input type="checkbox" data-auto'+(f.auto?' checked':'')+'> Auto-train <small>Goal first, then what suits them.</small></label></div>';
  }

  /* ---- Screens ---- */
  function roster(list){
    const able=list.filter(f=>!f.auto&&goalStatus(f).can).length;
    return '<div class="section-head"><h2>Training</h2><span>Win: 20 XP · Draw or loss: 10 XP</span></div><button class="primary" data-train-all'+(able?'':' disabled')+'><span>Train all goals</span><span>'+able+' ready</span></button><div class="training-list">'+list.map(f=>{
      const g=goalStatus(f),n=ready(f,'weapons')+ready(f,'combat');
      return '<div class="training-row"><button class="training-open" data-open="'+esc(f.id)+'"><span class="training-name"><strong>'+esc(f.name)+'</strong><b>'+xp(f.xp)+'</b></span><small>'+E.CLASSES[f.loadout].name+' · Overall '+E.overall(f)+(n&&!f.auto?' · <i>'+n+' technique'+(n===1?'':'s')+' ready</i>':'')+'</small><span class="training-goal">'+(T.chosenGoal(f)?'Goal: ':'')+esc(g.title)+(f.auto&&T.chosenGoal(f)?' · auto':'')+'</span>'+(g.detail?'<small>'+esc(g.detail)+'</small>':'')+'</button>'+(T.chosenGoal(f)&&!f.auto?'<button data-train-goal="'+esc(f.id)+'" aria-label="Train '+esc(f.name)+' towards the goal"'+(g.can?'':' disabled')+'>Train</button>':'')+'</div>';
    }).join('')+'</div>';
  }
  function page(f,view){
    return '<div class="training-nav"><button data-open="">← All fighters</button><button data-step="-1" aria-label="Previous fighter">‹</button><button data-step="1" aria-label="Next fighter">›</button></div>'+
      '<div class="training-head"><div><h2>'+esc(f.name)+'</h2><small>'+E.CLASSES[f.loadout].name+' · Overall '+E.overall(f)+' · Potential '+f.potential+'</small></div><strong id="xpBalance">'+xp(f.xp)+'</strong></div>'+goalBox(f)+
      '<div class="training-tabs" role="group" aria-label="Training pages">'+Object.entries(TABS).map(([k,label])=>{const n=k==='attributes'?0:ready(f,k);return '<button data-tab="'+k+'" aria-pressed="'+(k===view.tab)+'">'+label+(n?' <b>'+n+'<span class="sr-only"> ready</span></b>':'')+'</button>';}).join('')+'</div>'+
      (view.tab==='attributes'?attributes(f):map(f,view)+panel(f,view));
  }
  // fighters: the player's roster. view: {fighter, tab, node}, as made by start().
  function render(fighters,view){
    const f=fighters.find(x=>x.id===view.fighter);
    return f?page(f,view):roster(fighters);
  }
  return {start,columns,goalStatus,render};
});
