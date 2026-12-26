const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),Gate=require('../gate'),Lines=require('../gate-lines'),M=require('../economy'),Temper=require('../temper');
const WORLD=C.fresh(1),bad=/undefined|NaN|\bnull\b|\[object/;
// A career with one kind of visitor at the gate.
const CAL={full:()=>false,playing:()=>false,tidy(){},eligibility:()=>'',join(){}};
function visited(kind,n=0){
  const s=structuredClone(WORLD);s.week=20;s.seed+=n*7919;s.school.money=9000;s.gate=Gate.start();
  if(kind==='child'){s.week=60;for(const f of Object.values(s.fighters))if(f.status==='retired')Object.assign(f.moves.at(-1),{week:1,schoolId:s.school.id});} // Everybody who has retired was theirs.
  if(!Gate.bring(s,CAL,kind))return null;s.dilemmas.now={kind:s.gate.now?'gate':'gamble',week:s.week};return s;
}
const all=v=>[...v.knock,...v.hatch,...v.hello,...v.asks.flatMap(a=>a.slice(1)),...v.yes,...v.no];
test('every kind of visitor has a whole scene, in words and by people who are there',()=>{
  for(const kind of Gate.KINDS)for(let n=0;n<8;n++){
    const s=visited(kind,n);if(!s)continue;const before=JSON.stringify(s),v=Lines.script(s);
    assert.equal(v.kind,kind);assert(v.asks.length>=3&&v.yes.length&&v.no.length);
    for(const [who,text,mood,helm] of all(v)){
      if(helm!==undefined)assert(v.helm&&['up',''].includes(helm));
      assert(text&&!bad.test(text),kind+': '+text);assert(['','visitor','bato','one','two'].includes(who)||who==='other'&&v.other,kind+' '+who);
      if(mood)assert(['plain','hard','sad','glad','wary'].includes(mood));
    }
    assert(v.mates.length<=2&&!v.mates.includes(v.id));
    assert.deepEqual(Lines.script(s),v,'the same visit twice');assert.equal(JSON.stringify(s),before,'reading changes nothing');
  }
});
test('each kind really is tried',()=>{for(const kind of Gate.KINDS)assert([0,1,2,3,4,5,6,7].some(n=>visited(kind,n)),kind);});
test('every former life and every temper has its line',()=>{
  for(const list of Object.values(Gate.TRADES))for(const was of list)assert(Lines.BEFORE[was],was);
  for(const k of Temper.KEYS||Object.keys(Temper.TEMPERS))assert(Lines.WELCOME[k]?.length,k);
});
test('nobody gives away what is secret',()=>{
  for(const [kind,key] of [['stranger','real'],['secret','truth']])for(let n=0;n<8;n++){
    const s=visited(kind,n);if(!s)continue;const now=s.gate.now||s.gamble.now,said=JSON.stringify(Lines.script(s));now[key]=now[key]?0:1;assert.equal(JSON.stringify(Lines.script(s)),said);
  }
});
test('with nobody at home the porter does the talking, and without a knock there is no scene',()=>{
  const s=visited('captive');for(const f of M.own(s))f.schoolId=null;const v=Lines.script(s);assert.deepEqual(v.mates,[]);assert(!all(v).some(l=>['one','two'].includes(l[0])));
  assert.equal(Lines.script(WORLD),null);
});
