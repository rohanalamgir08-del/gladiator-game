const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),C=require('../career'),V=require('../world-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),all=s=>Object.values(s.fighters);
const total=r=>r.win+r.loss+r.draw;
// Things that must hold in any world, at any time.
function consistent(s){
  const sums={win:0,loss:0,draw:0};
  for(const f of all(s)){
    assert(Object.values(f.attrs).every(v=>v>=0&&v<=99));assert(E.overall(f)<=Math.max(f.potential,f.peak));
    const added=f.seasons.reduce((a,x)=>[a[0]+x[1],a[1]+x[2],a[2]+x[3]],[0,0,0]);
    assert.deepEqual(added,[f.record.win,f.record.loss,f.record.draw],f.name+' seasons');
    for(const k in sums)sums[k]+=f.record[k];
    assert.equal(f.status==='retired',f.moves.at(-1)?.type==='retired');
    if(f.status==='retired')assert.equal(f.schoolId,null);else assert(f.schoolId===null||W.school(s,f.schoolId));
    for(const [,id] of f.recent)assert(s.fighters[id]);for(const id of Object.keys(f.met))assert(s.fighters[id]);
    for(const tree of Object.values(E.DISCIPLINE_TREES))assert(tree.slice(1).filter(t=>f.techniques[t.id]>0).length<2,'one path per discipline');
  }
  assert.equal(sums.win,sums.loss,'every win is somebody’s loss');assert.equal(sums.draw%2,0);
  assert.equal(new Set(all(s).map(f=>f.name)).size,all(s).length,'names are unique');
}
test('a new world has regions, schools, fighters and a past that adds up',()=>{
  const s=fresh();consistent(s);
  assert.equal(s.regions.length,4);assert.equal(Object.keys(s.schools).length,16);assert.equal(s.years.length,W.RULES.pastYears);assert.equal(P.yearOf(s.week),P.FIRST_YEAR);
  for(const h of Object.values(s.schools)){assert(W.members(s,h.id).length>=4,h.name);assert(total(h.record)>0);}
  assert(C.retired(s).length>=10);assert(C.rivals(s).some(f=>total(f.record)>=40));
  assert(C.roster(s).every(f=>total(f.record)===0));assert.equal(total(s.school.record),0);
});
test('a seed repeats a world exactly; other seeds differ',()=>{
  assert.deepEqual(C.fresh(1),WORLD);
  const other=C.fresh(2);assert.notDeepEqual(Object.values(other.schools).map(h=>h.name),Object.values(WORLD.schools).map(h=>h.name));
});
test('rivals fight, train and choose paths each week without touching the player’s fighters',()=>{
  const s=fresh(),before=structuredClone(s);
  for(let i=0;i<12;i++)C.advance(s);
  consistent(s);
  const bouts=x=>all(x).filter(f=>!C.inSchool(x,f.id)).reduce((a,f)=>a+total(f.record),0);assert(bouts(s)>bouts(before)+100);
  // The same people, because the average also moves when veterans leave and newcomers arrive.
  const skills=x=>C.rivals(before).reduce((a,f)=>a+Object.values(x.fighters[f.id].skills).reduce((p,q)=>p+q),0);assert(skills(s)>skills(before));
  assert(C.rivals(s).some(f=>E.knownTechniques(f).some(t=>t.excludes)));
  for(const f of C.roster(s)){const old=before.fighters[f.id];assert.deepEqual(f.record,old.record);assert.deepEqual(f.skills,old.skills);assert.deepEqual(f.techniques,old.techniques);assert(f.points>=old.points&&f.points<=old.points+12);}
});
test('a booked opponent is still available when the week comes',()=>{
  const s=fresh();
  for(let i=0;i<20;i++){
    const o=C.offers(s).find(o=>o.week===s.week+3&&!o.booking),f=C.roster(s).find(f=>!C.eligibility(s,f.id,o));
    if(f)C.book(s,f.id,o.id);
    for(const b of C.due(s))C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4)));
    C.advance(s);
  }
  for(const b of s.bookings.filter(b=>b.status==='missed'))assert(s.history.some(h=>h.fighterId===b.fighterId),'only the player’s own recovery causes a miss');
});
test('potential limits training and growth; training costs are unchanged',()=>{
  const f=structuredClone(WORLD.fighters.cassian);f.points=500;f.age=20;f.potential=E.overall(f)+1;
  for(let i=0;i<200;i++)P.grow(f,()=>.01);
  while(!P.quote(f,'attribute','speed').error)P.train(f,'attribute','speed');
  assert(E.overall(f)<=f.potential);assert.throws(()=>P.train(f,'attribute','speed'),/potential/);
  while(!P.quote(f,'skill','sword').error)P.train(f,'skill','sword');
  assert.equal(f.skills.sword,Math.min(99,f.potential+10));assert.throws(()=>P.train(f,'skill','sword'),/limit/);
});
test('the young improve, veterans fade, and Combat IQ lasts',()=>{
  const year=age=>{const f=structuredClone(WORLD.fighters.tavia);f.age=age;const was=E.overall(f),iq=f.attrs.iq;let k=1;const rng=()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296;};for(let i=0;i<P.YEAR_WEEKS*2;i++)P.grow(f,rng);return [E.overall(f)-was,f.attrs.iq-iq];};
  assert(year(19)[0]>=3);assert(year(35)[0]<=-4);assert.equal(year(35)[1],0);
});
test('retirement gives notice, keeps the record, and leaves the place open',()=>{
  const s=fresh(),f=s.fighters.cassian;for(const x of C.roster(s))x.contract.until=310;f.age=39;f.birthWeek=P.weekOfYear(s.week+1);f.record.win=3;f.seasons=[[null,3,0,0,68]];
  C.advance(s);assert.equal(f.age,40);assert.equal(f.retireWeek,s.week+12);assert(s.news.some(n=>n.own&&n.text.includes('will retire')));
  while(s.week<f.retireWeek-1)C.advance(s);
  const late=C.offers(s).find(o=>o.week>=f.retireWeek);assert.match(C.eligibility(s,'cassian',late),/retires/);
  C.advance(s);assert.equal(f.status,'retired');assert.deepEqual(f.record,{win:3,loss:0,draw:0});
  assert.equal(C.roster(s).length,7);
});
test('forty years on, the world is still populated, balanced and small enough to store',()=>{
  const s=fresh();while(P.yearOf(s.week)<P.FIRST_YEAR+40)C.advance(s);
  consistent(s);const rivals=C.rivals(s),mean=rivals.reduce((a,f)=>a+E.overall(f),0)/rivals.length;
  assert(rivals.length>=90&&rivals.length<=150,String(rivals.length));assert(mean>62&&mean<78,String(mean));assert(rivals.every(f=>f.age<=41));
  assert(C.roster(s).length>=W.RULES.playerFloor);
  for(const h of Object.values(s.schools))assert(W.members(s,h.id).length>=2,h.name);
  const size=JSON.stringify(s).length;console.log('Save after 40 years (KB):',Math.round(size/1000),'mean overall:',mean.toFixed(1));assert(size<2e6);
});
test('background matches use the same rounds and leave how they ended on both careers',()=>{
  const s=fresh(),seen=new Set();
  for(const f of all(s))for(const [week,id,result,method,round] of f.recent){
    assert(E.METHODS[method],f.name);assert(round>=1&&round<=E.RULES.rounds);seen.add(method);
    assert.equal(result==='draw',method.includes('draw'));if(!E.isEarly(method))assert.equal(round,E.RULES.rounds);
    const other=s.fighters[id].recent.find(r=>r[0]===week&&r[1]===f.id);if(other)assert.deepEqual(other.slice(3),[method,round]);
  }
  for(const m of ['knockout','spent','umpire','yield','unanimous','split'])assert(seen.has(m),m);
  const f=all(s).find(f=>f.recent.length);f.recent=[f.recent[0].slice(0,3)];assert(!V.career(s,f).includes('undefined'),'matches from before rounds');
});
test('every world page and profile renders, with names escaped',()=>{
  const s=fresh(),id=Object.keys(s.schools)[0];s.schools[id].name='<b>&';
  for(const view of [{tab:'news'},{tab:'schools'},{tab:'schools',school:id},{tab:'schools',school:'ember'},{tab:'fighters',sort:'season',region:'Sareth'},{tab:'past'},{tab:'rankings'},{tab:'rankings',list:'thraex'},{tab:'rankings',list:'Sareth'}]){
    const html=V.render(s,{...V.start(),...view});assert(html.length>300);assert(!html.includes('<b>&')&&!html.includes('undefined')&&!html.includes('NaN'),view.tab);
  }
  for(const f of all(s))assert(!V.career(s,f).includes('undefined'));
});
