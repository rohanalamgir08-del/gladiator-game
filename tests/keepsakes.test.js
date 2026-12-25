const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),E=require('../engine'),P=require('../people'),K=require('../keepsakes'),Mood=require('../morale'),Supper=require('../supper'),Interest=require('../interest');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),f=(s,id)=>s.fighters[id],kinds=x=>x.keeps.map(m=>m[1]);
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},finish=m=>{while(!m.done)E.step(m);return m;};
const play=(s,id,there)=>{const b=C.book(s,id,C.offers(s).find(o=>o.week===s.week&&!C.eligibility(s,id,o)).id);if(there)C.travel(s,b);return C.complete(s,b.id,finish(E.createMatch(C.matchup(s,b.id)[0],C.matchup(s,b.id)[1],rng(7))));};
test('every memory is short, needs no pronoun for one person, and is told in full',()=>{
  const s=fresh(),x=f(s,'cassian');
  for(const [kind,k] of Object.entries(K.KINDS))for(const t of [k.because,k.with,k.says,k.later?.says].filter(Boolean)){assert(t.length<=80,t);assert(!/\b(he|she|his|her|him|hers)\b/i.test(t),t);assert.match(t,/^[A-Z{].*\.$/,kind);}
  for(const kind of Object.values(K.FROM))assert(K.KINDS[kind],kind);
  for(const reason of Object.keys(K.FROM))assert(Mood.REASONS[reason],reason);
  x.keeps=[[1,'cup','tavia'],[1,'alone',null]];const [cup,lamp]=K.shelf(s,x);assert.match(cup.says,/Tavia has the other/);assert.match(lamp.because,/without you/);
});
test('the first match is remembered, and where you were that day',()=>{
  const rookie=s=>{const x=f(s,'cassian');Object.assign(x,{record:{win:0,loss:0,draw:0},recent:[],met:{}});return x;};
  let s=fresh(),x=rookie(s),r=play(s,'cassian',true);assert(kinds(x).includes('first'));assert(r.keeps.some(m=>m[1]==='first'));
  s=fresh();x=rookie(s);play(s,'cassian',false);assert.deepEqual(kinds(x),[],'forgiven in the first weeks of a career');
  s=fresh();x=rookie(s);s.start.week-=K.RULES.settling;f(s,'tavia').record.win=3;const other=play(s,'tavia',true);assert.equal(other.keeps.filter(m=>m[1]==='first').length,0,'not a first match');
  play(s,'cassian',false);const m=K.shelf(s,x).find(m=>m.kind==='alone');assert.equal(m.about.id,'tavia');assert.match(m.because,/with Tavia/);
});
test('answers to dilemmas leave something, and say so',()=>{
  const s=fresh();s.dilemmas.now={kind:'leave',fighterId:'tavia',week:s.week};
  assert.match(C.decide(s,0),/Tavia will remember this/);assert.deepEqual(kinds(f(s,'tavia')),['home']);
  s.dilemmas.now={kind:'quarrel',fighterId:'oren',otherId:'maro',week:s.week};C.decide(s,0);assert.deepEqual(kinds(f(s,'oren')),['backed']);assert.deepEqual(kinds(f(s,'maro')),['blamed']);
});
test('letting a friend go leaves one cup, and names the friend',()=>{
  const s=fresh();Supper.settle(s);s.table.ties=[['cassian','tavia',1,1,'nature']];C.release(s,'cassian');
  assert.equal(K.shelf(s,f(s,'tavia'))[0].about.id,'cassian');
});
test('some memories look different after a year',()=>{
  const s=fresh(),x=f(s,'oren');K.keep(s,x,'rest');assert(K.sum(s,x)<0);s.week+=K.RULES.turns;assert(K.sum(s,x)>0);assert(K.shelf(s,x)[0].turned);
});
test('the shelf holds six, one of a kind, and the least important makes way',()=>{
  const s=fresh(),x=f(s,'oren');for(const k of ['home','first','crown','broken','unseen','vow','cup'])assert(K.keep(s,x,k));
  assert.equal(x.keeps.length,K.RULES.most);assert(!kinds(x).includes('home'));assert(!K.keep(s,x,'cup'));
});
test('good memories lower the wage at renewal and bad ones raise it; nothing else of the terms changes',()=>{
  const s=fresh();s.week=P.YEAR_WEEKS;const id='oren',x=f(s,id);x.contract.until=P.yearOf(s.week);const usual=C.terms(s,id,2).wage;
  x.keeps=[[1,'first',null],[1,'crown',null]];assert.equal(K.wage(s,x),.85);const glad=C.terms(s,id,2).wage;assert(glad<usual);
  x.keeps=[[1,'broken',null],[1,'hurt',null]];assert.equal(K.wage(s,x),1.15);assert(C.terms(s,id,2).wage>usual);
  x.keeps=[[1,'home',null]];assert.equal(C.terms(s,id,2).wage,usual);
});
test('the memories weigh in the interest in the player’s school, and in no other',()=>{
  const s=fresh(),x=f(s,'tavia'),h=Object.values(s.schools)[0],here=Interest.of(s,x,s.school).total,there=Interest.of(s,x,h).total;
  x.keeps=[[1,'broken',null],[1,'hurt',null]];const now=Interest.of(s,x,s.school);assert(now.total<here);assert(now.reasons.some(r=>r.key==='keeps'&&r.n===-16));assert.equal(Interest.of(s,x,h).total,there);
});
test('they go with a word about the shelf',()=>{
  const s=fresh(),x=f(s,'tavia');assert.equal(K.farewell(s,x),'');x.keeps=[[1,'cup','oren']];assert.match(K.farewell(s,x),/leave one thing behind for you: one cup/);x.keeps=[[1,'first',null]];assert.match(K.farewell(s,x),/take a clay entry token along/);
});
test('saves keep the shelf, and older careers begin with what is still fresh',()=>{
  const s=fresh();K.keep(s,f(s,'tavia'),'cup',f(s,'oren'));const t=C.open(C.pack(s));assert.deepEqual(t.fighters.tavia.keeps,s.fighters.tavia.keeps);assert.deepEqual(t.fighters.oren.keeps,[]);
  const o=JSON.parse(C.pack(fresh()));delete o.keeps;o.fighters.oren.moraleLog=[[1,'broken',-18],[1,'win',5]];const u=C.open(JSON.stringify(o));assert.deepEqual(u.fighters.oren.keeps,[[1,'broken',null]]);
  o.fighters.oren.keeps=[[1,'nonsense',null]];assert.throws(()=>C.open(JSON.stringify(o)));
});
