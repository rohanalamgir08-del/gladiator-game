/* Arena simulation: pure game rules, independent of the browser. */
(function(root,factory){
  if(typeof module==='object' && module.exports) module.exports=factory(require('./techniques.js'),require('./styles.js'));
  else root.Arena=factory(root.Techniques,root.Styles);
})(typeof globalThis!=='undefined'?globalThis:this, function(D,Styles){
  'use strict';
  const RULES={rounds:3, roundTurns:10, roundSeconds:180, maxTurns:30, maxMeter:100, trainingCap:99};
  /* Morale nudges how well attacks land, by at most this much. Fighters without morale (every rival) are neutral. */
  const FORM={neutral:60,range:40,accuracy:.02};
  const CONFIDENCE={neutral:50,range:50,accuracy:.04}; // The same for confidence, which everybody has; see spirit.js.
  const moraleForm=f=>Number.isFinite(f.morale)?clamp((f.morale-FORM.neutral)/FORM.range,-1,1)*FORM.accuracy:0;
  const nerveForm=f=>Number.isFinite(f.confidence)?clamp((f.confidence-CONFIDENCE.neutral)/CONFIDENCE.range,-1,1)*CONFIDENCE.accuracy:0;
  const formOf=f=>moraleForm(f)+nerveForm(f);
  // What a turning point adds to overall while it lasts. Attributes in a match move by twice as much, because they are only part of overall.
  const TURNING={slump:-3,second:3};
  const turnBy=f=>f.turn&&TURNING[f.turn[0]]||0;
  /* The editor who hosts the games decides any match that lasts the distance. Each editor rewards one
     thing, and scores every completed round by it, out of sight: 10-9 to the better fighter, 10-10 when
     the gap is below even, 10-8 from wide upwards. The crowd is the other two views,
     but it may agree or
     whistle, and an editor who cannot choose asks it. value adds up what parts say each count is worth;
     says lists the counts an editor would name as the reason, rather than one that others care more about. */
  const TASTES=[
    {id:'force',name:'Force',rewards:'hard blows and knockdowns',parts:{pressure:1,knockdowns:6},says:['knockdowns','pressure']},
    {id:'skill',name:'Skill',rewards:'clean hits and good answers',parts:{landed:5,blocks:3,steps:3,counters:4.5,stands:1.5,pressure:.35,knockdowns:4},says:['landed','counters','blocks','steps']},
    {id:'courage',name:'Courage',rewards:'attacking first and attacking often',parts:{attempts:2.5,pressure:.6,knockdowns:5},says:['attempts']}
  ];
  const SCORE={even:.3,wide:32};
  const value=(taste,r)=>Object.entries(taste.parts).reduce((n,[k,x])=>n+r[k]*x,0);
  const tasteOf=m=>Math.max(0,TASTES.findIndex(t=>t.id===m.taste));
  // The ids are kept in careers. Before there were editors, three judges voted: all, two or two against one.
  const METHODS={knockout:'Knockout',spent:'Could not continue',umpire:'Stopped by the umpire',yield:'Yielded',unanimous:'Clear verdict',majority:'Close verdict',split:'Disputed verdict',draw:'Draw','majority-draw':'Draw','split-draw':'Draw'};
  /* Fight plans: three orders, each of them optional. An order pulls a fighter towards something and makes nobody a
     different fighter: the clever follow it further, and everybody still reads the match for themselves. Rivals have no plan. */
  const ORDERS={
    tempo:{name:'Tempo',choices:{own:'Their own',press:'Attack more',wait:'Let them come'}},
    distance:{name:'Distance',choices:{own:'Their own',far:'Stay far away',middle:'Middle distance',close:'Get close'}},
    aim:{name:'Attacks',choices:{own:'Their own',cut:'Cut',thrust:'Thrust',smash:'Smash',control:'Takedowns'}}
  };
  // What the plans of before the new fights come closest to.
  const FORMER={guarded:'wait',pressing:'press',allout:'press'};
  // A clean copy with only known, usable values, so a stored plan can never break a match.
  function cleanPlan(plan){
    const is=k=>Object.hasOwn(ORDERS[k].choices,plan?.[k]||'')?plan[k]:'own';
    return {tempo:FORMER[plan?.pace]||is('tempo'),distance:is('distance'),aim:is('aim')};
  }
  const hasPlan=plan=>!!plan&&Object.keys(ORDERS).some(k=>(plan[k]||'own')!=='own');
  const isEarly=method=>['knockout','spent','umpire','yield'].includes(method);
  const ATTRS={power:'Power',speed:'Speed',endurance:'Endurance',resilience:'Resilience',strength:'Strength',dexterity:'Dexterity',iq:'Combat IQ'};
  const DISCIPLINES={footwork:'Footwork',defense:'Defense',conditioning:'Conditioning',awareness:'Combat awareness',control:'Arena control',sword:'Swordsmanship',shield:'Shield handling',polearm:'Polearm mastery',dual:'Dual wielding',net:'Net mastery',armor:'Heavy armor mastery'};
  const UNIVERSAL=['footwork','defense','conditioning','awareness','control'];
  // lean: the two attributes a class lives on. They cost less to train.
  // Legacy class IDs remain stable to preserve old techniques and saves.
  const CLASSES={
    bulwark:{name:'Murmillo',equipment:'Bronze blade · Tower shield · Heavy armor',desc:'A wall that walks. Waits, gives little away, and wants it close.',armor:1,block:.06,burden:2,impact:1,color:'bronze',skills:['sword','shield','armor'],lean:['resilience','endurance']},
    vanguard:{name:'Retiarius',equipment:'Trident · Net · Light armor',desc:'Keeps away and catches people in the net. Hard to reach, and easy to hurt.',armor:1,block:0,burden:0,impact:0,color:'jade',skills:['polearm','net'],lean:['speed','iq']},
    thraex:{name:'Thraex',equipment:'Curved blade · Small shield',desc:'The curved blade gets around a shield. At home at middle distance.',armor:0,block:.045,burden:1,impact:1,color:'bronze',skills:['sword','shield'],lean:['dexterity','speed']},
    secutor:{name:'Secutor',equipment:'Short blade · Shield · Heavy armor',desc:'Comes forward from the first bell until somebody breaks.',armor:1,block:.065,burden:2,impact:1,color:'bronze',skills:['sword','shield','armor'],lean:['endurance','speed']},
    dimachaerus:{name:'Dimachaerus',equipment:'Paired blades · Light armor',desc:'Leads often, and counters what comes back. Nothing to hide behind.',armor:0,block:0,burden:1,impact:3.4,color:'jade',skills:['dual'],lean:['power','strength']},
    hoplomachus:{name:'Hoplomachus',equipment:'Spear · Round shield',desc:'The spear keeps people away, and the shield takes care of the rest.',armor:0,block:.07,burden:1,impact:0,color:'jade',skills:['polearm','shield'],lean:['dexterity','endurance']}
  };
  /* Builds: ways to be a fighter of one class. up and down are attributes that run higher and lower and
     grow faster and slower; the pairs are chosen so that every build is worth about the same. style changes how often they lead and how heavy their attacks are; see nature in styles.js.
     Fighters from before builds, and the starting eight, have none and fight as they always did. */
  const build=(name,up,down,attack,demand,guard,desc)=>({name,up,down,style:{attack,demand,guard},desc});
  const BUILDS={
    bulwark:{wall:build('Wall',['resilience','endurance'],['speed','iq'],.9,.8,1.3,'Hides behind the shield and lets others tire.'),breaker:build('Breaker',['power','resilience'],['speed','iq'],1.1,1.4,.75,'Uses the shield as a second weapon and wants it over early.'),warden:build('Warden',['dexterity','iq'],['speed','strength'],1.05,.9,1.05,'Gives ground on purpose and punishes the step that follows.')},
    vanguard:{runner:build('Runner',['speed','endurance'],['dexterity','power'],1.05,.85,1.1,'Never stands still, and wins the last round on legs alone.'),angler:build('Angler',['dexterity','iq'],['endurance','power'],1,1.1,1,'Waits for one mistake, then the net is already in the air.'),harrier:build('Harrier',['speed','power'],['dexterity','resilience'],1.15,1.35,.75,'Attacks from the first bell and trusts reach to do the rest.')},
    thraex:{duelist:build('Duelist',['dexterity','iq'],['endurance','resilience'],1.05,.9,1.05,'Clean, exact and hard to surprise.'),raider:build('Raider',['speed','power'],['dexterity','endurance'],1.15,1.35,.75,'In and out before the shield comes round.'),brawler:build('Brawler',['strength','resilience'],['iq','endurance'],1.05,1.2,.95,'Takes one to give two.')},
    secutor:{chaser:build('Chaser',['speed','endurance'],['dexterity','power'],1.1,1,.9,'Always one step behind, and closing.'),hammer:build('Hammer',['power','strength'],['iq','endurance'],1.05,1.4,.8,'Slow, heavy and patient until the one that lands.'),grinder:build('Grinder',['endurance','resilience'],['power','speed'],.95,.8,1.2,'Leans on people until they fold.')},
    dimachaerus:{storm:build('Storm',['speed','power'],['resilience','iq'],1.15,1.35,.7,'All attack, no plan, terrible to face.'),dancer:build('Dancer',['dexterity','iq'],['power','resilience'],1.05,.85,1.15,'Two blades, and an answer ready for each of yours.'),cleaver:build('Cleaver',['strength','power'],['iq','endurance'],1,1.4,.9,'Fewer cuts than the others, and nobody asks for more.')},
    hoplomachus:{sentinel:build('Sentinel',['resilience','iq'],['speed','strength'],.95,.8,1.25,'Holds the middle of the sand and will not be moved from it.'),skirmisher:build('Skirmisher',['speed','iq'],['power','resilience'],1.1,.95,.95,'Touches, leaves, and touches again.'),lancer:build('Lancer',['power','dexterity'],['endurance','resilience'],1.1,1.35,.8,'Puts everything behind the point of the spear.')}
  };
  const buildOf=f=>f.build&&BUILDS[f.loadout][f.build]||null;
  // What they do in a match is in styles.js.
  const TRAITS={
    steady:{name:'Steady',desc:'Less affected by fatigue, and keeps calm when the match turns. Morale moves less.'},
    driven:{name:'Driven',desc:'Favors heavy attacks, and they hit harder. Leads more often. Soon minds waiting for a match.'},
    patient:{name:'Patient',desc:'Lets others come, and attacks better after waiting. Waits longer for a match before minding.'},
    adaptive:{name:'Adaptive',desc:'Learns faster from what works and what fails. Attacks land more often from the second round.'},
    prodigy:{name:'Prodigy',desc:'Every skill costs 40% less XP.'},
    quick:{name:'Quick Learner',desc:'Every technique costs 30% less XP.'},
    showman:{name:'Showman',desc:'Gains extra popularity from each career match. Enjoys feasts and grudge matches. Hates to wait in a match.'},
    veteran:{name:'Veteran Instinct',desc:'Less affected by fatigue. Attacks land more often in the last round.'},
    impulsive:{name:'Impulsive',desc:'Leads often, keeps less to a plan, and is dangerous in the first eight exchanges.'},
    specialist:{name:'Specialist',desc:'Fights better with the main weapon, and learns it for less XP.'}
  };
  const LEVELS=['Locked','Learned','Practiced','Mastered'];
  // The three attacks every class starts from; see MOVES in techniques.js.
  const TECHNIQUES=Object.fromEntries(Object.entries(D.MOVES).map(([c,{base}])=>[c,base]));
  const fighter=(id,name,loadout,values,traits,levels,age,region,potential,popularity)=>{
    const attrs=Object.fromEntries(Object.keys(ATTRS).map((k,i)=>[k,values[i]]));
    const skills=Object.fromEntries([...UNIVERSAL,...CLASSES[loadout].skills].map(k=>[k,Math.round((attrs.dexterity+attrs.iq)/2+(CLASSES[loadout].skills.includes(k)?3:-3))]));
    return {id,name,loadout,attrs,skills,traits,age,region,potential,popularity,techniques:Object.fromEntries(TECHNIQUES[loadout].map((t,i)=>[t.id,levels[i]]))};
  };
  const ROSTER=[
    fighter('cassian','Cassian Vale','bulwark',[77,45,69,81,76,65,65],['steady','veteran'],[2,1,0],27,'Aurelia',84,18),
    fighter('tavia','Tavia Soren','vanguard',[56,79,75,57,58,80,80],['adaptive','prodigy'],[2,2,0],23,'Thessara',91,15),
    fighter('maro','Maro Sen','bulwark',[70,53,76,74,73,56,56],['driven','showman'],[1,2,0],25,'Aurelia',83,24),
    fighter('lyra','Lyra Venn','vanguard',[63,83,72,49,54,69,69],['patient','quick'],[2,1,1],22,'Vardania',90,12),
    fighter('sila','Sila Rook','thraex',[65,70,67,62,64,75,73],['adaptive','specialist'],[1,1,0],24,'Thessara',88,9),
    fighter('oren','Oren Ash','secutor',[75,55,81,75,78,61,65],['driven','steady'],[2,1,0],28,'Vardania',85,14),
    fighter('vira','Vira Sol','dimachaerus',[78,74,65,51,65,72,60],['impulsive','showman'],[1,2,0],23,'Aurelia',89,19),
    fighter('renn','Renn Ilex','hoplomachus',[65,67,73,69,66,70,75],['patient','quick'],[2,1,0],26,'Thessara',86,10)
  ];
  const OPPONENTS=[
    fighter('daro','Daro Flint','bulwark',[73,49,70,76,74,65,65],['patient','steady'],[2,1,1],28,'Vardania',84,20),
    fighter('nias','Nias Kestrel','vanguard',[59,78,72,52,56,77,77],['driven','showman'],[2,2,0],24,'Thessara',87,17),
    fighter('aelia','Aelia Crest','bulwark',[81,58,76,82,80,79,79],['adaptive','veteran'],[3,2,2],30,'Aurelia',92,30)
  ];
  const names=['Cato Reed','Nera Quill','Ivo Stone','Mira Dusk','Soren Pike','Vale Moss','Aris Thorn','Leto Wren','Iria Dawn','Juno Fenn','Pavo Lark','Kira Sable','Nico Glen','Rhea Flint','Taro Linn','Ena Brook','Dion Hale'];
  names.forEach((name,i)=>{
    const keys=Object.keys(CLASSES), types=Object.keys(TRAITS), base=53+(i*7)%24;
    OPPONENTS.push(fighter('rival-'+(i+1),name,keys[(i+2)%6],Array.from({length:7},(_,j)=>Math.max(40,Math.min(88,base+((i*3+j*7)%21)-10))),[types[i%types.length],types[(i+3)%types.length]],[1+i%2,1,0],22+i%9,['Aurelia','Thessara','Vardania'][i%3],Math.min(96,base+18),8+i%20));
  });
  const has=(f,t)=>Array.isArray(f.traits)?f.traits.includes(t):f.trait===t;
  const proficiency=(f,k)=>Math.min(100,(f.skills?.[k]??60)+(has(f,'specialist')&&CLASSES[f.loadout].skills[0]===k?8:0));
  const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
  /* Stars: [lowest overall, stars], best first. This table is the only place to change them.
     For display only; overall and the simulation do not use them. */
  const STARS=[[90,5],[86,4.5],[82,4],[78,3.5],[74,3],[70,2.5],[65,2],[60,1.5]];
  const starRating=overall=>(STARS.find(([least])=>overall>=least)||[0,1])[1];
  const level=(f,t)=>clamp(f.techniques?.[t.id]??(t.path||t.late?0:1),0,3);
  // The moves a class learns under one discipline.
  const treeOf=(f,skill)=>D.MOVES[f.loadout].trees[skill]||[];
  // The general disciplines that suit each class, best first. They count for more, and the first costs less.
  const FOCUS={bulwark:['defense','conditioning','control'],vanguard:['footwork','awareness','conditioning'],thraex:['awareness','footwork','defense'],secutor:['conditioning','control','footwork'],dimachaerus:['control','footwork','awareness'],hoplomachus:['defense','control','awareness']};
  /* Overall: how good a fighter is now. Six tenths are the body: the seven attributes. The rest is craft: the skills, and
     points for every stage of a technique, above all of the two attacks a fighter knows best. The weights follow what each
     was worth in 150,000 simulated matches between fighters of three worlds, so that no way of spending XP looks better
     than it fights. How somebody fights is not in it: that decides whom they trouble, not how good they are.
     The match itself never reads overall. */
  const NOW={body:.617,attributes:{power:1.05,speed:1.2,endurance:.75,resilience:1.1,strength:.5,dexterity:.75,iq:1.05},
    skills:{footwork:.95,defense:.85,conditioning:.5,awareness:.8,control:.95},own:.8,skill:1.277,best:2.39,attack:.483,move:.807,start:25.5,from:80,slope:.9};
  const attributes=Object.keys(ATTRS),RATING=NOW,total=o=>Object.values(o).reduce((a,b)=>a+b,0),BODY=total(NOW.attributes),SKILL=total(NOW.skills)+NOW.own;
  function body(f){let n=0;for(const k of attributes)n+=f.attrs[k]*NOW.attributes[k];return n/BODY;}
  const ALL=Object.fromEntries(Object.entries(D.MOVES).map(([c,{base,trees}])=>[c,[...base,...Object.values(trees).flat()]]));
  const average=f=>{let n=0;for(const k of attributes)n+=f.attrs[k];return n/attributes.length;};
  function craft(f){
    const own=CLASSES[f.loadout].skills;let n=0,best=0,next=0,moves=0;
    for(const k of UNIVERSAL)n+=proficiency(f,k)*NOW.skills[k];for(const k of own)n+=proficiency(f,k)*NOW.own/own.length;
    for(const t of ALL[f.loadout]){const l=level(f,t);if(!t.cost){moves+=l*NOW.move;continue;}moves+=l*NOW.attack;if(l>best){next=best;best=l;}else if(l>next)next=l;}
    return n/SKILL*NOW.skill+moves+(best+next)*NOW.best-NOW.start;
  }
  // Overall before rounding, and the same without what a turning point adds or takes for now.
  /* The best are good at everything at once, so above from the scale runs a little slower. That changes no order. */
  const settled=f=>{const n=body(f)*NOW.body+craft(f)*(1-NOW.body);return clamp(n>NOW.from?NOW.from+(n-NOW.from)*NOW.slope:n,0,99);};
  /* What overall was before, for careers from then; see rescale in people.js. Up to version 84 body and craft counted half
     each; from 85 to 87 almost two thirds were the body. In both, the two attributes a class lives on counted more. */
  function formerCraft(f,R){
    const mean=list=>{let n=0;for(const k of list)n+=proficiency(f,k);return n/list.length;};
    let n=mean(CLASSES[f.loadout].skills)*R.own+mean(FOCUS[f.loadout])*R.focus+mean(UNIVERSAL.filter(k=>!FOCUS[f.loadout].includes(k)))*R.rest-R.start,best=0,next=0;
    for(const t of ALL[f.loadout]){const l=level(f,t);n+=l*R.move;if(t.cost){if(l>best){next=best;best=l;}else if(l>next)next=l;}}
    return n+(best+next)*(R.attack-R.move);
  }
  const formerBody=(f,most)=>{const {lean}=CLASSES[f.loadout];let n=0;for(const k of attributes)n+=f.attrs[k]*(lean.includes(k)?most:1);return n/(attributes.length+2*(most-1));};
  // version: 1 up to version 84, 2 from 85 to 87; see craft in a career.
  function former(f,version=1){
    if(version<2)return Math.round(clamp(clamp((formerBody(f,2)+formerCraft(f,{own:.4,focus:.4,rest:.2,attack:3,move:.52,start:13}))/2,0,99)+turnBy(f),0,99));
    const n=formerBody(f,1.5)*.64+formerCraft(f,{own:.27,focus:.43,rest:.3,attack:4.5,move:1.14,start:19.2})*.36;
    return Math.round(clamp(clamp(n>76?76+(n-76)*.83:n,0,99)+turnBy(f),0,99));
  }
  const rating=f=>clamp(settled(f)+turnBy(f),0,99);
  const overall=f=>Math.round(rating(f));
  const focusFor=f=>[...FOCUS[f.loadout],...UNIVERSAL.filter(k=>!FOCUS[f.loadout].includes(k))];
  const trainedBy=f=>[...CLASSES[f.loadout].skills,...focusFor(f)];
  const treesFor=f=>[...UNIVERSAL,...CLASSES[f.loadout].skills];
  const technique=(f,id)=>ALL[f.loadout].find(t=>t.id===id);
  // The name of a technique in an old match, even one its class no longer has.
  const techniqueName=(f,id)=>id==='swing'?Styles.SWING.name:technique(f,id)?.name||D.BY_ID[id]?.name||D.FORMER[id]?.name||'';
  /* The way of fighting somebody has made their own, from what they have mastered and, less, practiced: a key of D.STYLES, or null. */
  function styleOf(f){
    const n={};let master=false;
    for(const t of knownTechniques(f)){const l=level(f,t);n[t.style]=(n[t.style]||0)+[0,0,1,3][l];master||=l===3;}
    const best=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];
    return master&&best[1]>=3?best[0]:null;
  }
  const knownTechniques=f=>ALL[f.loadout].filter(t=>level(f,t)>0);
  /* What somebody brings to a match. A turning point moves every attribute while it lasts. Preparing takes a moment, so
     it is kept for as long as nothing that matters about a fighter has changed. */
  const kept=new WeakMap();
  function mark(f){let n='';for(const k of attributes)n+=f.attrs[k]+',';for(const k in f.skills)n+=f.skills[k]+',';for(const k in f.techniques)n+=f.techniques[k];return n+(f.signature?.move||'')+turnBy(f)+(f.ways?f.ways.by+JSON.stringify(f.ways.do||0):'');}
  function prepared(f){
    const now=mark(f),old=kept.get(f);if(old?.now===now)return old.is;
    const is=Styles.prepare(shifted(f),api);kept.set(f,{now,is});return is;
  }
  const shifted=f=>{const by=Math.round(turnBy(f)/RATING.body);return {...f,turn:null,attrs:by?Object.fromEntries(attributes.map(k=>[k,clamp(f.attrs[k]+by,0,99)])):{...f.attrs},techniques:{...(f.techniques||{})},skills:{...(f.skills||{})},traits:[...(f.traits||(f.trait?[f.trait]:[]))]};};
  const side=f=>{
    const fighter=shifted(f);
    return {...Styles.fresh(prepared(f)),fighter,stamina:f.start?.stamina??100,condition:f.start?.condition??100,form:formOf(f),morale:moraleForm(f),nerve:nerveForm(f),turned:f.turn?.[0]||null,plan:null,
      stats:{attempts:0,landed:0,significant:0,blocks:0,steps:0,stands:0,counters:0,rests:0,pressure:0,knockdowns:0,techniques:{}}};
  };
  /* How a match between two would go on paper. The weights were fitted to 70,000 simulated matches, and come close to what
     thousands of matches between the same two would say. Never shown as a number: see scouting.js for what the player hears. */
  const PAPER={rating:.0407,parts:[1.271,2.241,1.786,.364,.107,-.763],point:.123};
  // plan: orders for a, to see what they would change.
  const onPaper=(a,b,plan)=>(rating(a)-rating(b))*PAPER.rating+Styles.paper(plan?Styles.ordered(prepared(a),plan):prepared(a),prepared(b)).reduce((n,x,i)=>n+x*PAPER.parts[i],0);
  // What the matchup alone is worth to a, in points of overall: how much better they do than the numbers say.
  const suits=(a,b)=>onPaper(a,b)/PAPER.point-(rating(a)-rating(b));
  // taste: what the editor of these games rewards, an id in TASTES.
  function createMatch(a,b,rng=Math.random,taste='skill'){
    if(a.id===b.id) throw Error('Choose distinct competitors.');
    const sides=[side(a),side(b)];
    Styles.study(sides[0],sides[1],Styles.studied(a,b),a.spar);Styles.study(sides[1],sides[0],Styles.studied(b,a),b.spar);
    return {sides,turn:0,round:1,dist:0,idle:0,rounds:[],events:[],done:false,winner:null,method:'',reason:'',rng,taste,mark:null};
  }
  // Give one side a plan, before the match or in a break. It holds until changed.
  function setPlan(m,i,plan){const p=cleanPlan(plan);m.sides[i].plan=hasPlan(p)?p:null;}
  // Numbers from a seed. The same seed gives the same match, as long as the plans are the same too.
  function seeded(seed){let a=seed|0;return ()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
  /* Takes up a match that was left, from what was written down about it: log is {seed, round, plans: {round: the plan
     given before it}}. Fights the rounds before log.round once more, blow for blow. each(m) runs one exchange. */
  function catchUp(m,log,each=step){
    const plan=n=>{if(Object.hasOwn(log.plans,n))setPlan(m,0,log.plans[n]||{});};
    m.rng=seeded(log.seed);plan(1);
    while(!m.done&&m.rounds.length<log.round-1){each(m);if(!m.done&&m.rounds.length===m.round)plan(m.round+1);}
    return m;
  }
  const COUNTED=['attempts','landed','significant','blocks','steps','stands','counters','pressure','knockdowns'];
  const counts=s=>Object.fromEntries(COUNTED.map(k=>[k,s.stats[k]]));
  // Seconds gone in the current round. An exchange stands for a short stretch of the round.
  const elapsed=m=>(m.turn-(m.round-1)*RULES.roundTurns)*RULES.roundSeconds/RULES.roundTurns;
  const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.round(seconds%60)).padStart(2,'0');
  const roundOver=m=>m.turn===m.round*RULES.roundTurns;
  // The running total of each view: [[a, b], ...] in the order of TASTES. Never shown to the player.
  const totals=m=>TASTES.map((_,j)=>m.rounds.reduce((t,r)=>r.cards?[t[0]+r.cards[j][0],t[1]+r.cards[j][1]]:t,[0,0]));
  function score(stats){
    return TASTES.map(t=>{
      const gap=value(t,stats[0])-value(t,stats[1]);
      if(Math.abs(gap)<SCORE.even)return [10,10];
      const low=Math.abs(gap)>=SCORE.wide?8:9;
      return gap>0?[10,low]:[low,10];
    });
  }
  // Below zero the second fighter is ahead, above it the first: with the editor, or with an undecided editor's crowd.
  function lead(m){
    const all=totals(m).map(([a,b])=>a-b),[own]=all.splice(tasteOf(m),1),crowd=all.reduce((n,x)=>n+Math.sign(x),0);
    return own||(Math.abs(crowd)===2?crowd/2:0);
  }
  // What anybody watching can tell of a round: whom the editor and the crowd (the other two views) favour.
  // 0 or 1 for a fighter, null when it is hard to say.
  const CLEAR=8;
  function leaning(m,r){
    const own=tasteOf(m),t=TASTES[own],gap=value(t,r.stats[0])-value(t,r.stats[1]),votes=r.cards.reduce((n,c,j)=>j===own?n:n+Math.sign(c[0]-c[1]),0);
    return {editor:Math.abs(gap)<CLEAR?null:gap>0?0:1,crowd:votes>1?0:votes<-1?1:null};
  }
  // The same over the whole match so far: two rounds for the first fighter are 2, two for the second -2, 0 is open.
  const favour=m=>m.rounds.reduce((n,r)=>n+(r.cards?[1,-1][leaning(m,r).editor]||0:0),0);
  function end(m,winner,method){m.done=true;m.winner=winner;m.method=method;m.reason=METHODS[method];}
  // A badly worn fighter may raise a finger at the break rather than go on.
  function yields(m,i){
    const s=m.sides[i],f=s.fighter;
    if(s.condition>25)return false;
    const ahead=lead(m)*(i?-1:1)>0;
    return m.rng()<clamp(.1+(25-s.condition)*.025-(f.attrs.resilience-60)*.006-(has(f,'driven')?.15:0)-(has(f,'steady')?.1:0)-(ahead?.3:0),0,.8);
  }
  function decide(m){
    const won=Math.sign(lead(m));if(!won)return end(m,null,'draw');
    const votes=totals(m).map(([a,b])=>Math.sign(a-b)*won);
    end(m,won>0?0:1,votes.every(v=>v>0)?'unanimous':votes.filter(v=>v<0).length===2?'split':'majority');
  }
  // Why the editor chose the winner: the count that told most in the rounds the winner took, null when the crowd decided.
  // Nothing for a draw or an early finish.
  function verdict(m){
    if(m.winner===null||isEarly(m.method))return null;
    const own=tasteOf(m),i=m.winner,{parts,says}=TASTES[own],score=totals(m)[own];
    if(score[0]===score[1])return {why:null,crowd:'decides'};
    const rounds=m.rounds.filter(r=>r.cards[own][i]>r.cards[own][1-i]),by=k=>parts[k]*rounds.reduce((n,r)=>n+r.stats[i][k]-r.stats[1-i][k],0);
    const best=keys=>keys.filter(k=>by(k)>0).sort((a,b)=>by(b)-by(a))[0],why=says[0]==='knockdowns'&&by('knockdowns')>0?'knockdowns':best(says)||best(Object.keys(parts));
    return {why,crowd:m.method==='unanimous'?'agrees':m.method==='split'?'disagrees':'divided'};
  }
  const beaten=s=>s.condition<=15&&s.unanswered>=3;
  // Settles what an exchange led to: an early finish, the end of a round, or the final bell.
  function finish(m,out){
    const [a,b]=m.sides;
    if(a.condition===0||b.condition===0)end(m,a.condition>b.condition?0:1,'spent');
    else{
      // The umpire steps in when a badly worn fighter no longer answers.
      const lost=[0,1].find(i=>beaten(m.sides[i]));
      if(out[0]||out[1])end(m,out[0]?1:0,'knockout');
      else if(lost!==undefined)end(m,1-lost,'umpire');
    }
    if(!m.done&&!roundOver(m))return;
    const stats=m.sides.map((s,i)=>{const now=counts(s);return Object.fromEntries(COUNTED.map(k=>[k,now[k]-m.mark[i][k]]));});
    const bell=!m.done;
    // A round cut short is recorded but never scored.
    m.rounds.push({round:m.round,plans:m.sides.map(s=>s.plan),stats,cards:bell?score(stats):null,condition:m.sides.map(s=>s.condition)});
    if(!bell)return;
    if(m.round===RULES.rounds)return decide(m);
    const quits=[0,1].sort((x,y)=>m.sides[x].condition-m.sides[y].condition).find(i=>yields(m,i));
    if(quits!==undefined)end(m,1-quits,'yield');
  }
  const breakGain=s=>Math.round(Math.min(100-s.stamina,Styles.breakGain(s)));
  /* One exchange. Returns what happened: beats are structured facts, which commentary.js words. left: seconds on the clock.
     gains: stamina recovered in the break before this exchange. bell: the scored round this exchange completed, if any. */
  function step(m){
    if(m.done)return null;
    const beats=[],say=(type,fighter,more)=>{beats.push({type,fighter,...more});};
    let gains=null;
    if(m.turn&&roundOver(m)){m.round++;gains=Styles.rest(m,say);const won=favour(m);m.sides.forEach((s,i)=>{s.behind=(i?-won:won)<0;});}
    if(gains||!m.turn)m.mark=m.sides.map(counts);
    m.turn++;
    finish(m,Styles.exchange(m,say));
    const bell=roundOver(m)&&m.rounds[m.round-1]?.cards?m.rounds[m.round-1]:null;
    const event={turn:m.turn,round:m.round,left:RULES.roundSeconds-elapsed(m),gains,bell,beats,dist:m.dist,meters:m.sides.map(s=>({stamina:Math.round(s.stamina),condition:s.condition,momentum:upper(s)}))};
    m.events.push(event);return event;
  }
  // Who has the upper hand, from 0 to 100, for showing.
  const upper=s=>Math.round(clamp(50+s.turn*32+s.mood*18));
  function run(m){while(!m.done)step(m);return m;}
  // The strikes that shaped a match, from its recorded exchanges: every knockdown and the
  // costliest significant strikes, at most `most` of them, in the order they happened.
  function moments(m,most=5){
    const list=[];
    for(const e of m.events)e.beats.forEach((b,i)=>{
      if(!['score','counter'].includes(b.type)||!b.significant&&e.beats[i+1]?.type!=='knockdown')return;
      const fall=e.beats[i+1]?.type==='knockdown'?e.beats[i+1]:null;
      list.push({round:e.round,left:e.left,order:list.length,fighter:b.fighter,technique:b.technique,counter:b.type==='counter',down:!!fall,amount:b.amount+(fall?fall.amount:0)});
    });
    return list.sort((a,b)=>b.down-a.down||b.amount-a.amount).slice(0,most).sort((a,b)=>a.order-b.order);
  }
  function factors(m){
    const [a,b]=m.sides;
    const lines=[];
    const loser=m.winner===null?null:m.sides[1-m.winner],name=i=>m.sides[i].fighter.name;
    const lostFirst=i=>{const c=m.rounds[0]?.cards?.[tasteOf(m)];return !!c&&c[i]<c[1-i];};
    if(m.method==='spent')lines.push(loser.fighter.name+' had no condition left.');
    else if(m.method==='knockout')lines.push(loser.fighter.name+' was floored and did not get up in time, with '+loser.condition+' condition left.');
    else if(m.method==='umpire')lines.push('The umpire stepped in with '+loser.fighter.name+' at '+loser.condition+' condition after '+loser.unanswered+' scores without reply.');
    else if(m.method==='yield')lines.push(loser.fighter.name+' yielded at the break with '+loser.condition+' condition left.');
    for(const s of m.sides){
      if(s.fighter.start)lines.push(s.fighter.name+' had not fully recovered, and began with '+s.fighter.start.condition+' condition and '+s.fighter.start.stamina+' stamina.');
      for(const [k,n] of [['morale',s.morale],['confidence',s.nerve]])if(Math.abs(n)>=.01)lines.push((n>0?'High ':'Low ')+k+' made '+s.fighter.name+'’s attacks slightly '+(n>0?'more':'less')+' accurate.');
      if(TURNING[s.turned])lines.push(s.fighter.name+(s.turned==='slump'?' was in a slump, and fought '+-TURNING.slump+' overall below their best.':' had a second wind, and fought '+TURNING.second+' overall above their best.'));
    }
    if(m.winner!==null&&lostFirst(m.winner))lines.push(name(m.winner)+' came back after losing the first round.');
    if(a.stats.knockdowns||b.stats.knockdowns)for(const s of m.sides)if(s.stats.knockdowns)lines.push(s.fighter.name+' scored '+s.stats.knockdowns+' knockdown'+(s.stats.knockdowns>1?'s':'')+'.');
    if(a.condition!==b.condition){const s=a.condition>b.condition?a:b,d=s===a?b:a;lines.push(s.fighter.name+' retained more condition ('+s.condition+' vs '+d.condition+').');}
    if(a.stats.pressure!==b.stats.pressure){const s=a.stats.pressure>b.stats.pressure?a:b,d=s===a?b:a;lines.push(s.fighter.name+' applied more pressure ('+s.stats.pressure+' vs '+d.stats.pressure+').');}
    const first=s=>s.fighter.name.split(' ')[0];
    for(const [s,d] of [[a,b],[b,a]]){
      if(s.stats.landed>=d.stats.landed+2)lines.push(s.fighter.name+' landed more clean hits ('+s.stats.landed+' vs '+d.stats.landed+').');
      if(s.stamina>=d.stamina+15)lines.push(s.fighter.name+' finished with more stamina ('+Math.round(s.stamina)+' vs '+Math.round(d.stamina)+').');
      // How the attacks of one were answered by the other.
      const [what,n]=[['blocked',d.stats.blocks],['stepped away from',d.stats.steps],['took on the armor',d.stats.stands],['countered',d.stats.counters]].sort((x,y)=>y[1]-x[1])[0];
      if(s.stats.attempts>=5&&n>=3&&n*3>=s.stats.attempts)lines.push(d.fighter.name+' '+what+' '+n+' of the '+s.stats.attempts+' attacks of '+first(s)+'.');
    }
    const at=[0,0,0];for(const e of m.events)at[e.dist]++;const most=at.indexOf(Math.max(...at)),liked=[a,b].map(s=>Math.round(s.f.near));
    lines.push('Most of it was fought '+['from far away','at middle distance','up close'][most]+(liked[0]===liked[1]?'':liked[0]===most?', where '+first(a)+' wanted it':liked[1]===most?', where '+first(b)+' wanted it':'')+'.');
    for(const s of m.sides){const [id,v]=Object.entries(s.stats.techniques).filter(([id])=>!technique(s.fighter,id)?.fx).sort((a,b)=>b[1].attempts-a[1].attempts)[0]||[];if(id)lines.push(s.fighter.name+' most-used technique: '+techniqueName(s.fighter,id)+' ('+v.attempts+' uses, '+v.success+' successful).');}
    return lines;
  }
  // One line for how a match ended. Takes a finished match or a stored history row; rows from
  // before rounds existed only carry a reason.
  const ending=h=>!h.method?h.reason:!isEarly(h.method)?METHODS[h.method]:h.method==='yield'?h.reason+' after round '+h.round:h.reason+', round '+h.round+' ('+h.time+')';
  // What a finished match leaves behind in the history.
  const summary=m=>({method:m.method,reason:m.reason,round:m.round,time:clock(elapsed(m)),cards:m.rounds.map(r=>r.cards)});
  const api={RATING,former,MOVES:D.MOVES,STYLES:D.STYLES,FORM,CONFIDENCE,TURNING,turnBy,settled,ORDERS,Styles,prepared,lean:onPaper,suits,cleanPlan,hasPlan,setPlan,seeded,catchUp,breakGain,upper,TASTES,METHODS,isEarly,totals,lead,leaning,favour,verdict,clock,elapsed,summary,ending,moments,RULES,ATTRS,DISCIPLINES,UNIVERSAL,FOCUS,CLASSES,formOf,BUILDS,buildOf,TRAITS,TECHNIQUES,LEVELS,has,proficiency,level,treesFor,focusFor,trainedBy,technique,techniqueName,treeOf,styleOf,knownTechniques,ROSTER,OPPONENTS,RATING,average,body,craft,rating,overall,STARS,starRating,createMatch,step,run,factors};
  return api;
});
