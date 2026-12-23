const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),M=require('../economy.js'),E=require('../engine.js'),P=require('../people.js'),R=require('../rankings-view.js');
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
  f.record.win=5;f.rating=3000;f.recent=[[s.week,C.rivals(s)[0].id,'win']];
  const html=R.render(s,view({tab:'yours'}));assert.equal(ids(html)[0],'cassian');assert.equal(ids(html).length,C.roster(s).length);assert.match(html,/rank-place">1</);
});
test('a school stands by its five best fighters, and empty places count as beginners',()=>{
  const s=fresh(),list=M.schoolRankings(s),elo=list.map(h=>M.schoolElo(s,h));
  assert.equal(list.length,17);assert(elo.every((x,i)=>!i||x<=elo[i-1]));
  const best=M.best(s,list[0]);assert(best.length<=M.TEAM&&best.every(f=>f.schoolId===list[0].id));
  while(C.roster(s).length>1)C.release(s,C.roster(s)[0].id);C.roster(s)[0].rating=1500;assert.equal(M.schoolElo(s,s.school),1100);
});
test('each match keeps how much Elo it moved, and older matches do without',()=>{
  const s=fresh();const before=new Map(Object.values(s.fighters).map(f=>[f.id,f.rating]));
  C.advance(s);const f=Object.values(s.fighters).find(f=>f.recent[0]?.[0]===s.week-1&&f.recent[0][2]==='win');
  assert(f.recent[0][5]>=0);assert.equal(before.get(f.id)+f.recent[0][5],f.rating);
  const V=require('../fighter-view.js');assert.match(V.career(s,f),/Elo \+\d/);
  f.recent=f.recent.map(r=>r.slice(0,5));assert(!/Elo [+−±]|undefined/.test(V.career(s,f)));
});
test('every page renders with names escaped',()=>{
  const s=fresh();C.roster(s)[0].name='<b>&';M.schoolRankings(s)[0].name='<b>&';
  for(const v of [{},{tab:'schools'},{tab:'yours'},{list:'gone'},{tab:'gone'}]){const html=R.render(s,view(v));assert(html.length>300);assert(!/<b>&|undefined|NaN/.test(html),JSON.stringify(v));}
});
