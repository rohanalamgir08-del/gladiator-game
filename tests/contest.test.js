const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),House=require('../schools'),Interest=require('../interest'),X=require('../contest'),Ring=require('../circuits'),C=require('../career'),V=require('../contest-view'),shape=require('./shape');
const WORLD=C.fresh(1),fresh=(treasury=0)=>{const s=structuredClone(WORLD);s.school.treasury=treasury;return s;};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const play=(s,id,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,id),()=>.4));m.winner=winner;return C.complete(s,id,m);};
const toWeek=(s,week)=>{while(s.week<week)C.advance(s);};
// A rich, respected school whose three best are as good as anybody wants them.
const rich=(level=60)=>{const s=fresh(9000);s.school.reputation=60;C.roster(s).slice(0,3).forEach(f=>shape(f,level));return s;};
const agreed=(level)=>{const s=rich(level),x=X.willing(s)[0];C.challenge(s,x.h.id,1000);return s;};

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

test('a challenge: paid at once, their best three come, and the winner takes the pot',()=>{
  const s=agreed(),d=s.contest.duel,h=s.schools[d.id];assert.equal(s.school.treasury,8000);assert(d.week>=s.week+X.RULES.notice);
  const list=C.offers(s).filter(o=>o.duel);assert.equal(list.length,3);assert.equal(new Set(list.map(o=>o.opponentId)).size,3);
  assert(list.every(o=>s.fighters[o.opponentId].schoolId===h.id&&o.week===d.week&&o.region===s.school.region));
  assert.throws(()=>C.challenge(s,h.id,1000),/already agreed/);
  toWeek(s,d.week);const own=C.roster(s);let n=0;
  for(const o of C.offers(s).filter(o=>o.duel)){const f=own.find(f=>!C.eligibility(s,f.id,o)&&!s.bookings.some(b=>b.fighterId===f.id&&b.week===d.week));if(f){C.book(s,f.id,o.id);n++;}}
  assert.equal(n,3);const due=C.due(s).filter(b=>b.duel);play(s,due[0].id,0);play(s,due[1].id,0);play(s,due[2].id,1);
  const before=s.school.treasury,rep=h.reputation;assert.deepEqual([X.tally(s).won,X.tally(s).lost],[2,1]);
  const told=X.close(s);assert.match(told[0],/You beat .* 2 to 1/);assert.equal(s.school.treasury,before+X.pot(1000));assert(h.reputation<rep);assert.equal(s.contest.duel,null);assert.deepEqual(s.contest.held[0].slice(2),[1000,2,1,1]);
  assert.match(X.closed(s),/rest between/);
});
test('the pot is less than both stakes, and a draw gives your stake back',()=>{
  for(const x of X.STAKES)assert(X.pot(x.stake)<2*x.stake&&X.pot(x.stake)>x.stake);
  const s=agreed(),d=s.contest.duel;s.offers=s.offers.filter(o=>!o.duel);s.bookings.push(...['win','loss','draw'].map((outcome,i)=>({id:'d-'+d.week+'-'+i,week:d.week,duel:d.id,status:'completed',outcome,fighterId:C.roster(s)[i].id})));
  s.week=d.week;X.close(s);assert.equal(s.school.treasury,9000);assert.equal(s.contest.held[0][5],0);
});
test('a match you leave empty is lost',()=>{
  const s=agreed(),d=s.contest.duel;toWeek(s,d.week+1);assert.deepEqual(s.contest.held[0].slice(3),[0,3,-1]);assert(s.news.some(x=>x.own&&/takes the pot/.test(x.text)));
});
test('schools decline a challenge they would lose, cannot pay, or that is beneath them',()=>{
  const s=rich(95);assert.equal(X.willing(s).length,0);
  const t=rich(),h=X.willing(t)[0].h;h.wealth=1;assert.match(X.error(t,h.id,3500),/match this stake/);h.reputation=100;assert.match(X.error(t,h.id,1000),/know your name/);
  t.school.treasury=500;assert.equal(X.willing(t).length,0);assert.throws(()=>C.challenge(t,'nobody',1000),/Unknown/);
});
test('a rival’s challenge can be accepted, refused, or left unanswered, which is a refusal',()=>{
  const s=rich(),h=X.willing(s)[0].h;s.contest.call={id:h.id,stake:2000,until:s.week+2};
  const no=structuredClone(s),late=structuredClone(s);
  C.acceptCall(s);assert.equal(s.school.treasury,7000);assert.equal(s.contest.duel.theirs,true);assert.equal(s.contest.call,null);
  C.refuseCall(no);assert.equal(no.school.reputation,60-X.RULES.refuse.reputation);assert.equal(no.contest.duel,null);assert.equal(no.school.treasury,9000);
  late.week+=3;assert.match(X.week(late)[0],/turn .* down/);assert.equal(late.contest.call,null);
  s.contest.duel=null;assert.throws(()=>C.acceptCall(s),/Nobody/);
});

