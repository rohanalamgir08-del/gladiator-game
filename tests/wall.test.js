const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),W=require('../world'),Wall=require('../wall'),Temper=require('../temper'),Life=require('../life');
const WORLD=C.fresh(1),fresh=()=>{const s=structuredClone(WORLD);s.bookings=[];return s;},own=s=>s.fighters.cassian,rival=s=>C.rivals(s).find(g=>g.schoolId&&!own(s).met[g.id]);
const bout=(s,winner,method='split')=>{const a=own(s),b=s.foe;W.settle(s,{winner,method,round:2,sides:[a,b].map(f=>({fighter:f,condition:80,stamina:80,stats:{landed:3}}))});s.week++;};
const start=()=>{const s=fresh();Object.defineProperty(s,'foe',{value:rival(s)});return s;},on=(s,kind)=>Wall.news(s).filter(x=>x.kind===kind&&x.otherId===s.foe.id);
test('every temper has something to scratch, and it names the other one or nobody',()=>{
  assert.deepEqual(Object.keys(Wall.VOICES).sort(),Object.keys(Temper.TEMPERS).sort());
  for(const l of Object.values(Wall.VOICES)){assert.equal(l.length,3);assert(l.every(x=>x&&x.length<=60));}
});
test('two who hardly know each other are no news, rivals are',()=>{
  const s=start();bout(s,0);bout(s,1);assert.equal(on(s,'bill').length,0);bout(s,0,'knockout');
  const [bill]=on(s,'bill');assert.equal(bill.number,3);assert.deepEqual(bill.score,[2,1,0]);assert.match(bill.over,/round 2$/);
  const lines=on(s,'scrawl');assert.equal(lines.filter(x=>!x.struck).length,1);assert.equal(lines.find(x=>!x.struck).text,Wall.voice(s.foe,'lost',own(s)));
  assert.equal(lines.filter(x=>x.struck).length,1); // What the rival wrote after the match before.
});
test('a booked match of rivals gets a bill and a threat until it is fought',()=>{
  const s=start();bout(s,0);bout(s,1);bout(s,0);s.bookings.push({id:'x',status:'booked',week:s.week,fighterId:own(s).id,opponentId:s.foe.id});
  const [bill]=on(s,'bill');assert.equal(on(s,'bill').length,1);assert.equal(bill.number,4);assert.equal(bill.over,undefined);assert(on(s,'scrawl').some(x=>x.text===Wall.voice(s.foe,'before',own(s))));assert.equal(Wall.headline(s).kind,'bill');
});
test('meetings are told from either side, with the score after each',()=>{
  const s=start();for(const w of [0,1,0,null,0])bout(s,w,w===null?'draw':'split');
  const a=Wall.meetings(s,own(s),s.foe),b=Wall.meetings(s,s.foe,own(s));
  assert.deepEqual(a.map(m=>m.won),[true,false,true,null,true]);assert.deepEqual(b.map(m=>m.won),[false,true,false,null,false]);
  assert.deepEqual(a.map(m=>m.score),[[1,0,0],[1,1,0],[2,1,0],[2,1,1],[3,1,1]]);assert.deepEqual(a.map(m=>m.number),[1,2,3,4,5]);
});
test('a run near the record says how many are missing, and breaking it says so',()=>{
  const s=start(),f=own(s),most=Math.max(...Object.values(s.fighters).filter(x=>x!==f).map(x=>x.bestStreak)),run=()=>Wall.news(s).find(x=>x.kind==='run'&&x.fighterId===f.id);
  f.streak=most-1;let x=run();assert(x.close&&!x.broken);assert.equal(x.most,most);f.streak=f.bestStreak=most+1;x=run();assert(x.broken&&!x.close);
});
test('the wall is never empty, tells of the farewells, and changes nothing',()=>{
  const s=start(),before=JSON.stringify(s);assert(Wall.news(s).length>=1);assert.equal(JSON.stringify(s),before);
  const f=own(s);f.record.win=30;W.retire(s,f);assert(Wall.news(s).some(x=>x.kind==='farewell'&&x.fighterId===f.id));s.week+=Wall.RULES.kept;assert(!Wall.news(s).some(x=>x.kind==='farewell'&&x.fighterId===f.id));
});
test('counts in Roman',()=>{assert.deepEqual([1,4,9,15,40,99].map(Wall.roman),['I','IV','IX','XV','XL','XCIX']);});
