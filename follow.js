/* Fighters the player follows outside the school. Whoever leaves it is followed without being asked for, and so is
   anybody else the player picks. The news is read off careers the game keeps anyway, so a save holds only the list:
   save.follow  {fighter id: [week it began, highest arena seen, week they reached it or null]}.
   It also gives former members a voice when they stand across from the player: what they remember (keepsakes.js), or
   else their temper. Uses no randomness and no browser, and changes nothing in the world or in a fight. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./people.js'),require('./temper.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./keepsakes.js'));
  else root.Follow=factory(root.People,root.Temper,root.Circuits,root.Titles,root.Tournaments,root.Keepsakes);
})(typeof globalThis!=='undefined'?globalThis:this,function(P,Temper,Ring,Belt,Tour,Keep){
  'use strict';
  const RULES={
    kept:P.YEAR_WEEKS, // Weeks a line stays news, and how long somebody stays on the list after retiring.
    run:8,             // Wins in a row worth telling.
    big:3              // Weight from which it is painted on the street wall.
  };
  // What a former member has to say to the player: before a match, after winning it and after losing it. {n} is the opponent.
  const VOICES={
    proud:['You had the best of them behind your gate, and you let me go.','You could have had that win. Think about it on the way home.','You taught {n} well. I should know, I was there first.'],
    humble:['I still say good morning the way we did in your yard.','I learned that in your yard. Thank you.','{n} has a good teacher. I remember.'],
    eager:['Watch me! You will not believe how much I have learned!','Did you see? Did you see that?','I wanted that one more than any other!'],
    dry:['I see that my old bed is taken. By {n}.','You may keep the bed.','I had hoped for a warmer welcome.'],
    boastful:['Tell your cook to set a place for me. I am coming to win.','I was always the best one you had!','I let {n} have it. For old times.'],
    wary:['I know every trick of your yard. So does {n}. We shall see.','You never changed the drills.','You changed the drills. I should have asked.'],
    gentle:['It is good to see you again. I mean it.','I am sorry that it had to be your {n}.','Look after {n}. Better than anybody.'],
    fiery:['YOU LET ME GO! NOW WATCH!','THAT WAS FOR THE GATE YOU CLOSED!','I WILL BE BACK AT YOUR GATE!']
  };
  const first=f=>f.name.split(' ')[0];
  const isOwn=(s,f)=>f.status==='active'&&f.schoolId===s.school.id;
  const former=(s,f)=>!isOwn(s,f)&&f.moves.some(m=>m.type==='left'&&m.schoolId===s.school.id);
  // The week they last left the player's school.
  const left=(s,f)=>f.moves.filter(m=>m.type==='left'&&m.schoolId===s.school.id).at(-1)?.week??Infinity;
  const has=(s,id)=>Object.hasOwn(s.follow||{},id);
  function add(s,f){(s.follow??={})[f.id]??=[s.week,Ring.reached(f),null];}
  const drop=(s,id)=>{if(s.follow)delete s.follow[id];};
  // Everybody on the list, as fighters.
  const list=s=>Object.keys(s.follow||{}).map(id=>s.fighters[id]);
  const homeOf=(s,id)=>id===s.school.id?s.school:s.schools[id];

  /* What has happened to one of them lately, newest first: [{key, week, weight, heard, line}]. line is a sentence
     without the name. heard: the week in which the player learns of it. What happens as a week opens is known at once,
     and the results of a week when the next one begins. */
  function events(s,f){
    const [since,,rose]=s.follow[f.id],out=[],from=Math.max(since,s.week-RULES.kept);
    const say=(kind,week,weight,line,opens=false)=>{if(week!==null&&week>=from)out.push({key:kind+f.id+week,week,weight,heard:opens?week:week+1,line:line[0].toUpperCase()+line.slice(1)+'.'});};
    if(rose!==null)say('rise',rose,s.follow[f.id][1]===Ring.LEVELS.length-1?4:2,'has reached '+Ring.LEVELS[s.follow[f.id][1]].place,true);
    f.moves.forEach((m,i)=>{
      if(m.type==='joined'&&m.schoolId!==s.school.id&&(m.week>since||f.moves[i-1]?.type!=='left'))say('joins',m.week,1,(f.moves[i-1]?.schoolId===m.schoolId?'fights on for ':'now fights for ')+homeOf(s,m.schoolId).name,true);
      if(m.type==='retired')say('ends',m.week,3,'has retired, after '+f.record.win+' win'+(f.record.win===1?'':'s'));
    });
    for(const r of Belt.reigns(s,r=>r.id===f.id)){
      say('crown'+r.key,r.from,5,'is the new '+Belt.champion(r.key));
      if(r.to!==null&&r.how==='lost')say('fall'+r.key,r.to,3,'has lost the title of '+Belt.champion(r.key));
    }
    // Only the year of a tournament is kept, and the final has its own week in it.
    for(const t of Tour.wins(s,t=>t.id===f.id))say('cup'+t.key,Math.min(s.week,(t.year-P.FIRST_YEAR)*P.YEAR_WEEKS+Tour.RULES.weeks.at(-1)),5,'has won the '+Tour.name(t.key));
    for(const [week,kind,,n] of f.life)if(kind==='run'&&n>=RULES.run)say('run',week,2,'has won '+n+' in a row');
    if(f.vow?.how==='kept')say('vow',f.vow.end,2,'has kept a vow');
    return out.sort((a,b)=>b.week-a.week||b.weight-a.weight);
  }
  // The same for everybody on the list: [{f, ...event}].
  const news=s=>list(s).flatMap(f=>events(s,f).map(x=>({f,...x}))).sort((a,b)=>b.week-a.week||b.weight-a.weight);
  // What has reached the player this week.
  const heard=s=>news(s).filter(x=>x.heard===s.week);
  // The next match against the player's school, or undefined.
  const next=(s,f)=>s.bookings.filter(b=>b.status==='booked'&&b.opponentId===f.id).sort((a,b)=>a.week-b.week)[0];

  // At the start of a week, once everybody has moved: notes who has come further, and forgets who retired long ago.
  function week(s){
    for(const f of list(s)){
      const x=s.follow[f.id],at=Ring.reached(f),end=f.moves.at(-1);
      if(isOwn(s,f)||f.status==='retired'&&s.week-end.week>RULES.kept){drop(s,f.id);continue;}
      if(at>x[1]){x[1]=at;x[2]=s.week;}
    }
  }

  /* What g, who once was in the player's school, says about f, whom they meet. when: before, won or lost, as g sees it. */
  function voice(s,g,when,f){
    if(when==='before'){const m=Keep.speaks(s,g);if(m)return m.says;}
    return VOICES[Temper.of(g)][['before','won','lost'].indexOf(when)].replaceAll('{n}',first(f));
  }
  // Careers from before the list: whoever has left and still fights is on it from now on.
  function settle(s){
    if(s.follow)return;s.follow={};
    for(const f of Object.values(s.fighters))if(f.status==='active'&&former(s,f))add(s,f);
  }
  const sound=s=>s.follow===undefined||!!s.follow&&typeof s.follow==='object'&&Object.entries(s.follow).every(([id,x])=>Object.hasOwn(s.fighters,id)&&Array.isArray(x)&&Number.isInteger(x[0])&&!!Ring.LEVELS[x[1]]);
  return {RULES,VOICES,former,left,has,add,drop,list,events,news,heard,next,week,voice,settle,sound};
});
