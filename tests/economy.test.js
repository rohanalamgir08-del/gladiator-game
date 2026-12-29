const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),Ring=require('../circuits'),C=require('../career'),S=require('../school-view'),shape=require('./shape');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const attrs=n=>Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,n]));
const agent=(s,n,changes={})=>C.addFighter(s,shape({name:'Test Agent '+s.nextId,loadout:'thraex',traits:['steady'],age:26,region:'Aurelia',potential:Math.max(n,80),popularity:10,...changes},n));
const play=(s,id,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,id),()=>.4));if(winner!==undefined)m.winner=winner;return C.complete(s,id,m);};
const toWeek=(s,week)=>{while(s.week<week)C.advance(s);};

test('a new career has money, contracts for everybody in a school and a market',()=>{
  const s=fresh();assert.equal(s.school.money,M.RULES.firstBudget);assert(M.spare(s)>200);
  for(const f of Object.values(s.fighters)){assert(Number.isFinite(f.rating),f.name);assert.equal(!!f.contract,f.status==='active'&&!!f.schoolId,f.name);}
  assert(M.wages(s,'ember')<M.RULES.wageLimit*.8);assert(C.market(s).length>=8);assert(C.market(s).some(f=>f.age<=21));
  assert.deepEqual([...new Set(C.roster(s).map(f=>f.contract.until))].sort(),[300,301,302]);
});
test('signing charges the fee once, sets the wage, and costs more for more years',()=>{
  const s=fresh(),id=agent(s,68,{age:21}),[one,two,three]=[1,2,3].map(n=>C.terms(s,id,n)),money=s.school.money;
  assert(one.fee>0&&two.fee>one.fee&&three.fee>two.fee);assert.equal(one.wage,three.wage);assert.deepEqual([one.until,three.until],[300,302]);
  C.sign(s,id,2);assert.equal(s.school.money,money-two.fee);assert.deepEqual(s.fighters[id].contract,{wage:two.wage,until:two.until});assert(C.inSchool(s,id)&&s.fighters[id].scouted);
  assert.throws(()=>C.sign(s,id,1),/Talks open/);assert.throws(()=>C.sign(s,agent(s,60),6),/Choose/);assert.throws(()=>C.sign(s,Object.keys(s.schools).map(h=>W.members(s,h)[0].id)[0],1),/another school/);
});
test('stars cost far more than prospects and want a respected school',()=>{
  const s=fresh(),prospect=agent(s,56,{age:19,potential:92}),star=agent(s,86,{popularity:70});
  assert(M.wage(s.fighters[star])>M.wage(s.fighters[prospect])*8);assert.match(C.terms(s,star,1).error,/reputation/);
  s.school.reputation=90;s.school.money=5000;assert.equal(C.terms(s,star,1).error,'');assert(C.terms(s,star,1).fee>C.terms(s,prospect,1).fee*3);
});
test('the free agents who want to join are those interested enough at the usual wage, whatever it can pay',()=>{
  const s=fresh(),beginner=agent(s,60,{age:21}),star=agent(s,86),ids=()=>C.willing(s).map(f=>f.id);
  assert(ids().includes(beginner)&&!ids().includes(star));assert(C.willing(s).every(f=>!/Interest/.test(C.terms(s,f.id,1).error)));
  s.school.money=0;assert(ids().includes(beginner));s.school.reputation=100;assert(ids().includes(star));
  C.sign(Object.assign(s,{school:{...s.school,money:9000}}),beginner,1);assert(!ids().includes(beginner));
});
test('the wage limit, an empty purse and a full school each block a signing',()=>{
  const s=fresh(),id=agent(s,68,{age:21});s.fighters.cassian.contract.wage=95;s.school.treasury=0;assert.throws(()=>C.sign(s,id,1),/wage limit/);
  const t=fresh(),other=agent(t,68,{age:21});t.school.money=100;assert.throws(()=>C.sign(t,other,1),/budget is already spoken for/);assert.equal(t.school.money,100);
  // Wages to the end of the year are set aside first.
  t.school.money=M.wages(t,'ember')*24+C.terms(t,other,1).fee;assert.match(C.terms(t,other,1).error,/wages/);t.school.money+=C.terms(t,other,1).wage*24;assert.equal(C.terms(t,other,1).error,'');
  while(C.roster(t).length<C.RULES.rosterMax)C.join(t,agent(t,50));assert.match(C.terms(t,other,1).error,/full/);
});
test('potential is a range that holds the truth, and price does not give it away',()=>{
  const s=fresh();
  for(const f of C.rivals(s)){const [a,b]=M.potential(s,f);const most=Math.max(f.potential,E.overall(f));assert(a<=most&&most<=b,f.name);}
  const id=agent(s,60,{age:19,potential:84,hiddenTraits:['late']}),before=C.terms(s,id,1);assert.notEqual(...M.potential(s,s.fighters[id]));
  assert(!S.contract(s,C.fighter(s,id)).includes('Late'));C.scout(s,id);
  assert.deepEqual(M.potential(s,s.fighters[id]),[84,84]);assert.equal(C.terms(s,id,1).fee,before.fee);assert.throws(()=>C.scout(s,id),/known/);
  C.scout(s,agent(s,60));C.scout(s,agent(s,60));assert.throws(()=>C.scout(s,agent(s,60)),/No scouts’ reports/);
  toWeek(s,s.week+2);assert.equal(s.school.reports,1);
});
test('renewal talks open for the last half year; without a deal the fighter becomes a free agent',()=>{
  const s=fresh();assert.equal(s.fighters.maro.contract.until,300);assert.match(C.terms(s,'maro',1).error,/Talks open/);
  toWeek(s,13);assert(C.talks(s).some(f=>f.id==='maro')&&C.talks(s).some(f=>f.id==='sila'));
  s.school.money=2000;C.sign(s,'maro',2);assert.equal(s.fighters.maro.contract.until,302);
  const late=C.offers(s).find(o=>o.week===16);assert.equal(C.eligibility(s,'sila',late),'');
  toWeek(s,24);assert.match(C.eligibility(s,'sila',C.offers(s).find(o=>o.week===25)),/Contract ends/);assert(C.yearEnds(s)&&C.talks(s).some(f=>f.id==='sila'));
  C.closeYear(s);C.openYear(s);assert(C.inSchool(s,'maro'));assert.equal(s.fighters.sila.schoolId,null);assert(s.news.some(n=>n.own&&n.text.includes('Sila Rook')));
  assert(C.market(s).some(f=>f.id==='sila'),'can still be signed back while the free agency rounds last');
});
test('hidden traits show themselves at renewal',()=>{
  const s=fresh(),wage=trait=>{s.fighters.maro.hiddenTraits=trait?[trait]:[];return C.terms(s,'maro',1).wage;};toWeek(s,13);s.school.money=3000;shape(s.fighters.maro,75);
  assert(wage('loyal')<wage(null));assert(wage('ambitious')>wage(null));wage('restless');assert.match(C.terms(s,'maro',2).error,/one year/);assert.equal(C.terms(s,'maro',1).error,'');
});
test('matches pay a prize and crowd money; happier supporters pay more',()=>{
  const s=fresh(),money=s.school.money,treasury=s.school.treasury,b=C.book(s,'cassian','1-0'),shown=Ring.prize(b,s.fighters[b.opponentId],'win',s.fighters.cassian),{income}=play(s,b.id,0);
  assert.equal(income.prize,shown);assert(income.crowd>0);assert.equal(s.school.money,money+income.prize);assert.equal(s.school.treasury,treasury+income.crowd);assert(s.school.fans>50);
  const pair=[s.fighters.cassian,s.fighters.tavia],was=M.crowd(s,...pair);s.school.fans=95;const happy=M.crowd(s,...pair);assert(happy>was);
});
const sum=(page,kinds)=>Object.keys(kinds).reduce((a,k)=>a+(page[k]||0),0);
test('wages come from the budget, patrons fill the treasury, and the accounts add up',()=>{
  const s=fresh(),{money,treasury}=s.school,wages=M.wages(s,'ember'),patrons=M.patronage(s);C.advance(s);
  assert.equal(s.school.money,money-wages);assert.equal(s.school.treasury,treasury+patrons);assert.deepEqual(s.books.lastWeek,{wages:-wages,patrons,allotment:M.RULES.firstBudget});
  toWeek(s,24);const left=s.school.money-M.wages(s,'ember');C.advance(s);
  const {year,lastYear}=s.books,kept=Math.round(left*M.RULES.carryOver);assert.equal(year.carried,kept);assert.equal(sum(lastYear,M.KINDS),kept);assert.equal(sum(year,M.KINDS),s.school.money);
  assert.equal(treasury+sum(lastYear,M.TREASURY)+sum(year,M.TREASURY),s.school.treasury);assert(s.news.some(n=>n.own&&n.text.includes('budget of')));
});
test('the yearly budget has a floor and a ceiling, however poor or rich the school',()=>{
  const s=fresh();s.school.treasury=s.school.money=0;assert.equal(M.nextBudget(s),M.RULES.budgetFloor);M.newYear(s);assert.equal(s.school.treasury,0);
  s.school.treasury=1e6;const most=M.nextBudget(s);assert.equal(most,M.budgetMost(s));s.school.reputation=90;assert(M.nextBudget(s)>most);
});
test('facilities cost money, stop at level five and take effect',()=>{
  const s=fresh();s.school.money=0;assert.throws(()=>C.upgradeFacility(s,'medical'),/budget/);s.school.money=20000;s.school.reputation=60;
  while(!M.upgradeError(s,'medical'))C.upgradeFacility(s,'medical');assert.equal(s.school.facilities.medical,5);assert.equal(s.school.money,20000-M.COSTS.reduce((a,b)=>a+b));assert.throws(()=>C.upgradeFacility(s,'medical'),/Fully/);
  assert(M.soonerChance(s)>=.5);assert.throws(()=>C.upgradeFacility(s,'moat'),/Unknown/);
});
test('the top levels of a building take a respected school',()=>{
  const s=fresh();s.school.money=20000;s.school.reputation=30;while(M.level(s,'training')<3)C.upgradeFacility(s,'training');
  assert.throws(()=>C.upgradeFacility(s,'training'),/reputation of 45/);s.school.reputation=50;C.upgradeFacility(s,'training');
  assert.match(M.upgradeError(s,'training'),/reputation of 55/);s.school.reputation=60;C.upgradeFacility(s,'training');assert.equal(M.upgradeError(s,'training'),'Fully upgraded.');
});
test('rankings reward results and strong opposition; reputation follows',()=>{
  const s=fresh(),[a,b]=[s.fighters.cassian,C.rivals(s)[0]],gain=rating=>{a.rating=1500;b.rating=rating;M.rate(a,b,0);return a.rating-1500;};
  assert(gain(2200)>gain(1500)&&gain(1500)>gain(800)&&gain(800)>=0);
  const list=M.rankings(s);assert(list.length>60);assert(list.every((f,i)=>!i||f.rating<=list[i-1].rating));
  const few=M.rankings(s,f=>f.loadout==='thraex');assert(few.length&&few.every(f=>f.loadout==='thraex'));assert.equal(M.rank(s,few[1],f=>f.loadout==='thraex'),2);
  const idle=structuredClone(list[0]);idle.recent[0][0]=s.week-11;const was=idle.rating;M.fadeIdle(s,idle);assert(idle.rating<was);
  // Matches against fighters without a school do not count for reputation.
  const offer=C.offers(s).find(o=>o.week===1&&s.fighters[o.opponentId].schoolId),booked=C.book(s,'cassian',offer.id),rep=s.school.reputation;play(s,booked.id,0);assert(s.school.reputation>rep);
});
test('nobody gets stuck: debt is settled, trainees fill an empty school, beginners sign for nothing',()=>{
  const s=fresh();s.school.money=-400;const dear=C.roster(s).sort((a,b)=>b.contract.wage-a.contract.wage)[0].id;C.advance(s);
  assert.equal(s.school.money,0);assert(!C.inSchool(s,dear));assert(s.news.some(n=>n.own&&n.text.includes('patron')));
  s.school.treasury=9000;while(C.roster(s).length>1)C.release(s,C.roster(s)[0].id);s.school.money=-20;
  const id=agent(s,54,{age:19});assert.equal(C.terms(s,id,1).fee,0);C.sign(s,id,1);
  C.advance(s);assert(C.roster(s).length>=W.RULES.playerFloor);assert(C.roster(s).every(f=>f.contract));
  for(let i=0;i<72;i++){C.advance(s);assert(s.school.money>=-M.RULES.debtLimit);assert(C.roster(s).length>=W.RULES.playerFloor);}
});
test('rival schools sign, renew and lose fighters within the same wage limit',()=>{
  const s=fresh();toWeek(s,49);
  for(const h of Object.values(s.schools)){// Somebody hired for 1 dn so that a school can fill its places may come on top.
    assert(M.wages(s,h.id)-W.members(s,h.id).filter(f=>f.contract.wage===1).length<=M.RULES.starLimits[5],h.name);assert(W.members(s,h.id).length<=h.size+1,h.name);}
  const moved=Object.values(s.fighters).filter(f=>f.moves.filter(m=>m.type==='joined').length>1);assert(moved.length>=5);
  assert(C.market(s).length>=5&&C.market(s).length<=60);
});
test('version 4 saves keep the career and gain contracts, money and rankings',()=>{
  const old=fresh();C.book(old,'cassian','1-0');play(old,'1-0');C.book(old,'tavia','3-0');C.release(old,'maro');
  // Remove everything version 5 added.
  old.version=4;delete old.books;for(const k of ['money','treasury','fans','reputation','reports','facilities'])delete old.school[k];
  for(const h of Object.values(old.schools))delete h.reputation;
  for(const f of Object.values(old.fighters)){for(const k of ['rating','scouted','freeSince'])delete f[k];f.contract=null;f.hiddenTraits=[];}
  for(const f of C.roster(old))f.attrs=attrs(90); // A far stronger roster than the wage limit would normally allow.
  const store=storage(),raw=JSON.stringify(old);store.setItem(C.SAVE_V4,raw);const s=C.load(store);
  for(const f of Object.values(old.fighters))for(const k of ['name','attrs','skills','techniques','record','schoolId','moves'])assert.deepEqual(s.fighters[f.id][k],f[k]);
  for(const f of Object.values(old.fighters))assert.deepEqual(s.fighters[f.id].seasons.map(x=>x.slice(0,4)),f.seasons.map(x=>x.slice(0,4)));
  assert.deepEqual(s.bookings,old.bookings);assert.deepEqual(s.history,old.history);assert.equal(s.week,old.week);
  assert(C.roster(s).every(f=>f.contract.until>300-1&&f.contract.wage>=2));assert(M.wages(s,'ember')<=M.RULES.wageLimit);assert(C.market(s).some(f=>f.id==='maro'));
  assert(M.rankings(s).length>60);const top=M.rankings(s)[0];assert(top.record.win>top.record.loss);
  C.persist(s,store);assert.equal(store.getItem(C.SAVE_V4),raw);assert.deepEqual(C.load(store),s);
  toWeek(s,3);assert.equal(C.due(s).length,1);play(s,'3-0');C.advance(s);
});
test('school, market and contract panels render for everybody',()=>{
  const s=fresh();s.school.money=-20;toWeek(s,13);const bad=html=>/undefined|NaN|null/.test(html);
  assert(!bad(S.school(s)));
  for(const f of Object.values(s.fighters))assert(!bad(S.contract(s,f)+S.stars(s,f)),f.name);
});
// A simple but sensible manager. Checks that the numbers allow a living without making it automatic.
test('ten years of ordinary management stays solvent without running away',()=>{
  for(const seed of [1,2]){
    const s=C.fresh(seed);let n=seed,wins=0,played=0,rescued=0;const rng=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    while(P.yearOf(s.week)<310){
      for(const f of C.talks(s))if(f.age<32&&!C.terms(s,f.id,1).error)C.sign(s,f.id,1);
      const found=C.roster(s).length<9&&C.market(s).filter(f=>f.age<=27&&!C.terms(s,f.id,1).error).sort((a,b)=>E.overall(b)-E.overall(a))[0];
      if(found)C.sign(s,found.id,1);
      for(const k of ['training','medical'])if(!/reputation/i.test(M.upgradeError(s,k))&&M.spare(s)>M.COSTS[M.level(s,k)+1]+100)C.upgradeFacility(s,k);
      for(const o of C.offers(s).filter(o=>o.week===s.week&&!o.booking)){
        const f=C.roster(s).filter(f=>!C.eligibility(s,f.id,o)).sort((a,b)=>E.overall(b)-E.overall(a))[0];
        if(f)C.book(s,f.id,o.id);
      }
      for(const b of C.due(s)){played++;if(C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),rng))).outcome==='win')wins++;}
      for(const f of C.roster(s))while(!P.quote(f,'attribute','iq').error&&P.quote(f,'attribute','iq').cost<=f.xp)C.train(s,f.id,'attribute','iq');
      C.advance(s);if(s.books.lastWeek.relief)rescued++;
      assert(M.wages(s,'ember')<=M.limit(s)+M.RULES.over.most);
    }
    assert(rescued<=1,'rescued '+rescued);assert(s.school.money<6000,'money '+s.school.money);assert(wins/played<.85,'wins '+wins/played);
  }
});
test('a signing that does not fit says what is asked next to what there is',()=>{
  const s=fresh(),f=s.fighters[agent(s,97,{age:27})],ask=M.wage(f),mine=M.wages(s,s.school.id);s.school.stars=1;s.school.money=1e6;s.school.reputation=100;
  s.fighters[C.roster(s)[0].id].contract.wage+=M.RULES.wageLimit-mine-5; // Five a week are left.
  assert.match(C.terms(s,f.id,1).error,new RegExp('They ask '+ask+' dn a week\\. You have room for 5, or 45 if you pay the fee'));
  for(const x of C.roster(s))if(E.overall(x)<=70)shape(s.fighters[x.id],45); // Nobody of their level in the way, so only money can stop them.
  const other=s.fighters[agent(s,60,{age:27})];s.school.money=M.spare({...s,school:{...s.school,money:0}})*-1+30;
  const t=C.terms(s,other.id,1),[,cost,have]=t.error.match(/come to ([\d,]+) dn\. You have ([\d,]+) dn to spend\.$/);
  assert.equal(Number(have),30);assert.equal(Number(cost.replace(',','')),t.fee+t.wage*M.weeksLeft(s));
});

test('the going rate tapers for stars and leaves existing contracts alone',()=>{
  const fighter=n=>shape({loadout:'thraex',rating:M.START_RATING,popularity:0},n);
  const veteran=fighter(88),star=fighter(95);
  assert.equal(M.wage(veteran),33);
  assert.equal(M.wage(star),55);
  star.contract={wage:100,until:301};
  star.popularity=100;
  assert.equal(M.wage(star,true),55);
  assert.equal(M.wage(star),67);
  star.rating=3000;
  assert(M.wage(star)>67);
  assert(M.wage(star)<75);
  assert.deepEqual(star.contract,{wage:100,until:301});
  const rates=Array.from({length:40},(_,i)=>M.wage({...fighter(60+i),rating:3000,popularity:100}));
  assert(rates.every((n,i)=>n<=75&&(!i||n>=rates[i-1])));
});
