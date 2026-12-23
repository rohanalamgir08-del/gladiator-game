/* The living world: generates regions, rival schools and fighters, and runs one week
   of their lives at a time. The simulated past uses exactly the same weekly step.
   All randomness comes from save.seed, so a world replays identically from its seed. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world-data.js'),require('./development.js'));
  else root.World=factory(root.Arena,root.People,root.WorldData,root.Development);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,D,T){
  'use strict';
  const RULES={schoolsPerRegion:4,pastYears:12,startingFighters:3,fightersMin:7,fightersMax:9,news:60,matchChance:.27,coaching:10,playerFloor:8};
  const {clamp}=P;
  const everyone=s=>Object.values(s.fighters);
  const actives=s=>everyone(s).filter(f=>f.status==='active');
  const isOwn=(s,f)=>f.schoolId===s.school.id;
  const school=(s,id)=>id===s.school.id?s.school:Object.hasOwn(s.schools,id||'')?s.schools[id]:null;
  const members=(s,id)=>actives(s).filter(f=>f.schoolId===id);

  /* ---- Randomness ---- */
  function random(s){
    s.seed=(s.seed+0x6D2B79F5)|0;
    let t=Math.imul(s.seed^(s.seed>>>15),1|s.seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  const roll=s=>()=>random(s);
  const between=(s,lo,hi)=>lo+Math.floor(random(s)*(hi-lo+1));
  const choose=(s,a)=>a[Math.floor(random(s)*a.length)];
  const bell=s=>(random(s)+random(s)+random(s))*2-3; // -3 to 3, mostly near 0
  function shuffle(s,a){for(let i=a.length-1;i>0;i--){const j=between(s,0,i);[a[i],a[j]]=[a[j],a[i]];}return a;}

  /* ---- News ---- */
  function news(s,text,ids=[],own=false){s.news.unshift({week:s.week,text,ids,own});s.news.length=Math.min(RULES.news,s.news.length);}

  /* ---- Making people ---- */
  function newName(s,region){
    const used=new Set(everyone(s).map(f=>f.name));
    for(let i=0;i<60;i++){
      // After many generations, a family name may come from another region.
      const name=choose(s,region.first)+' '+choose(s,(i<30?region:choose(s,D.REGIONS)).last);
      if(!used.has(name))return name;
    }
    const base=choose(s,region.first)+' '+choose(s,region.last);
    for(let n=2;;n++)if(!used.has(base+' '+n))return base+' '+n;
  }
  // A young adult at the start of a career. home is a school object.
  function newcomer(s,home,age=between(s,18,20)){
    const region=D.REGIONS.find(r=>r.id===home.region),favoured=s.regions.find(r=>r.id===home.region).classes;
    const loadout=random(s)<.4?choose(s,favoured):choose(s,Object.keys(E.CLASSES)),lean=[...D.CLASS_LEAN[loadout],...region.lean];
    const potential=clamp(Math.round(75+(home.level||3)+region.promise+bell(s)*7),60,97);
    const base=Math.min(potential-8,54+(age-19)*2.6+(home.level||3)*.6+region.ready+bell(s)*3);
    const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,Math.round(clamp(base-2.3+lean.filter(x=>x===k).length*4+bell(s)*4,35,90))]));
    const [primary,second]=E.TECHNIQUES[loadout],id='f-'+s.nextId++;
    s.fighters[id]=P.normalize({id,name:newName(s,region),loadout,attrs,traits:shuffle(s,Object.keys(E.TRAITS)).slice(0,2),
      techniques:Object.fromEntries(E.TECHNIQUES[loadout].map(t=>[t.id,t===primary||t===second?1:0])),
      age,birthWeek:between(s,1,P.YEAR_WEEKS),region:home.region,potential,popularity:between(s,1,8),readyWeek:s.week,
      schoolId:home.id,moves:[{week:s.week,type:'joined',schoolId:home.id}]});
    return s.fighters[id];
  }

  /* ---- Rival training: the same XP, prices and rules the player uses ----
     Fighters of the player's who are set to train by themselves use it too. */
  function makePlan(s,f){
    const own=E.CLASSES[f.loadout].skills;
    return [choose(s,own),...shuffle(s,E.trainedBy(f))].filter((k,i,a)=>a.indexOf(k)===i).slice(0,4);
  }
  function choosePath(s,f,tree){
    const bold=random(s)<clamp(.5+T.boldness(f)*.25,.1,.9);
    return tree.find(t=>t.path&&D.BOLD_PATHS.includes(t.id)===bold);
  }
  // Pick something worth working towards. Fighters save up for it, so costly techniques get bought.
  function newGoal(s,f){
    const options=[],add=(weight,kind,key)=>{if(!P.quote(f,kind,key).error)options.push([weight,kind,key]);};
    for(const t of E.TECHNIQUES[f.loadout])add(2,'technique',t.id);
    f.plan.forEach((k,i)=>{
      const tree=E.DISCIPLINE_TREES[k],paths=tree.filter(t=>t.path),taken=paths.filter(t=>E.level(f,t)>0),keen=1/(i+1);
      if(f.skills[k]<(taken.length?90:72))add(6*keen,'skill',k);
      if(!taken.length&&paths.some(t=>T.status(f,t).open))add(9*keen,'technique',choosePath(s,f,tree).id);
      for(const t of taken)add(4*keen,'technique',t.id);
      // The second path comes after the first is mastered.
      if(taken.some(t=>E.level(f,t)===3))for(const t of paths)if(!taken.includes(t))add(3*keen,'technique',t.id);
    });
    const suits=D.CLASS_LEAN[f.loadout];
    add(7,'attribute',random(s)<.6?choose(s,suits):choose(s,Object.keys(E.ATTRS)));
    if(!options.length)return null;
    let x=random(s)*options.reduce((a,o)=>a+o[0],0);
    return (options.find(o=>(x-=o[0])<0)||options[0]).slice(1);
  }
  function spend(s,f){
    f.plan??=makePlan(s,f);
    while(f.xp>0){
      if(!f.goal||P.quote(f,...f.goal).error)f.goal=newGoal(s,f);
      if(!f.goal||P.quote(f,...f.goal).cost>f.xp)return;
      P.train(f,...f.goal);f.goal=null;
    }
  }

  /* ---- Matches ---- */
  function recovery(side){
    // Abstract sporting readiness: one to three weeks, not injury simulation.
    const workload=(100-side.condition)*.65+(100-side.stamina)*.35-side.fighter.attrs.endurance*.20;
    return workload>=55?3:workload>=25?2:1;
  }
  function tally(s,id,result){const home=school(s,id);if(home){home.record[result]++;home.season[result]++;}}
  // Write a finished match into both careers and both schools. Used for every match in the world.
  function settle(s,match){
    const people=match.sides.map(x=>s.fighters[x.fighter.id]);
    const result=match.winner===null?'draw':match.winner===0?'win':'loss',results=[result,P.inverse(result)];
    const before=people.map(f=>f.streak),ratings=people.map(E.overall);
    people.forEach((f,i)=>{
      P.applyResult(f,people[1-i].id,results[i],s.week,s.week+recovery(match.sides[i]));
      f.xp+=P.XP[results[i]];tally(s,f.schoolId,results[i]);
    });
    report(s,people,match.winner,before,ratings);
    return result;
  }
  function report(s,people,winner,before,ratings){
    const own=people.some(f=>isOwn(s,f)),ids=people.map(f=>f.id),[a,b]=people;
    if(winner!==null){
      const w=people[winner],l=people[1-winner],lost=before[1-winner];
      if(lost>=8)return news(s,w.name+' ends '+l.name+'’s run of '+lost+' straight wins.',[w.id,l.id],own);
      if(w.streak>=8&&w.streak%4===0)return news(s,w.name+' has now won '+w.streak+' in a row.',[w.id],own);
      if(ratings[1-winner]-ratings[winner]>=10)return news(s,'Upset: '+w.name+' ('+ratings[winner]+') beats '+l.name+' ('+ratings[1-winner]+').',[w.id,l.id],own);
    }
    const met=a.met[b.id];
    if(P.isRivalry(met)&&P.meetings(a,b.id)>=5)news(s,a.name+' and '+b.name+' meet again. Their rivalry stands at '+met[0]+'–'+met[1]+(met[2]?' with '+met[2]+' drawn':'')+'.',ids,own);
  }
  // Rivals fight each other. The player's fighters only fight when booked, and anyone on a
  // coming calendar offer rests, so an offered opponent is not lost to recovery.
  function matchDay(s){
    const held=new Set([...s.offers.filter(o=>o.week>s.week),...s.bookings.filter(b=>b.status==='booked')].map(o=>o.opponentId));
    const free=shuffle(s,actives(s).filter(f=>!isOwn(s,f)&&!held.has(f.id)&&f.readyWeek<=s.week&&random(s)<RULES.matchChance));
    const ratings=new Map(free.map(f=>[f.id,E.overall(f)]));
    while(free.length>1){
      const a=free.pop();let best=-1,low=16; // Above this, the two are too badly matched to meet.
      free.forEach((b,i)=>{
        if(a.schoolId&&a.schoolId===b.schoolId)return;
        const score=Math.abs(ratings.get(a.id)-ratings.get(b.id))+(a.region===b.region?0:5)-(P.meetings(a,b.id)>=2?3:0)+(a.recent.slice(0,2).some(r=>r[1]===b.id)?12:0)+random(s)*5;
        if(score<low){low=score;best=i;}
      });
      if(best<0)continue;
      const [b]=free.splice(best,1);s.yearBouts++;
      settle(s,E.run(E.createMatch(a,b,roll(s))));
    }
  }

  /* ---- Leaving and arriving ---- */
  const total=r=>r.win+'–'+r.loss+(r.draw?'–'+r.draw:'');
  function retire(s,f){
    const own=isOwn(s,f),home=school(s,f.schoolId);
    f.moves.push({week:s.week,type:'retired',schoolId:f.schoolId});P.retire(f);
    if(own||(P.bouts(f)>=30&&f.record.win>=f.record.loss*1.5))news(s,f.name+' retires at '+f.age+' with a record of '+total(f.record)+'.',[f.id],own);
    // Stopgap until free agency: a retiring gladiator's place goes to a local trainee.
    if(own&&members(s,s.school.id).length<RULES.playerFloor){
      const t=newcomer(s,home);news(s,t.name+', '+t.age+', joins your school as a trainee.',[t.id],true);
    }
  }
  function birthdays(s){
    const now=P.weekOfYear(s.week);
    for(const f of actives(s)){
      if(f.retireWeek!==null&&f.retireWeek<=s.week){retire(s,f);continue;}
      if(f.birthWeek!==now)continue;
      f.age++;
      if(f.retireWeek!==null||random(s)>=P.retireChance(f))continue;
      f.retireWeek=s.week+P.YEAR_WEEKS/2; // Half a year's notice, longer than the booking window.
      if(isOwn(s,f))news(s,f.name+', now '+f.age+', will retire in '+P.YEAR_WEEKS/2+' weeks.',[f.id],true);
      else if(f.record.win>=25&&f.record.win>=f.record.loss*1.8)news(s,f.name+' announces a final season at '+f.age+'.',[f.id]);
    }
  }
  function intake(s){
    for(const home of Object.values(s.schools)){
      if(members(s,home.id).length>=home.size||random(s)>=.06)continue;
      const f=newcomer(s,home);s.yearDebuts++;
      if(f.potential>=90)news(s,'Word spreads of a gifted newcomer: '+f.name+', '+f.age+', of '+home.name+'.',[f.id]);
    }
  }
  function closeYear(s,year){
    const line=f=>{const x=f.seasons[f.seasons.length-1];return x&&x[0]===year?x:null;};
    const score=x=>x[1]-x[2];
    const best=everyone(s).filter(line).sort((a,b)=>score(line(b))-score(line(a))||line(b)[1]-line(a)[1]||line(b)[4]-line(a)[4])[0];
    const houses=[s.school,...Object.values(s.schools)],margin=h=>h.season.win-h.season.loss;
    const top=houses.filter(h=>h.season.win+h.season.loss+h.season.draw).reduce((a,b)=>!a||margin(b)>margin(a)?b:a,null);
    if(best)s.years.push({year,best:[best.id,...line(best).slice(1,4)],school:[top.id,top.season.win,top.season.loss,top.season.draw],matches:s.yearBouts,debuts:s.yearDebuts,
      retired:everyone(s).filter(f=>f.status==='retired'&&P.yearOf(f.moves[f.moves.length-1].week)===year).length});
    if(best)news(s,'Year '+year+' closes. '+best.name+' had the best season ('+total({win:line(best)[1],loss:line(best)[2],draw:line(best)[3]})+'), and '+top.name+' was the leading school.',[best.id]);
    for(const h of Object.values(s.schools)){
      // Success attracts better trainers; failure costs them. Schools rise and fall over decades.
      const n=h.season.win+h.season.loss,share=n?h.season.win/n:.5;
      if(random(s)<.35)h.level=clamp(h.level+(random(s)<clamp(.5+(share-.5)*2-(h.level-3)*.1,.05,.95)?1:-1),1,5);
    }
    for(const h of houses)h.season=P.empty();
    for(const f of actives(s)){
      f.popularity=Math.round(f.popularity*.8); // Fame fades unless it is renewed.
      for(const id of Object.keys(f.met))if(P.meetings(f,id)===1&&s.fighters[id].status==='retired')delete f.met[id];
    }
    s.yearBouts=s.yearDebuts=0;
  }

  /* ---- The weekly step ---- */
  // Finishes the current week and moves to the next. Returns changes to the player's fighters.
  function step(s){
    matchDay(s);
    const changes=[];
    for(const f of actives(s)){
      const change=P.grow(f,roll(s));
      if(isOwn(s,f)){if(Object.keys(change).length)changes.push({id:f.id,change});continue;}
      // Better schools add some coaching on top of what matches teach.
      const home=school(s,f.schoolId);
      if(random(s)<(home?.level||0)*.04)f.xp+=RULES.coaching;
      spend(s,f);
    }
    s.week++;
    if(P.weekOfYear(s.week)===1)closeYear(s,P.yearOf(s.week-1));
    birthdays(s);intake(s);
    return changes;
  }

  /* ---- Creating a world ---- */
  // Adds regions, schools and a simulated past to a save, ending at the save's current week.
  // Fighters already in the save wait outside until the past is done.
  function generate(s){
    const now=s.week,waiting=s.fighters,offers=s.offers,bookings=s.bookings;
    Object.assign(s,{fighters:{},offers:[],bookings:[],schools:{},years:[],news:[],yearBouts:0,yearDebuts:0});
    s.school.region??='Aurelia';s.school.season=P.empty();
    s.regions=D.REGIONS.map(r=>({id:r.id,desc:r.desc,classes:r.id==='Sareth'?shuffle(s,['vanguard','dimachaerus']):shuffle(s,Object.keys(E.CLASSES)).slice(0,2)}));
    const names=shuffle(s,[...D.SCHOOLS]);
    s.week=1+P.YEAR_WEEKS*(Math.floor((now-1)/P.YEAR_WEEKS)-RULES.pastYears);
    for(const r of D.REGIONS){
      const towns=shuffle(s,[...r.towns]);
      for(let i=0;i<RULES.schoolsPerRegion;i++){
        const id='s-'+(Object.keys(s.schools).length+1),town=towns[i];
        s.schools[id]={id,name:names.pop().replace('{town}',town),town,region:r.id,level:clamp(between(s,2,4)+r.standing,1,5),size:between(s,RULES.fightersMin,RULES.fightersMax),record:P.empty(),season:P.empty()};
        // Everyone in the first generation is young, so nobody has an unexplained earlier career.
        for(let n=0;n<RULES.startingFighters;n++)newcomer(s,s.schools[id],between(s,18,24));
      }
    }
    while(s.week<now)step(s);
    s.fighters={...waiting,...s.fighters};Object.assign(s,{offers,bookings});
    return s;
  }
  // Give an existing unattached fighter a place, preferring their own region and smaller schools.
  function place(s,f){
    const size=h=>members(s,h.id).length+(h.region===f.region?0:4);
    const home=Object.values(s.schools).reduce((a,b)=>size(b)<size(a)?b:a);
    f.schoolId=home.id;f.moves.push({week:s.week,type:'joined',schoolId:home.id});
  }
  return {RULES,random,between,school,members,newcomer,spend,news,recovery,settle,retire,step,generate,place,total};
});
