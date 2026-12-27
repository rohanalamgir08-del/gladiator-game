const {test}=require('node:test'),assert=require('node:assert/strict'),P=require('../plan-view.js'),C=require('../career'),E=require('../engine');
test('a plan reads as words, and two plans with the same orders are the same plan',()=>{
  assert.equal(P.label(null),P.label({tempo:'own'}));assert.match(P.label({tempo:'press',distance:'close',aim:'smash'}),/Attack more.*[Gg]et close.*[Ss]mash/);
  assert(P.same({tempo:'press'},{tempo:'press',distance:'own',aim:'own'}));assert(!P.same({tempo:'press'},{tempo:'wait'}));assert(P.same(null,{}));
});
test('plans can be kept, are kept once, and are forgotten again',()=>{
  const s=C.fresh(2);assert.deepEqual(C.keptPlans(s),[]);
  C.keepPlan(s,{distance:'close'});C.keepPlan(s,{distance:'close'});assert.equal(C.keptPlans(s).length,1);
  const again=C.open(C.pack(s));assert.deepEqual(C.keptPlans(again),[{tempo:'own',distance:'close',aim:'own'}]);
  C.keepPlan(s,{tempo:'own'});assert.equal(C.keptPlans(s).length,1);C.forgetPlan(s,{distance:'close'});assert.equal(C.keptPlans(s).length,0);
});
