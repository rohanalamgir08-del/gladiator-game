// How somebody fights in words, and the rules of an exchange behind it.
const test=require('node:test'),assert=require('node:assert/strict'),Scouting=require('../scouting'),C=require('../career'),E=require('../engine');
const WORLD=C.fresh(4),S=E.Styles;
test('every report reads cleanly, and none shows a chance as a number',()=>{
  const s=WORLD,own=C.roster(s);
  for(const f of [...own,...C.rivals(s)])for(const against of [null,own[f.name.length%own.length]]){
    if(against===f)continue;const text=Scouting.report(s,f,against);
    assert.doesNotMatch(text,/undefined|NaN|\[object|null|\d+%/,f.name);assert.match(text,/How they fight/);
    if(f.schoolId!==s.school.id)assert.match(text,/Scouting confidence: (High|Medium|Low)/);
  }
});
test('people who fought much in big arenas are known better than newcomers',()=>{
  const s=WORLD,all=C.rivals(s),veteran=all.filter(f=>f.circuit===3).sort((a,b)=>Scouting.known(s,b)-Scouting.known(s,a))[0],rookie=all.sort((a,b)=>Scouting.known(s,a)-Scouting.known(s,b))[0];
  assert(Scouting.known(s,veteran)>Scouting.known(s,rookie)+3);
});
test('an order against somebody’s strengths is pointed out, and no orders never are',()=>{
  let found=0;for(const f of C.roster(WORLD)){
    assert.deepEqual(Scouting.concerns(f,E.cleanPlan({})),[]);
    for(const [k,o] of Object.entries(E.ORDERS))for(const v of Object.keys(o.choices))for(const t of Scouting.concerns(f,E.cleanPlan({[k]:v}))){found++;assert.match(t,/^[A-Z].*\.$/);}
  }
  assert(found>10);
});
test('each answer beats some attacks and loses to others, and each attack has a best distance',()=>{
  const list=Object.values(S.ATTACKS);
  for(let k=0;k<4;k++){assert(list.some(a=>a.beats[k]<.3),S.ANSWERS[k]);assert(list.some(a=>a.beats[k]>.7),S.ANSWERS[k]);}
  for(const a of list){assert.equal(a.at.length,3);assert(Math.max(...a.at)===1);}
  for(const c of Object.values(E.MOVES))for(const t of [...c.base,...Object.values(c.trees).flat()])if(t.cost)assert(S.ATTACKS[t.id],t.id);
});
test('two who both like to wait still fight',()=>{
  const people=C.rivals(WORLD).map(f=>[f,E.prepared(f).lead]).sort((a,b)=>a[1]-b[1]).slice(0,12).map(x=>x[0]);let tries=0,turns=0;
  people.forEach((a,i)=>{const b=people[(i+1)%people.length];for(let z=0;z<10;z++){const m=E.createMatch(a,b,E.seeded(z*31+i));E.setPlan(m,0,{tempo:'wait'});E.setPlan(m,1,{tempo:'wait'});E.run(m);turns+=m.turn;tries+=m.sides[0].stats.attempts+m.sides[1].stats.attempts;}});
  assert(tries/turns>.5,String(tries/turns));
});
test('who fights how follows from the fighter, not from the day',()=>{
  const f=C.rivals(WORLD)[0];assert.deepEqual(E.prepared(f).prefers,E.prepared(structuredClone(f)).prefers);assert.notDeepEqual(E.prepared({...f,id:'other'}).prefers,E.prepared(f).prefers);
});
