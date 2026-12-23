/* Makes a fighter of exactly n overall, with a body and skills of n and just the class moves that make up for RATING.start.
   Used by the tests; not a test itself. */
const E=require('../engine');
module.exports=function shape(f,n){
  for(const k of Object.keys(E.ATTRS))f.attrs={...f.attrs,[k]:n};
  f.traits=(f.traits||[]).filter(t=>t!=='specialist');
  f.skills=Object.fromEntries(E.treesFor(f).map(k=>[k,n]));
  const attacks=E.TECHNIQUES[f.loadout].filter(t=>!t.defense);
  f.techniques=Object.fromEntries(E.TECHNIQUES[f.loadout].map(t=>[t.id,t===attacks[0]?3:1]));
  return f;
};
