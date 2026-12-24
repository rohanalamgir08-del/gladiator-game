const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),House=require('../schools'),X=require('../estate'),Ring=require('../circuits'),C=require('../career'),V=require('../estate-view'),shape=require('./shape');
const WORLD=C.fresh(1),fresh=(treasury=0)=>{const s=structuredClone(WORLD);s.school.treasury=treasury;return s;};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const play=(s,id,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,id),()=>.4));if(winner!==undefined)m.winner=winner;return C.complete(s,id,m);};
const toWeek=(s,week)=>{while(s.week<week)C.advance(s);};
const retired=(s,wins)=>{const f=C.roster(s)[0];f.record.win=wins;C.addFighter(s,shape({name:'Stand In',loadout:'thraex',traits:['steady'],age:22,region:'Aurelia',potential:80},60));C.retire(s,f.id);return f;};

test('buildings cost upkeep every week, more at every level, and rivals never pay for the player',()=>{
  const s=fresh(5000),before=s.school.treasury;s.school.facilities={training:3,medical:2,arena:5};
  assert.equal(M.upkeep(s),M.UPKEEP[3]+M.UPKEEP[2]+M.UPKEEP[5]);assert(M.UPKEEP.every((n,i)=>!i||n>=M.UPKEEP[i-1]));
  const patrons=M.patronage(s);C.advance(s);assert.equal(s.school.treasury,before+patrons-M.upkeep(s));assert.equal(s.books.lastWeek.upkeep,-M.upkeep(s));
});
test('a building that nobody pays for loses a level after a fair warning, and not below the first',()=>{
  const s=fresh();s.school.facilities={training:5,medical:1,arena:1};const news=[],unpaid={};
  for(let i=0;i<M.RULES.upkeepWarning;i++){s.school.treasury=0;assert.equal(s.school.facilities.training,5);news.push(...M.maintain(s,unpaid));}
  assert.equal(s.school.facilities.training,4);assert(news.length>=2,'a warning first, then the loss');
  for(let i=0;i<40;i++){s.school.treasury=0;M.maintain(s,unpaid);}assert.deepEqual(s.school.facilities.medical,1);assert(s.school.facilities.training>=1&&s.school.treasury>=0);
});
test('every facility level still helps, but the last ones help less',()=>{
  for(const [k,g] of Object.entries(M.GAINS)){const steps=g.slice(1).map((n,i)=>n-g[i]);assert(steps.every(n=>n>0),k);assert(steps.at(-1)<steps[0],k);}
});
test('beating somebody far weaker pays less, but never nothing, and titles always pay in full',()=>{
  const s=fresh(),[a,b]=C.roster(s);shape(a,80);const pay=n=>{shape(b,n);return M.worth(a,b);};
  assert.equal(pay(80),1);assert.equal(pay(90),1);assert(pay(70)<1&&pay(60)<pay(70));assert.equal(pay(45),M.EASY.least);
  assert.equal(Ring.worth({title:'thraex'},b,a),1);
});
test('fighters who are booked too often start a little worn, and rest cures it',()=>{
  const s=fresh(),f=C.roster(s)[0],at=n=>{f.recent=Array.from({length:n},(_,i)=>[s.week-i,'win']);return P.workload(f,s.week);};
  assert.equal(at(P.WORK.most-1),0);assert.equal(at(P.WORK.most),1);assert.equal(at(P.WORK.most+3),2);assert.equal(P.workload(f,s.week+P.WORK.weeks+3),0);
  assert(P.WORK.start[1].condition>P.WORK.start[2].condition&&P.WORK.start[2].condition>=90);
});
test('games at home: paid at once, guests invited, a good showing brings fame',()=>{
  const s=fresh(1000);assert.throws(()=>C.hostGames(s,'small'),/treasury/);s.school.treasury=6000;assert.match(X.gamesError(s,'grand'),/arena/);assert.match(X.gamesError(s,'imperial'),/arena|marble/i);
  C.hostGames(s,'small');assert.equal(s.school.treasury,4500);assert.throws(()=>C.hostGames(s,'small'),/already/);
  const {week}=s.estate.games;assert(week>=s.week+2);
  const list=C.offers(s).filter(o=>o.games);assert.equal(list.length,3);assert.equal(new Set(list.map(o=>o.opponentId)).size,3);assert(list.every(o=>s.fighters[o.opponentId].schoolId&&o.week===week&&o.region===s.school.region));
  toWeek(s,week);const own=C.roster(s).filter(f=>f.readyWeek<=week);let n=0;
  for(const o of C.offers(s).filter(o=>o.games)){const f=own.find(f=>!C.eligibility(s,f.id,o)&&!s.bookings.some(b=>b.fighterId===f.id&&b.week===week));if(f){C.book(s,f.id,o.id);n++;}}
  assert.equal(n,3);const fame=new Map(own.map(f=>[f.id,f.popularity])),fans=()=>s.school.fans;for(const b of [...C.due(s)])play(s,b.id,b.games?0:undefined);
  const was=fans();C.advance(s);assert.equal(s.estate.games,null);assert.deepEqual(s.estate.held[0].slice(1),['small',3,0,0,1]);assert(fans()>was);assert(s.news.some(x=>x.own&&/Your local games are over/.test(x.text)));
  assert.match(X.gamesError(s,'small'),/Once a year/);toWeek(s,25);assert.equal(X.gamesError({...s,school:{...s.school,treasury:9000}},'small'),'');
});
test('empty places at your own games count against you',()=>{
  const s=fresh(5000);C.hostGames(s,'small');toWeek(s,s.estate.games.week+1);assert.deepEqual(s.estate.held[0].slice(1),['small',0,0,3,-1]);
});
test('great works: a quarter at once, the rest by the week, one at a time, and work waits for money',()=>{
  const s=fresh(20000);assert.match(X.workError(s,'statue'),/Nobody/);assert.match(X.workError(s,'marble'),/arena/);
  C.beginWork(s,'baths');assert.equal(s.school.treasury,18500);assert.throws(()=>C.beginWork(s,'trophies'),/One great work/);
  const w=s.estate.works[0];s.school.treasury=0;X.build(s);assert.equal(w.paid,1500);assert.equal(s.school.treasury,0);
  s.school.treasury=20000;let news=[];for(let i=0;i<X.WORKS.baths.weeks;i++)news.push(...X.build(s));
  assert.equal(w.paid,6000);assert.equal(w.done,s.week);assert.match(news.at(-1),/finished/);assert.equal(s.school.treasury,15500);assert(X.warmth(s)>0);assert.match(X.workError(s,'baths'),/already/);
});
test('a statue needs one of your own retired greats, and each has only one',()=>{
  const s=fresh(20000),f=retired(s,X.HONOURED);assert.deepEqual(X.heroes(s).map(x=>x.id),[f.id]);
  assert.throws(()=>C.beginWork(s,'statue','nobody'),/Choose/);C.beginWork(s,'statue',f.id);assert.equal(X.heroes(s).length,0);assert.match(X.title(s,s.estate.works[0]),new RegExp(f.name));
});
test('the second yard finds one scouted prospect a year, whom rivals must wait for',()=>{
  const s=fresh(),region=X.elsewhere(s)[0];s.estate.works.push({key:'yard',paid:10000,from:1,done:1,region});
  s.week=26;const f=X.prospect(s);assert.equal(f.region,region);assert(f.scouted&&!f.schoolId&&f.freeSince>s.week);s.week=27;assert.equal(X.prospect(s),null);
});
test('buying out a contract: once a year, for somebody who wants to come, and it makes an enemy',()=>{
  const s=fresh(20000);s.school.money=5000;s.school.reputation=70;
  const f=C.rivals(s).filter(f=>f.schoolId).find(f=>!C.terms(s,f.id,2,{buyout:true}).error),h=s.schools[f.schoolId],cost=X.price(s,f),heat=House.heat(s,h,s.school);
  assert(cost>=X.BUYOUT.least&&cost<=X.BUYOUT.most);assert(C.terms(s,f.id,2).error,'without a buyout they stay');
  const t=structuredClone(s);t.school.treasury=100;assert.match(C.terms(t,f.id,2,{buyout:true}).error,/treasury/);
  const limit=structuredClone(s);C.roster(limit)[0].contract.wage=118;assert.match(C.terms(limit,f.id,2,{buyout:true}).error,/wage limit/);
  C.sign(s,f.id,2,{buyout:true});assert(C.inSchool(s,f.id));assert.equal(s.school.treasury,20000-cost);assert(House.heat(s,h,s.school)>heat);
  const next=C.rivals(s).find(x=>x.schoolId&&x.retireWeek===null);assert.match(X.buyoutError(s,next),/already bought/);
});
test('the page says what is spoken for, and what a purchase does to the next budget',()=>{
  const s=fresh(9000);s.school.facilities.arena=3;C.beginWork(s,'baths');const o=X.outlook(s);assert.equal(o.treasury,s.school.treasury+o.patrons-o.upkeep-o.work);assert(X.outlook(s,9000).budget<=o.budget);
  const page=V.page(s);assert.match(page,/Building upkeep/);assert.match(page,/Buy out a contract/);assert(!/undefined|NaN/.test(page));
});
test('careers from before the treasury had a use go on, and new ones survive saving',()=>{
  const old=fresh(4000);delete old.estate;const store=storage();store.setItem(C.SAVE,JSON.stringify(old));
  const s=C.load(store);assert.deepEqual(s.estate,X.start());assert.equal(s.school.treasury,4000);C.beginWork(s,'baths','');C.persist(s,store);assert.deepEqual(C.load(store).estate,s.estate);
});
test('a rich school that keeps spending does not run into debt',()=>{
  const s=fresh(20000);s.school.facilities={training:5,medical:5,arena:5};
  for(let i=0;i<60;i++){for(const k of ['baths','trophies'])if(!X.workError(s,k))C.beginWork(s,k);C.advance(s);assert(s.school.treasury>=0);}
});
