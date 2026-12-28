/* Fighter development: what each step needs, what it costs, and the way to a goal.
   One set of rules for the player's fighters and every rival. Works on one fighter
   object at a time. All prices and discounts are provisional. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./techniques.js'));
  else root.Development=factory(root.Arena,root.Techniques);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,D){
  'use strict';
  const RULES={
    bodyMargin:3,           // Attributes stop growing by themselves when overall is this close to potential. Craft covers the rest.
    skillMargin:7,          // One skill or attribute can pass potential by this much at the usual price.
    /* The soft caps begin at those two margins: from there each further point costs first times as much, and twice as
       much again for every body points of overall, or for every one points of an attribute and skill points of a skill. most is how far past potential the hard caps are. */
    steep:{first:2,body:2,one:4,skill:2,most:{body:5,skill:12}},
    maxDiscount:50
  };
  // Prices before discounts. One point of a skill or attribute doubles in price every 14 points.
  const RISE=14, POINT={skill:10,attribute:12}; // price at 70
  // Price of Learned, Practiced and Mastered.
  const STAGES={path:[40,60,90],deep:[60,90,130],move:[25,40,60]};
  // Mastering costs this many times as much, by how many techniques are mastered already.
  const RISE_MASTERY=[1,1.25,1.6,2.2,3.2,5,8];

  /* ---- Natural strengths: percentages added to a price ---- */
  const TRAIT_NATURE={steady:['conditioning','resilience'],driven:['control','power'],patient:['defense','iq'],adaptive:['awareness','dexterity'],showman:['footwork','speed'],veteran:['awareness','iq'],impulsive:['control','strength']};
  const PERCENT={classAttribute:-15,classSkill:-15,traitSkill:-20,traitAttribute:-15,talent:-25,temperament:-20,prodigy:-40,quick:-30,specialist:-20};
  const boldness=f=>['driven','impulsive','showman'].filter(t=>E.has(f,t)).length-['patient','steady','veteran'].filter(t=>E.has(f,t)).length;
  // Every fighter is born with a talent for one attribute and one discipline. It follows
  // from facts that never change, so it needs no space in the save.
  function talent(f){
    let n=2166136261;for(const c of f.id+':'+(f.birthWeek||1))n=Math.imul(n^c.charCodeAt(0),16777619);
    n=(n^(n>>>13))>>>0;
    const attributes=Object.keys(E.ATTRS),skills=[...E.CLASSES[f.loadout].skills,...E.FOCUS[f.loadout]];
    return {attribute:attributes[n%attributes.length],skill:skills[Math.floor(n/64)%skills.length]};
  }
  // Permanent physique is independent of class, tactical build and talent.
  // Stable IDs also give existing saves the same result without consuming world RNG.
  const PHYSIQUES={
    athletic:{name:'Athletic',costs:{}},
    lean:{name:'Lean',costs:{speed:-10,endurance:-10,strength:15}},
    muscular:{name:'Muscular',costs:{power:-10,speed:-10,endurance:15}},
    stocky:{name:'Stocky',costs:{strength:-10,power:-10,speed:15}},
    massive:{name:'Massive',costs:{strength:-15,resilience:-10,speed:15,endurance:10}}
  };
  function physique(f){
    let n=2166136261;
    for(const c of 'physique:'+f.id)n=Math.imul(n^c.charCodeAt(0),16777619);
    const roll=((n^(n>>>16))>>>0)%10;
    return roll<3?'athletic':roll<5?'lean':roll<7?'muscular':roll<9?'stocky':'massive';
  }
  // Reasons a step changes price for this fighter: [{label, percent}].
  function strengths(f,kind,key){
    const list=[],add=(label,percent)=>list.push({label,percent}),cls=E.CLASSES[f.loadout].name,trait=t=>E.TRAITS[t].name;
    const traits=(f.traits||[]).filter(t=>Object.hasOwn(E.TRAITS,t));
    if(kind==='attribute'){
      const body=PHYSIQUES[physique(f)];
      if(body.costs[key])add(body.name+' physique',body.costs[key]);
      if(E.CLASSES[f.loadout].lean.includes(key))add(cls,PERCENT.classAttribute);
      for(const t of traits)if(TRAIT_NATURE[t]?.[1]===key)add(trait(t),PERCENT.traitAttribute);
      if(talent(f).attribute===key)add('Natural talent',PERCENT.talent);
      return list;
    }
    const t=kind==='technique'?E.technique(f,key):null,skill=t?t.skill:key;
    if(E.FOCUS[f.loadout][0]===skill)add(cls,PERCENT.classSkill);
    for(const x of traits)if(TRAIT_NATURE[x]?.[0]===skill)add(trait(x),PERCENT.traitSkill);
    if(talent(f).skill===skill)add('Natural talent',PERCENT.talent);
    if(traits.includes('specialist')&&E.CLASSES[f.loadout].skills[0]===skill)add(trait('specialist'),PERCENT.specialist);
    if(!t){if(traits.includes('prodigy'))add(trait('prodigy'),PERCENT.prodigy);return list;}
    if(traits.includes('quick'))add(trait('quick'),PERCENT.quick);
    const nerve=boldness(f);
    if(t.path&&nerve&&D.STYLES[t.style].bold===nerve>0)add(nerve>0?'Bold nature':'Careful nature',PERCENT.temperament);
    return list;
  }
  const percent=(f,kind,key)=>Math.max(-RULES.maxDiscount,strengths(f,kind,key).reduce((a,x)=>a+x.percent,0));

  /* ---- What a technique needs ---- */
  const tier=t=>t.deep?'deep':t.path?'path':'move';
  // {level, open, needs}. needs lists every requirement of the next stage: {kind, key, name, need, have, met}.
  function status(f,t){
    const level=E.level(f,t),needs=[];
    if(level<3){
      const have=E.proficiency(f,t.skill),base=t.needs&&E.technique(f,t.needs);
      const want=D.NEED[tier(t)][level];
      if(want)needs.push({kind:'skill',key:t.skill,name:E.DISCIPLINES[t.skill],need:want,have,met:have>=want});
      if(base)needs.push({kind:'technique',key:base.id,name:base.name,need:1,have:E.level(f,base),met:E.level(f,base)>0});
    }
    return {level,needs,open:level<3&&needs.every(n=>n.met)};
  }

  /* ---- Prices ---- */
  /* Overall that attributes can still add. They stop a little short of potential; skills and techniques make up
     the difference, and years of learning them can carry a fighter a little past it. */
  const room=f=>f.potential-RULES.bodyMargin-E.settled(f);
  // The hard caps: the overall at which attributes can no longer be trained, and the most a skill can reach.
  const bodyCap=f=>Math.min(E.RULES.trainingCap,f.potential+RULES.steep.most.body);
  const skillCap=f=>Math.min(E.RULES.trainingCap,f.potential+RULES.steep.most.skill);
  // How far one number alone is past its soft cap, in steps that each double the price. Below 0 it is not there yet.
  const ahead=(f,kind,key)=>((kind==='skill'?f.skills:f.attrs)[key]-f.potential-RULES.skillMargin)/RULES.steep[kind==='skill'?'skill':'one'];
  // How many times the usual price the next point costs: 1 up to the soft cap, then more with every point.
  function steepness(f,kind,key){
    if(kind==='technique')return 1;
    const {first,body}=RULES.steep,alone=ahead(f,kind,key),over=kind==='attribute'?Math.max(alone,-room(f)/body):alone;
    return over<0?1:first*2**over;
  }
  const price=(base,change)=>Math.max(2,Math.round(base*(1+change/100)));
  const mastered=f=>Object.values(f.techniques).filter(n=>n===3).length;
  const rise=f=>RISE_MASTERY[Math.min(RISE_MASTERY.length-1,mastered(f))];
  const pointPrice=(kind,value)=>POINT[kind]*2**((value-70)/RISE);
  // The price of the next step whether or not it is open yet; null when there is none.
  function cost(f,kind,key){
    if(kind!=='technique')return price(pointPrice(kind,(kind==='skill'?f.skills:f.attrs)[key])*steepness(f,kind,key),percent(f,kind,key));
    const t=E.technique(f,key),n=E.level(f,t);
    return n>=3?null:price(STAGES[tier(t)][n]*(n===2?rise(f):1),percent(f,kind,key));
  }
  // {cost, amount} for a step that can be bought now, or {error}.
  function quote(f,kind,key){
    if(kind==='skill'&&Object.hasOwn(f.skills,key)&&!E.trainedBy(f).includes(key))return {error:'This class does not train that skill.'};
    if(kind==='attribute'&&Object.hasOwn(f.attrs,key)){
      if(f.attrs[key]>=E.RULES.trainingCap)return {error:'Already at the maximum.'};
      if(E.settled(f)>=bodyCap(f))return {error:'As far as this body goes. With a potential of '+Math.round(f.potential)+', attributes cannot be trained past '+bodyCap(f)+' overall. It opens again if potential rises or age wears the body down. Skills and techniques can still raise overall.'};
    }else if(kind==='skill'&&Object.hasOwn(f.skills,key)){
      if(f.skills[key]>=skillCap(f))return {error:'At its limit. With a potential of '+Math.round(f.potential)+', a skill stops at '+Math.floor(skillCap(f))+'. It opens again if potential rises.'};
    }else{
      const t=kind==='technique'&&E.technique(f,key);
      if(!t)return {error:'Training unavailable.'};
      if(!status(f,t).open)return {error:'Technique is locked or mastered.'};
    }
    return {cost:cost(f,kind,key),amount:1};
  }
  function train(f,kind,key){
    const q=quote(f,kind,key);
    if(q.error)throw Error(q.error);
    if(f.xp<q.cost)throw Error('Not enough XP.');
    f.xp-=q.cost;
    if(kind==='attribute')f.attrs[key]+=q.amount;
    else if(kind==='skill')f.skills[key]+=q.amount;
    else f.techniques[key]=E.level(f,E.technique(f,key))+1;
    f.peak=Math.max(f.peak||0,E.overall(f)-Math.min(0,E.turnBy(f))); // A slump hides overall for a while, but what they learn in it is theirs.
  }

  /* ---- Careers from before a class had real moves ----
     Every old technique becomes a move at the same stage. Where two become the same move, the better stage counts
     and the XP spent on the other comes back. Returns whether anything changed. */
  function learnMoves(f){
    const became=D.BECAME[f.loadout],known=f.techniques||{},own=id=>!!E.technique(f,id);
    if(Object.keys(known).every(own))return false;
    const paid=(id,n)=>{const tier=D.FORMER[id]?.tier;return tier==='foundation'||!tier?0:STAGES[tier].slice(0,n).reduce((a,b)=>a+b,0);},now={},from={};
    for(const [id,n] of Object.entries(known)){
      if(own(id)){now[id]=Math.max(now[id]||0,n);continue;}
      const to=became[id];if(!to||!n)continue;
      if(now[to]){const [low,worse]=n>now[to]?[now[to],from[to]]:[n,id];f.xp=(f.xp||0)+paid(worse,low);}
      if(n>(now[to]||0)){now[to]=n;from[to]=id;}
    }
    // Nobody knows a move without the one it grows out of.
    for(let again=true;again;){again=false;for(const id of Object.keys(now)){const base=D.BY_ID[id].needs;if(base&&now[id]&&!now[base]){now[base]=1;again=true;}}}
    f.techniques={[E.TECHNIQUES[f.loadout][0].id]:1,...now};
    const goal=f.goal&&f.goal[0]==='technique'&&!own(f.goal[1])&&became[f.goal[1]];
    if(goal)f.goal=chosenGoal(f)&&E.level(f,D.BY_ID[goal])<f.goal[2]?['technique',goal,f.goal[2]]:null;
    f.plan=null;
    return true;
  }

  /* ---- Goals ---- */
  // First step still missing before technique t can reach a stage: [kind, key], or null when it is there.
  function stepTo(f,t,stage){
    if(E.level(f,t)>=stage)return null;
    const s=status(f,t),missing=s.needs.find(n=>!n.met);
    if(!missing)return ['technique',t.id];
    return missing.kind==='skill'?['skill',missing.key]:stepTo(f,E.technique(f,missing.key),missing.need);
  }
  const chosenGoal=f=>!!f.goal&&f.goal.length===3; // Set by the player rather than by a trainer.
  const nextStep=f=>chosenGoal(f)?stepTo(f,E.technique(f,f.goal[1]),f.goal[2]):null;
  const goalMet=f=>chosenGoal(f)&&E.level(f,E.technique(f,f.goal[1]))>=f.goal[2];
  // Everything between a fighter and one stage of a technique, in order:
  // {cost, steps: [{kind, key, count, cost}]} or {error} if it can never be reached.
  function route(f,id,stage){
    const x={...f,skills:{...f.skills},techniques:{...f.techniques},attrs:{...f.attrs},xp:Infinity},t=E.technique(f,id),steps=[];
    for(let step;(step=stepTo(x,t,stage));){
      const q=quote(x,...step);
      if(q.error)return {error:E.DISCIPLINES[step[1]]+' stops at '+skillCap(f)+', the limit set by potential.'};
      const last=steps[steps.length-1];
      if(last&&last.kind===step[0]&&last.key===step[1]){last.count++;last.cost+=q.cost;}else steps.push({kind:step[0],key:step[1],count:1,cost:q.cost});
      train(x,...step);
    }
    return {cost:steps.reduce((a,s)=>a+s.cost,0),steps};
  }
  const goalError=f=>chosenGoal(f)?route(f,f.goal[1],f.goal[2]).error||'':'';
  return {PHYSIQUES,physique,RULES,TRAIT_NATURE,PERCENT,boldness,talent,strengths,percent,mastered,rise,status,room,bodyCap,skillCap,steepness,learnMoves,cost,quote,train,chosenGoal,nextStep,goalMet,goalError,route};
});
