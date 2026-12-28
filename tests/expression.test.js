const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),T=require('../temper'),X=require('../expression');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
// The same fighter with each temper: a temper follows from the name.
function named(f){const names={};f.traits=[];for(let i=0;Object.keys(names).length<T.KEYS.length;i++){f.name='Name'+i;names[T.of(f)]??=f.name;}return names;}
const foeOf=s=>Object.values(s.fighters).find(x=>x.schoolId!==s.school.id&&x.status==='active');
const lose=(s,f,g,how='decision')=>P.applyResult(f,g.id,'loss',s.week,s.week+1,[how,1]),win=(s,f,g)=>P.applyResult(f,g.id,'win',s.week,s.week+1,['decision',3]);

test('every temper has a face, and everything that can happen leads to one',()=>{
  assert.deepEqual(Object.keys(X.WAYS),T.KEYS);
  for(const way of Object.values(X.WAYS)){assert(way.day);for(const [what,key] of Object.entries(way)){assert(what==='day'||X.USUAL[what],what);assert(X.FACES[key],key);}}
  for(const key of Object.values(X.USUAL))assert(X.FACES[key],key);
  for(const [k,x] of Object.entries(X.FACES)){for(const l of x.looks)assert(X.LOOKS[l],l);assert(Math.abs(x.brow)<=1.9&&Math.abs(x.smile)<=1.7,k);}
  assert.equal(new Set(T.KEYS.map(k=>X.WAYS[k].day)).size,T.KEYS.length); // No two tempers look the same on an ordinary day.
});
test('on an ordinary day a face shows the temper, with and without a career around it',()=>{
  const s=fresh(),f=s.fighters.cassian,names=named(f);s.bookings=[];
  for(const k of T.KEYS){f.name=names[k];for(const save of[s,null]){const x=X.of(f,save);assert.equal(x.key,X.WAYS[k].day);assert.equal(x.why,'');}}
});
test('what is going on changes a face, each temper in its own way, and passes',()=>{
  const s=fresh(),f=s.fighters.cassian,g=foeOf(s),names=named(f),as=k=>{f.name=names[k];return X.of(f,s);};s.bookings=[];
  for(let i=0;i<X.RULES.run;i++)lose(s,f,g);
  assert.equal(as('humble').key,'discouraged');assert.equal(as('fiery').key,'frustrated');assert(as('humble').why.includes(String(X.RULES.run)));
  s.week+=X.RULES.lately+1;assert.equal(as('humble').why,'');
  win(s,f,g);win(s,f,g);win(s,f,g);assert.equal(as('proud').key,'sure');assert.equal(as('gentle').key,'kind');
  lose(s,f,g,'knockout');assert.equal(as('proud').key,'uneasy');s.week+=X.RULES.hurt+1;assert.equal(as('proud').why,'');
  f.morale=10;assert.equal(as('proud').key,'displeased');f.morale=60;
  f.turn=['slump',s.week+9,null];assert.equal(as('eager').key,'discouraged');f.turn=['prime',s.week+9,null];assert.equal(as('eager').key,'bright');
});
test('a rival ahead comes before a losing run, and a new title before both',()=>{
  const s=fresh(),f=s.fighters.cassian,g=foeOf(s);s.bookings=[];for(let i=0;i<3;i++)lose(s,f,g);
  s.bookings=[{id:'b',status:'booked',week:s.week+1,fighterId:f.id,opponentId:g.id}];
  const x=X.of(f,s);assert.equal(x.key,'focused');assert(x.why.includes(g.name));
  s.bookings[0].week=s.week+5;assert.notEqual(X.of(f,s).key,'focused');s.bookings[0].week=s.week+1;s.bookings[0].status='completed';assert.notEqual(X.of(f,s).key,'focused');
  f.marks=[['laurel',s.week-1,null]];assert.equal(X.cause(s,f)[0],'title');f.marks=[['laurel',s.week-X.RULES.title-1,null]];assert.notEqual(X.cause(s,f)[0],'title');
});
test('the retired look back on their career, and nothing is written down',()=>{
  const s=fresh(),f=s.fighters.cassian;f.status='retired';f.record={win:30,loss:10,draw:0};const before=JSON.stringify(s);
  assert.equal(X.of(f,s).key,'content');f.record={win:10,loss:30,draw:0};assert.equal(X.of(f,s).key,'wistful');f.record={win:30,loss:10,draw:0};assert.equal(JSON.stringify(s),before);
});
