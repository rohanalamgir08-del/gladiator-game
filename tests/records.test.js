const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),C=require('../career'),M=require('../economy'),T=require('../development'),shape=require('./shape');
const WORLDS=[1,2,3].map(C.fresh),rivals=WORLDS.flatMap(s=>Object.values(s.fighters).filter(f=>f.status==='active'&&!C.inSchool(s,f.id)));
const share=f=>f.record.win/(f.record.win+f.record.loss),middle=l=>l.sort((a,b)=>a-b)[l.length>>1];
test('records fit the rating: strong fighters win most of their matches, weak ones lose most',()=>{
  const at=(low,high)=>middle(rivals.filter(f=>P.bouts(f)>=10&&E.overall(f)>=low&&E.overall(f)<high).map(share));
  const [weak,middling,strong,best]=[at(50,62),at(65,74),at(80,85),at(85,100)];
  // Levels lift the middle: they meet beginners in the Pits, and only the best meet each other all the time.
  assert(weak<.45,'50–61: '+weak);assert(middling>.42&&middling<.66,'65–73: '+middling);assert(strong>.56,'80–84: '+strong);assert(best>.6,'85+: '+best);assert(weak<middling&&middling<strong);
});
test('ages differ: some have many fighters at 90, some hardly any, and nothing sets the number',()=>{
  const counts=[];
  for(const seed of [1,2,3]){const s=C.blank(1,seed);let n=0;for(const _ of W.past(s))if(++n>12)counts.push(W.greats(s).length);}
  const mean=counts.reduce((a,n)=>a+n,0)/counts.length;console.log('Fighters at 90, year by year:',counts.join(' '));
  assert(mean>1.5&&mean<7,String(mean));assert(Math.max(...counts)-Math.min(...counts)>=4);assert(Math.max(...counts)<=14);
});
test('overalls range widely, in the world and inside a school',()=>{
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
test('nearly all great fighters are in a school, and the player’s own are not counted among the rivals',()=>{
  const s=structuredClone(WORLDS[1]),x=s.fighters.cassian;let free=0,all=0;
  shape(x,89);x.potential=99;x.age=21;x.contract.until=400;
  for(let w=0;w<48;w++){C.advance(s);const list=W.greats(s);all+=list.length;free+=list.filter(f=>!f.schoolId).length;}
  // One world has few great fighters, so the share is taken over all of them.
  for(const world of [WORLDS[0],WORLDS[2]]){const o=structuredClone(world);for(let w=0;w<48;w++){C.advance(o);const list=W.greats(o);all+=list.length;free+=list.filter(f=>!f.schoolId).length;}}
  assert(free/all<.15,'without a school: '+free/all);assert(E.overall(x)>=90,'the player’s own fighter');assert(!W.greats(s).includes(x));
  // Trainees come on small wages even when the purse is full, so a school can be a little over.
  for(const h of Object.values(s.schools))assert(M.wages(s,h.id)<=M.RULES.starLimits[5]*1.15,h.name);
  for(const s of WORLDS)for(const h of Object.values(s.schools))assert(W.members(s,h.id).length>=W.RULES.playerFloor,h.name);
});
test('a career from when overall was the average of the attributes keeps everybody’s room to grow',()=>{
  const store=text=>({getItem:k=>k===C.SAVE?text:null,setItem:(k,v)=>{text=v;}}),old=structuredClone(WORLDS[2]),plain=f=>Math.round(E.average(f));delete old.craft;
  for(const f of Object.values(old.fighters)){f.potential=Math.min(90,plain(f)+4);f.peak=plain(f);}
  const box=store(JSON.stringify(old)),s=C.load(box);let shifted=0;
  for(const [id,f] of Object.entries(s.fighters)){const now=E.overall(f);if(now!==plain(f))shifted++;assert.equal(f.peak,now,f.name);if(plain(f)<=86&&now<=92)assert.equal(f.potential-now,4+T.RULES.bodyMargin,f.name);assert.deepEqual(f.attrs,old.fighters[id].attrs);}
  assert(shifted>50);C.persist(s,box);assert.deepEqual(C.load(box).fighters,s.fighters,'only once');
});
