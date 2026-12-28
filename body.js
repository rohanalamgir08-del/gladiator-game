/* Body types: the frame somebody is born with. It makes some attributes cheaper to train and others dearer, and
   changes nothing else: not potential, not how far an attribute can go, and nothing in a match. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Body=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // price: percentages added to what a point of an attribute costs. Combat IQ and Dexterity have nothing to do with the frame.
  const TYPES={
    athletic:{name:'Athletic',desc:'Even all round. Nothing comes easier, and nothing comes harder.',price:{}},
    lean:{name:'Lean',desc:'Long and light. Made to move and to last.',price:{speed:-10,endurance:-10,strength:15}},
    muscular:{name:'Muscular',desc:'Explosive, and expensive to feed.',price:{power:-10,speed:-10,endurance:15}},
    stocky:{name:'Stocky',desc:'Short, thick and hard to move.',price:{strength:-10,power:-10,speed:15}},
    massive:{name:'Massive',desc:'Bigger than everybody else in the yard.',price:{strength:-15,resilience:-10,speed:15,endurance:10}}
  };
  // How common each body is, and the one people expect in each class, which is a little more common there. Massive is rare, except among the Murmillones.
  const USUAL={bulwark:'massive',vanguard:'lean',thraex:'athletic',secutor:'stocky',dimachaerus:'muscular',hoplomachus:'lean'},MORE=.6;
  const COMMON={athletic:1,lean:1,muscular:1,stocky:1,massive:.55};
  const KEYS=Object.keys(TYPES);
  /* The key of TYPES for a fighter. It follows from facts that never change, like natural talent in development.js, so
     it needs no space in the save and every older career has it too. Changing COMMON, USUAL or MORE gives people in
     running careers another body. */
  function of(f){
    let n=2166136261;for(const c of 'body:'+f.id+':'+(f.birthWeek||1))n=Math.imul(n^c.charCodeAt(0),16777619);
    n=Math.imul(n^(n>>>15),2246822507);n=Math.imul(n^(n>>>13),3266489909);n=(n^(n>>>16))>>>0;
    const share=k=>COMMON[k]+(k===USUAL[f.loadout]?MORE:0);
    let x=n/2**32*KEYS.reduce((a,k)=>a+share(k),0);
    return KEYS.find(k=>(x-=share(k))<0)||KEYS[KEYS.length-1];
  }
  const type=f=>TYPES[of(f)];
  return {TYPES,USUAL,of,type};
});
