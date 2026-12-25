/* Individual tournaments: who gets a place, the draw, each round, and what the winner earns.
   Four are held in the middle of every year, with eight fighters each: one for each of the three
   higher circuits, and one for a class, which changes every year. Rivals and the player's fighters
   follow the same rules, in the simulated past too. Works on a save; uses no randomness and no
   browser. Functions that change something return lines of news: {text, ids}. All numbers are
   first guesses.

   save.tours:
     now    this year's tournaments from the draw on, kept until the next draw:
            {key, year, field, seeds, rounds, winner}. key is a circuit id or a class id. field holds
            eight ids in bracket order, seeds the seed of each id. rounds is a list of
            rounds, each a list of matches {a, b, winner, how}; how is '' for a result in the arena,
            'draw' when the seed decided it and 'walkover' when somebody was missing.
     past   winners, newest first: [year, key, winner id, school id, id of the beaten finalist] */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./circuits.js'),require('./titles.js'),require('./world-data.js'));
  else root.Tournaments=factory(root.Arena,root.People,root.Economy,root.Circuits,root.Titles,root.WorldData);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Ring,Belt,D){
  'use strict';
  const RULES={
    size:8,
    draw:8,            // Week of the year when places are given out.
    weeks:[11,13,15],  // Quarterfinals, semifinals and final.
    reputation:2,      // What a school gains when its fighter wins.
    fame:5             // Extra popularity for the winner.
  };
  const ROUNDS=['Quarterfinal','Semifinal','Final'],CLASSES=Object.keys(E.CLASSES);
  // Where a tournament is held, and the winner's purse.
  const KINDS={
    provincial:{circuit:1,purse:60},grand:{circuit:2,purse:120},imperial:{circuit:3,purse:250},class:{circuit:2,purse:150}
  };
  const isClass=key=>Object.hasOwn(E.CLASSES,key);
  const kind=key=>KINDS[isClass(key)?'class':key];
  const NAMES={provincial:'Provincial',grand:'Grand',imperial:'Imperial'};
  const name=key=>(isClass(key)?E.CLASSES[key].name:NAMES[key])+' Tournament';
  // Best first: a fighter who qualifies for two takes the earlier one.
  const keys=year=>['imperial',CLASSES[P.mod(year,CLASSES.length)],'grand','provincial'];
  const start=()=>({now:[],past:[]});
  // The title whose next match the winner earns, or null.
  const prizeTitle=key=>key==='imperial'?Belt.GRAND:isClass(key)?key:null;
  const isOwn=Belt.isOwn;

  /* ---- Dates ---- */
  const weekIn=(year,n)=>(year-P.FIRST_YEAR)*P.YEAR_WEEKS+n;
  const roundWeek=(t,n)=>weekIn(t.year,RULES.weeks[n]);
  const nextDraw=s=>{const y=P.yearOf(s.week);return weekIn(P.weekOfYear(s.week)<RULES.draw?y:y+1,RULES.draw);};

  /* ---- Places ----
     The best ranked fighters on a circuit play for its tournament, so prospects have one of their
     own. The class tournament takes the best of its class who are not in the Imperial one. A
     circuit with too few fighters fills up from the level below. */
  function qualified(s,key,taken,last){
    const free=M.rankings(s).filter(f=>!taken.has(f.id)&&(f.retireWeek===null||f.retireWeek>last)),c=kind(key).circuit;
    return isClass(key)?free.filter(f=>f.loadout===key):[...free.filter(f=>Ring.reached(f)===c),...free.filter(f=>Ring.reached(f)===c-1)];
  }
  // The fields as they would be if the draw were held for this year: [{key, ids}], in seed order.
  function places(s,year=P.yearOf(s.week),out=new Set()){
    const taken=new Set(out),last=weekIn(year,RULES.weeks[2]);
    return keys(year).map(key=>{const ids=qualified(s,key,taken,last).slice(0,RULES.size).map(f=>f.id);if(ids.length===RULES.size)ids.forEach(id=>taken.add(id));return {key,ids};});
  }
  // Seeds 1 and 2 can only meet in the final. Then teammates are moved apart, into opposite halves if
  // possible, by exchanging the slots that change the seeding least.
  const SLOTS=[0,7,3,4,1,6,2,5];
  function bracket(s,ids){
    const slots=SLOTS.map(i=>ids[i]),home=id=>s.fighters[id].schoolId;
    const clash=a=>{let n=0;for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)if(home(a[i])&&home(a[i])===home(a[j]))n+=i>>1===j>>1?10:i>>2===j>>2?3:0;return n;};
    for(let round=0;round<8;round++){
      let best=null,low=clash(slots);if(!low)break;
      for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){
        const next=[...slots];[next[i],next[j]]=[next[j],next[i]];
        const score=clash(next)+Math.abs(ids.indexOf(slots[i])-ids.indexOf(slots[j]))*.1+(Math.min(ids.indexOf(slots[i]),ids.indexOf(slots[j]))<2?.5:0);
        if(score<low){low=score;best=next;}
      }
      if(!best)break;slots.splice(0,8,...best);
    }
    return slots;
  }
  const pairs=ids=>{const list=[];for(let i=0;i<ids.length;i+=2)list.push({a:ids[i],b:ids[i+1],winner:null,how:''});return list;};
  function draw(s){
    const year=P.yearOf(s.week),lines=[];
    s.tours.now=places(s,year).filter(x=>x.ids.length===RULES.size).map(({key,ids})=>{
      const field=bracket(s,ids);
      return {key,year,field,seeds:Object.fromEntries(ids.map((id,i)=>[id,i+1])),rounds:[pairs(field)],winner:null};
    });
    for(const t of s.tours.now){
      const own=t.field.filter(id=>isOwn(s,id));
      if(own.length)lines.push({text:own.map(id=>s.fighters[id].name).join(', ').replace(/, ([^,]*)$/,' and $1')+(own.length>1?' have places':' has a place')+' in the '+name(t.key)+', from week '+roundWeek(t,0)+'.',ids:own});
    }
    return lines;
  }

  /* ---- Matches ---- */
  const current=t=>t.winner?null:t.rounds.at(-1);
  // Every match still to be fought: {t, key, round, week, bout}.
  const open=s=>s.tours.now.flatMap(t=>(current(t)||[]).filter(b=>!b.winner).map(bout=>({t,key:t.key,round:t.rounds.length-1,week:roundWeek(t,t.rounds.length-1),bout})));
  const due=s=>open(s).filter(x=>x.week<=s.week);
  const find=(s,id)=>s.tours.now.find(t=>!t.winner&&alive(t,id));
  // Still in it: has a match to fight, or has won the latest round.
  const alive=(t,id)=>!t.winner&&t.rounds.at(-1).some(b=>b.winner?b.winner===id:[b.a,b.b].includes(id));
  // A round that a fighter has, or would have if they keep winning, in a given week.
  function playing(s,id,week){
    const t=find(s,id);if(!t)return false;
    const done=t.rounds.at(-1).some(b=>b.winner===id),from=t.rounds.length-1+(done?1:0);
    return RULES.weeks.some((w,n)=>n>=from&&roundWeek(t,n)===week);
  }
  const entrants=s=>new Set(s.tours.now.flatMap(t=>t.field.filter(id=>alive(t,id))));
  // Entrants whose next round is so close that another match could leave them tired for it.
  const resting=(s,weeks)=>new Set([...entrants(s)].filter(id=>{for(let w=s.week;w<s.week+weeks;w++)if(playing(s,id,w))return true;return false;}));
  function place(t,round){
    const x=kind(t.key),region=x.circuit===3?Ring.CAPITAL:D.REGIONS[P.mod(t.year+x.circuit+round+(isClass(t.key)?1:0),D.REGIONS.length)].id;
    return {circuit:'cup-'+(isClass(t.key)?'class':t.key),region};
  }
  function at(s,t,round){
    const p=place(t,round),{venue,town}=Ring.arenas(s,p.region).find(a=>a.circuit===kind(t.key).circuit);
    return {...p,venue,town,host:null};
  }

  /* ---- Results ---- */
  // winner is an id, or null for a draw: then the higher seed goes through.
  // Returns {lines, winner, how, won}; won is true when this decided the tournament.
  function decide(s,key,bout,winner,how=''){
    const t=s.tours.now.find(t=>t.key===key),lines=[];
    bout.winner=winner||(t.seeds[bout.a]<t.seeds[bout.b]?bout.a:bout.b);bout.how=winner?how:'draw';
    const own=[bout.a,bout.b].filter(id=>isOwn(s,id)),round=t.rounds.length-1,lost=bout.winner===bout.a?bout.b:bout.a,w=s.fighters[bout.winner];
    if(round===2){
      t.winner=w.id;s.tours.past.unshift([t.year,key,w.id,w.schoolId,lost]);
      w.popularity=Math.min(100,w.popularity+RULES.fame);M.honour(s,w,'tournament',key==='imperial');
      const home=w.schoolId===s.school.id?s.school:s.schools[w.schoolId];if(home)home.reputation=P.clamp(home.reputation+RULES.reputation,0,100);
      const title=prizeTitle(key),shot=title&&s.titles[title].holder!==w.id&&w.status==='active';if(shot)s.titles[title].shot=w.id;
      lines.push({text:w.name+' wins the '+name(key)+(shot?' and earns the next match for the '+Belt.name(title):'')+'.',ids:[w.id,lost]});
    }else{
      if(own.length)lines.push({text:w.name+(bout.how==='walkover'?' goes':bout.how==='draw'?' draws with '+s.fighters[lost].name+' and goes':' beats '+s.fighters[lost].name+' and goes')+' through to the '+ROUNDS[round+1].toLowerCase()+' of the '+name(key)+(bout.how==='draw'?' as the higher seed':'')+'.',ids:[bout.a,bout.b]});
      if(t.rounds[round].every(b=>b.winner))t.rounds.push(pairs(t.rounds[round].map(b=>b.winner)));
    }
    return {lines,winner:bout.winner,how:bout.how,won:round===2};
  }
  // Somebody leaves a tournament. Before it begins the next in line takes the place; later the opponent goes through.
  function withdraw(s,id){
    const t=find(s,id);if(!t)throw Error('This fighter is not in a tournament.');
    const f=s.fighters[id],lines=[{text:f.name+' withdraws from the '+name(t.key)+'.',ids:[id]}];
    if(t.rounds.length===1&&s.week<roundWeek(t,0)){
      const taken=new Set(s.tours.now.flatMap(x=>x.field)),next=qualified(s,t.key,taken,roundWeek(t,2))[0];
      if(next){
        t.field[t.field.indexOf(id)]=next.id;t.seeds[next.id]=t.seeds[id];delete t.seeds[id];
        for(const b of t.rounds[0])for(const side of ['a','b'])if(b[side]===id)b[side]=next.id;
        lines.push({text:next.name+' takes the free place in the '+name(t.key)+'.',ids:[next.id]});return lines;
      }
    }
    lines.push(...leave(s,t,id));return lines;
  }
  function leave(s,t,id){
    const b=t.rounds.at(-1).find(b=>!b.winner&&[b.a,b.b].includes(id));if(!b)return []; // Already through: they will be missed in the next round.
    return decide(s,t.key,b,b.a===id?b.b:b.a,'walkover').lines;
  }
  // The start of a week: hold the draw, and send opponents of those who have retired through.
  function begin(s){
    const lines=tidy(s);
    if(P.weekOfYear(s.week)===RULES.draw&&!s.tours.now.some(t=>t.year===P.yearOf(s.week)))lines.push(...draw(s));
    return lines;
  }
  function tidy(s){
    const lines=[];
    for(let again=true;again;){again=false;for(const x of open(s)){const gone=[x.bout.a,x.bout.b].find(id=>s.fighters[id].status!=='active');if(gone&&!x.bout.winner){lines.push(...leave(s,x.t,gone));again=true;break;}}}
    return lines;
  }
  // Tournaments won by a fighter or a school, newest first: {year, key, id, school, beat}.
  const wins=(s,test)=>s.tours.past.map(([year,key,id,school,beat])=>({year,key,id,school,beat})).filter(test);
  return {RULES,KINDS,ROUNDS,name,keys,kind,isClass,isOwn,start,prizeTitle,roundWeek,nextDraw,places,bracket,draw,open,due,find,alive,playing,entrants,resting,at,decide,withdraw,begin,tidy,wins};
});
