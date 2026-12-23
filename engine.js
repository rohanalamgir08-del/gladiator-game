/* Arena simulation: pure game rules, independent of the browser. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.Arena=api;
})(typeof globalThis!=='undefined'?globalThis:this, function(){
  'use strict';
  const RULES={maxTurns:30, maxMeter:100, trainingCap:99};
  const ATTRS={power:'Power',skill:'Technique',agility:'Agility',guard:'Defense',endurance:'Endurance'};
  const CLASSES={
    bulwark:{name:'Bulwark',equipment:'Bronze blade · Tower shield · Heavy armor',desc:'Blocks reliably and absorbs more pressure, but spends extra stamina.',armor:1,block:0.09,burden:2,impact:1,accuracy:0,attack:'Shield advance',color:'bronze'},
    vanguard:{name:'Vanguard',equipment:'Long staff · Light armor',desc:'Quick, accurate exchanges and low stamina cost, but less protection.',armor:0,block:0,burden:0,impact:0,accuracy:0.07,attack:'Swift challenge',color:'jade'}
  };
  // Original abstract exhibition techniques. Broad attributes are independent
  // of discrete technique mastery, and neither is derived from overall.
  const TRAITS={
    steady:{name:'Steady',desc:'Less affected by fatigue and lost momentum.',fatigue:.78,tempo:.95},
    driven:{name:'Driven',desc:'Chooses demanding techniques more often, spends more stamina.',fatigue:1,tempo:1.7},
    patient:{name:'Patient',desc:'Regroups and uses defensive actions more often.',fatigue:1,tempo:.75},
    adaptive:{name:'Adaptive',desc:'Favors techniques suited to the current exchange.',fatigue:.9,tempo:1}
  };
  const LEVELS=['Locked','Learned','Practiced','Mastered'];
  const TECHNIQUES={
    bulwark:[
      {id:'bronze',name:'Bronze Rhythm',family:'Shield discipline',desc:'Reliable scoring technique with a modest stamina cost.',cost:7,accuracy:.07,impact:5,weight:34},
      {id:'anchor',name:'Anchor',family:'Arena control',desc:'A more costly scoring technique that can build momentum.',cost:11,accuracy:-.04,impact:8,weight:16,momentum:12},
      {id:'citadel',name:'Citadel',family:'Shield discipline',desc:'Defensive technique that improves the guard meter for this exchange.',cost:5,weight:15,defense:.24,requires:'bronze',minSkill:60}
    ],
    vanguard:[
      {id:'spark',name:'Silver Spark',family:'Staff discipline',desc:'Efficient scoring technique that favors precision.',cost:6,accuracy:.12,impact:4,weight:34},
      {id:'tide',name:'Turning Tide',family:'Arena control',desc:'Variable scoring technique that can recover momentum.',cost:10,accuracy:.02,impact:7,weight:16,momentum:14},
      {id:'drift',name:'Ember Drift',family:'Staff discipline',desc:'Defensive technique with a modest stamina cost.',cost:4,weight:15,defense:.19,requires:'spark',minSkill:60}
    ]
  };
  const fighter=(id,name,loadout,power,skill,agility,guard,endurance,trait,levels)=>({id,name,loadout,attrs:{power,skill,agility,guard,endurance},trait,techniques:Object.fromEntries(TECHNIQUES[loadout].map((t,i)=>[t.id,levels[i]]))});
  const ROSTER=[
    fighter('cassian','Cassian Vale','bulwark',77,65,45,81,69,'steady',[2,1,0]),
    fighter('tavia','Tavia Soren','vanguard',56,80,79,57,75,'adaptive',[2,2,0]),
    fighter('maro','Maro Sen','bulwark',70,56,53,74,76,'driven',[1,2,0]),
    fighter('lyra','Lyra Venn','vanguard',63,69,83,49,72,'patient',[2,1,1])
  ];
  const OPPONENTS=[
    fighter('daro','Daro Flint','bulwark',73,65,49,76,70,'patient',[2,1,1]),
    fighter('nias','Nias Kestrel','vanguard',59,77,78,52,72,'driven',[2,2,0]),
    fighter('aelia','Aelia Crest','bulwark',81,79,58,82,76,'adaptive',[3,2,2])
  ];
  const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
  const overall=f=>Math.round(Object.values(f.attrs).reduce((a,b)=>a+b,0)/Object.keys(ATTRS).length);
  const level=(f,t)=>clamp(f.techniques?.[t.id]??(t.requires?0:1),0,3);
  function nextTechnique(f,t){
    const n=level(f,t);
    if(n>=3)return {allowed:false,cost:0,reason:'Mastered'};
    if(t.requires && ((f.techniques?.[t.requires]??0)<1||f.attrs.skill<t.minSkill))return {allowed:false,cost:0,reason:'Requires '+TECHNIQUES[f.loadout].find(x=>x.id===t.requires).name+' (learned) and Technique '+t.minSkill};
    return {allowed:true,cost:[2,3,4][n],reason:LEVELS[n+1]};
  }
  const side=f=>({fighter:{...f,attrs:{...f.attrs},techniques:{...(f.techniques||{})}},stamina:100,condition:100,momentum:50,stats:{attempts:0,landed:0,blocks:0,rests:0,pressure:0,techniques:{},initiative:0}});
  function createMatch(a,b,rng=Math.random){
    if(a.id===b.id) throw Error('Choose distinct competitors.');
    return {sides:[side(a),side(b)],turn:0,events:[],done:false,winner:null,reason:'',rng};
  }
  const trait=s=>TRAITS[s.fighter.trait]||TRAITS.steady;
  const recover={id:'rest',name:'Regroup'};
  const guard={id:'guard',name:'Guard',defense:.17,cost:0};
  function pickAction(s,d,rng){
    const f=s.fighter,a=f.attrs,c=CLASSES[f.loadout],tr=trait(s);
    const options=TECHNIQUES[f.loadout].filter(t=>level(f,t)>0&&s.stamina>=Math.max(2,Math.round(t.cost+c.burden-a.endurance*.044-(level(f,t)-1)+(f.trait==='driven'?1:0))));
    const weights=options.map(t=>{
      const n=level(f,t),demand=t.cost>=10;
      return t.weight*(1+.15*(n-1))*(demand?tr.tempo:1)*(t.defense&&f.trait==='patient'?1.8:1)*(f.trait==='adaptive'&&demand&&s.momentum<45?1.6:1)*(demand&&s.stamina<35?.35:1);
    });
    options.push(guard,recover);
    weights.push((8+a.guard*.12+c.block*30)*(f.trait==='patient'?1.45:1),Math.max(1,(55-s.stamina)*1.8)*(f.trait==='patient'?1.5:1));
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
    const initiative=clamp(.5+(a.fighter.attrs.agility-b.fighter.attrs.agility)/240+(a.momentum-b.momentum)/500,.18,.82);
    const order=rng()<initiative?[0,1]:[1,0];
    const defenseBonus=actions.map((act,i)=>{const s=m.sides[i];return act.id==='guard'?act.defense:act.defense?act.defense+(level(s.fighter,act)-1)*.035:0;});
    m.sides[order[0]].stats.initiative++;
    const lines=[],details=[];
    // Defensive choices resolve at the start of the exchange, so they cannot
    // gain a bonus without paying their associated cost.
    for(const i of order){
      const act=actions[i],s=m.sides[i],f=s.fighter;
      if(!act.defense||act.id==='guard')continue;
      const n=level(f,act),cost=Math.max(2,Math.round(act.cost+CLASSES[f.loadout].burden-f.attrs.endurance*.044-(n-1)+(f.trait==='driven'?1:0)));
      s.stamina=clamp(s.stamina-cost);
      const use=s.stats.techniques[act.id]??={attempts:0,success:0};use.attempts++;use.success++;
      lines.push(f.name+' uses '+act.name+' ('+LEVELS[n]+') to defend the exchange.');
    }
    for(const i of order){
      const s=m.sides[i],d=m.sides[1-i],at=s.fighter.attrs,dt=d.fighter.attrs,c=CLASSES[s.fighter.loadout],dc=CLASSES[d.fighter.loadout];
      if(s.condition===0||d.condition===0)break;
      const act=actions[i], name=s.fighter.name, target=d.fighter.name,tr=trait(s);
      if(act.id==='rest'){
        const gain=Math.min(100-s.stamina,Math.round(10+at.endurance*.16));
        s.stamina=clamp(s.stamina+gain);s.stats.rests++;s.momentum=clamp(s.momentum+3);
        lines.push(name+' regroups: +'+gain+' stamina (Endurance '+at.endurance+').');continue;
      }
      if(act.id==='guard'){
        s.stamina=clamp(s.stamina+Math.round(3+at.endurance*.035));lines.push(name+' holds a guarded stance.');continue;
      }
      if(act.defense)continue;
      const n=level(s.fighter,act);
      const use=s.stats.techniques[act.id]??={attempts:0,success:0};
      const cost=Math.max(2,Math.round(act.cost+c.burden-at.endurance*.044-(n-1)+(s.fighter.trait==='driven'?1:0)));
      if(s.stamina<cost){s.stats.rests++;s.stamina=clamp(s.stamina+Math.round(10+at.endurance*.16));lines.push(name+' is too fatigued to use '+act.name+' and regroups.');continue;}
      const fatigue=(100-s.stamina)/100;
      s.stamina=clamp(s.stamina-cost);use.attempts++;
      s.stats.attempts++;
      const chance=clamp(.55+(at.skill-dt.agility)*.0045+c.accuracy+act.accuracy+(n-1)*.055-fatigue*.25*tr.fatigue+(s.momentum-50)*.002,.15,.94);
      const block=clamp(.09+dt.guard*.003+dc.block+defenseBonus[1-i]-(100-d.stamina)*.002,.04,.80);
      const move=name+' uses '+act.name+' ('+LEVELS[n]+')';
      const note={fighter:i,technique:act.id,mastery:n,accuracy:Math.round(chance*100),block:Math.round(block*100),staminaCost:cost, outcome:''};
      details.push(note);
      if(rng()>=chance){note.outcome='miss';s.momentum=clamp(s.momentum-5);lines.push(move+' — evaded. Accuracy '+note.accuracy+'%; '+cost+' stamina spent.');continue;}
      if(rng()<block){
        note.outcome='block';d.stats.blocks++;d.stamina=clamp(d.stamina-2);d.momentum=clamp(d.momentum+5);s.momentum=clamp(s.momentum-4);
        lines.push(move+' — '+target+' blocks (Defense '+dt.guard+', '+note.block+'% block chance).');continue;
      }
      const pressure=Math.max(2,Math.round(act.impact+at.power*.060+c.impact-dc.armor-fatigue*2+(n-1)*.75+rng()*4));
      const actual=Math.min(d.condition,pressure);
      d.condition=clamp(d.condition-actual);s.stats.landed++;s.stats.pressure+=actual;use.success++;note.outcome='score';
      s.momentum=clamp(s.momentum+(act.momentum||7));d.momentum=clamp(d.momentum-5*(d.fighter.trait==='steady'?.6:1));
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
    if(a.condition!==b.condition){const s=a.condition>b.condition?a:b,d=s===a?b:a;lines.push(s.fighter.name+' retained more condition ('+s.condition+' vs '+d.condition+') and applied more pressure ('+s.stats.pressure+' vs '+d.stats.pressure+').');}
    for(const [s,d] of [[a,b],[b,a]]){
      if(s.stats.blocks>=d.stats.blocks+2)lines.push(s.fighter.name+' recorded more blocks ('+s.stats.blocks+' vs '+d.stats.blocks+').');
      if(s.stats.landed>=d.stats.landed+2)lines.push(s.fighter.name+' landed more challenges ('+s.stats.landed+' vs '+d.stats.landed+').');
      if(s.stamina>=d.stamina+15)lines.push(s.fighter.name+' finished with more stamina ('+s.stamina+' vs '+d.stamina+').');
    }
    if(!lines.length)lines.push('Neither competitor built a large advantage in blocks, successful challenges or remaining stamina.');
    for(const s of m.sides){const entries=Object.entries(s.stats.techniques).sort((a,b)=>b[1].attempts-a[1].attempts);if(entries.length){const [id,v]=entries[0];const t=TECHNIQUES[s.fighter.loadout].find(x=>x.id===id);lines.push(s.fighter.name+' favored '+t.name+' ('+v.attempts+' uses, '+v.success+' successful).');}}
    return lines;
  }
  return {RULES,ATTRS,CLASSES,TRAITS,TECHNIQUES,LEVELS,level,nextTechnique,ROSTER,OPPONENTS,overall,createMatch,step,run,factors};
});
