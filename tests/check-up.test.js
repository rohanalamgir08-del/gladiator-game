// What the check-up of version 82 found: matches that could be undone, words that were missing, saves that grew too fast.
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),C=require('../career'),Info=require('../info-view'),Mood=require('../morale'),Temper=require('../temper'),fs=require('node:fs'),path=require('node:path');
const WORLD=C.fresh(3),fresh=()=>structuredClone(WORLD);
const facts=m=>[m.winner,m.method,m.turn,m.rounds.map(r=>r.cards),m.sides.map(x=>[x.condition,x.stamina])];
test('a match that was left goes on as it was, blow for blow',()=>{
  const s=fresh(),b=C.bookFairest(s,C.roster(s)[0].id),make=()=>E.createMatch(...C.matchup(s,b.id));
  let tried=0;
  for(let seed=1;seed<40;seed++){
    const plans={1:{tempo:'press'},2:{tempo:'wait',distance:'far'}},m=make();m.rng=E.seeded(seed);E.setPlan(m,0,plans[1]);
    while(!m.done){E.step(m);if(!m.done&&m.rounds.length===1&&m.round===1)E.setPlan(m,0,plans[2]);}
    const at=m.rounds.length,log={seed,round:at,plans},again=E.catchUp(make(),log);
    if(at<3)continue;tried++;
    assert.equal(again.rounds.length,2);while(!again.done)E.step(again);assert.deepEqual(facts(again),facts(m));
  }
  assert(tried>5);
});
test('a match that has begun cannot be called off, and is kept in the save until it is over',()=>{
  const s=fresh(),b=C.bookFairest(s,C.roster(s)[0].id);C.beginFight(s,b.id,{tempo:'press'});C.fightRound(s.bookings[0],2);
  assert.throws(()=>C.cancel(s,b.id),/has begun/);
  const t=C.open(C.pack(s));assert.equal(C.begunFight(t).id,b.id);assert.deepEqual(t.bookings[0].fight,s.bookings[0].fight);
  const m=E.catchUp(E.createMatch(...C.matchup(t,b.id)),t.bookings[0].fight);while(!m.done)E.step(m);
  C.complete(t,b.id,m);assert.equal(t.bookings[0].fight,undefined);assert.equal(C.begunFight(t),undefined);
  t.bookings[0].fight={seed:'x'};assert.throws(()=>C.open(C.pack(t)));
});
test('every temper is explained in words',()=>{
  for(const k of Temper.KEYS){for(const reason of Object.keys(Temper.TEMPERS[k].feels))assert(Mood.REASONS[reason],reason);
    assert(!Info.box('temper:'+k).includes('undefined'),k);}
  assert(Info.box('temper:gentle').includes('Quarrels lower morale 50% more'));
});
test('no reason for a change of morale is written down twice',()=>{
  const line=fs.readFileSync(path.join(__dirname,'../morale.js'),'utf8').match(/REASONS=\{(.*)\}/)[1],keys=[...line.matchAll(/(?:^|,)(\w+):'/g)].map(m=>m[1]);
  assert(keys.length>40);assert.equal(new Set(keys).size,keys.length);
});
test('old matches and the retired take little room, and nothing about them is lost',()=>{
  const s=fresh(),f=C.roster(s)[0],g=C.rivals(s).find(x=>x.schoolId);
  const row={id:'1-1',week:1,venue:'Castra Court',circuit:0,region:'Aurelia',fighterId:f.id,opponentId:g.id,fighter:f.name,opponent:g.name,outcome:'win',method:'knockout',reason:'Knockout',round:1,time:'2:42',turns:9};
  s.history=[{...row,cards:[null],stats:[{},{}]},...Array.from({length:59},()=>({...row})),{...row,title:'grand',champion:f.id},{...row,fighter:'An older name',reason:'Stoppage'},{id:'0-0',week:0,fighterId:f.id,opponentId:g.id,fighter:f.name,opponent:g.name,outcome:'win',reason:'Time limit decision',turns:30}];
  assert.deepEqual(C.open(C.pack(s)).history,s.history);
  const old=C.retired(s).find(x=>x.moves.length>1);assert(old);assert.deepEqual(C.open(C.pack(s)).fighters[old.id].moves,old.moves);
  assert(JSON.stringify(JSON.parse(C.pack(s)).history[5]).length<130);
});
test('asking only those who still fight gives the same terms',()=>{
  const s=fresh(),now=C.today(s);assert(Object.keys(now.fighters).length<Object.keys(s.fighters).length);
  for(const f of C.market(s))assert.deepEqual(C.terms(now,f.id,2,{extra:true}),C.terms(s,f.id,2,{extra:true}));
  assert.equal(now.fighters[C.retired(s)[0].id].name,C.retired(s)[0].name);
});
test('a career from before overall got its present shares keeps everybody’s room to grow',()=>{
  const s=fresh();for(const version of [1,2]){s.craft=version;for(const f of C.roster(s))f.potential=E.former(f,version)+5;
  const t=C.open(C.pack(s));let moved=0;
  for(const f of C.roster(t)){assert.equal(f.potential-E.overall(f),5,f.name);if(E.overall(f)!==E.former(f,version))moved++;assert.deepEqual(f.attrs,s.fighters[f.id].attrs);}
  assert(moved>0);assert.deepEqual(C.open(C.pack(t)).fighters,t.fighters,'only once');}
});
