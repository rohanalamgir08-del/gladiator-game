/* Makes a fighter of exactly n overall, with body and skills all at one height and just the first class moves. Used by the tests; not a test itself. */
const E=require('../engine');
module.exports=function shape(f,n){
  f.turn=f.confidence=null;
  f.traits=(f.traits||[]).filter(t=>t!=='specialist');
  f.techniques=Object.fromEntries(E.TECHNIQUES[f.loadout].map(t=>[t.id,t===E.TECHNIQUES[f.loadout][0]?3:t.late?0:1]));
  const at=v=>{f.attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,v]));f.skills=Object.fromEntries(E.treesFor(f).map(k=>[k,v]));return Math.abs(E.overall(f)-n);};
  let best=1;for(let v=1;v<=99;v++)if(at(v)<at(best))best=v;
  at(best);
  return f;
};
