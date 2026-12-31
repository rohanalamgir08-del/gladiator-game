/* What a messenger says about a match the player did not see: a few sentences made from what really happened in it, and
   one at the end that knows the fighter: a run of losses, an old rival, a first win, or simply their temper.
   about(s,b) reads what is worth knowing before the match is written down; tell and urgent then need no career.
   Changes nothing in it. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./career.js'),require('./titles.js'),require('./follow.js'));
  else root.Messenger=factory(root.Arena,root.People,root.Temper,root.Career,root.Titles,root.Follow);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,C,Titles,Follow){
  'use strict';
  const NTH=['','first','second','third'],COUNT=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven'];
  const GAP=2,BIG=5; // Weeks from one word to the next, so that it stays something special. From weight BIG on it comes anyway.
  const RUN={slide:3,streak:4}; // Losses and wins in a row that people talk about.
  // {A} is the player's fighter, {B} the opponent, {when} the round, {move} what landed, {n} how many in a row. Every line starts with a capital by itself.
  const SAY={
    short:['It did not last long.','I had barely found a place to stand when it was over.','If you had blinked, you would have missed it.','They sent me home early. It was over in the first round.'],
    good:['{A} came out fast and {B} spent the first round backing away.','From the first horn it was {A} walking forward.','{A} had the measure of {B} from the start.','{B} looked for an answer all through the first round and found none.','{A} took the middle of the sand and kept it.','The first round was {A}’s, and everybody there knew it.'],
    bad:['{B} had the better of the first round.','It began badly. {B} found the range before {A} did.','{A} started slowly, and {B} made them pay for it.','For a whole round {A} was a step behind.','{B} did what they liked in the first round.','I did not enjoy the first round, and neither did {A}.'],
    even:['Nobody could have told you who won the first round.','They took their time, both of them, and gave nothing away.','The first round was as even as they come.','They circled each other for so long that somebody threw an apple.','Blow for blow, the first round belonged to nobody.','The first round was all footwork and hard looks.'],
    fell:['{when} {A} went down from {move}, and the whole crowd stood up.','{when} {move} put {A} on the sand.','{when} {A} walked into {move} and fell.','{when} {B} dropped {A} with {move}.'],
    rose:['{A} got back up.','{A} was up again before the count was done.','{A} took a breath, and a second one, and stood up.','I thought that was the end. {A} did not.'],
    floors:['{when} {A} landed the one people will talk about: {move}. {B} went down.','{when} {A} put {B} on the sand with {move}.','{when} {B} never saw it coming: {move}, and down they went.','{when} {A} dropped {B} with {move}.'],
    hurts:['{when} {A} landed {move}, and you could hear it from the road.','{when} {A} got through with {move}, and {B} felt it.','{when} {move} made {B} think again.','{when} {A} found the gap: {move}.','{when} {B} took {move} and held on to the wall.'],
    hurt:['{when} {B} caught {A} with {move}.','{when} {move} hurt {A}. You could see it in the legs.','{when} {A} took {move}, and it showed.','{when} {B} got through with {move}.','{when} {move} knocked the wind out of {A}.'],
    winEarly:{
      knockout:['{B} did not get up again.','They counted, and {B} stayed where they were.','That was the end of {B}’s day.'],
      umpire:['The umpire had seen enough and pulled {A} off {B}.','The umpire stepped between them to save {B}.','The umpire waved it off, and nobody argued.'],
      spent:['By the end {B} had nothing left to stand on.','{B} simply had no more to give.','{A} still had breath left, and {B} had none.'],
      yield:['At the break {B} raised a finger and gave it up.','{B} sat down at the break and did not come back out.','At the break {B} shook their head, and that was that.']},
    lossEarly:{
      knockout:['The last one kept {A} down.','They counted, and {A} did not make it up in time.','After that one {A} stayed down.'],
      umpire:['The umpire stepped in to save {A}.','The umpire stopped it. {A} was still asking to go on.','The umpire had seen enough, and led {A} away.'],
      spent:['{A} had nothing left to give.','In the end the legs would not carry {A} any more.','{A} stood there with empty arms, and it was over.'],
      yield:['At the break {A} raised a finger. It was over.','{A} did not come back out after the break.','At the break {A} looked at the sand and shook their head.']},
    winPalm:['It went the distance, and the editor gave {A} the palm.','After three rounds the editor pointed at {A}.','It took all three rounds, and the palm went to {A}.','The editor thought it over, and gave it to {A}.'],
    lossPalm:['It went the distance, and the editor gave the palm to {B}.','Three hard rounds, and the palm went to {B}.','After three rounds the editor pointed at the other corner.','{A} was still standing at the end, but the palm went to {B}.'],
    draw:['After three rounds the editor kept the palm. Nobody won.','The editor looked at one, looked at the other, and kept the palm.','Three rounds, and nothing between them. The editor called it even.']
  };
  /* The last line, when there is something to know about the fighter. The first that fits is told, unless its lines were
     used up lately. {what happened: [when it fits, won, lost]}. */
  const LAST=[
    [x=>x.title,['{A} has the title tonight, and would not put it down to shake my hand.','They were still calling out the name of the champion when I left. It is {A}.'],['Somebody else has the title tonight. {A} did not stay to watch.','{A} asked how long it takes to get another chance at the title. I did not know.']],
    [x=>x.qualifier,['That was the match that opens the next gate, and {A} walked through it.','{A} is going up, and made me promise to tell you that first.'],['The next gate stays shut for now. {A} stood in front of it for a while.','{A} was one match away from the bigger arenas, and still is.']],
    [x=>x.cup,['That one was for the whole school, and {A} knows it.','{A} says the others should have an easier time of it now.'],['{A} asked me to say sorry to the rest of the team.','{A} did not mind for themselves. It was the others they talked about.']],
    [x=>x.tour,['There is one name fewer in the tournament, and it is not {A}’s.','{A} asked who is left in the tournament, and smiled at the answer.'],['The tournament is over for {A}. They folded the draw and put it away.','{A} had already looked up who would have been next.']],
    [x=>x.once,['{B} looked for your face in the stands, and then asked me how everybody at your school is.','{B} used to train beside your people. {A} walked out with them afterwards.','I nearly wished {B} luck out of habit. It was good that {A} did not.'],['{B} was yours once. Today that was hard to watch.','{B} asked me to tell you who won. I said that you would hear it anyway.','Half the stands knew that {B} used to be yours. The other half know it now.']],
    [x=>x.first,['It was a first match, and {A} described the last exchange to anybody who would listen.','{A} has fought once and won once, and told the innkeeper both numbers.','That was {A}’s first match. They asked me twice whether it counted.'],['{A} asked whether everybody loses the first one. I said that most do.','It was a first match. {A} wanted to know if you would send them out again.']],
    [x=>x.maiden,['It was the first win for {A}, who did not know what to do with their hands.','{A} had never won before. They kept the palm in their lap all the way to the inn.'],[]],
    [x=>x.slide>=RUN.slide,['{n} losses in a row, and now this. {A} sat down on the sand and laughed.','{A} had lost {n} in a row. I have never seen anybody hold a palm so tightly.'],['That makes {n+} in a row. {A} went straight to their room.','{A} has now lost {n+} in a row, and asked me not to dress it up.','It is {n+} losses in a row now. {A} thanked me for coming, which was worse than if they had shouted.']],
    [x=>x.grudge>1,['{A} had one question for me: whether {B} was still watching.','{A} and {B} have met too often to shake hands. {A} did the talking this time.'],['{B} said something to {A} on the way out. I was too far away to hear it. {A} was not.','{A} did not say the name of {B} once. That tells you enough.']],
    [x=>x.owed,['{A} had lost to {B} the last time. Nobody will bring that up again.','{A} had been waiting for {B} since the last one, and it showed.'],['It is {B} again who has the better of {A}. They will want another go.']],
    [x=>x.streak>=RUN.streak,['That is {n+} wins in a row. Children run beside the cart when {A} leaves.','{n+} wins in a row now. {A} says they have not been counting. They have.'],['{A} had won {n} in a row. The road back was very quiet.','{n} wins in a row, and it ends here. {A} said it had to be somebody.']],
    [x=>x.old,['An old champion won today, and some of the old crowd had come to see it.','For a moment they shouted for {A} the way they used to.'],['There was a time when the crowd stood up for {A}. Today they left by the side gate.','Somebody by the gate told his son who {A} used to be.']],
    [x=>x.ending,['{A} does not have many of these left, and took a long look at the stands.','{A} picked up a handful of sand and put it in a pocket.'],['{A} said there is no time left to be sorry about one match.','{A} was the last to leave. I think they were counting how many are left.']],
    [x=>x.sour,['{A} did not ask what you would say. I thought you should know.','{A} won, and still did not smile when I named your school.'],['I said I was riding back to you. {A} shrugged.','{A} had a message for you, and then decided against it.']]
  ];
  // What is left to say follows from their temper.
  const TEMPER={
    proud:[['{A} wants to know if the whole city has heard yet.','{A} corrected me twice on how it went. It was better than I had thought.','They were still shouting {A}’s name when I left. {A} was still listening.'],['{A} would not speak to me, or to anybody.','{A} asked me to say that the sand was uneven.','{A} sat with their back to the door.']],
    humble:[['{A} thanked me for coming, and then thanked the man with the rake.','{A} says it was the training. I was there, and it was not only the training.','{A} went to see how {B} was before anything else.'],['{A} says they will work on it.','{A} told me that {B} was better today, and meant it.','{A} asked if you would be angry. I said no.']],
    eager:[['{A} asked when the next one is before I had found my horse.','{A} was still jumping when I left.','{A} asked me to ride fast.'],['{A} sat alone for a while. Then they asked when the next one is.','{A} wants to go again tomorrow. Somebody should hide their sandals.','{A} was already practising the one that went wrong.']],
    dry:[['I asked {A} for a word to take home. They said: “Won.”','{A} said it was a nice day for it.','{A} looked at the palm and asked where they are supposed to put all of these.'],['{A} said little on the way out.','{A} says there have been better days, and worse soup.','I asked {A} what went wrong. They said: “Ask {B}.”']],
    boastful:[['By the time I left, {A} had told the story three times, and it was getting longer.','{A} says to tell you it was easy. It was not.','{A} is buying for the whole inn. I hope that is not your money.'],['{A} says they had it won, right up to the end.','{A} has six reasons why it happened. I have forgotten five.','{A} was loud all evening, but not about this.']],
    wary:[['{A} counted the palm leaves, and then the prize.','{A} says they saw something in how {B} moves, and will tell only you.','{A} won, and still checked who was standing behind them.'],['{A} asked who else knows.','{A} asked what you would say, and watched my face while I answered.','{A} thinks {B} knew the plan. I think {B} was simply good.']],
    gentle:[['{A} helped {B} up, and walked them out.','{A} wants to know if you are proud.','{A} gave the palm to a child by the gate.'],['{A} sat with {B} afterwards. They were both laughing by the end.','{A} asked what you would say.','{A} worried more about the long ride I had than about the match.']],
    fiery:[['{A} shouted something at the stands that I will not repeat.','{A} was still angry when they had already won.','It took two people to tell {A} that it was over.'],['There is a dent in the door of the changing room. It is the size of {A}’s fist.','{A} wants {B} again, and wants them soon.','{A} threw a helmet. I kept my distance.']]
  };
  const EVEN=['{A} is not sure whether to be happy, and nor am I.','They looked at each other for a while, and then both of them shrugged.','{A} says that a draw is a match somebody forgot to finish.','{A} asked me who I thought had won. I said that I had to see to my horse.'];
  // How {move} is put. An ordinary swing has no name worth praising.
  const GOOD=['one good','one clean','a sudden','a well-timed','a hard','one perfect'],WILD=['a wild swing','a swing from nowhere','a long, wild swing'];

  // Read before the result is written into the career: what makes this match more than one of many.
  function about(s,b){
    const f=s.fighters[b.fighterId],x=s.fighters[b.opponentId],run=kind=>{const n=f.recent.findIndex(r=>r[2]!==kind);return n<0?f.recent.length:n;},met=f.recent.find(r=>r[1]===x.id),held=Titles.held(s,f.id).length;
    return {chance:C.likely(s,f,x,b),big:!!(b.title||b.tour||b.cup||b.qualifier),title:!!b.title,qualifier:!!b.qualifier,cup:!!b.cup,tour:!!b.tour,
      first:!P.bouts(f),maiden:P.bouts(f)>2&&!f.record.win,slide:run('loss'),streak:run('win'),grudge:P.grudge(f,x.id),once:Follow.former(s,x),owed:met?.[2]==='loss',
      old:!held&&Titles.KEYS.some(k=>s.titles[k].reigns.some(r=>r[0]===f.id)),ending:f.retireWeek!==null,sour:f.morale!==null&&f.morale<45,temper:Temper.of(f)};
  }
  const first=f=>f.name.split(' ')[0],count=n=>COUNT[n]||'more than '+COUNT.at(-1);
  /* The letter. used holds lines told lately, so that they are not told again too soon; it is added to. Whoever keeps it
     gets a new letter every time. */
  function tell(match,x={},used=new Set()){
    const [a,b]=match.sides.map(s=>s.fighter),lines=[];let seed=match.turn*7+match.sides[0].condition+a.name.length;
    const pick=list=>{
      if(list.every(t=>used.has(t))){const latest=[...used].filter(t=>list.includes(t)).at(-1);list.forEach(t=>{if(t!==latest||list.length===1)used.delete(t);});}
      const left=list.filter(t=>!used.has(t)),text=left[seed++%left.length];used.add(text);return text;
    };
    const say=(list,more={})=>{
      const run=x.slide>=RUN.slide?x.slide:x.streak||0,values={A:first(a),B:first(b),n:count(run),'n+':count(run+1),...more};
      const text=pick(list).replace(/\{([\w+]+)\}/g,(_,k)=>values[k]);lines.push(text[0].toUpperCase()+text.slice(1));
    };
    const r=match.rounds[0]?.stats,gap=r?r[0].landed-r[1].landed:0,own=match.winner===0;
    say(match.rounds.length<2&&match.round<2?SAY.short:gap>=2?SAY.good:gap<=-2?SAY.bad:SAY.even);
    const list=E.moments(match,8),best=who=>list.filter(m=>m.fighter===who).sort((x,y)=>y.down-x.down||y.amount-x.amount)[0];
    const told=[best(0),best(1)].filter(Boolean).filter(m=>m.down||m.amount>=8).sort((x,y)=>x.order-y.order);
    let before=0;
    for(const m of told){
      const name=m.counter?'counter':E.techniqueName(match.sides[m.fighter].fighter,m.technique),more={when:m.round===before?'moments later':m.round===1?'early on':'in the '+NTH[m.round]+' round',move:name==='Wild swing'?pick(WILD):pick(GOOD)+' '+name};
      if(m.fighter===1){say(m.down?SAY.fell:SAY.hurt,more);if(m.down&&!(match.method==='knockout'&&!own&&m===told.at(-1)))say(SAY.rose);}
      else say(m.down?SAY.floors:SAY.hurts,more);
      before=m.round;
    }
    say(match.winner===null?SAY.draw:E.isEarly(match.method)?SAY[own?'winEarly':'lossEarly'][match.method]:own?SAY.winPalm:SAY.lossPalm);
    if(match.winner===null)say(EVEN);
    else{
      const fits=LAST.filter(([when])=>when(x)).map(l=>l[own?1:2]).find(l=>l.some(t=>!used.has(t)));
      say(fits||TEMPER[x.temper||'dry'][own?0:1]);
    }
    return lines;
  }
  /* Whether word of a match should reach the player before it is over: {weight, text}, or null. Asked after every
     exchange; the first answer counts. x: what about() says. A knockdown alone is not enough: either more hangs on this
     match than on others, or it is going as nobody expected, or the last round has only now turned it. */
  function urgent(match,x){
    if(match.done)return null;
    const [a,b]=match.sides,A=first(a.fighter),B=first(b.fighter),fell=b.stats.knockdowns>0,floored=a.stats.knockdowns>0,lead=match.round>1?a.condition-b.condition:0,low=x.chance<.42;
    // Why this one matters more than others, said before the news. What a big match is stands under it anyway.
    const why=x.big?'':x.once?B+' used to be yours. ':x.grudge>1?'It is '+B+' again. ':x.first?'It is '+A+'’s first match. ':x.slide>=RUN.slide?A+' has lost '+count(x.slide)+' in a row. ':x.streak>=RUN.streak?A+' has won '+count(x.streak)+' in a row. ':x.old?'The old champion is out there. ':x.ending?A+' does not have many of these left. ':null;
    const news=fell&&floored?'Both of them have been on the sand, and both are up again.':fell?A+' went down, got up again, and is still in it.':floored?A+' has just put '+B+' on the sand. '+B+' is getting up.':low&&lead>=15?'Nobody gave '+A+' a chance, and '+A+' is winning.':x.chance>.6&&lead<=-15?'This was supposed to be easy. '+B+' is winning.':'';
    if(!news)return null;
    if(why!==null)return {weight:x.big?BIG:x.once||x.grudge>1?4:3,text:why+news};
    if(fell&&floored)return {weight:2,text:news};
    if(low&&(floored||lead>=15))return {weight:2,text:floored?'Nobody gave '+A+' a chance. '+B+' is on the sand.':news};
    if(!fell&&!floored)return {weight:2,text:news}; // The favourite is losing.
    if(match.round===E.RULES.rounds&&match.rounds.every(r=>r.stats.every(y=>!y.knockdowns)))return {weight:1,text:'It is the last round. '+news};
    return null;
  }
  // Which of these calls the player hears about, or undefined. since: weeks since the last time.
  const worth=(list,since)=>list.filter(c=>c.call&&(c.call.weight>=BIG||since>=GAP)).sort((a,b)=>b.call.weight-a.call.weight)[0];
  return {about,tell,urgent,worth};
});
