/* Match commentary: turns the engine's structured beats into readable lines.
   Has its own randomness, so wording never affects a result, and matches that
   nobody watches can skip it entirely. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.Commentary=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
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
    miss:['{A} tries {m}, but {B} is gone.','{A} throws {m} and finds only air.','{B} reads it early and steps clear of {m}.','{m} from {A} falls short.','{B} slips away from {m}.','{A} commits to {m}. {B} is no longer there.','Nothing there for {A}: {m}, well wide.','{B} leans out of reach as {A} tries {m}.'],
    block:['{B} takes {m} on the guard.','{A} tries {m}. {B} turns it aside.','{B} shuts the door on {m}.','{m} from {A}, met squarely by {B}.','{B} sees {m} coming and blocks.','{A} offers {m}, and {B} has the answer.','A solid block from {B} stops {m}.'],
    light:['{A} clips {B} with {m}.','{m} from {A} just gets there.','{A} grazes {B} with {m}.','{B} takes the edge off {m}, but {A} still scores.'],
    solid:['{A} scores with {m}.','{m} from {A} finds its mark.','{A} beats the guard with {m}.','Clean work from {A}: {m}.','{B} is a step late, and {A} lands {m}.','{A} gets through with {m}.','{A} picks the moment and lands {m}.','{m}, and {A} scores.'],
    heavy:['{A} lands {m}, and {B} staggers!','What a blow! {A} connects with {m}.','{m} from {A} rocks {B}!','{B} is driven back by {m}!','The crowd roars as {A} lands {m}!','{A} catches {B} flush with {m}!'],
    rest:['{A} backs off to breathe.','{A} takes a moment to recover.','{A} gives ground and gathers strength.','{A} slows the pace and resets.','{A} circles out, breathing hard.'],
    forced:['{A} wants to attack, but the legs will not answer.','{A} starts forward, then stops. Nothing left for it.'],
    guard:['{A} stays behind a careful guard.','{A} waits and watches.','{A} holds position.','{A} keeps the guard high.','{A} gives nothing away.'],
    lull:['Neither will commit. The crowd grows restless.','They circle each other, both waiting.','A quiet spell as both gather themselves.','A pause in the action. Neither gives an opening.'],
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
    lost:['{A} is still off balance.','{A} has not recovered yet.','{A} cannot get a move in.'],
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
    pressure:'{A} struck the harder blows',knockdowns:'{A} put {B} on the sand',landed:'{A} kept finding the openings',blocks:'little got past the guard of {A}',
    initiative:'{A} was always first to move',attempts:'{A} never stopped attacking',none:'too close to call, so the crowd chose {A}'
  };
  // What a trait looks like when it comes into play.
  const EDGES={patient:'{A} has waited for this moment, and strikes.'};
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
    let before=match.sides.map(()=>({stamina:100,condition:100,momentum:50})),leader=null,low=[0,0],streak={who:null,n:0};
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
      const lines=[],add=(text,tone='plain',detail='',loss=null)=>{const line={text,tone,detail,loss};lines.push(line);return line;};
      const strike=(b,text,tone,name='')=>{add(text,tone,(name?name+' · ':'')+dmg(b.fighter,b.amount),{fighter:1-b.fighter,amount:b.amount}).move=b.technique;};
      const now=event.meters,dmg=(a,n)=>short[1-a]+' −'+n+' condition';
      if(event.gains){
        opening(event,add);
        before=before.map((x,i)=>({...x,stamina:x.stamina+event.gains[i]}));
      }
      if(event.beats.length===2&&event.beats.every(b=>['rest','guard'].includes(b.type)&&!b.forced))add(say('lull',0));
      else for(const b of event.beats){
        const said=lines.length,a=b.fighter,name=b.technique?named(a,b.technique):'';
        const move=MOVES[b.technique]?pick('move-'+b.technique,MOVES[b.technique]):'';
        if(b.type==='miss')add(say('miss',a,{m:move}),'plain',name);
        else if(b.type==='block')add(say('block',a,{m:move}),'plain',name);
        else if(b.type==='score'){
          strike(b,say(b.significant?'heavy':b.amount<=4?'light':'solid',a,{m:move}),b.significant?'hurt':'score',name);
          announce(lines[lines.length-1],a,b.technique,b.top);
        }
        else if(b.type==='lost')add(say('lost',a));
        else if(b.type==='move'){
          const key=b.technique+(b.says?':'+b.says:''),loss=b.amount?{fighter:1-a,amount:b.amount}:null;
          const line=add(fill(pick('worked-'+key,WORKED[key]),a),b.says==='floors'?'down':b.says==='bleeds'?'score':b.amount?'hurt':'edge',name+(loss?' · '+dmg(a,b.amount):b.gain?' · +'+b.gain+' condition':''),loss);
          announce(line,a,b.technique,b.top);
        }
        else if(b.type==='rest')add(say(b.forced?'forced':'rest',a),'plain','+'+b.gain+' stamina');
        else if(b.type==='guard')add(say('guard',a));
        else if(b.type==='knockdown'){
          // Always follows the score that caused it.
          const hit=lines[lines.length-1],amount=hit.loss.amount+b.amount;
          lines[lines.length-1]={...hit,text:hit.text+' '+say('knockdown',a),tone:'down',detail:(hit.star||hit.sign?'':named(a,hit.move)+' · ')+dmg(a,amount),loss:{fighter:1-a,amount}};
        }
        else if(b.type==='edge')add(fill(EDGES[b.technique],a),'edge',name);
        if(b.type==='knockdown'||lines.length>said){const last=lines[lines.length-1];last.act={type:b.significant?'heavy':b.type,fighter:a,...(b.technique&&b.type!=='knockdown'?{move:b.says?b.technique+':'+b.says:b.technique}:{})};}
      }
      story(event,now,add);
      if(event.bell&&!match.done)horn(event.bell,add);
      before=now;
      return lines;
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
      for(const b of event.beats)if(b.type==='score'){streak=streak.who===b.fighter?{who:b.fighter,n:streak.n+1}:{who:b.fighter,n:1};}
      const gap=now[0].condition-now[1].condition,ahead=gap>=6?0:gap<=-6?1:null,previous=leader;
      if(ahead!==null){leader=ahead;low[1-ahead]=Math.max(low[1-ahead],Math.abs(gap));}
      if(match.done){
        return E.isEarly(match.method)?add(say(match.method,match.winner),'finish'):verdict(add);
      }
      const crossed=(i,k,v)=>before[i][k]>v&&now[i][k]<=v;
      for(const i of [0,1])if(crossed(i,'condition',22)&&once('critical'+i))return add(say('critical',1-i),'story');
      if(ahead!==null&&previous!==null&&ahead!==previous)return add(say(low[ahead]>=20?'comeback':'lead',ahead),'story');
      for(const i of [0,1])if(crossed(i,'condition',50)&&once('half'+i))return add(say('half',1-i),'story');
      for(const i of [0,1]){
        if(crossed(i,'stamina',15)&&once('spent'+i))return add(say('empty',i),'story');
        if(crossed(i,'stamina',40)&&once('tired'+i)){
          const calm=['veteran','steady'].find(t=>E.has(people[i],t));
          return calm?add(say('calm',i),'edge',E.TRAITS[calm].name):add(say('tired',i),'story');
        }
      }
      if(event.turn===E.RULES.maxTurns-3)return add(say('late',0),'story');
      if(streak.n>=4&&event.beats.some(b=>b.type==='score'&&b.fighter===streak.who)&&once('run'+streak.who))return add(say('streak',streak.who,{n:streak.n}),'story');
      for(const i of [0,1])if(before[i].momentum<85&&now[i].momentum>=85&&once('surge'+i))return add(say('surge',i),'story');
    }
    function intro(){
      const [a,b]=people,ca=E.CLASSES[a.loadout].name,cb=E.CLASSES[b.loadout].name;
      const text=ca===cb?pick('intro',[a.name+' faces '+b.name+', '+ca+' against '+cb+'.']):
        pick('intro',[a.name+' the '+ca+' meets '+b.name+' the '+cb+'.','The gates open. '+a.name+', '+ca+', against '+b.name+', '+cb+'.',a.name+' and '+b.name+' salute the crowd: '+ca+' against '+cb+'.']);
      return {text,tone:'story',detail:''};
    }
    return {intro,narrate};
  }
  return {create,reason,MOVES,EDGES,WORKED};
});
