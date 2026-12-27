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
test('the more somebody has fought, the better opponents are prepared for them, and two who have met know each other best',()=>{
  const blank={met:{},record:{win:0,loss:0,draw:0}},[a,b]=C.rivals(WORLD),rookie={...a,...blank},star={...b,...blank,circuit:3,record:{win:20,loss:5,draw:0}};
  assert.equal(S.studied(star,rookie),0);assert(S.studied(rookie,star)>.5);
  const m=E.createMatch(rookie,star,E.seeded(1));assert(m.sides[0].ready>m.sides[1].ready);
  assert.deepEqual(m.sides[1].seen,E.prepared(star).met,'nothing is known about a newcomer');assert.notDeepEqual(m.sides[0].seen,E.prepared(rookie).met);
  assert(S.studied({...star,met:{[a.id]:[1,2,0]}},rookie)>S.studied(star,rookie));
});
test('being prepared helps a little, and never decides a match',()=>{
  const list=C.rivals(WORLD).filter(f=>E.overall(f)>=70).slice(0,40),known={circuit:3,met:{},record:{win:20,loss:0,draw:0}},blank={...known,record:{win:0,loss:0,draw:0}};let n=0,by=0;
  list.forEach((a,i)=>{const b=list[(i+1)%list.length];for(let z=0;z<40;z++){n++;
    by+=[[blank,known],[known,blank]].map(([x,y])=>{const w=E.run(E.createMatch({...a,...x},{...b,...y},E.seeded(i*997+z))).winner;return w===null?.5:w===0?1:0;}).reduce((x,y)=>x-y);}});
  const gain=by/n/2;assert(gain>.01&&gain<.1,String(gain));
});
test('the page of a champion says who could trouble them, without a number or a sure thing',()=>{
  const s=WORLD,all=C.rivals(s),targets=all.filter(f=>Scouting.isTarget(s,f)),own=C.roster(s);assert(targets.length>=5&&targets.length<all.length/3,String(targets.length));
  for(const f of targets){
    const {people,hope}=Scouting.answers(s,f),html=Scouting.trouble(s,f);assert(people.length>=1&&people.length<=3&&hope<=2);
    for(const [x] of people)assert(own.includes(x));assert.doesNotMatch(html,/undefined|NaN|\d%/);assert.match(html,/Scouting confidence/);
  }
  assert.equal(Scouting.trouble(s,own[0]),'');
});
test('a sparring partner counts for how they fight, not for how good they are',()=>{
  const [a,b]=C.rivals(WORLD),is=E.prepared(a);assert.equal(S.alike(is,is),1);assert(Math.abs(S.alike(is,E.prepared(b))-S.alike(E.prepared(b),is))<1e-9);
  const list=C.rivals(WORLD).slice(0,40).map(f=>S.alike(is,E.prepared(f)));assert(Math.min(...list)<.3&&list.every(n=>n>=0&&n<=1));
  const x={...a,met:{},record:{win:0,loss:0,draw:0}},y={...b,met:{},record:{win:0,loss:0,draw:0}},ready=n=>E.createMatch({...x,spar:n},y,E.seeded(1)).sides[0].ready;assert(ready(1)>ready(.5)&&ready(.5)>ready(0));
});
