const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),T=require('../development'),C=require('../career'),V=require('../training-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const give=(s,id,xp)=>{s.fighters[id].xp=xp;return s.fighters[id];};
const cost=(f,...step)=>T.quote(f,...step).cost;
test('each fighter trains their own weapons and all five general skills, each with a small set of techniques',()=>{
  for(const f of E.ROSTER){
    const maps=['weapons','combat'].flatMap(tab=>V.columns(f,tab)),techniques=maps.flatMap(c=>c.techniques);
    assert.equal(E.focusFor(f).length,5);assert(techniques.length>=13&&techniques.length<=17,f.name+' '+techniques.length);
    for(const t of E.TECHNIQUES[f.loadout])assert.equal(techniques.filter(x=>x===t).length,1,t.id+' is on a map once');
    assert(maps.every(c=>c.techniques.length>=1));
  }
  const f=C.fighter(WORLD,'cassian');assert(T.quote(f,'skill','polearm').error);assert(!T.quote(f,'skill','footwork').error);
});
test('techniques learned before there were real moves become moves',()=>{
  const f=P.normalize({...WORLD.fighters.cassian,xp:0,techniques:{bronze:2,anchor:1,firstin:2,lightstep:2}});
  assert.deepEqual(f.techniques,{shortcut:2,shove:1,rooted:2});assert.equal(f.xp,0);assert(E.knownTechniques(f).some(t=>t.id==='rooted'));
});
test('saves with training points load with ten times as much XP',()=>{
  const s=fresh(),store=storage(),f=s.fighters.cassian;delete f.xp;delete f.auto;f.points=7;C.persist(s,store);
  const a=C.load(store).fighters.cassian;assert.equal(a.xp,70);assert.equal(a.points,undefined);assert.equal(a.auto,false);
});
test('prices rise with the value, and natural strengths lower them by at most half',()=>{
  const f={...E.ROSTER[0],id:'x',traits:[]},at=v=>T.cost({...f,skills:{...f.skills,sword:v}},'skill','sword');
  assert(at(50)<at(70)&&at(70)*2<at(90));
  const g={...E.ROSTER[0],traits:['prodigy','patient']};
  assert(T.cost(g,'skill','defense')<T.cost({...g,traits:[]},'skill','defense'));
  for(const x of Object.values(WORLD.fighters))for(const k of E.trainedBy(x))assert(T.percent(x,'skill',k)>=-50&&T.percent(x,'skill',k)<=0);
  const path=t=>T.strengths({...E.ROSTER[0],traits:['driven']},'technique',t).some(x=>x.label==='Bold nature');
  assert(path('ramming')&&!path('towerwall'));
});
test('a technique needs its skill and the one it grows out of, and a goal finds the way',()=>{
  const s=fresh(),f=give(s,'cassian',9000),t=E.technique(f,'shutdoor');f.techniques={shortcut:1,shove:1};f.skills.defense=80;
  assert(!T.status(f,t).open);assert.throws(()=>C.train(s,'cassian','technique','shutdoor'),/locked/);
  assert.deepEqual(T.route(f,'shutdoor',1).steps.map(x=>x.key),['shortanswer','shutdoor']);
  assert(T.status({...f,techniques:{shortanswer:1}},t).open);assert(!T.status({...f,skills:{...f.skills,defense:79},techniques:{shortanswer:1}},t).open);
  assert(V.render([f],{...V.start(),fighter:'cassian',node:'technique:shutdoor'}).includes('Needs Short Answer'));
  C.train(s,'cassian','technique','shortanswer');C.train(s,'cassian','technique','shutdoor');assert.equal(E.level(f,t),1);
});
test('a goal lists the whole way, matches what is really paid, and clears when reached',()=>{
  const s=fresh(),f=give(s,'oren',0);f.skills.sword=66;C.setGoal(s,'oren','lunge');
  const way=T.route(f,'lunge',1);assert.deepEqual(way.steps.map(x=>x.kind),['skill','technique']);assert.equal(f.xp,0);
  assert.throws(()=>C.trainGoal(s,'oren'),/Not enough/);
  f.xp=way.cost-1;C.trainGoal(s,'oren');assert.equal(f.skills.sword,70);assert(f.goal);
  f.xp+=1;assert.match(C.trainGoal(s,'oren'),/Lunging Thrust learned, goal reached/);assert.equal(f.xp,0);assert.equal(f.goal,null);
  C.setGoal(s,'oren','lunge');assert.equal(f.goal[2],2);C.setGoal(s,'oren',null);assert.equal(f.goal,null);
  assert.throws(()=>C.setGoal(s,'oren','jab'));assert.throws(()=>C.setGoal(s,'oren','netcast'));
  f.skills.shield=60;f.potential=55;assert.match(T.route(f,'pin',1).error,/stops at 67/);
});
test('train all serves every goal that has enough XP and nobody else',()=>{
  const s=fresh();for(const f of C.roster(s))f.xp=100;C.setGoal(s,'tavia','stepsting');C.setGoal(s,'lyra','outofreach');
  assert.match(C.trainAll(s),/Step and Sting learned/);assert(s.fighters.tavia.xp<100&&s.fighters.lyra.xp<100);
  assert(C.roster(s).filter(f=>!['tavia','lyra'].includes(f.id)).every(f=>f.xp===100));
});
test('training in a slump counts towards the peak, which shows once the slump is over',()=>{
  const s=fresh(),f=give(s,'tavia',5000);f.turn=['slump',s.week+20];f.peak=0;T.train(f,'attribute','power');f.turn=null;assert.equal(f.peak,E.overall(f));
});
test('auto-train is off until chosen, puts the goal first, then keeps spending sensibly',()=>{
  const s=fresh(),f=give(s,'tavia',20);assert(C.roster(s).every(x=>!x.auto));
  C.setGoal(s,'tavia','stepsting');C.setAuto(s,'tavia',true);assert.equal(f.xp,20,'saves for the goal');
  C.book(s,'tavia','1-0');const m=E.run(E.createMatch(...C.matchup(s,'1-0'),()=>.4));m.winner=0;
  assert.match(C.complete(s,'1-0',m).trained,/Step and Sting learned/);assert.notEqual(f.goal?.[1],'stepsting');
  f.xp+=400;C.setAuto(s,'tavia',true);assert(f.xp<100);assert(!T.chosenGoal(f));
  C.setAuto(s,'tavia',false);assert.equal(f.goal,null);assert.equal(f.plan,null);
  C.setAuto(s,'tavia',true);C.release(s,'tavia');C.join(s,'tavia');assert.equal(f.auto,false);
});
test('every training screen shows real prices and escapes names',()=>{
  const s=fresh(),f=give(s,'cassian',50);f.name='<b>&';C.setGoal(s,'cassian','towerwall');
  const list=C.roster(s);
  assert(V.render(list,V.start()).includes('Goal: Learn Tower Wall'));
  for(const x of list)for(const tab of ['attributes','weapons','combat']){
    const nodes=tab==='attributes'?[null,...Object.keys(E.ATTRS).map(k=>'attribute:'+k)]:[null,...V.columns(x,tab).flatMap(c=>['skill:'+c.skill,...c.techniques.map(t=>'technique:'+t.id)])];
    for(const node of nodes){
      const html=V.render(list,{...V.start(),fighter:x.id,node});assert(!/undefined|NaN|Infinity|<b>&/.test(html),x.name+' '+tab+' '+node);
      if(node){const step=node.split(':'),q=T.quote(x,...step);assert.equal(html.includes('data-train="'+node+'"'),!q.error);if(!q.error)assert(html.includes('>'+cost(x,...step)+' XP<'));}
    }
  }
});
test('every square shows its price, and an attribute at its limit says why',()=>{
  const s=C.fresh(1),f=C.roster(s)[0],show=x=>V.render(C.roster(s).map(r=>s.fighters[r.id]||r),{...V.start(),fighter:f.id,...x});
  f.xp=0;assert.match(show({branch:'body'}),/class="up-cost[^"]*">[\d,]+ XP</);assert.match(show({}),/<small>[\d,]+ XP</);assert(!/undefined|NaN/.test(show({})));
  // Close to potential the panel warns and still sells; past the hard cap it only explains.
  const node='attribute:power',at=n=>{f.potential=E.overall(f)+n;return show({branch:'body',node});},wait=s.fighters[f.id];assert.equal(wait,f);
  assert(!at(9).includes('Harder from here'));
  const near=at(1);assert.match(near,/Harder from here/);assert.match(near,/up-node steep/);assert(near.includes('data-train="'+node+'"'));assert(near.includes('stops at '+T.bodyCap(f)+' overall'));
  const end=at(-6);assert.match(end,/As far as this body goes/);assert(!end.includes('data-train="'+node+'"')&&!end.includes('Harder from here'));
});
test('a fighter with much XP is marked even when no technique can be bought, and a single cheap point marks nobody',()=>{
  const s=fresh(),f=C.fighter(s,C.roster(s)[0].id);f.auto=false;
  const marked=()=>V.strip([f],null).includes('<i></i>');
  for(const t of [...E.TECHNIQUES[f.loadout],...Object.values(E.MOVES[f.loadout].trees).flat()])f.techniques[t.id]=3; // Nothing left to learn.
  f.potential=99;f.xp=576;assert.equal(V.ready(f),0);assert(V.worth(f)&&marked());
  f.xp=Math.min(...E.trainedBy(f).map(k=>cost(f,'skill',k)));assert(!V.worth(f)&&!marked());
  f.xp=5000;f.auto=true;assert(!V.worth(f));
});
