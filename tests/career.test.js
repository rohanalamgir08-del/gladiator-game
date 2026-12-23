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
  const s=C.fresh();s.fighters.tavia.points=10;const a=C.fighter(s,'tavia');C.train(s,'tavia','skill','polearm');assert.equal(C.fighter(s,'tavia').skills.polearm,a.skills.polearm+2);
  C.train(s,'tavia','attribute','power');assert.equal(C.fighter(s,'tavia').attrs.power,a.attrs.power+1);
  s.fighters.lyra.points=5;C.train(s,'lyra','technique','spark');assert.equal(C.points(s,'lyra'),2);
  assert.throws(()=>C.train(s,'daro','attribute','power'));
});
const spec=(changes={})=>({name:'Test Recruit',loadout:'thraex',attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,60])),traits:['steady'],age:19,region:'Nerath',potential:80,popularity:3,...changes});
const play=(s,id,rng=()=>.4)=>{const m=E.run(E.createMatch(...C.matchup(s,id),rng));C.complete(s,id,m);return m;};
test('version 2 saves keep every fighter, booking, opponent and result; the old save is untouched',()=>{
  const v2={version:2,week:9,records:{cassian:{win:3,loss:1,draw:1},daro:{win:0,loss:2,draw:0}},training:{cassian:4},upgrades:{cassian:{power:3,iq:60}},skills:{cassian:{shield:5}},techniques:{cassian:{citadel:2}},ready:{cassian:11,daro:10},popularity:{cassian:33},
    bookings:[{id:'9-0',week:9,venue:'Sand Court',fighterId:'tavia',opponentId:'rival-2',status:'booked'},{id:'11-1',week:11,venue:'Ember Circle',fighterId:'lyra',opponentId:'rival-9',status:'booked'},{id:'8-0',week:8,venue:'Sand Court',fighterId:'cassian',opponentId:'daro',status:'completed',outcome:'win'}],
    history:[{id:'8-0',week:8,fighterId:'cassian',opponentId:'daro',fighter:'Cassian Vale',opponent:'Daro Flint',outcome:'win',reason:'Stoppage'}],legacyImported:true};
  const store=storage(),raw=JSON.stringify(v2);store.setItem(C.SAVE_V2,raw);
  const s=C.load(store),a=C.fighter(s,'cassian'),base=E.ROSTER[0];
  assert.equal(s.week,9);assert.deepEqual(a.record,v2.records.cassian);assert.equal(a.points,4);assert.equal(a.readyWeek,11);assert.equal(a.popularity,33);
  assert.equal(a.attrs.power,base.attrs.power+3);assert.equal(a.attrs.iq,99);assert.equal(a.skills.shield,base.skills.shield+5);assert.equal(a.techniques.citadel,2);assert.equal(a.techniques.bronze,base.techniques.bronze);
  assert.equal(C.record(s,'daro').loss,2);assert.deepEqual(s.bookings,v2.bookings);assert.deepEqual(s.history,v2.history);assert.deepEqual(s.school.record,v2.records.cassian);
  // The calendar shown before the upgrade came from the week number; it must not change.
  C.offers(s).forEach((o,i)=>assert.equal(o.opponentId,E.OPPONENTS[(24+i)%20].id));
  assert.equal(C.offers(s)[0].booking.fighterId,'tavia');play(s,'9-0');
  C.persist(s,store);assert.equal(store.getItem(C.SAVE_V2),raw);assert.deepEqual(C.load(store),s);
});
test('unreadable or inconsistent saves are refused rather than replaced',()=>{
  const store=storage(),bad=change=>{const s=C.fresh();change(s);C.persist(s,store);assert.throws(()=>C.load(store),/not recognized/);};
  bad(s=>{s.version=4;});bad(s=>{delete s.fighters.daro;});bad(s=>{s.fighters.daro.loadout='nobody';});bad(s=>{s.fighters.daro.id='x';});bad(s=>{s.history=null;});
});
test('missing fields and disciplines are filled in when a save loads',()=>{
  const s=C.fresh(),store=storage();delete s.fighters.cassian.contract;delete s.fighters.cassian.skills.shield;C.persist(s,store);
  const a=C.fighter(C.load(store),'cassian');assert.equal(a.contract,null);assert.equal(a.skills.shield,E.ROSTER[0].skills.shield);
});
test('a new fighter can be added, join, compete, train and survive a reload',()=>{
  const s=C.fresh(),id=C.addFighter(s,spec()),other=C.addFighter(s,spec());assert.notEqual(id,other);
  assert(C.rivals(s).some(f=>f.id===id));assert.throws(()=>C.book(s,id,'1-0'),/school fighter/);assert.throws(()=>C.train(s,id,'attribute','power'),/school/);
  C.join(s,id);assert.equal(C.roster(s).length,9);assert.throws(()=>C.join(s,id),/Already/);
  C.book(s,id,'1-0');play(s,'1-0');C.train(s,id,'attribute','power');assert.equal(C.fighter(s,id).attrs.power,61);
  const store=storage();C.persist(s,store);const again=C.load(store);assert.deepEqual(again,s);assert.notEqual(C.addFighter(again,spec()),other);
  for(const wrong of [{name:' '},{loadout:'x'},{attrs:{power:5}},{traits:['x']}])assert.throws(()=>C.addFighter(s,spec(wrong)));
});
test('releasing cancels pending matches only, keeps history and the school record, and allows a return',()=>{
  const s=C.fresh();C.book(s,'cassian','1-0');play(s,'1-0');C.book(s,'cassian','4-0');C.book(s,'tavia','4-1');
  const before=C.fighter(s,'cassian'),total={...s.school.record},shown=C.offers(s).map(o=>o.opponentId);
  C.release(s,'cassian');
  assert.deepEqual(s.bookings.map(b=>b.id),['1-0','4-1']);assert.equal(s.history.length,1);assert.deepEqual(s.school.record,total);assert.deepEqual(C.record(s,'cassian'),before.record);
  assert(C.rivals(s).some(f=>f.id==='cassian'));assert(C.formerMember(s,'cassian'));assert(!C.formerMember(s,'daro'));assert.deepEqual(C.offers(s).map(o=>o.opponentId),shown);
  assert.throws(()=>C.release(s,'cassian'),/Not a school/);C.join(s,'cassian');
  const after=C.fighter(s,'cassian');assert.deepEqual(after.moves.map(m=>m.type),['joined','left','joined']);assert.deepEqual({...after,moves:0},{...before,moves:0});
});
test('an opponent who joins or retires is replaced without moving other offers or finished matches',()=>{
  for(const leave of [C.join,C.retire]){
    const s=C.fresh();C.book(s,'cassian','1-0');play(s,'1-0');C.book(s,'tavia','2-0');
    const was=C.offers(s),gone=was.find(o=>o.id==='2-0').opponentId;leave(s,gone);leave(s,'daro');
    const now=C.offers(s);assert.equal(now.length,12);assert(!s.bookings.some(b=>b.id==='2-0'));
    now.forEach((o,i)=>{if(o.id==='2-0')assert.notEqual(o.opponentId,gone);else assert.equal(o.opponentId,was[i].opponentId);});
    assert.equal(now[0].booking.status,'completed');assert.equal(C.fighter(s,'daro').name,s.history[0].opponent);
    for(let w=1;w<5;w++)assert.equal(new Set(now.filter(o=>o.week===w).map(o=>o.opponentId)).size,3);
  }
});
test('retired fighters stay on record but cannot act; roster limits hold; an empty world still advances',()=>{
  const s=C.fresh();C.retire(s,'cassian');assert.deepEqual(C.retired(s).map(f=>f.id),['cassian']);
  assert.throws(()=>C.join(s,'cassian'),/retired/);assert.throws(()=>C.retire(s,'cassian'),/already/);assert.throws(()=>C.book(s,'cassian','1-0'),/school fighter/);
  while(C.roster(s).length<C.RULES.rosterMax)C.join(s,C.rivals(s)[0].id);
  assert.throws(()=>C.join(s,C.rivals(s)[0].id),/full/);
  while(C.roster(s).length>1)C.release(s,C.roster(s)[0].id);
  assert.throws(()=>C.release(s,C.roster(s)[0].id),/at least one/);
  while(C.rivals(s).length)C.retire(s,C.rivals(s)[0].id);
  assert.equal(C.offers(s).length,0);C.advance(s);C.addFighter(s,spec());assert.equal(C.offers(s).length,4);
});
