/* Potential that moves: what a career does to how good a fighter can become, and the different ways fighters
   grow. The same rules for the player's fighters and every rival. Works on one fighter object at a time,
   uses no randomness and no browser. Every number here is a first guess, checked in simulated worlds. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./spirit.js'));
  else root.Potential=factory(root.Arena,root.Spirit);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,Spirit){
  'use strict';
  const RULES={
    most:8,          // Points potential can end up above or below where it started.
    settled:31,      // The age from which it no longer moves; three years later for a late bloomer.
    young:1.4,old:.6,  // How much things count at 21 and at 30.
    match:.77,       // What a result is worth, times how far it was from what the two overalls promised. Confidence takes the rest; see spirit.js.
    slope:.2,        // How fast a gap in overall makes a result expected.
    even:3,          // A gap up to this is an even match when it comes to giving a reason.
    patience:8,idle:-.1, // Weeks a ready fighter can go without a match, and what each week after that costs.
    glad:.03,low:-.04, // Each week with high or low morale.
    lift:1.15,slowest:.75,fastest:1.5, // How much faster a fighter grows for every point gained, and slower for every point lost, and the limits of both.
    log:4,trend:.35  // How far towards the next point counts as a direction.
  };
  const REASONS={upset:'Beat stronger opponents',won:'Won even matches',beat:'Beat weaker opponents',beaten:'Lost to weaker opponents',lost:'Lost even matches',fell:'Lost to stronger opponents',streak:'A winning run',slump:'A losing run',break:'A breakthrough',gamble:'A gamble that paid off',gambleLost:'A gamble that failed',longSlump:'A slump that went on too long',idle:'Too long without a match',glad:'High morale',low:'Low morale'};

  /* ---- Ways to grow ---- */
  // pace: how much of the usual yearly growth, by age and by whether this is one of the good years.
  const STYLES={
    even:{name:'Steady growth',desc:'Improves a little less every year, like most.',pace:()=>1},
    early:{name:'Early riser',desc:'Improves fast until about 22, then slows down.',pace:age=>age<=22?1.6:.4},
    slow:{name:'Slow starter',desc:'Improves little until about 22, then faster than others.',pace:age=>age<=22?.4:1.7},
    leaps:{name:'Grows in leaps',desc:'Hardly improves for a year, then makes up for it in the next.',pace:(age,good)=>good?1.9:.1}
  };
  // Out of 20 fighters.
  const SHARE=[['even',9],['early',4],['slow',4],['leaps',3]];
  // Follows from the id, which never changes, so it needs no room in the save.
  function born(f){let n=2166136261;for(const c of 'growth:'+f.id)n=Math.imul(n^c.charCodeAt(0),16777619);n^=n>>>15;n=Math.imul(n,2246822507);return (n^(n>>>13))>>>0;}
  const late=f=>f.hiddenTraits.includes('late');
  function style(f){
    let n=born(f)%20;const key=SHARE.find(([,share])=>(n-=share)<0)[0];
    return key==='early'&&late(f)?'slow':key; // Nobody both blooms late and peaks early.
  }
  // A career on the rise carries a fighter along, and one that has stalled holds them back.
  const lift=f=>Math.max(RULES.slowest,Math.min(RULES.fastest,RULES.lift**(f.potential-f.born)));
  const pace=f=>STYLES[style(f)].pace(f.age,(f.age+Math.floor(born(f)/20))%2===0)*lift(f)*Spirit.pace(f);

  /* ---- What moves potential ----
     Everything adds up in f.sway, by reason. A whole point either way moves potential and starts the count again. */
  const settled=f=>f.age>=RULES.settled+(late(f)?3:0);
  const weight=f=>RULES.old+(RULES.young-RULES.old)*Math.max(0,Math.min(1,(30-f.age)/9));
  const total=f=>Object.values(f.sway||{}).reduce((a,n)=>a+n,0);
  const floor=f=>Math.max(f.born-RULES.most,Math.round(E.settled(f)));
  function write(f,week,by,why){f.potential+=by;f.turns.unshift([week,by,why]);f.turns.length=Math.min(RULES.log,f.turns.length);}
  // Adds one or more reasons, {reason: amount}. Returns the point it came to: 1, -1 or 0.
  function push(f,week,amounts){
    if(settled(f))return 0;
    const sway=f.sway??={};
    for(const [k,n] of Object.entries(amounts))if(n)sway[k]=Math.round(((sway[k]||0)+n*weight(f))*1000)/1000||0; // Never −0, which a save would turn into 0.
    const sum=total(f),by=sum>=1?1:sum<=-1?-1:0;
    if(!by)return 0;
    const why=Object.entries(sway).sort((a,b)=>(b[1]-a[1])*by)[0][0];
    f.sway=null;
    // It never falls below what has already been reached: that much is proven.
    if(by>0?f.potential>=Math.min(99,f.born+RULES.most):f.potential<=floor(f))return 0;
    write(f,week,by,why);return by;
  }
  // A turning point moves potential at once. Returns by how much it really did.
  function move(f,week,by,why){
    if(!by||settled(f))return 0;
    const to=by>0?Math.max(f.potential,Math.min(99,f.born+RULES.most,f.potential+by)):Math.min(f.potential,Math.max(floor(f),f.potential+by));
    by=to-f.potential;if(by)write(f,week,by,why);return by;
  }
  // Call before the result is written into the career. gap: how much better the opponent was, in overall.
  function afterMatch(f,result,gap,week){
    const expected=1/(1+Math.exp(gap*RULES.slope)),n=RULES.match*({win:1,draw:.5,loss:0}[result]-expected),near=Math.abs(gap)<=RULES.even;
    const why=n>0?near?'won':gap>0?'upset':'beat':near?'lost':gap<0?'beaten':'fell';
    return push(f,week,{[why]:n});
  }
  // One week of life outside the arena. mood: 'good' or 'low' when the morale of a fighter of the player's is.
  function week(f,now,mood){
    return push(f,now,{idle:now-f.readyWeek>RULES.patience?RULES.idle:0,glad:mood==='good'?RULES.glad:0,low:mood==='low'?RULES.low:0});
  }
  // 1 when the next point is likely to be a gain, -1 when a loss, 0 when nothing much is happening.
  const trend=f=>{const n=settled(f)?0:total(f);return n>=RULES.trend?1:n<=-RULES.trend?-1:0;};
  return {RULES,REASONS,STYLES,style,pace,settled,push,move,afterMatch,week,total,trend};
});
