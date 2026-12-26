const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),E=require('../engine.js'),P=require('../people.js'),W=require('../world.js'),D=require('../dilemmas.js'),T=require('../development.js'),S=require('../spirit.js'),Can=require('../potential.js'),Life=require('../life.js'),K=require('../reasons.js'),F=require('../fighter-view.js'),shape=require('./shape.js');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const young=(changes={})=>Object.assign(shape(P.normalize({id:'t-1',name:'Test One',loadout:'thraex',attrs:{},traits:['steady'],techniques:{},record:P.empty(),moves:[],age:21,potential:80}),60),changes); // shape() leaves nobody in a turning point.
const fight=(f,result,gap,week)=>{const x=S.afterMatch(f,result,gap,week);if(x&&x.kind!=='gamble')Life.add(f,week,x.kind,null);f.recent.unshift([week,'x',result]);return x;};
const bout=(s,a,b,winner)=>W.settle(s,{winner,method:'split',round:3,sides:[a,b].map(f=>({fighter:f,condition:80,stamina:80,stats:{landed:3}}))});
const slump=(s,more={})=>{const f=s.fighters.cassian;Object.assign(f,{age:22,confidence:8,turn:['slump',s.week+20],...more});return f;};

test('results move confidence at once, surprises and youth more, and it settles by itself',()=>{
  const even=young(),easy=young(),old=young({age:30});fight(even,'loss',0,1);fight(easy,'loss',10,1);fight(old,'loss',0,1);
  assert(S.of(even)<40);assert(S.of(easy)>S.of(even));assert(S.of(old)>S.of(even));
  for(let w=2;w<120;w++)S.week(even,w);assert.equal(even.confidence,null);assert.equal(S.of(even),S.START);
  assert(E.formOf({confidence:100})>0);assert(E.formOf({confidence:0})<0);assert.equal(E.formOf({}),0);
});
test('losing on without confidence starts a slump, which costs overall but no attributes, prices or proven potential',()=>{
  const f=young(),was=E.overall(f),price=T.cost(f,'attribute','power'),room=T.room(f);let w=1,x;while(!x&&w<12)x=fight(f,'loss',0,w++);
  assert.equal(x.kind,'slump');assert.equal(E.overall(f),was-3);assert.equal(T.cost(f,'attribute','power'),price);assert.equal(T.room(f),room);
  const m=E.createMatch(f,young({id:'t-2'}));assert.equal(m.sides[0].fighter.attrs.power,f.attrs.power-5);assert(Math.abs(E.rating(m.sides[0].fighter)-E.rating(f))<.5);
  assert.equal(fight(f,'win',0,w).kind,'back');assert.equal(E.overall(f),was);assert(S.of(f)>=S.RULES.slump.after);
  const low=young({potential:E.overall(young()),turn:['slump',9]});assert.equal(Can.move(low,1,-1,'longSlump'),0);
});
test('a slump passes by itself at a cost, and nobody has more than two',()=>{
  const f=young();for(let n=0;n<4;n++){f.confidence=5;fight(f,'loss',0,n*30);if(f.turn)assert.deepEqual(S.week(f,f.turn[1]),{kind:'back',potential:-1,why:'longSlump'});}
  assert.equal(f.life.filter(x=>x[1]==='slump').length,1+1);
});
test('a breakthrough comes once to the young, and a second wind once to the old',()=>{
  const f=young({confidence:95});assert.equal(fight(f,'win',0,1).kind,'break');assert(S.pace(f)>1.5);assert.equal(S.week(f,25),null);assert.equal(f.turn,null);f.confidence=95;assert.equal(fight(f,'win',0,26),null);
  const old=young({age:31,confidence:85}),was=E.overall(old);assert.equal(fight(old,'win',0,1).kind,'second');assert.equal(E.overall(old),was+3);
  assert.deepEqual(P.grow(old,()=>.01),{});S.week(old,25);assert.equal(E.overall(old),was);assert.equal(fight(old,'win',0,26),null);
});
test('the player is asked once about a slump, and each answer does what it says',()=>{
  const ask=()=>{const s=fresh(),f=slump(s);D.pose(s,{});assert.equal(s.dilemmas.now.kind,'slump');return [s,f,D.current(s,{})];};
  let [s,f,d]=ask();assert.equal(d.options.length,3);assert(d.options.every(o=>o.label&&!/undefined|NaN|null/.test(o.effect)));
  D.answer(s,0,{});assert.equal(f.turn,null);assert.equal(f.readyWeek,s.week+S.RULES.rest.weeks);assert.equal(S.of(f),S.RULES.rest.after);
  [s,f]=ask();D.answer(s,2,{});assert(S.inSlump(f));s.dilemmas.last=s.week;D.pose(s,{});assert.equal(s.dilemmas.now,null);
  [s,f]=ask();D.answer(s,1,{});assert.equal(f.turn[2],'risk');
  // Somebody weaker decides nothing but a win; somebody stronger decides it all.
  assert.equal(S.afterMatch(structuredClone(f),'win',0,s.week).potential,0);
  const lost=structuredClone(f);assert.deepEqual(S.afterMatch(lost,'loss',7,s.week),{kind:'gamble',potential:-1,why:'gambleLost'});assert.equal(lost.turn[2],null);assert.equal(lost.turn[1],f.turn[1]+S.RULES.risk.longer);
  assert.equal(S.afterMatch(f,'win',7,s.week).potential,S.RULES.risk.won);assert(S.of(f)>=S.RULES.risk.after);
});
test('turning points reach the news, the story, the page and the opponents list, and survive a save',()=>{
  const s=fresh(),f=slump(s,{turn:null,confidence:5}),g=C.rivals(s).find(x=>x.schoolId);bout(s,f,g,1);
  assert(S.inSlump(f));assert(s.news.some(n=>n.own&&n.text.includes('is in a slump')));assert(Life.story(s,f,()=>'x').some(x=>x.parts.join('').includes('falls into a slump')));
  assert.match(F.spirit(s,f),/In a slump/);assert.match(F.turned(s,f,'slump'),/In a slump/);assert.match(F.turned(s,f,'back'),/Out of the slump/);
  const back=C.open(C.pack(s)).fighters[f.id];assert.deepEqual([back.confidence,back.turn],[f.confidence,f.turn]);
  g.turn=['slump',s.week+5];g.streak=0;assert(K.reasons(s,s.fighters.tavia,{opponentId:g.id,week:s.week+1,circuit:0}).some(x=>x.key==='turn'));
  W.retire(s,f);assert.equal(f.turn,null);assert.equal(f.confidence,null);assert.equal(F.spirit(s,f),'');
});
test('the simulated past has every kind of turning point, and older careers open without any',()=>{
  const all=Object.values(WORLD.fighters),kinds=new Set(all.flatMap(f=>f.life.map(x=>x[1])));for(const k of ['slump','back','break','second'])assert(kinds.has(k),k);
  const s=fresh();for(const f of Object.values(s.fighters)){delete f.confidence;delete f.turn;}
  const old=C.open(JSON.stringify(s));assert(Object.values(old.fighters).every(f=>f.confidence===null&&f.turn===null));C.advance(old);
});
test('bigger arenas and hot tempers move confidence more, and beginners are not broken in a few weeks',()=>{
  const after=stage=>{const f=young();S.afterMatch(f,'loss',0,1,stage);return S.of(f);};
  assert(after(0)>after(1)&&after(1)>after(2)&&after(2)>after(3));
  const Temper=require('../temper.js'),felt=result=>new Set(['a','b','c','d','e','f','g','h','i','j','k','l','m','n'].map(id=>{const f=young({id});S.afterMatch(f,result,0,1);return [Temper.feels(f,result),S.of(f)].join();}));
  assert(felt('win').size>1||felt('loss').size>1);
  const f=young();for(let w=1;w<=3;w++)assert.equal(S.afterMatch(f,'loss',0,w,0),null);
});
test('golden years: a great win at 28 or 29 starts a year in which losses hurt half as much, once in a career',()=>{
  const f=young({age:28,confidence:84}),pace=S.pace(f);assert.equal(S.ahead(f),'prime');assert.equal(fight(f,'win',0,1).kind,'prime');
  assert(S.pace(f)>pace*1.4);assert.equal(S.ahead(f),null);
  const drop=turn=>{const g=young({age:28,confidence:70,turn});S.afterMatch(g,'loss',0,2);return 70-S.of(g);};assert(Math.abs(drop(['prime',25])*2-drop(null))<.11);
  assert.equal(S.week(f,f.turn[1]),null);assert.equal(f.turn,null);assert.equal(S.turning(young({age:27,confidence:84})),null);
});
