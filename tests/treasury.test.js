const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),House=require('../schools'),Interest=require('../interest'),Ring=require('../circuits'),C=require('../career'),V=require('../school-view'),shape=require('./shape');
// Any seed where the schools in the chase find somebody to buy will do.
const WORLD=C.fresh(7),fresh=(treasury=0)=>{const s=structuredClone(WORLD);s.school.treasury=treasury;return s;};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
// A rich, respected school whose three best are as good as anybody wants them.
const rich=(level=60)=>{const s=fresh(9000);s.school.reputation=60;C.roster(s).slice(0,3).forEach(f=>shape(f,level));return s;};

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

test('whoever leads when a year begins is chased by the next three schools',()=>{
  const s=rich();s.school.reputation=99;const told=House.chase(s);assert(House.hunted(s));assert.equal(House.chasers(s).length,3);assert.match(told[0],/coming after you/);
  const others=Object.values(s.schools).sort((a,b)=>b.reputation-a.reputation);assert.deepEqual(s.chase.ids,others.slice(0,3).map(h=>h.id));assert(others.slice(0,3).every(h=>House.chasing(s,h)));assert(!House.chasing(s,others[5]));
  s.school.reputation=1;House.chase(s);assert.equal(s.chase.leader,others[0].id);assert(!House.hunted(s)&&!s.chase.ids.includes(others[0].id));
});
test('a school in the chase buys a better fighter, never one of yours, within the wage limit',()=>{
  const s=rich();s.school.reputation=99;House.chase(s);const mine=C.roster(s).map(f=>f.id).sort();let n=0;
  for(const h of House.chasers(s)){const x=W.strengthen(s,h);if(!x)continue;n++;assert(x.ids.every(id=>s.fighters[id].schoolId===h.id));assert(M.wages(s,h.id)<=M.limitFor(h.stars));}
  assert(n);assert.deepEqual(C.roster(s).map(f=>f.id).sort(),mine);
});

test('a school in the chase never buys the best fighter another school has',()=>{
  // One chaser with room and money, and one school with somebody it could want. Nobody else is young enough to buy.
  const buys=equals=>{
    const s=rich();s.school.reputation=99;House.chase(s);const [h]=House.chasers(s),o=Object.values(s.schools).find(o=>!House.chasing(s,o)&&W.members(s,o.id).length>=W.RULES.fightersMin);
    h.reputation=90;for(const f of Object.values(s.fighters))if(f.schoolId!==o.id)f.age=35;
    W.members(s,h.id).slice(4).forEach(f=>W.leave(s,f));W.members(s,h.id).forEach(f=>{shape(f,60);f.contract.wage=5;f.met={};});
    W.members(s,o.id).forEach((f,i)=>{shape(f,i<equals?80:55);f.age=25;f.met={};f.retireWeek=f.bid=null;});
    const x=W.strengthen(s,h);return x&&/ buys /.test(x.text)?s.fighters[x.ids[0]]:null;
  };
  assert.equal(buys(1),null);const f=buys(2);assert(f&&E.overall(f)===80,'one of two equals can go');
});
test('gifted newcomers join rivals at the bottom that have room, and nobody else',()=>{
  const s=fresh(),before=new Set(Object.keys(s.fighters)),low=Object.values(s.schools).sort((a,b)=>a.reputation-b.reputation).slice(0,Math.round(W.RULES.hope.schools*M.growth(s))).map(h=>h.id),[least,most]=W.RULES.hope.potential;
  s.school.reputation=1;for(let i=0;i<20;i++)W.hope(s);
  const come=Object.values(s.fighters).filter(f=>!before.has(f.id));assert(come.length);
  for(const f of come){assert(low.includes(f.schoolId));assert(f.potential>=least&&f.potential<=most);assert.equal(f.born,f.potential);assert(E.overall(f)<f.potential);assert(s.news.some(x=>x.ids.includes(f.id)&&/New hope/.test(x.text)));}
  for(const id of low)assert(W.members(s,id).length<=Math.max(s.schools[id].size,[...before].filter(x=>s.fighters[x].status==='active'&&s.fighters[x].schoolId===id).length));
});

