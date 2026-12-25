const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),V=require('../school-view');
const bad=/undefined|NaN|\bnull\b|\[object/;
test('a contract is asked about once more with everything it costs, and shown when it is agreed',()=>{
  const s=C.fresh(1),f=Object.values(s.fighters).find(x=>x.schoolId===null&&!x.retired&&!C.terms(s,x.id,1).error),t=C.terms(s,f.id,1);
  const ask=V.deal(s,f,1);assert(!bad.test(ask));assert(ask.includes(f.name));assert(ask.includes('Age '+f.age));
  assert(ask.includes(String(t.wage)));assert(ask.includes('data-deal="no"')&&ask.includes('data-deal="yes"'));
  const done=V.agreed(s,f,t,false,true);assert(!bad.test(done));assert(done.includes(f.name));assert(done.includes('data-deal="done"'));
  const own=C.roster(s)[0];assert.match(V.deal(s,own,1),/Renew this contract\?/);
});
