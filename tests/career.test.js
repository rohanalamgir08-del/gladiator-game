const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),C=require('../career');
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test('four-week calendar, persistent roster, booking eligibility and manual advance',()=>{
  const s=C.fresh();assert.equal(E.ROSTER.length,8);assert.equal(E.OPPONENTS.length,20);
  assert.equal(C.offers(s).length,12);assert.equal(new Set(C.offers(s).map(o=>o.opponentId)).size,12);
  C.book(s,'cassian','1-0');assert.throws(()=>C.book(s,'cassian','1-1'),/Already/);assert.throws(()=>C.book(s,'tavia','1-0'),/unavailable/);
  C.book(s,'cassian','3-0');assert.throws(()=>C.advance(s),/Complete/);C.cancel(s,'1-0');assert.equal(C.advance(s),2);assert.equal(C.advance(s),3);assert.equal(C.due(s).length,1);
});
for(const winner of [0,1,null])test('records, recovery, history and rewards for result '+winner,()=>{
  const s=C.fresh(),b=C.book(s,'cassian','1-0');const m=E.run(E.createMatch(...C.matchup(s,b.id),()=>.4));m.winner=winner;
  const a=winner===null?'draw':winner===0?'win':'loss',inverse=a==='draw'?'draw':a==='win'?'loss':'win';
  C.complete(s,b.id,m);assert.equal(C.record(s,b.fighterId)[a],1);assert.equal(C.record(s,b.opponentId)[inverse],1);assert.equal(C.points(s,b.fighterId),a==='win'?2:1);
  assert.equal(s.history.length,1);assert.equal(s.history[0].week,1);assert.throws(()=>C.complete(s,b.id,m));assert.throws(()=>C.matchup(s,b.id));assert.throws(()=>C.book(s,'cassian','1-1'));
  assert(C.readyWeek(s,b.fighterId)>1);const store=storage();C.persist(s,store);assert.deepEqual(C.load(store),s);
});
test('recovery differs with workload and prevents conflicting future matches',()=>{
  const s=C.fresh();C.book(s,'cassian','1-0');C.book(s,'cassian','2-0');
  const m=E.run(E.createMatch(...C.matchup(s,'1-0')));m.sides[0].condition=0;m.sides[0].stamina=0;
  assert.equal(C.recovery(m.sides[0]),3);assert.equal(C.recovery({...m.sides[0],condition:100,stamina:100}),1);
  C.complete(s,'1-0',m);C.advance(s);assert.equal(s.bookings[1].status,'missed');assert.equal(C.due(s).length,0);assert.throws(()=>C.book(s,'cassian','2-1'),/recovering/);C.advance(s);C.advance(s);assert.equal(C.readyWeek(s,'cassian'),s.week);
});
test('migration preserves existing progress and legacy history without inventing dates',()=>{
  const old={version:1,records:{cassian:{win:8,loss:2,draw:0}},training:{cassian:9},upgrades:{cassian:{power:2,skill:3,agility:1,guard:2,endurance:1}},techniques:{cassian:{bronze:3}},history:[{fighter:'Cassian Vale',opponent:'Daro Flint',outcome:'win',reason:'Time limit decision'}]};
  const store=storage();store.setItem(C.LEGACY,JSON.stringify(old));const s=C.load(store);C.persist(s,store);
  assert.deepEqual(C.record(s,'cassian'),old.records.cassian);assert.equal(C.record(s,'daro').loss,1);assert.equal(C.points(s,'cassian'),9);assert.equal(C.fighter(s,'cassian').attrs.dexterity,E.ROSTER[0].attrs.dexterity+3);assert.equal(C.fighter(s,'cassian').techniques.bronze,3);assert.equal(s.history[0].week,null);assert.equal(store.getItem(C.LEGACY),JSON.stringify(old));assert.deepEqual(C.load(store),s);
});
test('development persists, respects point costs, and multiple trait effects work',()=>{
  const s=C.fresh();s.training.tavia=10;const a=C.fighter(s,'tavia');C.train(s,'tavia','skill','polearm');assert.equal(C.fighter(s,'tavia').skills.polearm,a.skills.polearm+2);
  C.train(s,'tavia','attribute','power');assert.equal(C.fighter(s,'tavia').attrs.power,a.attrs.power+1);
  s.training.lyra=5;C.train(s,'lyra','technique','spark');assert.equal(C.points(s,'lyra'),2);
  assert.throws(()=>C.train(s,'daro','attribute','power'));
});
