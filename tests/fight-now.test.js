const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),Cup=require('../cup'),Ring=require('../circuits'),shape=require('./shape');
const world=C.fresh(7);

test('Fight Now in a career finds a fair match for a fighter of any strength, and books it',()=>{
  for(const level of [55,66,76]){
    const s=structuredClone(world);shape(s.fighters.cassian,level);
    const x=C.fairest(s,'cassian'),gap=Math.abs(Cup.chance(s,s.fighters.cassian,s.fighters[x.opponentId])-.5);assert(gap<=.12,level+' gap '+gap);
    const b=C.bookFairest(s,'cassian');assert.equal(b.week,s.week);assert.equal(b.opponentId,x.opponentId);assert.equal(C.offers(s).find(o=>o.id===b.id).opponentId,b.opponentId);
    // One opponent stands in one place of the week only, and may be there.
    const week=s.offers.filter(o=>o.week===s.week).map(o=>o.opponentId);assert.equal(new Set(week).size,week.length);assert(Ring.reached(s.fighters[b.opponentId])>=b.circuit);
    assert.equal(C.matchup(s,b.id)[1].id,b.opponentId);
    C.cancel(s,b.id);assert.equal(s.bookings.length,0);
  }
});
test('Fight Now takes one of the week’s own matches when it is fair, and never somebody resting or outside the school',()=>{
  const s=structuredClone(world),f=s.fighters.cassian,o=C.offers(s).find(o=>o.week===s.week&&!C.eligibility(s,'cassian',o));
  s.fighters[o.opponentId]={...structuredClone(f),id:o.opponentId,name:'Twin',schoolId:s.fighters[o.opponentId].schoolId,circuit:s.fighters[o.opponentId].circuit};
  const before=JSON.stringify(s.offers),b=C.bookFairest(s,'cassian');assert(Math.abs(Cup.chance(s,f,s.fighters[b.opponentId])-.5)<=.1);assert.equal(JSON.stringify(s.offers),before);
  assert.throws(()=>C.bookFairest(s,'cassian'),/nobody to meet/);
  s.fighters.tavia.readyWeek=s.week+1;assert.throws(()=>C.bookFairest(s,'tavia'),/recovering/);
  assert.throws(()=>C.bookFairest(s,o.opponentId),/school fighter/);
});
