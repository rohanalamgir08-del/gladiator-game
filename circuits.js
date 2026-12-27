/* Circuits: the road from the Pits to the Colosseum. Who may enter each level, where events are held, what
   they pay and how long a fighter rests afterwards. Works on a save; uses no randomness and no browser.
   Every number was checked in simulated careers: change LEVELS to retune the climb.

   A fighter's circuit is the level they stand on, 0 to 3 (an index in LEVELS). They may enter events of that level
   and of the one below. Rivals move up as soon as they meet the marks. The player's fighters get a summons then,
   and have to win a qualifying match; see career.js. Whoever keeps losing goes back down a level.
   climb on a fighter is the first week in which they may move up again, or null. An event is an entry in save.offers:
   {id, week, circuit, region, venue, town, host, opponentId}. host is the school that holds a
   event in the Pits: opponents often come from there. circuit is EXHIBITION for matches arranged before circuits existed: those keep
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
     rest        fewest and most weeks before the next match
     load        how much a match counts towards being worn; see workload in people.js
     chance      how often a rival who is ready fights, each week
     place       the level inside a sentence
     fame        extra popularity for the winner of a match the player's fighters have a part in; a loser or a draw gets half, rounded down
     known       popularity a win and anything else brings, [3,1] where nothing is said: small crowds spread a name slowly */
  const LEVELS=[
    {id:'local',name:'The Pits',place:'the Pits',wins:0,top:0,overall:0,prize:.65,crowd:.6,fame:0,known:[2,0],standard:60,xp:.65,rest:[1,2],load:.5,chance:.42,desc:'Dirt rings behind the villages. Open to beginners.'},
    {id:'provincial',name:'Provincial',place:'the provincial arenas',wins:8,top:80,overall:62,prize:1.2,crowd:1,fame:1,known:[2,1],standard:69,xp:1.05,rest:[2,3],load:.75,chance:.4,desc:'The main arena of a region, against proven fighters.'},
    {id:'grand',name:'Grand',place:'the grand arenas',wins:18,top:40,overall:70,prize:2,crowd:1.7,fame:3,standard:76,xp:1.65,rest:[3,4],load:1,chance:.36,desc:'The great arenas, where whole regions come to watch.'},
    {id:'imperial',name:'The Colosseum',place:'the Colosseum',wins:28,top:24,overall:76,prize:3.8,crowd:3,fame:5,standard:83,xp:2.4,rest:[4,6],load:1.25,chance:.36,desc:'The Colosseum in Aurelia, before the emperor. Only the best in the world.'}
  ];
  /* again: weeks before another summons after a lost qualifying match, and before anybody who has gone down may climb again.
     slip: this many losses in the last `of` matches cost a level. */
  const RULES={again:{lost:6,slipped:12},slip:{losses:4,of:5},rest:[1,3]};
  const EXHIBITION='exhibition',SHOW={name:'Exhibition',prize:1,crowd:1,fame:0,xp:1,desc:'Arranged before the circuits began. Anybody may enter.'};
  // Title and tournament matches come from titles.js and tournaments.js and have no entry rules here.
  const TITLES={title:{id:'title',name:'Title',prize:4.2,crowd:3.3,fame:7,xp:2.6,rest:[3,4],desc:'A championship match.'},crown:{id:'title',name:'Grand title',prize:7,crowd:5,fame:10,xp:2.9,rest:[4,6],desc:'The Imperial Grand Championship.'},
    'cup-provincial':{id:'cup',name:'Tournament',prize:1.4,crowd:1.1,fame:2,xp:1.4,desc:'The Provincial Tournament.'},
    'cup-grand':{id:'cup',name:'Tournament',prize:2.2,crowd:1.7,fame:4,xp:1.85,desc:'The Grand Tournament.'},
    'cup-imperial':{id:'cup',name:'Tournament',prize:4,crowd:3.1,fame:6,xp:2.5,desc:'The Imperial Tournament.'},
    'cup-class':{id:'cup',name:'Tournament',prize:2.2,crowd:1.7,fame:4,xp:1.85,desc:'A tournament for one class.'},
    schools:{id:'schools',name:'Schools Cup',prize:1.8,crowd:1.8,fame:2,xp:1.9,desc:'A tie between two schools.'}};
  const level=o=>LEVELS[o.circuit]||TITLES[o.circuit]||SHOW;
  const reached=f=>f.circuit??0;
  // The level and the venue for a heading. There is only one Colosseum.
  const where=(o,name=level(o).name)=>name+(o.venue&&!name.includes(o.venue)?' · '+o.venue:'');
  // Whose arena a match is held in, 0 to 3, for its drawing.
  const STAGES={title:2,crown:3,'cup-provincial':1,'cup-grand':2,'cup-imperial':3,'cup-class':2,schools:2};
  const stage=o=>LEVELS[o.circuit]?o.circuit:o.cup&&o.venue==='Colosseum'?3:STAGES[o.circuit]??1;
  // Fewest and most weeks of rest after an event. Tournament rounds and Cup ties come too close together for more than three.
  const rest=o=>level(o).rest||RULES.rest;
  // The longest rest a fighter may need from an ordinary match of their own level.
  const longest=f=>LEVELS[reached(f)].rest[1];
  // A level opens with the climb and closes again two levels later: nobody great goes back to beat beginners.
  const open=(f,n)=>!LEVELS[n]||n<=reached(f)&&n>=reached(f)-1;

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
  // Whether a fighter meets every mark for the next level and may climb now.
  const worthy=(s,f,place)=>reached(f)<LEVELS.length-1&&(f.climb??-Infinity)<=s.week&&!missing(s,f,reached(f)+1,place).length;
  // Moves rivals up as far as they qualify, and with all the player's fighters too, who otherwise have to win a match for it. Returns those who moved.
  function review(s,people=Object.values(s.fighters).filter(f=>f.status==='active'),all=false){
    const places=new Map(M.rankings(s).map((f,i)=>[f.id,i+1])),up=[];
    for(const f of people){
      const was=reached(f);f.circuit=was;if(!all&&f.schoolId===s.school.id)continue;
      while(worthy(s,f,places.get(f.id)||0))f.circuit++;
      if(f.circuit>was)up.push(f);
    }
    return up;
  }
  const champion=(s,f)=>Object.values(s.titles||{}).some(t=>t.holder===f.id);
  // Champions are safe, and so is anybody still as strong as the opponents usually asked there: that is only bad luck.
  const safe=(s,f)=>!reached(f)||champion(s,f)||E.overall(f)>=LEVELS[reached(f)].standard;
  // Whether the matches that count have cost a fighter their level, and whether the next loss would.
  function slipping(s,f){
    const {losses,of}=RULES.slip,since=Number.isFinite(f.climb)?f.climb-RULES.again.slipped:-Infinity,list=f.recent.slice(0,of).filter(r=>r[0]>since);
    const lost=list.filter(r=>r[2]==='loss').length,kept=list.slice(0,of-1).filter(r=>r[2]==='loss').length;
    return {due:lost>=losses,near:!safe(s,f)&&kept>=losses-1};
  }
  // After a loss: takes a fighter down a level if there have been too many. Returns whether it did.
  function slip(s,f){
    if(f.status!=='active'||safe(s,f)||!slipping(s,f).due)return false;
    f.circuit--;f.climb=s.week+RULES.again.slipped;f.summons=null;return true;
  }
  // Calls those of the player's fighters who meet the marks. A letter waits until it is answered, whatever happens to their ranking. Returns whom it called.
  function summon(s,people){
    const places=new Map(M.rankings(s).map((f,i)=>[f.id,i+1]));
    return people.filter(f=>!f.summons&&worthy(s,f,places.get(f.id)||0)).map(f=>{f.summons={week:s.week};return f;});
  }
  // Why a fighter may not enter an event, or ''.
  function entryError(s,f,event){
    const n=event.circuit;if(event.qualifier||open(f,n))return '';
    if(n<reached(f))return 'Has outgrown '+LEVELS[n].place+'.';
    const list=missing(s,f,n,M.rank(s,f)),title=LEVELS[n].name;
    return title+' events need '+(!list.length?'a win in the qualifying match':list.map(x=>x.text[0].toLowerCase()+x.text.slice(1)+' ('+x.now+')').join(' and '))+'.';
  }

  /* ---- Where and when ----
     Every week each region holds an event in the Pits, three a provincial one and two a grand one, taking turns. The
     two at the Colosseum are always in the capital. New ones go at the end: a saved event is known by its place here. */
  const CAPITAL='Aurelia';
  const slate=week=>{
    const r=D.REGIONS.map(x=>x.id),at=n=>r[P.mod(week+n,r.length)];
    return [...r.map(region=>[0,region]),[1,at(0)],[1,at(2)],[2,at(1)],[3,CAPITAL],[1,at(1)],[2,at(3)],[3,CAPITAL]];
  };
  // Arenas belong to the save: the Pits are in the towns of its schools, great arenas in the towns left over.
  function arenas(s,region){
    const data=D.REGIONS.find(r=>r.id===region),hosts=[...(s.school.region===region?[s.school]:[]),...Object.values(s.schools||{}).filter(h=>h.region===region)];
    const free=data.towns.filter(t=>!hosts.some(h=>h.town===t)),town=i=>free[i]||data.towns[i],home=h=>h.town||town(2); // An old school without a town takes the first one left after the great arenas.
    return [
      ...hosts.map(h=>({circuit:0,venue:data.arenas.local.replace('{town}',home(h)),town:home(h),host:h.id})),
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
  /* How much of the usual XP a match teaches, from who the opponent was. gap: how many points of overall the opponent is
     better. The chance to win never counts, so beating somebody strong with the right style is worth all of it.
       curve    gap and part of the usual, with straight lines in between
       better   from this gap on, how a defeat went matters: a verdict teaches `close` more, being stopped
                early only `stopped`, and in the first round `atOnce`
     Title, tournament and Cup matches are not chosen, so they never teach less than usual. */
  const LESSON={curve:[[-15,.4],[-10,.65],[-5,.9],[0,1],[5,1.1],[10,1.2],[15,1.25]],better:3,close:.2,stopped:.9,atOnce:.7};
  function lesson(event,gap,result='win',match=null){
    const {curve,better,close,stopped,atOnce}=LESSON,i=curve.findIndex(([g])=>gap<=g);
    let part=i<0?curve[curve.length-1][1]:curve[i][1];
    if(i>0){const [[a,x],[b,y]]=[curve[i-1],curve[i]];part=x+(y-x)*(gap-a)/(b-a);}
    if(match&&result==='loss'&&gap>=better)part=!E.isEarly(match.method)?part+close:match.round<=1?atOnce:stopped;
    return event.title||event.tour||event.cup||TITLES[event.circuit]?Math.max(1,part):part;
  }
  // Without a gap, what a match against an equal teaches.
  const xp=(event,result,gap=0,match=null)=>Math.round(P.XP[result]*level(event).xp*lesson(event,gap,result,match));
  return {LEVELS,RULES,CAPITAL,EXHIBITION,SLOTS,level,where,stage,reached,rest,longest,open,worthy,slipping,slip,summon,top,needs,missing,review,entryError,slate,arenas,editor,event,worth,prize,fame,LESSON,lesson,xp};
});
