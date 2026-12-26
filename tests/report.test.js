const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../career'),E=require('../engine'),P=require('../people'),M=require('../economy'),Can=require('../potential'),Report=require('../report'),F=require('../fighter-view');
const shape=require('./shape'),WORLD=C.fresh(5),all=()=>Object.values(WORLD.fighters).filter(f=>f.status==='active');
const someone=(age,now,could)=>Object.assign(shape(structuredClone(C.roster(WORLD)[0]),now),{age,potential:could,born:could,hiddenTraits:[]});
test('the reasons are what growth is really made of',()=>{
  let growing=0;
  for(const f of all()){
    const speed=P.speed(f),r=Report.growth(f);assert(r.name&&r.reasons.length<=Report.RULES.most&&(r.reasons.length||r.tip),f.id);
    if(speed>0){growing++;assert(Math.abs(Report.parts(f).reduce((a,[n])=>a*n,Report.RULES.usual)-speed)<1e-9,f.id);}
    // What it says about growing is what the coming weeks do.
    const x=structuredClone(f),before=E.average(x);for(let i=0;i<24;i++)P.grow(x,()=>.5);
    if(speed<0)assert(E.average(x)<=before);else if(!speed)assert.equal(E.average(x),before);else assert(E.average(x)>=before);
  }
  assert(growing>20);
});
test('it tells growing, full grown and fading apart',()=>{
  const says=f=>{const r=Report.growth(f);return r.name+': '+r.reasons.map(x=>(x.up?'+':'-')+x.text).join(', ');};
  assert.match(says(someone(20,55,90)),/^Growing (fast|steadily): .*\+Far from their potential/);
  assert.match(says(someone(22,70,71)),/^Fully grown: -At the limit/);
  assert.match(says(someone(33,70,80)),/^Fading: -Age 33/);
  assert.equal(says(Object.assign(someone(33,70,80),{turn:['second',99]})),'Holding off the years: +Second wind');
  assert.match(says(Object.assign(someone(24,60,75),{turn:['slump',99]})),/^Growing slowly: -In a slump/);
});
test('what pushes potential is named only the way it is heading',()=>{
  const f=someone(21,60,80);f.sway={won:.6,lost:-.15};assert.deepEqual(Report.pushes(f),['won']);
  f.sway={won:.3,lost:-.3};assert.deepEqual(Report.pushes(f),[]);
});
test('the best potential shown is never below the one of today',()=>{
  for(const f of all().filter(f=>M.known(WORLD,f)||(f.scouted=true))){const [now,most]=F.growth(WORLD,f).match(/>Potential<\/th>.*?<strong>(\d+)<\/strong><\/td><td>(\d+)</).slice(1).map(Number);assert(most>=now,f.id);}
});
test('every page can show it, and an unscouted fighter gives nothing away',()=>{
  for(const f of Object.values(WORLD.fighters)){
    const html=F.growth(WORLD,f);assert(!/undefined|NaN|null/.test(html),f.id);
    if(!M.known(WORLD,f)){assert(!html.includes('class="factors"')&&!html.includes('Growing')&&!html.includes('journey'));}
  }
  assert(F.growth(WORLD,C.roster(WORLD)[0]).includes('class="factors"'));
});
