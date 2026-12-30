const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),C=require('../career'),M=require('../economy'),P=require('../people'),E=require('../engine'),V=require('../scout-view'),S=require('../school-view'),shape=require('./shape');
function candidate(id,changes={}){
 return P.normalize(shape({id,age:20,region:'Aurelia',loadout:'thraex',potential:80,traits:[],...changes},60));
}
const bare=()=>C.blank(1,42);
test('evidence changes uncertainty, never gives an estimate outside current ability or 99',()=>{
 const s=bare();
 for(let i=0;i<100;i++){
  const f=candidate('recruit'+i),v={...f,age:30,record:{win:25,loss:15,draw:0}};
  const a=M.scoutPotential(s,f),b=M.scoutPotential(s,v);
  assert.equal(a[1]-a[0],20);assert.equal(b[1]-b[0],8);
  for(const x of [f,v,{...f,potential:99},{...f,potential:50}]){
   const [lo,hi]=M.scoutPotential(s,x),now=E.overall(x);
   assert.ok(lo>=now&&hi<=99&&lo<=Math.max(now,x.potential)&&hi>=Math.max(now,x.potential));
   assert.deepEqual(M.scoutPotential(s,x),[lo,hi]);
  }
 }
});
test('confirmed reports show exact potential, ordinary wage estimate remains unchanged',()=>{
 const s=bare(),f=candidate('report');
 const old=M.potential(s,f),wage=M.wage(f);
 assert.equal(M.scoutConfidence(s,f),'Limited evidence');assert.notDeepEqual(M.scoutPotential(s,f),old);
 assert.deepEqual(M.potential(s,f),old);assert.equal(M.wage(f),wage);
 f.scouted=true;assert.deepEqual(M.scoutPotential(s,f),[80,80]);assert.equal(M.scoutConfidence(s,f),'Confirmed');
 assert.equal(S.potential(s,f),'80');assert.equal(M.wage(f),wage);
});
test('market circumstances use actual records and former school, never infer a title from rating',()=>{
 const s=bare(),f=candidate('story');
 s.schools={other:{name:'The Old Hall'}};
 f.moves=[{type:'left',schoolId:'other',week:1}];f.record={win:12,loss:2,draw:0};
 assert.equal(V.marketStory(s,f).label,'Free agent with experience');
 assert.match(V.marketStory(s,f).detail,/The Old Hall/);
 s.titles={class:{holder:null,reigns:[[f.id,'other',1,2,0,'lost']]}};
 assert.equal(V.marketStory(s,f).label,'Former champion');
 s.titles.class.holder=f.id;assert.equal(V.marketStory(s,f).label,'Reigning champion');
});
test('regional and report filters combine without revealing hidden traits',()=>{
 const s=bare(),f=candidate('filter',{hiddenTraits:['late']});
 assert.ok(V.matchesFilters(s,f,{region:'Aurelia',report:'unknown',loadout:'thraex'}));
 assert.ok(!V.matchesFilters(s,f,{region:'Sareth'}));
 assert.ok(!V.matchesFilters(s,f,{report:'known'}));
 assert.match(V.growth(s,f),/Limited evidence/);
 f.scouted=true;assert.ok(V.matchesFilters(s,f,{report:'known'}));
 assert.match(V.growth(s,f),/80/);
});
test('recruit page filters real free agents and scouting leaves the contract fee unchanged',()=>{
 const s=process.env.SCOUT_TEST_WORLD?JSON.parse(fs.readFileSync(process.env.SCOUT_TEST_WORLD,'utf8')):C.fresh(42);
 if(!s.books){const h=Object.values(s.schools).sort((a,b)=>b.reputation-a.reputation)[10];C.begin(s,{kind:'take',id:h.id});}
 const f=C.market(s).find(x=>!M.known(s,x));assert.ok(f);
 const view={...V.start(),group:'all',region:f.region,report:'unknown',pick:f.id,sort:'reports'};
 const html=V.page(s,view),list=V.line(s,view).list;
 assert.equal((html.match(/data-market=/g)||[]).length,4);assert.ok(list.every(x=>x.f.region===f.region&&!M.known(s,x.f)));
 const before=s.school.reports,fee=C.terms(s,f.id,1).fee;C.scout(s,f.id);
 assert.equal(s.school.reports,before-1);assert.equal(C.terms(s,f.id,1).fee,fee);
 view.report='known';assert.ok(V.line(s,view).list.some(x=>x.f.id===f.id));
 view.region='not-a-region';const empty=V.page(s,view);
 assert.match(empty,/No fighters match these filters/);assert.equal((empty.match(/data-market=/g)||[]).length,4);
});
