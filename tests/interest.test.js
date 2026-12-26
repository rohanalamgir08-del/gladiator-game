const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),Mood=require('../morale'),C=require('../career'),I=require('../interest'),S=require('../school-view'),shape=require('./shape');
const WORLD=C.fresh(1),R=I.RULES;
const agent=(s,n,changes={})=>s.fighters[C.addFighter(s,shape({name:'Test Agent '+s.nextId,loadout:'thraex',traits:['steady'],age:26,region:'Aurelia',potential:Math.max(n,80),popularity:10,...changes},n))];
// A career with plenty of money, and a free agent of n overall who cares most about the given reason.
function scene(n,most,reputation=60){
  const s=structuredClone(WORLD);s.school.money=9000;s.school.reputation=reputation;for(const f of C.roster(s))f.contract.wage=2;
  let f;do f=agent(s,n);while(I.cares(f)!==most);return {s,f};
}
const part=(x,key)=>x.reasons.find(r=>r.key===key);

test('four reasons add up to the interest, and the one that matters most counts double',()=>{
  const {s,f}=scene(84,'reputation',30),x=I.of(s,f,s.school);
  assert.deepEqual(x.reasons.map(r=>r.key),['money','reputation','play','rivals']);assert.equal(x.reasons.filter(r=>r.most).length,1);
  assert.equal(x.total,Math.max(0,R.starts+x.reasons.reduce((a,r)=>a+r.n,0)));
  assert.equal(part(x,'reputation').n,Math.round((30-M.wanted(f))*R.reputation.short*2));assert.equal(I.cares(f),I.cares(structuredClone(f)));
  s.school.reputation=90;assert(I.of(s,f,s.school).total>x.total);
});
test('playing time falls with fighters of their level, and most of all with the same class',()=>{
  const {s,f}=scene(80,'money'),n=()=>part(I.of(s,f,s.school),'play').n;for(const x of C.roster(s))shape(x,50);
  const empty=n(),[a,b]=C.roster(s);a.loadout='secutor';shape(a,81);const one=n();b.loadout=f.loadout;shape(b,81);
  assert.equal(empty,R.play.open);assert.equal(one,empty+R.play.level);assert.equal(n(),one+R.play.level+R.play.class);
  assert.equal(part(I.of(s,f,s.school,{promise:true}),'play').n,n()+R.play.promise);
});
test('nobody wants to share a school with an enemy',()=>{
  const {s,f}=scene(75,'money'),x=C.roster(s)[0],before=part(I.of(s,f,s.school),'rivals').n;
  f.met[x.id]=[2,1,0];x.met[f.id]=[1,2,0];const r=part(I.of(s,f,s.school),'rivals');
  assert(r.n<before);assert(r.text.includes(x.name));
});
test('extra pay wins over a doubter, and the price is the least that works',()=>{
  const {s,f}=scene(82,'reputation',25),t=C.terms(s,f.id,2);
  assert(t.need.extra>0&&t.need.forced);assert.match(t.error,/Interest \d+ of 60.*reputation/);assert.throws(()=>C.sign(s,f.id,2),/Interest/);
  const paid=C.terms(s,f.id,2,{extra:true});assert.equal(paid.error,'');assert(paid.wage>t.wage&&paid.wage<=t.wage*2);
  assert(I.of(s,f,s.school,{extra:(paid.wage-t.wage)/t.wage}).total>=R.signs);assert(I.of(s,f,s.school,{extra:(paid.wage-1-t.wage)/t.wage}).total<R.signs);
  C.sign(s,f.id,2,{extra:true});assert.equal(f.contract.wage,paid.wage);assert(f.contract.forced&&f.contract.extra>0);assert(f.morale<Mood.START);
});
test('no money brings a champion to a school without a name',()=>{
  const {s,f}=scene(92,'reputation',12);assert(I.of(s,f,s.school).base<R.hopeless);
  assert.match(C.terms(s,f.id,1,{extra:true}).error,/No wage/);assert.throws(()=>C.sign(s,f.id,1,{extra:true}),/No wage/);
});
test('overpaying makes equals jealous, and they ask for more while it lasts',()=>{
  const {s,f}=scene(82,'reputation',25),[near,far]=C.roster(s);shape(near,83);shape(far,60);for(const x of [near,far]){x.contract={wage:10,until:P.yearOf(s.week)};x.morale=60;}
  s.week=20;const wage=()=>C.terms(s,near.id,1).wage,before=wage(),paid=C.terms(s,f.id,3,{extra:true});assert.equal(paid.error,'');
  C.sign(s,f.id,3,{extra:true});assert(near.morale<60);assert.equal(far.morale,60);
  near.morale=60;if(M.wage(near)<paid.wage*R.envy.share){assert(wage()>before);C.release(s,f.id);assert.equal(wage(),before);}
});
test('somebody who came for the money renews only once won over, and is dear to let go',()=>{
  const {s,f}=scene(82,'reputation',25);C.sign(s,f.id,3,{extra:true});
  assert.equal(M.severance(s,f),Math.round(f.contract.wage*(2*P.YEAR_WEEKS+M.weeksLeft(s))/2));
  f.contract.until=P.yearOf(s.week);s.week=20;assert.match(C.terms(s,f.id,1).error,/only for the money/);
  f.morale=R.wonOver;assert.equal(C.terms(s,f.id,1).error,'');C.sign(s,f.id,1);assert(!f.contract.forced&&!f.contract.extra);
  assert.equal(M.severance(s,f),Math.round(f.contract.wage*((f.contract.until-P.yearOf(s.week))*P.YEAR_WEEKS+M.weeksLeft(s))/2));
});
test('a promise of a match counts, and is kept in the save',()=>{
  const {s,f}=scene(78,'play'),plain=C.terms(s,f.id,1).interest.total;
  assert(C.terms(s,f.id,1,{promise:true}).interest.total>plain);C.sign(s,f.id,1,{promise:true,extra:true});assert.equal(f.promise,s.week+Mood.RULES.promiseWeeks);
});
test('a rival offer has to be beaten, and is taken a week later if it is not',()=>{
  const {s,f}=scene(74,'money',70);for(const x of C.roster(s))shape(x,50);
  const h=Object.values(s.schools).find(h=>M.wages(s,h.id)<50)||Object.values(s.schools)[0];h.reputation=80;h.size=20;for(const x of W.members(s,h.id))x.contract.wage=2;
  const usual=M.wage(f),free=C.terms(s,f.id,1);assert.equal(free.error,'');
  f.bid={schoolId:h.id,wage:Math.round(usual*1.4),week:s.week+1};const t=C.terms(s,f.id,1);
  assert(t.interest.total<free.interest.total);assert(part(t.interest,'money').text.includes(h.name));assert(S.contract(s,f).includes(h.name));
  const u=structuredClone(s),g=u.fighters[f.id],won=C.terms(u,g.id,1,{extra:true});assert.equal(won.error,'');C.sign(u,g.id,1,{extra:true});assert.equal(g.bid,null);
  assert(!g.contract.forced,'they liked the school already');
  C.advance(s);assert.equal(f.schoolId,h.id);assert.equal(f.contract.wage,Math.round(usual*1.4));assert.equal(f.bid,null);
});
test('a rival can take one of your own at the end of the contract, unless you renew',()=>{
  const {s}=scene(60,'play'),f=C.roster(s)[0],h=Object.values(s.schools)[0];shape(f,78);f.hiddenTraits=[];f.contract.until=P.yearOf(s.week);
  h.reputation=80;h.size=20;for(const x of W.members(s,h.id))x.contract={wage:2,until:P.yearOf(s.week)+3};
  s.week=24;f.bid={schoolId:h.id,wage:M.wage(f)+2,week:25};
  const u=structuredClone(s),g=u.fighters[f.id];C.sign(u,g.id,1,{extra:true});C.advance(u);assert(C.inSchool(u,g.id));assert.equal(g.bid,null);
  C.advance(s);
  // It may let them go again in the same week, to make room for one of the greats.
  assert(f.moves.some(m=>m.type==='joined'&&m.schoolId===h.id));assert(s.news.some(n=>n.own&&n.text.includes('leaves your school for '+h.name)));
});
test('rivals make offers by themselves, and the save survives a reload with them',()=>{
  const s=structuredClone(WORLD);let seen=0,own=0;
  for(let i=0;i<48;i++){
    for(const b of C.due(s))C.cancel(s,b.id);C.advance(s);
    for(const f of Object.values(s.fighters))if(f.bid){assert(f.status==='active');assert(f.bid.week>s.week);if(C.inSchool(s,f.id)){own++;assert(!f.hiddenTraits.includes('loyal'));}else{assert.equal(f.schoolId,null);seen++;}}
  }
  assert(seen>=3,'offers '+seen);
  const m=new Map(),store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};C.persist(s,store);assert.deepEqual(C.load(store),s);
  for(const f of Object.values(s.fighters))delete f.bid;C.persist(s,store);assert(Object.values(C.load(store).fighters).every(f=>f.bid===null));
});
