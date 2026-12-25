/* What a messenger says about a match the player did not see: three or four sentences made from what really happened
   in it. The same match is always told the same way. Reads a finished match; changes nothing. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.Messenger=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const NTH=['','first','second','third'];
  // {A} is the player's fighter, {B} the opponent, {When} the round, {move} what landed.
  const SAY={
    good:['{A} came out fast and {B} spent the first round backing away.','From the first horn it was {A} walking forward.','{A} had the measure of {B} from the start.'],
    bad:['{B} had the better of the first round.','It began badly. {B} found the range before {A} did.','{A} started slowly, and {B} made them pay for it.'],
    even:['Nobody could have told you who won the first round.','They took their time, both of them, and gave nothing away.','The first round was as even as they come.'],
    fell:['{When} {A} went down from {move}, and the whole crowd stood up.','{When} {move} put {A} on the sand.'],
    rose:['{A} got back up.','{A} was up again before the count was done.'],
    floors:['{When} {A} landed the one people will talk about: {move}. {B} went down.','{When} {A} put {B} on the sand with {move}.'],
    hurts:['{When} {A} landed {move}, and you could hear it from the road.','{When} {A} got through with {move}, and {B} felt it.'],
    hurt:['{When} {B} caught {A} with {move}.','{When} {move} hurt {A}. You could see it in the legs.'],
    winEarly:{knockout:['{B} did not get up again.'],umpire:['The umpire had seen enough and pulled {A} away.'],spent:['By the end {B} had nothing left to stand on.'],yield:['At the break {B} raised a finger and gave it up.']},
    lossEarly:{knockout:['The last one kept {A} down.'],umpire:['The umpire stepped in to save {A}.'],spent:['{A} had nothing left to give.'],yield:['At the break {A} raised a finger. It was over.']},
    winPalm:['It went the distance, and the editor gave {A} the palm.','After three rounds the editor pointed at {A}.'],
    lossPalm:['It went the distance, and the editor gave the palm to {B}.','Three hard rounds, and the palm went to {B}.'],
    draw:['After three rounds the editor kept the palm. Nobody won.'],
    glad:['{A} asked me to ride fast.','{A} wants to know if you are proud.','They were still shouting {A}’s name when I left.'],
    sad:['{A} said little on the way out.','{A} asked what you would say.','{A} sat alone for a while. Then they asked when the next one is.']
  };
  function tell(match){
    const [a,b]=match.sides.map(s=>s.fighter),first=f=>f.name.split(' ')[0],lines=[];let seed=match.turn*7+match.sides[0].condition+a.name.length;
    const say=(list,x={})=>{const text=list[seed++%list.length].replace(/\{(\w+)\}/g,(_,k)=>({A:first(a),B:first(b),...x})[k]);lines.push(text[0].toUpperCase()+text.slice(1));};
    const r=match.rounds[0]?.stats,gap=r?r[0].landed-r[1].landed:0,own=match.winner===0;
    if(match.rounds.length>1)say(gap>=2?SAY.good:gap<=-2?SAY.bad:SAY.even);else lines.push('It did not last long.');
    const list=E.moments(match,8),best=who=>list.filter(m=>m.fighter===who).sort((x,y)=>y.down-x.down||y.amount-x.amount)[0];
    const told=[best(0),best(1)].filter(Boolean).filter(m=>m.down||m.amount>=8).sort((x,y)=>x.order-y.order);
    let before=0;
    for(const m of told){
      const x={When:m.round===before?'Moments later':m.round===1?'Early on':'In the '+NTH[m.round]+' round',move:'one good '+E.techniqueName(match.sides[m.fighter].fighter,m.technique).replace('Wild swing','wild swing')};
      if(m.fighter===1){say(m.down?SAY.fell:SAY.hurt,x);if(m.down&&!(match.method==='knockout'&&!own&&m===told.at(-1)))say(SAY.rose);}
      else say(m.down?SAY.floors:SAY.hurts,x);
      before=m.round;
    }
    const early=E.isEarly(match.method);
    say(match.winner===null?SAY.draw:early?SAY[own?'winEarly':'lossEarly'][match.method]:own?SAY.winPalm:SAY.lossPalm);
    if(match.winner!==null)say(own?SAY.glad:SAY.sad);
    return lines;
  }
  /* Whether word of a match should reach the player before it is over: {weight, text}, or null. Asked after every
     exchange; the first answer counts. chance: how likely the player's fighter was to win. big: more at stake than usual. */
  function urgent(match,chance,big){
    if(match.done)return null;
    const [a,b]=match.sides,A=a.fighter.name.split(' ')[0],B=b.fighter.name.split(' ')[0],n=NTH[match.round];
    const x=b.stats.knockdowns?{weight:3,text:A+' went down in the '+n+' round, got up again, and is still in it.'}:a.stats.knockdowns?{weight:2,text:A+' has just put '+B+' on the sand in the '+n+' round. '+B+' is getting up.'}:
      match.round>1&&chance<.42&&a.condition-b.condition>=15?{weight:2,text:'Nobody gave '+A+' a chance, and '+A+' is winning.'}:match.round>1&&chance>.6&&b.condition-a.condition>=15?{weight:2,text:'This was supposed to be easy. '+B+' is winning.'}:null;
    return x&&{...x,weight:x.weight+(big?2:0)};
  }
  return {tell,urgent};
});
