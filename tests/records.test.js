const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),C=require('../career');
const WORLDS=[1,2,3].map(C.fresh),rivals=WORLDS.flatMap(s=>Object.values(s.fighters).filter(f=>f.status==='active'&&!C.inSchool(s,f.id)));
const share=f=>f.record.win/(f.record.win+f.record.loss),middle=l=>l.sort((a,b)=>a-b)[l.length>>1];
test('records fit the rating: strong fighters win most of their matches, weak ones lose most',()=>{
  const at=(low,high)=>middle(rivals.filter(f=>P.bouts(f)>=10&&E.overall(f)>=low&&E.overall(f)<high).map(share));
  const [weak,middling,strong,best]=[at(50,65),at(68,77),at(80,85),at(85,100)];
  assert(weak<.45,'50–64: '+weak);assert(middling>.42&&middling<.6,'68–76: '+middling);assert(strong>.56,'80–84: '+strong);assert(best>.6,'85+: '+best);assert(weak<middling&&middling<strong);
});
test('overalls range widely, in the world and inside a school, with only a few at 90',()=>{
  const great=rivals.filter(f=>E.overall(f)>=90).length/WORLDS.length;assert(great>=1&&great<=7,'90s in a world: '+great);
  assert(rivals.filter(f=>E.overall(f)<60).length/rivals.length>.08,'weaker hands');
  const gaps=WORLDS.flatMap(s=>Object.values(s.schools).map(h=>W.members(s,h.id).map(E.overall))).filter(l=>l.length>3).map(l=>Math.max(...l)-Math.min(...l));
  assert(middle(gaps)>=18,'best to worst in a school: '+middle(gaps));
  const own=C.roster(WORLDS[0]).map(f=>E.overall(WORLDS[0].fighters[f.id]));assert(Math.max(...own)-Math.min(...own)>=20,'the starting school');
});
test('every match of the simulated past is on both records, and season by season',()=>{
  for(const s of WORLDS){
    const people=Object.values(s.fighters),sum=k=>people.reduce((n,f)=>n+f.record[k],0);
    assert.equal(sum('win'),sum('loss'));assert.equal(sum('win')+sum('draw')/2,s.years.reduce((n,y)=>n+y.matches,0));
    for(const f of people)assert.deepEqual([1,2,3].map(i=>f.seasons.reduce((n,x)=>n+x[i],0)),[f.record.win,f.record.loss,f.record.draw],f.name);
  }
});
test('a save made before the wider range keeps its fighters as they were',()=>{
  let kept=null;const store={getItem:()=>kept,setItem:(k,v)=>{kept=v;}},s=C.fresh(1);
  s.fighters.oren.attrs=structuredClone(E.ROSTER.find(f=>f.id==='oren').attrs);C.persist(s,store);
  assert.deepEqual(C.load(store).fighters,s.fighters);
});