// A star of yours in the last weeks of the contract, with an offer from a rival.
function star(treasury){
  const s=fresh(treasury);s.week=P.YEAR_WEEKS-M.RULES.renewWeeks+1;const f=C.roster(s)[0];shape(f,82);f.contract.until=P.yearOf(s.week);f.contract.wage=12;f.morale=60;
  const h=Object.values(s.schools)[0];f.bid={schoolId:h.id,wage:Math.round(M.wage(f)*1.5),week:s.week,star:true};return {s,f};
}
test('a star is kept by matching the offer, and the old bonus is gone',()=>{
  const {s,f}=star(6000);assert(Interest.isStar(s,f));const plain=C.terms(s,f.id,2),t=C.terms(s,f.id,2,{extra:true});
  assert(plain.need.extra>0,'the rival pays much more');assert(plain.error);assert(C.terms(s,f.id,2,{bonus:true}).error);assert.equal(t.error,'');assert(t.wage>t.usual);
  C.sign(s,f.id,2,{extra:true});assert.equal(s.school.treasury,6000);assert.equal(f.contract.wage,t.wage);assert.equal(f.bid,null);
});

/* ---- Over the wage limit ---- */
// A school that pays this much a week, all under contract for years.
function paying(total,treasury=20000){
  const s=fresh(treasury),list=C.roster(s);s.school.stars=s.school.now=1;s.school.money=9000;s.school.reputation=60;for(const f of list)f.contract={wage:1,until:P.yearOf(s.week)+9};list[0].contract.wage+=total-list.length;return s;
}
const agent=s=>{const f=C.market(s).find(f=>!C.terms(s,f.id,1).error);assert(f);return f;},{over,wageLimit}=M.RULES;
test('each dn over the limit costs a fee from the treasury every week, and nothing within it',()=>{
  let s=paying(wageLimit);assert.equal(M.overFee(s),0);C.advance(s);assert.equal(s.books.lastWeek.over,undefined);assert.equal(s.school.over,undefined);
  s=paying(wageLimit+10);const patrons=M.patronage(s),money=s.school.money;C.advance(s);
  assert.equal(s.books.lastWeek.over,-10*over.first);assert.equal(s.school.treasury,20000+patrons-10*over.first);assert.equal(s.school.money,money-wageLimit-10);assert(s.news.some(x=>x.own&&/more than the wage limit/.test(x.text)));
});
test('the fee rises every year in a row, and a whole year within the limit resets it',()=>{
  const s=paying(wageLimit+5);C.advance(s);M.newYear(s);assert.equal(M.overRate(s),over.first+over.step);
  M.payOver(s);M.newYear(s);assert.equal(M.overRate(s),over.first+2*over.step);
  M.newYear(s);assert.equal(M.overRate(s),over.first);assert.equal(s.school.over,undefined);
});
test('a contract over the limit needs the fee in the treasury, and has a ceiling whatever it holds',()=>{
  const s=paying(wageLimit-1),f=agent(s),t=C.terms(s,f.id,1);assert(t.over.fee>0,'goes over');assert.equal(t.over.need,t.over.fee*M.weeksLeft(s));
  s.school.treasury=t.over.need-1;assert.match(C.terms(s,f.id,1).error,/Over the wage limit/);s.school.treasury=t.over.need;assert.equal(C.terms(s,f.id,1).error,'');
  const full=paying(wageLimit+over.most,1e6);assert.match(C.terms(full,f.id,1).error,/no room for another wage/);
});
test('in renewal season next year counts too, after the budget has been set aside',()=>{
  const s=paying(wageLimit+10);s.week=P.YEAR_WEEKS;const x=M.overPlan(s);assert(x.planning);
  assert.equal(x.next,10*(over.first+over.step));assert.equal(x.need,x.fee*M.weeksLeft(s)+x.next*P.YEAR_WEEKS);assert.equal(x.have,20000-M.nextBudget(s));
  C.roster(s)[0].contract.until=P.yearOf(s.week);assert.equal(M.overPlan(s).next,0,'whoever leaves does not count');
});
test('when the treasury runs out the budget pays the fee, and the accounts still add up',()=>{
  const s=paying(wageLimit+20,0),money=s.school.money,spare=M.spare(s),fee=20*over.first,patrons=M.patronage(s);
  assert.equal(spare,money-(wageLimit+20+fee)*M.weeksLeft(s));C.advance(s);assert.equal(s.school.treasury,0);assert.equal(s.books.lastWeek.over,-patrons);assert.equal(s.books.lastWeek.overdue,-(fee-patrons));
  assert.equal(s.school.money,money-wageLimit-20-(fee-patrons));assert(s.news.some(x=>x.own&&/came out of your budget/.test(x.text)));
});
test('the Money page says what being over the limit costs, and saves keep it',()=>{
  const s=paying(wageLimit+10);assert.match(V.school(s),/10 dn over the wage limit/);assert.doesNotMatch(V.school(paying(wageLimit)),/over-limit/);C.advance(s);
  const store=storage();C.persist(s,store);assert.deepEqual(C.load(store).school.over,{years:0,paid:true});assert(!/undefined|NaN/.test(V.school(s)));
});

