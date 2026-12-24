const test=require('node:test'),assert=require('node:assert/strict'),Q=require('../quick'),E=require('../engine'),C=require('../career'),P=require('../people'),Cup=require('../cup'),Ring=require('../circuits'),shape=require('./shape');
const seeded=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
const world=C.fresh(7);

test('Without a career there are four fighters of every class, always the same, from beginners to champions',()=>{
  const count={};for(const f of Q.CAST)count[f.loadout]=(count[f.loadout]||0)+1;
  assert.deepEqual(count,Object.fromEntries(Object.keys(E.CLASSES).map(k=>[k,4])));assert.equal(new Set(Q.CAST.map(f=>f.name)).size,24);
  const all=Q.CAST.map(E.overall);assert(Math.min(...all)<65&&Math.max(...all)>=90&&Math.max(...all)<99);
  assert.deepEqual(Q.sources(null).map(x=>x.id),['mine','cast']);
});
test('A fair opponent is close to even for everybody, is never the fighter themselves, and changes when refused',()=>{
  const rng=seeded(5);
  for(const f of Q.CAST){
    const r=Q.rival(f,Q.CAST,rng);assert.notEqual(r.id,f.id);assert(Math.abs(Q.chance(f,r)-.5)<.15,f.name+' '+Q.chance(f,r));
    const next=Q.rival(f,Q.CAST,rng,[r.id]);assert.notEqual(next.id,r.id);
  }
  assert.equal(Q.rival(Q.CAST[0],[Q.CAST[0]]),null);
});
test('An exhibition works on copies, so a career stays exactly as it was',()=>{
  const before=JSON.stringify(world),people=Q.sources(world).flatMap(x=>x.people);
  assert.deepEqual(Q.sources(world).map(x=>x.id),['mine','school','world','legends','cast']);
  for(const {f} of people.slice(0,6)){const b=Q.rival(f,people.map(p=>p.f)),at=Q.place(seeded(2));assert(E.TASTES.some(t=>t.id===at.editor.taste));const m=E.run(E.createMatch(f,b,seeded(9),at.editor.taste));assert(m.done);f.attrs.power=1;f.recent.push('x');}
  assert.equal(JSON.stringify(world),before);
});
test('A legend stands in the arena as good as in their best year',()=>{
  const list=Q.legends(world);assert(list.length>1&&list.length<=40);
  for(const {f,note} of list){assert(E.overall(f)>=world.fighters[f.id].peak,f.name);assert(Object.values(f.attrs).every(n=>n<=99));assert.match(note,/title|won|wins/);}
  const old=Object.values(world.fighters).find(f=>f.status==='retired'&&f.peak-E.overall(f)>=5),best=Q.prime(old);
  assert.equal(E.overall(best),old.peak);assert.deepEqual(best.skills,old.skills);
});
test('A fighter somebody makes has the class, look, level and techniques that were chosen',()=>{
  let x={...Q.draft('own-1','vanguard'),name:'Rex'};x=Q.regrade(x,'master');x=Q.toggle(x,'tangle');x=Q.toggle(x,'drawcord');
  const f=Q.make(x);assert.equal(E.level(f,E.technique(f,'drawcord')),2);assert.deepEqual(f.look,x.look);assert(Q.signature(f).some(t=>t.id==='drawcord'));
  const levels=Object.keys(Q.GRADES).map(g=>E.overall(Q.make(Q.regrade(x,g))));assert.deepEqual([...levels].sort((a,b)=>a-b),levels);
  // An expert technique goes with the one that led to it, and there is a limit.
  assert.deepEqual(Q.toggle(x,'tangle').techniques,[]);
  for(const t of ['circling','firstin','haulin','keepaway'])x=Q.toggle(x,t);assert.equal(x.techniques.length,Q.RULES.techniques);
  // Another class cannot keep them.
  assert.deepEqual(Q.reclass(x,'secutor').techniques,[]);assert.equal(Q.reclass(x,'secutor').name,'Rex');
  for(const k of Object.keys(E.CLASSES))assert(E.run(E.createMatch(Q.make(Q.draft('a',k)),Q.make(Q.draft('b',k)),seeded(3))).done);
});
test('A stored fighter that is damaged is repaired or left out',()=>{
  assert.equal(Q.clean(null),null);assert.equal(Q.clean({id:'x',loadout:'constructor'}),null);assert.equal(Q.clean({loadout:'thraex'}),null);
  const x=Q.clean({id:'x',loadout:'thraex',name:'  ',attrs:{power:900,speed:'9'},techniques:['tangle','lastcut','measured','measured',4],traits:['steady','steady','toString'],look:{skin:'url(x)'},grade:'__proto__'});
  assert.equal(x.name,'Unnamed');assert.equal(x.attrs.power,99);assert(Number.isInteger(x.attrs.speed));assert.deepEqual(x.techniques,['lastcut','measured']);assert.deepEqual(x.traits,['steady']);assert.equal(x.look.skin,'skin1');assert.equal(x.grade,'proven');
  const whole={...Q.draft('own-2'),name:'Ada'};assert.deepEqual(Q.clean(JSON.parse(JSON.stringify(whole))),whole);
});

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
