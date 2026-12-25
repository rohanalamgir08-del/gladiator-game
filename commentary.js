/* Match commentary: turns the engine's structured beats into readable lines.
   Has its own randomness, so wording never affects a result, and matches that
   nobody watches can skip it entirely. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.Commentary=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  // How each class technique looks. Attacks are noun phrases, defences verb phrases.
  const MOVES={
    bronze:['a short cut from behind the shield','a patient, level cut','a neat cut over the shield rim'],
    anchor:['a planted, full-weight swing','a heavy cut from a wide stance','a slow, crushing swing'],
    spark:['a quick jab of the trident','a flicked trident thrust','a darting thrust'],
    tide:['a net feint and a hard thrust','a sweeping net and trident rush','a whirling cast into a thrust'],
    arc:['a hooked cut around the guard','a curling cut','a quick cut from the outside'],
    prism:['a disguised cut from a false angle','a feint high and a hard cut low','a switch of angle and a deep cut'],
    thrust:['a quick thrust','a stab at the ribs','a short stab past the shield'],
    slash:['a hard slash','a wide cut','a cut across the body'],
    lunge:['a full-length lunge','a long, driving thrust'],
    overhead:['an overhead strike','a huge downward blow'],
    feint:['a feint and a thrust','a false start and a stab','a thrust that began as a cut'],
    bash:['a shield bash','a shove with the shield rim','the flat of the shield'],
    check:['a body check','a full-weight charge behind the shield'],
    echo:['a left-right pair of cuts','a double cut','a quick one-two with both blades'],
    flare:['a spinning double swing','a wide, two-bladed flourish','a storm of cuts'],
    orbit:['a circling spear thrust','a long, probing thrust','a thrust from the edge of range'],
    crest:['a high, driving spear thrust','a lunging thrust over the shield','a full-stretch lunge']
  };
  const DEFENCES={
    citadel:['closes up behind the tower shield','plants the great shield and waits'],
    drift:['drifts back out of range','floats back behind the swinging net'],
    veil:['hides the blade behind the small shield','keeps the small shield moving'],
    mirror:['matches every step with crossed blades','sways back with both blades raised'],
    haven:['tucks in behind the round shield','keeps the spear out and the shield close']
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
    defend:['{A} {m}.'],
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
  // What a discipline technique, or a trait, looks like when it comes into play.
  const EDGES={
    patient:'{A} has waited for this moment, and strikes.',
    circling:'{A} circles away from the heavy attacks.',unbroken:'Tired as {A} is, the guard holds firm.',reserves:'{A} finds something in reserve.',faststart:'{A} starts at a furious pace.',
    opening:'{A} pounces the moment {B} settles.',changeplan:'Behind, {A} changes the plan.',closering:'In front, {A} starts closing down the space.',
    highrim:'{A} lifts the shield rim to soften the heavy blows.',press:'{A} leans on the shield and makes {B} carry the weight.',longmeasure:'{A} strikes first and uses every inch of reach.',keepaway:'{A} keeps {B} at full reach.',drivepoint:'{A} steps in first and drives the point home.',
    haulin:'{B} is slowing, and {A} starts hauling in the net.',moving:'{A} puts the weight of the armor behind it.',
    lastcut:'Last round, and {A} finds the sharpest cuts of the day.',turnshield:'{A} turns the block straight into an attack.',pattern:'{A} has seen that attack before and is ready for it.',
    chase:'{B} swings at nothing, and {A} makes the chase a long one.',storm:'{A} is landing at will, and every cut comes harder.',drawcord:'{A} draws the cord tight and strikes at the tangled {B}.',bearthrough:'Even on the shield, the weight of {A} takes its toll.'
  };
  const TRIGGERS={
    answering:['{A} answers straight off the block!','{A} blocks and strikes back at once!'],
    sidestep:['{A} slips aside and strikes back!','{B} misses, and {A} makes it count!'],
    crossed:['{A} traps the attack and answers with the other blade!','One blade stops it, and {A} replies with the other!'],
    rolling:['{A} rolls straight into a second cut!','And another! {A} lets the blade flow on.'],
    pairedrhythm:['The second blade follows from {A}!','{A} follows up with the other hand!'],
    flurry:['{A} does not stop, and lands again!','The blades keep coming from {A}!'],
    tangle:['{B} is caught in the net!','{A} leaves {B} tangled!']
  };
  /* What a real move looks like when it works. says picks a line when a move can do more than one thing. */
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
    'check:pounces':['{A} strikes again while {B} is down!']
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
    const named=(a,id)=>(E.technique(people[a],id)||E.TRAITS[id])?.name||'',signed=(a,id)=>people[a].signature?.move===id?people[a].signature.name:'';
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
      if(event.beats.length===2&&event.beats.every(b=>['rest','guard','defend'].includes(b.type)&&!b.forced))add(say('lull',0));
      else for(const b of event.beats){
        const said=lines.length,a=b.fighter,name=b.technique?named(a,b.technique):'';
        const move=MOVES[b.technique]?pick('move-'+b.technique,MOVES[b.technique]):'an attack';
        if(b.type==='miss')add(say('miss',a,{m:move}),'plain',name);
        else if(b.type==='block')add(say('block',a,{m:move}),'plain',name);
        else if(b.type==='score'){
          strike(b,say(b.significant?'heavy':b.amount<=4?'light':'solid',a,{m:move}),b.significant?'hurt':'score',name);
          announce(lines[lines.length-1],a,b.technique,b.top);
        }
        else if(b.type==='lost')add(say('lost',a));
        else if(b.type==='move'){
          const key=b.technique+(b.says?':'+b.says:''),loss=b.amount?{fighter:1-a,amount:b.amount}:null;
          const line=add(fill(pick('worked-'+key,WORKED[key]),a),b.says==='floors'?'down':b.amount?'hurt':'edge',name+(loss?' · '+dmg(a,b.amount):b.gain?' · +'+b.gain+' condition':''),loss);
          announce(line,a,b.technique,b.top);
        }
        else if(b.type==='rest')add(say(b.forced?'forced':'rest',a),'plain','+'+b.gain+' stamina');
        else if(b.type==='guard')add(say('guard',a));
        else if(b.type==='defend')add(say('defend',a,{m:DEFENCES[b.technique]?pick('move-'+b.technique,DEFENCES[b.technique]):'holds a guard'}),'plain',name);
        else if(b.type==='knockdown'){
          // Always follows the score that caused it.
          const hit=lines[lines.length-1],amount=hit.loss.amount+b.amount;
          lines[lines.length-1]={...hit,text:hit.text+' '+say('knockdown',a),tone:'down',detail:(hit.star||hit.sign?'':named(a,hit.move)+' · ')+dmg(a,amount),loss:{fighter:1-a,amount}};
        }
        else if(b.type==='edge'){if(EDGES[b.technique])add(fill(EDGES[b.technique],a),'edge',name);}
        else if(TRIGGERS[b.technique])add(fill(pick(b.technique,TRIGGERS[b.technique]),a),'edge',name+(b.amount?' · '+dmg(a,b.amount):''),b.amount?{fighter:1-a,amount:b.amount}:null);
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
      for(const b of event.beats)if(b.type==='score'){streak=streak.who===b.fighter?{who:b.fighter,n:streak.n+1}:{who:b.fighter,n:1};}else if(b.type==='counter'&&streak.who!==b.fighter)streak={who:null,n:0};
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
  return {create,reason,MOVES,DEFENCES,EDGES,TRIGGERS,WORKED};
});
