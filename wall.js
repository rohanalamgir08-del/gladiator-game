/* The street wall: what the city paints and scratches outside the school. Bills for the matches everybody waits for,
   what the rivals have to say about them, runs, records, champions and farewells. Everything is read off the career as
   it stands now, so nothing is saved, and it fits older careers too. Rivals write in their own temper.
   news(s) returns the marks as {key, kind, week, ...}, what is still to come first and then the newest first.
   Works on a save; uses no randomness and no browser, and changes nothing. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./titles.js'),require('./life.js'),require('./vow.js'),require('./marks.js'),require('./follow.js'));
  else root.Wall=factory(root.Arena,root.People,root.Temper,root.Titles,root.Life,root.Vow,root.Marks,root.Follow);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,Belt,Life,Vow,Marks,Follow){
  'use strict';
  const RULES={
    heat:2,        // The grudge that makes a match one for the wall; see People.GRUDGES.
    kept:48,       // Weeks a mark stays.
    pairs:3,       // Rivalries on the wall at once.
    run:5,near:2,  // Wins in a row worth counting, and how close to a record is close.
    wins:5,        // The same for the most wins of all time.
    farewell:20,   // Wins that earn a painting on leaving the arena.
    farewells:2,   // The most of those.
    away:3,        // News of those the player follows.
    child:12       // Matches during which somebody is still known by a parent.
  };
  // What a rival has scratched: before a match, after winning it and after losing it. {n} is the other one's first name.
  const VOICES={
    proud:['{n} again? Bring a better one.','{n} fought well. I fought better.','One bad day. Ask me about the others.'],
    humble:['I still dream about {n}. Not good dreams.','Somebody tell {n} that I was lucky.','{n} earned it. I will come back.'],
    eager:['Is it time yet? I have been ready since the last one!','Again! Tomorrow! {n}, are you awake?','I know what I did wrong now. {n}, again!'],
    dry:['I shall bring {n} a pillow.','Found: one {n}. Lying down. Collect at the gate.','I have had better afternoons.'],
    boastful:['Come early. With {n}, I am quick.','{n} is finished. I finished it.','The sun was in my eyes. Both of them.'],
    wary:['{n} favours one side. I will not say which.','I saw every step {n} took. Twice.','{n} changed something. I will find out what.'],
    gentle:['I hope nobody gets hurt. But I will win.','Is {n} all right? Somebody tell me.','Well done, {n}. Truly.'],
    fiery:['{n}! I AM COMING FOR YOU!','{n}! STAY DOWN NEXT TIME!','{n}! THIS IS NOT OVER!']
  };
  // What a wall says when nobody has done anything.
  const IDLE=['whoever reads this reads slowly','the bread at the corner is old. so is the baker','lost: one sandal. left. sad','i was here. so was my dog','do not lean on this wall','lucius owes me two cups of wine','quiet week'];
  const first=f=>f.name.split(' ')[0];
  const voice=(g,when,f)=>VOICES[Temper.of(g)][['before','won','lost'].indexOf(when)].replaceAll('{n}',first(f));
  // The same from anybody, where whoever once was in the player's school speaks to the player instead.
  const word=(s,g,when,f)=>Follow.former(s,g)?Follow.voice(s,g,when,f):voice(g,when,f);
  const own=s=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===s.school.id);
  /* Every meeting of f and g that is still known, oldest first: {week, won: true, false or null for a draw, method,
     round, circuit, score: how it stood afterwards, number: which meeting it was}. */
  function meetings(s,f,g){
    const list=Life.meetings(s,f.id,g.id),side=f.id<g.id?0:1,now=(f.met[g.id]||[0,0,0]).slice(0,3),out=[];
    for(let i=list.length-1,n=P.meetings(f,g.id);i>=0;i--,n--){
      const [week,who,method,round,circuit]=list[i],won=who===null?null:who===side;
      out.unshift({week,won,method,round,circuit,score:[...now],number:n});now[won===null?2:won?0:1]--;
    }
    return out;
  }
  const roman=n=>{let out='';for(const [v,t] of [[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(n>=v){out+=t;n-=v;}return out;};
  // The best of a number over everybody there has ever been, leaving one person out.
  const best=(s,not,of)=>Object.values(s.fighters).reduce((a,f)=>f!==not&&of(f)>(a?of(a):0)?f:a,null);

  function rivalries(s){
    const out=[],told=new Set(),recent=w=>w>s.week-RULES.kept,add=(kind,week,f,g,more={})=>out.push({key:kind+f.id+g.id+week,kind,week,fighterId:f.id,otherId:g.id,...more});
    for(const b of s.bookings)if(b.status==='booked'){
      const f=s.fighters[b.fighterId],g=s.fighters[b.opponentId],heat=P.grudge(f,g.id),n=P.meetings(f,g.id),once=Follow.former(s,g);
      if(heat<RULES.heat&&!b.title&&!once)continue;
      told.add(f.id+g.id);add('bill',b.week,f,g,{number:n+1,score:(f.met[g.id]||[0,0,0]).slice(0,3),title:b.title||null,bookingId:b.id,once});
      if(heat>=RULES.heat||once)add('scrawl',s.week,f,g,{text:word(s,g,'before',f)});
    }
    const past=own(s).flatMap(f=>Object.keys(f.met).filter(id=>P.grudge(f,id)>=RULES.heat).map(id=>{const g=s.fighters[id],all=meetings(s,f,g);return {f,g,all,last:all[all.length-1]};})).filter(x=>x.last&&recent(x.last.week)).sort((a,b)=>b.last.week-a.last.week||b.last.number-a.last.number);
    for(const {f,g,all,last} of past.slice(0,RULES.pairs)){
      const before=all[all.length-2];
      if(!told.has(f.id+g.id))add('bill',last.week,f,g,{number:last.number,score:last.score,over:last.won===null?'A draw':first(last.won?f:g)+(E.isEarly(last.method)&&last.round?', round '+last.round:' wins')});
      if(last.won===null)continue;
      // An old insult that has been answered since.
      if(last.won&&before&&before.won===false&&recent(before.week))add('scrawl',before.week,f,g,{text:word(s,g,'won',f),struck:true});
      if(!told.has(f.id+g.id)||last.week===s.week)add('scrawl',last.week,f,g,{text:word(s,g,last.won?'lost':'won',f)});
    }
    // Somebody who once was in the school writes after a first meeting too.
    for(const f of own(s))for(const [week,id,result] of f.recent){
      const g=s.fighters[id];
      if(result!=='draw'&&recent(week)&&P.grudge(f,id)<RULES.heat&&!told.has(f.id+id)&&Follow.former(s,g)&&Follow.left(s,g)<=week){told.add(f.id+id);add('scrawl',week,f,g,{text:word(s,g,result==='win'?'lost':'won',f)});}
    }
    return out;
  }
  function records(s){
    const out=[],run=own(s).sort((a,b)=>b.streak-a.streak||b.popularity-a.popularity)[0];
    if(run&&run.streak>=RULES.run){
      const top=best(s,run,f=>f.bestStreak),n=top?.bestStreak||0;
      out.push({key:'run'+run.id+run.streak,kind:'run',week:run.recent[0]?.[0]??s.week,fighterId:run.id,n:run.streak,most:n,holder:top?.id??null,broken:run.streak>n,close:run.streak<=n&&n-run.streak<=RULES.near});
    }
    const wins=own(s).sort((a,b)=>b.record.win-a.record.win)[0];
    if(wins){
      const top=best(s,wins,f=>f.record.win),n=top?.record.win||0,by=wins.record.win-n;
      if(n>=RULES.farewell&&by>=-RULES.wins&&by<=RULES.wins)out.push({key:'wins'+wins.id+wins.record.win,kind:'wins',week:wins.recent[0]?.[0]??s.week,fighterId:wins.id,n:wins.record.win,most:n,holder:top.id,broken:by>0});
    }
    return out;
  }
  function people(s){
    const out=[],team=own(s);
    for(const r of Belt.reigns(s,x=>x.to===null&&team.some(f=>f.id===x.id))){
      const count=(id)=>Belt.reigns(s,x=>x.id===id&&x.key===r.key).length,others=new Set(Belt.reigns(s,x=>x.key===r.key&&x.id!==r.id).map(x=>x.id)),n=count(r.id);
      out.push({key:'champion'+r.key+r.id+r.from,kind:'champion',week:r.from,fighterId:r.id,title:r.key,n,defenses:r.defenses,most:Math.max(0,...[...others].map(count))});
    }
    // Who has sworn to beat whom: the player's own, and the strongest of those who are after them.
    for(const f of team)if(Vow.open(f)?.kind==='foe')out.push({key:'vow'+f.id,kind:'vow',week:f.vow.week,fighterId:f.id,otherId:f.vow.id});
    const hunt=team.flatMap(f=>Vow.hunters(s,f).map(g=>({f,g}))).sort((a,b)=>E.overall(b.g)-E.overall(a.g))[0];
    if(hunt)out.push({key:'hunt'+hunt.g.id,kind:'hunt',week:hunt.g.vow.week,fighterId:hunt.f.id,otherId:hunt.g.id});
    const gone=[];for(const f of Object.values(s.fighters)){
      const end=f.moves[f.moves.length-1],before=f.moves[f.moves.length-2];
      if(f.status==='retired'&&end?.type==='retired'&&s.week-end.week<RULES.kept&&f.record.win>=RULES.farewell&&(end.schoolId||before?.schoolId)===s.school.id)gone.push({key:'farewell'+f.id,kind:'farewell',week:end.week,fighterId:f.id});
    }
    out.push(...gone.sort((a,b)=>b.week-a.week||s.fighters[b.fighterId].record.win-s.fighters[a.fighterId].record.win).slice(0,RULES.farewells));
    for(const f of team)if(f.kin?.relation==='child'&&P.bouts(f)<=RULES.child&&s.fighters[f.kin.id])out.push({key:'child'+f.id,kind:'child',week:f.moves[f.moves.length-1]?.week??s.week,fighterId:f.id,otherId:f.kin.id});
    for(const x of Follow.news(s).filter(x=>x.weight>=Follow.RULES.big).slice(0,RULES.away))out.push({key:x.key,kind:'away',week:x.week,fighterId:x.f.id,text:x.line,once:Follow.former(s,x.f)});
    return out;
  }
  function news(s){
    const list=[...rivalries(s),...records(s),...people(s)].map((x,i)=>[x,i]).sort((a,b)=>b[0].week-a[0].week||a[1]-b[1]).map(x=>x[0]);
    const year=P.yearOf(s.week);for(let i=0;i<Math.max(1,4-list.length);i++)list.push({key:'idle'+(year+i)%IDLE.length,kind:'idle',week:s.week-RULES.kept,text:IDLE[(year+i)%IDLE.length]});
    return list;
  }
  // The name over the gate: the best loved of those who have a nickname.
  const gate=s=>own(s).filter(f=>Marks.nick(f)).sort((a,b)=>b.popularity-a.popularity)[0]||null;
  // The one thing worth walking outside for this week, or null.
  const headline=s=>news(s).find(x=>x.kind==='bill'&&x.week>=s.week||x.kind==='scrawl'&&!x.struck&&x.week>=s.week-1||x.close||x.broken&&x.week>=s.week-1)||null;
  return {RULES,VOICES,voice,word,meetings,roman,news,gate,headline};
});
