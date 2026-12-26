/* Arena simulation: pure game rules, independent of the browser. */
(function(root,factory){
  if(typeof module==='object' && module.exports) module.exports=factory(require('./techniques.js'));
  else root.Arena=factory(root.Techniques);
})(typeof globalThis!=='undefined'?globalThis:this, function(D){
  'use strict';
  const RULES={rounds:3, roundTurns:10, roundSeconds:180, maxTurns:30, maxMeter:100, trainingCap:99};
  // How hard a clean hit lands on condition. Set so that many even matches go to a verdict and many do not.
  const FORCE=.5;
  const FALL=[8,10]; // Condition lost in a knockdown: at least the first number, up to both together.
  /* Morale nudges accuracy, by at most this much. Fighters without morale (every rival) are neutral. */
  const FORM={neutral:60,range:40,accuracy:.02};
  const CONFIDENCE={neutral:50,range:50,accuracy:.04}; // The same for confidence, which everybody has; see spirit.js.
  const moraleForm=f=>Number.isFinite(f.morale)?clamp((f.morale-FORM.neutral)/FORM.range,-1,1)*FORM.accuracy:0;
  const nerveForm=f=>Number.isFinite(f.confidence)?clamp((f.confidence-CONFIDENCE.neutral)/CONFIDENCE.range,-1,1)*CONFIDENCE.accuracy:0;
  const formOf=f=>moraleForm(f)+nerveForm(f);
  // What a turning point adds to overall while it lasts. Attributes in a match move by twice as much, because they are half of overall.
  const TURNING={slump:-3,second:3};
  const turnBy=f=>f.turn&&TURNING[f.turn[0]]||0;
  // Guarding makes a knockdown less likely; swinging hard leaves a fighter open to one.
  const EXPOSED={quick:0,heavy:.02,defend:-.045,regroup:0};
  // A clean hit is significant when it costs this much condition, or this share of what was left,
  // or when it floors the opponent.
  const SIGNIFICANT={amount:8,share:.12};
  /* The editor who hosts the games decides any match that lasts the distance. Each editor rewards one
     thing, and scores every completed round by it, out of sight: 10-9 to the better fighter, 10-10 when
     the gap is below even, 10-8 from wide upwards. The crowd is the other two views,
     but it may agree or
     whistle, and an editor who cannot choose asks it. value adds up what parts say each count is worth;
     says lists the counts an editor would name as the reason, rather than one that others care more about. */
  const TASTES=[
    {id:'force',name:'Force',rewards:'hard blows and knockdowns',parts:{pressure:1,knockdowns:6},says:['knockdowns','pressure']},
    {id:'skill',name:'Skill',rewards:'clean hits and blocks',parts:{landed:5,blocks:2,pressure:.35,knockdowns:4},says:['landed','blocks']},
    {id:'courage',name:'Courage',rewards:'moving first and attacking often',parts:{initiative:2,attempts:1.5,pressure:.6,knockdowns:5},says:['initiative','attempts']}
  ];
  const SCORE={even:.3,wide:32};
  const value=(taste,r)=>Object.entries(taste.parts).reduce((n,[k,x])=>n+r[k]*x,0);
  const tasteOf=m=>Math.max(0,TASTES.findIndex(t=>t.id===m.taste));
  // The ids are kept in careers. Before there were editors, three judges voted: all, two or two against one.
  const METHODS={knockout:'Knockout',spent:'Could not continue',umpire:'Stopped by the umpire',yield:'Yielded',unanimous:'Clear verdict',majority:'Close verdict',split:'Disputed verdict',draw:'Draw','majority-draw':'Draw','split-draw':'Draw'};
  /* Fight plans. A plan is {pace, custom}. The pace shifts how often a fighter picks each kind of
     action; 'own' leaves it to the fighter, who then also reacts to who is ahead in the last round.
     custom may set exact shares for a situation: {tired:{quick:10,heavy:0,defend:40,regroup:50}}.
     Rivals have no plan and use their own judgement. */
  const PACES={
    own:{name:'Own judgement',desc:'The fighter reads the match, and takes risks or protects a lead in the last round.'},
    guarded:{name:'Guarded',desc:'More defence and rest, fewer heavy attacks. Saves strength, but an editor who rewards courage will not like it.',quick:1,heavy:.6,defend:1.6,regroup:1.1},
    pressing:{name:'Pressing',desc:'Attacks more and defends less. Costs more stamina.',quick:1.25,heavy:1.25,defend:.6,regroup:.75},
    allout:{name:'All-out',desc:'Heavy attacks above all, hardly any defence. Tires quickly.',quick:1.1,heavy:2.6,defend:.25,regroup:.45}
  };
  const KINDS={quick:'Quick attacks',heavy:'Heavy attacks',defend:'Defend',regroup:'Regroup'};
  // Checked in this order; the first that applies decides.
  const SITUATIONS={
    hurt:{name:'When hurt',desc:'35 condition or less',on:(s,d)=>s.condition<=35},
    tired:{name:'When tired',desc:'under 40 stamina',on:(s,d)=>s.stamina<40},
    finish:{name:'When they are hurt',desc:'opponent at 35 condition or less',on:(s,d)=>d.condition<=35},
    usual:{name:'The rest of the time',desc:'none of the above',on:()=>true}
  };
  // A clean copy with only known, usable values, so a stored plan can never break a match.
  function cleanPlan(plan){
    const custom={};
    for(const k of Object.keys(SITUATIONS)){
      const x=plan?.custom?.[k];if(!x)continue;
      const shares=Object.fromEntries(Object.keys(KINDS).map(q=>[q,Number.isFinite(x[q])?Math.max(0,Math.min(100,Math.round(x[q]))):0]));
      if(Object.values(shares).some(v=>v>0))custom[k]=shares;
    }
    return {pace:Object.hasOwn(PACES,plan?.pace||'')?plan.pace:'own',custom};
  }
  const hasPlan=plan=>!!plan&&(plan.pace!=='own'||Object.keys(plan.custom).length>0);
  const isEarly=method=>['knockout','spent','umpire','yield'].includes(method);
  const ATTRS={power:'Power',speed:'Speed',endurance:'Endurance',resilience:'Resilience',strength:'Strength',dexterity:'Dexterity',iq:'Combat IQ'};
  const DISCIPLINES={footwork:'Footwork',defense:'Defense',conditioning:'Conditioning',awareness:'Combat awareness',control:'Arena control',sword:'Swordsmanship',shield:'Shield handling',polearm:'Polearm mastery',dual:'Dual wielding',net:'Net mastery',armor:'Heavy armor mastery'};
  const UNIVERSAL=['footwork','defense','conditioning','awareness','control'];
  // lean: the two attributes a class lives on. They cost less to train, and a fighter shaped for them fights better; see FIT.
  // Legacy class IDs remain stable to preserve old techniques and saves.
  const CLASSES={
    bulwark:{name:'Murmillo',equipment:'Bronze blade · Tower shield · Heavy armor',desc:'Defensive specialist; protection costs stamina.',armor:1,block:.06,burden:2,impact:1,accuracy:0,color:'bronze',skills:['sword','shield','armor'],lean:['resilience','endurance']},
    vanguard:{name:'Retiarius',equipment:'Trident · Net · Light armor',desc:'Mobile, efficient scoring and control; limited protection.',armor:1,block:0,burden:0,impact:0,accuracy:.012,color:'jade',skills:['polearm','net'],lean:['speed','iq']},
    thraex:{name:'Thraex',equipment:'Curved blade · Small shield',desc:'Technical versatility and balanced scoring.',armor:0,block:.045,burden:1,impact:1,accuracy:.04,color:'bronze',skills:['sword','shield'],lean:['dexterity','speed']},
    secutor:{name:'Secutor',equipment:'Short blade · Shield · Heavy armor',desc:'Sustained scoring pressure; heavier equipment.',armor:1,block:.065,burden:2,impact:1,accuracy:.005,color:'bronze',skills:['sword','shield','armor'],lean:['endurance','speed']},
    dimachaerus:{name:'Dimachaerus',equipment:'Paired blades · Light armor',desc:'Offensive tempo; high scoring potential with little protection.',armor:0,block:0,burden:1,impact:3.4,accuracy:.04,color:'jade',skills:['dual'],lean:['power','strength']},
    hoplomachus:{name:'Hoplomachus',equipment:'Spear · Round shield',desc:'Balanced reach and guard; steady scoring opportunities.',armor:0,block:.07,burden:1,impact:0,accuracy:.05,color:'jade',skills:['polearm','shield'],lean:['dexterity','endurance']}
  };
  /* Class against class: each beats two, struggles with two and is even with one. The favoured fighter
     is more accurate and the other less, by up to MATCHUP. Skill with the main weapon sharpens the edge
     and the opponent's combat awareness dulls it. */
  const MATCHUP=.04;
  const BEATS={
    bulwark:{dimachaerus:'The tower shield stops both blades',hoplomachus:'The tower shield walks through the spear'},
    vanguard:{bulwark:'The net catches slow, heavy fighters',thraex:'The trident outreaches the curved blade'},
    thraex:{bulwark:'The curved blade hooks around the tower shield',secutor:'The curved blade hooks around the big shield'},
    secutor:{vanguard:'The smooth helmet gives the net nothing to catch',dimachaerus:'The shield closes in and leaves no room for two blades'},
    dimachaerus:{vanguard:'Two blades get inside the trident',hoplomachus:'Two blades get inside the spear'},
    hoplomachus:{thraex:'The spear keeps the short blade away',secutor:'The spear stops the chase'}
  };
  // How accuracy changes for f against d: above zero with a good matchup, below with a bad one.
  function matchup(f,d){
    const edge=(x,y)=>BEATS[x.loadout][y.loadout]?MATCHUP*clamp(1+(proficiency(x,CLASSES[x.loadout].skills[0])-proficiency(y,'awareness'))/40,.5,1.5):0;
    return edge(f,d)-edge(d,f);
  }
  /* Two fighters of the same overall are not the same fighter. One whose best attributes are those the
     class lives on is more accurate, by this much for every point they stand above the fighter's own average. */
  const FIT=.004;
  function fit(f){
    const all=Object.values(f.attrs),mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
    return clamp((mean(CLASSES[f.loadout].lean.map(k=>f.attrs[k]))-mean(all))*FIT,-.06,.06);
  }
  // How often some classes pick a kind of action, whoever the fighter is.
  const CLASS_STYLE={
    secutor:{demand:1.18,desc:'Keener on heavy attacks (+18%)'},
    dimachaerus:{demand:1.28,desc:'Keener on heavy attacks (+28%)'},
    hoplomachus:{guard:1.22,desc:'Guards more often (+22%)'}
  };
  /* Builds: ways to be a fighter of one class. up and down are attributes that run higher and lower and
     grow faster and slower; the pairs are chosen so that every build is worth about the same. style multiplies how often attacks, demanding actions and guards are chosen.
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
  // when, accuracy and impact: a trait that helps in one situation; see WHEN. told: the match says so when it does.
  const TRAITS={
    steady:{name:'Steady',desc:'Less affected by fatigue and lost momentum. Morale moves less.',fatigue:.78,tempo:.95},
    driven:{name:'Driven',desc:'Favors demanding actions; higher stamina cost. Heavy attacks hit harder. Soon minds waiting for a match.',fatigue:1,tempo:1.7,when:'heavy',impact:2.6},
    patient:{name:'Patient',desc:'Bides time: guards and regroups more often, and the next attack after that is more accurate and hits harder. Waits longer for a match before minding.',fatigue:1,tempo:.9,when:'waited',accuracy:.08,impact:1,told:true},
    adaptive:{name:'Adaptive',desc:'Favors options suited to the current exchange. More accurate from the second round.',fatigue:.9,tempo:1,when:'settled',accuracy:.03},
    prodigy:{name:'Prodigy',desc:'Every skill costs 40% less XP.'},
    quick:{name:'Quick Learner',desc:'Every technique costs 30% less XP.'},
    showman:{name:'Showman',desc:'Gains extra popularity from each career match. Enjoys feasts and grudge matches.'},
    veteran:{name:'Veteran Instinct',desc:'Reduces the accuracy penalty from fatigue. More accurate in the last round.',when:'lastRound',accuracy:.05},
    impulsive:{name:'Impulsive',desc:'More likely to select demanding actions. More accurate in the first eight exchanges.',when:'opening',accuracy:.08},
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
  /* Overall: how good a fighter is now. Almost two thirds are the body: the seven attributes, where the two the class
     lives on count one and a half times. The rest is craft: the skills of the class, those that suit it and the others, and
     points for every stage of a move, above all of the two attacks a fighter knows best. The shares follow what each was
     worth in 60,000 simulated matches between fighters whose numbers were changed at random, so that no way of spending
     XP looks better than it fights. start is taken off, so that craft runs on the same scale as the body.
     The match itself never reads overall. */
  const NOW={body:.64,lean:1.5,own:.27,focus:.43,rest:.3,attack:4.5,move:1.14,start:19.2,from:76,slope:.83};
  const attributes=Object.keys(ATTRS),BODY=attributes.length+2*(NOW.lean-1),RATING=NOW;
  function body(f){const {lean}=CLASSES[f.loadout];let n=0;for(const k of attributes)n+=f.attrs[k]*(lean.includes(k)?RATING.lean:1);return n/BODY;}
  const ALL=Object.fromEntries(Object.entries(D.MOVES).map(([c,{base,trees}])=>[c,[...base,...Object.values(trees).flat()]]));
  const average=f=>{let n=0;for(const k of attributes)n+=f.attrs[k];return n/attributes.length;};
  function craft(f,RATING=NOW){
    const c=CLASSES[f.loadout],mean=list=>{let n=0;for(const k of list)n+=proficiency(f,k);return n/list.length;};
    let n=mean(c.skills)*RATING.own+mean(FOCUS[f.loadout])*RATING.focus+mean(UNIVERSAL.filter(k=>!FOCUS[f.loadout].includes(k)))*RATING.rest-RATING.start;
    let best=0,next=0;
    for(const t of ALL[f.loadout]){const l=level(f,t);n+=l*RATING.move;if(t.cost){if(l>best){next=best;best=l;}else if(l>next)next=l;}}
    return n+(best+next)*(RATING.attack-RATING.move);
  }
  // Overall before rounding, and the same without what a turning point adds or takes for now.
  /* The best are good at everything at once, moves above all, so above from the scale runs slower. That changes no order:
     two fighters with the same overall are still as good as each other. */
  const settled=f=>{const n=body(f)*RATING.body+craft(f)*(1-RATING.body);return clamp(n>RATING.from?RATING.from+(n-RATING.from)*RATING.slope:n,0,99);};
  // What overall was up to version 84, when body and craft counted half each, for careers from before; see rescale in people.js.
  const THEN={own:.4,focus:.4,rest:.2,attack:3,move:.52,start:13};
  function former(f){const {lean}=CLASSES[f.loadout];let n=0;for(const k of attributes)n+=f.attrs[k]*(lean.includes(k)?2:1);return Math.round(clamp(clamp((n/(attributes.length+2)+craft(f,THEN))/2,0,99)+turnBy(f),0,99));}
  const rating=f=>clamp(settled(f)+turnBy(f),0,99);
  const overall=f=>Math.round(rating(f));
  const focusFor=f=>[...FOCUS[f.loadout],...UNIVERSAL.filter(k=>!FOCUS[f.loadout].includes(k))];
  const trainedBy=f=>[...CLASSES[f.loadout].skills,...focusFor(f)];
  const treesFor=f=>[...UNIVERSAL,...CLASSES[f.loadout].skills];
  const technique=(f,id)=>ALL[f.loadout].find(t=>t.id===id);
  /* How many times as often an attack gets through at this stage as when it was first learned, against an even opponent
     who guards as most do. For telling the player; a match works out the real chances. */
  const lands=(t,n)=>{const at=n=>(.58+t.accuracy+t.hit[n-1])*(1-.33*(n===3&&t.slipBest||t.slip||1));return at(n)/at(1);};
  // The name of a technique in an old match, even one its class no longer has.
  const techniqueName=(f,id)=>id==='swing'?swing.name:technique(f,id)?.name||D.BY_ID[id]?.name||D.FORMER[id]?.name||'';
  // Whoever knows no heavy attack yet can still swing as hard as they can. Nobody trains it, and a real one takes its place.
  const swing={id:'swing',name:'Wild swing',cost:11,accuracy:.01,impact:9.5,weight:8,hit:[0,0,0],exposes:true};
  // Attacks to choose from in a match.
  const ATTACKS=Object.fromEntries(Object.entries(ALL).map(([c,list])=>[c,list.filter(t=>t.cost)]));
  /* How somebody fights, from what they have mastered and, less, practiced: a key of D.STYLES, or null. */
  function styleOf(f){
    const n={};let master=false;
    for(const t of knownTechniques(f)){const l=level(f,t);n[t.style]=(n[t.style]||0)+[0,0,1,3][l];master||=l===3;}
    const best=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];
    return master&&best[1]>=3?best[0]:null;
  }
  const knownTechniques=f=>ALL[f.loadout].filter(t=>level(f,t)>0);
  // Situations in which a trait helps. c is a context from step().
  const WHEN={
    opening:c=>c.turn<=8, heavy:c=>c.act.cost>=10, settled:c=>c.round>1, lastRound:c=>c.round===RULES.rounds, waited:c=>c.s.waited
  };
  const natural=(c,key)=>c.s.fighter.traits.reduce((x,k)=>{
    const t=TRAITS[k];
    if(!t?.[key]||!WHEN[t.when](c))return x;
    if(t.told)c.used.add(k);
    return x+t[key];
  },0);
  // What the moves that are not attacks do for this fighter: {effect: {id, v, top}}. top: mastered.
  const effects=f=>Object.fromEntries(knownTechniques(f).filter(t=>t.fx).map(t=>[t.fx,{id:t.id,v:t.at[level(f,t)-1],top:level(f,t)===3}]));
  const side=f=>({
    // lost: off balance, and misses the next exchange. broken: the next attack cannot be blocked. open: easier to hit once.
    // sure: the next attack cannot miss. bleed: how many more times an open wound costs condition, null without one.
    // saved, winded and stood: how often Deflection, Second Wind and Last Stand, or their like, have come to the rescue.
    // told: helping moves the match has already mentioned.
    fx:effects(f),lost:false,broken:false,open:false,sure:false,bleed:null,saved:false,winded:0,stood:false,told:new Set(),
        snared:false,blocked:false,waited:false,fighter:{...f,turn:null,attrs:Object.fromEntries(attributes.map(k=>[k,clamp(f.attrs[k]+Math.round(turnBy(f)/RATING.body),0,99)])),techniques:{...(f.techniques||{})},skills:{...(f.skills||{})},traits:[...(f.traits||[])]},stamina:f.start?.stamina??100,condition:f.start?.condition??100,form:formOf(f),morale:moraleForm(f),nerve:nerveForm(f),turned:f.turn?.[0]||null,momentum:50,stats:{attempts:0,landed:0,blocks:0,rests:0,pressure:0,techniques:{},triggers:{},initiative:0,knockdowns:0,significant:0,choices:{quick:0,heavy:0,defend:0,regroup:0},planned:0,followed:0},unanswered:0,plan:null,repeat:{id:'',n:0}});
  // taste: what the editor of these games rewards, an id in TASTES.
  function createMatch(a,b,rng=Math.random,taste='skill'){
    if(a.id===b.id) throw Error('Choose distinct competitors.');
    return {sides:[side(a),side(b)],turn:0,round:1,rounds:[],events:[],done:false,winner:null,method:'',reason:'',rng,taste,mark:null};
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
  // Clever fighters stick to a plan; impulsive ones stray and do what they feel like.
  const discipline=f=>clamp(.7+f.attrs.iq*.003-(has(f,'impulsive')?.15:0),.5,.97);
  const kindOf=act=>act.id==='rest'||act.id==='lost'?'regroup':act.id==='guard'?'defend':act.cost>=10?'heavy':'quick';
  const trait=s=>({fatigue:(has(s.fighter,'steady')?.78:1)*(has(s.fighter,'adaptive')?.9:1)*(has(s.fighter,'veteran')?.85:1),tempo:(has(s.fighter,'driven')?1.7:1)*(has(s.fighter,'patient')?.75:1)*(has(s.fighter,'impulsive')?1.35:1)});
  const costFor=(f,act,thrift=0)=>Math.max(2,Math.round(act.cost-thrift+CLASSES[f.loadout].burden-f.attrs.endurance*.034-(proficiency(f,'conditioning')-72)*.03-proficiency(f,'conditioning')*.010-(f.attrs.strength-60)*CLASSES[f.loadout].burden*.012-(level(f,act)-1)));
  const recover={id:'rest',name:'Regroup'};
  const lostTurn={id:'lost',name:'Off balance'};
  // A signature is a little better when it matters most: in the last round.
  const SIGNATURE=.08;
  const flourish=(m,s,id)=>m.round===RULES.rounds&&s.fighter.signature?.move===id?SIGNATURE:0;
  const guard={id:'guard',name:'Guard',defense:.17,cost:0};
  // How much oftener better known moves are chosen, and the share of attacks of each kind.
  const LIKED=[1,1.3,1.8],SHARE={quick:35,heavy:13,swing:7},TRUSTED=[1,1.15,1.5];
  // Corners know what the editor likes. In the last round, whoever trails gambles
  // and whoever leads protects it. Returns 1 when behind, -1 when ahead, 0 when level.
  function urgency(m,i){
    if(m.round<RULES.rounds)return 0;
    return Math.sign(lead(m)*(i?1:-1));
  }
  const URGENCY={'1':{attack:1.25,demand:1.5,guard:.6},'0':{attack:1,demand:1,guard:1},'-1':{attack:1,demand:.75,guard:1.3}};
  // Returns {act, planned, followed}: whether a plan applied, and whether the fighter kept to it.
  function pickAction(m,i){
    const s=m.sides[i],d=m.sides[1-i],{plan}=s;
    if(s.lost)return {act:lostTurn,planned:false,followed:false};
    s.sees=d.broken;
    if(!plan)return {act:choose(s,m.rng,urgency(m,i)),planned:false,followed:false};
    const shares=plan.custom[Object.keys(SITUATIONS).find(k=>SITUATIONS[k].on(s,d))];
    if(!shares&&plan.pace==='own')return {act:choose(s,m.rng,urgency(m,i)),planned:false,followed:false};
    const followed=m.rng()<discipline(s.fighter);
    return {act:choose(s,m.rng,0,followed?{shares,pace:PACES[plan.pace]}:null),planned:true,followed};
  }
  function choose(s,rng,urgent,orders){
    const f=s.fighter,a=f.attrs,c=CLASSES[f.loadout],tr=trait(s),need=URGENCY[urgent],habit=CLASS_STYLE[f.loadout]||{};
    const own=buildOf(f)?.style,style=k=>own?.[k]||1,attack=style('attack')*need.attack,demanding=style('demand')*need.demand;
    const known=ATTACKS[f.loadout].filter(t=>level(f,t)>0);if(!known.some(t=>t.cost>=10))known.push(swing);
    const options=known.filter(t=>s.stamina>=costFor(f,t));
    const weights=options.map(t=>{
      const n=level(f,t),demand=t.cost>=10;
      return t.weight*LIKED[n-1]*(s.sees&&(demand||t.flows)?2:1)*(s.sees&&(t.breaks||t.nets)?.3:1)*(demand?habit.demand||1:1)*(.75+proficiency(f,t.skill)/240)*(demand&&s.stamina<45?1-(a.iq/100)*.4:1)*(demand?tr.tempo:1)*(has(f,'adaptive')&&demand&&s.momentum<45?1.6:1)*(demand&&s.stamina<35?.35:1)*attack*(demand?demanding:1);
    });
    // Knowing more moves changes which attacks come, not how many.
    for(const heavy of [true,false]){
      const mine=options.map((t,i)=>i).filter(i=>options[i].cost>=10===heavy),all=mine.reduce((n,i)=>n+options[i].weight,0);
      if(all)for(const i of mine)weights[i]*=(heavy?(options[mine[0]]===swing?SHARE.swing:SHARE.heavy)*TRUSTED[Math.max(...mine.map(i=>level(f,options[i])))-1]:SHARE.quick)/all;
    }
    options.push(guard,recover);
    weights.push((8+proficiency(f,'defense')*.12+c.block*30)*(has(f,'patient')?1.3:1)*style('guard')*(habit.guard||1)*need.guard,Math.max(1,(55-s.stamina)*1.8)*(has(f,'patient')?1.2:1));
    if(s.stamina<8)return recover;
    if(orders){
      const kinds=options.map(kindOf),{shares,pace}=orders;
      if(shares){
        // Shares split between kinds; within a kind the fighter still picks the move.
        const sums={};kinds.forEach((k,i)=>{sums[k]=(sums[k]||0)+weights[i];});
        if(kinds.some(k=>shares[k]>0))kinds.forEach((k,i)=>{weights[i]*=shares[k]/sums[k];});
      }else if(pace.quick)kinds.forEach((k,i)=>{weights[i]*=pace[k];});
    }
    let x=rng()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<weights.length;i++){x-=weights[i];if(x<0)return options[i];}
    return recover;
  }
  const COUNTED=['attempts','landed','significant','blocks','pressure','initiative','knockdowns'];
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
  const breakGain=s=>Math.min(100-s.stamina,Math.round(8+s.fighter.attrs.endurance*.14+proficiency(s.fighter,'conditioning')*.06+(s.fx.legs?.v||0)));
  // The break: some breath comes back and momentum settles. Lost condition does not return.
  function rest(m){
    m.round++;
    return m.sides.map(s=>{
      const gain=breakGain(s);
      const x=s.fx.wind,again=x&&s.winded<(x.top?2:1)&&s.condition>0&&s.condition<80;
      if(x){const u=s.stats.techniques[x.id]??={attempts:0,success:0};u.attempts++;if(again){s.winded++;u.success++;s.condition=clamp(s.condition+x.v);s.healed=x;}}
      s.lost=s.broken=s.open=false;s.bleed=null;s.sure=!!s.fx.legs?.top;
      s.stamina+=gain;s.momentum=50+(s.momentum-50)*.5;s.snared=false;s.blocked=false;s.waited=false;s.unanswered=0;return gain;
    });
  }
  function step(m){
    if(m.done)return null;
    const rng=m.rng,[a,b]=m.sides;
    const gains=m.turn&&roundOver(m)?rest(m):null;
    if(gains||!m.turn)m.mark=m.sides.map(counts);
    m.turn++;
    const down=[false,false],out=[false,false]; // out: did not get up again.
    const picks=m.sides.map((_,i)=>pickAction(m,i)),actions=picks.map(p=>p.act);
    for(const s of m.sides)s.lost=false;
    m.sides.forEach((s,i)=>{if(actions[i]!==lostTurn)s.stats.choices[kindOf(actions[i])]++;s.stats.planned+=picks[i].planned;s.stats.followed+=picks[i].followed;});
    const flat=s=>(m.round===1&&s.fx.start?.top?.35:0)-(s.snared?.2:0);
    const initiative=clamp(.5+(a.fighter.attrs.speed-b.fighter.attrs.speed)/240+(proficiency(a.fighter,'footwork')-proficiency(b.fighter,'footwork'))/500+(a.momentum-b.momentum)/500+flat(a)-flat(b),.18,.82);
    const order=rng()<initiative?[0,1]:[1,0];
    m.sides[order[0]].stats.initiative++;
    const snared=m.sides.map(s=>s.snared);m.sides.forEach(s=>{s.snared=false;});
    // Beats are structured facts about the exchange. commentary.js words them.
    const beats=[],details=[],stands=[];
    if(gains)m.sides.forEach((s,i)=>{if(s.healed){beats.push({type:'move',fighter:i,technique:s.healed.id,gain:s.healed.v,top:s.healed.top&&s.winded===2});s.healed=null;}});
    const contexts=m.sides.map((s,i)=>({s,d:m.sides[1-i],act:actions[i],first:order[0]===i,turn:m.turn,round:m.round,used:new Set()}));
    const trigger=(i,id)=>{const t=m.sides[i].stats.triggers;t[id]=(t[id]||0)+1;};
    const apply=(i,amount)=>{
      const s=m.sides[i],d=m.sides[1-i],stand=d.fx.stand;let actual=Math.min(d.condition,amount);
      if(stand&&!d.stood&&actual===d.condition&&actual>1){d.stood=true;actual=clamp(actual-stand.v,1,actual-1);stands.push(1-i);}
      d.condition=clamp(d.condition-actual);s.stats.pressure+=actual;return actual;
    };
    // Reports traits that affected the action just resolved.
    const report=()=>contexts.forEach((c,i)=>{
      for(const id of c.used){if(!m.sides[i].stats.triggers[id])beats.push({type:'edge',fighter:i,technique:id});trigger(i,id);}
      c.used.clear();
    });
    const tally=(i,id,worked)=>{const u=m.sides[i].stats.techniques[id]??={attempts:0,success:0};u.attempts++;if(worked)u.success++;};
    // Whether the move behind an effect works this time. Undefined when the fighter does not know it.
    const works=(i,key,extra=0)=>{const s=m.sides[i],x=s.fx[key];if(!x)return;const yes=rng()<x.v+extra+flourish(m,s,x.id);tally(i,x.id,yes);return yes&&x;};
    // How much harder a move makes a hit, a little more for a signature in the last round.
    const strength=(s,x)=>x.v*(flourish(m,s,x.id)?1.25:1);
    // A line of its own for a move. says picks the words when the move can do more than one thing; top: only because it is mastered.
    const moved=(i,id,extra)=>beats.push({type:'move',fighter:i,technique:id,...extra});
    // A move that helps without a chance of its own. Only the first time in a match is worth a line.
    const helps=(i,x)=>{const {told}=m.sides[i];tally(i,x.id,true);if(!told.has(x.id)){told.add(x.id);moved(i,x.id,{top:x.top});}};
    const blow=(i,base)=>apply(i,Math.max(1,Math.round((base+m.sides[i].fighter.attrs.power*.03+rng()*3)*FORCE)));
    if(gains)m.sides.forEach((s,i)=>{if(s.fx.legs)helps(i,s.fx.legs);});
    // Whoever is knocked down may be back up at once.
    const fall=i=>{
      const up=works(i,'rise');if(!up){down[i]=true;return false;}
      moved(i,up.id,{amount:up.top?blow(i,4):0,top:up.top});return true;
    };
    // After somebody missed: a step aside, and a strike back.
    const afterMiss=i=>{const hit=m.sides[1-i].condition>0&&works(i,'slip');if(hit){if(hit.top)m.sides[1-i].lost=true;moved(i,hit.id,{amount:blow(i,5),top:hit.top});}};
    // After a block: the shield may trap the weapon, or the blade answers.
    const afterBlock=(i)=>{
      const s=m.sides[i],d=m.sides[1-i];
      if(d.condition===0)return;
      const trap=works(i,'trap');
      if(trap){d.lost=true;return moved(i,trap.id,{amount:trap.top?blow(i,8):0,top:trap.top});}
      const hit=works(i,'answer',(proficiency(s.fighter,'defense')-75)*.003);if(!hit)return;
      const perfect=works(i,'perfect');
      const amount=blow(i,6)+(perfect?blow(i,6):0);
      if(hit.top)d.lost=true;
      if(perfect){s.momentum=clamp(s.momentum+20);d.momentum=clamp(d.momentum-20);}
      moved(i,perfect?perfect.id:hit.id,{amount,top:perfect?perfect.top:hit.top});
      if(perfect&&perfect.top&&d.condition>0){s.stats.knockdowns++;const n=apply(i,3);moved(i,perfect.id,{says:'floors',amount:n});if(d.condition>0)fall(1-i);}
    };
    const regroup=(i,forced)=>{
      const s=m.sides[i],gain=Math.min(100-s.stamina,Math.round(8+s.fighter.attrs.endurance*.14+proficiency(s.fighter,'conditioning')*.05));
      s.stamina=clamp(s.stamina+gain);s.stats.rests++;beats.push({type:'rest',fighter:i,gain,forced});
    };
    const held=[false,false]; // Kept too far away to act.
    for(const i of order){
      const s=m.sides[i],d=m.sides[1-i],at=s.fighter.attrs,dt=d.fighter.attrs,c=CLASSES[s.fighter.loadout],dc=CLASSES[d.fighter.loadout];
      if(s.condition===0||d.condition===0)break;
      if(down[i]||held[i])continue; // Floored, or kept away, before getting to act.
      const act=actions[i],tr=trait(s),mine=contexts[i],theirs=contexts[1-i];
      if(act.id==='rest'){regroup(i,false);s.momentum=clamp(s.momentum+3);continue;}
      if(act.id==='guard'){s.stamina=clamp(s.stamina+Math.round(3+at.endurance*.035));beats.push({type:'guard',fighter:i});continue;}
      if(act.id==='lost'){beats.push({type:'lost',fighter:i});continue;}
      const n=level(s.fighter,act);
      const use=s.stats.techniques[act.id]??={attempts:0,success:0};
      const blood=s.condition<50&&s.fx.blood,cost=costFor(s.fighter,act,blood?.top?2:0);
      if(s.stamina<cost){mine.used.clear();regroup(i,true);continue;}
      const fatigue=(100-s.stamina)/100;
      // The same move again and again gets read, sooner by a clever opponent.
      s.repeat=s.repeat.id===act.id?{id:act.id,n:s.repeat.n+1}:{id:act.id,n:1};
      const read=Math.min(.12,Math.max(0,s.repeat.n-2)*.025)*dt.iq/70;
      const chance=clamp(.55+(at.dexterity-dt.speed)*.003+(proficiency(s.fighter,act.skill)-proficiency(d.fighter,'footwork'))*.002+(at.iq-60)*.001+(at.iq-dt.iq)*.0012+(proficiency(s.fighter,'awareness')-60)*.001+matchup(s.fighter,d.fighter)+fit(s.fighter)+natural(mine,'accuracy')+c.accuracy+act.accuracy+s.form+act.hit[n-1]+flourish(m,s,act.id)+(d.open?.10:0)-fatigue*.25*tr.fatigue+(s.momentum-50)*.002-(d.fx.away?.v||0)-(snared[i]?.10:0)-read,.15,.94);
      const block=clamp(.09+proficiency(d.fighter,'defense')*.0025+(dt.resilience-60)*.001+(dt.strength-60)*.0007+(proficiency(d.fighter,'shield')-60)*.0006+dc.block+(actions[1-i]===guard?guard.defense:0)-(100-d.stamina)*.002,.04,.80);
      // What this hit gains from other moves, each in its own moment.
      const {fx}=s,broken=d.broken,crush=broken&&fx.crush,push=s.blocked&&fx.push,spring=s.waited&&fx.spring,salt=d.bleed&&fx.salt,first=mine.first&&fx.first,streak=d.unanswered>0&&fx.streak;
      const helped=[crush,push,spring,salt,first,streak,blood,m.round===1&&fx.start].filter(Boolean),sure=s.sure||!!crush?.top;
      s.sure=d.broken=d.open=false;
      // Against a broken guard nothing is blocked.
      const guardLeft=broken||push?.top?0:n===3&&act.slipBest||act.slip||1,soak=act.cost>=10&&d.fx.soak;
      const force=helped.reduce((x,e)=>x+strength(s,e)*(e===streak?Math.min(3,d.unanswered):1),0)+(act.feint&&fx.fool?fx.fool.v:0)+natural(mine,'impact')-(soak?strength(d,soak):0);
      report();s.blocked=false;s.waited=false;
      s.stamina=clamp(s.stamina-cost);use.attempts++;s.stats.attempts++;
      const note={fighter:i,technique:act.id,mastery:n,accuracy:Math.round(chance*100),block:Math.round(block*100),staminaCost:cost, outcome:''};
      details.push(note);
      const beat=(type,extra)=>beats.push({type,fighter:i,technique:act.id,cost,...extra});
      if(rng()>=chance&&!sure){
        if(act.exposes&&n<3)s.open=true;
        note.outcome='miss';s.momentum=clamp(s.momentum-5);beat('miss');
        const {away}=d.fx;if(away){if(away.top)s.stamina=clamp(s.stamina-3);helps(1-i,away);}
        afterMiss(1-i);continue;
      }
      // Once a match, a mastered Deflection turns away a blow that was landing.
      const saves=d.fx.turn?.top&&!d.saved&&act.cost>=10;
      if(rng()<block*guardLeft||saves){
        note.outcome='block';d.stats.blocks++;d.blocked=true;d.unanswered=0;d.stamina=clamp(d.stamina-2);d.momentum=clamp(d.momentum+5);s.momentum=clamp(s.momentum-4);beat('block');
        const turn=d.fx.turn;
        if(turn){s.stamina=clamp(s.stamina-Math.round(turn.v));tally(1-i,turn.id,true);if(saves){d.saved=true;moved(1-i,turn.id,{top:true});}}
        if(act.breaksBlocked&&n===3){d.broken=true;moved(i,act.id,{says:'breaks',top:true});}
        if(!saves)afterBlock(1-i);
        continue;
      }
      const pressure=Math.max(1,Math.round((act.impact+4.3+(at.power-72)*.08+c.impact-dc.armor-(proficiency(d.fighter,'armor')-60)*.015-fatigue*2+(at.strength-72)*.06+.2-(dt.resilience-60)*.025+(proficiency(s.fighter,'control')-72)*.032+.2+.2+rng()*4+force)*FORCE));
      const had=d.condition,actual=apply(i,pressure),significant=actual>=SIGNIFICANT.amount||actual>=had*SIGNIFICANT.share;
      if(significant)s.stats.significant++;
      s.stats.landed++;use.success++;note.outcome='score';s.unanswered=0;d.unanswered++;
      s.momentum=clamp(s.momentum+7);d.momentum=clamp(d.momentum-5*(has(d.fighter,'steady')?.6:1));
      d.stamina=clamp(d.stamina-(act.drain||0)-(n===3&&act.drainBest||0)-(salt?.top?3:0)-(spring?.top?5:0)-(streak?.top&&d.unanswered>2?4:0));
      if(crush){tally(i,crush.id,true);moved(i,crush.id,{top:crush.top});}
      for(const x of helped)if(x!==crush)helps(i,x);
      if(soak){if(soak.top)s.stamina=clamp(s.stamina-5);helps(1-i,soak);}
      beat('score',{amount:actual,significant,...(n===3?{top:true}:{})});
      if(d.condition===0)continue;
      // Any clean hit may floor an opponent, more easily one who is worn or tired. The fall
      // costs condition too, which is how a match can turn or end out of nowhere.
      if(rng()<clamp(.035+(actual-5)*.008+(60-d.condition)*.0008+(50-d.stamina)*.0006-(dt.resilience-60)*.001+EXPOSED[kindOf(actions[1-i])]+(first?.top?.04:0)+(act.topple?act.topple[n-1]:0),.005,act.topple?.45:.22)){
        const amount=apply(i,Math.round(FALL[0]+rng()*FALL[1]));
        s.stats.knockdowns++;out[1-i]=d.condition>0&&rng()<clamp(.2+(80-d.condition)*.006-(dt.resilience-60)*.005,.03,.6);d.stamina=clamp(d.stamina-6);d.momentum=clamp(d.momentum-12);
        if(!significant){s.stats.significant++;beats[beats.length-1].significant=true;}
        beats.push({type:'knockdown',fighter:i,amount});
        if(d.condition===0)continue;
        if(fall(1-i)){down[1-i]=out[1-i]=false;continue;}
        if(act.pounce&&n===3)moved(i,act.id,{says:'pounces',amount:blow(i,5),top:true});
        continue;
      }
      // A mastered move may open the guard, and Guard Break, or its like, helps it.
      if(act.breaks&&rng()<(n===3?act.breaks+flourish(m,s,act.id):0)+(fx.crush?.12:0)){d.broken=true;moved(i,act.id,{says:'breaks',top:n===3});}
      if(act.feint&&s.fx.fool){const x=s.fx.fool,frozen=x.top&&rng()<.45;tally(i,x.id,true);if(frozen){d.lost=true;moved(i,x.id,{top:true});}}
      if(act.flows){
        const more=works(i,'again',(proficiency(s.fighter,'control')-75)*.003);
        if(more){
          moved(i,more.id,{amount:blow(i,more.top?7:4),top:more.top});
          const storm=d.condition>0&&works(i,'storm');
          if(storm){moved(i,storm.id,{amount:blow(i,12),top:storm.top});if(storm.top)d.lost=true;}
        }
      }
      if(act.nets&&rng()<act.nets[n-1]+flourish(m,s,act.id)){d.snared=d.broken=true;if(n===3)d.lost=true;moved(i,act.id,{says:'nets',top:n===3});}
      if(!d.bleed&&d.condition>0){const cut=works(i,'bleed');if(cut){d.bleed=cut.top?RULES.roundTurns:3;moved(i,cut.id,{top:cut.top});}}
      if(mine.first&&d.condition>0){const far=works(i,'hold');if(far){held[1-i]=true;if(far.top)d.stamina=clamp(d.stamina-6);moved(i,far.id,{top:far.top});}}
    }
    // An open wound costs condition every second exchange.
    m.sides.forEach((d,i)=>{if(!d.bleed||m.turn%2||!d.condition||!m.sides[1-i].condition)return;d.bleed--;moved(1-i,m.sides[1-i].fx.bleed.id,{says:'bleeds',amount:apply(1-i,2)});if(!d.bleed)d.bleed=null;});
    // Whoever should have been finished is still there, and may strike back. The umpire and the count are too late as well.
    m.sides.forEach((s,i)=>{
      const x=s.fx.stand;if(!x||m.sides[1-i].condition===0||!s.condition)return;
      let gain=0;
      if(!s.stood&&(out[i]||beaten(s))){s.stood=true;gain=Math.min(100-s.condition,x.v);s.condition+=gain;}else if(!stands.includes(i))return;
      s.unanswered=0;out[i]=false;tally(i,x.id,true);moved(i,x.id,{gain,amount:x.top?blow(i,7):0,top:x.top});
    });
    // A turn spent on guard or on rest. An attack uses it up.
    m.sides.forEach((s,i)=>{if(kindOf(actions[i])==='defend'||kindOf(actions[i])==='regroup')s.waited=true;});
    finish(m,out);
    // left: seconds on the clock. gains: stamina recovered in the break before this exchange.
    // bell: the scored round this exchange completed, if any.
    const bell=roundOver(m)&&m.rounds[m.round-1]?.cards?m.rounds[m.round-1]:null;
    const event={turn:m.turn,round:m.round,left:RULES.roundSeconds-elapsed(m),gains,bell,actions:actions.map(t=>t.id),beats,details,meters:m.sides.map(s=>({stamina:s.stamina,condition:s.condition,momentum:Math.round(s.momentum)}))};
    m.events.push(event);return event;
  }
  function run(m){while(!m.done)step(m);return m;}
  // The strikes that shaped a match, from its recorded exchanges: every knockdown and the
  // costliest significant strikes, at most `most` of them, in the order they happened.
  function moments(m,most=5){
    const list=[];
    for(const e of m.events)e.beats.forEach((b,i)=>{
      if(b.type!=='score'||!b.significant)return;
      const fall=e.beats[i+1]?.type==='knockdown'?e.beats[i+1]:null;
      list.push({round:e.round,left:e.left,order:list.length,fighter:b.fighter,technique:b.technique,down:!!fall,amount:b.amount+(fall?fall.amount:0)});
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
    for(const s of m.sides)if(s.stats.planned){const c=s.stats.choices;lines.push(s.fighter.name+' kept to the plan in '+s.stats.followed+' of '+s.stats.planned+' exchanges. Choices over the whole match: '+c.quick+' quick attacks, '+c.heavy+' heavy attacks, '+c.defend+' defending, '+c.regroup+' regrouping.');}
    for(const s of m.sides){
      if(s.fighter.start)lines.push(s.fighter.name+' had not fully recovered, and began with '+s.fighter.start.condition+' condition and '+s.fighter.start.stamina+' stamina.');
      for(const [k,n] of [['morale',s.morale],['confidence',s.nerve]])if(Math.abs(n)>=.01)lines.push((n>0?'High ':'Low ')+k+' made '+s.fighter.name+'’s attacks slightly '+(n>0?'more':'less')+' accurate.');
      if(TURNING[s.turned])lines.push(s.fighter.name+(s.turned==='slump'?' was in a slump, and fought '+-TURNING.slump+' overall below their best.':' had a second wind, and fought '+TURNING.second+' overall above their best.'));
    }
    if(m.winner!==null&&lostFirst(m.winner))lines.push(name(m.winner)+' came back after losing the first round.');
    if(a.stats.knockdowns||b.stats.knockdowns)for(const s of m.sides)if(s.stats.knockdowns)lines.push(s.fighter.name+' scored '+s.stats.knockdowns+' knockdown'+(s.stats.knockdowns>1?'s':'')+'.');
    if(a.condition!==b.condition){const s=a.condition>b.condition?a:b,d=s===a?b:a;lines.push(s.fighter.name+' retained more condition ('+s.condition+' vs '+d.condition+').');}
    if(a.stats.pressure!==b.stats.pressure){const s=a.stats.pressure>b.stats.pressure?a:b,d=s===a?b:a;lines.push(s.fighter.name+' applied more pressure ('+s.stats.pressure+' vs '+d.stats.pressure+').');}
    for(const [s,d] of [[a,b],[b,a]]){
      if(s.stats.blocks>=d.stats.blocks+2)lines.push(s.fighter.name+' recorded more blocks ('+s.stats.blocks+' vs '+d.stats.blocks+').');
      if(s.stats.landed>=d.stats.landed+2)lines.push(s.fighter.name+' landed more clean hits ('+s.stats.landed+' vs '+d.stats.landed+').');
      if(s.stamina>=d.stamina+15)lines.push(s.fighter.name+' finished with more stamina ('+s.stamina+' vs '+d.stamina+').');
    }
    if(!lines.length)lines.push('Neither competitor built a large advantage in blocks, clean hits or remaining stamina.');
    for(const s of m.sides){const entries=Object.entries(s.stats.techniques).filter(([id])=>!technique(s.fighter,id)?.fx).sort((a,b)=>b[1].attempts-a[1].attempts);if(entries.length){const [id,v]=entries[0];lines.push(s.fighter.name+' most-used technique: '+techniqueName(s.fighter,id)+' ('+v.attempts+' uses, '+v.success+' successful).');}}
    for(const s of m.sides){const [id,n]=Object.entries(s.stats.triggers).sort((a,b)=>b[1]-a[1])[0]||[];if(n>=2)lines.push(s.fighter.name+' drew on '+TRAITS[id].name+' '+n+' times.');}
    return lines;
  }
  // One line for how a match ended. Takes a finished match or a stored history row; rows from
  // before rounds existed only carry a reason.
  const ending=h=>!h.method?h.reason:!isEarly(h.method)?METHODS[h.method]:h.method==='yield'?h.reason+' after round '+h.round:h.reason+', round '+h.round+' ('+h.time+')';
  // What a finished match leaves behind in the history.
  const summary=m=>({method:m.method,reason:m.reason,round:m.round,time:clock(elapsed(m)),cards:m.rounds.map(r=>r.cards)});
  return {RATING,former,MOVES:D.MOVES,STYLES:D.STYLES,FORM,CONFIDENCE,TURNING,turnBy,settled,PACES,KINDS,SITUATIONS,cleanPlan,hasPlan,setPlan,seeded,catchUp,discipline,breakGain,TASTES,METHODS,isEarly,totals,lead,leaning,favour,verdict,clock,elapsed,summary,ending,moments,RULES,ATTRS,DISCIPLINES,UNIVERSAL,FOCUS,CLASSES,BEATS,MATCHUP,matchup,fit,formOf,CLASS_STYLE,BUILDS,buildOf,TRAITS,TECHNIQUES,LEVELS,has,proficiency,level,treesFor,focusFor,trainedBy,technique,techniqueName,lands,treeOf,styleOf,knownTechniques,ROSTER,OPPONENTS,RATING,average,body,craft,rating,overall,STARS,starRating,createMatch,step,run,factors};
});
