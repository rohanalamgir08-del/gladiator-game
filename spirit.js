/* Confidence and turning points: how a fighter feels about fighting. Everybody has it, rivals too. Morale is about the school.
   Results move confidence at once, and it settles again by itself. Very low, it becomes a slump; very high, a breakthrough
   while young, golden years at the height of a career or a second wind late in one.
   fighter.confidence  0 to 100, or null while it is at rest (START), so that saves stay small
   fighter.turn        [kind, week it ends by, 'risk' after choosing to gamble, 1 once the player has been asked] or null
   Works on one fighter at a time; uses no randomness and no browser. Numbers were checked in simulated worlds. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./temper.js'));
  else root.Spirit=factory(root.Arena,root.Temper);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,Temper){
  'use strict';
  const START=E.CONFIDENCE.neutral;
  const RULES={
    swing:26,slope:.16,     // What a result is worth, times how far it was from what the two overalls promised, as in potential.js.
    size:[.6,.85,1,1.3],    // How much it counts from the Pits to the Colosseum. Tempers feel wins and losses more or less too; see temper.js.
    young:1.4,old:.6,       // How much it counts at 21 and at 30.
    run:3,streak:1.3,       // From this many alike in a row, each counts this much more.
    settle:.05,             // Part of the way back to START each week.
    grow:.35,               // How much faster than usual the most confident grow, and how much slower the least.
    slump:{at:10,weeks:20,most:2,late:-1,after:45}, // late: potential, when it had to pass by itself. after: the least confidence once it is over.
    break:{at:90,until:27,weeks:24,top:85,pace:2}, // What it adds to potential is luck; see leap in potential.js. From top on it adds little, so they grow at this pace instead.
    prime:{at:85,from:28,until:29,weeks:24,calm:.5}, // calm: how much losses count then.
    second:{at:80,from:30,weeks:24},
    rest:{weeks:6,after:35}, // Weeks away that end a slump, and the confidence somebody comes back with.
    risk:{gap:3,won:3,after:70,lost:-1,longer:6} // How much stronger the opponent of a gamble must be, and what it brings.
  };
  const TURNS={
    slump:{name:'In a slump',tone:'low',pace:.2,tells:'Fights '+-E.TURNING.slump+' overall below their best and hardly improves. Any win ends it.'},
    break:{name:'Breakthrough year',tone:'good',pace:1.5,tells:'Improves half as fast again.'},
    prime:{name:'Golden years',tone:'good',pace:1.5,tells:'Improves half as fast again, and losses shake them only half as much.'},
    second:{name:'Second wind',tone:'good',pace:1,tells:'Fights '+E.TURNING.second+' overall above their best, and does not fade.'}
  };
  const BANDS=[{from:80,name:'Fearless',tone:'good'},{from:60,name:'Sure',tone:'good'},{from:40,name:'Steady',tone:'even'},{from:20,name:'Doubting',tone:'low'},{from:0,name:'Shaken',tone:'low'}];
  const of=f=>f.confidence??START;
  const band=f=>BANDS.find(b=>of(f)>=b.from);
  function set(f,n){n=Math.round(Math.max(0,Math.min(100,n))*10)/10;f.confidence=Math.abs(n-START)<=1?null:n;}
  const turning=f=>f.turn?.[0]||null;
  const inSlump=f=>turning(f)==='slump';
  const had=(f,kind)=>f.life.filter(x=>x[1]===kind).length;
  // How much faster or slower a fighter grows now.
  const turnPace=f=>!f.turn?1:turning(f)==='break'&&f.potential>=RULES.break.top?RULES.break.pace:TURNS[f.turn[0]].pace;
  const pace=f=>(1+RULES.grow*(of(f)-START)/START)*turnPace(f);
  // What the turning point means, for the player.
  const tells=f=>turning(f)==='break'&&f.potential>=RULES.break.top?'Improves twice as fast.':TURNS[f.turn[0]].tells;
  // What a good enough win can still start at this age: a key of TURNS, or null.
  const ahead=f=>f.age<=RULES.break.until?had(f,'break')?null:'break':f.age<=RULES.prime.until?had(f,'prime')?null:'prime':had(f,'second')?null:'second';
  const weight=f=>RULES.old+(RULES.young-RULES.old)*Math.max(0,Math.min(1,(30-f.age)/9));
  /* What a moment comes to, for world.js to write down: {kind, potential, why}. kind: slump, break, prime, second, back (a slump
     that is over), or gamble (lost, and the slump goes on). */
  function endSlump(f,after=RULES.slump.after){f.turn=null;set(f,Math.max(of(f),after));}
  function begin(f,kind,week){f.turn=[kind,week+RULES[kind].weeks];return {kind,potential:0,why:kind};}
  // Call before the result is written into the career. gap: how much better the opponent was, in overall. stage: how big the match was, 0 to 3.
  function afterMatch(f,result,gap,week,stage=2){
    const d={win:1,draw:.5,loss:0}[result]-1/(1+Math.exp(gap*RULES.slope)),end=f.recent.findIndex(r=>r[2]!==result),run=(end<0?f.recent.length:end)+1>=RULES.run&&result!=='draw';
    set(f,of(f)+RULES.swing*d*weight(f)*(run?RULES.streak:1)*RULES.size[stage]*Temper.feels(f,result)*(d<0&&turning(f)==='prime'?RULES.prime.calm:1));
    if(inSlump(f)){
      // The gamble waits for an opponent who is stronger than this fighter at their best.
      const risk=f.turn[2]==='risk'&&gap+E.TURNING.slump>=RULES.risk.gap;
      if(result==='win'){endSlump(f,risk?RULES.risk.after:undefined);return risk?{kind:'back',potential:RULES.risk.won,why:'gamble'}:{kind:'back',potential:0};}
      if(risk&&result==='loss'){f.turn=['slump',f.turn[1]+RULES.risk.longer,null,1];return {kind:'gamble',potential:RULES.risk.lost,why:'gambleLost'};}
      return null;
    }
    if(f.turn)return null;
    const c=of(f);
    if(result==='loss'&&c<=RULES.slump.at&&had(f,'slump')<RULES.slump.most)return begin(f,'slump',week);
    if(result!=='win')return null;
    const next=ahead(f);return next&&c>=RULES[next].at?begin(f,next,week):null;
  }
  // One week outside the arena. Returns a moment, as above, or null.
  function week(f,now){
    if(f.confidence!==null)set(f,of(f)+(START-of(f))*RULES.settle);
    if(!f.turn||now<f.turn[1])return null;
    if(!inSlump(f)){f.turn=null;return null;}
    endSlump(f);return {kind:'back',potential:RULES.slump.late,why:'longSlump'};
  }
  // What the player can do about a slump, other than fight on.
  function rest(f,now){if(inSlump(f)){endSlump(f,RULES.rest.after);f.readyWeek=Math.max(f.readyWeek,now+RULES.rest.weeks);}}
  function gamble(f){if(inSlump(f))f.turn[2]='risk';}
  function asked(f){f.turn=[f.turn[0],f.turn[1],f.turn[2]??null,1];}
  return {asked,tells,turnPace,ahead,START,RULES,TURNS,BANDS,of,band,turning,inSlump,pace,afterMatch,week,rest,gamble,endSlump};
});
