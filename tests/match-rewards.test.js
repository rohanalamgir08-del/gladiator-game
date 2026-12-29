const test=require('node:test'),assert=require('node:assert/strict'),M=require('../economy'),Ring=require('../circuits'),E=require('../engine'),shape=require('./shape');
const fighter=(n)=>shape({loadout:'thraex',traits:[],rating:1500,potential:99},n);
const change=(n,other,winner,historical=false)=>{const a={reputation:50},b={reputation:50},f=fighter(n),g=fighter(other);M.shiftReputation(a,b,winner,[f,g],1,historical);assert(Math.abs(a.reputation+b.reputation-100)<1e-9);return a.reputation-50;};
test('a modest mismatch affects reputation even when both schools and fighters have the same Elo',()=>{
  const equal=change(80,80,0),easy=change(85,80,0),hard=change(80,85,0);
  assert(easy<equal*.6);assert(hard>equal*1.4);assert(change(85,80,1)<change(80,80,1));
  assert(Math.abs(change(80,85,1)+easy)<1e-9);
  assert(Math.abs(change(85,80,null)+change(80,85,null))<1e-9);
});
test('routine mismatches start paying less by five overall, and tournament and title purses stay intact',()=>{
 const a=fighter(85),g=fighter(80),event={circuit:1};assert(E.overall(a)>E.overall(g)+3);
 assert(M.worth(a,g)<.95);assert(M.worth(g,a)===1);
 for(const award of [{title:'thraex'},{tour:'provincial'},{cup:1}])assert.equal(Ring.worth({...event,...award},g,a),1);
});
test('an easy career in the Pits still earns XP and lower circuits still offer quicker recovery',()=>{
 const local={circuit:0},imperial={circuit:3};
 assert(Ring.xp(local,'win',-5)>0);assert(Ring.xp(local,'win',5)>Ring.xp(local,'win',-5));
 assert(Ring.level(local).rest[1]<Ring.level(imperial).rest[0]);
});
test('historical setup preserves the prior expectation curve, while ordinary career matches use the stronger curve',()=>{
 const a=85,b=80,delta=change(a,b,0,true);
 const legacy=.8*(1-((.7/(1+Math.exp(.127*(E.overall(fighter(b))-E.overall(fighter(a)))))+.3*.5)*.8+.5*.2));
 assert(Math.abs(delta-legacy)<1e-9);assert(change(a,b,0)<delta);
});
