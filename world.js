/* The living world: generates regions, rival schools and fighters, and runs one week
   of their lives at a time. The simulated past uses exactly the same weekly step.
   All randomness comes from save.seed, so a world replays identically from its seed. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world-data.js'),require('./economy.js'),require('./development.js'),require('./morale.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'));
  else root.World=factory(root.Arena,root.People,root.WorldData,root.Economy,root.Development,root.Morale,root.Circuits,root.Titles,root.Tournaments);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,D,M,T,Mood,Ring,Belt,Tour){
  'use strict';
  const RULES={schoolsPerRegion:4,pastYears:12,startingFighters:3,fightersMin:7,fightersMax:9,news:60,matchChance:.27,coaching:10,playerFloor:4,prospects:7,tired:{condition:80,stamina:85}};
  // tired: how a fighter who has not recovered begins a tournament match.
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

  // Lines from titles.js.
  const tell=(s,lines)=>{for(const {text,ids} of lines)news(s,text,ids,ids.some(id=>isOwn(s,s.fighters[id])));};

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
  function sign(s,f,home,years,wage=M.wage(f)){
    f.schoolId=home.id;f.freeSince=null;f.morale=isOwn(s,f)?Mood.START:null;f.contract={wage,until:P.yearOf(s.week)+years-1};
    f.moves.push({week:s.week,type:'joined',schoolId:home.id});
  }
  function leave(s,f){f.moves.push({week:s.week,type:'left',schoolId:f.schoolId});f.schoolId=null;f.contract=null;f.freeSince=s.week;f.morale=f.promise=null;f.moraleLog=[];}
  const hiddenTraits=s=>random(s)<.5?[choose(s,Object.keys(P.HIDDEN))]:[];
  // A young adult at the start of a career. home is a school, or just {region} for somebody on the market.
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
      rating:M.START_RATING,hiddenTraits:hiddenTraits(s),freeSince:s.week,circuit:0});
    if(home.id)sign(s,s.fighters[id],home,between(s,2,3));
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
  // Care and constitution can shorten a recovery, but it always takes at least a week.
  function recoveryFor(s,f,side){
    let weeks=recovery(side);
    if(f.hiddenTraits.includes('hardy'))weeks=Math.min(2,weeks);
    if(weeks>1&&isOwn(s,f)&&random(s)<M.soonerChance(s))weeks--;
    return weeks;
  }
  function tally(s,id,result){const home=school(s,id);if(home){home.record[result]++;home.season[result]++;}}
  // Write a finished match into both careers and both schools. Used for every match in the world.
  // Rivals have no named events, so a match of theirs counts as the level both have reached.
  function settle(s,match,event){
    const people=match.sides.map(x=>s.fighters[x.fighter.id]);
    const result=match.winner===null?'draw':match.winner===0?'win':'loss',results=[result,P.inverse(result)];
    event??={circuit:Math.min(...people.map(Ring.reached))};
    const before=people.map(f=>f.streak),ratings=people.map(E.overall);
    people.forEach((f,i)=>{
      P.applyResult(f,people[1-i].id,results[i],s.week,s.week+recoveryFor(s,f,match.sides[i]),[match.method,match.round]);
      if(results[i]==='win'&&f.titleWait)f.titleWait--;
      f.xp+=Ring.xp(event,results[i]);tally(s,f.schoolId,results[i]);
    });
    M.rate(...people,match.winner);
    const homes=people.map(f=>school(s,f.schoolId));
    if(homes[0]&&homes[1]&&homes[0]!==homes[1])M.shiftReputation(...homes,match.winner);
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
  // Rivals fight each other. The player's fighters only fight when booked. Opponents with a booking
  // rest, and so do those in events so close that recovery from a match now could rule them out.
  const LONGEST_RECOVERY=3;
  function matchDay(s){
    for(const {t,round,bout} of Tour.due(s)){
      const [a,b]=[bout.a,bout.b].map(id=>s.fighters[id]),m=E.run(E.createMatch(...[a,b].map(f=>f.readyWeek>s.week?{...f,start:RULES.tired}:f),roll(s)));s.yearBouts++;
      settle(s,m,Tour.at(s,t,round));tell(s,Tour.decide(s,t.key,bout,m.winner===null?null:[a,b][m.winner].id).lines);
    }
    for(const k of Belt.due(s)){
      const {a,b}=s.titles[k].bout,m=E.run(E.createMatch(s.fighters[a],s.fighters[b],roll(s)));s.yearBouts++;
      settle(s,m,s.titles[k].bout.at);tell(s,Belt.decide(s,k,m.winner===null?null:'ab'[m.winner]).lines);
    }
    const held=new Set([...s.offers.filter(o=>o.week>s.week&&o.week<s.week+LONGEST_RECOVERY),...s.bookings.filter(b=>b.status==='booked')].map(o=>o.opponentId).concat([...Belt.reserved(s)],[...Tour.resting(s,LONGEST_RECOVERY)]));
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
    const own=isOwn(s,f);
    f.moves.push({week:s.week,type:'retired',schoolId:f.schoolId});P.retire(f);
    if(own||(P.bouts(f)>=30&&f.record.win>=f.record.loss*1.5))news(s,f.name+' retires at '+f.age+' with a record of '+total(f.record)+'.',[f.id],own);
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
  // Contracts cover whole years. When one runs out, rivals decide by the same wage limit the
  // player has. The player renews by hand, so an unrenewed fighter leaves.
  function expire(s){
    const year=P.yearOf(s.week);
    for(const f of shuffle(s,actives(s).filter(f=>f.contract&&f.contract.until<year))){
      if(f.retireWeek!==null){f.contract.until=year;continue;} // The last season is always seen out.
      const home=school(s,f.schoolId);
      if(isOwn(s,f)){leave(s,f);news(s,f.name+'’s contract has ended, and they are now a free agent.',[f.id],true);continue;}
      const wage=M.wage(f),fits=M.wages(s,home.id)-f.contract.wage+wage<=M.RULES.wageLimit;
      const keen=(f.age>=32?.55:.85)-(f.hiddenTraits.includes('loyal')?-.1:f.hiddenTraits.includes('ambitious')&&M.refusal(f,home)?.4:0);
      if(fits&&random(s)<keen)f.contract={wage,until:year+(f.hiddenTraits.includes('restless')?0:between(s,0,2))};
      else{leave(s,f);if(E.overall(f)>=80)news(s,f.name+' ('+E.overall(f)+') leaves '+home.name+' and is a free agent.',[f.id]);}
    }
  }
  // Free agents a rival trainer would look at. Everybody spends at least a week on the market first.
  function shop(s,home,market){
    let best=null,high=-Infinity;
    for(const f of market){
      if(f.schoolId||!M.canSign(s,home,f))continue;
      const score=E.overall(f)+Math.max(0,24-f.age)*3-Math.max(0,f.age-29)*2+(f.region===home.region?3:0)+random(s)*8;
      if(score>high){high=score;best=f;}
    }
    return best;
  }
  function recruit(s){
    const free=actives(s).filter(f=>!f.schoolId&&f.retireWeek===null),market=free.filter(f=>f.freeSince<s.week);
    for(const home of shuffle(s,Object.values(s.schools))){
      if(random(s)>=.09||members(s,home.id).length>=home.size)continue;
      const pick=random(s)<.65?shop(s,home,market):null;
      if(pick){
        sign(s,pick,home,between(s,1,3));
        if(E.overall(pick)>=80)news(s,home.name+' signs '+pick.name+' ('+E.overall(pick)+').',[pick.id]);
        continue;
      }
      const f=newcomer(s,home);s.yearDebuts++;
      if(f.potential>=90)news(s,'Word spreads of a gifted newcomer: '+f.name+', '+f.age+', of '+home.name+'.',[f.id]);
    }
    if(free.filter(f=>!f.schoolId&&f.age<=21).length<RULES.prospects&&random(s)<.5){newcomer(s,{region:choose(s,D.REGIONS).id});s.yearDebuts++;}
    // Those nobody signs for a year drift out of the arena, with the usual notice.
    for(const f of free)if(!f.schoolId&&f.freeSince<=s.week-P.YEAR_WEEKS&&random(s)<.05)f.retireWeek=s.week+P.YEAR_WEEKS/2;
  }
  // The player always has somebody to field: local trainees join a school that has almost emptied.
  function fillFloor(s){
    while(members(s,s.school.id).length<RULES.playerFloor){
      const t=newcomer(s,s.school);news(s,t.name+', '+t.age+', joins your short-handed school as a trainee.',[t.id],true);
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
      M.fadeRating(f);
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
      M.fadeIdle(s,f);
      const change=P.grow(f,roll(s));
      if(isOwn(s,f)){
        if(random(s)<M.level(s,'training')*.04){f.xp+=RULES.coaching;change.xp=RULES.coaching;}
        if(Object.keys(change).length)changes.push({id:f.id,change});
        continue;
      }
      // Better schools add some coaching on top of what matches teach.
      const home=school(s,f.schoolId);
      if(random(s)<(home?.level||0)*.04)f.xp+=RULES.coaching;
      spend(s,f);
    }
    for(const f of Ring.review(s))if(isOwn(s,f))news(s,f.name+' has qualified for the '+Ring.LEVELS[f.circuit].name+' circuit.',[f.id],true);
    s.week++;
    if(P.weekOfYear(s.week)===1)closeYear(s,P.yearOf(s.week-1));
    birthdays(s);if(P.weekOfYear(s.week)===1)expire(s);
    recruit(s);
    tell(s,Tour.begin(s));tell(s,Belt.open(s,(id,week)=>Tour.playing(s,id,week)));
    return changes;
  }

  /* ---- Creating a world ---- */
  // Adds regions, schools and a simulated past to a save, ending at the save's current week.
  // Fighters already in the save wait outside until the past is done.
  function generate(s){
    const now=s.week,waiting=s.fighters,offers=s.offers,bookings=s.bookings;
    Object.assign(s,{fighters:{},offers:[],bookings:[],schools:{},titles:Belt.start(),tours:Tour.start(),years:[],news:[],yearBouts:0,yearDebuts:0});
    s.school.region??='Aurelia';s.school.season=P.empty();
    s.regions=D.REGIONS.map(r=>({id:r.id,desc:r.desc,classes:r.id==='Sareth'?shuffle(s,['vanguard','dimachaerus']):shuffle(s,Object.keys(E.CLASSES)).slice(0,2)}));
    const names=shuffle(s,[...D.SCHOOLS]);
    s.week=1+P.YEAR_WEEKS*(Math.floor((now-1)/P.YEAR_WEEKS)-RULES.pastYears);
    for(const r of D.REGIONS){
      const towns=shuffle(s,[...r.towns]);
      for(let i=0;i<RULES.schoolsPerRegion;i++){
        const id='s-'+(Object.keys(s.schools).length+1),town=towns[i];
        s.schools[id]={id,name:names.pop().replace('{town}',town),town,region:r.id,level:clamp(between(s,2,4)+r.standing,1,5),size:between(s,RULES.fightersMin,RULES.fightersMax),record:P.empty(),season:P.empty()};
        s.schools[id].reputation=20+s.schools[id].level*10;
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
    sign(s,f,Object.values(s.schools).reduce((a,b)=>size(b)<size(a)?b:a),between(s,1,3));
  }
  return {RULES,random,between,school,members,newcomer,spend,hiddenTraits,sign,leave,fillFloor,news,tell,recovery,settle,retire,step,generate,place,total};
});
