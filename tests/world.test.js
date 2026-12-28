const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),T=require('../development'),W=require('../world'),C=require('../career'),V=require('../world-view'),F=require('../fighter-view');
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
    for(const id of Object.keys(f.techniques))assert(E.technique(f,id),f.name+' knows '+id);
    assert(f.xp>=0);
  }
  assert.equal(sums.win,sums.loss,'every win is somebody’s loss');assert.equal(sums.draw%2,0);
  assert.equal(new Set(all(s).map(f=>f.name)).size,all(s).length,'names are unique');
}
test('a new world has regions, schools, fighters and a past that adds up',()=>{
  const s=fresh();consistent(s);
  assert.equal(s.regions.length,4);assert.equal(Object.keys(s.schools).length,24);assert.equal(s.years.length,W.RULES.pastYears);assert.equal(P.yearOf(s.week),P.FIRST_YEAR);
  for(const h of Object.values(s.schools)){assert(W.members(s,h.id).length>=3,h.name);assert(total(h.record)>0);}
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
  assert(C.rivals(s).some(f=>E.knownTechniques(f).some(t=>t.path)));
  for(const f of C.roster(s)){const old=before.fighters[f.id];assert.deepEqual(f.record,old.record);assert.deepEqual(f.skills,old.skills);assert.deepEqual(f.techniques,old.techniques);assert(f.xp>=old.xp&&f.xp<=old.xp+120);}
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
test('potential slows growth and training: past a soft cap prices climb, and a hard cap ends it',()=>{
  const f=structuredClone(WORLD.fighters.cassian);f.xp=1e6;f.age=20;f.potential=E.overall(f)+T.RULES.bodyMargin+1;
  for(let i=0;i<200;i++)P.grow(f,()=>.01);
  while(P.room(f)>0){const low=Object.keys(f.attrs).reduce((a,k)=>f.attrs[k]<f.attrs[a]?k:a);assert.equal(T.steepness(f,'attribute',low),1);P.train(f,'attribute',low);}
  const weak={...f,attrs:Object.fromEntries(Object.keys(f.attrs).map(k=>[k,k==='speed'?85:40])),potential:70};assert(P.room(weak)>0);assert.equal(T.steepness(weak,'attribute','speed'),8,'one number alone can get steep');assert.equal(T.steepness(weak,'attribute','iq'),1);
  assert.deepEqual(P.grow(f,()=>.99),{},'grown as far as nature goes');assert(T.steepness(f,'attribute','speed')>=2);
  for(const [kind,key,all] of [['attribute','speed',f.attrs],['skill','sword',f.skills]]){
    const usual=x=>T.cost({...x,potential:99},kind,key);let was=0,steep=0;
    while(!P.quote(f,kind,key).error&&all[key]<99){const n=T.steepness(f,kind,key);assert(n===1||n>=2&&n>was);if(n>1){steep++;assert(T.cost(f,kind,key)>1.9*usual(f));}was=n;P.train(f,kind,key);}
    assert(steep>3,kind);
  }
  for(const k of Object.keys(f.attrs))while(f.attrs[k]<99&&!P.quote(f,'attribute',k).error)P.train(f,'attribute',k);
  assert(E.settled(f)>=T.bodyCap(f)&&E.settled(f)<T.bodyCap(f)+.3);assert.throws(()=>P.train(f,'attribute','iq'),/potential/);
  assert.equal(f.skills.sword,Math.min(99,f.potential+T.RULES.steep.most.skill));assert.throws(()=>P.train(f,'skill','sword'),/limit/);
});
test('the young improve, veterans fade, and Combat IQ lasts',()=>{
  const year=age=>{const f=structuredClone(WORLD.fighters.tavia);f.age=age;const was=E.overall(f),iq=f.attrs.iq;let k=1;const rng=()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296;};for(let i=0;i<P.YEAR_WEEKS*2;i++)P.grow(f,rng);return [E.overall(f)-was,f.attrs.iq-iq];};
  assert(year(19)[0]>=3);assert(year(35)[0]<=-4);assert.equal(year(35)[1],0);
});
test('retirement gives notice, keeps the record, and leaves the place open',()=>{
  const s=fresh(),f=s.fighters.cassian;for(const x of C.roster(s))x.contract.until=310;f.age=39;f.birthWeek=P.weekOfYear(s.week+1);f.record.win=3;f.seasons=[[null,3,0,0,68]];
  C.advance(s);assert.equal(f.age,40);assert.equal(f.retireWeek,P.lastDay(s.week));assert(s.news.some(n=>n.own&&n.text.includes('will retire')));
  while(s.week<f.retireWeek-1)C.advance(s);
  const late=C.offers(s).find(o=>o.week>=f.retireWeek);assert.match(C.eligibility(s,'cassian',late),/retires/);
  C.advance(s);assert.equal(f.status,'retired');assert.deepEqual(f.record,{win:3,loss:0,draw:0});
  assert.equal(C.roster(s).length,7);
});
test('forty years on, the world is still populated, balanced and small enough to store',()=>{
  const s=fresh();while(P.yearOf(s.week)<P.FIRST_YEAR+40)C.advance(s);
  consistent(s);const rivals=C.rivals(s),mean=rivals.reduce((a,f)=>a+E.overall(f),0)/rivals.length;
  assert(rivals.length>=134&&rivals.length<=247,String(rivals.length));assert(mean>62&&mean<78,String(mean));assert(rivals.every(f=>f.age<=41));
  assert(C.roster(s).length>=W.RULES.playerFloor);
  for(const h of Object.values(s.schools))assert(W.members(s,h.id).length>=2,h.name);
  let size=0;C.persist(s,{setItem:(k,v)=>{size=v.length;}});console.log('Save after 40 years (KB):',Math.round(size/1000),'mean overall:',mean.toFixed(1));assert(size<3.4e6);
});
test('background matches use the same rounds and leave how they ended on both careers',()=>{
  const s=fresh(),seen=new Set();
  for(const f of all(s))for(const [week,id,result,method,round] of f.recent){
    assert(E.METHODS[method],f.name);assert(round>=1&&round<=E.RULES.rounds);seen.add(method);
    assert.equal(result==='draw',method.includes('draw'));if(!E.isEarly(method))assert.equal(round,E.RULES.rounds);
    const other=s.fighters[id].recent.find(r=>r[0]===week&&r[1]===f.id);if(other)assert.deepEqual(other.slice(3,5),[method,round]);
  }
  for(const m of ['knockout','spent','umpire','yield','unanimous','split'])assert(seen.has(m),m);
  const f=all(s).find(f=>f.recent.length);f.recent=[f.recent[0].slice(0,3)];assert(!F.career(s,f).includes('undefined'),'matches from before rounds');
});
test('every world page and profile renders, with names escaped',()=>{
  const s=fresh(),id=Object.keys(s.schools)[0];s.schools[id].name='<b>&';
  for(const view of [{tab:'news'},{tab:'schools'},{tab:'schools',school:id},{tab:'schools',school:'ember'},{tab:'fighters',sort:'season',region:'Sareth'},{tab:'past'}]){
    const html=V.render(s,{...V.start(),...view});assert(html.length>300);assert(!html.includes('<b>&')&&!html.includes('undefined')&&!html.includes('NaN'),view.tab);
  }
  for(const f of all(s))assert(!F.career(s,f).includes('undefined'));
});