test('the Money page shows the chase and the stars whose contracts are ending',()=>{
  const {s,f}=star(9000);let page=V.school(s);assert.match(page,/After number 1/);assert(page.includes('data-star="'+f.id+'"'));assert.deepEqual(V.tempted(s).map(x=>x.id),[f.id]);assert(!/undefined|NaN/.test(page));
  House.chase(s);page=V.school(s);assert.match(page,/best three \d\d overall/);assert(!/undefined|NaN/.test(page));
  f.contract.until++;assert.doesNotMatch(V.school(s),/Keep your stars/);assert.deepEqual(V.tempted(s),[]);
});
test('careers from before the chase go on, and new ones survive saving',()=>{
  const old=fresh(4000);delete old.chase;const store=storage();store.setItem(C.SAVE,JSON.stringify(old));
  const s=C.load(store);assert.equal(s.school.treasury,4000);C.advance(s);assert.equal(House.chasers(s).length,3);C.persist(s,store);assert.deepEqual(C.load(store).chase,s.chase);
});
test('a career with a challenge booked gets the stake back, keeps what was fought, and goes on',()=>{
  const old=fresh(4000),own=C.roster(old),id=Object.keys(old.schools)[0],place=(i,extra)=>({id:'d-'+old.week+'-'+i,week:old.week,duel:id,circuit:'duel',region:old.school.region,venue:'Sand Court',town:'',host:old.school.id,opponentId:C.rivals(old)[i].id,...extra});
  old.contest={duel:{week:old.week,id,stake:2000,theirs:false},call:null,last:old.week,met:{},held:[[old.week-30,id,1000,2,1,1]]};
  old.offers.push(place(0,{}));old.bookings.push(place(1,{fighterId:own[0].id,status:'booked'}),place(2,{fighterId:own[1].id,status:'completed',outcome:'win'}));
  const store=storage();store.setItem(C.SAVE,JSON.stringify(old));const s=C.load(store);
  assert.equal(s.school.treasury,6000);assert.equal(s.contest,undefined);assert(!s.offers.some(o=>o.duel));assert.deepEqual(s.bookings.filter(b=>b.duel).map(b=>b.status),['completed']);assert(s.news.some(x=>x.own&&/2,000 dn is back/.test(x.text)));
  C.persist(s,store);const again=C.load(store);assert.equal(again.school.treasury,6000);C.advance(again);
  const call=fresh(4000);call.contest={duel:null,call:{id,stake:1000,until:call.week+2},last:null,met:{},held:[]};store.setItem(C.SAVE,JSON.stringify(call));assert.equal(C.load(store).school.treasury,4000);
});
