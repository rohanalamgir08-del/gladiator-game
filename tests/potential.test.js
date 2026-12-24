const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),E=require('../engine.js'),P=require('../people.js'),W=require('../world.js'),M=require('../economy.js'),Can=require('../potential.js'),F=require('../fighter-view.js'),shape=require('./shape.js');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const young=(changes={})=>shape(P.normalize({id:'t-1',name:'Test One',loadout:'thraex',attrs:{},traits:['steady'],techniques:{},record:P.empty(),moves:[],age:21,potential:80,...changes}),60);
const fight=(f,result,gap,week)=>{const by=Can.afterMatch(f,result,gap,week);f.recent.unshift([week,'x',result]);return by;};

test('results that beat expectations raise potential, and the others lower it',()=>{
  const up=young(),down=young();
  for(let w=1;w<=12;w++){fight(up,w%3?'win':'loss',8,w*3);fight(down,w%3?'loss':'win',-8,w*3);}
  assert(up.potential>80);assert(down.potential<80);assert.equal(up.born,80);
  assert(['upset','streak'].includes(up.turns[0][2]));assert(['beaten','slump'].includes(down.turns[0][2]));
  const calm=young();for(let w=1;w<=12;w++)fight(calm,'win',-25,w*3);assert.equal(calm.potential,80); // Easy wins prove nothing.
});
test('potential stays within its limits, above what is proven, and settles with age',()=>{
  const f=young();for(let w=1;w<200;w++)fight(f,'win',10,w);assert.equal(f.potential,80+Can.RULES.most);assert(f.turns.length<=Can.RULES.log);
  for(let w=200;w<900;w++)fight(f,'loss',-10,w);assert.equal(f.potential,80-Can.RULES.most);
  const near=young({potential:62});for(let w=1;w<200;w++)fight(near,'loss',-10,w);assert.equal(near.potential,E.overall(near));
  const top=young({potential:97});for(let w=1;w<200;w++)fight(top,'win',10,w);assert.equal(top.potential,99);
  const old=young({age:31}),late=young({age:31,hiddenTraits:['late']});for(let w=1;w<30;w++){fight(old,'win',10,w);fight(late,'win',10,w);}
  assert.equal(old.potential,80);assert(late.potential>80);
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
  assert(Math.abs(by(Can.RULES.most)-1.5)<1e-9);assert(Math.abs(by(-Can.RULES.most)-.75)<1e-9);
});
test('potential moves in the simulated past, and retirement keeps only where it began',()=>{
  const gone=Object.values(WORLD.fighters).filter(f=>f.status==='retired'&&P.bouts(f)>=20);
  assert(gone.some(f=>f.potential>f.born+2)&&gone.some(f=>f.potential<f.born-2));
  assert(gone.every(f=>f.sway===null&&!f.turns.length&&Math.abs(f.potential-f.born)<=Can.RULES.most));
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
  assert.match(F.growth(s,f),/1 point less/);
  const x=C.market(s).find(x=>!M.known(s,x)),html=F.growth(s,x);assert(!html.includes(Can.STYLES[Can.style(x)].name));assert.match(html,/A scout can tell/);
  C.scout(s,x.id);assert(F.growth(s,s.fighters[x.id]).includes(Can.STYLES[Can.style(x)].name)||x.age>=31);
});
test('a result that hardly counts leaves nothing a save would change',()=>{
  const f=young();Can.push(f,1,{fell:-1e-6});assert(Object.is(f.sway.fell,0));assert.deepEqual(JSON.parse(JSON.stringify(f.sway)),f.sway);
});
