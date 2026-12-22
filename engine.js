/* Arena simulation: pure game rules, independent of the browser. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.Arena=api;
})(typeof globalThis!=='undefined'?globalThis:this, function(){
  'use strict';
  const RULES={maxTurns:24, maxMeter:100, trainingCap:99};
  const ATTRS={power:'Power',skill:'Technique',agility:'Agility',guard:'Defense',endurance:'Endurance'};
  const CLASSES={
    bulwark:{name:'Bulwark',equipment:'Bronze blade · Tower shield · Heavy armor',desc:'Blocks reliably and absorbs more pressure, but spends extra stamina.',armor:2,block:0.12,burden:2,impact:1,accuracy:0,attack:'Shield advance',color:'bronze'},
    vanguard:{name:'Vanguard',equipment:'Long staff · Light armor',desc:'Quick, accurate exchanges and low stamina cost, but less protection.',armor:0,block:0,burden:0,impact:0,accuracy:0.07,attack:'Swift challenge',color:'jade'}
  };
  const fighter=(id,name,loadout,power,skill,agility,guard,endurance)=>({id,name,loadout,attrs:{power,skill,agility,guard,endurance}});
  const ROSTER=[
    fighter('cassian','Cassian Vale','bulwark',77,65,45,81,69),
    fighter('tavia','Tavia Soren','vanguard',56,80,79,57,75),
    fighter('maro','Maro Sen','bulwark',70,56,53,74,76),
    fighter('lyra','Lyra Venn','vanguard',63,69,83,49,72)
  ];
  const OPPONENTS=[
    fighter('daro','Daro Flint','bulwark',73,65,49,76,70),
    fighter('nias','Nias Kestrel','vanguard',59,77,78,52,72),
    fighter('aelia','Aelia Crest','bulwark',81,79,58,82,76)
  ];
  const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
  const overall=f=>Math.round(Object.values(f.attrs).reduce((a,b)=>a+b,0)/Object.keys(ATTRS).length);
  const side=f=>({fighter:{...f,attrs:{...f.attrs}},stamina:100,condition:100,stats:{attempts:0,landed:0,blocks:0,rests:0,pressure:0}});
  function createMatch(a,b,rng=Math.random){
    if(a.id===b.id) throw Error('Choose distinct competitors.');
    return {sides:[side(a),side(b)],turn:0,events:[],done:false,winner:null,reason:'',rng};
  }
  function pickAction(s,rng){
    const a=s.fighter.attrs,c=CLASSES[s.fighter.loadout];
    const recovery= Math.max(0,(44-s.stamina)*1.6) + (s.stamina<13?100:0);
    const weights=[Math.max(8,45+a.skill*.3), 12+a.power*.22, 12+a.guard*.12+c.block*60, 6+recovery];
    let x=rng()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<weights.length;i++){x-=weights[i];if(x<0)return ['attack','power','guard','rest'][i];}
    return 'rest';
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
    const actions=m.sides.map(s=>pickAction(s,rng));
    const order=rng()<clamp(.5+(a.fighter.attrs.agility-b.fighter.attrs.agility)/250,.25,.75)?[0,1]:[1,0];
    const lines=[];
    for(const i of order){
      const s=m.sides[i],d=m.sides[1-i],at=s.fighter.attrs,dt=d.fighter.attrs,c=CLASSES[s.fighter.loadout],dc=CLASSES[d.fighter.loadout];
      if(s.condition===0||d.condition===0)break;
      const act=actions[i], name=s.fighter.name, target=d.fighter.name;
      if(act==='rest'){
        const gain=Math.min(100-s.stamina,Math.round(12+at.endurance*.12));
        s.stamina=clamp(s.stamina+gain);s.stats.rests++;lines.push(name+' regroups, recovering '+gain+' stamina.');continue;
      }
      if(act==='guard'){
        s.stamina=clamp(s.stamina+Math.round(4+at.endurance*.04));lines.push(name+' takes a defensive stance.');continue;
      }
      const heavy=act==='power';
      const cost=Math.max(3,Math.round((heavy?13:8)+c.burden-at.endurance*.045));
      const fatigue=(100-s.stamina)/100;
      s.stamina=clamp(s.stamina-cost);s.stats.attempts++;
      const chance=clamp(.60+(at.skill-dt.agility)*.004+c.accuracy-fatigue*.23-(heavy?.09:0),.15,.92);
      const block=clamp(.10+dt.guard*.003+dc.block+(actions[1-i]==='guard'?.25:0)-(100-d.stamina)*.002,.04,.85);
      const move=heavy?'commits to a strong challenge': 'uses '+c.attack.toLowerCase();
      if(rng()>=chance){lines.push(name+' '+move+', but misses the opening.');continue;}
      if(rng()<block){
        d.stats.blocks++;d.stamina=clamp(d.stamina-3);lines.push(target+' blocks '+name+'’s challenge.');continue;
      }
      const pressure=Math.max(2,Math.round((heavy?10:5)+at.power*.075+c.impact-dc.armor-fatigue*3+rng()*5));
      const actual=Math.min(d.condition,pressure);
      d.condition=clamp(d.condition-actual);
      s.stats.landed++;s.stats.pressure+=actual;
      lines.push(name+' '+move+' successfully. '+target+' loses '+actual+' condition.');
    }
    finish(m);
    const event={turn:m.turn,actions,lines,meters:m.sides.map(s=>({stamina:s.stamina,condition:s.condition}))};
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
    return lines;
  }
  return {RULES,ATTRS,CLASSES,ROSTER,OPPONENTS,overall,createMatch,step,run,factors};
});
