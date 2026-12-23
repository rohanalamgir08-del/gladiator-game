const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),B=require('../titles'),C=require('../career'),H=require('../history'),HV=require('../history-view'),V=require('../world-view'),SV=require('../school-view'),Starts=require('../starts'),S=require('../schools'),D=require('../world-data');
const mean=l=>l.reduce((a,b)=>a+b,0)/l.length,homes=s=>Object.values(s.schools),next=s=>{while(C.due(s).length)C.cancel(s,C.due(s)[0].id);C.advance(s);};
const clean=html=>{assert(!/undefined|NaN|null|\[object/.test(html),html.match(/.{0,40}(undefined|NaN|null|\[object).{0,40}/)?.[0]);return html;};
// Two pasts, looked at once a year after the first ten. What the rosters of each taste were like.
const seen={},ends=[];let changes=0;
for(const seed of [4,5]){
  const s=C.blank(1,seed);let n=0;
  for(const _ of W.past(s)){
    if(++n<10)continue;
    changes+=s.news.filter(x=>x.week===s.week&&/new head|filled its chest/.test(x.text)).length;
    const everybody=Object.values(s.fighters).filter(f=>f.status==='active');
    for(const h of homes(s)){
      const l=W.members(s,h.id);if(!l.length)continue;
      const x=seen[h.taste]??={age:[],liked:[],usual:[]};x.age.push(mean(l.map(f=>f.age)));x.liked.push(mean(l.map(f=>+S.likes(h,f))));x.usual.push(mean(everybody.map(f=>+S.likes(h,f))));
    }
  }
  ends.push(s);
}
const world=()=>structuredClone(ends[0]);

test('every established school has a character that the rules know',()=>{
  assert.deepEqual(Object.keys(D.CHARACTER).sort(),D.SCHOOLS.map(h=>h.id).sort());
  for(const {taste,warmth} of Object.values(D.CHARACTER)){assert(S.TASTES[taste],taste);assert(warmth>=5&&warmth<=100);}
  assert.equal(new Set(Object.values(D.CHARACTER).map(x=>x.taste)).size,Object.keys(S.TASTES).length);
  for(const s of ends)for(const h of homes(s)){
    assert(h.wealth>=1&&h.wealth<=5);assert(h.fans>=5&&h.fans<=100);assert(S.AMBITIONS[h.ambition.key]);assert.equal(h.taste,D.CHARACTER[h.id].taste);
    for(const [id,x] of Object.entries(h.foes)){assert(S.find(s,id)&&id!==h.id);assert(x.heat>=1&&x.heat<=S.RULES.most);}
    clean(HV.school(s,h));
  }
});
test('schools end up with the people they look for',()=>{
  for(const [k,x] of Object.entries(seen))assert(mean(x.liked)>mean(x.usual)*(k==='youth'?1:1.15),k+' '+mean(x.liked).toFixed(2)+' against '+mean(x.usual).toFixed(2));
  assert(mean(seen.youth.age)<mean(seen.proven.age)-2);
});
test('rich, loved and strong are different things, and heads of schools change',()=>{
  const all=ends.flatMap(homes),spread=get=>new Set(all.map(get)).size;assert(spread(h=>h.wealth)>=4);assert(spread(S.standing)>=3);assert(spread(h=>h.ambition.key)>=3);
  const top=[...all].sort((a,b)=>b.reputation-a.reputation).slice(0,8);assert(top.some(h=>h.wealth<=3)&&top.some(h=>h.fans<55));assert(changes>=5&&changes<120,String(changes));
});
test('ambition decides who is kept and who is wanted',()=>{
  const s=world(),h=homes(s)[0],f=W.members(s,h.id)[0],as=(key,x={})=>{h.ambition.key=key;return S.keeps(s,h,{...f,hiddenTraits:[],...x});};
  h.taste='show';h.fans=60;h.wealth=5;for(const x of W.members(s,h.id))x.contract.wage=2;
  const star={age:27,popularity:0,traits:[],attrs:Object.fromEntries(Object.keys(f.attrs).map(k=>[k,82]))},old={age:30,traits:[],popularity:0};
  assert(as('profit',star).chance<as('titles',star).chance-.4);assert.equal(as('profit',star).why,'money');assert(as('future',old).chance<as('titles',old).chance);assert.equal(as('future',old).why,'age');
  const foe=S.foe(s,h)||homes(s)[1];h.foes={[foe.id]:{heat:4,why:['lore',null]}};const agent={...f,schoolId:null,moves:[{week:s.week,type:'left',schoolId:foe.id}]};
  h.ambition.key='titles';const plain=S.score(s,h,agent)-E.overall(f)*.4;h.ambition.key='revenge';assert(S.score(s,h,agent)>plain+10);
});
test('grudges bring schools together, grow with what they do to each other and cool again',()=>{
  const s=world(),[a,b,c]=homes(s);a.foes={};b.foes={};c.foes={};assert.equal(S.pull(s,a,b),0);
  for(let i=1;i<=3;i++)assert.equal(S.offend(a,b,'title',Object.keys(s.fighters)[0]),i===3?3:0);
  assert.equal(S.heat(s,a,b),3);assert.equal(S.heat(s,b,a),3);assert(S.pull(s,a,b)>3);assert.equal(S.feud(s,a,b),3);assert.equal(S.feud(s,a,c),0);
  assert.equal(S.grudges(s,b)[0].h,a);clean(HV.school(s,b));for(let i=0;i<30;i++)S.year(s,300,()=>8,()=>.4);assert.equal(a.foes[b.id]?.heat||0,D.SCHOOLS.find(h=>h.id===a.id).foe===b.id?S.RULES.lore:0);
});
test('only a school that wanted to keep somebody minds who signs them',()=>{
  const s=world(),[a,b]=homes(s),f=Object.values(s.fighters).find(f=>f.status==='active'&&E.overall(f)>=78),left=why=>{a.foes={};f.moves=[{week:s.week-2,type:'left',schoolId:a.id,why}];S.signed(s,b,f);return a.foes[b.id]?.heat||0;};
  assert.equal(left('money'),1);assert.equal(left('own'),1);assert.equal(left('age'),0);assert.equal(left(undefined),0);
});
test('the starts are different jobs, each with an aim of its own',()=>{
  const jobs=ends.flatMap(s=>Object.values(s.schools).map(h=>Starts.twist(s,H.school(s,h))));assert(new Set(jobs).size>=4,jobs.join());
  const found=new Set();
  for(const base of ends)for(const h of homes(base)){
    const x=H.school(base,h),key=Starts.twist(base,x);if(!key||found.has(key))continue;found.add(key);
    const s=C.begin(structuredClone(base),{kind:'take',id:h.id});assert.equal(s.start.twist,key);assert(s.school.fans===Math.round(h.fans));assert.equal(s.school.ambition,undefined);
    clean(Starts.TWISTS[key].text(base,x));assert.equal(Starts.aim(s).title,Starts.TWISTS[key].aim.title);assert(!Starts.aim(s).done);assert.deepEqual(Starts.week(s),[],key+' is not done at once');
    for(let i=0;i<3;i++)next(s);clean(SV.school(s)+V.render(s,{...V.start(),tab:'schools',school:h.id}));
  }
  assert(found.size>=5,[...found].join());
});
test('what a school hands over follows its purse and its supporters',()=>{
  const s=world(),x=H.school(s,homes(s)[0]),as=(wealth,fans)=>Starts.terms({...x,h:{...x.h,wealth,fans}});
  assert(as(5,20).treasury>as(1,80).treasury&&as(5,20).fans<as(1,80).fans);assert(as(5,50).budget>as(1,50).budget);
});
test('supporters cheer the kind they come to see, and feuds fill seats',()=>{
  const s=C.begin(world(),{kind:'take',id:homes(world())[0].id}),f=C.roster(s)[0];s.school.taste='local';f.region=s.school.region;assert(S.cheer(s.school,f)>0);f.region='Elsewhere';assert.equal(S.cheer(s.school,f),0);
  const o=C.offers(s).find(o=>s.fighters[o.opponentId].schoolId&&C.roster(s).some(f=>!C.eligibility(s,f.id,o))),mine=C.roster(s).find(f=>!C.eligibility(s,f.id,o)),b=C.book(s,mine.id,o.id),foe=s.schools[s.fighters[o.opponentId].schoolId];
  s.school.foes={};foe.foes={};const calm=C.crowdHeat(s,b);s.school.foes[foe.id]={heat:4,why:['lore',null]};assert.equal(C.crowdHeat(s,b),Math.min(3,calm+1));assert.equal(C.grudge(s,b),calm);
});
test('careers from before schools had a character are given one and keep everything else',()=>{
  const s=C.fresh(1),kept=structuredClone(s.fighters);for(const h of [s.school,...homes(s)])for(const k of ['taste','wealth','foes','duels','ambition',...(h===s.school?[]:['fans'])])delete h[k];for(const k of ['twist','who','foe','beaten'])delete s.start[k];
  const old=C.load({getItem:k=>k===C.SAVE?JSON.stringify(s):null});assert.deepEqual(old.fighters,kept);for(const h of homes(old)){assert(S.taste(h)&&S.ambition(h));clean(HV.school(old,h));}
  assert.equal(old.school.taste,null);clean(SV.school(old));for(let i=0;i<26;i++)next(old);assert(Starts.aim(old));
});
