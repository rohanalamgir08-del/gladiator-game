/* The development report: whether a fighter is growing, and the few things that matter most for it, in plain words.
   Every reason is one of the numbers grow in people.js really multiplies, so the report cannot say anything else than
   what happens. Changes nothing and uses no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./development.js'),require('./people.js'),require('./potential.js'),require('./spirit.js'));
  else root.Report=factory(root.Arena,root.Development,root.People,root.Potential,root.Spirit);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,T,P,Can,Spirit){
  'use strict';
  const RULES={
    usual:1.8,      // The yearly rate from 24 to 26, which a fighter's age is measured against.
    fast:3,slow:1,  // Points the attributes gain in a year; overall gains about half of that.
    counts:.12,     // How far from 1 something must push to be named.
    most:3,         // Reasons named at once.
    pushes:2,least:.1 // What moves potential: how many are named, and from how much.
  };
  const STYLE={
    early:up=>up?'Early riser, in the fast years':'Early riser, past the fast years',
    slow:up=>up?'Slow starter, now catching up':'Slow starter, better years to come',
    leaps:up=>up?'Grows in leaps: a good year':'Grows in leaps: a quiet year'
  };
  // Everything that makes a fighter grow faster (above 1) or slower: [how much, words]. Multiplied together and by usual it is P.speed.
  function parts(f){
    const late=P.rateFor(f)!==P.yearlyRate(f.age),age=P.rateFor(f)/RULES.usual,room=P.roomPace(f),style=Can.stylePace(f),lift=Can.lift(f),turn=Spirit.turnPace(f),nerve=Spirit.pace(f)/turn;
    return [
      [age,late?age>1?'Late bloomer, still growing like the young':'Age '+f.age+': growth slows, even for a late bloomer':age>1?'Young':'Age '+f.age+': growth slows for everybody'],
      [room,room>1?'Far from their potential':'Close to their potential'],
      [style,STYLE[Can.style(f)]?.(style>1)],
      [lift,lift>1?'Potential has risen since the start':'Potential has fallen since the start'],
      [turn,f.turn&&Spirit.TURNS[f.turn[0]].name],
      [nerve,nerve>1?'High confidence':'Low confidence']
    ];
  }
  // {name, tone, reasons: [{up, text}], tip}. tone: good, even or low.
  function growth(f){
    const speed=P.speed(f),say=(name,tone,reasons,tip='')=>({name,tone,reasons,tip});
    if(P.rateFor(f)<0)return speed?say('Fading','low',[{up:false,text:'Age '+f.age+': the body wears down'}],'Skills and techniques do not fade, and can make up for some of it.'):say('Holding off the years','good',[{up:true,text:Spirit.TURNS.second.name}]);
    if(!speed)return say('Fully grown','even',[{up:false,text:'At the limit of their potential'}],'They no longer improve by themselves. '+(E.settled(f)<T.bodyCap(f)?'XP can still raise attributes, but each point costs more and more.':'Skills and techniques can still raise overall.')+(Can.settled(f)?'':' Beating stronger opponents raises the limit.'));
    const weight=n=>Math.abs(Math.log(n)),reasons=parts(f).filter(([n,text])=>text&&weight(n)>=RULES.counts).sort((a,b)=>weight(b[0])-weight(a[0])).slice(0,RULES.most).map(([n,text])=>({up:n>1,text}));
    return speed>=RULES.fast?say('Growing fast','good',reasons):speed>=RULES.slow?say('Growing steadily','good',reasons,reasons.length?'':'An ordinary year: nothing stands out.'):say('Growing slowly','even',reasons);
  }
  // What is pushing potential the way it is heading, strongest first: keys of Can.REASONS. Nothing while it holds steady.
  const pushes=f=>Object.entries(f.sway||{}).filter(([,n])=>n*Can.trend(f)>=RULES.least).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,RULES.pushes).map(([k])=>k);
  return {RULES,parts,growth,pushes};
});
