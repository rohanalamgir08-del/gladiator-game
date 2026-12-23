/* Arena simulation: pure game rules, independent of the browser. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.Arena=api;
})(typeof globalThis!=='undefined'?globalThis:this, function(){
  'use strict';
  const RULES={maxTurns:30, maxMeter:100, trainingCap:99};
  const ATTRS={power:'Power',speed:'Speed',endurance:'Endurance',resilience:'Resilience',strength:'Strength',dexterity:'Dexterity',iq:'Combat IQ'};
  const DISCIPLINES={footwork:'Footwork',defense:'Defense',conditioning:'Conditioning',awareness:'Combat awareness',control:'Arena control',sword:'Swordsmanship',shield:'Shield handling',polearm:'Polearm mastery',dual:'Dual wielding',net:'Net mastery',armor:'Heavy armor mastery'};
  const UNIVERSAL=['footwork','defense','conditioning','awareness','control'];
  // Legacy class IDs remain stable to preserve old techniques and saves.
  const CLASSES={
    bulwark:{name:'Murmillo',equipment:'Bronze blade · Tower shield · Heavy armor',desc:'Defensive specialist; protection costs stamina.',armor:1,block:.09,burden:2,impact:1,accuracy:0,color:'bronze',skills:['sword','shield','armor']},
    vanguard:{name:'Retiarius',equipment:'Trident · Net · Light armor',desc:'Mobile, efficient scoring and control; limited protection.',armor:0,block:0,burden:0,impact:0,accuracy:.05,color:'jade',skills:['polearm','net']},
    thraex:{name:'Thraex',equipment:'Curved blade · Small shield',desc:'Technical versatility and balanced scoring.',armor:0,block:.045,burden:1,impact:0,accuracy:.04,color:'bronze',skills:['sword','shield']},
    secutor:{name:'Secutor',equipment:'Short blade · Shield · Heavy armor',desc:'Sustained scoring pressure; heavier equipment.',armor:1,block:.065,burden:2,impact:1,accuracy:.015,color:'bronze',skills:['sword','shield','armor']},
    dimachaerus:{name:'Dimachaerus',equipment:'Paired blades · Light armor',desc:'Offensive tempo; high scoring potential with little protection.',armor:0,block:0,burden:1,impact:2,accuracy:.015,color:'jade',skills:['dual']},
    hoplomachus:{name:'Hoplomachus',equipment:'Spear · Round shield',desc:'Balanced reach and guard; steady scoring opportunities.',armor:0,block:.055,burden:1,impact:0,accuracy:.05,color:'jade',skills:['polearm','shield']}
  };
  const TRAITS={
    steady:{name:'Steady',desc:'Less affected by fatigue and lost momentum.',fatigue:.78,tempo:.95},
    driven:{name:'Driven',desc:'Favors demanding actions; higher stamina cost.',fatigue:1,tempo:1.7},
    patient:{name:'Patient',desc:'Regroups and uses defensive actions more often.',fatigue:1,tempo:.75},
    adaptive:{name:'Adaptive',desc:'Favors options suited to the current exchange.',fatigue:.9,tempo:1},
    prodigy:{name:'Prodigy',desc:'Gains two discipline proficiency per training point.'},
    quick:{name:'Quick Learner',desc:'Technique upgrades cost one fewer training point.'},
    showman:{name:'Showman',desc:'Gains extra popularity from each career match.'},
    veteran:{name:'Veteran Instinct',desc:'Reduces the accuracy penalty from fatigue.'},
    impulsive:{name:'Impulsive',desc:'More likely to select demanding actions.'},
    specialist:{name:'Specialist',desc:'Receives a proficiency bonus in the first class discipline.'}
  };
  const LEVELS=['Locked','Learned','Practiced','Mastered'];
  const TECHNIQUES={
    bulwark:[
      {id:'bronze',name:'Bronze Rhythm',family:'Shield discipline',skill:'sword',desc:'Reliable scoring with modest stamina cost.',cost:7,accuracy:.07,impact:5,weight:34},
      {id:'anchor',name:'Anchor',family:'Arena control',skill:'control',desc:'Costly scoring that builds momentum.',cost:11,accuracy:-.04,impact:8,weight:16,momentum:12},
      {id:'citadel',name:'Citadel',family:'Shield discipline',skill:'shield',desc:'Improves guard for the exchange.',cost:5,weight:15,defense:.24,requires:'bronze',minSkill:60}
    ],
    vanguard:[
      {id:'spark',name:'Silver Spark',family:'Polearm discipline',skill:'polearm',desc:'Efficient scoring that favors precision.',cost:6,accuracy:.12,impact:4,weight:34},
      {id:'tide',name:'Turning Tide',family:'Arena control',skill:'net',desc:'Variable scoring that recovers momentum.',cost:10,accuracy:.02,impact:7,weight:16,momentum:14},
      {id:'drift',name:'Ember Drift',family:'Polearm discipline',skill:'footwork',desc:'Defensive option with modest stamina cost.',cost:4,weight:15,defense:.19,requires:'spark',minSkill:60}
    ]
  };
  for(const [key,ids,names,skills,mods] of [
    ['thraex',['arc','prism','veil'],['Copper Arc','Prism','Veil'],['sword','awareness','shield'],[.09,5,.025,7,.20]],
    ['secutor',['forge','surge','rampart'],['Forge','Surge','Rampart'],['sword','control','armor'],[.06,5,-.02,8,.22]],
    ['dimachaerus',['echo','flare','mirror'],['Twin Echo','Flare','Mirror'],['dual','control','footwork'],[.075,5,-.015,8,.16]],
    ['hoplomachus',['orbit','crest','haven'],['Orbit','Crest','Haven'],['polearm','control','shield'],[.085,5,0,7,.21]]
  ]){
    TECHNIQUES[key]=[
      {id:ids[0],name:names[0],family:DISCIPLINES[skills[0]],skill:skills[0],desc:'Reliable scoring option.',cost:7,accuracy:mods[0],impact:mods[1],weight:34},
      {id:ids[1],name:names[1],family:DISCIPLINES[skills[1]],skill:skills[1],desc:'Demanding scoring option that builds momentum.',cost:11,accuracy:mods[2],impact:mods[3],weight:16,momentum:12},
      {id:ids[2],name:names[2],family:DISCIPLINES[skills[2]],skill:skills[2],desc:'Guard-focused option.',cost:5,weight:15,defense:mods[4],requires:ids[0],minSkill:60}
    ];
  }
  const fighter=(id,name,loadout,values,traits,levels,age,region,potential,popularity)=>{
    const attrs=Object.fromEntries(Object.keys(ATTRS).map((k,i)=>[k,values[i]]));
    const skills=Object.fromEntries([...UNIVERSAL,...CLASSES[loadout].skills].map(k=>[k,Math.round((attrs.dexterity+attrs.iq)/2+(CLASSES[loadout].skills.includes(k)?3:-3))]));
    return {id,name,loadout,attrs,skills,traits,age,region,potential,popularity,techniques:Object.fromEntries(TECHNIQUES[loadout].map((t,i)=>[t.id,levels[i]]))};
  };
  const ROSTER=[
    fighter('cassian','Cassian Vale','bulwark',[77,45,69,81,76,65,65],['steady','veteran'],[2,1,0],27,'Aurelia',84,18),
    fighter('tavia','Tavia Soren','vanguard',[56,79,75,57,58,80,80],['adaptive','prodigy'],[2,2,0],23,'Vespera',91,15),
    fighter('maro','Maro Sen','bulwark',[70,53,76,74,73,56,56],['driven','showman'],[1,2,0],25,'Aurelia',83,24),
    fighter('lyra','Lyra Venn','vanguard',[63,83,72,49,54,69,69],['patient','quick'],[2,1,1],22,'Nerath',90,12),
    fighter('sila','Sila Rook','thraex',[65,70,67,62,64,75,73],['adaptive','specialist'],[1,1,0],24,'Vespera',88,9),
    fighter('oren','Oren Ash','secutor',[75,55,81,75,78,61,65],['driven','steady'],[2,1,0],28,'Nerath',85,14),
    fighter('vira','Vira Sol','dimachaerus',[78,74,65,51,65,72,60],['impulsive','showman'],[1,2,0],23,'Aurelia',89,19),
    fighter('renn','Renn Ilex','hoplomachus',[65,67,73,69,66,70,75],['patient','quick'],[2,1,0],26,'Vespera',86,10)
  ];
  const OPPONENTS=[
    fighter('daro','Daro Flint','bulwark',[73,49,70,76,74,65,65],['patient','steady'],[2,1,1],28,'Nerath',84,20),
    fighter('nias','Nias Kestrel','vanguard',[59,78,72,52,56,77,77],['driven','showman'],[2,2,0],24,'Vespera',87,17),
    fighter('aelia','Aelia Crest','bulwark',[81,58,76,82,80,79,79],['adaptive','veteran'],[3,2,2],30,'Aurelia',92,30)
  ];
  const names=['Cato Reed','Nera Quill','Ivo Stone','Mira Dusk','Soren Pike','Vale Moss','Aris Thorn','Leto Wren','Iria Dawn','Juno Fenn','Pavo Lark','Kira Sable','Nico Glen','Rhea Flint','Taro Linn','Ena Brook','Dion Hale'];
  names.forEach((name,i)=>{
    const keys=Object.keys(CLASSES), types=Object.keys(TRAITS), base=53+(i*7)%24;
    OPPONENTS.push(fighter('rival-'+(i+1),name,keys[(i+2)%6],Array.from({length:7},(_,j)=>Math.max(40,Math.min(88,base+((i*3+j*7)%21)-10))),[types[i%types.length],types[(i+3)%types.length]],[1+i%2,1,0],22+i%9,['Aurelia','Vespera','Nerath'][i%3],Math.min(96,base+18),8+i%20));
  });
  const has=(f,t)=>Array.isArray(f.traits)?f.traits.includes(t):f.trait===t;
  const proficiency=(f,k)=>Math.min(100,(f.skills?.[k]??60)+(has(f,'specialist')&&CLASSES[f.loadout].skills[0]===k?8:0));
  const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
  // Provisional display-only star bands; overall and the simulation remain unchanged.
  const starRating=overall=>overall>=90?5:overall>=80?4.5:overall>=75?4:overall>=70?3.5:overall>=65?3:overall>=60?2.5:overall>=55?2:overall>=50?1.5:1;
  const overall=f=>Math.round(Object.values(f.attrs).reduce((a,b)=>a+b,0)/Object.keys(ATTRS).length);
  const level=(f,t)=>clamp(f.techniques?.[t.id]??(t.requires?0:1),0,3);
  function nextTechnique(f,t){
    const n=level(f,t);
    if(n>=3)return {allowed:false,cost:0,reason:'Mastered'};
    if(t.requires && ((f.techniques?.[t.requires]??0)<1||proficiency(f,t.skill)<t.minSkill))return {allowed:false,cost:0,reason:'Requires '+TECHNIQUES[f.loadout].find(x=>x.id===t.requires).name+' (learned) and '+DISCIPLINES[t.skill]+' '+t.minSkill};
    return {allowed:true,cost:Math.max(1,[2,3,4][n]-(has(f,'quick')?1:0)),reason:LEVELS[n+1]};
  }
  const side=f=>({fighter:{...f,attrs:{...f.attrs},techniques:{...(f.techniques||{})},skills:{...(f.skills||{})},traits:[...(f.traits||[])]},stamina:100,condition:100,momentum:50,stats:{attempts:0,landed:0,blocks:0,rests:0,pressure:0,techniques:{},initiative:0}});
  function createMatch(a,b,rng=Math.random){
    if(a.id===b.id) throw Error('Choose distinct competitors.');
    return {sides:[side(a),side(b)],turn:0,events:[],done:false,winner:null,reason:'',rng};
  }
  const trait=s=>({fatigue:(has(s.fighter,'steady')?.78:1)*(has(s.fighter,'adaptive')?.9:1)*(has(s.fighter,'veteran')?.85:1),tempo:(has(s.fighter,'driven')?1.7:1)*(has(s.fighter,'patient')?.75:1)*(has(s.fighter,'impulsive')?1.35:1)});
  const costFor=(f,act)=>Math.max(2,Math.round(act.cost+CLASSES[f.loadout].burden-f.attrs.endurance*.034-proficiency(f,'conditioning')*.010-(f.attrs.strength-60)*CLASSES[f.loadout].burden*.012-(level(f,act)-1)+(has(f,'driven')?1:0)));
  const recover={id:'rest',name:'Regroup'};
  const guard={id:'guard',name:'Guard',defense:.17,cost:0};
  function pickAction(s,d,rng){
    const f=s.fighter,a=f.attrs,c=CLASSES[f.loadout],tr=trait(s);
    const options=TECHNIQUES[f.loadout].filter(t=>level(f,t)>0&&s.stamina>=costFor(f,t));
    const weights=options.map(t=>{
      const n=level(f,t),demand=t.cost>=10;
      return t.weight*(1+.15*(n-1))*(demand&&f.loadout==='secutor'?1.18:1)*(demand&&f.loadout==='dimachaerus'?1.28:1)*(t.defense&&f.loadout==='hoplomachus'?1.22:1)*(.75+proficiency(f,t.skill)/240)*(demand&&s.stamina<45?1-(a.iq/100)*.4:1)*(demand?tr.tempo:1)*(t.defense&&has(f,'patient')?1.8:1)*(has(f,'adaptive')&&demand&&s.momentum<45?1.6:1)*(demand&&s.stamina<35?.35:1);
    });
    options.push(guard,recover);
    weights.push((8+proficiency(f,'defense')*.12+c.block*30)*(has(f,'patient')?1.45:1),Math.max(1,(55-s.stamina)*1.8)*(has(f,'patient')?1.5:1));
    if(s.stamina<8)return recover;
    let x=rng()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<weights.length;i++){x-=weights[i];if(x<0)return options[i];}
    return recover;
  }
  function finish(m){
    const [a,b]=m.sides;
    if(a.condition===0||b.condition===0){
      m.done=true;m.winner=a.condition===b.condition?null:a.condition>b.condition?0:1;m.reason='Stoppage';
    }else if(m.turn>=RULES.maxTurns){
      m.done=true;
      const score=s=>s.condition+s.stats.pressure*.35+s.stats.landed*.4;
      const diff=score(a)-score(b);
      m.winner=Math.abs(diff)<2?null:diff>0?0:1;m.reason='Time limit decision';
    }
  }
  function step(m){
    if(m.done)return null;
    const rng=m.rng,[a,b]=m.sides;
    m.turn++;
    const actions=m.sides.map((s,i)=>pickAction(s,m.sides[1-i],rng));
    const initiative=clamp(.5+(a.fighter.attrs.speed-b.fighter.attrs.speed)/240+(proficiency(a.fighter,'footwork')-proficiency(b.fighter,'footwork'))/500+(a.momentum-b.momentum)/500,.18,.82);
    const order=rng()<initiative?[0,1]:[1,0];
    const defenseBonus=actions.map((act,i)=>{const s=m.sides[i];return act.id==='guard'?act.defense:act.defense?act.defense+(level(s.fighter,act)-1)*.035+(proficiency(s.fighter,act.skill)-60)*.0015:0;});
    m.sides[order[0]].stats.initiative++;
    const lines=[],details=[];
    // Defensive choices resolve at the start of the exchange, so they cannot
    // gain a bonus without paying their associated cost.
    for(const i of order){
      const act=actions[i],s=m.sides[i],f=s.fighter;
      if(!act.defense||act.id==='guard')continue;
      const n=level(f,act),cost=costFor(f,act);
      s.stamina=clamp(s.stamina-cost);
      const use=s.stats.techniques[act.id]??={attempts:0,success:0};use.attempts++;use.success++;
      lines.push(f.name+' uses '+act.name+' ('+LEVELS[n]+') to defend the exchange.');
    }
    for(const i of order){
      const s=m.sides[i],d=m.sides[1-i],at=s.fighter.attrs,dt=d.fighter.attrs,c=CLASSES[s.fighter.loadout],dc=CLASSES[d.fighter.loadout];
      if(s.condition===0||d.condition===0)break;
      const act=actions[i], name=s.fighter.name, target=d.fighter.name,tr=trait(s);
      if(act.id==='rest'){
        const gain=Math.min(100-s.stamina,Math.round(8+at.endurance*.14+proficiency(s.fighter,'conditioning')*.05));
        s.stamina=clamp(s.stamina+gain);s.stats.rests++;s.momentum=clamp(s.momentum+3);
        lines.push(name+' regroups: +'+gain+' stamina (Endurance '+at.endurance+').');continue;
      }
      if(act.id==='guard'){
        s.stamina=clamp(s.stamina+Math.round(3+at.endurance*.035));lines.push(name+' holds a guarded stance.');continue;
      }
      if(act.defense)continue;
      const n=level(s.fighter,act);
      const use=s.stats.techniques[act.id]??={attempts:0,success:0};
      const cost=costFor(s.fighter,act);
      if(s.stamina<cost){s.stats.rests++;s.stamina=clamp(s.stamina+Math.round(8+at.endurance*.14+proficiency(s.fighter,'conditioning')*.05));lines.push(name+' is too fatigued to use '+act.name+' and regroups.');continue;}
      const fatigue=(100-s.stamina)/100;
      s.stamina=clamp(s.stamina-cost);use.attempts++;
      s.stats.attempts++;
      const chance=clamp(.55+(at.dexterity-dt.speed)*.0038+(proficiency(s.fighter,act.skill)-proficiency(d.fighter,'footwork'))*.002+(at.iq-60)*.001+(proficiency(s.fighter,'awareness')-60)*.001+c.accuracy+act.accuracy+(n-1)*.055-fatigue*.25*tr.fatigue+(s.momentum-50)*.002,.15,.94);
      const block=clamp(.09+proficiency(d.fighter,'defense')*.0025+(dt.resilience-60)*.001+(dt.strength-60)*.0007+(proficiency(d.fighter,'shield')-60)*.0006+dc.block+defenseBonus[1-i]-(100-d.stamina)*.002,.04,.80);
      const move=name+' uses '+act.name+' ('+LEVELS[n]+')';
      const note={fighter:i,technique:act.id,mastery:n,accuracy:Math.round(chance*100),block:Math.round(block*100),staminaCost:cost, outcome:''};
      details.push(note);
      if(rng()>=chance){note.outcome='miss';s.momentum=clamp(s.momentum-5);lines.push(move+' — evaded. Accuracy '+note.accuracy+'%; '+cost+' stamina spent.');continue;}
      if(rng()<block){
        note.outcome='block';d.stats.blocks++;d.stamina=clamp(d.stamina-2);d.momentum=clamp(d.momentum+5);s.momentum=clamp(s.momentum-4);
        lines.push(move+' — '+target+' blocks (Defense proficiency '+proficiency(d.fighter,'defense')+', '+note.block+'% block chance).');continue;
      }
      const pressure=Math.max(2,Math.round(act.impact+at.power*.060+c.impact-dc.armor-(proficiency(d.fighter,'armor')-60)*.015-fatigue*2+(at.strength-60)*.018-(dt.resilience-60)*.025+(proficiency(s.fighter,'control')-60)*.018+(n-1)*.75+rng()*4));
      const actual=Math.min(d.condition,pressure);
      d.condition=clamp(d.condition-actual);s.stats.landed++;s.stats.pressure+=actual;use.success++;note.outcome='score';
      s.momentum=clamp(s.momentum+(act.momentum||7));d.momentum=clamp(d.momentum-5*(has(d.fighter,'steady')?.6:1));
      lines.push(move+' — scores '+actual+' condition pressure (Power '+at.power+', accuracy '+note.accuracy+'%); '+cost+' stamina spent.');
    }
    finish(m);
    const event={turn:m.turn,actions:actions.map(t=>t.id),lines,details,meters:m.sides.map(s=>({stamina:s.stamina,condition:s.condition,momentum:Math.round(s.momentum)}))};
    m.events.push(event);return event;
  }
  function run(m){while(!m.done)step(m);return m;}
  function factors(m){
    const [a,b]=m.sides;
    const lines=[];
    if(m.reason==='Time limit decision'){
      const score=s=>(s.condition+s.stats.pressure*.35+s.stats.landed*.4).toFixed(1);
      lines.push('Decision score: '+a.fighter.name+' '+score(a)+' vs '+b.fighter.name+' '+score(b)+'.');
    }else if(m.winner!==null){
      lines.push(m.sides[1-m.winner].fighter.name+' reached zero condition, ending the exhibition.');
    }
    if(a.condition!==b.condition){const s=a.condition>b.condition?a:b,d=s===a?b:a;lines.push(s.fighter.name+' retained more condition ('+s.condition+' vs '+d.condition+').');}
    if(a.stats.pressure!==b.stats.pressure){const s=a.stats.pressure>b.stats.pressure?a:b,d=s===a?b:a;lines.push(s.fighter.name+' applied more pressure ('+s.stats.pressure+' vs '+d.stats.pressure+').');}
    for(const [s,d] of [[a,b],[b,a]]){
      if(s.stats.blocks>=d.stats.blocks+2)lines.push(s.fighter.name+' recorded more blocks ('+s.stats.blocks+' vs '+d.stats.blocks+').');
      if(s.stats.landed>=d.stats.landed+2)lines.push(s.fighter.name+' landed more challenges ('+s.stats.landed+' vs '+d.stats.landed+').');
      if(s.stamina>=d.stamina+15)lines.push(s.fighter.name+' finished with more stamina ('+s.stamina+' vs '+d.stamina+').');
    }
    if(!lines.length)lines.push('Neither competitor built a large advantage in blocks, successful challenges or remaining stamina.');
    for(const s of m.sides){const entries=Object.entries(s.stats.techniques).sort((a,b)=>b[1].attempts-a[1].attempts);if(entries.length){const [id,v]=entries[0];const t=TECHNIQUES[s.fighter.loadout].find(x=>x.id===id);lines.push(s.fighter.name+' most-used technique: '+t.name+' ('+v.attempts+' uses, '+v.success+' successful).');}}
    return lines;
  }
  return {RULES,ATTRS,DISCIPLINES,UNIVERSAL,CLASSES,TRAITS,TECHNIQUES,LEVELS,has,proficiency,level,nextTechnique,ROSTER,OPPONENTS,overall,starRating,createMatch,step,run,factors};
});
