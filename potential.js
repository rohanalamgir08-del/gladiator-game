/* Potential that moves: what a career does to how good a fighter can become, and the different ways fighters
   grow. The same rules for the player's fighters and every rival. Works on one fighter object at a time and uses no
   browser; only leap needs luck, which it is handed. The numbers were tuned in twelve simulated worlds of fifty years. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./spirit.js'));
  else root.Potential=factory(root.Arena,root.Spirit);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,Spirit){
  'use strict';
  const RULES={
    // What a point is worth by how far potential already is from where it began, up or down: [closer than, share].
    far:[[3,1],[6,.8],[9,.55],[12,.3],[Infinity,.1]],
    top:16,least:.1, // Within this many points of 100 gains also shrink, to no less than least.
    back:1.5,down:1.25, // How much gains count until a lost best is regained, and losses always.
    settled:31,      // The age from which it no longer moves; three years later for a late bloomer.
    young:1.4,old:.6,  // How much things count at 21 and at 30.
    match:1.1,       // What a result is worth, times how far it was from what the two overalls promised. Confidence takes the rest; see spirit.js.
    size:[.6,.8,1,1.2], // And times this, from the Pits to the Colosseum: there are more matches at the bottom, and each says less.
    slope:.16,       // How fast a gap in overall makes a result expected, as measured in simulated matches.
    even:3,          // A gap up to this is an even match when it comes to giving a reason.
    patience:8,idle:-.1, // Weeks a ready fighter can go without a match, and what each week after that costs.
    glad:.03,low:-.04, // Each week with high or low morale.
    lift:1.15,slowest:.75,fastest:1.5, // How much faster a fighter grows for every point gained, and slower for every point lost, and the limits of both.
    log:4,trend:.35  // How far towards the next point counts as a direction.
  };
  /* What a breakthrough adds: [potential below, least, most]. Now and then it changes a career: RARE has
     [potential below, chance, least, most], and favours those nobody was looking at. */
  const LEAPS=[[70,3,5],[80,2,4],[90,1,2],[Infinity,0,1]],RARE=[[75,.12,8,12],[85,.06,5,7]];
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
  const stylePace=f=>STYLES[style(f)].pace(f.age,(f.age+Math.floor(born(f)/20))%2===0);
  const pace=f=>stylePace(f)*lift(f)*Spirit.pace(f);

  /* ---- What moves potential ----
     Everything adds up in f.sway, by reason. A whole point either way moves potential and starts the count again. */
  const settled=f=>f.age>=RULES.settled+(late(f)?3:0);
  const weight=f=>RULES.old+(RULES.young-RULES.old)*Math.max(0,Math.min(1,(30-f.age)/9));
  const total=f=>Object.values(f.sway||{}).reduce((a,n)=>a+n,0);
  // It never falls below what has already been reached: that much is proven.
  const floor=f=>Math.round(E.settled(f));
  // The highest it has been. Kept in the save only once some of it is lost; see write.
  const best=f=>Math.max(f.born,f.potential,f.high||0);
  const far=points=>RULES.far.find(([closer])=>points<closer)[1];
  // How much of a push counts. Winning back what was lost is easier than passing a best.
  const upward=f=>f.potential<best(f)?RULES.back:far(f.potential-f.born)*Math.max(RULES.least,Math.min(1,(100-f.potential)/RULES.top));
  const downward=f=>RULES.down*far(f.born-f.potential);
  function write(f,week,by,why){
    if(by<0&&best(f)>f.born)f.high=best(f);
    f.potential+=by;f.turns.unshift([week,by,why]);f.turns.length=Math.min(RULES.log,f.turns.length);
  }
  // Adds one or more reasons, {reason: amount}. Returns the point it came to: 1, -1 or 0.
  function push(f,week,amounts){
    if(settled(f))return 0;
    const sway=f.sway??={};
    for(const [k,n] of Object.entries(amounts))if(n)sway[k]=Math.round(((sway[k]||0)+n*weight(f)*(n>0?upward(f):downward(f)))*1000)/1000||0; // Never −0, which a save would turn into 0.
    const sum=total(f),by=sum>=1?1:sum<=-1?-1:0;
    if(!by)return 0;
    const why=Object.entries(sway).sort((a,b)=>(b[1]-a[1])*by)[0][0];
    f.sway=null;
    if(by>0?f.potential>=99:f.potential<=floor(f))return 0;
    write(f,week,by,why);return by;
  }
  // A turning point moves potential at once. Returns by how much it really did.
  function move(f,week,by,why){
    if(!by||settled(f))return 0;
    const to=by>0?Math.max(f.potential,Math.min(99,f.potential+by)):Math.min(f.potential,Math.max(floor(f),f.potential+by));
    by=to-f.potential;if(by)write(f,week,by,why);return by;
  }
  // Points a breakthrough adds, by chance. rng gives numbers from 0 to 1.
  function leap(f,rng){
    const p=f.potential,rare=RARE.find(([below])=>p<below),within=(least,most)=>least+Math.floor(rng()*(most-least+1));
    if(rare&&rng()<rare[1])return within(rare[2],rare[3]);
    const [,least,most]=LEAPS.find(([below])=>p<below);return within(least,most);
  }
  // Call before the result is written into the career. gap: how much better the opponent was, in overall. stage: how big the match was, 0 to 3; see Circuits.stage.
  function afterMatch(f,result,gap,week,stage=2){
    const expected=1/(1+Math.exp(gap*RULES.slope)),n=RULES.match*RULES.size[stage]*({win:1,draw:.5,loss:0}[result]-expected),near=Math.abs(gap)<=RULES.even;
    const why=n>0?near?'won':gap>0?'upset':'beat':near?'lost':gap<0?'beaten':'fell';
    return push(f,week,{[why]:n});
  }
  // One week of life outside the arena. mood: 'good' or 'low' when the morale of a fighter of the player's is.
  function week(f,now,mood){
    return push(f,now,{idle:now-f.readyWeek>RULES.patience?RULES.idle:0,glad:mood==='good'?RULES.glad:0,low:mood==='low'?RULES.low:0});
  }
  // 1 when the next point is likely to be a gain, -1 when a loss, 0 when nothing much is happening.
  const trend=f=>{const n=settled(f)?0:total(f);return n>=RULES.trend?1:n<=-RULES.trend?-1:0;};
  return {RULES,LEAPS,RARE,REASONS,STYLES,style,stylePace,lift,pace,settled,push,move,best,leap,afterMatch,week,total,trend};
});
