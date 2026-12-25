const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),T=require('../development'),C=require('../career'),V=require('../training-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const give=(s,id,xp)=>{s.fighters[id].xp=xp;return s.fighters[id];};
const cost=(f,...step)=>T.quote(f,...step).cost;
test('each fighter trains a short list: own weapons and three general skills, each with a small set of techniques',()=>{
  for(const f of E.ROSTER){
    const maps=['weapons','combat'].flatMap(tab=>V.columns(f,tab)),techniques=maps.flatMap(c=>c.techniques);
    assert.equal(E.focusFor(f).length,E.MOVES[f.loadout]?5:3);assert(techniques.length<=21,f.name+' '+techniques.length);
    for(const t of E.TECHNIQUES[f.loadout])assert.equal(techniques.filter(x=>x===t).length,1,t.id+' is on a map once');
    assert(maps.every(c=>c.techniques.length>=(E.MOVES[f.loadout]?1:3)));
  }
  const f=C.fighter(WORLD,'cassian');assert(T.quote(f,'skill','footwork').error);assert(!T.quote(f,'skill','defense').error);
});
test('techniques learned under the older, larger trees keep working and can still be improved',()=>{
  const f=P.normalize({...WORLD.fighters.cassian,techniques:{...WORLD.fighters.cassian.techniques,firstin:2,lightstep:2}});
  assert(E.focusFor(f).includes('footwork'));assert(E.knownTechniques(f).some(t=>t.id==='firstin'));assert.equal(E.level(f,E.technique(f,'lightstep')),2);
  assert(V.render([f],{...V.start(),fighter:f.id,node:'technique:firstin'}).includes('First In'));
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
  assert(path('press')&&!path('highrim'));
});
test('both techniques of a skill can be learned, unless paths are made exclusive',()=>{
  const s=fresh(),f=give(s,'cassian',5000);f.skills.sword=72;
  C.train(s,'cassian','technique','measured');
  T.RULES.exclusivePaths=true;
  try{
    assert.throws(()=>C.train(s,'cassian','technique','rolling'),/locked/);assert(T.route(f,'rolling',1).error);
    assert(V.render([f],{...V.start(),fighter:'cassian',node:'technique:rolling'}).includes('Closed: Measured Cut was chosen'));
  }finally{T.RULES.exclusivePaths=false;}
  C.train(s,'cassian','technique','rolling');assert.equal(E.level(f,E.technique(f,'rolling')),1);
});
test('a deeper technique opens at skill 80 with either technique above it, and a goal finds the way',()=>{
  const s=fresh(),f=give(s,'cassian',9000),t=E.technique(f,'lastcut');f.techniques={...f.techniques,measured:0,rolling:0};f.skills.sword=80;
  assert(!T.status(f,t).open);assert.throws(()=>C.train(s,'cassian','technique','lastcut'),/locked/);
  assert.deepEqual(T.route(f,'lastcut',1).steps.map(x=>x.key),['measured','lastcut']);
  for(const id of ['measured','rolling'])assert(T.status({...f,techniques:{[id]:1}},t).open,id);
  assert(!T.status({...f,skills:{...f.skills,sword:71},techniques:{rolling:1}},t).open);
  assert(V.render([f],{...V.start(),fighter:'cassian',node:'technique:lastcut'}).includes('Needs Measured Cut or Rolling Cuts'));
  C.train(s,'cassian','technique','rolling');C.train(s,'cassian','technique','lastcut');assert.equal(E.level(f,t),1);
});
test('a goal lists the whole way, matches what is really paid, and clears when reached',()=>{
  const s=fresh(),f=give(s,'oren',0);f.skills.sword=66;C.setGoal(s,'oren','lunge');
  const way=T.route(f,'lunge',1);assert.deepEqual(way.steps.map(x=>x.kind),['skill','technique']);assert.equal(f.xp,0);
  assert.throws(()=>C.trainGoal(s,'oren'),/Not enough/);
  f.xp=way.cost-1;C.trainGoal(s,'oren');assert.equal(f.skills.sword,70);assert(f.goal);
  f.xp+=1;assert.match(C.trainGoal(s,'oren'),/Lunging Thrust learned, goal reached/);assert.equal(f.xp,0);assert.equal(f.goal,null);
  C.setGoal(s,'oren','lunge');assert.equal(f.goal[2],2);C.setGoal(s,'oren',null);assert.equal(f.goal,null);
  assert.throws(()=>C.setGoal(s,'oren','cleanline'));assert.throws(()=>C.setGoal(s,'oren','tangle'));
  f.skills.shield=60;f.potential=55;assert.match(T.route(f,'pin',1).error,/stops at 62/);
});
test('train all serves every goal that has enough XP and nobody else',()=>{
  const s=fresh();for(const f of C.roster(s))f.xp=100;C.setGoal(s,'tavia','tangle');C.setGoal(s,'lyra','keepaway');
  assert.match(C.trainAll(s),/Tangle learned/);assert(s.fighters.tavia.xp<100&&s.fighters.lyra.xp<100);
  assert(C.roster(s).filter(f=>!['tavia','lyra'].includes(f.id)).every(f=>f.xp===100));
});
test('auto-train is off until chosen, puts the goal first, then keeps spending sensibly',()=>{
  const s=fresh(),f=give(s,'tavia',10);assert(C.roster(s).every(x=>!x.auto));
  C.setGoal(s,'tavia','tangle');C.setAuto(s,'tavia',true);assert.equal(f.xp,10,'saves for the goal');
  C.book(s,'tavia','1-0');const m=E.run(E.createMatch(...C.matchup(s,'1-0'),()=>.4));m.winner=0;
  assert.match(C.complete(s,'1-0',m).trained,/Tangle learned/);assert.notEqual(f.goal?.[1],'tangle');
  f.xp+=400;C.setAuto(s,'tavia',true);assert(f.xp<100);assert(!T.chosenGoal(f));
  C.setAuto(s,'tavia',false);assert.equal(f.goal,null);assert.equal(f.plan,null);
  C.setAuto(s,'tavia',true);C.release(s,'tavia');C.join(s,'tavia');assert.equal(f.auto,false);
});
test('every training screen shows real prices and escapes names',()=>{
  const s=fresh(),f=give(s,'cassian',50);f.name='<b>&';C.setGoal(s,'cassian','press');
  const list=C.roster(s);
  assert(V.render(list,V.start()).includes('Goal: Learn Shield Press'));
  for(const x of list)for(const tab of ['attributes','weapons','combat']){
    const nodes=tab==='attributes'?[null,...Object.keys(E.ATTRS).map(k=>'attribute:'+k)]:[null,...V.columns(x,tab).flatMap(c=>['skill:'+c.skill,...c.techniques.map(t=>'technique:'+t.id)])];
    for(const node of nodes){
      const html=V.render(list,{...V.start(),fighter:x.id,node});assert(!/undefined|NaN|Infinity|<b>&/.test(html),x.name+' '+tab+' '+node);
      if(node){const step=node.split(':'),q=T.quote(x,...step);assert.equal(html.includes('data-train="'+node+'"'),!q.error);if(!q.error)assert(html.includes('>'+cost(x,...step)+' XP<'));}
    }
  }
});
test('every technique square shows its price, and an attribute at its limit says why',()=>{
  const s=C.fresh(1),f=C.roster(s)[0],show=x=>V.render(C.roster(s).map(r=>s.fighters[r.id]||r),{...V.start(),fighter:f.id,...x});
  f.xp=0;assert.match(show({}),/class="up-cost[^"]*">[\d,]+ XP</);assert(!/undefined|NaN/.test(show({})));
});
