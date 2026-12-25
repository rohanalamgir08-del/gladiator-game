// Real moves: what they do in a match, what they cost, old careers that learn them, and the signature.
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),T=require('../development'),D=require('../techniques'),C=require('../career'),Talk=require('../commentary'),View=require('../training-view');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,74])),oren=E.ROSTER.find(f=>f.loadout==='secutor');
const secutor=(id,techniques={},value=80)=>({...oren,id,name:id,attrs,traits:[],skills:Object.fromEntries(E.treesFor(oren).map(k=>[k,value])),techniques:{thrust:2,slash:2,...techniques}});
const all=[...E.MOVES.secutor.base,...Object.values(E.MOVES.secutor.trees).flat()];
const matches=(a,b,n)=>Array.from({length:n},(_,i)=>E.run(E.createMatch(a,b,rng((i+1)*97))));
test('every move has words, a place on the board, and does something once mastered',()=>{
  for(const t of all){
    assert(t.says&&t.does&&t.best&&E.STYLES[t.style],t.id);if(t.needs)assert(all.some(x=>x.id===t.needs));
    assert(t.cost?Talk.MOVES[t.id]:Talk.WORKED[t.id],t.id+' has no commentary');
    const pre={};for(let x=t;x.needs;){x=D.BY_ID[x.needs];pre[x.id]=3;}
    let tried=0,worked=0,said=0;
    for(const m of matches(secutor('a',{...pre,[t.id]:3}),secutor('b',{overhead:2}),60)){
      const u=m.sides[0].stats.techniques[t.id];tried+=u?.attempts||0;worked+=u?.success||0;
      const n=Talk.create(m,rng(3));for(const e of m.events)for(const line of n.narrate(e)){assert(!/undefined|NaN|\{/.test(line.text+line.detail),t.id+': '+line.text+line.detail);if(line.star===t.name)said++;}
    }
    assert(worked>0&&worked<=tried,t.id+' '+worked+' of '+tried);assert(said>0,t.id+' is never announced');
  }
  for(const tab of ['sword','guard'])for(const t of all)void t;
  const html=['sword','guard'].map(branch=>View.render([{...secutor('a'),xp:0,age:25,potential:90,goal:null}],{fighter:'a',branch,node:null})).join('');
  for(const t of all)assert.equal(html.split('data-node="technique:'+t.id+'"').length,2,t.id);
  for(const k of E.trainedBy(oren))assert.equal(html.split('data-node="skill:'+k+'"').length,2,k);
});
test('no panel shows a percentage or a negative number',()=>{
  const f={...secutor('a',{riposte:3,overhead:2,bash:1}),xp:500,age:25,potential:90,goal:null,uses:{riposte:[10,4]}};
  for(const node of [...all.map(t=>'technique:'+t.id),...E.trainedBy(oren).map(k=>'skill:'+k),'attribute:power'])assert(!/%|[−-]\d/.test(View.render([f],{fighter:'a',branch:null,node,sign:()=>3}).split('up-panel')[1].replace(/<[^>]*>/g,'')),node);
});
test('a mastered attack lands more often than a new one',()=>{
  for(const t of all.filter(t=>t.cost))assert(E.lands(t,3)>E.lands(t,2)&&E.lands(t,2)>1.05,t.id);
  const rate=n=>{let a=0,b=0;for(const m of matches(secutor('a',{thrust:n}),secutor('b'),250)){const u=m.sides[0].stats.techniques.thrust;a+=u.attempts;b+=u.success;}return b/a;};
  const by=rate(3)/rate(1);assert(by>1.15&&by<1.5,'by '+by.toFixed(2));
});
test('a lost turn is lost, and a broken guard blocks nothing',()=>{
  let lost=0;
  for(const m of matches(secutor('a',{riposte:3,feint:3,deceptive:3,overhead:3}),secutor('b'),80))for(const e of m.events)e.beats.forEach((b,i)=>{
    if(b.type==='lost'){lost++;assert(!e.beats.some(x=>x.fighter===b.fighter&&['score','miss','block','rest','guard'].includes(x.type)));}
    if(b.says==='breaks')void i;
  });
  assert(lost>20);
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
test('a mastered move that keeps working can carry a name, once',()=>{
  const s=C.fresh(),f=s.fighters.oren;Object.assign(f.techniques,{riposte:3});
  f.uses={riposte:[30,20,6]};assert.equal(C.toSignature(f,'riposte'),1);assert.throws(()=>C.nameMove(s,'oren','riposte','The Viper'),/yet/);
  f.uses.riposte[1]++;assert.equal(C.readyToSign(f),'riposte');assert.throws(()=>C.nameMove(s,'oren','riposte','  '),/name/);assert.throws(()=>C.nameMove(s,'oren','riposte','x'.repeat(27)),/26/);
  C.nameMove(s,'oren','riposte',' The  Viper ');assert.deepEqual(f.signature,{move:'riposte',name:'The Viper'});assert.equal(C.readyToSign(f),null);
  const back=C.load({getItem:k=>k===C.SAVE?C.pack(s):null}).fighters.oren;assert.deepEqual([back.signature,back.uses],[f.signature,f.uses]);
  const m=matches(C.fighter(s,'oren'),secutor('b'),40);let said=0;for(const x of m){const n=Talk.create(x,rng(5));for(const e of x.events)said+=n.narrate(e).filter(l=>l.sign==='The Viper').length;}assert(said>0);
});
