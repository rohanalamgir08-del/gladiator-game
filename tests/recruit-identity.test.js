const test=require('node:test'),assert=require('node:assert/strict');
const W=require('../world'),D=require('../world-data'),C=require('../career'),M=require('../economy'),E=require('../engine'),P=require('../people'),V=require('../scout-view'),Belt=require('../titles');
function fixture(seed=42){
 const s=C.blank(1,seed);
 s.regions=D.REGIONS.map(r=>({id:r.id,classes:Object.keys(E.CLASSES)}));
 s.titles=Belt.start();s.news=[];s.schools={};return s;
}
test('100 years of synthetic name draws use regional pools, no duplicates or numeric suffixes',()=>{
 const s=fixture();
 // 100 yearly cohorts, 20 names per region in each cohort.
 for(let year=0;year<100;year++)for(const r of D.REGIONS)for(let j=0;j<20;j++){
  const first=W.givenNames(r,j%5<2),pool={first,last:r.last};
  const name=W.newName(s,pool);
  assert.ok(first.includes(name.split(' ')[0]));assert.ok(r.last.includes(name.split(' ')[1]));
  assert.equal(name.split(' ').length,2);
  s.fighters['f-'+s.nextId++]={name};
 }
 const names=Object.values(s.fighters).map(f=>f.name);
 assert.equal(new Set(names).size,8000);
});
test('family keeps surname even when the entire given name pool is used',()=>{
 const s=fixture(),r={first:['A','B'],last:['Local']};
 s.fighters={a:{name:'A Family'},b:{name:'B Family'}};
 const name=W.newName(s,r,'Family');
 assert.match(name,/^[AB] Family 2$/);
});
test('collision resolution does not consume any extra world RNG',()=>{
 const a=fixture(),b=fixture(),r={first:['A','B'],last:['X','Y']};
 const name=W.newName(a,r);b.fighters={a:{name}};
 assert.notEqual(W.newName(b,r),name);assert.equal(a.seed,b.seed);
});
test('special origins are ordinary arrivals with identical underlying fighter fields and RNG',()=>{
 let clear=0;const counts={},s=fixture(),b=fixture();
 for(let i=0;i<500;i++){
  const home={region:D.REGIONS[i%4].id};
  const f=W.marketArrival(s,home),g=W.newcomer(b,home,undefined,undefined,f.gender==='female'?'abroad':undefined);
  assert.equal(s.seed,b.seed);assert.equal(s.nextId,b.nextId);
  const {marketOrigin,name,...rest}=f,{name:oldName,...other}=g;
  assert.deepEqual(rest,other);
  if(marketOrigin){
   counts[marketOrigin]=(counts[marketOrigin]||0)+1;
   assert.match(V.marketStory(s,f).detail,new RegExp(D.MARKET_ORIGINS[marketOrigin]));
   assert.equal(M.wage(f),M.wage(g));assert.deepEqual(M.potential(s,f),M.potential(b,g));
   if(marketOrigin==='trial'){
    assert.equal(M.scoutConfidence(s,f),'Trial report');
    // An estimate never goes below the overall or above 99, so only compare those that were not cut short.
    const width=x=>x[1]-x[0],cut=x=>x[0]<=E.overall(f)||x[1]>=99,a=M.scoutPotential(s,f),o=M.scoutPotential(b,g);if(!cut(a)&&!cut(o)){clear++;assert.ok(width(a)<width(o));}
   }else if(marketOrigin==='foreign'){
    const pool=f.gender==='female'?D.OVERSEAS.female:D.OVERSEAS.male;
    assert.ok(pool.includes(name.split(' ')[0]));assert.ok(D.OVERSEAS.last.includes(name.split(' ')[1]));
   }
  }
 }
 assert.ok(clear>0);assert.ok(counts.trial>0&&counts.patron>0&&counts.foreign>0);
 assert.ok(Object.values(counts).reduce((a,b)=>a+b,0)<125);
 assert.equal(new Set(Object.values(s.fighters).map(f=>f.name)).size,500);
 console.log('Special arrivals out of 500:',counts);
 const saved=JSON.parse(C.pack(s));
 for(const f of Object.values(s.fighters))assert.equal(P.normalize(saved.fighters[f.id]).marketOrigin,f.marketOrigin);
});
test('historical arrival mode does not attach special stories or change fighter names',()=>{
 const a=fixture(),b=fixture();
 const f=W.marketArrival(a,{region:'Aurelia'},false),g=W.newcomer(b,{region:'Aurelia'});
 assert.deepEqual(f,g);assert.equal(a.seed,b.seed);
});
