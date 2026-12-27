/* Match commentary: turns the engine's structured beats into readable lines.
   Has its own randomness, so wording never affects a result, and matches that
   nobody watches can skip it entirely. It remembers the match so far: the third counter in a row
   is told as the third, and why something worked is explained once or twice, not every time. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.Commentary=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const ANSWERS=E.Styles.ANSWERS;
  // How each attack looks, as noun phrases.
  const MOVES={
    swing:['a wild swing','a big swing with everything behind it','a hard, clumsy blow'],
    thrust:['a quick thrust','a stab at the ribs','a short stab past the shield'],
    slash:['a hard slash','a wide cut','a cut across the body'],
    lunge:['a full-length lunge','a long, driving thrust'],
    overhead:['an overhead strike','a huge downward blow'],
    feint:['a feint and a thrust','a false start and a stab','a thrust that began as a cut'],
    bash:['a shield bash','a shove with the shield rim','the flat of the shield'],
    check:['a body check','a full-weight charge behind the shield'],
    shortcut:['a short cut from behind the shield','a patient, level cut','a neat cut over the shield rim'],
    shove:['a shove with the tower shield','the full weight of the great shield','a hard push with the shield'],
    lowcut:['a low cut under the shield','a cut at the shins','a sweep at the legs'],
    cleave:['a heavy cleave over the shield','a slow, crushing swing'],
    ramming:['a full charge behind the tower shield','a shield ram'],
    jab:['a quick jab of the trident','a flicked trident thrust','a darting jab'],
    netcast:['a cast of the net','the wide, spinning net','a low throw of the net'],
    netlash:['a lash of the weighted net','a whip of the net at the face'],
    longthrust:['a long thrust of the trident','a full-length thrust'],
    harpoon:['a huge, two-handed thrust','the trident like a harpoon'],
    dragdown:['a net around the ankles','a hard pull on the net'],
    falsecast:['a false cast and a stab','a swing of the net that hides a thrust','a thrust from behind the net'],
    hookcut:['a hooked cut around the shield','a curling cut','a quick cut from the outside'],
    backhand:['a backhand slash','a cut on the way back','a hard, curved slash'],
    smallshield:['a punch with the small shield','the edge of the small shield'],
    overtop:['a heavy cut over the top','a high, hooking blow behind the shield'],
    hamstring:['a cut at the back of the leg','a low, hooking cut at the knee'],
    falseangle:['a cut that changes its angle','a feint high and a cut low','a switch of the wrist and a deep cut'],
    leftright:['a left-right pair of cuts','a quick one-two with both blades','a cut from each side'],
    crosscut:['a cross cut','both blades in one hard cut','two blades crossing'],
    hiltpunch:['a punch with the hilt','the butt of the blade'],
    scissor:['a scissor cut from both sides','two blades closing like shears'],
    spinning:['a spinning double swing','a full turn with both blades out'],
    onelies:['a feint from one blade and a cut from the other','a cut nobody was looking at'],
    spearthrust:['a long, probing thrust','a quick spear thrust','a thrust from the edge of range'],
    highthrust:['a high thrust over the shield','a hard thrust at the face'],
    roundpunch:['a punch with the round shield','the bronze rim of the shield'],
    fullstretch:['a thrust at full stretch','a full-length lunge behind the spear'],
    spearcast:['the spear itself, thrown with full force','a thrown spear'],
    shieldrush:['a rush behind the round shield','a charge, shield first'],
    lowhigh:['a feint low and a thrust high','a thrust that began at the feet']
  };
  const TALK={
    // {A} answers an attack of {B}.
    block:['{A} takes {m} on the guard.','{B} tries {m}. {A} turns it aside.','{A} shuts the door on {m}.','{m} from {B}, met squarely by {A}.','{A} sees {m} coming and blocks.','{B} offers {m}, and {A} has the answer.','A solid block from {A} stops {m}.'],
    step:['{B} tries {m}, but {A} is gone.','{B} throws {m} and finds only air.','{A} reads it early and steps clear of {m}.','{A} slips away from {m}.','{B} commits to {m}. {A} is no longer there.','{A} leans out of reach as {B} tries {m}.'],
    firm:['{A} lets {m} glance off the armor.','{A} does not give an inch for {m}.','{B} lands {m} on metal. {A} shrugs.','{A} leans into {m} and stays on their feet.'],
    counter:['{B} tries {m}, and {A} answers at once.','{A} waits for {m} and hits back.','{B} commits to {m}, and {A} was hoping for it.','{A} beats {B} to it, inside {m}.'],
    counters:['{B} comes again, and again {A} makes them pay.'],
    // {A} leads, and gets through an answer of {B}.
    pastblock:['{B} blocks, but {m} from {A} gets through.','{A} lands {m} past the guard.','{A} beats the guard with {m}.','{m} finds the gap beside the shield.'],
    paststep:['{B} moves away too late for {m}.','{A} catches {B} on the move with {m}.','{B} tries to slip away. {A} follows with {m}.'],
    pastfirm:['{B} stands firm, and {A} drives {m} home.','{A} finds a way through the armor with {m}.','{B} will not move, and takes {m} for it.'],
    pastcounter:['{B} tries to counter and walks into {m}.','{B} waits for an opening. {A} gives only {m}.','{A} is first: {m} lands before the counter.'],
    // Distance, and who starts.
    back:['{A} opens up the distance.','{A} backs off until {B} is far away.','{A} gives ground on purpose.'],
    inside:['{A} gets in close.','{A} closes the last gap. They are chest to chest.','{A} steps inside.'],
    middle:['{A} brings it to middle distance.','{A} finds the middle ground.'],
    hold:['{B} wants another distance, but {A} does not allow it.','{B} tries to change the distance. {A} moves along.','{A} keeps {B} exactly where they are.'],
    walk:['{A} cannot reach {B} from there, and walks in behind the guard.','{A} has to come closer first.'],
    retreat:['{A} has nothing for this distance, and steps back.'],
    whistle:['The crowd begins to whistle. Both know what that means.','Somebody in the upper rows shouts for their money back.'],
    ordered:['The umpire has seen enough, and points at {A}: fight.'],
    // What they learn, and what they do not.
    onto:['{A} has seen enough. {B} always {k}, and now {A} expects it.','{A} has worked out that {B} always {k}.'],
    reads:['{A} knows when {m} is coming now.','{m} again? {A} was waiting for it.'],
    rethink:['{A} stops, thinks, and tries it {d}.','This is not working, and {A} knows it. Now it is {d}.'],
    stuck:['{A} keeps trying the same thing. It keeps failing.','Another one goes wrong, and {A} changes nothing.','{A} only gets angrier.'],
    revenge:['{A} has been shown up, and wants it back. No order from the corner reaches them now.','That one was personal. {A} has eyes for nothing but {B}.'],
    rage:['{A} is hurt, and furious. All the care is gone.','{A} loses their head and swings at everything.'],
    cold:['{A} is hurt, and goes very quiet. {B} should worry.','Blood on the sand, and {A} has never looked calmer.'],
    guarded:['{A} has had enough of this, pulls back and closes the guard.','{A} stops taking risks.'],
    settles:['A bad spell for {A}. One deep breath, and it is gone.','{A} shakes it off as if nothing had happened.'],
    plays:['{A} raises an arm to the crowd in the middle of the fight. {B} has to watch.','{A} is enjoying this, and lets everybody see it.'],
    rushes:['{A} cannot stand the waiting any longer, and rushes in.','Waiting is not for {A}. In they go.'],
    spares:['{A} sees how badly {B} is hurt, and takes the weight off the next blows.','{A} could end it now, and does not want to do it cruelly.'],
    shame:['The crowd laughs, and that stings. {A} stops listening to the corner.'],
    fooled:['{B} falls for it, and the guard is wide open.'],
    opened:['The guard of {B} is knocked wide open.'],
    again:['That is the third time {m} fails. {B} has seen it before.'],
    favourite:['Once more {m}, and once more it lands. {B} has no answer to it.'],
    finally:['Finally! {A} gets through with {m}.'],
    // The whole match at a glance.
    upset:['The better known fighter is in trouble. The stands begin to sense an upset.'],
    class:['The difference shows. {A} looks a class better today.'],
    nothing:['{A} has not landed a single clean attack yet.'],
    both:['Both are breathing hard. The attacks come slower now.'],
    fresh:['{A} has almost no breath left. {B} has plenty.'],
    close:['Nobody in the stands could say who is winning this.'],
    light:['{A} clips {B} with {m}.','{m} from {A} just gets there.','{A} grazes {B} with {m}.','{B} takes the edge off {m}, but {A} still scores.'],
    solid:['{A} scores with {m}.','{m} from {A} finds its mark.','{A} beats the guard with {m}.','Clean work from {A}: {m}.','{B} is a step late, and {A} lands {m}.','{A} gets through with {m}.','{A} picks the moment and lands {m}.','{m}, and {A} scores.'],
    heavy:['{A} lands {m}, and {B} staggers!','What a blow! {A} connects with {m}.','{m} from {A} rocks {B}!','{B} is driven back by {m}!','The crowd roars as {A} lands {m}!','{A} catches {B} flush with {m}!'],
    rest:['{A} backs off to breathe.','{A} takes a moment to recover.','{A} gives ground and gathers strength.','{A} slows the pace and resets.','{A} circles out, breathing hard.'],
    spar:['{A} has been training against somebody who fights just like {B}.','{B} moves, and {A} has seen it all week in the training yard.'],
    // Before the first blow, when there is something to say about how well they know each other.
    haunted:['{A} has beaten {B} {n} times, and {B} has been awake all night thinking about it.','{A} again. {B} has lost to {A} {n} times.'],
    level:['They have met before, and it stands at {n}. Each knows what the other likes to do.','{n} between them so far. No secrets are left.'],
    riddle:['Everybody has seen {B} fight. Hardly anybody has seen {A}, and that could be a problem for {B}.','{A} has watched {B} for years. {B} knows next to nothing about {A}.'],
    lull:['Neither will commit. The crowd grows restless.','They circle each other, both waiting.','Shields up, eyes locked. Nobody moves first.','A step left, a step right. No attack.'],
    knockdown:['{B} goes down!','{B} is off the feet and on the sand!','Down goes {B}!'],
    late:['Less than a minute left!','The last minute of the match.'],
    horn:['The horn sounds to end round {n}.','That is the horn. Round {n} is over.','Round {n} ends.'],
    nod:['{E} nods along with {A}.','{E} leans forward to watch {A}.','{E} seems taken with {A}.'],
    still:['{E} gives nothing away.','{E} sits quite still.','{E} looks from one to the other.'],
    cheer:['The crowd is with {A}.','The stands chant for {A}.','The crowd calls out for {A}.'],
    torn:['The stands are divided.','The crowd cannot agree.','Half the stands shout for each of them.'],
    begin:['Round {n} begins.','They come out for round {n}.','The horn again: round {n}.'],
    fresher:['{A} looks the fresher of the two.','{A} has recovered better.'],
    trailing:['{E} favours {B}. {A} has to chase this last round.','{A}’s corner calls for everything: {E} is leaning towards {B}.'],
    open:['It is all still to fight for.','{E} has yet to be won over.'],
    tired:['{A} is beginning to tire.','{A} looks heavy-footed now.','The pace is catching up with {A}.'],
    empty:['{A} is running on empty.','{A} can barely lift the guard.'],
    calm:['{A} is tired, but the breathing stays even.','{A} has been here before and does not panic.'],
    half:['{B} is feeling this now, down to half condition.','Half of {B}’s condition is gone.'],
    critical:['{B} is in real trouble!','{B} is hanging on!','One more good score could finish {B}.'],
    lead:['{A} edges in front.','{A} takes over the lead.','The advantage passes to {A}.'],
    comeback:['{A} has turned this around!','What a recovery! {A} now leads.'],
    surge:['{A} has all the momentum.','Everything is going {A}’s way.','{A} is in full flow.'],
    streak:['That is {n} scores in a row for {A}.','{A} makes it {n} without reply.'],
    spent:['{B} can’t continue. {A} wins!','{B} has nothing left. Victory for {A}!'],
    knockout:['{B} does not get up in time. {A} wins!','The umpire looks at {B} and waves it off. {A} wins by knockout!'],
    umpire:['The umpire steps in and stops it. {A} wins!','That’s enough! The umpire waves it off, and {A} wins.'],
    yield:['{B} raises a finger to yield. {A} wins!','{B} will not come out again. {A} wins!'],
    rise:['The final horn! {E} rises, and the arena falls silent.','Time! {E} stands with the palm branch, and lets them wait.','The final horn! {E} steps forward, palm branch in hand.'],
    palm:['{E} holds out the palm to {A}!','The palm goes to {A}!','{E} calls {A} forward to take the palm!'],
    agrees:['The whole arena roars.','The crowd is on its feet.'],
    divided:['Most of the crowd cheers.','Cheers, and a few whistles.'],
    disagrees:['Whistles from the stands: the crowd saw it the other way.','Half the arena boos.'],
    decides:['The crowd has had its way.'],
    draw:['{E} lowers the palm. Neither stood above the other. A draw!','{E} sends both away with honour. The match is a draw!']
  };
  // What the editor names as the reason. See verdict in engine.js; none means that the crowd was asked.
  const REASONS={
    pressure:'{A} struck the harder blows',knockdowns:'{A} put {B} on the sand',landed:'{A} kept finding the openings',blocks:'little got past the guard of {A}',steps:'{B} kept hitting the air where {A} had been',stands:'{A} would not give an inch',
    counters:'{A} made {B} pay for every attack',attempts:'{A} never stopped attacking',none:'too close to call, so the crowd chose {A}'
  };
  // Why an answer worked or did not, in the order of ANSWERS: told the first two times in a visit.
  const LESSONS={score:['It is hard to block.','It reaches people who step away.','It goes straight through armor.','It leaves no opening to counter.'],fail:['It is easy to block.','Too narrow to catch somebody who moves.','Too light to hurt somebody who stands firm.','A slow attack leaves them open.']};
  const TAUGHT=2,taught={};
  const HABIT={block:'blocks',step:'steps away',firm:'stands firm',counter:'counters'},FROM=['from farther away','at middle distance','up close'];
  /* What a move looks like when it works. says picks a line when a move can do more than one thing. */
  const WORKED={
    riposte:['{A} blocks and answers at once!','Straight back from {A}, before {B} can recover!','{B} is still leaning in when {A} strikes back!'],
    perfect:['A perfect counter! {A} turns the whole match around!','{A} was waiting for exactly that. A perfect counter!'],
    'perfect:floors':['{B} goes down from the counter!'],
    deflect:['{A} turns a heavy blow aside at the last moment!'],
    pin:['{A} traps the blade against the shield. {B} is stuck!','{A} pins the weapon, and {B} cannot pull free!'],
    deceptive:['{B} is completely fooled and freezes.'],
    double:['And a second cut from {A}!','{A} lets the blade flow into another cut!'],
    relentless:['{A} does not stop! Cut after cut after cut!','A whole storm of cuts from {A}!'],
    breaker:['With the guard open, {A} puts everything into it!'],
    wind:['{A} breathes deep in the break and looks fresh again.','A drink, a deep breath, and {A} stands straight again.'],
    rise:['{A} is back up at once!','{A} rolls clear and stands!'],
    'overhead:breaks':['Blocked, but the guard of {B} is broken!'],
    'bash:breaks':['The guard of {B} is broken!'],
    'feint:breaks':['The shield of {B} is far out of place!'],
    'check:pounces':['{A} strikes again while {B} is down!'],
    'shove:breaks':['The great shield knocks the guard of {B} wide open!'],
    'cleave:breaks':['Blocked, but the arm of {B} drops. The guard is broken!'],
    'ramming:pounces':['{A} steps over {B} and strikes again!'],
    wideopen:['The way is open, and {A} throws everything through it!'],
    towerwall:['The great shield swallows a blow that should have landed!'],
    shortanswer:['A blow on the shield, and a short, sharp answer from {A}!','{A} answers from behind the shield!'],
    shutdoor:['{A} traps the arm behind the shield. {B} is stuck!','The door shuts, and the arm of {B} is on the wrong side!'],
    laststand:['That should have been the end, but {A} is still standing!','{A} refuses to fall! The arena cannot believe it!'],
    slowmarch:['{A} takes the blow, takes a step, and hits back hard.'],
    rooted:['{A} should be on the sand, but stays standing!','{A} bends, and does not fall!'],
    waitforit:['{A} has waited for exactly this moment.'],
    letitring:['The armor of {A} rings like a bell, and holds.'],
    'netcast:nets':['{B} is caught in the net!','The net closes around {B}!'],
    'netlash:breaks':['The net pulls the guard of {B} down!'],
    'harpoon:breaks':['Blocked, but the force of it breaks the guard of {B}!'],
    'dragdown:pounces':['{A} stabs down at {B}, still tangled on the sand!'],
    'falsecast:breaks':['{B} reaches for a net that never came. The guard is wide open!'],
    haulthem:['{A} hauls in the catch and strikes!'],
    outofreach:['{A} was never where {B} was aiming.'],
    stepsting:['{A} steps aside and stings back!','{B} misses, and the trident is already there!'],
    emptynet:['{B} flinches at nothing and freezes.'],
    catchblade:['The blade is caught between the prongs. {B} cannot pull it free!','{A} catches the weapon with the trident and twists!'],
    freshlegs:['{A} comes out for the round on fresh legs.'],
    keepdistance:['{A} keeps {B} at the far end of the trident.','{B} cannot get near {A}.'],
    'smallshield:breaks':['The guard of {B} is knocked aside!'],
    'overtop:breaks':['Blocked, but the hook drags the guard of {B} down!'],
    'hamstring:pounces':['{A} strikes again before {B} can get up!'],
    'falseangle:breaks':['{B} is guarding the wrong side!'],
    glance:['The small shield turns a heavy blow into nothing!'],
    blindside:['{B} never saw it, and stands frozen.'],
    openvein:['{B} is bleeding!','The curved blade has opened a wound. {B} is bleeding!'],
    'openvein:bleeds':['The wound of {B} keeps bleeding.','{B} leaves red drops on the sand.','{B} is still losing blood.'],
    salt:['{A} goes straight for the open wound!'],
    quickreturn:['{A} blocks and cuts back at once!','Block, cut! {A} is quicker!'],
    slipcut:['{A} slips aside and leaves a cut behind!','{B} misses, and the curved blade does not!'],
    faststrike:['{A} wants the first blood, and goes hard from the start.'],
    'hiltpunch:breaks':['The guard of {B} is beaten open!'],
    'scissor:breaks':['Blocked, but two blades are too much for one guard. It is broken!'],
    'onelies:breaks':['{B} followed the wrong blade. The guard is wide open!'],
    gathering:['{A} hits harder with every cut!'],
    thirdcut:['And a third cut from {A}!','{B} counts two, but {A} cuts a third time!'],
    tempest:['{A} lets go! Blades from everywhere!','It is raining blades on {B}!'],
    bladecatch:['{A} catches the weapon between both blades and twists. {B} is stuck!','Crossed blades close on the weapon of {B}!'],
    otherhand:['One blade stops it, and {A} answers with the other!','{A} blocks left and cuts right!'],
    mirrorcut:['{A} gives it back exactly as it came, only harder!','A mirror cut! {A} turns the whole match around!'],
    'mirrorcut:floors':['{B} goes down from the answer!'],
    stepinside:['{A} steps inside the swing and cuts!','{B} misses, and {A} is already too close!'],
    bloodup:['{A} is hurt, and more dangerous than before.'],
    'roundpunch:breaks':['The round shield knocks the guard of {B} open!'],
    'spearcast:breaks':['The spear sticks in the guard of {B} and drags it down!'],
    'shieldrush:pounces':['{A} runs {B} over and strikes again!'],
    'lowhigh:breaks':['{B} is guarding the feet. Everything else is open!'],
    roundwall:['A heavy blow slides off the round shield!'],
    dagger:['{B} gets past the spear and meets the dagger!','A block, and the dagger is out! {A} strikes back!'],
    betweenplates:['The dagger finds the gap! {A} turns the whole match around!','Right between the plates! What an answer from {A}!'],
    'betweenplates:floors':['{B} goes down from the dagger!'],
    atbay:['{A} holds {B} at the point of the spear.','{B} cannot get past the spear.'],
    behindpoint:['{A} is first again, with full weight behind the point.'],
    longbreath:['{A} breathes slowly in the break and looks fresh again.'],
    stepback:['One step back from {A}, and {B} hits only air.']
  };
  // First names, unless both have the same one.
  function names(match){const full=match.sides.map(s=>s.fighter.name),first=full.map(n=>n.split(' ')[0]);return first[0]===first[1]?full:first;}
  // Why the editor chose the winner, as part of a sentence, or '' if nobody had to choose.
  function reason(match){
    const v=E.verdict(match),short=names(match);
    return v?REASONS[v.why||'none'].replace(/\{(\w)\}/g,(_,k)=>short[k==='A'?match.winner:1-match.winner]):'';
  }
  // editor: the name of whoever hosts these games and gives the verdict.
  function create(match,rng=Math.random,editor='the editor'){
    const people=match.sides.map(s=>s.fighter),short=names(match);
    const bags={},said=new Set();
    let before=match.sides.map(()=>({stamina:100,condition:100,momentum:50})),leader=null,low=[0,0],streak={who:null,n:0},dist=0,lately=0;
    // tried: how each move has gone, [tries, hits]. failed: answered attacks in a row. countered and landed: over the whole match.
    const tried=[{},{}],failed=[0,0],countered=[0,0],landed=[0,0];
    // Deals each list out in random order, so a line returns only after the rest
    // have been used, and never twice in a row.
    function pick(key,list){
      const bag=bags[key]??={left:[],last:null};
      if(!bag.left.length)bag.left=list.map((_,i)=>i).filter(i=>list.length===1||i!==bag.last);
      bag.last=bag.left.splice(Math.floor(rng()*bag.left.length),1)[0];
      return list[bag.last];
    }
    function fill(text,a,values={}){
      return text.replace(/\{(\w+)\}/g,(_,k)=>k==='A'?short[a]:k==='B'?short[1-a]:k==='E'?editor:values[k])
        .replace(/(^|[.!?] )([a-z])/g,(_,lead,ch)=>lead+ch.toUpperCase());
    }
    const say=(key,a,values)=>fill(pick(key,TALK[key]),a,values);
    const named=(a,id)=>E.TRAITS[id]?.name||E.techniqueName(people[a],id),signed=(a,id)=>people[a].signature?.move===id?people[a].signature.name:'';
    // A mastered move at work, or a signature, is announced by name.
    const announce=(line,a,id,top)=>{const own=signed(a,id);if(own)line.sign=own;else if(top)line.star=named(a,id);if(own||top)line.detail=line.detail.replace(named(a,id)+' · ','');return line;};
    const once=key=>!said.has(key)&&!!said.add(key);
    // Returns lines of {text, detail, tone, loss}. Tones, from quiet to loud: plain (miss, block,
    // rest), score (clean hit), hurt (significant strike), down (knockdown), end (decision), finish
    // (early win). edge names a technique at work, story and bell describe the match itself.
    // A match that lasts the distance ends in three lines: the editor rises, gives the palm, and says why.
    // loss is {fighter, amount}: condition this line has just cost somebody.
    // act is {type, fighter}: what to show in the arena.
    // What follows straight from a strike joins its line.
    function narrate(event){
      const lines=[],add=(text,tone='plain',detail='',loss=null)=>{const line={text,tone,detail,loss,dist};lines.push(line);return line;};
      const strike=(b,text,tone,name='')=>{add(text,tone,(name?name+(b.amount?' · ':''):'')+(b.amount?dmg(b.fighter,b.amount):''),b.amount?{fighter:1-b.fighter,amount:b.amount}:null).move=b.technique;};
      const now=event.meters,dmg=(a,n)=>short[1-a]+' −'+n+' condition';
      if(event.gains){
        opening(event,add);
        before=before.map((x,i)=>({...x,stamina:x.stamina+event.gains[i]}));
      }
      for(const b of event.beats){
        const said=lines.length,a=b.fighter,name=b.technique?named(a,b.technique):'';
        const move=MOVES[b.technique]?pick('move-'+b.technique,MOVES[b.technique]):'';
        if(b.to!==undefined)dist=b.to;
        if(b.type==='score'||b.type in HABIT)exchange(b,move,name,strike,add,dmg,lines);
        else if(b.type==='technique'){
          const key=b.technique+(b.says?':'+b.says:''),loss=b.amount?{fighter:1-a,amount:b.amount}:null;
          const line=add(fill(pick('worked-'+key,WORKED[key]),a),b.says==='floors'?'down':b.says==='bleeds'?'score':b.amount?'hurt':'edge',name+(loss?' · '+dmg(a,b.amount):b.gain?' · +'+b.gain+' condition':''),loss);
          announce(line,a,b.technique,b.top);
        }
        else if(b.type==='knockdown'){
          // Joins the line of the blow that caused it.
          const hit=lines[lines.length-1],amount=(hit?.loss?.fighter===1-a?hit.loss.amount:0)+b.amount,fell=say('knockdown',a);
          if(hit?.loss?.fighter===1-a)lines[lines.length-1]={...hit,text:hit.text+' '+fell,tone:'down',detail:(hit.star||hit.sign||!hit.move?'':named(a,hit.move)+' · ')+dmg(a,amount),loss:{fighter:1-a,amount}};
          else add(fell,'down',dmg(a,amount),{fighter:1-a,amount});
        }
        else if(b.type==='move')add(say(b.to===0?'back':b.to===2?'inside':'middle',a));
        else if(b.type==='walk')add(say(b.by>0?'walk':'retreat',a));
        else if(b.type==='hold')add(say('hold',a));
        else if(b.type==='circle')add(say('lull',0),'guard');
        else if(b.type==='whistle')add(say('whistle',0),'story');
        else if(b.type==='umpire')add(say('ordered',a),'story');
        else if(b.type==='rest')add(say('rest',a),'guard');
        else if(b.type==='open')add(say(b.feint?'fooled':'opened',a),'edge');
        else if(b.type==='onto')add(say('onto',a,{k:HABIT[b.answer]}),'edge');
        else if(b.type==='reads')add(say('reads',a,{m:move}),'edge');
        else if(b.type==='rethink')add(say('rethink',a,{d:FROM[b.to]}),'edge');
        else if(b.type==='stuck'){if(once('stuck'+a+event.round))add(say('stuck',a),'story');}
        else if(b.type==='character')add(say(b.key,a),'story');
        else if(b.type==='shame'){if(once('shame'+a))add(say('shame',a),'story');}
        for(const line of lines.slice(said))line.dist=dist;
        if(b.type==='knockdown'||lines.length>said){
          const last=lines[lines.length-1],type={score:b.significant?'heavy':'score',block:'block',step:'miss',firm:'firm',counter:'counter',technique:'move',knockdown:'knockdown',rest:'rest',circle:'guard',whistle:'guard'}[b.type];
          // Whoever blocks, steps away or stands firm is acted upon.
          if(type)last.act={type,fighter:['block','step','firm'].includes(b.type)?1-a:a??0,...(b.technique&&b.type!=='knockdown'?{move:b.says?b.technique+':'+b.says:b.technique}:{})};
        }
      }
      dist=event.dist;
      story(event,now,add);
      if(event.bell&&!match.done)horn(event.bell,add);
      before=now;
      return lines;
    }
    // An attack and its answer, as part of what has happened so far.
    function exchange(b,move,name,strike,add,dmg,lines){
      const hit=b.type==='score',L=hit?b.fighter:1-b.fighter,d=1-L,k=ANSWERS.indexOf(hit?b.answer:b.type),t=tried[L][b.technique]??=[0,0],waited=failed[L];
      t[0]++;if(hit)t[1]++;failed[L]=hit?0:failed[L]+1;if(hit)landed[L]++;if(b.type==='counter')countered[L]++;
      const beats=E.Styles.ATTACKS[b.technique].beats[k],key=(hit?'score':'fail')+k,why=(hit?beats>=.6:beats<=.4)&&!b.significant&&(taught[key]=(taught[key]||0)+1)<=TAUGHT?' '+LESSONS[hit?'score':'fail'][k]:'';
      if(hit){
        const text=waited>=4?say('finally',L,{m:move}):t[1]===3&&t[0]<=4?say('favourite',L,{m:move}):b.significant?say('heavy',L,{m:move}):b.amount<=3?say('light',L,{m:move}):say('past'+b.answer,L,{m:move});
        strike(b,text+why,b.significant?'hurt':'score',name);return announce(lines[lines.length-1],L,b.technique,b.top);
      }
      const third=t[0]===3&&!t[1]&&b.type!=='counter';
      if(b.type==='counter')strike(b,say(countered[L]===3?'counters':'counter',d,{m:move})+why,b.significant?'hurt':'score','Counter');
      else add(third?say('again',L,{m:move}):say(b.type,d,{m:move})+why,third?'story':'guard',named(L,b.technique)+(b.amount?' · '+short[d]+' −'+b.amount+' condition':''),b.amount?{fighter:d,amount:b.amount}:null);
    }
    // The break is over. Before the last round, say what is at stake.
    function opening(event,add){
      const fresh=before.map((x,i)=>x.stamina+event.gains[i]),gap=fresh[0]-fresh[1];
      const ahead=E.favour(match);
      const extra=event.round===E.RULES.rounds?(Math.abs(ahead)>1?say('trailing',ahead>0?1:0):say('open',0)):Math.abs(gap)>=12?say('fresher',gap>0?0:1):'';
      add((say('begin',0,{n:event.round})+' '+extra).trim(),'bell',short.map((name,i)=>name+' +'+event.gains[i]).join(', ')+' stamina').act={type:'begin'};
    }
    // Only hints: whom the crowd and the editor seem to favour. The verdict comes at the end.
    function horn(round,add){
      const {editor:own,crowd}=E.leaning(match,round);
      add([say('horn',0,{n:round.round}),crowd===null?say('torn',0):say('cheer',crowd),own===null?say('still',0):say('nod',own)].join(' '),'bell').act={type:'horn'};
    }
    function verdict(add){
      add(say('rise',0),'end').act={type:'verdict'};
      if(match.winner===null)return add(say('draw',0),'end').act={type:'palm',fighter:null};
      add(say('palm',match.winner)+' '+say(E.verdict(match).crowd,match.winner),'end').act={type:'palm',fighter:match.winner};
      add(fill('{E} gives the reason: ',0)+reason(match)+'.','end');
    }
    // At most one line about the wider contest per exchange, most important first.
    function story(event,now,add){
      for(const b of event.beats)if(b.type==='score'||b.type==='counter'){streak=streak.who===b.fighter?{who:b.fighter,n:streak.n+1}:{who:b.fighter,n:1};}
      const gap=now[0].condition-now[1].condition,ahead=gap>=6?0:gap<=-6?1:null,previous=leader;
      if(ahead!==null){leader=ahead;low[1-ahead]=Math.max(low[1-ahead],Math.abs(gap));}
      if(match.done){
        return E.isEarly(match.method)?add(say(match.method,match.winner),'finish'):verdict(add);
      }
      const crossed=(i,k,v)=>before[i][k]>v&&now[i][k]<=v;
      for(const i of [0,1])if(crossed(i,'condition',22)&&once('critical'+i))return add(say('critical',1-i),'story');
      if(ahead!==null&&previous!==null&&ahead!==previous)return add(say(low[ahead]>=20?'comeback':'lead',ahead),'story');
      const [ca,cb]=now.map(x=>x.condition),w=ca>=cb?0:1,l=1-w,far=Math.abs(gap),by=E.overall(people[w])-E.overall(people[l]);
      if(event.turn-lately>=4){
        const key=far>=25&&by<=-4&&once('upset')?'upset':event.turn>=8&&!landed[l]&&countered[w]<3&&once('nothing'+l)?'nothing':far>=40&&by>=-3&&once('class')?'class':
          event.turn>=22&&far<=10&&once('close')?'close':Math.max(now[0].stamina,now[1].stamina)<35&&once('both')?'both':now[l].stamina<25&&now[w].stamina>55&&once('spent'+l)?'fresh':'';
        if(key){lately=event.turn;return add(say(key,key==='nothing'||key==='fresh'?l:w),'story');}
      }
      for(const i of [0,1])if(crossed(i,'condition',50)&&once('half'+i))return add(say('half',1-i),'story');
      for(const i of [0,1]){
        if(crossed(i,'stamina',15)&&once('spent'+i))return add(say('empty',i),'story');
        if(crossed(i,'stamina',40)&&once('tired'+i)){
          const calm=['veteran','steady'].find(t=>E.has(people[i],t));
          return calm?add(say('calm',i),'edge',E.TRAITS[calm].name):add(say('tired',i),'story');
        }
      }
      if(event.turn===E.RULES.maxTurns-3)return add(say('late',0),'story');
      if(streak.n>=4&&event.beats.some(b=>['score','counter'].includes(b.type)&&b.fighter===streak.who)&&once('run'+streak.who))return add(say('streak',streak.who,{n:streak.n}),'story');
      for(const i of [0,1])if(before[i].momentum<85&&now[i].momentum>=85&&once('surge'+i))return add(say('surge',i),'story');
    }
    function intro(){
      const [a,b]=people,ca=E.CLASSES[a.loadout].name,cb=E.CLASSES[b.loadout].name;
      const text=ca===cb?pick('intro',[a.name+' faces '+b.name+', '+ca+' against '+cb+'.']):
        pick('intro',[a.name+' the '+ca+' meets '+b.name+' the '+cb+'.','The gates open. '+a.name+', '+ca+', against '+b.name+', '+cb+'.',a.name+' and '+b.name+' salute the crowd: '+ca+' against '+cb+'.']);
      return {text:[text,known()].filter(Boolean).join(' '),tone:'story',detail:''};
    }
    // What they know about each other: earlier meetings first, then who has been watched and who has not.
    function known(){
      const [a,b]=people,[w=0,l=0,d=0]=a.met?.[b.id]||[],gap=match.sides[0].ready-match.sides[1].ready;
      if(Math.max(w,l)>=3&&Math.abs(w-l)>=2)return say('haunted',w>l?0:1,{n:Math.max(w,l)});
      if(w+l+d>=2)return say('level',0,{n:w+'–'+l+(d?'–'+d:'')});
      const [x,y]=people.map(f=>f.spar||0);if(Math.max(x,y)>=.6&&Math.abs(x-y)>=.2)return say('spar',x>y?0:1);
      return Math.abs(gap)>=.4?say('riddle',gap>0?0:1):'';
    }
    return {intro,narrate};
  }
  return {create,reason,MOVES,WORKED,TALK};
});
