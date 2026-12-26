const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),E=require('../engine.js'),P=require('../people.js'),W=require('../world.js'),M=require('../economy.js'),Can=require('../potential.js'),F=require('../fighter-view.js'),shape=require('./shape.js');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const young=(changes={})=>shape(P.normalize({id:'t-1',name:'Test One',loadout:'thraex',attrs:{},traits:['steady'],techniques:{},record:P.empty(),moves:[],age:21,potential:80,...changes}),60);
const fight=(f,result,gap,week)=>{const by=Can.afterMatch(f,result,gap,week);f.recent.unshift([week,'x',result]);return by;};

test('results that beat expectations raise potential, and the others lower it',()=>{
  const up=young(),down=young();
  for(let w=1;w<=12;w++){fight(up,w%3?'win':'loss',8,w*3);fight(down,w%3?'loss':'win',-8,w*3);}
  assert(up.potential>80);assert(down.potential<80);assert.equal(up.born,80);
  assert.equal(up.turns[0][2],'upset');assert.equal(down.turns[0][2],'beaten');
  const calm=young();for(let w=1;w<=12;w++)fight(calm,'win',-25,w*3);assert.equal(calm.potential,80); // Easy wins prove nothing.
});
test('there is no fixed limit, but every point further from where it began, and nearer to 100, comes harder',()=>{
  const run=(f,result,n)=>{const from=f.potential;for(let w=1;w<=n;w++)fight(f,result,result==='win'?10:-10,w);return Math.abs(f.potential-from);};
  const f=young({potential:66});let last=Infinity;for(const n of [run(f,'win',40),run(f,'win',40),run(f,'win',40)]){assert(n<last&&n>0);last=n;}
  assert(f.potential>66+8);assert(f.turns.length<=Can.RULES.log);
  assert(run(young({potential:90}),'win',20)<run(young({potential:66}),'win',20));
  const top=young({potential:99,born:97});run(top,'win',200);assert.equal(top.potential,99);
  const near=young({potential:62});run(near,'loss',200);assert.equal(near.potential,E.overall(near));
  const old=young({age:31}),late=young({age:31,hiddenTraits:['late']});run(old,'win',30);run(late,'win',30);
  assert.equal(old.potential,80);assert(late.potential>80);
});
test('what was lost comes back sooner than a new best is reached',()=>{
  const need=f=>{const to=f.potential+1;let w=0;while(f.potential<to)fight(f,'win',0,++w);return w;};
  const f=young();assert.equal(Can.best(f),80);for(let w=1;f.potential>78;w++)fight(f,'loss',0,w);
  assert(need(f)<need(young()));assert.equal(Can.best(f),80);assert.equal(f.high,null,'the start needs no note');
  const high=young({potential:86,born:80});assert.equal(Can.move(high,1,-3,'longSlump'),-3);assert.equal(high.high,86);assert.equal(Can.best(high),86);
  assert(need(high)<need(young({potential:83,born:80})));
  const v=structuredClone(WORLD),id=C.roster(v)[0].id;Object.assign(v.fighters[id],{high:86,signed:[60,80,61]});
  const back=C.open(C.pack(v)).fighters[id];assert.equal(back.high,86);assert.deepEqual(back.signed,[60,80,61]);
});
test('a breakthrough is luck: usually a few points, now and then a new career for those nobody expected much of',()=>{
  let seed=7;const rng=()=>(seed=Math.imul(seed,1103515245)+12345>>>0)/2**32,draw=potential=>Array.from({length:4000},()=>Can.leap(young({potential}),rng));
  for(const [potential,low,high,least,most] of [[66,3,5,8,12],[78,2,4,5,7],[92,0,1,0,1]]){
    const all=draw(potential),rare=all.filter(n=>n>high).length/all.length;
    assert(all.every(n=>n>=low&&n<=high||n>=least&&n<=most),potential);assert.equal(Math.max(...all),most);assert.equal(Math.min(...all),low);
    const chance=Can.RARE.find(([below])=>potential<below)?.[1]||0;assert(Math.abs(rare-chance)<.03,potential+': '+rare);
  }
});
test('bigger matches count for more',()=>{
  const by=stage=>{const f=young();Can.afterMatch(f,'win',0,1,stage);return Can.total(f);};
  assert(by(0)<by(1)&&by(1)<by(2)&&by(2)<by(3));
});
test('waiting too long and morale count as well',()=>{
  const f=young({readyWeek:1});for(let w=2;w<=9;w++)Can.week(f,w,'');assert.equal(Can.total(f),0);
  for(let w=10;w<=24;w++)Can.week(f,w,'');assert(f.potential<80);assert.equal(f.turns[0][2],'idle');
  const glad=young({readyWeek:99});for(let w=1;w<=40;w++)Can.week(glad,w,'good');assert.equal(glad.turns[0][2],'glad');
});
test('fighters grow in different ways, which follow from who they are',()=>{
  const all=Object.values(WORLD.fighters),count={};for(const f of all){const k=Can.style(f);count[k]=(count[k]||0)+1;assert(!(k==='early'&&f.hiddenTraits.includes('late')));}
  for(const k of Object.keys(Can.STYLES))assert(count[k]>all.length*.08,k);
  const risen=young(),fallen=young();risen.potential+=3;fallen.potential-=3;assert(Can.pace(risen)>Can.pace(young()));assert(Can.pace(fallen)<Can.pace(young()));
  // A good run must not make growth run away, nor a bad one stop it.
  const by=n=>{const f=young();f.potential+=n;return Can.pace(f)/Can.pace(young());};
  for(const n of [8,20])assert(Math.abs(by(n)-Can.RULES.fastest)<1e-9);assert(Math.abs(by(-8)-Can.RULES.slowest)<1e-9);
});
test('potential moves in the simulated past, and retirement keeps only where it began',()=>{
  const gone=Object.values(WORLD.fighters).filter(f=>f.status==='retired'&&P.bouts(f)>=20);
  assert(gone.some(f=>f.potential>f.born+2)&&gone.some(f=>f.potential<f.born-2));
  assert(gone.every(f=>f.sway===null&&!f.turns.length&&f.potential<=99));
});
test('a save keeps it all, and older careers start from the potential they had',()=>{
  const s=fresh(),f=C.roster(s)[0],at=x=>JSON.stringify([x.potential,x.born,x.sway,x.turns]),e=s.fighters[f.id];
  Object.assign(e,{sway:{upset:.4},turns:[[3,1,'upset']],potential:e.born+1});
  assert.equal(at(C.open(C.pack(s)).fighters[f.id]),at(e));
  for(const x of Object.values(s.fighters)){delete x.born;delete x.sway;delete x.turns;}
  const old=C.open(JSON.stringify(s));for(const x of Object.values(old.fighters)){assert.equal(x.born,x.potential);assert.equal(x.sway,null);}
  C.advance(old);
});
test('the player is told when it moves, and the page says why without giving away an unscouted fighter',()=>{
  const s=fresh(),f=s.fighters[C.roster(s)[0].id];Object.assign(f,{age:21,readyWeek:s.week-30,born:80,potential:80,sway:{idle:-.95}});
  W.step(s);assert.equal(f.potential,79);assert(s.news.some(n=>n.own&&n.text.includes('potential falls to 79: too long without a match')));
  assert.match(F.growth(s,f),/Too long without a match/);
  const x=C.market(s).find(x=>!M.known(s,x)),html=F.growth(s,x);assert(!html.includes(Can.STYLES[Can.style(x)].name));assert.match(html,/A scout can tell/);
  C.scout(s,x.id);assert(F.growth(s,s.fighters[x.id]).includes(Can.STYLES[Can.style(x)].name)||x.age>=31);
});
test('a result that hardly counts leaves nothing a save would change',()=>{
  const f=young();Can.push(f,1,{fell:-1e-6});assert(Object.is(f.sway.fell,0));assert.deepEqual(JSON.parse(JSON.stringify(f.sway)),f.sway);
});
