const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),E=require('../engine.js'),P=require('../people.js'),W=require('../world.js'),M=require('../economy.js'),Belt=require('../titles.js'),Fame=require('../fame.js'),F=require('../fighter-view.js'),Hall=require('../fame-view.js');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);

test('how a fighter was on joining the player is kept, once, and shown next to the best they became',()=>{
  const s=fresh(),f=s.fighters[C.roster(s)[0].id];assert.deepEqual(f.signed,[E.overall(f),f.potential,f.peak]);
  assert(C.rivals(s).every(x=>!x.signed));
  const was=[...f.signed];f.potential+=9;f.peak=was[1]+6;C.release(s,f.id);C.join(s,f.id);assert.deepEqual(f.signed,was);
  const html=F.growth(s,f);assert(html.includes('On joining you'));assert(html.includes('Career peak'));assert(!/undefined|NaN|null/.test(html));
});
test('the greatest surprise is the one who went furthest past what they promised',()=>{
  const s=fresh(),[a,b]=C.roster(s).map(f=>s.fighters[f.id]);assert.equal(Fame.greatestSurprise(s),null);
  a.signed=[60,75,61];a.peak=80;b.signed=[60,70,61];b.peak=79;assert.equal(Fame.greatestSurprise(s).f,b);assert.equal(Fame.greatestSurprise(s).by,9);
});
test('good young fighters without a school settle for less instead of being sent home',()=>{
  const s=fresh(),f=C.rivals(s).filter(x=>x.age<28&&!Belt.reserved(s).has(x.id)).sort((a,b)=>E.overall(b)-E.overall(a))[0],g=s.fighters[f.id];
  assert(E.overall(g)>=W.RULES.stranded.overall);W.leave(s,g);
  for(let w=0;w<P.YEAR_WEEKS*2&&!g.schoolId;w++){C.advance(s);assert.equal(g.retireWeek,null);}
  assert(g.schoolId);assert(g.contract.wage<=M.wage(g)+20);
});
test('every class title match is over before the Grand Championship names its fighters',()=>{
  const R=Belt.RULES,last=R.second+Object.keys(E.CLASSES).length-1;assert(last<R.grandWeek-R.notice,last+' '+(R.grandWeek-R.notice));
  assert(R.first+Object.keys(E.CLASSES).length-1<R.second);
});
