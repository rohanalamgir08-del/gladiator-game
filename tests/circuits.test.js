const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),D=require('../world-data'),M=require('../economy'),Ring=require('../circuits'),Belt=require('../titles'),Tour=require('../tournaments'),Dil=require('../dilemmas'),C=require('../career'),shape=require('./shape');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const play=(s,id,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,id),()=>.4));if(winner!==undefined)m.winner=winner;return C.complete(s,id,m);};
const at=(s,circuit,week)=>C.offers(s).find(o=>o.circuit===circuit&&(week===undefined||o.week===week));
// Gives a fighter a record that adds up, a high overall, and enough points to lead the rankings.
const proven=(s,id,wins)=>{const f=s.fighters[id];f.record.win=wins;f.seasons=[[299,wins,0,0,70]];f.recent=[[s.week,C.rivals(s)[0].id,'win']];f.rating=f.peakElo=3500;f.elos=[3500];shape(f,80);f.peak=80;return f;};

test('every week each region holds an event in the Pits, and all levels are held somewhere',()=>{
  const s=fresh(),towns=Object.fromEntries(D.REGIONS.map(r=>[r.id,r.towns]));
  for(let week=1;week<=4;week++){
    const list=C.offers(s).filter(o=>o.week===week);
    assert.deepEqual([0,1,2,3].map(n=>list.filter(o=>o.circuit===n).length),[4,3,2,2]);
    assert.deepEqual(new Set(list.filter(o=>o.circuit===0).map(o=>o.region)),new Set(D.REGIONS.map(r=>r.id)));
    assert.equal(new Set(list.map(o=>o.opponentId)).size,11);
  }
  for(const o of C.offers(s)){
    assert(o.venue&&!o.venue.includes('{'));if(o.town)assert(towns[o.region].includes(o.town));
    if(o.host&&o.host!=='ember')assert.equal(s.schools[o.host].town,o.town);
    const f=s.fighters[o.opponentId];assert(Ring.open(f,o.circuit)&&!C.inSchool(s,f.id));
  }
  for(const n of [1,2])assert.equal(new Set(C.offers(s).filter(o=>o.circuit===n).map(o=>o.region)).size,4,'the regions take turns');
});
test('arenas stand in towns of the save, with the great ones away from the schools',()=>{
  const s=fresh();
  for(const r of D.REGIONS){
    const list=Ring.arenas(s,r.id),taken=Object.values(s.schools).filter(h=>h.region===r.id).map(h=>h.town);
    assert.equal(list.filter(a=>a.circuit===0).length,taken.length+(r.id==='Aurelia'?1:0));
    for(const a of list.filter(a=>a.circuit>0))assert(!taken.includes(a.town));
    assert.equal(list.some(a=>a.circuit===3),r.id==='Aurelia');
  }
});
test('newcomers may enter the Pits only, and are told exactly what is missing',()=>{
  const s=fresh();for(const f of C.roster(s))assert.equal(f.circuit,0);
  for(const o of C.offers(s))assert.equal(!C.eligibility(s,'cassian',o),o.circuit===0,o.id);
  assert.match(C.eligibility(s,'cassian',at(s,1)),/Provincial events need 8 career wins \(has 0\) and top 100 in the world \(unranked/);
  assert.throws(()=>C.book(s,'cassian',at(s,3).id),/Colosseum/);
});
test('wins, ranking and overall are all needed, and fighters may go one level down but no lower',()=>{
  const s=fresh(),f=s.fighters.cassian,up=list=>Ring.review(s,list,true);f.record.win=40;f.rating=0;f.recent=[[1,C.rivals(s)[0].id,'win']];up([f]);assert.equal(f.circuit,0,'wins alone');
  proven(s,'cassian',7);up([f]);assert.equal(f.circuit,0,'ranking alone');
  for(const [wins,n] of [[8,1],[17,1],[18,2],[27,2],[28,3]]){proven(s,'cassian',wins);up([f]);assert.equal(f.circuit,n,wins+' wins');}
  const g=proven(s,'maro',30);shape(g,70);up([g]);assert.equal(g.circuit,2,'overall 70');assert.match(C.eligibility(s,'maro',at(s,3)),/The Colosseum events need 76 overall \(has 70\)/);
  assert.equal(C.eligibility(s,'cassian',at(s,3,1)),'');assert.equal(C.eligibility(s,'cassian',at(s,2,2)),'');for(const n of [0,1])assert.match(C.eligibility(s,'cassian',at(s,n,2)),/Has outgrown/);
});
// Calls Cassian to the next level and answers.
const call=(s,wins=8)=>{proven(s,'cassian',wins);C.advance(s);assert.deepEqual(C.called(s).map(f=>f.id),['cassian']);return C.qualifier(s,'cassian');};
const till=(s,week)=>{while(s.week<week){while(C.due(s).length)C.cancel(s,C.due(s)[0].id);C.advance(s);}};
test('whoever meets the marks is called, and a won qualifying match brings the next level',()=>{
  const s=fresh(),f=s.fighters.cassian,o=call(s);assert.equal(f.circuit,0,'the letter alone moves nobody');assert(s.news.some(n=>n.own&&/called to a qualifying match for the provincial arenas/.test(n.text)));
  assert.equal(o.circuit,1);assert.equal(Ring.reached(s.fighters[o.opponentId]),1);assert(o.week>s.week);assert(!s.offers.some(x=>x.week===o.week&&x.opponentId===o.opponentId));
  assert.match(C.eligibility(s,'cassian',at(s,1,o.week)),/a win in the qualifying match/);
  const b=C.answerSummons(s,'cassian');assert.deepEqual(C.called(s),[]);const store=storage();C.persist(s,store);assert.deepEqual(C.load(store),s);
  till(s,b.week);assert.equal(play(s,b.id,0).promoted,1);assert.equal(f.circuit,1);assert.equal(f.summons,null);assert(s.history[0].qualifier);assert(f.life.some(x=>x[1]==='rise'&&x[3]===1));
  assert(s.news.some(n=>n.own&&/wins the qualifying match, and a place in the provincial arenas/.test(n.text)));
});
test('a lost qualifying match, or not yet, means waiting; a match called off brings the letter back',()=>{
  const s=fresh(),f=s.fighters.cassian;call(s);let b=C.answerSummons(s,'cassian');C.cancel(s,b.id);assert.equal(C.called(s).length,1);
  b=C.answerSummons(s,'cassian');till(s,b.week);assert.equal(play(s,b.id,1).promoted,null);assert.equal(f.circuit,0);assert.equal(f.climb,s.week+Ring.RULES.again.lost);
  proven(s,'cassian',9);C.advance(s);assert.deepEqual(C.called(s),[]);s.week=f.climb-1;s.bookings=[];proven(s,'cassian',9);C.advance(s);assert.equal(C.called(s).length,1);
  C.putOffSummons(s,'cassian');assert.deepEqual(C.called(s),[]);assert.throws(()=>C.answerSummons(s,'cassian'),/no date/);
});
test('losing too often costs a level, unless a fighter is a champion or strong enough to stay',()=>{
  const s=fresh(),f=s.fighters.cassian,lost=n=>Array.from({length:5},(_,i)=>[s.week-i,'x',i<n?'loss':'win']);f.circuit=2;shape(f,72);
  f.recent=lost(3);assert(Ring.slipping(s,f).near);assert(!Ring.slip(s,f));f.recent=lost(4);const t=structuredClone(s);assert(Ring.slip(s,f));assert.equal(f.circuit,1);assert.equal(f.climb,s.week+Ring.RULES.again.slipped);assert(!Ring.slip(s,f),'the same losses count once');
  assert(!Ring.worthy(s,proven(s,'cassian',40),1));assert.equal(C.eligibility(s,'cassian',at(s,0,1)),'','a comeback may start in the Pits');
  const g=t.fighters.cassian;t.titles.bulwark.holder='cassian';assert(!Ring.slip(t,g));t.titles.bulwark.holder=null;shape(g,80);assert(!Ring.slip(t,g));
});
test('rest grows on the way up, and a match in the Pits wears a fighter less',()=>{
  const x=Ring.LEVELS.map(l=>l.rest[1]);assert.deepEqual(x,[...x].sort((a,b)=>a-b));assert(new Set(x).size===4);
  const s=fresh();C.book(s,'cassian','1-0');play(s,'1-0',0);assert.equal(s.fighters.cassian.recent[0][6],Ring.LEVELS[0].load);assert(s.fighters.cassian.readyWeek<=3);
  const f={recent:Array.from({length:6},(_,i)=>[6-i,'x','win','split',3,0,.5])};assert.equal(P.workload(f,6),1);for(const r of f.recent)r.length=6;assert.equal(P.workload(f,6),2);
});
test('a school with an arena of its own gets back what it paid, and Colosseum matches keep their place',()=>{
  const old=fresh();old.school.facilities.arena=3;const o=old.offers.find(o=>o.circuit===3);o.venue='Imperial Arena';const money=old.school.money,store=storage();store.setItem(C.SAVE,JSON.stringify(old));
  const s=C.load(store);assert.equal(s.school.money,money+700);assert.equal(s.school.facilities.arena,undefined);assert(s.news.some(n=>n.own&&/700 dn/.test(n.text)));assert(!s.offers.some(o=>o.venue==='Imperial Arena'));
  C.persist(s,store);assert.deepEqual(C.load(store),s,'paid once');
});
test('higher circuits pay more, and the event decides the reward',()=>{
  const s=fresh(),foe=C.rivals(s)[0],pay=n=>Ring.prize({circuit:n},foe);
  assert(pay(0)<pay(1)&&pay(1)<pay(2)&&pay(2)<pay(3));assert.equal(pay(Ring.EXHIBITION),M.prize(foe));
  proven(s,'cassian',28);Ring.review(s,[s.fighters.cassian],true);const o=at(s,3,1),f=s.fighters.cassian,g=s.fighters[o.opponentId];f.traits=[];g.traits=[];
  f.rating=1930;const fame=[f.popularity,g.popularity],expected=Ring.prize(o,g),money=s.school.money,points=[f.rating,g.rating];C.book(s,'cassian',o.id);const r=play(s,o.id,0);
  assert.equal(r.income.prize,expected);assert.equal(s.school.money,money+expected);assert.equal(f.popularity,Math.min(100,fame[0]+3+Ring.LEVELS[3].fame+r.heat));
  assert(f.rating>=points[0]&&g.rating<points[1]);assert.equal(s.history[0].circuit,3);assert.equal(s.history[0].venue,'Colosseum');assert.equal(s.history[0].region,'Aurelia');
});
test('nobody is booked twice in a week, on either side',()=>{
  const s=fresh(),[a,b]=C.offers(s).filter(o=>o.week===2&&o.circuit===0);C.book(s,'cassian',a.id);
  assert.match(C.eligibility(s,'cassian',b),/^Already has a match/);assert.equal(C.eligibility(s,'tavia',b),'');
  assert.match(C.eligibility(s,'tavia',{...b,opponentId:a.opponentId}),/^Opponent already/);
  assert.throws(()=>C.book(s,'tavia',a.id),/unavailable/);
});
test('bookings too close together are allowed but pointed out, and recovery decides',()=>{
  const s=fresh();C.book(s,'cassian','1-0');assert.equal(C.tight(s,'cassian',at(s,0,2))?.id,'1-0');assert.equal(C.tight(s,'cassian',at(s,0,4)),undefined);assert.equal(C.tight(s,'tavia',at(s,0,2)),undefined);
  C.book(s,'cassian','2-0');const m=E.run(E.createMatch(...C.matchup(s,'1-0')));m.sides[0].condition=m.sides[0].stamina=0;C.complete(s,'1-0',m);
  assert.match(C.eligibility(s,'cassian',at(s,0,2).id==='2-0'?C.offers(s).find(o=>o.id==='2-1'):at(s,0,2)),/recovering/);C.advance(s);assert.equal(s.bookings.find(b=>b.id==='2-0').status,'missed');
});
// Rivals of a school still in the Schools Cup may be wanted there, or recovering from it.
const inCup=(s,id)=>!!s.cup.now&&s.cup.now.rounds.flat().some(t=>[t.a,t.b].includes(s.fighters[id].schoolId));
test('opponents in the coming weeks are kept fit, and stay the same until their week',()=>{
  const s=fresh();for(const f of C.roster(s))f.contract.until=320;
  for(let i=0;i<30;i++){
    const before=new Map(s.offers.map(o=>[o.id,o.opponentId]));C.advance(s);
    for(const o of s.offers){
      const was=before.get(o.id);if(was&&!Belt.reserved(s).has(was)&&!Tour.entrants(s).has(was)&&!inCup(s,was)&&Ring.open(s.fighters[was],o.circuit)&&s.fighters[was].status==='active'&&!C.inSchool(s,was)&&!(s.fighters[was].retireWeek<=o.week&&s.fighters[was].retireWeek!==null))assert.equal(o.opponentId,was);
      if(o.week===s.week)assert(s.fighters[o.opponentId].readyWeek<=s.week,o.id);
    }
  }
});
test('rivals climb by the same rules, and every level stays populated for decades',()=>{
  for(const seed of [1,2]){
    const s=seed===1?fresh():C.fresh(seed);while(P.yearOf(s.week)<P.FIRST_YEAR+15)C.advance(s);
    const n=[0,0,0,0];for(const f of C.rivals(s)){n[f.circuit]++;assert(f.record.win>=Ring.LEVELS[f.circuit].wins,f.name);}
    assert(n.every(x=>x>=8),'seed '+seed+': '+n);for(const c of [0,1,2,3])assert(C.offers(s).some(o=>o.circuit===c));
  }
});
test('a public challenge is held at an event both fighters qualify for',()=>{
  const s=fresh(),cal={eligibility:C.eligibility,book:C.book,backDown(){}};proven(s,'cassian',8);Ring.review(s,[s.fighters.cassian],true);
  const g=C.rivals(s).find(g=>g.circuit===1&&g.readyWeek<=2&&Math.abs(E.overall(g)-E.overall(s.fighters.cassian))<9&&!s.offers.some(o=>o.opponentId===g.id));
  s.fighters.cassian.met={[g.id]:[1,1,0]};g.met.cassian=[1,1,0];const d=Dil.KINDS.challenge.find(s,cal);
  assert.equal(s.offers.find(o=>o.id===d.offerId).circuit,1);
});
test('saves from before circuits keep everything; fighters are placed by the record they have',()=>{
  const old=fresh();C.book(old,'cassian','1-0');play(old,'1-0',0);C.advance(old);C.book(old,'tavia','3-1');proven(old,'maro',18);
  // What the previous version stored: three plain matches a week, and no levels.
  old.offers=old.offers.filter(o=>o.id.split('-')[1]<3).map(({id,week,opponentId})=>({id,week,opponentId,venue:'Ember Circle'}));
  old.bookings=old.bookings.map(({circuit,region,town,host,...b})=>b);old.history=old.history.map(({circuit,region,...h})=>h);for(const f of Object.values(old.fighters))delete f.circuit;
  const store=storage();store.setItem(C.SAVE,JSON.stringify(old));const s=C.load(store),strip=({circuit,region,...o})=>o;
  for(const k of ['school','books','history','week','news','years','schools','regions','dilemmas'])assert.deepEqual(s[k],old[k],k);
  for(const [id,f] of Object.entries(old.fighters))for(const k of Object.keys(f))assert.deepEqual(s.fighters[id][k],f[k],id+' '+k);
  assert.deepEqual(s.bookings.map(strip),old.bookings);assert.deepEqual(s.offers.filter(o=>o.circuit===Ring.EXHIBITION).map(strip),old.offers);
  assert.equal(s.fighters.maro.circuit,2);assert.equal(s.fighters.cassian.circuit,0);assert([1,2,3].every(n=>C.rivals(s).some(f=>f.circuit===n)&&at(s,n)));
  C.persist(s,store);assert.deepEqual(C.load(store),s,'loading again changes nothing');
  C.advance(s);assert.equal(C.due(s)[0].fighterId,'tavia');const money=s.school.money,due=C.due(s)[0],usual=Ring.prize(due,s.fighters[due.opponentId],'win',s.fighters.tavia);play(s,due.id,0);assert.equal(s.school.money,money+usual,'old terms');
  // Whoever leads the rankings may be offered a title match on the way.
  for(let i=0;i<4;i++){while(C.due(s).length)C.cancel(s,C.due(s)[0].id);C.advance(s);}assert(s.offers.every(o=>o.circuit!==Ring.EXHIBITION));assert.equal(s.offers.length,44);
});
test('every event has an editor with a known taste, and every region has more than one taste',()=>{
  const s=fresh(),{REGIONS}=require('../world-data');
  for(const r of REGIONS)assert(new Set(Object.values(r.editors).map(x=>x[1])).size>1);
  for(const o of s.offers){const e=Ring.editor(o);assert(E.TASTES.some(t=>t.id===e.taste));assert.equal(e.name,REGIONS.find(r=>r.id===o.region).editors[Ring.LEVELS[o.circuit].id][0]);}
  // Titles and tournaments are fought in the same arenas; a rival match has only a region and a level.
  assert.deepEqual(Ring.editor({circuit:'crown',region:'Aurelia',venue:'Colosseum'}),{name:'Quintus Severan',taste:'skill'});
  assert.deepEqual(Ring.editor({circuit:2,region:'Sareth'}),Ring.editor({circuit:'title',region:'Sareth',venue:'Arena of Sails'}));
  assert.equal(Ring.editor({circuit:3,region:'Sareth'}).name,'Quintus Severan');assert(Ring.editor({circuit:'exhibition',region:'Vardania',venue:'Sand Court'}).name);
});
