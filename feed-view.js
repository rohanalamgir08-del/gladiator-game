/* What a blow does to the match feed: how loud a line is, and how its box moves when it arrives.
   Only for the viewer; nothing here changes a match. */
const FeedView=(function(){
  'use strict';
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const BIG=10; // Condition lost from which a heavy blow is a big one: about a third of them, two or three a match.
  // Pixels to either side and milliseconds for each kind of blow. Knockdowns and finishes shake the screen as well.
  const BUZZ={hurt:[2,260],big:[4,420],down:[7,650],finish:[9,900]},SCREEN={down:[6,520],finish:[9,720]};
  const FLASH={hurt:'#8a3015',big:'#ff5a2b',down:'#ff3a24',finish:'#ff2347'};
  // The tone of commentary.js, with the biggest of the heavy blows set apart.
  const tier=line=>line.tone==='hurt'&&line.loss?.amount>=BIG?'big':line.tone;
  // Quick steps from side to side that die away, on whole pixels.
  function buzz(el,[size,time],tilt=0){
    const n=Math.round(time/38),steps=[];
    for(let i=0;i<n;i++){
      const left=1-i/n,side=i%2?1:-1;
      steps.push({easing:'steps(1)',transform:'translate('+Math.round(side*size*left)+'px,'+Math.round((Math.random()-.5)*size*left)+'px) rotate('+side*tilt*left+'deg)'});
    }
    el.animate([...steps,{transform:'none'}],{duration:time});
  }
  // box: the line that has just arrived. screen: what shakes with the biggest moments.
  function arrive(box,kind,screen){
    if(!BUZZ[kind]||calm.matches)return void box.animate([{opacity:0},{opacity:1}],{duration:160});
    const inset=colour=>({boxShadow:'inset 0 0 0 200px '+colour});
    box.animate([inset(FLASH[kind]),inset('transparent')],{duration:BUZZ[kind][1]*.7});
    buzz(box,BUZZ[kind],kind==='hurt'?0:.4);
    if(SCREEN[kind])buzz(screen,SCREEN[kind]);
  }
  return {tier,arrive};
})();
