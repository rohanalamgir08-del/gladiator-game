const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),W=require('../world'),D=require('../dilemmas'),Marks=require('../marks'),V=require('../fighter-view'),Belt=require('../titles');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),active=s=>Object.values(s.fighters).filter(f=>f.status==='active'),store=text=>{const x={[C.SAVE]:text};return {getItem:k=>x[k]??null,setItem:(k,v)=>{x[k]=v;}};};
const own=s=>s.fighters.cassian,rival=s=>active(s).find(f=>f.schoolId&&f.schoolId!==s.school.id);
const kinds=f=>f.marks.map(m=>m[0]),bout=(s,a,b,winner,method='split')=>W.settle(s,{winner,method,round:3,sides:[a,b].map(f=>({fighter:f,condition:80,stamina:80,stats:{landed:3}}))});
const clean=f=>Object.assign(f,{marks:[],recent:[],ends:Array(P.ENDS.length*2).fill(0),bestStreak:0,streak:0,life:[]});
test('the simulated past leaves every kind of mark, each once, with a story',()=>{
  const seen=new Set();
  for(const f of Object.values(WORLD.fighters)){
    for(const k of Object.keys(Marks.KINDS))assert(kinds(f).filter(x=>x===k).length<=(Marks.KINDS[k].most||1),k);
    for(const k of kinds(f))seen.add(k);
    const html=V.marks(WORLD,f);assert(!/undefined|NaN|null/.test(html),html);assert.equal(html==='',!f.marks.length);
  }
  for(const k of Object.keys(Marks.KINDS))assert(seen.has(k),k);
});
test('a third match stopped early leaves one scar',()=>{
  const s=fresh(),f=clean(own(s)),g=rival(s);
  for(let i=0;i<2;i++)bout(s,f,g,1,'umpire');assert.deepEqual(Marks.check(s,f),[]);
  bout(s,f,g,1,'umpire');assert.deepEqual(Marks.check(s,f),['scar']);assert.deepEqual(f.marks[0],['scar',s.week,g.id]);assert.deepEqual(Marks.check(s,f),[]);
  assert(V.marks(s,f).includes(g.id));
});
test('every kind of mark can be saved',()=>{
  assert.deepEqual(Object.keys(P.LETTERS).sort(),Object.keys(Marks.KINDS).sort());assert.equal(new Set(Object.values(P.LETTERS)).size,Object.keys(P.LETTERS).length);
});
test('losing on points leaves no scar, and the eighth knockout costs an eye',()=>{
  const s=fresh(),f=clean(own(s)),g=rival(s);
  for(let i=0;i<5;i++)bout(s,f,g,1);assert.deepEqual(Marks.check(s,f).filter(k=>k==='scar'||k==='patch'),[]);
  for(let i=0;i<Marks.RULES.patch;i++){assert(!kinds(f).includes('patch'));bout(s,f,g,1,'knockout');Marks.check(s,f);}
  assert(kinds(f).includes('patch'));assert.equal(f.marks.find(m=>m[0]==='patch')[2],g.id);
});
test('years of hard matches ruin one ear and then the other, and quick wins do not',()=>{
  const s=fresh(),f=clean(own(s)),g=rival(s),[one,two]=Marks.RULES.ears,ears=()=>kinds(f).filter(k=>k==='ears').length;
  for(let i=0;i<two;i++)bout(s,f,g,0,'knockout');Marks.check(s,f);assert.equal(ears(),0);
  for(let i=0;i<two;i++){bout(s,f,g,i%2);Marks.check(s,f);assert.equal(ears(),i+1<one?0:i+1<two?1:2,String(i));}
  assert.equal(f.marks.find(m=>m[0]==='ears')[2],g.id);
});
test('winning after a run of losses turns hair white, and ten wins in a row bring a ribbon',()=>{
  const s=fresh(),f=clean(own(s)),g=rival(s);
  for(let i=0;i<Marks.RULES.losses;i++)bout(s,f,g,1);Marks.check(s,f);assert(!kinds(f).includes('streak'));
  bout(s,f,g,0);Marks.check(s,f);assert(kinds(f).includes('streak'));
  for(let i=0;i<Marks.RULES.run-2;i++)bout(s,f,g,0);Marks.check(s,f);assert(!kinds(f).includes('ribbon'));bout(s,f,g,0);Marks.check(s,f);assert(kinds(f).includes('ribbon'));
});
test('the laurel goes with the title',()=>{
  const s=fresh(),k=Belt.KEYS.find(k=>s.titles[k].holder),f=s.fighters[s.titles[k].holder];
  Marks.check(s,f);assert(kinds(f).includes('laurel'));for(const x of Belt.KEYS)if(s.titles[x].holder===f.id)s.titles[x].holder=null;
  Marks.check(s,f);assert(!kinds(f).includes('laurel'));
});
test('marks never change what somebody can do',()=>{
  const s=fresh(),f=clean(own(s)),g=rival(s);for(let i=0;i<8;i++)bout(s,f,g,1,'knockout');
  const before=JSON.stringify([f.attrs,f.skills,f.morale,f.popularity,f.rating]);Marks.check(s,f);assert(f.marks.length);assert.equal(JSON.stringify([f.attrs,f.skills,f.morale,f.popularity,f.rating]),before);
});
test('no two active fighters share a nickname, and every nickname has a reason',()=>{
  const nicks=active(WORLD).filter(f=>f.nick).map(f=>f.nick);assert(nicks.length>20);assert.equal(new Set(nicks).size,nicks.length);
  const all=Object.values(Marks.NAMES);assert.equal(new Set(all.map(n=>n.name)).size,all.length);assert(all.every(n=>n.name&&n.why&&!/undefined/.test(n.why)));
});
test('the player chooses a nickname among three, once',()=>{
  const s=fresh(),f=own(s);s.dilemmas=D.start();for(const x of active(s))if(x.schoolId===s.school.id&&x!==f)x.nick='star';
  for(const x of active(s))if(x.schoolId===s.school.id&&x.vow)x.vow.asked=true;
  Object.assign(f,{nick:null,popularity:Marks.RULES.nick.fame});f.record.win=Marks.RULES.nick.wins;f.vow=null;
  s.dilemmas.now={kind:'name',fighterId:f.id,names:Marks.names(s,f)};const d=D.current(s);
  assert.equal(d.options.length,3);assert.equal(new Set(d.options.map(o=>o.label)).size,3);
  const fame=f.popularity;D.answer(s,1);assert(Marks.nick(f));assert(d.options[1].label.endsWith(Marks.nick(f)));assert(f.popularity>fame);assert(!Marks.famous(f));assert.match(V.nick(f),/nick/);
});
test('a career saved before marks gets them on loading, and keeps them after saving',()=>{
  const s=fresh();for(const f of Object.values(s.fighters)){f.marks=[];f.nick=null;}
  const io=store(JSON.stringify(s)),old=C.load(io);assert(active(old).some(f=>f.marks.length));
  C.persist(old,io);assert.deepEqual(C.load(io).fighters,old.fighters);
});
