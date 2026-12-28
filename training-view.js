/* Training screens: the whole roster at a glance, then one fighter's upgrades, as
   boards of pictures. Builds HTML only; game.js wires the buttons. */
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
  // branch is 'body', 'weapon' or 'guard', see BOARDS; node is what the panel explains, 'kind:key', or null for a sensible start.
  const start=()=>({fighter:null,tab:'upgrades',branch:null,node:null});
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const xp=n=>n.toLocaleString('en-US')+' XP';
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const STAGE_VERB=['','Learn','Practice','Master'];
  const icon=(k,size,cls)=>I?I.html(k,size,cls):'';
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';

  /* ---- What there is to upgrade ---- */
  const list=(f,skill)=>[...E.TECHNIQUES[f.loadout].filter(t=>t.skill===skill),...E.treeOf(f,skill)];
  const columns=(f,tab)=>(tab==='weapons'?E.CLASSES[f.loadout].skills:E.focusFor(f)).map(skill=>({skill,techniques:list(f,skill)}));
  const branches=f=>[...columns(f,'weapons'),...columns(f,'combat')].map(c=>c.skill);
  /* Where everything stands: [column, row] of each skill and move, on two boards for each class. Lines run from what a
     move grows out of, or else from its skill; from names the few that hang under something else. */
  const BOARDS={
    bulwark:{
      weapon:{name:'Sword',icon:'sword',at:{sword:[1,1],awareness:[2,1],control:[3,1],defense:[4,1],shortcut:[1,2],waitforit:[2,2],slowmarch:[3,2],shortanswer:[4,2],cleave:[1,3],lowcut:[2,3],shutdoor:[4,3],towerwall:[4,4]},from:{}},
      guard:{name:'Shield and body',icon:'shield',at:{shield:[1,1],armor:[2,1],conditioning:[3,1],footwork:[4,1],shove:[1,2],letitring:[2,2],laststand:[3,2],rooted:[4,2],ramming:[1,3],wideopen:[2,3]},from:{}}
    },
    vanguard:{
      weapon:{name:'Trident',icon:'polearm',at:{polearm:[1,1],awareness:[2,1],control:[3,1],defense:[4,1],jab:[1,2],falsecast:[2,2],keepdistance:[3,2],catchblade:[4,2],longthrust:[1,3],emptynet:[2,3],harpoon:[1,4]},from:{}},
      guard:{name:'Net and body',icon:'net',at:{net:[1,1],footwork:[3,1],conditioning:[4,1],netcast:[1,2],netlash:[2,2],outofreach:[3,2],freshlegs:[4,2],dragdown:[1,3],haulthem:[2,3],stepsting:[3,3]},from:{}}
    },
    thraex:{
      weapon:{name:'Sword',icon:'sword',at:{sword:[1,1],awareness:[3,1],control:[4,1],hookcut:[1,2],backhand:[2,2],falseangle:[3,2],openvein:[4,2],overtop:[1,3],hamstring:[2,3],blindside:[3,3],salt:[4,3]},from:{}},
      guard:{name:'Shield and body',icon:'shield',at:{shield:[1,1],defense:[2,1],footwork:[3,1],conditioning:[4,1],smallshield:[1,2],quickreturn:[2,2],slipcut:[3,2],faststrike:[4,2],glance:[1,3]},from:{}}
    },
    secutor:{
      weapon:{name:'Sword',icon:'sword',at:{sword:[2,1],awareness:[3,1],defense:[4,1],slash:[1,2],thrust:[2,2],feint:[3,2],riposte:[4,2],control:[1,3],overhead:[2,3],deceptive:[3,3],perfect:[4,3],double:[1,4],lunge:[2,4],deflect:[4,4],relentless:[1,5]},from:{control:'slash',double:'control'}},
      guard:{name:'Shield and body',icon:'shield',at:{shield:[1,1],armor:[2,1],conditioning:[3,1],footwork:[4,1],bash:[1,2],check:[2,2],wind:[3,2],rise:[4,2],breaker:[1,3],pin:[2,3]},from:{check:'armor'}}
    },
    dimachaerus:{
      weapon:{name:'Two blades',icon:'dual',at:{dual:[2,1],leftright:[1,2],crosscut:[3,2],hiltpunch:[4,2],control:[1,3],spinning:[2,3],scissor:[3,3],gathering:[4,3],thirdcut:[1,4],tempest:[1,5]},from:{control:'leftright',thirdcut:'control'}},
      guard:{name:'Answers and body',icon:'counter',at:{defense:[1,1],awareness:[2,1],footwork:[3,1],conditioning:[4,1],otherhand:[1,2],onelies:[2,2],stepinside:[3,2],bloodup:[4,2],mirrorcut:[1,3],bladecatch:[2,3]},from:{}}
    },
    hoplomachus:{
      weapon:{name:'Spear',icon:'polearm',at:{polearm:[1,1],control:[3,1],awareness:[4,1],spearthrust:[1,2],highthrust:[2,2],atbay:[3,2],lowhigh:[4,2],fullstretch:[1,3],spearcast:[2,3],behindpoint:[3,3]},from:{}},
      guard:{name:'Shield and body',icon:'shield',at:{shield:[1,1],defense:[2,1],footwork:[3,1],conditioning:[4,1],roundpunch:[1,2],dagger:[2,2],stepback:[3,2],longbreath:[4,2],shieldrush:[1,3],betweenplates:[2,3],roundwall:[1,4]},from:{}}
    }
  };
  // The board a skill or a move stands on.
  const boardOf=(f,key)=>Object.keys(BOARDS[f.loadout]).find(b=>Object.hasOwn(BOARDS[f.loadout][b].at,key));
  const affordable=(f,kind,key)=>{const q=T.quote(f,kind,key);return !q.error&&q.cost<=f.xp;};
  const ready=f=>branches(f).flatMap(k=>list(f,k)).filter(t=>affordable(f,'technique',t.id)).length;
  /* Whether there is something worth buying: a technique, or five points at once of a skill or an attribute (or all that are left). A single
     cheap point does not count, or everybody would be marked after every match, nor does anything past a soft cap, where the
     price climbs (steepness). Auto-train spends by itself. */
  const worth=f=>!f.auto&&(ready(f)>0||[...branches(f).map(k=>['skill',k]),...Object.keys(f.attrs).map(k=>['attribute',k])].some(([kind,k])=>{const [n,cost]=several(f,kind,k);return n>0&&cost<=f.xp&&!(T.steepness(f,kind,k)>1);}));
  const isGoal=(f,t)=>T.chosenGoal(f)&&f.goal[1]===t.id;
  const label=(f,k)=>k==='polearm'?(f.loadout==='vanguard'?'Trident':'Spear'):SHORT[k]||E.ATTRS[k]||E.DISCIPLINES[k];
  const pips=n=>'<span class="pips" aria-hidden="true">'+[1,2,3].map(i=>'<i'+(i<=n?' class="on"':'')+'></i>').join('')+'</span>';
  function describe(f,node){
    const [kind,key]=node.split(':'),t=kind==='technique'&&E.technique(f,key),n=t?E.level(f,t):0;
    return t?{kind,key,icon:t.icon,name:t.name,text:t.desc,verb:STAGE_VERB[n+1]}:{kind,key,icon:key,name:label(f,key),text:ATTRIBUTE_HELP[key]||SKILL_HELP[key],verb:'+1'};
  }
  // Something this fighter can buy now and where it is, {branch, node}, or null: a technique if there is one.
  function offer(f){
    for(const k of branches(f)){const t=list(f,k).find(t=>affordable(f,'technique',t.id));if(t)return {branch:boardOf(f,t.id),node:'technique:'+t.id};}
    // What still has the usual price comes before what is past its soft cap.
    const find=(kind,keys)=>{const can=keys.filter(k=>affordable(f,kind,k));return can.find(k=>T.steepness(f,kind,k)===1)||can[0];};
    let k=find('attribute',Object.keys(f.attrs));const b=find('skill',branches(f));
    if(k&&b&&T.steepness(f,'attribute',k)>1&&T.steepness(f,'skill',b)===1)k=null;
    return k?{branch:'body',node:'attribute:'+k}:b?{branch:boardOf(f,b),node:'skill:'+b}:null;
  }
  // Fills in what the player has not chosen: the first weapon, and something that can be bought there.
  function settle(f,view){
    if(view.node){const [kind,key]=view.node.split(':');if(kind==='attribute')return {branch:'body',node:view.node};if(kind==='skill'&&branches(f).includes(key))return {branch:boardOf(f,key),node:view.node};const t=kind==='technique'&&branches(f).flatMap(k=>list(f,k)).find(t=>t.id===key);if(t)return {branch:boardOf(f,key),node:view.node};}
    if(view.branch==='body')return {branch:'body',node:'attribute:'+E.CLASSES[f.loadout].lean[0]};
    // The whole board first. A tap opens the panel over it.
    return {branch:Object.hasOwn(BOARDS[f.loadout],view.branch||'')?view.branch:'weapon',node:null};
  }

  /* ---- The body ---- */
  // What the next point costs, on its square. Greyed at the limit, green when there is enough XP.
  const tag=(f,k)=>{const n=T.cost(f,'attribute',k);return full(f,k)?'<span class="up-cost">At limit</span>':'<span class="up-cost'+(n<=f.xp?' can':' short')+'">'+xp(n)+'</span>';};
  const full=(f,k)=>!!T.quote(f,'attribute',k).error;
  // Past the soft cap, where every point costs more: said on the panel, and shown in another color on the board.
  const steep=(f,kind,key)=>T.steepness(f,kind,key)>1&&!T.quote(f,kind,key).error;
  function harder(f,kind,key){
    if(!steep(f,kind,key))return '';
    const n=T.steepness(f,kind,key),body=kind==='attribute'&&T.room(f)<=0;
    return '<p class="up-steep"><b>Harder from here.</b> '+(body?'The body is close to what a potential of '+Math.round(f.potential)+' allows, so every attribute':(kind==='skill'?'This skill':label(f,key))+' is well past a potential of '+Math.round(f.potential)+', so a point')+' costs '+(n<10?n.toFixed(1).replace('.0',''):Math.round(n))+' times as much, and the price keeps climbing. '+(body?'Training stops at '+T.bodyCap(f)+' overall.':kind==='skill'?'It stops at '+T.skillCap(f)+'.':'A weaker attribute gives more for the same XP.')+'</p>';
  }
  /* ---- One board at a time ---- */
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
      if(isSkill(k)){const n=E.proficiency(f,k),id='skill:'+k;return '<button class="mv skill'+(affordable(f,'skill',k)?' can':'')+(steep(f,'skill',k)?' steep':'')+'"'+where+' data-node="'+id+'" aria-pressed="'+(id===node)+'">'+icon(k,26)+'<span>'+(BRIEF[k]||label(f,k))+'</span><b>'+n+'</b><u class="mv-bar"><i style="width:'+n+'%"></i></u></button>';}
      const t=E.technique(f,k),s=T.status(f,t),n=s.level,id='technique:'+k,shut=!n&&!s.open,can=affordable(f,'technique',k);
      return '<button class="mv l'+n+(shut?' shut':'')+(can?' can':'')+(f.signature?.move===k?' sig':'')+'"'+where+' data-node="'+id+'" aria-pressed="'+(id===node)+'">'+icon(shut?'lock':t.icon,26)+'<span>'+esc(t.name)+'</span><small>'+(isGoal(f,t)?'Goal':n===3?'★ Mastered':xp(T.cost(f,'technique',k)))+'</small>'+pips(n)+'<span class="sr-only">'+(shut?'Locked':E.LEVELS[n])+'</span></button>';
    };
    return '<p class="mv-key"><span>Skill, 1 to 99</span><span class="move">Technique, to master</span></p><div class="mv-tree"><svg viewBox="0 0 400 '+high+'" style="height:'+high+'px" preserveAspectRatio="none" aria-hidden="true">'+paths.flat().join('')+'</svg>'+Object.entries(at).map(square).join('')+'</div>';
  }
  function board(f,{branch,node}){
    if(branch!=='body')return moveBoard(f,{branch,node});
    const on=n=>n===node;
    return '<div class="up-body">'+Object.keys(E.ATTRS).map(k=>'<button class="up-node'+(affordable(f,'attribute',k)?' ready':'')+(full(f,k)?' locked':steep(f,'attribute',k)?' steep':'')+'" data-node="attribute:'+k+'" aria-pressed="'+on('attribute:'+k)+'"><span class="up-disc">'+icon(k,36)+(full(f,k)?icon('lock',16,'up-lock'):'')+tag(f,k)+'</span><span>'+label(f,k)+'</span><b>'+f.attrs[k]+'</b></button>').join('')+'</div>';
  }
  function buyButton(f,node,verb){
    const q=T.quote(f,...node.split(':'));
    return '<button class="primary" data-train="'+node+'"'+(q.cost>f.xp?' disabled':'')+'><span>'+verb+'</span><span>'+xp(q.cost)+'</span></button>';
  }
  // Five points at once, or as many as potential allows: [points, cost].
  function several(f,kind,key){
    const x={...f,skills:{...f.skills},attrs:{...f.attrs}};let n=0,cost=0;
    for(;n<5;n++){const q=T.quote(x,kind,key);if(q.error)break;cost+=q.cost;(kind==='skill'?x.skills:x.attrs)[key]++;}
    return [n,cost];
  }
  // What a further stage does for every attack.
  const often=(t,n)=>t.hit&&n>1?'It lands more often'+(n===2?' than when it was new.':'.'):'';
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
  // What makes a step cheaper or dearer for this fighter. Only attributes say why, since the boards need the room.
  function nature(f,what,key){
    const n=T.percent(f,what,key),why=T.strengths(f,what,key);if(!why.length)return '';
    const who=esc(f.name.split(' ')[0]),names=sign=>why.filter(x=>x.percent*sign>0).map(x=>x.label).join(', '),less=names(-1),more=names(1);
    return '<p class="discount'+(n>0?' dear':'')+'">'+(n<0?'Cheaper for ':n>0?'Dearer for ':'The usual price for ')+who+(what==='attribute'?'<small>'+(less?'Cheaper: '+less:'')+(less&&more?'. ':'')+(more?'Dearer: '+more:'')+'</small>':'')+'</p>';
  }
  function panel(f,node,sign){
    const x=describe(f,node),cheaper=nature(f,x.kind,x.key),q=T.quote(f,x.kind,x.key);
    const box=(tag,more)=>'<section class="up-panel" aria-label="Details"><div class="up-title"><h3>'+esc(x.name)+'</h3>'+tag+(x.kind!=='attribute'?'<button class="up-close" data-node="" aria-label="Close">✕</button>':'')+'</div>'+more+'</section>';
    if(x.kind!=='technique'){
      const next=x.kind==='skill'?opens(f,x.key):[],[n,cost]=x.kind==='skill'&&!q.error?several(f,'skill',x.key):[0,0];
      return box(kind((x.kind==='skill'?'Skill · ':'')+(x.kind==='skill'?E.proficiency(f,x.key):f.attrs[x.key])),'<p>'+esc(x.text)+' Every point helps.</p>'+(next.length?'<ul class="up-opens">'+next.map(([need,what])=>'<li><b>'+need+'</b> '+esc(what)+'</li>').join('')+'</ul>':'')+
        (q.error?'<p class="up-why">'+esc(q.error)+'</p>':(harder(f,x.kind,x.key)||cheaper)+'<div class="up-buy">'+buyButton(f,node,x.verb)+(n>1?'<button data-train="'+node+'" data-times="'+n+'"'+(cost>f.xp?' disabled':'')+'><span>+'+n+'</span><span>'+xp(cost)+'</span></button>':'')+'</div>'));
    }
    const t=E.technique(f,x.key),s=T.status(f,t),l=s.level,sets=branches(f).flatMap(k=>list(f,k)).filter(y=>y.needs===t.id).map(y=>y.name);
    const text=(!l?'<p class="up-says">“'+esc(t.says)+'”</p>':'')+'<p>'+esc(x.text)+(l<3&&often(t,l)?' '+often(t,l):'')+'</p>'+
      '<p class="up-best'+(l===3?' has':'')+'"><b>★ Mastered:</b> '+esc((often(t,3)+' '+t.best).trim())+'</p>'+(sets.length&&l<3?'<p class="muted">Leads to '+esc(sets.join(' and '))+'.</p>':'')+(l?signing(f,t,sign):'');
    if(l===3)return box(kind('Mastered',3),text);
    const met=s.needs.filter(n=>n.met),needs=(met.length?'<p class="met">'+met.map(n=>'✓ '+esc(n.kind==='skill'?label(f,n.key)+' '+n.need:n.name)).join(' &nbsp; ')+'</p>':'')+s.needs.filter(n=>!n.met).map(n=>'<button class="up-need" data-node="'+n.kind+':'+n.key+'"><span>Needs '+(n.kind==='skill'?label(f,n.key)+' '+n.need:esc(n.name))+'</span><span>'+(n.kind==='skill'?'Now '+n.have:'Not learned')+' ›</span></button>').join('');
    const dear=l===2&&T.rise(f)>1?'<p class="muted">Dearer, with '+plural(T.mastered(f),'technique')+' mastered already.</p>':'';
    const way=T.route(f,t.id,l+1),goal=way.error?'<p class="muted">'+esc(way.error)+'</p>':isGoal(f,t)?'<button data-goal="">Clear goal</button>':s.open&&q.cost<=f.xp?'':'<button data-goal="'+t.id+'">Set as goal · '+xp(way.cost)+' in all</button>';
    return box(kind('Technique',l),text+needs+(s.open?cheaper+dear+buyButton(f,node,(l===2?'★ ':'')+x.verb):'')+goal);
  }
  // What to upgrade: the body, then the two boards of the class.
  function medals(f,at){
    const one=(key,pic,name,n)=>'<button data-branch="'+key+'" aria-pressed="'+(key===at.branch)+'">'+icon(pic,32)+'<span>'+name+'</span>'+(n===''?'':'<b>'+n+'</b>')+'</button>',body=one('body','body','Body',Math.round(E.body(f))),boards=BOARDS[f.loadout];
    const done=T.mastered(f),style=E.styleOf(f);
    return '<div class="up-medals three" role="group" aria-label="What to upgrade">'+body+Object.entries(boards).map(([k,b])=>one(k,b.icon,b.name,Object.keys(b.at).filter(x=>!Object.hasOwn(E.DISCIPLINES,x)&&E.level(f,E.technique(f,x))===3).length+' ★')).join('')+'</div>'+
      '<p class="mv-style">'+(style?'<b>'+E.STYLES[style].name+'.</b> '+E.STYLES[style].desc:done?'Master what belongs together, and a way of fighting will show.':'Master a technique, and a way of fighting will show.')+'</p>';
  }
  function tree(f,view){
    const at=settle(f,view),[kind,key]=(at.node||'').split(':');
    return medals(f,at)+'<div class="up-split"><div class="up-board'+(at.branch!=='body'?' flat':'')+'">'+board(f,at)+'</div>'+(at.node?panel(f,at.node,kind==='technique'&&view.sign?view.sign(key):null):'<section class="up-panel hint" aria-label="Details"><p>Tap a square to see what it does.</p></section>')+'</div>';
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
    return '<div class="section-head"><h2>Training</h2><span>A win teaches more than a loss, and a higher arena more than a lower one</span></div><button class="primary" data-train-all'+(able?'':' disabled')+'><span>Train all goals</span><span>'+able+' ready</span></button><div class="training-list">'+list.map(f=>{
      const g=goalStatus(f),n=ready(f);
      return '<div class="training-row"><button class="training-open" data-open="'+esc(f.id)+'">'+face(f)+'<span class="training-words"><span class="training-name"><strong>'+esc(f.name)+'</strong><b>'+xp(f.xp)+'</b></span><small>'+PLAIN[f.loadout]+' · Age '+f.age+' · '+E.overall(f)+' overall'+(n&&!f.auto?' · <i>'+plural(n,'upgrade')+' ready</i>':'')+'</small><span class="training-goal">'+(T.chosenGoal(f)?'Goal: ':'')+esc(g.title)+(f.auto&&T.chosenGoal(f)?' · auto':'')+'</span>'+(g.detail?'<small>'+esc(g.detail)+'</small>':'')+'</span></button>'+(T.chosenGoal(f)&&!f.auto?'<button data-train-goal="'+esc(f.id)+'" aria-label="Train '+esc(f.name)+' towards the goal"'+(g.can?'':' disabled')+'>Train</button>':'')+'</div>';
    }).join('')+'</div>';
  }
  // The one tab for upgrades at the top of a fighter's page, with how many techniques are ready.
  const tabs=(f,current)=>{const n=ready(f);return '<button data-tab="upgrades" aria-pressed="'+!!current+'">Upgrades'+(n?' <b>'+n+'<span class="sr-only"> ready</span></b>':worth(f)?' <i class="xp-dot"><span class="sr-only">XP to spend</span></i>':'')+'</button>';};
  // The faces at the top: tap one to go to that fighter. A green mark means there is something worth buying.
  const strip=(fighters,id)=>fighters.map(f=>'<button data-open="'+esc(f.id)+'" aria-pressed="'+(f.id===id)+'" aria-label="'+esc(f.name)+(worth(f)?', XP to spend':'')+'">'+face(f)+(worth(f)?'<i></i>':'')+'</button>').join('');
  const page=(f,view)=>tree(f,view)+goalBox(f);
  // fighters: the player's roster. view: as made by start().
  function render(fighters,view){
    const f=fighters.find(x=>x.id===view.fighter);
    return f?page(f,view):roster(fighters);
  }
  return {start,offer,PLAIN,icon,columns,goalStatus,ready,worth,tabs,strip,render};
});
