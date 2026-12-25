const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../career.js'),F=require('../fame.js'),V=require('../fame-view.js'),Feast=require('../feast-view.js'),B=require('../titles.js'),H=require('../history.js'),M=require('../economy.js');
// The last week of the first year, and two of the school's who announced the end.
const quiet=s=>{for(const b of C.due(s))b.status='missed';if(C.cupTie(s))C.declineCup(s);};
const LAST=C.fresh(1);while(!C.yearEnds(LAST)){quiet(LAST);C.advance(LAST);}quiet(LAST);
const [star,plain]=C.roster(LAST).map(f=>f.id);
for(const id of [star,plain])LAST.fighters[id].retireWeek=25;
Object.assign(LAST.fighters[star].record,{win:88,loss:6});Object.assign(LAST.fighters[star],{bestStreak:14});LAST.fighters[plain].record.win=F.RULES.wins-1;LAST.school.treasury=5000;
const closed=()=>{const s=structuredClone(LAST);C.closeYear(s);return s;},bad=/undefined|NaN|null|\[object/;
const sound=html=>assert(!bad.test(html),html.match(/.{60}(undefined|NaN|null|\[object).{40}/)?.[0]);

test('a new world has a Hall of Fame of its past, voted in by three schools in four',()=>{
  const {names}=LAST.fame;assert(names.length>3);assert.equal(new Set(names.map(n=>n[0])).size,names.length);
  for(const [id,year,white,stones] of names){assert.equal(LAST.fighters[id].status,'retired');assert(white>=stones*F.RULES.share);assert(year>=F.left(LAST.fighters[id]));}
  // The same past gives the same names.
  const s=structuredClone(LAST);delete s.fame;F.settle(s);assert.deepEqual(s.fame.names.map(n=>n[0]),names.map(n=>n[0]));
});
test('a career from before the Hall of Fame opens with one',()=>{
  const s=structuredClone(LAST);delete s.fame;const now=C.open(C.pack(s));assert(now.fame.names.length);assert.deepEqual(now.fame.statues,[]);
});
test('a statue takes sixty wins, a title or a tournament, in a career that ended in the school',()=>{
  const s=closed();assert.equal(F.statueError(s,star),'');assert.match(F.statueError(s,plain),/60 wins/);
  assert.deepEqual(F.candidates(s).map(f=>f.id),[star]);
  const active=C.roster(s)[0];active.record.win=80;assert.match(F.statueError(s,active.id),/ended their career/);
  // A class champion needs no number of wins.
  s.titles[s.fighters[plain].loadout].reigns.push([plain,s.school.id,1,20,0,'retired']);assert.equal(F.statueError(s,plain),'');
});
test('money is the only limit on statues, gold is for Grand Champions, and nothing in a fight changes',()=>{
  const s=closed(),before=structuredClone(s.fighters),fans=s.school.fans,treasury=s.school.treasury;
  assert.match(F.statueError(s,star,'gold'),/Grand Champions/);
  C.raiseStatue(s,{id:star,stone:'bronze',pose:'win',line:0});
  assert.deepEqual(s.fighters,before);assert.equal(s.school.treasury,treasury-F.STONES.bronze.cost);assert.equal(s.school.fans,Math.min(100,fans+F.STONES.bronze.fans));
  assert.throws(()=>C.raiseStatue(s,{id:star,stone:'marble',pose:'win'}),/already/);
  // More than six, all in one year. Only the first of a year pleases the supporters.
  s.school.treasury=1e5;const pleased=s.school.fans,more=Object.values(s.fighters).filter(f=>f.status==='retired'&&f.id!==star).slice(0,9);
  for(const f of more){f.moves.at(-1).schoolId=s.school.id;f.record.win=62;}
  s.titles.grand.reigns.push([more[0].id,s.school.id,1,20,0,'retired']);C.raiseStatue(s,{id:more[0].id,stone:'gold',pose:'palm',line:0});
  for(const f of more.slice(1))C.raiseStatue(s,{id:f.id,stone:'marble',pose:'guard',line:0});
  assert.equal(s.fame.statues.length,10);assert.equal(s.school.fans,pleased);
  const again=C.open(C.pack(s));assert.deepEqual(again.fame,s.fame);sound(V.courtyard(again,V.start()));
  s.school.treasury=100;const next=Object.values(s.fighters).find(f=>f.status==='retired'&&!s.fame.statues.some(x=>x.id===f.id));next.moves.at(-1).schoolId=s.school.id;next.record.win=62;
  assert.match(F.statueError(s,next.id,'marble'),/treasury/);
});
test('a last match is for those who earned it, once a year, and leaves every record alone',()=>{
  const s=closed();assert.deepEqual(F.leaving(s).map(f=>f.id),[star]);
  const foes=F.foes(s,s.fighters[star]);assert(foes.length>=2);assert.equal(new Set(foes.map(x=>x.f.id)).size,foes.length);
  assert.throws(()=>C.lastMatch(s,plain,foes[0].f.id),/no last match/);assert.throws(()=>C.lastMatch(s,star,star),/Choose one/);
  const x=foes.find(k=>k.why!=='heir'),keep=structuredClone(s.fighters),treasury=s.school.treasury,last=C.lastMatch(s,star,x.f.id);
  assert(['win','loss','draw'].includes(last[1]));assert.deepEqual(s.fighters,keep);assert.equal(s.school.treasury,treasury+last[5]);assert(last[5]>0);
  assert.throws(()=>C.lastMatch(s,star,x.f.id),/no last match/);
  for(const result of ['win','loss','draw'])for(const line of V.beats(s,s.fighters[star],x.f,[x.f.id,result,last[2],last[3]]))sound(line.join());
  sound(V.lastMatch(s,s.fighters[star],null));assert.match(V.career(s,s.fighters[star]),/One last match/);
});
test('the vote counts one stone of every school, and a last match can win over a few',()=>{
  const s=closed();s.fame.ballot={year:1,ids:[star],bonus:{},mine:{[star]:true},white:null};
  const t=structuredClone(s),other=structuredClone(s);t.fame.ballot.bonus[star]=3;other.fame.ballot.mine[star]=false;
  const a=C.voteStones(s).white[star],b=C.voteStones(t).white[star],c=C.voteStones(other).white[star];
  assert.equal(b.length,a.length+3);assert(a.includes(s.school.id));assert(!c.includes(s.school.id));assert.equal(new Set(b).size,b.length);
  assert.equal(!!F.inHall(s,star),a.length>=F.needed(s));assert.throws(()=>C.voteStones(s),/nothing to vote/);
  sound(V.vote(s,true));assert.equal((V.vote(s,true).match(/<li /g)||[]).length,H.homes(s).length);
});
test('a vote nobody cast is counted as the new year begins, and those who get in are news',()=>{
  const s=closed(),id=Object.values(s.fighters).find(f=>f.status==='retired'&&!F.inHall(s,f.id)).id;s.fighters[id].record.win=400;
  s.fame.ballot={year:1,ids:[id],bonus:{},mine:{[id]:true},white:null};C.advance(s);
  assert(F.inHall(s,id));assert.equal(s.fame.ballot,null);assert(s.news.some(n=>JSON.stringify(n).includes('enters the Hall of Fame')));
});
test('every page can be shown, and the ceremony has a vote only when there are names',()=>{
  const s=closed();s.fame.ballot={year:1,ids:[star],bonus:{},mine:{[star]:true},white:null};
  const steps=Feast.steps(s);assert.equal(steps[steps.indexOf('vote')-1],'farewell');
  const farewell=Feast.page(s,{step:'farewell',steps}),asking=Feast.page(s,{step:'farewell',steps,picking:star});sound(farewell);sound(asking);
  for(const page of [farewell,Feast.page(s,{step:'vote',steps}),V.courtyard(s,{...V.start(),making:V.begin(s,star)})]){sound(page);assert.equal(page.match(/class="primary"/g).length,1);}
  assert.match(asking,/data-foe/);sound(V.hall(s,null));assert.match(V.hall(s,null),/Most victories/);sound(V.courtyard(s,V.start()));
  s.fame.ballot=null;assert(!Feast.steps(s).includes('vote'));
  for(const line of F.words(s,star))sound(line);
});
test('the records name the best ever and the closest still fighting',()=>{
  const list=F.records(LAST),wins=list.find(r=>r.name==='Most victories');
  assert.equal(wins.n,Math.max(...Object.values(LAST.fighters).map(f=>f.record.win)));assert(wins.chase[1]<=wins.n);
});
test('a save with a broken hall is refused',()=>{
  const s=structuredClone(LAST);s.fame.statues=[{id:'nobody',stone:'marble',pose:'guard'}];assert.throws(()=>C.open(C.pack(s)));
});
