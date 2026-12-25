const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),Ring=require('../circuits'),C=require('../career');
// Building a world simulates years of matches, so tests start from copies of one.
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),rival=s=>C.rivals(s).filter(f=>f.schoolId).at(-1).id;
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test('four-week calendar, persistent roster, booking eligibility and manual advance',()=>{
  const s=fresh();assert.equal(C.roster(s).length,8);assert(C.rivals(s).length>=100);
  assert.equal(C.offers(s).length,44);assert.equal(new Set(C.offers(s).map(o=>o.opponentId)).size,44);
  C.book(s,'cassian','1-0');assert.throws(()=>C.book(s,'cassian','1-1'),/Already/);assert.throws(()=>C.book(s,'tavia','1-0'),/unavailable/);
  C.book(s,'cassian','3-0');assert.throws(()=>C.advance(s),/Complete/);C.cancel(s,'1-0');assert.equal(C.advance(s),2);assert.equal(C.advance(s),3);assert.equal(C.due(s).length,1);
});
for(const winner of [0,1,null])test('records, recovery, history and rewards for result '+winner,()=>{
  const s=fresh(),b=C.book(s,'cassian','1-0');const m=E.run(E.createMatch(...C.matchup(s,b.id),()=>.4));m.winner=winner;const before=[b.fighterId,b.opponentId].map(id=>C.record(s,id));
  const a=winner===null?'draw':winner===0?'win':'loss',inverse=a==='draw'?'draw':a==='win'?'loss':'win';
  C.complete(s,b.id,m);assert.equal(C.record(s,b.fighterId)[a],1);assert.equal(C.record(s,b.opponentId)[inverse],before[1][inverse]+1);assert.equal(C.xp(s,b.fighterId),a==='win'?23:14);
  assert.equal(s.history.length,1);assert.equal(s.history[0].week,1);assert.throws(()=>C.complete(s,b.id,m));assert.throws(()=>C.matchup(s,b.id));assert.throws(()=>C.book(s,'cassian','1-1'));
  assert(C.readyWeek(s,b.fighterId)>1);const store=storage();C.persist(s,store);assert.deepEqual(C.load(store),s);
});
test('recovery differs with workload and prevents conflicting future matches',()=>{
  const s=fresh();C.book(s,'cassian','1-0');C.book(s,'cassian','2-0');
  const m=E.run(E.createMatch(...C.matchup(s,'1-0')));m.sides[0].condition=0;m.sides[0].stamina=0;
  const rest=circuit=>[m.sides[0],{...m.sides[0],condition:100,stamina:100}].map(side=>C.recovery(side,{circuit}));
  assert.deepEqual([0,1,2,3,'cup-grand'].map(rest),[[2,1],[3,2],[4,3],[6,4],[3,1]]);
  C.complete(s,'1-0',m);C.advance(s);assert.equal(s.bookings.find(b=>b.id==='2-0').status,'missed');assert.equal(C.due(s).length,0);assert.throws(()=>C.book(s,'cassian','2-1'),/recovering/);C.advance(s);assert.equal(C.readyWeek(s,'cassian'),s.week);
});
test('migration preserves existing progress and legacy history without inventing dates',()=>{
  const old={version:1,records:{cassian:{win:8,loss:2,draw:0}},training:{cassian:9},upgrades:{cassian:{power:2,skill:3,agility:1,guard:2,endurance:1}},techniques:{cassian:{bronze:3}},history:[{fighter:'Cassian Vale',opponent:'Daro Flint',outcome:'win',reason:'Time limit decision'}]};
  const store=storage();store.setItem(C.LEGACY,JSON.stringify(old));const s=C.load(store);C.persist(s,store);
  assert.deepEqual(C.record(s,'cassian'),old.records.cassian);assert.equal(C.record(s,'daro').loss,1);assert.equal(C.xp(s,'cassian'),90);assert.equal(C.fighter(s,'cassian').attrs.dexterity,E.ROSTER[0].attrs.dexterity+3);assert.equal(C.fighter(s,'cassian').techniques.shortcut,3);assert.equal(s.history[0].week,null);assert.equal(store.getItem(C.LEGACY),JSON.stringify(old));assert.deepEqual(C.load(store),s);
});
test('training spends XP at the shown price and only on the player’s fighters',()=>{
  const s=fresh();s.fighters.tavia.xp=100;const a=C.fighter(s,'tavia'),price=(k,key)=>P.quote(C.fighter(s,'tavia'),k,key).cost;
  const spent=price('skill','polearm')+price('attribute','power');
  C.train(s,'tavia','skill','polearm');C.train(s,'tavia','attribute','power');
  const b=C.fighter(s,'tavia');assert.equal(b.skills.polearm,a.skills.polearm+1);assert.equal(b.attrs.power,a.attrs.power+1);assert.equal(C.xp(s,'tavia'),100-spent);
  s.fighters.lyra.xp=3;s.fighters.lyra.skills.polearm=84;assert.throws(()=>C.train(s,'lyra','technique','jab'),/Not enough/);
  assert.throws(()=>C.train(s,rival(s),'attribute','power'));
});
// Matches from before circuits keep their terms, marked as exhibitions in the school's region.
const shown=list=>list.map(b=>({...b,circuit:Ring.EXHIBITION,region:'Aurelia'})),exhibitions=s=>C.offers(s).filter(o=>o.circuit===Ring.EXHIBITION);
const spec=(changes={})=>({name:'Test Recruit',loadout:'thraex',attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,60])),traits:['steady'],age:19,region:'Nerath',potential:80,popularity:3,...changes});
const play=(s,id,rng=()=>.4)=>{const m=E.run(E.createMatch(...C.matchup(s,id),rng));C.complete(s,id,m);return m;};
test('version 2 saves keep every fighter, booking, opponent and result; the old save is untouched',()=>{
  const v2={version:2,week:9,records:{cassian:{win:3,loss:1,draw:1},daro:{win:0,loss:2,draw:0}},training:{cassian:4},upgrades:{cassian:{power:3,iq:60}},skills:{cassian:{shield:5}},techniques:{cassian:{citadel:2}},ready:{cassian:11,daro:10},popularity:{cassian:33},
    bookings:[{id:'9-0',week:9,venue:'Sand Court',fighterId:'tavia',opponentId:'rival-2',status:'booked'},{id:'11-1',week:11,venue:'Ember Circle',fighterId:'lyra',opponentId:'rival-9',status:'booked'},{id:'8-0',week:8,venue:'Sand Court',fighterId:'cassian',opponentId:'daro',status:'completed',outcome:'win'}],
    history:[{id:'8-0',week:8,fighterId:'cassian',opponentId:'daro',fighter:'Cassian Vale',opponent:'Daro Flint',outcome:'win',reason:'Stoppage'}],legacyImported:true};
  const store=storage(),raw=JSON.stringify(v2);store.setItem(C.SAVE_V2,raw);
  const s=C.load(store),a=C.fighter(s,'cassian'),base=E.ROSTER[0];
  assert.equal(s.week,9);assert.deepEqual(a.record,v2.records.cassian);assert.equal(a.xp,40);assert.equal(a.readyWeek,11);assert.equal(a.popularity,33);
  assert.equal(a.attrs.power,base.attrs.power+3);assert.equal(a.attrs.iq,99);assert.equal(a.skills.shield,base.skills.shield+5);assert.equal(a.techniques.towerwall,2);assert.equal(a.techniques.shortcut,base.techniques.shortcut);assert.deepEqual(a.seasons,[[null,3,1,1,E.overall(a)]]);
  assert.equal(C.record(s,'daro').loss,2);assert.deepEqual(s.bookings,shown(v2.bookings));assert.deepEqual(s.history,v2.history);assert.deepEqual(s.school.record,v2.records.cassian);
  // The calendar shown before the upgrade came from the week number; it must not change.
  exhibitions(s).forEach((o,i)=>assert.equal(o.opponentId,E.OPPONENTS[(24+i)%20].id));assert.equal(exhibitions(s).length,12);
  assert.equal(C.offers(s)[0].booking.fighterId,'tavia');play(s,'9-0');
  C.persist(s,store);assert.equal(store.getItem(C.SAVE_V2),raw);assert.deepEqual(C.load(store),s);
});
test('unreadable or inconsistent saves are refused rather than replaced',()=>{
  const store=storage(),bad=change=>{const s=fresh();change(s);C.persist(s,store);assert.throws(()=>C.load(store),/not recognized/);};
  bad(s=>{s.version=6;});bad(s=>{delete s.school.money;});bad(s=>{delete s.books.year;});bad(s=>{delete s.fighters[s.offers[0].opponentId];});bad(s=>{s.fighters[rival(s)].loadout='nobody';});bad(s=>{s.fighters[rival(s)].id='x';});bad(s=>{delete s.schools[s.fighters[rival(s)].schoolId];});bad(s=>{s.seed='x';});bad(s=>{s.history=null;});
});
test('missing fields and disciplines are filled in when a save loads',()=>{
  const s=fresh(),store=storage();delete s.fighters.cassian.contract;delete s.fighters.cassian.skills.shield;C.persist(s,store);
  const a=C.fighter(C.load(store),'cassian');assert(a.contract.wage>0&&a.contract.until>=300);assert.equal(a.skills.shield,Math.round((a.attrs.dexterity+a.attrs.iq)/2+3));
});
test('a new fighter can be added, join, compete, train and survive a reload',()=>{
  const s=fresh(),id=C.addFighter(s,spec()),other=C.addFighter(s,spec());assert.notEqual(id,other);
  assert(C.rivals(s).some(f=>f.id===id));assert.throws(()=>C.book(s,id,'1-0'),/school fighter/);assert.throws(()=>C.train(s,id,'attribute','power'),/school/);
  C.join(s,id);assert.equal(C.roster(s).length,9);assert.throws(()=>C.join(s,id),/Already/);
  C.book(s,id,'1-0');play(s,'1-0');C.train(s,id,'attribute','power');assert.equal(C.fighter(s,id).attrs.power,61);
  const store=storage();C.persist(s,store);const again=C.load(store);assert.deepEqual(again,s);assert.notEqual(C.addFighter(again,spec()),other);
  for(const wrong of [{name:' '},{loadout:'x'},{attrs:{power:5}},{traits:['x']}])assert.throws(()=>C.addFighter(s,spec(wrong)));
});
test('releasing cancels pending matches only, keeps history and the school record, and allows a return',()=>{
  const s=fresh();C.book(s,'cassian','1-0');play(s,'1-0');C.book(s,'cassian','4-0');C.book(s,'tavia','4-1');
  const before=C.fighter(s,'cassian'),total={...s.school.record},shown=C.offers(s).map(o=>o.opponentId);
  C.release(s,'cassian');
  assert.deepEqual(s.bookings.map(b=>b.id),['1-0','4-1']);assert.equal(s.history.length,1);assert.deepEqual(s.school.record,total);assert.deepEqual(C.record(s,'cassian'),before.record);
  assert(C.rivals(s).some(f=>f.id==='cassian'));assert(C.formerMember(s,'cassian'));assert(!C.formerMember(s,rival(s)));assert.deepEqual(C.offers(s).map(o=>o.opponentId),shown);
  assert.throws(()=>C.release(s,'cassian'),/Not a school/);C.join(s,'cassian');
  const after=C.fighter(s,'cassian');assert.deepEqual(after.moves.map(m=>m.type),['joined','left','joined']);// A fresh start: morale does not outlast leaving.
  const same=f=>({...f,moves:0,contract:0,morale:0,moraleLog:0,promise:0});assert.equal(after.morale,60);assert.deepEqual(same(after),same(before));
});
test('an opponent who joins or retires is replaced without moving other offers or finished matches',()=>{
  for(const leave of [(s,id)=>{Object.assign(s.fighters[id],{schoolId:null,retireWeek:null});C.join(s,id);},C.retire]){
    const s=fresh();C.book(s,'cassian','1-0');play(s,'1-0');C.book(s,'tavia','2-0');
    const was=C.offers(s),gone=was.find(o=>o.id==='2-0').opponentId;leave(s,gone);leave(s,was[0].opponentId);
    const now=C.offers(s);assert.equal(now.length,44);assert(!s.bookings.some(b=>b.id==='2-0'));
    now.forEach((o,i)=>{if(o.id==='2-0')assert.notEqual(o.opponentId,gone);else assert.equal(o.opponentId,was[i].opponentId);});
    assert.equal(now[0].booking.status,'completed');assert.equal(C.fighter(s,was[0].opponentId).name,s.history[0].opponent);
    for(let w=1;w<5;w++)assert.equal(new Set(now.filter(o=>o.week===w).map(o=>o.opponentId)).size,11);
  }
});
test('retired fighters stay on record but cannot act; roster limits hold; an empty world still advances',()=>{
  const s=fresh();C.retire(s,'cassian');assert(C.retired(s).some(f=>f.id==='cassian'));
  assert.throws(()=>C.join(s,'cassian'),/retired/);assert.throws(()=>C.retire(s,'cassian'),/already/);assert.throws(()=>C.book(s,'cassian','1-0'),/school fighter/);
  assert.throws(()=>C.join(s,rival(s)),/another school/);
  while(C.roster(s).length<C.RULES.rosterMax)C.join(s,C.addFighter(s,spec()));
  const extra=C.addFighter(s,spec());assert.throws(()=>C.join(s,extra),/full/);
  for(let i=C.roster(s).length;i>1;i--)C.release(s,C.roster(s)[0].id);
  assert.throws(()=>C.release(s,C.roster(s)[0].id),/at least one/);
  for(const h of Object.values(s.schools))h.size=0;
  while(C.rivals(s).length)C.retire(s,C.rivals(s)[0].id);
  assert.equal(C.offers(s).length,0);C.advance(s);assert(C.roster(s).length>=4);C.addFighter(s,spec());assert(C.offers(s).length>=4);
});
test('a career from when schools had fifteen places keeps everybody, and signs again once there is room',()=>{
  const s=fresh(),most=C.RULES.rosterMax;assert.equal(most,10);try{C.RULES.rosterMax=15;while(C.roster(s).length<13)C.join(s,C.addFighter(s,spec()));}finally{C.RULES.rosterMax=most;}
  const store=storage();C.persist(s,store);const v=C.load(store);assert.equal(C.roster(v).length,13);C.advance(v);assert.equal(C.roster(v).length,13);const extra=C.addFighter(v,spec());
  assert.match(C.places(v),/^13 of 10 places filled\. Everybody can stay/);assert.match(C.joinError(v,extra),/full: 13 of 10/);
  v.week=22;v.fighters.cassian.contract.until=300;assert(!/full/.test(C.terms(v,'cassian',1).error),'their own can still renew');
  while(C.roster(v).length>9)C.release(v,C.roster(v).at(-1).id);assert.equal(C.places(v),'9 of 10 places filled.');C.join(v,extra);assert.equal(C.roster(v).length,10);
});
test('version 3 saves keep the whole career and gain a world around it',()=>{
  // The shape the previous version stored.
  const store=storage(),v3={version:3,week:30,nextId:2,school:{id:'ember',name:'School of the Ember',record:{win:5,loss:1,draw:0}},fighters:{},offers:[],offerCursor:3,bookings:[],history:[{id:'9-0',week:9,venue:'Sand Court',fighterId:'cassian',opponentId:'daro',fighter:'Cassian Vale',opponent:'Daro Flint',outcome:'win',reason:'Stoppage'}],legacyImported:false};
  const old=(f,extra)=>({...structuredClone(f),region:'Nerath',record:{win:0,loss:0,draw:0},schoolId:null,status:'active',contract:null,hiddenTraits:[],points:0,readyWeek:1,moves:[],...extra});
  for(const f of E.ROSTER)v3.fighters[f.id]=old(f,{schoolId:'ember',points:7,moves:[{week:1,type:'joined',schoolId:'ember'}]});
  for(const f of E.OPPONENTS)v3.fighters[f.id]=old(f);
  Object.assign(v3.fighters.cassian,{record:{win:5,loss:1,draw:0},attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,95])),techniques:{bronze:3,anchor:2,citadel:2,shieldwall:2,press:1}});
  Object.assign(v3.fighters.maro,{schoolId:null,moves:[...v3.fighters.maro.moves,{week:4,type:'left',schoolId:'ember'}]});
  for(let i=0;i<12;i++)v3.offers.push({id:(30+Math.floor(i/3))+'-'+i%3,week:30+Math.floor(i/3),opponentId:E.OPPONENTS[i].id,venue:'Sand Court'});
  v3.bookings.push({id:'31-0',week:31,venue:'Sand Court',fighterId:'tavia',opponentId:E.OPPONENTS[3].id,status:'booked'});
  const raw=JSON.stringify(v3);store.setItem(C.SAVE_V3,raw);const s=C.load(store);
  assert.equal(s.week,30);assert.deepEqual(C.roster(s).map(f=>f.id),E.ROSTER.map(f=>f.id).filter(x=>x!=='maro'));
  for(const f of C.roster(s))for(const k of ['name','age','attrs','skills','traits','record','popularity'])assert.deepEqual(f[k],k==='skills'?P.normalize(v3.fighters[f.id]).skills:v3.fighters[f.id][k],f.id+' '+k);
  // Shield Press became the same move as Citadel, so its price comes back.
  assert.deepEqual(s.fighters.cassian.techniques,{shortcut:3,shove:2,towerwall:2});
  assert(C.roster(s).every(f=>f.xp===(f.id==='cassian'?110:70)&&!('points' in f)));
  assert(s.fighters.cassian.potential>=E.overall(s.fighters.cassian));assert.deepEqual(s.fighters.cassian.met.daro,[1,0,0]);assert.deepEqual(s.fighters.cassian.recent,[[9,'daro','win']]);
  assert.deepEqual(exhibitions(s).map(o=>o.opponentId),v3.offers.map(o=>o.opponentId));assert.deepEqual(s.bookings,shown(v3.bookings));assert.deepEqual(s.history,v3.history);assert.deepEqual(s.school.record,v3.school.record);
  assert(E.OPPONENTS.every(f=>s.schools[s.fighters[f.id].schoolId]));assert(C.formerMember(s,'maro')&&!C.joinError(s,'maro'));
  C.persist(s,store);assert.equal(store.getItem(C.SAVE_V3),raw);assert.deepEqual(C.load(store),s);
  C.advance(s);play(s,'31-0');assert.equal(C.advance(s),32);
});
test('history keeps the round, time and cards; matches from before rounds still read as they did',()=>{
  const s=fresh();C.book(s,'cassian','1-0');const m=play(s,'1-0'),h=s.history[0];
  assert.equal(h.method,m.method);assert.equal(h.round,m.round);assert.equal(h.cards.length,m.rounds.length);assert.match(h.time,/^[0-3]:\d\d$/);
  s.history.push({id:'0-0',week:0,fighterId:'tavia',opponentId:'cassian',fighter:'Tavia Soren',opponent:'Cassian Vale',outcome:'win',reason:'Time limit decision',turns:30});
  const store=storage();C.persist(s,store);const old=C.load(store).history.at(-1);assert.equal(E.ending(old),'Time limit decision');
});
test('a fight plan is remembered for the fighter and survives a reload; older saves simply have none',()=>{
  const s=fresh(),store=storage();C.setBattlePlan(s,'cassian',{pace:'pressing',custom:{tired:{quick:20,heavy:0,defend:40,regroup:40}}});
  assert.throws(()=>C.setBattlePlan(s,rival(s),{pace:'pressing'}),/school/);
  delete s.fighters.tavia.battlePlan;C.persist(s,store);const again=C.load(store);
  assert.equal(C.fighter(again,'cassian').battlePlan.pace,'pressing');assert.equal(C.fighter(again,'cassian').battlePlan.custom.tired.defend,40);assert.equal(C.fighter(again,'tavia').battlePlan,null);
  C.setBattlePlan(s,'cassian',{pace:'own'});assert.equal(s.fighters.cassian.battlePlan,null);
});
