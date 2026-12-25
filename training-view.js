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
  // On the squares of a board, where there is even less room.
  const BRIEF={control:'Control',conditioning:'Stamina',awareness:'Awareness',armor:'Armor'};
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
  const list=(f,skill)=>[...E.TECHNIQUES[f.loadout].filter(t=>t.skill===skill),...E.treeOf(f,skill).filter(t=>t.path)];
  const columns=(f,tab)=>(tab==='weapons'?E.CLASSES[f.loadout].skills:E.focusFor(f)).map(skill=>({skill,techniques:list(f,skill)}));
  const branches=f=>[...columns(f,'weapons'),...columns(f,'combat')].map(c=>c.skill);
  /* Where everything stands for a class with real moves: [column, row] of each skill and move. Lines run from what a
     move grows out of, or else from its skill; from names the few that hang under something else. */
  const BOARDS={secutor:{
    sword:{name:'Sword',icon:'sword',at:{sword:[2,1],awareness:[3,1],defense:[4,1],slash:[1,2],thrust:[2,2],feint:[3,2],riposte:[4,2],control:[1,3],overhead:[2,3],deceptive:[3,3],perfect:[4,3],double:[1,4],lunge:[2,4],deflect:[4,4],relentless:[1,5]},from:{control:'slash',double:'control'}},
    guard:{name:'Shield and body',icon:'shield',at:{shield:[1,1],armor:[2,1],conditioning:[3,1],footwork:[4,1],bash:[1,2],check:[2,2],wind:[3,2],rise:[4,2],breaker:[1,3],pin:[2,3]},from:{check:'armor'}}
  }};
  const boardOf=(f,key)=>Object.keys(BOARDS[f.loadout]||{}).find(b=>Object.hasOwn(BOARDS[f.loadout][b].at,key));
  // What to open for a skill: its board, or the skill itself.
  const branchFor=(f,skill)=>boardOf(f,skill)||skill;
  const affordable=(f,kind,key)=>{const q=T.quote(f,kind,key);return !q.error&&q.cost<=f.xp;};
  const ready=f=>branches(f).flatMap(k=>list(f,k)).filter(t=>affordable(f,'technique',t.id)).length;
  const isGoal=(f,t)=>T.chosenGoal(f)&&f.goal[1]===t.id;
  const label=(f,k)=>k==='polearm'?(f.loadout==='vanguard'?'Trident':'Spear'):SHORT[k]||E.ATTRS[k]||E.DISCIPLINES[k];
  // A technique shows what it does rather than which skill it hangs under.
  const EFFECT={evade:'footwork',initiative:'speed',riposte:'counter',block:'shield',counter:'counter',poise:'resilience',recovery:'endurance',thrift:'endurance',breath:'conditioning',accuracy:'dexterity',impact:'power',momentum:'speed',drain:'tire',topple:'fall',pierce:'sword',followup:'dual',soak:'armor',blockdrain:'tire',missdrain:'tire',snare:'net',batter:'power'};
  const picture=t=>t.real?t.icon:t.effects?EFFECT[Object.keys(t.effects)[0]]||t.skill:t.defense?'defense':t.skill;
  const about=t=>t.effects||t.real?t.desc:t.defense?'A firm guard that also gives back breath and momentum.':t.momentum?'A big, tiring attack that can swing the match.':'A reliable attack that costs little stamina.';
  const pips=n=>'<span class="pips" aria-hidden="true">'+[1,2,3].map(i=>'<i'+(i<=n?' class="on"':'')+'></i>').join('')+'</span>';
  function describe(f,node){
    const [kind,key]=node.split(':'),t=kind==='technique'&&E.technique(f,key),n=t?E.level(f,t):0;
    return t?{kind,key,icon:picture(t),name:t.name,text:about(t),verb:STAGE_VERB[n+1]}:{kind,key,icon:key,name:label(f,key),text:ATTRIBUTE_HELP[key]||SKILL_HELP[key],verb:'+1'};
  }
  // Something this fighter can buy now and where it is, {branch, node}, or null: a technique if there is one.
  function offer(f){
    for(const k of branches(f)){const t=list(f,k).find(t=>affordable(f,'technique',t.id));if(t)return {branch:branchFor(f,k),node:'technique:'+t.id};}
    const k=Object.keys(f.attrs).find(k=>affordable(f,'attribute',k)),b=branches(f).find(k=>affordable(f,'skill',k));
    return k?{branch:'body',node:'attribute:'+k}:b?{branch:branchFor(f,b),node:'skill:'+b}:null;
  }
  // Fills in what the player has not chosen: the first weapon, and something that can be bought there.
  function settle(f,view){
    if(view.node){const [kind,key]=view.node.split(':');if(kind==='attribute')return {branch:'body',node:view.node};if(kind==='skill'&&branches(f).includes(key))return {branch:branchFor(f,key),node:view.node};const t=kind==='technique'&&branches(f).flatMap(k=>list(f,k)).find(t=>t.id===key);if(t)return {branch:branchFor(f,t.skill),node:view.node};}
    if(BOARDS[f.loadout]&&view.branch!=='body'){
      const boards=BOARDS[f.loadout],branch=Object.hasOwn(boards,view.branch||'')?view.branch:Object.keys(boards)[0];
      return {branch,node:null}; // The whole board first. A tap opens the panel over it.
    }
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
    return '<button class="up-node'+(s.level?' known':'')+(affordable(f,'technique',t.id)?' ready':'')+(locked?' locked':'')+'" style="left:'+x+'%;top:'+y+'px" data-node="technique:'+t.id+'" aria-pressed="'+on+'"><span class="up-disc">'+icon(picture(t),36)+(locked?icon('lock',16,'up-lock'):'')+tag(f,'technique',t.id,locked)+'</span>'+(isGoal(f,t)?'<em>Goal</em>':'')+'<span>'+esc(t.name)+'</span>'+pips(s.level)+'<span class="sr-only">'+(locked?'Locked':E.LEVELS[s.level])+'</span></button>';
  }
  /* ---- The board of a class with real moves ---- */
  const HIGH=104,GAP=30;
  function moveBoard(f,{branch,node}){
    const {at,from}=BOARDS[f.loadout][branch],rows=Math.max(...Object.values(at).map(p=>p[1])),mid=x=>x*100-50,top=y=>(y-1)*(HIGH+GAP),isSkill=k=>Object.hasOwn(E.DISCIPLINES,k);
    const known=k=>!isSkill(k)&&E.level(f,E.technique(f,k))>0,paths=[[],[]];
    for(const [k,[x,y]] of Object.entries(at)){
      const t=isSkill(k)?null:E.technique(f,k),root=from[k]||(t?(t.needs&&at[t.needs]?t.needs:t.skill):null);if(!root)continue;
      // To the next row a line goes straight across the gap; a longer one goes down beside the column it ends in.
      const [a,b]=at[root],start='M'+mid(a)+' '+(top(b)+HIGH),lit=t?known(k):known(root);
      paths[lit?1:0].push('<path'+(lit?' class="on"':'')+' d="'+(y===b+1?start+'V'+(top(y)-15)+'H'+mid(x)+'V'+top(y):start+'V'+(top(b+1)-21)+'H'+(x*100-99)+'V'+(top(y)-9)+'H'+mid(x)+'V'+top(y))+'"/>');
    }
    const high=top(rows)+HIGH,square=([k,[x,y]])=>{
      const where=' style="grid-area:'+y+'/'+x+'"';
      if(isSkill(k)){const n=E.proficiency(f,k),id='skill:'+k;return '<button class="mv skill'+(affordable(f,'skill',k)?' can':'')+'"'+where+' data-node="'+id+'" aria-pressed="'+(id===node)+'">'+icon(k,26)+'<span>'+(BRIEF[k]||label(f,k))+'</span><b>'+n+'</b><u class="mv-bar"><i style="width:'+n+'%"></i></u></button>';}
      const t=E.technique(f,k),s=T.status(f,t),n=s.level,id='technique:'+k,shut=!n&&!s.open,can=affordable(f,'technique',k);
      return '<button class="mv l'+n+(shut?' shut':'')+(can?' can':'')+(f.signature?.move===k?' sig':'')+'"'+where+' data-node="'+id+'" aria-pressed="'+(id===node)+'">'+icon(shut?'lock':t.icon,26)+'<span>'+esc(t.name)+'</span><small>'+(isGoal(f,t)?'Goal':n===3?'★ Mastered':xp(T.cost(f,'technique',k)))+'</small>'+pips(n)+'<span class="sr-only">'+(shut?'Locked':E.LEVELS[n])+'</span></button>';
    };
    return '<p class="mv-key"><span>Skill, 1 to 99</span><span class="move">Technique, to master</span></p><div class="mv-tree"><svg viewBox="0 0 400 '+high+'" style="height:'+high+'px" preserveAspectRatio="none" aria-hidden="true">'+paths.flat().join('')+'</svg>'+Object.entries(at).map(square).join('')+'</div>';
  }
  function board(f,{branch,node}){
    if(branch!=='body'&&BOARDS[f.loadout])return moveBoard(f,{branch,node});
    const on=n=>n===node;
    if(branch==='body')return '<div class="up-body">'+Object.keys(E.ATTRS).map(k=>'<button class="up-node'+(affordable(f,'attribute',k)?' ready':'')+(full(f,'attribute',k)?' locked':'')+'" data-node="attribute:'+k+'" aria-pressed="'+on('attribute:'+k)+'"><span class="up-disc">'+icon(k,36)+(full(f,'attribute',k)?icon('lock',16,'up-lock'):'')+tag(f,'attribute',k,full(f,'attribute',k))+'</span><span>'+label(f,k)+'</span><b>'+f.attrs[k]+'</b></button>').join('')+'</div>';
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
  // Five points at once, or as many as potential allows: [points, cost].
  function several(f,skill){
    const x={...f,skills:{...f.skills}};let n=0,cost=0;
    for(;n<5;n++){const q=T.quote(x,'skill',skill);if(q.error)break;cost+=q.cost;x.skills[skill]++;}
    return [n,cost];
  }
  // How much oftener an attack gets through than when it was first learned: "about 1.3 times as often".
  const often=(t,n)=>t.hit&&n>1?'It lands about '+E.lands(t,n).toFixed(1).replace('.0','')+' times as often'+(n===2?' as when it was new.':'.'):'';
  const kind=(name,n)=>'<span class="up-kind">'+(n===undefined?'':pips(n))+name+'</span>';
  // The next stages a skill opens, nearest first.
  const opens=(f,skill)=>branches(f).flatMap(k=>list(f,k)).filter(t=>t.skill===skill).flatMap(t=>{const s=T.status(f,t),n=s.needs.find(n=>n.kind==='skill'&&!n.met);return n?[[n.need,STAGE_VERB[s.level+1]+' '+t.name]]:[];}).sort((a,b)=>a[0]-b[0]).slice(0,3);
  /* uses and signature: how the move has done for this fighter, and the name it may carry. sign is how many more
     times it has to work first, 0 when it is ready and null when it cannot; see toSignature in career.js. */
  function signing(f,t,sign){
    const [tries,worked]=f.uses?.[t.id]||[0,0],mine=f.signature?.move===t.id;
    return (tries?'<p class="muted">Worked '+worked.toLocaleString('en-US')+' of '+plural(tries,'time')+' in matches.</p>':'')+
      (mine?'<p>The signature: <b class="sig">'+esc(f.signature.name)+'</b>. A little better in the last round.</p>':
      sign===0?'<form class="signing" data-sign="'+t.id+'"><label for="signName">This move can be the signature. What is it called?</label><div><input id="signName" type="text" maxlength="26" autocomplete="off" placeholder="The Emperor’s Hammer"><button>Name it</button></div></form>':
      sign?'<p class="muted">Can become the signature once it works '+plural(sign,'more time')+'.</p>':'');
  }
  function panel(f,node,sign){
    const x=describe(f,node),cheaper=T.percent(f,x.kind,x.key)<0?'<p class="discount">Cheaper for '+esc(f.name.split(' ')[0])+'</p>':'',q=T.quote(f,x.kind,x.key);
    const box=(tag,more)=>'<section class="up-panel" aria-label="Details"><div class="up-title"><h3>'+esc(x.name)+'</h3>'+tag+(BOARDS[f.loadout]&&x.kind!=='attribute'?'<button class="up-close" data-node="" aria-label="Close">✕</button>':'')+'</div>'+more+'</section>';
    if(x.kind!=='technique'){
      const next=x.kind==='skill'?opens(f,x.key):[],[n,cost]=x.kind==='skill'&&!q.error?several(f,x.key):[0,0];
      return box(kind((x.kind==='skill'?'Skill · ':'')+(x.kind==='skill'?E.proficiency(f,x.key):f.attrs[x.key])),'<p>'+esc(x.text)+' Every point helps.</p>'+(next.length?'<ul class="up-opens">'+next.map(([need,what])=>'<li><b>'+need+'</b> '+esc(what)+'</li>').join('')+'</ul>':'')+
        (q.error?'<p class="up-why">'+esc(q.error)+'</p>':cheaper+'<div class="up-buy">'+buyButton(f,node,x.verb)+(n>1?'<button data-train="'+node+'" data-times="'+n+'"'+(cost>f.xp?' disabled':'')+'><span>+'+n+'</span><span>'+xp(cost)+'</span></button>':'')+'</div>'));
    }
    const t=E.technique(f,x.key),s=T.status(f,t),l=s.level,sets=t.real?branches(f).flatMap(k=>list(f,k)).filter(y=>y.needs===t.id).map(y=>y.name):[];
    const text=(t.says&&!l?'<p class="up-says">“'+esc(t.says)+'”</p>':'')+'<p>'+esc(x.text)+(l<3&&often(t,l)?' '+often(t,l):'')+'</p>'+
      (t.best?'<p class="up-best'+(l===3?' has':'')+'"><b>★ Mastered:</b> '+esc((often(t,3)+' '+t.best).trim())+'</p>':'')+(sets.length&&l<3?'<p class="muted">Leads to '+esc(sets.join(' and '))+'.</p>':'')+(t.real&&l?signing(f,t,sign):'');
    if(l===3)return box(kind('Mastered',3),text+(t.best?'':'<p class="met">Mastered.</p>'));
    if(s.closed)return box(kind('Technique',l),text+'<p class="need">Closed: '+esc(E.technique(f,t.excludes).name)+' was chosen.</p>');
    const met=s.needs.filter(n=>n.met),needs=(met.length?'<p class="met">'+met.map(n=>'✓ '+esc(n.kind==='skill'?label(f,n.key)+' '+n.need:n.name)).join(' &nbsp; ')+'</p>':'')+s.needs.filter(n=>!n.met).map(n=>'<button class="up-need" data-node="'+n.kind+':'+n.key+'"><span>Needs '+(n.kind==='skill'?label(f,n.key)+' '+n.need:esc(n.name))+'</span><span>'+(n.kind==='skill'?'Now '+n.have:'Not learned')+' ›</span></button>').join('');
    const dear=l===2&&T.rise(f)>1?'<p class="muted">Dearer, with '+plural(T.mastered(f),'technique')+' mastered already.</p>':'';
    const way=T.route(f,t.id,l+1),goal=way.error?'<p class="muted">'+esc(way.error)+'</p>':isGoal(f,t)?'<button data-goal="">Clear goal</button>':s.open&&q.cost<=f.xp?'':'<button data-goal="'+t.id+'">Set as goal · '+xp(way.cost)+' in all</button>';
    return box(kind('Technique',l),text+needs+(s.open?cheaper+dear+buyButton(f,node,(l===2?'★ ':'')+x.verb):'')+goal);
  }
  // What to upgrade: the body, then the boards of a class with real moves, or else each skill.
  function medals(f,at){
    const one=(key,pic,name,n)=>'<button data-branch="'+key+'" aria-pressed="'+(key===at.branch)+'">'+icon(pic,32)+'<span>'+name+'</span>'+(n===''?'':'<b>'+n+'</b>')+'</button>',body=one('body','body','Body',Math.round(E.body(f))),boards=BOARDS[f.loadout];
    if(!boards)return '<div class="up-medals" role="group" aria-label="What to upgrade">'+body+branches(f).map(k=>one(k,k,label(f,k),E.proficiency(f,k))).join('')+'</div>';
    const done=T.mastered(f),style=E.styleOf(f);
    return '<div class="up-medals three" role="group" aria-label="What to upgrade">'+body+Object.entries(boards).map(([k,b])=>one(k,b.icon,b.name,Object.keys(b.at).filter(x=>!Object.hasOwn(E.DISCIPLINES,x)&&E.level(f,E.technique(f,x))===3).length+' ★')).join('')+'</div>'+
      '<p class="mv-style">'+(style?'<b>'+E.STYLES[style].name+'.</b> '+E.STYLES[style].desc:done?'Master what belongs together, and a way of fighting will show.':'Master a technique, and a way of fighting will show.')+'</p>';
  }
  function tree(f,view){
    const at=settle(f,view),[kind,key]=(at.node||'').split(':');
    return medals(f,at)+'<div class="up-split"><div class="up-board'+(BOARDS[f.loadout]&&at.branch!=='body'?' flat':'')+'">'+board(f,at)+'</div>'+(at.node?panel(f,at.node,kind==='technique'&&view.sign?view.sign(key):null):'<section class="up-panel hint" aria-label="Details"><p>Tap a square to see what it does.</p></section>')+'</div>';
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
    return '<div class="section-head"><h2>Training</h2><span>A win teaches more than a loss, and a higher circuit more than a lower one</span></div><button class="primary" data-train-all'+(able?'':' disabled')+'><span>Train all goals</span><span>'+able+' ready</span></button><div class="training-list">'+list.map(f=>{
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