test('whoever leads when a year begins is chased by the next three schools',()=>{
  const s=rich();s.school.reputation=99;const told=X.chase(s);assert(X.hunted(s));assert.equal(X.chasers(s).length,3);assert.match(told[0],/coming after you/);
  const others=Object.values(s.schools).sort((a,b)=>b.reputation-a.reputation);assert.deepEqual(s.chase.ids,others.slice(0,3).map(h=>h.id));assert(others.slice(0,3).every(h=>House.chasing(s,h)));assert(!House.chasing(s,others[5]));
  s.school.reputation=1;X.chase(s);assert.equal(s.chase.leader,others[0].id);assert(!X.hunted(s)&&!s.chase.ids.includes(others[0].id));
});
test('a school in the chase buys a better fighter, never one of yours, within the wage limit',()=>{
  const s=rich();s.school.reputation=99;X.chase(s);const mine=C.roster(s).map(f=>f.id).sort();let n=0;
  for(const h of X.chasers(s)){const x=W.strengthen(s,h);if(!x)continue;n++;assert(x.ids.every(id=>s.fighters[id].schoolId===h.id));assert(M.wages(s,h.id)<=M.RULES.wageLimit);}
  assert(n);assert.deepEqual(C.roster(s).map(f=>f.id).sort(),mine);
});

// A star of yours in the last weeks of the contract, with an offer from a rival.
function star(treasury){
  const s=fresh(treasury);s.week=P.YEAR_WEEKS-M.RULES.renewWeeks+1;const f=C.roster(s)[0];shape(f,82);f.contract.until=P.yearOf(s.week);f.contract.wage=12;f.morale=60;
  const h=Object.values(s.schools)[0];f.bid={schoolId:h.id,wage:Math.round(M.wage(f)*1.5),week:s.week,star:true};return {s,f};
}
test('a star can be kept with one payment from the treasury, at the usual wage',()=>{
  const {s,f}=star(6000);assert(Interest.isStar(s,f));const plain=C.terms(s,f.id,2),t=C.terms(s,f.id,2,{bonus:true});
  assert(plain.need.extra>0,'the rival pays much more');assert(plain.error);assert.equal(t.error,'');assert.equal(t.wage,plain.usual??plain.wage);assert(t.bonus>=Interest.RULES.bonus.least&&t.bonus<=Interest.RULES.bonus.most);
  assert(C.terms(s,f.id,3,{bonus:true}).bonus>=t.bonus);
  const poor=structuredClone(s);poor.school.treasury=10;assert.match(C.terms(poor,f.id,2,{bonus:true}).error,/treasury/);
  C.sign(s,f.id,2,{bonus:true});assert.equal(s.school.treasury,6000-t.bonus);assert.equal(f.contract.wage,t.wage);assert.equal(f.bid,null);assert(!f.contract.extra);
});

test('the Treasury page shows the chase, challenges and stars, and the call has its two answers',()=>{
  const {s,f}=star(9000);s.school.reputation=60;let page=V.page(s);assert.match(page,/After number 1/);assert(page.includes('data-star="'+f.id+'"'));assert.deepEqual(V.wanted(s).map(x=>x.id),[f.id]);assert(!/undefined|NaN/.test(page));
  const t=rich();X.chase(t);assert.match(V.page(t),/data-challenge/);const h=X.willing(t)[0].h;t.contest.call={id:h.id,stake:1000,until:t.week+2};page=V.page(t);assert.match(page,/data-call="yes"/);assert.match(page,/data-call="no"/);assert(!/undefined|NaN/.test(page));
  C.acceptCall(t);page=V.page(t);assert.match(page,/0 of 3 matches/);assert(!/undefined|NaN/.test(page));
});
test('careers from before challenges go on, and new ones survive saving',()=>{
  const old=fresh(4000);delete old.contest;delete old.chase;const store=storage();store.setItem(C.SAVE,JSON.stringify(old));
  const s=C.load(store);assert.deepEqual(s.contest,X.start());assert.equal(s.school.treasury,4000);C.advance(s);assert.equal(X.chasers(s).length,3);
  s.school.reputation=60;const x=X.willing(s)[0];if(x)C.challenge(s,x.h.id,x.stakes[0]);C.persist(s,store);const back=C.load(store);assert.deepEqual(back.contest,s.contest);assert.deepEqual(back.chase,s.chase);
});
