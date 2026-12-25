const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),M=require('../economy.js'),E=require('../engine.js'),P=require('../people.js'),R=require('../rankings-view.js'),B=require('../titles.js');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),view=x=>({...R.start(),...x});
const ids=html=>[...html.matchAll(/data-profile="([^"]+)"/g)].map(m=>m[1]);

test('the fighters page lists everybody by Elo, or one class or region',()=>{
  const s=fresh();
  assert.deepEqual(ids(R.render(s,view({shown:999}))),M.rankings(s).map(f=>f.id));
  assert.deepEqual(ids(R.render(s,view({list:'thraex',shown:999}))),M.rankings(s,f=>f.loadout==='thraex').map(f=>f.id));
  assert(ids(R.render(s,view({list:'Sareth'}))).every(id=>s.fighters[id].region==='Sareth'));
});
test('your own fighters are all shown, with what a place still needs',()=>{
  const s=fresh(),f=s.fighters.cassian;assert.match(R.render(s,view({tab:'yours'})),/5 more matches to be ranked/);
  f.record.win=5;f.rating=3500;f.recent=[[s.week,C.rivals(s)[0].id,'win']];
  const html=R.render(s,view({tab:'yours'}));assert.equal(ids(html)[0],'cassian');assert.equal(ids(html).length,C.roster(s).length);assert.match(html,/rank-place">1</);
});
test('a school stands by its five best fighters, and empty places count as beginners',()=>{
  const s=fresh(),list=M.schoolRankings(s),elo=list.map(h=>M.schoolElo(s,h));
  assert.equal(list.length,21);assert(elo.every((x,i)=>!i||x<=elo[i-1]));
  const best=M.best(s,list[0]);assert(best.length<=M.TEAM&&best.every(f=>f.schoolId===list[0].id));
  while(C.roster(s).length>1)C.release(s,C.roster(s)[0].id);C.roster(s)[0].rating=2000;assert.equal(M.schoolElo(s,s.school),1600);
});
test('each match keeps how much Elo it moved, and older matches do without',()=>{
  const s=fresh();const before=new Map(Object.values(s.fighters).map(f=>[f.id,f.rating]));
  C.advance(s);const f=Object.values(s.fighters).find(f=>f.recent[0]?.[0]===s.week-1&&f.recent[0][2]==='win');
  assert(f.recent[0][5]>=0);assert.equal(before.get(f.id)+f.recent[0][5],f.rating);
  const V=require('../fighter-view.js');assert.match(V.career(s,f),/Elo \+\d/);
  f.recent=f.recent.map(r=>r.slice(0,5));assert(!/Elo [+−±]|undefined/.test(V.career(s,f)));
});
test('champions stand near 2,200, contenders below them, and the best of all time near 2,600',()=>{
  const s=fresh(),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,ever=new Set(B.reigns(s,()=>true).map(r=>r.id));
  const champions=mean([...ever].map(id=>s.fighters[id].peakElo)),contenders=mean(M.rankings(s).slice(5,20).map(f=>f.rating)),best=Math.max(...Object.values(s.fighters).map(f=>f.peakElo));
  assert(champions>2050&&champions<2350,String(champions));assert(contenders>1700&&contenders<2050,String(contenders));assert(best>2450&&best<2900,String(best));
});
test('titles and tournaments add Elo, less for those who already stand high',()=>{
  const s=fresh(),gain=(rating,kind,top)=>{const f={...structuredClone(s.fighters.cassian),rating,peakElo:rating,recent:[]};M.honour(s,f,kind,top);assert.equal(f.peakElo,f.rating);return f.rating-rating;};
  assert(gain(1700,'title')>gain(2300,'title')&&gain(2300,'title')>0);assert(gain(1900,'title',true)>gain(1900,'title')&&gain(1900,'title')>gain(1900,'defense'));assert.equal(gain(2900,'title'),0);
});
test('Elo is kept over time with its peak, and thinned when a career ends',()=>{
  const s=fresh();for(const f of Object.values(s.fighters)){assert(f.peakElo>=Math.max(f.rating,...f.elos),f.name);if(f.status==='active')assert.equal(f.elos.length,P.bouts(f),f.name);else assert(f.elos.length<=24);}
  const f=C.rivals(s).find(f=>f.elos.length>30),last=f.elos.at(-1),first=f.elos[0];P.retire(f);assert.equal(f.elos.length,24);assert.equal(f.elos[0],first);assert.equal(f.elos.at(-1),last);
});
test('a career on the old scale is converted once: same order, prizes and wages, with a line for everybody',()=>{
  const old=fresh();delete old.elo;
  for(const f of Object.values(old.fighters)){f.rating=Math.round(1000+M.merit(f));delete f.elos;delete f.peakElo;}
  const order=M.rankings(old).map(f=>[f.id,f.rating]),load=x=>{const raw=JSON.stringify(x);return C.load({getItem:k=>k===C.SAVE?raw:null});},s=load(old);
  assert.deepEqual(M.rankings(s).map(f=>f.id),order.map(x=>x[0]));
  for(const [id,was] of order){const f=s.fighters[id];assert(Math.abs(M.prize(f)-Math.max(8,Math.min(45,18+(was-1000)/16)))<=.6,f.name);assert(f.elos.length&&f.elos.at(-1)===f.rating&&f.peakElo>=f.rating,f.name);}
  assert.deepEqual(load(s),s);C.advance(s);
});
test('every page renders with names escaped',()=>{
  const s=fresh();C.roster(s)[0].name='<b>&';M.schoolRankings(s)[0].name='<b>&';
  for(const v of [{},{tab:'schools'},{tab:'yours'},{list:'gone'},{tab:'gone'}]){const html=R.render(s,view(v));assert(html.length>300);assert(!/<b>&|undefined|NaN/.test(html),JSON.stringify(v));}
});
test('schools can be ordered by Elo or by reputation, and each row names its place in the other list',()=>{
  const s=fresh(),order=html=>[...html.matchAll(/data-rank-school="([^"]+)"/g)].map(m=>m[1]);
  const elo=R.render(s,view({tab:'schools'})),known=R.render(s,view({tab:'schools',by:'reputation'}));
  assert.deepEqual(order(elo),M.schoolRankings(s).map(h=>h.id));
  assert.equal(order(known).length,order(elo).length);assert.equal(order(known)[0],M.schoolRankings(s).sort((a,b)=>b.reputation-a.reputation)[0].id);
  assert.match(elo,/#\d+ in reputation/);assert.match(known,/#\d+ in Elo/);
});
