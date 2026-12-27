const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),W=require('../world'),Life=require('../life'),V=require('../fighter-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),all=s=>Object.values(s.fighters),store=()=>{const x={};return {getItem:k=>x[k]??null,setItem:(k,v)=>{x[k]=v;}};};
const say=(s,f)=>Life.story(s,f,()=>'a school').map(x=>x.parts.map(p=>p.id?s.fighters[p.id].name:p).join(''));
// A finished match, without fighting it.
const bout=(s,a,b,winner,method='split')=>W.settle(s,{winner,method,round:3,sides:[a,b].map(f=>({fighter:f,condition:80,stamina:80,stats:{landed:3}}))});
test('the simulated past leaves stories, in order and never too long',()=>{
  assert(all(WORLD).some(f=>f.life.length>7));
  for(const f of all(WORLD)){assert(f.life.length<=Life.RULES.kept);const list=Life.story(WORLD,f,()=>'x');assert(list.every((x,i)=>!i||list[i-1].week<=x.week));for(const x of f.life)if(x[2])assert(WORLD.fighters[x[2]]);}
  for(const [key,list] of Object.entries(WORLD.feuds)){const [a,b]=key.split('|').map(id=>WORLD.fighters[id]);assert(a&&b);assert(list.length<=P.meetings(a,b.id)||!P.meetings(a,b.id));assert(list.every((x,i)=>!i||list[i-1][0]<=x[0]));}
});
test('a first win, a run, its end and a first stoppage are remembered',()=>{
  const s=fresh(),f=s.fighters.cassian,others=C.rivals(s).filter(g=>g.schoolId),b=others[0];
  for(let i=0;i<10;i++){s.week++;bout(s,f,others[i],0);}
  s.week++;bout(s,f,b,1,'knockout');const text=say(s,f).join(' ');
  assert.match(text,/Wins for the first time, against/);assert.match(text,/Has won 10 in a row/);assert(text.includes(b.name+' ends a run of 10 straight wins.'));assert(text.includes('Is stopped for the first time, by '+b.name));
  assert(say(s,b).some(x=>/Ends Cassian Vale’s run of 10/.test(x)));
});
test('from the third meeting on, every meeting of two is kept, the earlier ones too',()=>{
  const s=fresh(),f=s.fighters.cassian,g=C.rivals(s).find(g=>g.schoolId);
  s.week=1;bout(s,f,g,0);s.week=5;bout(s,g,f,0);assert.deepEqual(Life.meetings(s,f.id,g.id),[]);s.week=9;bout(s,f,g,null,'draw');s.week=12;bout(s,g,f,1);
  const list=Life.meetings(s,g.id,f.id),me=[f.id,g.id].sort().indexOf(f.id);assert.deepEqual(list.map(x=>x[0]),[1,5,9,12]);assert.deepEqual(list.map(x=>x[1]),[me,1-me,null,me]);
});
test('older careers open without stories and begin to write them',()=>{
  const s=fresh(),box=store();delete s.feuds;for(const f of all(s))delete f.life;C.persist(s,box);const old=C.load(box);
  assert(all(old).every(f=>Array.isArray(f.life)&&!f.life.length));for(let i=0;i<4;i++)C.advance(old);assert(all(old).some(f=>f.life.length));
  C.persist(old,box);assert.deepEqual(C.load(box),old);
});
test('the page tells the story and escapes names',()=>{
  const s=fresh();for(const f of all(s))f.name='<b>&'+f.id;
  for(const f of all(s).slice(0,200)){const html=V.voice(s,f)+V.life(s,f);assert(!/<b>&|undefined|NaN|null/.test(html));}
});
test('meetings take little room in a save and come back as they were',()=>{
  const s=fresh(),folded=Life.foldFeuds(s.feuds);assert(Object.values(folded).every(x=>typeof x==='string'));assert.deepEqual(Life.unfoldFeuds(folded),s.feuds);assert(JSON.stringify(folded).length<JSON.stringify(s.feuds).length*.55);
  const odd={'a|b':[[-3,null,'split-draw',3,0],[4,1,null,null,null]],'a|c':[[5,0,'something new',1,2]]};assert.deepEqual(Life.unfoldFeuds(Life.foldFeuds(odd)),odd);
});
test('somebody better who keeps losing to the same person has a nemesis, once',()=>{
  const s=C.fresh(4),[w,l]=C.rivals(s);w.life=[];l.life=[];w.met[l.id]=[2,0,0];l.met[w.id]=[0,2,0];
  assert.equal(Life.nemesis(s,w,l,8),0);l.met[w.id]=[0,3,0];assert.equal(Life.nemesis(s,w,l,1),0,'an equal is no nemesis');
  assert.equal(Life.nemesis(s,w,l,8),3);assert.equal(l.life.at(-1)[1],'nemesis');assert.equal(w.life.at(-1)[1],'bane');
  l.met[w.id]=[0,4,0];assert.equal(Life.nemesis(s,w,l,8),0);
  assert(Life.story(s,w,()=>'x').some(x=>x.parts.join('').includes('third time')));
});
