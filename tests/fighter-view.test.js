const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),E=require('../engine.js'),P=require('../people.js'),F=require('../fighter-view.js');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),all=s=>Object.values(s.fighters),others=s=>C.rivals(s).map(f=>f.id);

test('every fighter has a page without gaps, and names are escaped',()=>{
  const s=fresh();for(const f of all(s))f.name='<b>&'+f.id;
  for(const f of all(s)){const html=F.overview(s,f)+F.career(s,f);assert(html.includes('Fight history'));assert(!/<b>&|undefined|NaN|null/.test(html),f.id);}
});
test('nemesis, favourite opponent and fiercest rival are three different people',()=>{
  const s=fresh(),f=s.fighters.cassian,[a,b,c,d,e]=others(s);
  f.met={[a]:[0,3,0],[b]:[4,1,0],[c]:[2,2,1],[d]:[0,1,0],[e]:[1,0,0]};
  const r=F.rivals(f);assert.deepEqual([r.nemesis[0],r.prey[0],r.rival[0]],[a,b,c]);assert.deepEqual(r.scores.map(x=>x[0]),[d]);
  const html=F.career(s,f);for(const text of ['Nemesis','Favourite opponent','Fiercest rival','Unanswered losses'])assert(html.includes(text),text);
  f.met={[e]:[1,0,0]};assert(F.career(s,f).includes('No rivals yet'));
});
test('results count early endings in total and against each opponent',()=>{
  const s=fresh(),f=s.fighters.cassian,id=others(s)[0];
  P.applyResult(f,id,'win',1,2,['knockout',2]);P.applyResult(f,id,'loss',2,3,['umpire',1]);P.applyResult(f,id,'win',3,4,['split',3]);P.applyResult(f,id,'draw',4,5,['draw',3]);
  assert.deepEqual(f.met[id],[2,1,1,1,1]);assert.equal(P.meetings(f,id),4);assert.deepEqual(P.endings(f,'win'),[1,0,0,0,1]);assert.deepEqual(P.endings(f,'loss'),[0,1,0,0,0]);assert(P.endsKnown(f));
  assert.match(F.career(s,f),/1 of 2 wins came before the last bell/);
});
test('the world’s own past counts every ending',()=>{for(const f of all(WORLD))assert(P.endsKnown(f),f.name);});
test('a career from before endings were kept says how many matches it counted',()=>{
  const s=fresh(),old=all(s).find(f=>f.status==='active'&&f.record.win>25);delete old.ends;for(const m of Object.values(old.met))m.length=3;
  const f=s.fighters[old.id]=P.normalize(old);assert(!P.endsKnown(f));
  const html=F.career(s,f);assert.match(html,/Counted over \d+ match/);assert(!/losses, \d+ before/.test(html));
});
test('each match shows the record it led to, and the calendar fills in older ones',()=>{
  const s=fresh(),f=all(s).find(f=>f.status==='active'&&P.bouts(f)>10),list=F.fights(s,f),{win,loss,draw}=f.record;
  assert.equal(list[0].record,win+'–'+loss+(draw?'–'+draw:''));
  const own=s.fighters.cassian,id=others(s)[0];s.history=[{week:null,fighterId:'cassian',opponentId:id,fighter:own.name,opponent:'Old Foe',outcome:'loss',reason:'Decision'}];
  assert.equal(F.fights(s,own).length,own.recent.length+1);assert.match(F.career(s,own),/Before the records/);
  assert.equal(F.fights(s,s.fighters[id]).at(-1).result,'win');
});
test('the Elo line copes with any length and ends at the Elo of today',()=>{
  const s=fresh(),f=s.fighters.cassian;
  for(const elos of [[],[1500]]){Object.assign(f,{elos,rating:1500,peakElo:1500});assert(!F.career(s,f).includes('<svg class'));assert.match(F.career(s,f),/The line starts/);}
  Object.assign(f,{elos:[1500,1520,1490],rating:1488,peakElo:1520});assert.deepEqual(F.line(f),[1500,1520,1490,1488]);assert.match(F.career(s,f),/data-elos="1500,1520,1490,1488"/);
});
test('nobody from an older career has a peak Elo below their Elo',()=>{
  const s=fresh();delete s.elo;for(const f of all(s)){f.rating=1000;f.elos=[];delete f.peakElo;}
  const old=JSON.stringify(s),t=C.load({getItem:k=>k===C.SAVE?old:null});
  for(const f of all(t))assert(f.peakElo>=f.rating,f.id);assert.equal(t.fighters.cassian.peakElo,1500);
});
