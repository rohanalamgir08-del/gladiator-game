/* Fight Now: exhibitions outside any career. It finds or makes the fighters, and picks a fair opponent.
   Everybody here is a copy, so nothing that happens in an exhibition can reach a career.
   Uses no browser; quick-view.js draws the pages and game.js plays the match. All numbers are provisional. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world-data.js'),require('./cup.js'),require('./circuits.js'),require('./history.js'));
  else root.Quick=factory(root.Arena,root.People,root.WorldData,root.SchoolsCup,root.Circuits,root.History);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,D,Cup,Ring,History){
  'use strict';
  const {clamp}=P;
  /* least, most   attributes of a fighter somebody makes
     techniques    how many they may take from the skills of their class, besides the class moves
     traits        how many traits they have
     kept          fighters of the player's own making that the browser keeps
     fair          how far from even a fair match may be, as a chance of winning */
  const RULES={least:30,most:99,techniques:4,traits:2,kept:12,fair:.08,nameLength:24};
  // How practised a fighter is: the skill they have in everything, and the stage of every class move.
  const GRADES={novice:{name:'Novice',skill:58,stage:1},proven:{name:'Proven',skill:70,stage:1},master:{name:'Master',skill:78,stage:2},legend:{name:'Legend',skill:88,stage:3}};
  // The choices for a portrait, by the names art.js knows them by.
  const LOOKS={
    skin:['skin1','skin2','skin3'],cloth:['red','blue','teal','purple','gold','cream'],metal:['bronze','iron','gold'],
    plume:['red','blue','teal','purple','cream'],hair:['hair1','hair2','hair3'],style:['bun','braids','crop','beard']
  };
  const BAREHEADED=['vanguard','dimachaerus'];
  // The parts of a look that can be seen on a class: two of them fight without a helmet.
  const parts=loadout=>BAREHEADED.includes(loadout)?['skin','hair','style','cloth','metal']:['skin','plume','cloth','metal'];

  /* ---- Making somebody ---- */
  // The techniques a class can learn from its skills, with the expert ones last in each skill.
  const learnable=loadout=>[...E.CLASSES[loadout].skills,...E.FOCUS[loadout]].map(k=>({skill:k,techniques:E.DISCIPLINE_TREES[k].filter(t=>t.path)}));
  // An expert technique needs one of the two before it.
  const allowed=(ids,t)=>!t.after||t.after.some(id=>ids.includes(id));
  /* spec: {id, name, loadout, build, age, attrs, grade, techniques: [ids], traits, look}. This is what the browser keeps, and
     all that is needed to make the fighter again. */
  function make(spec){
    const g=GRADES[spec.grade],own=E.CLASSES[spec.loadout].skills;
    return P.normalize({id:spec.id,name:spec.name,loadout:spec.loadout,build:spec.build||null,age:spec.age||26,region:spec.region||'Aurelia',potential:99,popularity:0,attrs:{...spec.attrs},traits:[...spec.traits],look:spec.look||null,
      skills:Object.fromEntries([...E.UNIVERSAL,...own].map(k=>[k,Math.min(99,g.skill+(own.includes(k)?3:0))])),
      techniques:{...Object.fromEntries(E.TECHNIQUES[spec.loadout].map(t=>[t.id,g.stage])),...Object.fromEntries(spec.techniques.map(id=>[id,Math.max(2,g.stage)]))}});
  }
  // The body of a class at about one level: more of what the class and the build live on, less of what they do without.
  function body(loadout,build,level){
    const {lean}=E.CLASSES[loadout],b=build&&E.BUILDS[loadout][build];
    return Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,clamp(level+(lean.includes(k)?4:-2)+(b?.up.includes(k)?5:b?.down.includes(k)?-5:0),RULES.least,RULES.most)]));
  }
  // Where somebody new begins, before the player changes anything.
  const draft=(id,loadout='bulwark')=>{const build=Object.keys(E.BUILDS[loadout])[0];return {id,name:'',loadout,build,grade:'proven',attrs:body(loadout,build,GRADES.proven.skill),techniques:[],traits:['steady','driven'],look:Object.fromEntries(Object.entries(LOOKS).map(([k,list])=>[k,list[0]]))};};
  // Another class keeps the name, the look and the traits. The rest belongs to the class.
  function reclass(spec,loadout){const x=draft(spec.id,loadout);return {...spec,loadout,build:x.build,attrs:body(loadout,x.build,GRADES[spec.grade].skill),techniques:[]};}
  const regrade=(spec,grade)=>({...spec,grade,attrs:body(spec.loadout,spec.build,GRADES[grade].skill)});
  const rebuild=(spec,build)=>({...spec,build,attrs:body(spec.loadout,build,GRADES[spec.grade].skill)});
  // Takes a technique or gives it up. An expert one goes with the last that led to it.
  function toggle(spec,id){
    const has=spec.techniques.includes(id);if(!has&&spec.techniques.length>=RULES.techniques)return spec;
    const next=has?spec.techniques.filter(x=>x!==id):[...spec.techniques,id],all=learnable(spec.loadout).flatMap(x=>x.techniques);
    return {...spec,techniques:next.filter(x=>allowed(next,all.find(t=>t.id===x)))};
  }
  /* A spec read back from the browser, with anything unknown put right, or null if it is not one. */
  function clean(x){
    if(!x||typeof x!=='object'||typeof x.id!=='string'||!Object.hasOwn(E.CLASSES,x.loadout||''))return null;
    const base=draft(x.id,x.loadout),known=learnable(x.loadout).flatMap(k=>k.techniques),ids=[...new Set(Array.isArray(x.techniques)?x.techniques:[])].filter(id=>known.some(t=>t.id===id)),traits=[...new Set(Array.isArray(x.traits)?x.traits:[])].filter(t=>Object.hasOwn(E.TRAITS,t)).slice(0,RULES.traits);
    return {id:x.id,name:String(x.name||'').trim().slice(0,RULES.nameLength)||'Unnamed',loadout:x.loadout,build:Object.hasOwn(E.BUILDS[x.loadout],x.build||'')?x.build:base.build,grade:Object.hasOwn(GRADES,x.grade||'')?x.grade:'proven',
      attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,Number.isFinite(x.attrs?.[k])?clamp(Math.round(x.attrs[k]),RULES.least,RULES.most):base.attrs[k]])),
      techniques:ids.filter(id=>allowed(ids,known.find(t=>t.id===id))).slice(0,RULES.techniques),traits,
      look:Object.fromEntries(Object.entries(LOOKS).map(([k,list])=>[k,list.includes(x.look?.[k])?x.look[k]:list[0]]))};
  }

  /* ---- Who can fight ---- */
  /* Four of every class for somebody without a career, from a beginner to a champion. Always the same people. */
  const CAST=(()=>{
    const classes=Object.keys(E.CLASSES),traits=['steady','driven','patient','adaptive','showman','veteran','impulsive','specialist'],grades=Object.keys(GRADES),levels=[60,68,76,82];
    return Array.from({length:classes.length*grades.length},(_,i)=>{
      const n=Math.floor(i/classes.length),loadout=classes[i%classes.length],region=D.REGIONS[(i+n)%D.REGIONS.length],build=Object.keys(E.BUILDS[loadout])[(i+n)%3],trees=learnable(loadout);
      const paths=Array.from({length:n+1},(_,k)=>trees[k%trees.length].techniques[(i+k)%2].id);
      return make({id:'cast-'+i,name:region.first[(i*5+n)%region.first.length]+' '+region.last[(i*7+3)%region.last.length],loadout,build,region:region.id,age:[20,24,28,31][n],grade:grades[n],attrs:body(loadout,build,levels[n]+(i*5)%7),techniques:paths,traits:[traits[i%8],traits[(i+3+n)%8]]});
    });
  })();
  // A fighter of a career as they stand today, rested, and with nothing on their mind.
  const copy=f=>P.normalize({...structuredClone(f),recent:[],met:{},morale:null,moraleLog:[],battlePlan:null,readyWeek:1});
  /* Somebody at the height of their career. A save keeps the best overall they reached but not the body they had
     then, so what age has taken is given back, the legs first, as that is how it was lost. */
  const RETURNS=['speed','endurance','power','speed','resilience','strength','speed','endurance','power','dexterity'];
  function prime(f){
    const x=copy(f);
    for(let i=0;E.overall(x)<f.peak&&i<990;i++){const k=RETURNS[i%RETURNS.length];if(x.attrs[k]<RULES.most)x.attrs[k]++;}
    return x;
  }
  const LEGENDS=40;
  /* Everybody who can be chosen, by where they come from: [{id, name, people: [{f, note}]}]. s is a career, or null
     without one; mine are the specs of the player's own fighters. The best come first. */
  function sources(s,mine=[]){
    const by=(a,b)=>E.overall(b.f)-E.overall(a.f),actives=s?Object.values(s.fighters).filter(f=>f.status==='active'):[],home=f=>f.schoolId?(f.schoolId===s.school.id?s.school:s.schools[f.schoolId])?.name||'':'For hire';
    const plain=f=>({f:copy(f),note:home(f)}),out=[{id:'mine',name:'Your own',people:mine.map(x=>({f:make(x),note:'Made by you'}))}];
    if(s){
      out.push({id:'school',name:'Your school',people:actives.filter(f=>f.schoolId===s.school.id).map(plain).sort(by)},{id:'world',name:'The world',people:actives.filter(f=>f.schoolId!==s.school.id).map(plain).sort(by)},
        {id:'legends',name:'Legends',people:legends(s)});
    }
    out.push({id:'cast',name:s?'Wanderers':'Fighters',people:CAST.map(f=>({f:copy(f),note:f.region})).sort(by)});
    return out;
  }
  // The greatest of a career's world, each in their best year.
  function legends(s){
    return History.legends(s).slice(0,LEGENDS).map(({f,reigns,cups,from,to})=>({f:prime(f),note:[reigns.length?History.plural(reigns.length,'title'):cups.length?History.plural(cups.length,'tournament')+' won':f.record.win+' wins',from?from+' to '+(to||'today'):''].filter(Boolean).join(', ')}));
  }

  /* ---- A fair opponent ---- */
  // The same estimate as in a career. Everybody is rested, so the week does not matter.
  const chance=(a,b)=>Cup.chance({week:1},a,b);
  /* Somebody from people who gives a an even fight, or the closest there is. not: ids to leave out if possible, such as
     the opponent just refused. */
  function rival(a,people,rng=Math.random,not=[]){
    const all=people.filter(f=>f.id!==a.id).map(f=>({f,off:Math.abs(chance(a,f)-.5)})),fresh=all.filter(x=>!not.includes(x.f.id)),list=(fresh.length?fresh:all).sort((x,y)=>x.off-y.off);
    if(!list.length)return null;
    const fair=list.filter(x=>x.off<=RULES.fair),near=fair.length?fair:list.slice(0,3);
    return near[Math.floor(rng()*near.length)].f;
  }
  // Where an exhibition is held: one of the great arenas, with the editor who presides there.
  function place(rng=Math.random){
    const all=D.REGIONS.flatMap(r=>['grand','imperial'].filter(k=>r.arenas[k]).map(k=>({region:r.id,venue:r.arenas[k]}))),at=all[Math.floor(rng()*all.length)];
    return {...at,editor:Ring.editor(at)};
  }
  /* What somebody is known for: the attack they do best and the deepest of what they have learned besides.
     Never empty, since everybody has a first class move. */
  function signature(f,most=3){
    const level=t=>E.level(f,t),moves=E.TECHNIQUES[f.loadout].filter(t=>level(t)>0).sort((a,b)=>level(b)-level(a)),learned=E.knownTechniques(f).filter(t=>t.path).sort((a,b)=>level(b)-level(a)||(b.deep?1:0)-(a.deep?1:0));
    return [moves[0],...learned,...moves.slice(1)].slice(0,most).map(t=>({id:t.id,name:t.name,desc:t.desc,stage:E.LEVELS[level(t)]}));
  }
  return {RULES,GRADES,LOOKS,parts,learnable,allowed,make,draft,reclass,regrade,rebuild,toggle,clean,CAST,copy,prime,sources,legends,chance,rival,place,signature};
});
