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
  // The first event where an exact copy of the fighter, in the place of whoever is there, really is an even match.
  const twin=o=>{const s=structuredClone(world),f=s.fighters.cassian,x=s.fighters[o.opponentId];s.fighters[x.id]={...structuredClone(f),id:x.id,name:'Twin',schoolId:x.schoolId,circuit:x.circuit};return {s,f,o:s.offers.find(y=>y.id===o.id),even:Math.abs(C.likely(s,f,s.fighters[x.id],o)-.5)<=.05};};
  const {s,f,o}=C.offers(world).filter(o=>o.week===world.week&&!C.eligibility(world,'cassian',o)).map(twin).find(x=>x.even);
  const before=JSON.stringify(s.offers),b=C.bookFairest(s,'cassian');assert(Math.abs(Cup.chance(s,f,s.fighters[b.opponentId])-.5)<=.1);assert.equal(JSON.stringify(s.offers),before);
  assert.throws(()=>C.bookFairest(s,'cassian'),/nobody to meet/);
  s.fighters.tavia.readyWeek=s.week+1;assert.throws(()=>C.bookFairest(s,'tavia'),/recovering/);
  assert.throws(()=>C.bookFairest(s,o.opponentId),/school fighter/);
});
test('turning back from Fight Now leaves the calendar as it was, whoever was brought in',()=>{
  let swapped=0;
  for(const level of [50,58,66,72,76,80]){
    const s=structuredClone(world);shape(s.fighters.cassian,level);const before=JSON.stringify(s),b=C.bookFairest(s,'cassian');
    if(b.swapped)swapped++;C.cancel(s,b.id);assert.equal(JSON.stringify(s),before);
  }
  assert(swapped>0);
  // Somebody who has found another match that week by then is not called back.
  const s=structuredClone(world);shape(s.fighters.cassian,76);const b=C.bookFairest(s,'cassian');b.swapped??='x';
  const other=s.offers.find(o=>o.week===s.week&&o.id!==b.id);b.swapped=other.opponentId;C.cancel(s,b.id);assert.equal(s.offers.find(o=>o.id===b.id).opponentId,b.opponentId);
});
test('Fight Now looks for somebody new after a recent meeting, except between bitter rivals',()=>{
  const s=structuredClone(world),f=s.fighters.cassian;s.week=30;for(const o of s.offers)o.week+=29;
  const met=(ago,id,record,weeks=2)=>{f.recent=[...(ago?[[s.week-1,'maro','win']]:[]),[s.week-weeks,id,'win']];f.met={[id]:record};s.fighters[id].met={cassian:[record[1],record[0],record[2]]};};
  // Knowing each other changes the odds too, so take a strength at which the two are still an even match after three meetings.
  let first;for(const level of [60,62,64,66,68,70,72]){
    shape(f,level);f.recent=[];f.met={};first=C.fairest(s,'cassian').opponentId;const x=s.fighters[first],was=x.met;
    met(1,first,[2,1,0],9);const even=Math.abs(C.likely(s,f,x,s.offers.find(o=>o.week===s.week))-.5)<=.1;f.recent=[];f.met={};x.met=was;if(even)break;first=null;
  }
  assert(first,'nobody stays an even match');
  met(0,first,[1,0,0]);const next=C.fairest(s,'cassian');assert.notEqual(next.opponentId,first);assert(next.gap<=.13);
  met(1,first,[1,0,0]);assert.notEqual(C.fairest(s,'cassian').opponentId,first);
  met(1,first,[1,0,0],9);assert.notEqual(C.fairest(s,'cassian').opponentId,first);    // Nor after nine weeks,
  met(1,first,[2,1,0],9);assert.equal(C.fairest(s,'cassian').opponentId,first);       // unless they are bitter rivals.
  met(0,first,[2,1,0]);assert.notEqual(C.fairest(s,'cassian').opponentId,first);      // But not twice in a row.
  f.recent=[[s.week-25,first,'win']];assert.equal(C.fairest(s,'cassian').opponentId,first); // Long enough ago.
});
test('Fight Now keeps out of matches that are lost most of the time, whatever they look like on paper',()=>{
  const E=require('../engine'),dice=E.seeded(11),often=(a,b)=>{let n=0;for(let i=0;i<200;i++){const {winner}=E.run(E.createMatch(a,b,dice));n+=winner===0?1:winner===null?.5:0;}return n/200;};let poor=0,all=0;
  // Two worlds with the same allowance, one in 32, because in a single world two can come up by luck.
  for(const w of [world,C.fresh(1)])for(const level of [58,64,70,76])for(const id of C.roster(w).map(f=>f.id)){
    const s=structuredClone(w);shape(s.fighters[id],level);const x=C.fairest(s,id);if(!x)continue;
    assert(x.win>=.35);assert.equal(C.fairest(s,id).opponentId,x.opponentId);all++;if(often(s.fighters[id],s.fighters[x.opponentId])<.28)poor++;
  }
  assert(all>40);assert(poor<=2,poor+' of '+all+' were bad matchups');
});
test('somebody with only bad matchups stays free, and is told apart from somebody without any opponent',()=>{
  const s=structuredClone(world),f=s.fighters.cassian;
  // Everybody they could meet is far better.
  for(const x of C.rivals(s))shape(x,90);shape(f,58);
  assert.equal(C.fairest(s,'cassian'),null);assert(C.onlyBad(s,'cassian'));assert.throws(()=>C.bookFairest(s,'cassian'),/bad matchup/);assert.equal(s.bookings.length,0);
  const {bad}=C.bookAll(s);assert(bad.includes(f));assert(!C.due(s).some(b=>b.fighterId==='cassian'));
  f.readyWeek=s.week+1;assert(!C.onlyBad(s,'cassian'));
});
test('the words on a match say how it really goes',()=>{
  const E=require('../engine'),F=require('../fights-view'),s=structuredClone(world),dice=E.seeded(5),RANGE={'Should win':[.7,1],Favourite:[.56,.7],'Even match':[.44,.56],Risky:[.28,.44],'Long shot':[0,.28]};let off=0,all=0;
  for(const f of C.roster(s))for(const o of F.choices(s,f.id,s.week)){
    const x=s.fighters[o.opponentId],[low,high]=RANGE[F.odds(s,f,x,o).replace(/<[^>]*>/g,'')];let n=0;
    for(let i=0;i<400;i++){const {winner}=E.run(E.createMatch(f,x,dice,Ring.editor(o).taste));n+=winner===0?1:winner===null?.5:0;}
    all++;if(n/400<low-.1||n/400>high+.1)off++;
  }
  assert(all>10);assert(off<=all*.06,off+' of '+all+' labels were wrong');
});
test('the chance of a match is the same each time it is asked for, and new once a fighter has changed',()=>{
  const s=structuredClone(world),b=C.bookFairest(s,'cassian'),[f,x]=[s.fighters.cassian,s.fighters[b.opponentId]],n=C.likely(s,f,x,b);
  assert.equal(C.likely(s,f,x,b),n);shape(f,90);assert(C.likely(s,f,x,b)>n+.2);
});
