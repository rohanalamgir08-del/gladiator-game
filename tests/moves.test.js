// Real moves: what they do in a match, what they cost, old careers that learn them, and the signature.
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),T=require('../development'),D=require('../techniques'),C=require('../career'),Talk=require('../commentary'),View=require('../training-view');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,74])),man=c=>E.ROSTER.find(f=>f.loadout===c),oren=man('secutor'),CLASSES=Object.keys(E.MOVES);
const of=(c,id,techniques={},value=80)=>({...man(c),id,name:id,attrs,traits:[],skills:Object.fromEntries(E.treesFor(man(c)).map(k=>[k,value])),techniques:{[E.MOVES[c].base[0].id]:2,[E.MOVES[c].base[1].id]:2,...techniques}});
const secutor=(...x)=>of('secutor',...x),movesOf=c=>[...E.MOVES[c].base,...Object.values(E.MOVES[c].trees).flat()],all=movesOf('secutor');
const matches=(a,b,n)=>Array.from({length:n},(_,i)=>E.run(E.createMatch(a,b,rng((i+1)*97))));
for(const c of CLASSES)test(E.CLASSES[c].name+': every move has words, a place on the board, and does something once mastered',()=>{
  const all=movesOf(c),foe=of('secutor','b',{overhead:2,thrust:1});
  for(const t of all){
    assert(t.says&&t.does&&t.best&&E.STYLES[t.style].of===c,t.id);if(t.needs)assert(all.some(x=>x.id===t.needs));
    assert(t.cost?Talk.MOVES[t.id]:Talk.WORKED[t.id],t.id+' has no commentary');
    const pre={};for(let x=t;x.needs;){x=D.BY_ID[x.needs];pre[x.id]=3;}
    let tried=0,worked=0,said=0;
    for(const m of matches(of(c,'a',{...pre,[t.id]:3}),foe,60)){
      const u=m.sides[0].stats.techniques[t.id];tried+=u?.attempts||0;worked+=u?.success||0;
      const n=Talk.create(m,rng(3));for(const e of m.events)for(const line of n.narrate(e)){assert(!/undefined|NaN|\{/.test(line.text+line.detail),t.id+': '+line.text+line.detail);if(line.star===t.name)said++;}
    }
    assert(worked>0&&worked<=tried,t.id+' '+worked+' of '+tried);assert(said>0,t.id+' is never announced');
  }
  const html=['weapon','guard'].map(branch=>View.render([{...of(c,'a'),xp:0,age:25,potential:90,goal:null}],{fighter:'a',branch,node:null})).join('');
  for(const t of all)assert.equal(html.split('data-node="technique:'+t.id+'"').length,2,t.id);
  for(const k of E.trainedBy(man(c)))assert.equal(html.split('data-node="skill:'+k+'"').length,2,k);
});
test('no panel shows a percentage or a negative number',()=>{
  for(const c of CLASSES){
    const list=movesOf(c),f={...of(c,'a',Object.fromEntries(list.map((t,i)=>[t.id,i%4]))),xp:500,age:25,potential:90,goal:null,uses:Object.fromEntries(list.map(t=>[t.id,[10,4]]))};
    for(const node of [...list.map(t=>'technique:'+t.id),...E.trainedBy(f).map(k=>'skill:'+k),'attribute:power'])assert(!/%|undefined|NaN|[−-]\d/.test(View.render([f],{fighter:'a',branch:null,node,sign:()=>3}).split('up-panel')[1].replace(/<[^>]*>/g,'')),node);
  }
});
test('a mastered attack lands more often than a new one',()=>{
  const rate=(id,n)=>{let a=0,b=0;for(const m of matches(secutor('a',{[id]:n}),secutor('b'),400)){const u=m.sides[0].stats.techniques[id];a+=u?.attempts||0;b+=u?.success||0;}return b/a;};
  let sum=0;for(const id of ['thrust','slash','bash','feint'])sum+=rate(id,3)/rate(id,1)/4;assert(sum>1.05,'by '+sum.toFixed(2));
});
test('whoever loses a turn does not lead in the next one',()=>{
  let lost=0;
  for(let i=1;i<=80;i++){
    const again=E.createMatch(secutor('a',{riposte:3,feint:3,deceptive:3,overhead:3}),secutor('b'),rng(i*97));
    while(!again.done){const out=again.sides.map(s=>s.lost&&again.turn%10!==0),e=E.step(again);out.forEach((x,i)=>{if(!x)return;const led=e.beats.find(b=>['score','block','step','firm','counter'].includes(b.type));if(!led)return;lost++;const by=led.type==='score'?led.fighter:1-led.fighter;assert(by!==i||out[1-i],'led after losing the turn');});}
  }
  assert(lost>20,'lost '+lost);
});
test('each stage needs more of the skill, and every mastery makes the next one dearer',()=>{
  const f={...secutor('a',{overhead:2},83),xp:9999,potential:95},t=E.technique(f,'overhead');
  assert.deepEqual(T.status(f,t).needs.filter(n=>!n.met).map(n=>[n.key,n.need]),[['sword',84]]);f.skills.sword=84;assert(T.status(f,t).open);
  const one=T.cost(f,'technique','overhead');f.techniques.thrust=3;f.techniques.slash=3;f.techniques.riposte=3;assert(T.cost(f,'technique','overhead')>=one*2);
  assert.equal(E.styleOf({...f,techniques:{thrust:1}}),null);assert.equal(E.styleOf({...f,techniques:{overhead:3,bash:3}}),'executioner');
});
test('a career from before real moves keeps what was learned, and gets the rest back as XP',()=>{
  const s=C.fresh(),o=s.fighters.oren;
  Object.assign(o,{techniques:{forge:3,surge:2,rampart:1,measured:2,lastcut:1,reserves:3,secondwind:1,press:1},xp:5,goal:['technique','rolling',2],plan:['sword']});
  const store={getItem:k=>k===C.SAVE?JSON.stringify(s):null},was=E.rating({...o,techniques:{}}),t=C.load(store),f=t.fighters.oren;
  assert.deepEqual(f.techniques,{thrust:3,slash:2,deflect:1,lunge:2,overhead:1,wind:3,pin:1});assert.equal(f.xp,5+60);
  assert.deepEqual(f.goal,['technique','double',2]);assert.equal(f.plan,null);assert(E.rating(f)>was);
  assert.equal(E.techniqueName(f,'surge'),'Surge');assert.equal(E.techniqueName(f,'forge'),'Forge');
  const again=C.load({getItem:k=>k===C.SAVE?C.pack(t):null}).fighters.oren;assert.deepEqual(again.techniques,f.techniques);assert.equal(again.xp,f.xp);
  assert.deepEqual(t.fighters.cassian.techniques,s.fighters.cassian.techniques);
});
test('every old technique a class could know becomes one of its moves, and none is lost',()=>{
  const names=Object.keys(D.FORMER).filter(id=>D.FORMER[id].tier!=='foundation');
  for(const c of CLASSES)for(const [old,now] of Object.entries(D.BECAME[c])){assert(names.includes(old),old);assert(movesOf(c).some(t=>t.id===now),now);}
  // Every one of them was open to some class, and the general ones to all six.
  for(const id of names)assert(CLASSES.some(c=>D.BECAME[c][id]),id);
  for(const id of ['circling','firstin','sidestep','answering','unbroken','planted','reserves','faststart','secondwind','opening','changeplan','pattern','closering','workedge','takedown'])for(const c of CLASSES)assert(D.BECAME[c][id],c+' '+id);
  const f={...man('vanguard'),xp:0,techniques:{spark:3,tide:2,tangle:3,haulin:1,longmeasure:2}};assert(T.learnMoves(f));
  assert.deepEqual(f.techniques,{jab:3,netcast:2,netlash:3,dragdown:1});assert.equal(f.xp,0);assert(!T.learnMoves(f));
});
test('a blow that should end it leaves somebody with a last stand on their feet, once',()=>{
  let stood=0;
  for(const m of matches(of('bulwark','a',{laststand:3},70),secutor('b',{overhead:3,bash:3,breaker:3},90),60)){
    const n=m.events.flatMap(e=>e.beats).filter(b=>b.technique==='laststand').length;assert(n<=1);stood+=n;
    for(const s of m.sides)assert(s.condition>=0&&s.condition<=100);
  }
  assert(stood>10,'stood '+stood);
});
test('a wound bleeds only as long as it is open, and each drop is told',()=>{
  let drops=0;
  for(const m of matches(of('thraex','a',{openvein:1}),secutor('b'),200))for(const e of m.events)for(const b of e.beats)if(b.says==='bleeds'){drops++;assert(b.amount>0&&b.amount<=2);assert.equal(b.fighter,0);}
  assert(drops>30);
});
test('whoever knows no heavy attack swings wildly, and no longer once they learn one',()=>{
  const count=f=>matches(f,secutor('b'),40).reduce((n,m)=>n+(m.sides[0].stats.techniques.swing?.attempts||0),0);
  assert(count(of('hoplomachus','a'))>20);assert.equal(count(of('hoplomachus','a',{fullstretch:1})),0);assert.equal(E.techniqueName(man('hoplomachus'),'swing'),'Wild swing');
});
test('a mastered move that keeps working can carry a name, once',()=>{
  const s=C.fresh(),f=s.fighters.oren;Object.assign(f.techniques,{riposte:3});
  f.uses={riposte:[30,20,6]};assert.equal(C.toSignature(f,'riposte'),1);assert.throws(()=>C.nameMove(s,'oren','riposte','The Viper'),/yet/);
  f.uses.riposte[1]++;assert.equal(C.readyToSign(f),'riposte');assert.throws(()=>C.nameMove(s,'oren','riposte','  '),/name/);assert.throws(()=>C.nameMove(s,'oren','riposte','x'.repeat(27)),/26/);
  C.nameMove(s,'oren','riposte',' The  Viper ');assert.deepEqual(f.signature,{move:'riposte',name:'The Viper'});assert.equal(C.readyToSign(f),null);
  const back=C.load({getItem:k=>k===C.SAVE?C.pack(s):null}).fighters.oren;assert.deepEqual([back.signature,back.uses],[f.signature,f.uses]);
  const m=matches(C.fighter(s,'oren'),secutor('b'),40);let said=0;for(const x of m){const n=Talk.create(x,rng(5));for(const e of x.events)said+=n.narrate(e).filter(l=>l.sign==='The Viper').length;}assert(said>0);
});
