/* Training screens: the whole roster at a glance, then one fighter's upgrades, as a
   tree of pictures. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./development.js'));
  else root.TrainingView=factory(root.Arena,root.Development,Art,IconArt);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,T,A,I){
  'use strict';
  // What each number does in a match, in plain words. Keep in step with engine.js.
  const ATTRIBUTE_HELP={power:'Hits harder.',speed:'Strikes first more often and is harder to hit.',endurance:'Tires more slowly, and rests for less time after a match.',resilience:'Blocks more and takes less damage from each hit.',strength:'Blocks more, hits a little harder and carries heavy gear better.',dexterity:'Lands more hits.',iq:'Lands more hits, and wastes fewer attacks when tired.'};
  const SKILL_HELP={footwork:'Strikes first more often and is harder to hit.',defense:'Guards more often and blocks more.',conditioning:'Tires more slowly, and gets breath back faster.',awareness:'Lands more hits.',control:'Hits harder.',sword:'Sword attacks land more often.',shield:'Blocks more attacks.',polearm:'Trident and spear attacks land more often.',dual:'Attacks with both blades land more often.',net:'Net attacks land more often.',armor:'Takes less damage from each hit.'};
  // Names short enough for a small screen.
  const SHORT={awareness:'Awareness',control:'Arena control',sword:'Sword',shield:'Shield',dual:'Two blades',net:'Net',armor:'Heavy armor'};
  // What each class fights with, for people who do not know the Roman names.
  const PLAIN={bulwark:'Sword and big shield',vanguard:'Trident and net',thraex:'Curved sword',secutor:'Sword and heavy armor',dimachaerus:'Two swords',hoplomachus:'Spear and shield'};
  // branch is 'body' or a skill; node is what the panel explains, 'kind:key', or null for a sensible start.
  const start=()=>({fighter:null,tab:'upgrades',branch:null,node:null});
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const xp=n=>n.toLocaleString('en-US')+' XP';
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const STAGE_VERB=['','Learn','Practice','Master'];
  const icon=(k,size,cls)=>I?I.html(k,size,cls):'';
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';

  /* ---- What there is to upgrade ---- */
  const list=(f,skill)=>[...E.TECHNIQUES[f.loadout].filter(t=>t.skill===skill),...E.DISCIPLINE_TREES[skill].filter(t=>t.path)];
  const columns=(f,tab)=>(tab==='weapons'?E.CLASSES[f.loadout].skills:E.focusFor(f)).map(skill=>({skill,techniques:list(f,skill)}));
  const branches=f=>[...columns(f,'weapons'),...columns(f,'combat')].map(c=>c.skill);
  const affordable=(f,kind,key)=>{const q=T.quote(f,kind,key);return !q.error&&q.cost<=f.xp;};
  const ready=f=>branches(f).flatMap(k=>list(f,k)).filter(t=>affordable(f,'technique',t.id)).length;
  const isGoal=(f,t)=>T.chosenGoal(f)&&f.goal[1]===t.id;
  const label=(f,k)=>k==='polearm'?(f.loadout==='vanguard'?'Trident':'Spear'):SHORT[k]||E.ATTRS[k]||E.DISCIPLINES[k];
  // A technique shows what it does rather than which skill it hangs under.
  const EFFECT={evade:'footwork',initiative:'speed',riposte:'counter',block:'shield',counter:'counter',poise:'resilience',recovery:'endurance',thrift:'endurance',breath:'conditioning',accuracy:'dexterity',impact:'power',momentum:'speed',drain:'tire',topple:'fall',pierce:'sword',followup:'dual',soak:'armor',blockdrain:'tire',missdrain:'tire',snare:'net',batter:'power'};
  const picture=t=>t.effects?EFFECT[Object.keys(t.effects)[0]]||t.skill:t.defense?'defense':t.skill;
  const about=t=>t.effects?t.desc:t.defense?'A firm guard that also gives back breath and momentum.':t.momentum?'A big, tiring attack that can swing the match.':'A reliable attack that costs little stamina.';
  const pips=n=>'<span class="pips" aria-hidden="true">'+[1,2,3].map(i=>'<i'+(i<=n?' class="on"':'')+'></i>').join('')+'</span>';
  function describe(f,node){
    const [kind,key]=node.split(':'),t=kind==='technique'&&E.technique(f,key),n=t?E.level(f,t):0;
    return t?{kind,key,icon:picture(t),name:t.name,text:about(t),verb:STAGE_VERB[n+1]}:{kind,key,icon:key,name:label(f,key),text:ATTRIBUTE_HELP[key]||SKILL_HELP[key],verb:'+1'};
  }
  // Something this fighter can buy now and where it is, {branch, node}, or null: a technique if there is one.
  function offer(f){
    for(const k of branches(f)){const t=list(f,k).find(t=>affordable(f,'technique',t.id));if(t)return {branch:k,node:'technique:'+t.id};}
    const k=Object.keys(f.attrs).find(k=>affordable(f,'attribute',k)),b=branches(f).find(k=>affordable(f,'skill',k));
    return k?{branch:'body',node:'attribute:'+k}:b?{branch:b,node:'skill:'+b}:null;
  }
  // Fills in what the player has not chosen: the first weapon, and something that can be bought there.
  function settle(f,view){
    if(view.node){const [kind,key]=view.node.split(':');if(kind==='attribute')return {branch:'body',node:view.node};if(kind==='skill'&&branches(f).includes(key))return {branch:key,node:view.node};const t=kind==='technique'&&branches(f).flatMap(k=>list(f,k)).find(t=>t.id===key);if(t)return {branch:t.skill,node:view.node};}
    const branch=view.branch==='body'||branches(f).includes(view.branch)?view.branch:branches(f)[0];
    if(branch==='body')return {branch,node:'attribute:'+E.CLASSES[f.loadout].lean[0]};
    const t=list(f,branch).find(t=>affordable(f,'technique',t.id));return {branch,node:t?'technique:'+t.id:'skill:'+branch};
  }

  /* ---- One tree at a time ---- */
  // What the next step costs, on its square. Greyed while it is locked, green when there is enough XP.
  const tag=(f,kind,key,locked)=>{const n=T.cost(f,kind,key);return n===null?'<span class="up-cost done">Mastered</span>':locked==='full'?'<span class="up-cost">At limit</span>':'<span class="up-cost'+(locked?'':n<=f.xp?' can':' short')+'">'+xp(n)+'</span>';};
  const full=(f,kind,key)=>T.quote(f,kind,key).error?'full':'';
  function spot(f,t,x,y,on){
    const s=T.status(f,t),locked=!s.open&&s.level<3;
    return '<button class="up-node'+(s.level?' known':'')+(affordable(f,'technique',t.id)?' ready':'')+(locked?' locked':'')+'" style="left:'+x+'%;top:'+y+'px" data-node="technique:'+t.id+'" aria-pressed="'+on+'"><span class="up-disc">'+icon(picture(t),36)+(locked?icon('lock',16,'up-lock'):'')+'</span>'+(isGoal(f,t)?'<em>Goal</em>':'')+'<span>'+esc(t.name)+'</span>'+pips(s.level)+tag(f,'technique',t.id,locked)+'<span class="sr-only">'+(locked?'Locked':E.LEVELS[s.level])+'</span></button>';
  }
  function board(f,{branch,node}){
    const on=n=>n===node;
    if(branch==='body')return '<div class="up-body">'+Object.keys(E.ATTRS).map(k=>'<button class="up-node'+(affordable(f,'attribute',k)?' ready':'')+(full(f,'attribute',k)?' locked':'')+'" data-node="attribute:'+k+'" aria-pressed="'+on('attribute:'+k)+'"><span class="up-disc">'+icon(k,36)+(full(f,'attribute',k)?icon('lock',16,'up-lock'):'')+'</span><span>'+label(f,k)+'</span><b>'+f.attrs[k]+'</b>'+tag(f,'attribute',k,full(f,'attribute',k))+'</button>').join('')+'</div>';
    const all=list(f,branch),deep=all.find(t=>t.deep),row=all.filter(t=>!t.deep),xs=row.length===3?[17,50,83]:[28,72],known=t=>E.level(f,t)>0;
    const above=deep.after.map(id=>row.findIndex(t=>t.id===id)),middle=above.reduce((a,i)=>a+xs[i],0)/above.length;
    // Lines in a 100 wide box that stretches with the page.
    const line=(x,y,x2,y2,lit)=>'<path'+(lit?' class="on"':'')+' d="M'+x+' '+y+'V'+(y+11)+'H'+x2+'V'+y2+'"/>';
    return '<div class="up-tree"><svg viewBox="0 0 100 366" preserveAspectRatio="none" aria-hidden="true">'+row.map((t,i)=>line(50,70,xs[i],96,known(t))).join('')+above.map(i=>line(xs[i],213,middle,244,known(deep))).join('')+'</svg>'+
      '<button class="up-node up-root known" data-node="skill:'+branch+'" aria-pressed="'+on('skill:'+branch)+'"><span class="up-disc">'+icon(branch,42)+'</span><span>'+label(f,branch)+'<b>'+E.proficiency(f,branch)+'</b>'+tag(f,'skill',branch,full(f,'skill',branch))+'</span></button>'+
      row.map((t,i)=>spot(f,t,xs[i],94,on('technique:'+t.id))).join('')+spot(f,deep,middle,240,on('technique:'+deep.id))+'</div>';
  }
  function buyButton(f,node,verb){
    const q=T.quote(f,...node.split(':'));
    return '<button class="primary" data-train="'+node+'"'+(q.cost>f.xp?' disabled':'')+'><span>'+verb+'</span><span>'+xp(q.cost)+'</span></button>';
  }
  function panel(f,node){
    const x=describe(f,node),off=-T.percent(f,x.kind,x.key),q=T.quote(f,x.kind,x.key),cheaper=off>0?'<span class="discount">'+off+'% cheaper for '+esc(f.name.split(' ')[0])+'</span>':'';
    const box=(more,side=cheaper)=>'<section class="up-panel" aria-label="Details"><div class="up-title"><h3>'+esc(x.name)+'</h3>'+side+'</div><p>'+esc(x.text)+'</p>'+more+'</section>';
    if(x.kind!=='technique')return box(q.error?'<p class="up-why">'+esc(q.error)+'</p>':buyButton(f,node,x.verb));
    const t=E.technique(f,x.key),s=T.status(f,t);
    if(s.level===3)return box('<p class="met">Mastered.</p>','');
    if(s.closed)return box('<p class="need">Closed: '+esc(E.technique(f,t.excludes).name)+' was chosen.</p>','');
    const needs=s.needs.filter(n=>!n.met).map(n=>n.kind==='skill'?'<button class="up-need" data-node="skill:'+n.key+'"><span>Needs '+label(f,n.key)+' '+n.need+'</span><span>Now '+n.have+' ›</span></button>':'<p class="need">Needs '+esc(n.name)+' learned</p>').join('');
    const way=T.route(f,t.id,s.level+1),goal=way.error?'<p class="muted">'+esc(way.error)+'</p>':isGoal(f,t)?'<button data-goal="">Clear goal</button>':s.open&&q.cost<=f.xp?'':'<button data-goal="'+t.id+'">Set as goal · '+xp(way.cost)+' in all</button>';
    return box(needs+(s.open?buyButton(f,node,x.verb):'')+goal);
  }
  function tree(f,view){
    const at=settle(f,view);
    return '<div class="up-medals" role="group" aria-label="What to upgrade"><button data-branch="body" aria-pressed="'+(at.branch==='body')+'">'+icon('body',32)+'<span>Body</span><b>'+Math.round(E.body(f))+'</b></button>'+branches(f).map(k=>'<button data-branch="'+k+'" aria-pressed="'+(k===at.branch)+'" '+'>'+icon(k,32)+'<span>'+label(f,k)+'</span><b>'+E.proficiency(f,k)+'</b></button>').join('')+'</div><div class="up-split"><div class="up-board">'+board(f,at)+'</div>'+panel(f,at.node)+'</div>';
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
    return '<div class="goal-box"><div><strong>'+(T.chosenGoal(f)?'Goal: ':'')+esc(g.title)+'</strong><small>'+esc(g.detail||'Tap a technique to set one.')+'</small></div>'+(T.chosenGoal(f)&&!f.auto?'<button data-train-goal="'+esc(f.id)+'"'+(g.can?'':' disabled')+'>Train</button>':'')+
      '<label class="auto"><input type="checkbox" data-auto'+(f.auto?' checked':'')+'> Auto-train</label></div>';
  }

  /* ---- Screens ---- */
  function roster(list){
    const able=list.filter(f=>!f.auto&&goalStatus(f).can).length;
    return '<div class="section-head"><h2>Training</h2><span>Win: 20 XP · Draw or loss: 10 XP</span></div><button class="primary" data-train-all'+(able?'':' disabled')+'><span>Train all goals</span><span>'+able+' ready</span></button><div class="training-list">'+list.map(f=>{
      const g=goalStatus(f),n=ready(f);
      return '<div class="training-row"><button class="training-open" data-open="'+esc(f.id)+'">'+face(f)+'<span class="training-words"><span class="training-name"><strong>'+esc(f.name)+'</strong><b>'+xp(f.xp)+'</b></span><small>'+PLAIN[f.loadout]+' · Age '+f.age+' · '+E.overall(f)+' overall'+(n&&!f.auto?' · <i>'+plural(n,'upgrade')+' ready</i>':'')+'</small><span class="training-goal">'+(T.chosenGoal(f)?'Goal: ':'')+esc(g.title)+(f.auto&&T.chosenGoal(f)?' · auto':'')+'</span>'+(g.detail?'<small>'+esc(g.detail)+'</small>':'')+'</span></button>'+(T.chosenGoal(f)&&!f.auto?'<button data-train-goal="'+esc(f.id)+'" aria-label="Train '+esc(f.name)+' towards the goal"'+(g.can?'':' disabled')+'>Train</button>':'')+'</div>';
    }).join('')+'</div>';
  }
  // The one tab for upgrades at the top of a fighter's page, with how many techniques are ready.
  const tabs=(f,current)=>{const n=ready(f);return '<button data-tab="upgrades" aria-pressed="'+!!current+'">Upgrades'+(n?' <b>'+n+'<span class="sr-only"> ready</span></b>':'')+'</button>';};
  // The faces at the top: tap one to go to that fighter. A green mark means something can be learned.
  const strip=(fighters,id)=>fighters.map(f=>'<button data-open="'+esc(f.id)+'" aria-pressed="'+(f.id===id)+'" aria-label="'+esc(f.name)+(ready(f)?', upgrade ready':'')+'">'+face(f)+(ready(f)?'<i></i>':'')+'</button>').join('');
  const page=(f,view)=>tree(f,view)+goalBox(f);
  // fighters: the player's roster. view: as made by start().
  function render(fighters,view){
    const f=fighters.find(x=>x.id===view.fighter);
    return f?page(f,view):roster(fighters);
  }
  return {start,offer,PLAIN,icon,columns,goalStatus,ready,tabs,strip,render};
});
