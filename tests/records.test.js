const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),C=require('../career');
const rng=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
const KEYS=Object.keys(E.CLASSES);
const plain=(id,loadout,attr,skill)=>({id,name:id,loadout,traits:[],techniques:{},attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,attr])),skills:Object.fromEntries([...E.UNIVERSAL,...E.CLASSES[loadout].skills].map(k=>[k,skill]))});
// Share of decided matches the first fighter wins, over every pairing of classes.
function wins(attr,skill,n=720){
  let won=0,decided=0;
  for(let i=0;i<n;i++){const m=E.run(E.createMatch(plain('a',KEYS[i%6],65+attr,65+skill),plain('b',KEYS[Math.floor(i/6)%6],65,65),rng(i*97+1)));if(m.winner!==null){decided++;won+=m.winner===0;}}
  return won/decided;
}
test('the better fighter wins, more surely the bigger the gap, and upsets stay possible',()=>{
  const [level,close,clear,wide]=[0,5,8,12].map(g=>wins(g,g));
  assert(level>.44&&level<.56,'level '+level);assert(close>.7&&close<.85,'5 better '+close);assert(clear>.82&&clear<.95,'8 better '+clear);assert(wide>.92,'12 better '+wide);
  assert(wins(12,0)>.8,'attributes alone');assert(wins(0,12)>.68,'skills alone');
});
test('stretching the difference between two fighters leaves the fighters themselves alone',()=>{
  const a=E.ROSTER[0],b=E.ROSTER[1],[x,y]=E.createMatch(a,b,rng(1)).sides;
  assert.deepEqual(x.fighter.attrs,a.attrs);assert.deepEqual(y.fighter.skills,b.skills);
  for(const k in a.attrs)assert.equal(x.sharp.attrs[k]+y.sharp.attrs[k],a.attrs[k]+b.attrs[k]);
});
test('a world has dominant fighters and clear journeymen, not only even records',()=>{
  const list=Object.values(C.fresh(1).fighters).filter(f=>P.bouts(f)>=15),share=f=>f.record.win/(f.record.win+f.record.loss),part=fn=>list.filter(f=>fn(share(f))).length/list.length;
  assert(part(x=>x>=.65)>.13,'winners '+part(x=>x>=.65));assert(part(x=>x<=.35)>.2,'losers '+part(x=>x<=.35));assert(part(x=>x>.45&&x<.55)<.22,'even '+part(x=>x>.45&&x<.55));
  assert(list.some(f=>f.record.win>=30&&share(f)>=.8),'somebody great');
});
