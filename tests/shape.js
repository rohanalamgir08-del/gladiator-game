/* Makes a fighter of exactly n overall, with a body and skills of n and just the class moves that make up for RATING.start.
   Where the scale runs slower, body and skills are higher. Used by the tests; not a test itself. */
const E=require('../engine');
module.exports=function shape(f,n){
  const {from,slope}=E.RATING;if(n>from)n=Math.min(99,Math.round(from+(n-from)/slope));
  for(const k of Object.keys(E.ATTRS))f.attrs={...f.attrs,[k]:n};
  f.turn=f.confidence=null;
  f.traits=(f.traits||[]).filter(t=>t!=='specialist');
  f.skills=Object.fromEntries(E.treesFor(f).map(k=>[k,n]));
  f.techniques=Object.fromEntries(E.TECHNIQUES[f.loadout].map(t=>[t.id,t===E.TECHNIQUES[f.loadout][0]?3:t.late?0:1]));
  return f;
};
