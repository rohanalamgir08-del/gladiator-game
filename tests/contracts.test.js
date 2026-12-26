const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),House=require('../schools'),H=require('../history'),Interest=require('../interest'),D=require('../dilemmas'),G=require('../gamble'),C=require('../career'),V=require('../school-view'),shape=require('./shape');
const WORLD=C.fresh(1),fresh=()=>{const s=structuredClone(WORLD);Object.assign(s.school,{money:9000,treasury:9000,reputation:80});return s;};
const agent=(s,n,changes={})=>s.fighters[C.addFighter(s,shape({name:'Test Agent '+s.nextId,loadout:'thraex',traits:['steady'],age:22,region:'Aurelia',potential:Math.max(n,90),popularity:0,...changes},n))];
const signed=(s,years,n=62)=>{const f=agent(s,n);for(const x of C.roster(s))shape(x,45);C.sign(s,f.id,years,{promise:true});return f;};
const year=s=>P.yearOf(s.week),clean=html=>assert(!/undefined|NaN|null/.test(html),html);

test('contracts last up to five years, and letting somebody go costs half of what is left',()=>{
  const s=fresh(),f=signed(s,5);assert.equal(f.contract.until,year(s)+4);
  const left=f.contract.wage*(M.weeksLeft(s)+4*P.YEAR_WEEKS);assert.equal(M.severance(s,f),Math.round(left/2));
  f.retireWeek=P.lastDay(s.week);assert(M.severance(s,f)<left/4,'a last season ends the contract');f.retireWeek=null;
  f.contract={wage:10,until:year(s)+1,then:{from:year(s)+1,wage:20}};assert.equal(M.owed(s,f.contract),10*M.weeksLeft(s)+20*P.YEAR_WEEKS);
});
test('a release the budget cannot cover comes out of the treasury, and one nobody can pay is refused',()=>{
  const s=fresh(),f=signed(s,4),cost=M.severance(s,f);s.school.money=(M.wages(s,s.school.id)-f.contract.wage)*M.weeksLeft(s)+10;s.school.treasury=5;
  assert.match(C.releaseError(s,f.id),/half of the wages left/);clean(V.parting(s,f));s.school.treasury=5000;const money=s.school.money;
  C.release(s,f.id);assert.equal(s.school.money,money-10);assert.equal(s.school.treasury,5000-(cost-10));assert(!C.inSchool(s,f.id));
});
test('five years are an oath: signing lifts morale, and breaking it costs the school its name',()=>{
  const s=fresh(),f=signed(s,5);assert(f.contract.oath);assert(f.morale>50);assert.match(V.agreed(s,f,{until:f.contract.until,wage:f.contract.wage},false,false),/The oath/);
  const mate=C.roster(s).find(x=>x!==f),was=[s.school.reputation,s.school.fans,mate.morale];C.release(s,f.id);
  assert.equal(s.school.reputation,was[0]+C.OATH.broke.reputation);assert.equal(s.school.fans,was[1]+C.OATH.broke.fans);assert(mate.morale<was[2]);
  assert(!signed(fresh(),4).contract.oath);
});
test('a sworn fighter who stays bitter walks out, with a warning first, and one who recovers stays',()=>{
  for(const heals of [false,true]){
    const s=fresh(),f=signed(s,5);f.morale=5;f.popularity=40;C.advance(s);assert(s.news.some(n=>/breaking the oath/.test(n.text)));assert(C.inSchool(s,f.id));
    for(let i=0;i<C.OATH.weeks;i++){f.morale=heals&&i>1?60:5;C.advance(s);}
    assert.equal(C.inSchool(s,f.id),heals);if(!heals)assert(f.popularity<30);else assert.equal(f.contract.sour,undefined);
  }
});
test('stars raise the wage limit when a year begins, and it never falls by more than one star',()=>{
  const s=fresh();assert.deepEqual([0,.5,1,2,3,4,4.5,5].map(M.limitFor),[120,120,120,125,130,135,135,145]);
  s.school.stars=5;s.school.now=2;assert.equal(M.limit(s),145);assert.equal(M.nextLimit(s),135);
  while(P.weekOfYear(s.week)<P.YEAR_WEEKS)C.advance(s);assert.equal(s.school.stars,5);C.advance(s);assert(s.school.stars>=4&&s.school.stars<=5);assert.equal(M.limit(s),M.limitFor(s.school.stars));
  if(s.school.stars<5)assert(s.news.some(n=>/wage limit falls/.test(n.text)));
  const x=H.standingOf(s);assert(x.place>=1&&x.place<=x.of&&x.of===21);clean(V.school(s));
  const h=House.chasers(s)[0];h.stars=5;assert.equal(House.limit(s,h),145);
  delete s.school.stars;delete s.school.now;assert.equal(typeof C.open(C.pack(s)).school.stars,'number','older careers get theirs');
});
test('fighters the player raised do not charge for their fame, not even with a rival at the door',()=>{
  const s=fresh(),f=signed(s,2);shape(f,84);f.popularity=100;f.contract.until=year(s);s.week=20;for(const k of ['hiddenTraits','keeps'])f[k]=[];f.morale=60;
  assert(M.raised(s,f));const home=C.terms(s,f.id,1).usual;assert(home<M.wage(f)*.7);assert.match(V.contract(s,f),/You raised them/);
  f.bid={schoolId:Object.keys(s.schools)[0],wage:M.wage(f),week:25};const pay=r=>Interest.of(s,f,s.school,{wage:r}).reasons.find(x=>x.key==='money').n;assert.equal(Math.abs(pay(M.wage(f,true)))<=1,true);f.bid=null;
  f.signed=[80,90,80];assert(!M.raised(s,f));assert(C.terms(s,f.id,1).usual>home);
  f.signed=[60,90,60];f.moves.push({week:3,type:'left',schoolId:s.school.id});assert(!M.raised(s,f));
});
test('somebody who outgrows a contract asks for more once a year, and remembers the answer',()=>{
  const ask=()=>{const s=fresh(),f=signed(s,4);f.hiddenTraits=[];shape(f,82);s.dilemmas.now={kind:'raise',week:s.week,fighterId:f.id};return {s,f,d:C.dilemma(s)};};
  let {s,f,d}=ask();const wage=f.contract.wage,want=M.raise(s,f);assert(want.wage>wage&&want.wage<want.usual);clean(JSON.stringify(d.options.map(o=>o.effect)));
  C.decide(s,0);assert.equal(f.contract.wage,want.wage);assert(f.keeps.some(k=>k[1]==='raise'));assert.equal(M.raise(s,f),null);
  ({s,f}=ask());const morale=f.morale;C.decide(s,1);assert.equal(f.contract.wage,wage);assert(f.morale<morale&&!M.raised(s,f));assert(f.keeps.some(k=>k[1]==='noraise'));
  ({s,f}=ask());f.hiddenTraits=['loyal'];assert.equal(M.raise(s,f),null);assert.equal(C.dilemma(s),null);
});
test('a diva can stay four years: half pay for two, then all of it',()=>{
  let s=null;for(let i=0;i<40&&!s;i++){const t=fresh();t.seed+=i;t.school.money=20000;for(const x of C.roster(t))x.contract.wage=1;if(G.knock(t,{playing:()=>false},'diva'))s=t;}
  assert(s);s.dilemmas.now={kind:'gamble',week:s.week};const f=s.fighters[s.gamble.now.id],i=C.dilemma(s).options.findIndex(o=>/4 years/.test(o.label));assert.equal(C.dilemma(s).options[i].error,'');
  C.decide(s,i);const {wage,then}=f.contract;assert(then.wage>=wage*1.9);assert.equal(then.from,year(s)+2);assert.equal(f.contract.until,year(s)+3);clean(V.contractLine(s,f));
  s.gamble.now=null;s.week=2*P.YEAR_WEEKS+s.week;M.newYear(s);assert.equal(f.contract.wage,then.wage);assert(!f.contract.then);
});
