const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),C=require('../career'),Race=require('../race'),S=require('../school-view'),Scout=require('../scout-view');
const world=C.pack(C.begin(W.generate(C.blank(1,7)),{kind:'take',id:Object.keys(W.generate(C.blank(1,7)).schools)[0]}));
const fresh=()=>C.load({getItem:()=>world});
// Ends weeks, fighting only what somebody has to.
function play(s){
  for(let b;b=C.due(s)[0];)C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4)));
  C.cupTie(s)&&C.finishTie(s);
}
const toYearEnd=s=>{while(P.weekOfYear(s.week)<P.YEAR_WEEKS){play(s);C.advance(s);}play(s);C.closeYear(s);return s;};

test('next year’s sums come true when nobody else signs',()=>{
  const s=toYearEnd(fresh()),told=C.yearAhead(s);
  assert.equal(told.cost,told.wages*P.YEAR_WEEKS);assert.equal(told.left,told.budget+told.kept-told.cost);
  C.openYear(s);
  assert.equal(s.school.money,told.budget+told.kept);assert.equal(M.wages(s,s.school.id),told.wages);assert.equal(M.spare(s),told.left);
});
test('a new contract changes next year’s sums before it is signed',()=>{
  const s=fresh(),f=C.market(s).find(f=>!C.terms(s,f.id,2).error),t=C.terms(s,f.id,2),told=C.yearAhead(s,{weekly:M.wages(s,s.school.id)+t.wage,coming:M.nextWages(s)+t.wage,fee:t.fee}).left;
  assert.match(S.deal(s,f,2),/Next year/);C.sign(s,f.id,2);assert.equal(C.yearAhead(s).left,told);
});
test('the player is warned when the wages promised leave next to nothing',()=>{
  const s=fresh();for(const f of C.roster(s))f.contract.until=P.yearOf(s.week)+1;
  C.roster(s)[0].contract.wage=300;assert.match(S.sums(s),/more than your budget/);assert.match(S.school(s),/Next year’s sums/);
  for(const f of C.roster(s))f.contract.wage=1;assert.match(S.sums(s),/pays for renewals/);
});

test('a good fighter whom nobody signs asks for less, and hopes for as much as before',()=>{
  const f=structuredClone(C.market(fresh()).sort((a,b)=>E.overall(b)-E.overall(a))[0]);f.waits=0;f.age=26;
  assert(E.overall(f)>=M.WAITING.overall);const full=M.wage(f),hopes=M.wanted(f);
  f.waits=M.WAITING.after;assert.equal(M.wage(f),full);
  f.waits=9;assert.equal(M.discount(f),.1);assert(M.wage(f)<full);assert.equal(M.wanted(f),hopes);
  f.waits=500;assert.equal(M.discount(f),M.WAITING.most);assert(M.wage(f)>=Math.floor(full*(1-M.WAITING.most)));
  assert(1/(1-M.WAITING.most)<M.RULES.raise.factor,'whoever comes cheap does not ask for a raise at once');
  f.schoolId='x';assert.equal(M.wage(f),full,'once signed they are worth the usual wage');
});
test('beginners do not come down in price',()=>{
  const f=C.market(fresh()).sort((a,b)=>E.overall(a)-E.overall(b))[0];f.waits=100;assert(E.overall(f)<70);assert.equal(M.discount(f),0);
});
test('the weeks of waiting are counted, saved, shown, and start over after a contract',()=>{
  let s=fresh();const id=C.market(s).filter(f=>E.overall(f)>=70)[0].id;s.fighters[id].waits=19;
  s=C.load({getItem:()=>C.pack(s)});assert.equal(s.fighters[id].waits,19);
  assert.match(Scout.page(s,{...Scout.start(),group:'all',pick:id}),/Asks 30% less<\/strong> after 19 weeks/);
  W.sign(s,s.fighters[id],Object.values(s.schools)[0],1);assert.equal(s.fighters[id].waits,0);
  const other=C.market(s).find(f=>!f.bid&&f.retireWeek===null);const was=other.waits;W.finish(s);assert.equal(s.fighters[other.id].waits,was+1);
});

test('the season moves reputation towards the place it earned, and adds none',()=>{
  const s=toYearEnd(fresh()),order=Race.order(Race.latest(s)),of=id=>id===s.school.id?s.school:s.schools[id];
  // The last of the season has the best name and the first has the worst.
  order.forEach((id,i)=>{of(id).reputation=20+i*2;});
  const twin=structuredClone(s);twin.race.pick=null; // Without a season to go by nothing moves for it.
  W.begin(s);W.begin(twin);
  const at=(x,id)=>(id===x.school.id?x.school:x.schools[id]).reputation,first=order[0],last=order.at(-1);
  assert(at(s,first)>at(twin,first)+5);assert(at(s,last)<at(twin,last)-3);assert(at(s,last)>at(s,first),'a name does not go in one year');
});
test('a rival school takes a good veteran who has waited long enough',()=>{
  const s=fresh(),f=Object.values(s.fighters).find(f=>f.status==='active'&&f.schoolId&&f.schoolId!==s.school.id&&E.overall(f)>=75&&E.overall(f)<90&&f.retireWeek===null);
  W.leave(s,f);f.age=34;f.freeSince=s.week-W.RULES.stranded.wait-20;f.waits=32;
  const had=s.week;for(let i=0;i<4&&f.moves.at(-1).type==='left';i++)W.begin(s);
  const m=f.moves.at(-1);assert.equal(m.type,'joined');assert.notEqual(m.schoolId,s.school.id);assert(m.week>had);assert.equal(f.waits,0);
});
