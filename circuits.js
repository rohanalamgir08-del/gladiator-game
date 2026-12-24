/* Circuits: the four levels of competition, who may enter each, where events are held and what
   they pay. The same rules serve the player's fighters and every rival. Works on a save; uses no
   randomness and no browser. Every number is a first guess: change LEVELS to retune the climb.

   A fighter's circuit is the highest level they have qualified for, 0 to 3 (an index in LEVELS).
   It never goes down. An event is an entry in save.offers:
   {id, week, circuit, region, venue, town, host, opponentId}. host is the school that holds a
   local event. circuit is EXHIBITION for matches arranged before circuits existed: those keep
   their old terms and anybody may enter. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./world-data.js'));
  else root.Circuits=factory(root.Arena,root.People,root.Economy,root.WorldData);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,D){
  'use strict';
  /* wins, top, overall   career wins, world ranking place and overall needed to qualify. top is for a
                 world of sixteen schools; see top()
     prize,crowd multiply the usual pay for a match against that opponent
     standard    overall that opponents at this level are chosen around
     xp          multiplies the XP a match teaches, for both sides
     fame        extra popularity for the winner; a loser or a draw gets half, rounded down */
  const LEVELS=[
    {id:'local',name:'Local',wins:0,top:0,overall:0,prize:.7,crowd:.5,fame:0,standard:60,xp:1,desc:'Small rings run by the schools. Open to everybody.'},
    {id:'provincial',name:'Provincial',wins:5,top:80,overall:62,prize:1,crowd:.7,fame:1,standard:69,xp:1.3,desc:'The main arena of a region, against proven fighters.'},
    {id:'grand',name:'Grand',wins:13,top:40,overall:70,prize:1.4,crowd:1,fame:2,standard:76,xp:1.7,desc:'The great arenas, where whole regions come to watch.'},
    {id:'imperial',name:'Imperial',wins:23,top:24,overall:76,prize:2.2,crowd:1.6,fame:3,standard:83,xp:2.2,desc:'The Imperial Arena in Aurelia. Only the best in the world.'}
  ];
  const EXHIBITION='exhibition',SHOW={name:'Exhibition',prize:1,crowd:1,fame:0,xp:1,desc:'Arranged before the circuits began. Anybody may enter.'};
  // Title and tournament matches come from titles.js and tournaments.js and have no entry rules here.
  const TITLES={title:{id:'title',name:'Title',prize:3,crowd:2.2,fame:5,xp:2.2,desc:'A championship match.'},crown:{id:'title',name:'Grand title',prize:5,crowd:3.5,fame:8,xp:2.2,desc:'The Imperial Grand Championship.'},
    'cup-provincial':{id:'cup',name:'Tournament',prize:1.3,crowd:1,fame:2,xp:1.5,desc:'The Provincial Tournament.'},
    'cup-grand':{id:'cup',name:'Tournament',prize:1.8,crowd:1.4,fame:3,xp:1.9,desc:'The Grand Tournament.'},
    'cup-imperial':{id:'cup',name:'Tournament',prize:2.8,crowd:2,fame:4,xp:2.4,desc:'The Imperial Tournament.'},
    'cup-class':{id:'cup',name:'Tournament',prize:1.8,crowd:1.4,fame:3,xp:1.9,desc:'A tournament for one class.'},
    duel:{id:'duel',name:'Challenge',prize:1.4,crowd:1.7,fame:3,xp:1.6,desc:'Part of a challenge between two schools.'},
    schools:{id:'schools',name:'Schools Cup',prize:1.5,crowd:1.6,fame:2,xp:1.6,desc:'A tie between two schools.'}};
  const level=o=>LEVELS[o.circuit]||TITLES[o.circuit]||SHOW;
  const reached=f=>f.circuit??0;

  /* ---- Qualifying ---- */
  // The world ranking place a level asks for. A bigger world has more fighters in the same share of the ranking.
  const top=(s,n)=>Math.round(LEVELS[n].top*M.size(s));
  // What a fighter needs for a level, and how far along they are. place is their world ranking, 0 if unranked.
  function needs(s,f,n,place){
    const x=LEVELS[n],most=top(s,n),list=[];
    if(x.wins)list.push({text:x.wins+' career wins',ok:f.record.win>=x.wins,now:'has '+f.record.win});
    if(most)list.push({text:'Top '+most+' in the world',ok:place>0&&place<=most,now:place?'is #'+place:'unranked, needs '+M.RANKED_BOUTS+' matches'});
    if(x.overall)list.push({text:x.overall+' overall',ok:E.overall(f)>=x.overall,now:'has '+E.overall(f)});
    return list;
  }
  const missing=(s,f,n,place)=>needs(s,f,n,place).filter(x=>!x.ok);
  // Moves everybody in people up as far as they qualify. Returns those who moved.
  function review(s,people=Object.values(s.fighters).filter(f=>f.status==='active')){
    const places=new Map(M.rankings(s).map((f,i)=>[f.id,i+1])),up=[];
    for(const f of people){
      const was=reached(f);f.circuit=was;
      while(f.circuit<LEVELS.length-1&&!missing(s,f,f.circuit+1,places.get(f.id)||0).length)f.circuit++;
      if(f.circuit>was)up.push(f);
    }
    return up;
  }
  // Why a fighter may not enter an event, or ''.
  function entryError(s,f,event){
    const n=event.circuit;if(!LEVELS[n]||reached(f)>=n)return '';
    return LEVELS[n].name+' events need '+missing(s,f,n,M.rank(s,f)).map(x=>x.text[0].toLowerCase()+x.text.slice(1)+' ('+x.now+')').join(' and ')+'.';
  }

  /* ---- Where and when ----
     Every week each region holds a local event, two of them a provincial one and one a grand
     one, taking turns. The imperial event is always in the capital region. */
  const CAPITAL='Aurelia';
  const slate=week=>{
    const r=D.REGIONS.map(x=>x.id),at=n=>r[P.mod(week+n,r.length)];
    return [...r.map(region=>[0,region]),[1,at(0)],[1,at(2)],[2,at(1)],[3,CAPITAL]];
  };
  const OWN_RING='Sand Court';
  // Arenas belong to the save: local rings stand in the towns of its schools, great arenas in the towns left over.
  function arenas(s,region){
    const data=D.REGIONS.find(r=>r.id===region),hosts=[...(s.school.region===region?[s.school]:[]),...Object.values(s.schools||{}).filter(h=>h.region===region)];
    const free=data.towns.filter(t=>!hosts.some(h=>h.town===t)),town=i=>free[i]||data.towns[i];
    return [
      ...hosts.map(h=>({circuit:0,venue:h===s.school?OWN_RING:data.arenas.local.replace('{town}',h.town),town:h.town||'',host:h.id})),
      {circuit:1,venue:data.arenas.provincial,town:town(0),host:null},{circuit:2,venue:data.arenas.grand,town:town(1),host:null},
      ...(data.arenas.imperial?[{circuit:3,venue:data.arenas.imperial,town:'',host:null}]:[])
    ];
  }
  // Who hosts an event and gives the verdict: {name, taste}. Great arenas have an editor of their own. A rival
  // match has no venue, only a region and a level.
  function editor(event){
    const {arenas:at,editors}=D.REGIONS.find(r=>r.id===event.region)||D.REGIONS[0],great=['provincial','grand','imperial'];
    const key=event.venue?great.find(k=>at[k]===event.venue):LEVELS[event.circuit]?.id,[name,taste]=editors[key]||(key==='imperial'?D.REGIONS.find(r=>r.id===CAPITAL).editors.imperial:editors.local);
    return {name,taste};
  }
  // The event in one place of a week's slate, without an opponent.
  function event(s,week,slot){
    const [circuit,region]=slate(week)[slot],list=arenas(s,region).filter(a=>a.circuit===circuit);
    return {id:week+'-'+slot,week,region,...list[P.mod(week,list.length)]};
  }
  const SLOTS=slate(1).length;

  /* ---- Rewards ---- */
  // What an event pays this fighter for this opponent, as a part of its full prize and crowd. Title, tournament and
  // Cup matches are not chosen, so they always pay in full. Without a fighter, the most it can pay.
  const worth=(event,opponent,f)=>!f||event.title||event.tour||event.cup?1:M.worth(f,opponent);
  const prize=(event,opponent,result='win',f=null)=>Math.round(M.prize(opponent,result)*level(event).prize*worth(event,opponent,f));
  const fame=(event,result)=>result==='win'?level(event).fame:Math.floor(level(event).fame/2);
  const xp=(event,result)=>Math.round(P.XP[result]*level(event).xp);
  return {LEVELS,CAPITAL,EXHIBITION,SLOTS,OWN_RING,level,reached,top,needs,missing,review,entryError,slate,arenas,editor,event,worth,prize,fame,xp};
});
