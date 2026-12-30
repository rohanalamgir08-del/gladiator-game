const test=require('node:test'),assert=require('node:assert/strict');
const W=require('../world'),C=require('../career'),P=require('../people'),shape=require('./shape');
function fixture(){
  const s=C.blank(1,42),h={id:'rival',taste:'local',region:'Aurelia',reputation:70,ambition:{key:'profit'}};
  s.schools={[h.id]:h};
  const f=P.normalize(shape({id:'candidate',age:21,loadout:'thraex',region:'Aurelia',potential:94,traits:[]},60));
  f.schoolId=null;
  const all=[1,2,3].map(i=>({...f,id:'mate'+i,schoolId:h.id,status:'active',retireWeek:null}));
  s.fighters=Object.fromEntries([...all,f].map(x=>[x.id,x]));
  return {s,h,f,all,fit:()=>W.recruitmentFit(s,h,f,all)};
}
test('an empty class beats a fourth duplicate, announced departures open a place',()=>{
  const {all,fit}=fixture(),crowded=fit();
  all.forEach(x=>x.retireWeek=24);
  assert.equal(fit()-crowded,12);
});
test('a class specialist keeps its preference',()=>{
  const {h,fit}=fixture(),ordinary=fit();
  h.taste='loyal';h.favours='thraex';
  assert.equal(fit()-ordinary,7);
});
test('youth schools use public upside, independent of player scouting',()=>{
  const {h,f,fit}=fixture(),ordinary=fit();
  h.taste='youth';const before=fit();
  assert.ok(before>ordinary);f.scouted=true;assert.equal(fit(),before);
  f.potential=60;assert.equal(fit(),ordinary);
});
test('the fighter’s interest affects a close choice',()=>{
  const {h,f,fit}=fixture();shape(f,84);f.age=26;f.popularity=90;
  h.reputation=0;const low=fit();h.reputation=100;assert.ok(fit()>low);
});
test('the open market prefers an equally skilled missing class and respects capacity',()=>{
  const {s,h,f}=fixture();h.size=8;
  const other=P.normalize(shape({...f,id:'other',loadout:'secutor'},60));
  s.fighters.other=other;
  let bids=0;
  for(let seed=1;seed<=40;seed++){
    s.seed=seed;f.bid=other.bid=null;W.fairOffers(s);
    assert.equal(f.bid,null);
    if(other.bid)bids++;
  }
  assert.ok(bids>0);
  h.size=3;other.bid=null;
  for(let seed=1;seed<=40;seed++){s.seed=seed;W.fairOffers(s);}
  assert.equal(other.bid,null);assert.equal(f.bid,null);
});
