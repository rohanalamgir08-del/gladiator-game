const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),B=require('../titles'),T=require('../tournaments'),W=require('../world'),F=require('../fights-view');
const world=C.fresh(2),fresh=()=>structuredClone(world),bad=/undefined|NaN|null/;
const quiet=s=>{for(const k of B.KEYS){s.titles[k].bout={week:99,a:C.rivals(s)[0].id,b:C.rivals(s)[1].id,vacant:false,answer:'',moved:0,at:B.place(s,k,99)};}return s;};
const shot=(s,week,more={})=>Object.assign(s.titles.bulwark.bout,{week,b:'cassian',answer:'yes',...more});

test('nothing important ahead: no question',()=>{const s=quiet(fresh());assert.deepEqual(C.atStake(s,'cassian'),[]);assert.equal(F.risk(s,'cassian'),'');});
test('a title match is named, with what a match before it could cost',()=>{
  const s=quiet(fresh());shot(s,s.week+3);let [x]=C.atStake(s,'cassian');assert.equal(x.kind,'title');assert.equal(x.late,0);
  let page=F.risk(s,'cassian');assert.match(page,/Fights for the Murmillo Championship in 3 weeks/);assert.match(page,/still time to rest/);assert(!bad.test(page));
  s.fighters.cassian.recent=[1,1,1].map(n=>[n,'x','win']);assert.match(F.risk(s,'cassian'),/worn/);
  shot(s,s.week+1);assert.match(F.risk(s,'cassian'),/next week[^]*moves back by up to 1 week/);
  shot(s,s.week+1,{moved:4});assert.match(F.risk(s,'cassian'),/the chance is gone/);
  s.titles.bulwark.holder='cassian';assert.match(F.risk(s,'cassian'),/Defends the[^]*lose the title/);
  assert.deepEqual(C.atStake(s,'tavia'),[]);assert.deepEqual(C.atStake(s,'cassian',s.week+1),[],'a match after it risks nothing');
});
test('the warning is right about who is named next',()=>{
  // Whoever nextNamed expects just before the announcement is who the game then names.
  const s=fresh();let checked=0;
  for(let i=0;i<8;i++){
    const said=B.KEYS.map(k=>[k,B.nextNamed(s,k)]).filter(([,x])=>x?.week===s.week+1);
    const t=structuredClone(s);t.week++;const lines=B.open(t);void lines;
    for(const [k,x] of said){const b=t.titles[k].bout;if(!b)continue;checked++;assert.deepEqual(x.ids,t.titles[k].holder?[b.b]:[b.a,b.b],k);}
    while(C.due(s).length)C.cancel(s,C.due(s)[0].id);C.advance(s);
  }
  assert(checked>=3,'checked '+checked);
});
test('next in line for a title is asked about when the naming is near',()=>{
  const s=quiet(fresh()),f=s.fighters.cassian;Object.assign(f,{rating:2600,circuit:3});f.record.win=30;f.recent=[[1,C.rivals(s)[0].id,'win']];f.seasons=[[299,30,0,0,80]];
  s.titles.bulwark.bout=null;s.titles.bulwark.holder||=C.rivals(s)[1].id; // A vacant title is filled at once.
  const next=B.nextNamed(s,'bulwark');assert(next.ids.includes('cassian'));
  s.week=next.week-2;assert.match(F.risk(s,'cassian'),/Next in line for a title match[^]*named in 2 weeks[^]*defeat/);
  s.week=next.week-6;assert.equal(F.risk(s,'cassian'),'');
});
test('a tournament round or a Cup tie within the longest rest is asked about',()=>{
  const s=quiet(fresh()),ids=['cassian',...C.rivals(s).slice(0,7).map(f=>f.id)],key=T.keys(300)[0],w=T.RULES.weeks[0];
  s.tours.now=[{key,year:300,field:ids,seeds:{},rounds:[[{a:ids[0],b:ids[1],winner:null}]],winner:null}];
  s.fighters.cassian.circuit=1;s.week=T.roundWeek(s.tours.now[0],0)-2;assert.equal(C.atStake(s,'cassian')[0]?.kind,'tour',w);assert.match(F.risk(s,'cassian'),/in 2 weeks[^]*start it tired/);
  s.week-=1;assert.deepEqual(C.atStake(s,'cassian'),[]);
});
test('the five strongest are asked about the week before a Cup tie',()=>{
  const s=quiet(fresh()),Cup=require('../cup'),E=require('../engine'),other=Object.keys(s.schools)[0];
  s.cup.now={year:300,winner:null,rounds:[[{a:s.school.id,b:other,bouts:[],teams:[null,null],winner:null}]]};
  s.week=Cup.roundWeek(s.cup.now,0)-1;const list=C.roster(s).sort((a,b)=>E.overall(b)-E.overall(a)),asked=list.filter(f=>C.atStake(s,f.id).some(x=>x.kind==='cup'));
  assert.deepEqual(asked,list.slice(0,5));assert.match(F.risk(s,list[0].id),/Schools Cup tie next week/);
  s.week--;assert(!C.atStake(s,list[0].id).some(x=>x.kind==='cup'));
});
