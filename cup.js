/* The Schools Cup: a yearly knockout between schools. Says who gets in, how a tie between two schools
   works, how a rival picks its team, and what a school earns. The player's school and rivals follow the
   same rules, in the simulated past too. Works on a save; uses no randomness of its own (rng is passed
   in) and no browser. Functions that change something return lines of news: {text, ids, own}. All
   numbers are first guesses.

   save.cup:
     now    this year's Cup from the naming on, kept until the next: {year, rounds, winner}.
            rounds is a list of rounds, each a list of ties in bracket order.
     past   winners, newest first: [year, school id, id of the beaten finalist]
   A tie is {a, b, teams, bouts, winner, level}. a is the favourite, the school with the higher
   reputation when the tie was made, and b the underdog: ids of schools. teams holds the five fighters of
   each in order, null until they are named; a place in a team is null when nobody fills it. bouts are
   the results so far, one for each place: {winner: 0, 1 or null, how}, where how is '' for a match in the
   arena and 'empty' when a place was not filled. level is true if the favourite went through on level wins. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./titles.js'),require('./world-data.js'),require('./schools.js'));
  else root.SchoolsCup=factory(root.Arena,root.People,root.Circuits,root.Titles,root.WorldData,root.Schools);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,Belt,D,House){
  'use strict';
  const RULES={
    naming:2,         // Week of the year when the schools are named.
    weeks:[5,18,21],  // Regional finals, semifinals and final. Three weeks clear of tournaments and the grand title.
    places:2,         // Schools from each region.
    team:5,wins:3,    // Fighters in a team, and matches that win a tie.
    fans:6            // Supporters won over by winning the Cup.
  };
  // What each step adds, so a finalist has earned 150 dn and a winner 400 in all.
  const REWARDS={region:{purse:80,reputation:1},finalist:{purse:70,reputation:1},winner:{purse:320,reputation:4}};
  const LOOKS_AT=6; // Fighters a rival chooses its team from.
  const ROUNDS=['Regional final','Semifinal','Final'],CIRCUIT='schools';
  const start=()=>({now:null,past:[]});
  const members=(s,id)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id);
  const school=(s,id)=>House.find(s,id);
  const isOwn=(s,id)=>id===s.school.id;

  /* ---- Dates ---- */
  const weekIn=(year,n)=>(year-P.FIRST_YEAR)*P.YEAR_WEEKS+n;
  const roundWeek=(cup,n)=>weekIn(cup.year,RULES.weeks[n]);
  const nextNaming=s=>{const y=P.yearOf(s.week);return weekIn(P.weekOfYear(s.week)<RULES.naming?y:y+1,RULES.naming);};

  /* ---- Getting in ---- */
  // Schools of a region, the best known first. An empty school is not one yet: the player's, while the past is played.
  const standings=(s,region)=>[s.school,...Object.values(s.schools)].filter(h=>h.region===region&&members(s,h.id).length).sort((a,b)=>b.reputation-a.reputation);
  const tie=(s,x,y)=>{const [a,b]=school(s,x).reputation>=school(s,y).reputation?[x,y]:[y,x];return {a,b,teams:[null,null],bouts:[],winner:null,level:false};};
  // The regions take turns to meet in the semifinals.
  const order=year=>{const [first,...rest]=D.REGIONS.map(r=>r.id),n=P.mod(year,rest.length);return [first,rest[n],...rest.filter((_,i)=>i!==n)];};
  function name(s){
    const year=P.yearOf(s.week),fields=order(year).map(r=>standings(s,r).slice(0,RULES.places));
    if(fields.some(x=>x.length<RULES.places))return [];
    s.cup.now={year,rounds:[fields.map(([x,y])=>tie(s,x.id,y.id))],winner:null};
    const mine=own(s);
    return mine?[{text:'Your school has a place in the Schools Cup, and meets '+school(s,foe(s,mine.tie)).name+' in week '+mine.week+'.',ids:[],own:true}]:[];
  }

  /* ---- Ties ---- */
  const open=s=>{const c=s.cup.now;if(!c||c.winner)return [];const round=c.rounds.length-1;return c.rounds[round].filter(t=>!t.winner).map(t=>({tie:t,round,week:roundWeek(c,round)}));};
  const due=s=>open(s).filter(x=>x.week<=s.week);
  const own=s=>open(s).find(x=>isOwn(s,x.tie.a)||isOwn(s,x.tie.b))||null;
  const side=(s,t)=>isOwn(s,t.a)?0:1; // Which side the player is on.
  const ids=t=>[t.a,t.b];
  const foe=(s,t)=>ids(t)[1-side(s,t)];
  const score=t=>[0,1].map(i=>t.bouts.filter(b=>b.winner===i).length);
  // Still in it: has a tie ahead, or has won the latest round.
  const alive=(s,id)=>{const c=s.cup.now;return !!c&&!c.winner&&c.rounds.at(-1).some(t=>t.winner?t.winner===id:ids(t).includes(id));};
  // Whether a school has a tie in a week, or would have if it keeps winning.
  function playing(s,id,week){
    if(!alive(s,id))return false;
    const c=s.cup.now,from=c.rounds.length-1+(c.rounds.at(-1).some(t=>t.winner===id)?1:0);
    return RULES.weeks.some((_,n)=>n>=from&&roundWeek(c,n)===week);
  }
  // The likely teams of rivals with a tie in one of these weeks.
  function likely(s,from,to){
    const out=new Set();if(!s.cup.now||s.cup.now.winner)return out;
    for(const h of Object.values(s.schools))for(let w=from;w<=to;w++)if(playing(s,h.id,w)){for(const f of members(s,h.id).sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,LOOKS_AT))out.add(f.id);break;}
    return out;
  }
  // They rest before it, or nobody would be fit, and take no other match in the weeks it may cost them.
  const resting=(s,weeks)=>likely(s,s.week,s.week+weeks-1),kept=(s,week)=>likely(s,week-2,week);
  // In a team whose tie is not over. The place is still to come unless it has been fought.
  const picked=(s,id)=>open(s).some(({tie:t})=>t.teams.some(team=>team?.includes(id)));
  function at(s,round,t){
    const circuit=round===2?3:2,region=round===2?Ring.CAPITAL:school(s,t.a).region,{venue,town}=Ring.arenas(s,region).find(a=>a.circuit===circuit);
    return {circuit:CIRCUIT,region,venue,town,host:null};
  }

  /* ---- Who can be picked ---- */
  const tired=(s,f)=>f.readyWeek>s.week;
  // Why a fighter cannot take a place this week, or ''. A tired one can.
  function barred(s,f){
    if(f.status!=='active')return 'Has retired.';
    if(Belt.KEYS.some(k=>{const b=s.titles[k].bout;return b&&b.week===s.week&&[b.a,b.b].includes(f.id);}))return 'Has a title match this week.';
    if(f.recent[0]?.[0]===s.week)return 'Has already fought this week.';
    // A rival whom the player has already booked for the next weeks keeps that date.
    const until=isOwn(s,f.schoolId)?s.week:s.week+2;
    return s.bookings.some(b=>b.status==='booked'&&b.week<=until&&[b.fighterId,b.opponentId].includes(f.id))?'Has another match this week.':'';
  }
  const available=(s,id)=>members(s,id).filter(f=>!barred(s,f)).sort((a,b)=>strength(s,b)-strength(s,a));

  /* ---- Picking a team ----
     How likely one fighter is to beat another, measured in simulated matches: a point of overall, how their ways of
     fighting suit each other (see suits in engine.js, also in points of overall), morale, and starting tired or worn. */
  const ODDS={overall:.127,morale:3,tired:.6,worn:[0,.1,.25]};
  const strength=(s,f)=>E.rating(f)+E.formOf(f)*ODDS.morale/ODDS.overall-Math.max(tired(s,f)?ODDS.tired:0,ODDS.worn[P.workload(f,s.week)])/ODDS.overall;
  // Whether the way one fights suits them against the other: 1, -1, or 0 when it makes little difference.
  const edge=(a,b)=>{const n=E.suits(a,b);return n>=2?1:n<=-2?-1:0;};
  // suits: how well a's way of fighting works against b's, unless somebody knows less than all of it.
  const lean=(s,a,b,suits=E.suits(a,b))=>(strength(s,a)-strength(s,b))*ODDS.overall+suits*ODDS.overall;
  const chance=(s,a,b,suits)=>1/(1+Math.exp(-lean(s,a,b,suits)));
  const fill=list=>Array.from({length:RULES.team},(_,i)=>list[i]??null);
  // The five strongest, best first: where anybody would start.
  const suggest=(s,id)=>fill(available(s,id).slice(0,RULES.team).map(f=>f.id));
  // The chance of winning a tie, from the chance of winning each place.
  function odds(list){
    let left={'0,0':1},won=0;
    for(const p of list){
      const next={};
      for(const [k,v] of Object.entries(left)){
        const [w,l]=k.split(',').map(Number);
        if(w+1===RULES.wins)won+=v*p;else next[(w+1)+','+l]=(next[(w+1)+','+l]||0)+v*p;
        if(l+1<RULES.wins)next[w+','+(l+1)]=(next[w+','+(l+1)]||0)+v*(1-p);
      }
      left=next;
    }
    return won;
  }
  /* The underdog's answer: of every order of its best six, the one it believes in most. Its belief about
     each pair is a little off, so it answers well but not perfectly. */
  const DOUBT=2;
  function answer(s,id,against,rng){
    const pool=available(s,id).slice(0,LOOKS_AT),places=RULES.team;
    const belief=pool.map(f=>against.map(x=>x?1/(1+Math.exp(-lean(s,f,s.fighters[x])-(rng()+rng()-1)*DOUBT)):1));
    let best=null,high=-1;const team=Array(places).fill(null),used=new Set();
    // Chances of having won 0, 1, 2 and 3 matches so far; order does not matter for the total.
    const walk=(n,p)=>{
      if(n===places){if(p[3]>high){high=p[3];best=[...team];}return;}
      const options=pool.length-used.size,gaps=Math.max(0,places-pool.length);
      for(let i=0;i<pool.length;i++){
        if(used.has(i))continue;const q=belief[i][n];used.add(i);team[n]=pool[i].id;
        walk(n+1,[p[0]*(1-q),p[1]*(1-q)+p[0]*q,p[2]*(1-q)+p[1]*q,p[3]+p[2]*q]);used.delete(i);team[n]=null;
      }
      if(gaps&&options<places-n)walk(n+1,p); // Too few to fill every place: leave this one empty.
    };
    walk(0,[1,0,0,0]);return best;
  }
  // The favourite names its best five without knowing who will meet whom, so any order is as good.
  function shuffled(list,rng){const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
  // Rivals name their teams as far as it is their turn: the favourite first, then the underdog.
  function nameTeams(s,t,rng,all=false){
    const free=i=>all||!isOwn(s,ids(t)[i]);
    if(!t.teams[0]&&free(0))t.teams[0]=shuffled(suggest(s,t.a),rng);
    if(t.teams[0]&&!t.teams[1]&&free(1))t.teams[1]=answer(s,t.b,t.teams[0],rng);
  }
  // The player names a team: five ids, or null for a place left empty.
  function send(s,list,rng){
    const x=own(s);if(!x||x.week!==s.week)throw Error('There is no Cup tie to name a team for this week.');
    const t=x.tie,me=side(s,t);if(t.teams[me])throw Error('Your team has already been named.');
    const chosen=list.filter(Boolean);
    if(list.length!==RULES.team||new Set(chosen).size!==chosen.length)throw Error('Name each fighter once.');
    const can=new Set(available(s,s.school.id).map(f=>f.id));if(!chosen.length&&can.size)throw Error('Name at least one fighter.');
    if(chosen.some(id=>!can.has(id)))throw Error('Somebody in this team cannot fight this week.');
    t.teams[me]=[...list];nameTeams(s,t,rng);return settleEmpty(s,x);
  }

  /* ---- Results ---- */
  // The two fighters of the next place, or null when the tie is over or not ready.
  const nextPair=t=>t.winner||!t.teams[0]||!t.teams[1]?null:t.teams.map(team=>team[t.bouts.length]);
  // Places that somebody left empty are lost without a match. Repeated until two people can meet.
  function settleEmpty(s,x){
    const lines=[];
    for(let pair;(pair=nextPair(x.tie))&&pair.includes(null);)lines.push(...decide(s,x,pair[0]?0:pair[1]?1:null,'empty'));
    return lines;
  }
  // The result of one place: 0 for the favourite, 1 for the underdog, null for a draw.
  function decide(s,{tie:t,round},winner,how=''){
    t.bouts.push({winner,how});
    const [x,y]=score(t);if(Math.max(x,y)<RULES.wins&&t.bouts.length<RULES.team)return [];
    t.level=x===y;t.winner=x>=y?t.a:t.b;return finish(s,t,round);
  }
  // A result in the arena, and then any empty places after it.
  const record=(s,x,winner)=>[...decide(s,x,winner),...settleEmpty(s,x)];
  // earned collects what the player's school is owed, for career.js to pay.
  function reward(s,id,step){
    const h=school(s,id),{purse,reputation}=REWARDS[step];h.reputation=P.clamp(h.reputation+reputation,0,100);
    if(isOwn(s,id))s.cup.owed=(s.cup.owed||0)+purse;
  }
  function finish(s,t,round){
    const c=s.cup.now,w=school(s,t.winner),lost=t.winner===t.a?t.b:t.a,l=school(s,lost),mine=isOwn(s,w.id)||isOwn(s,l.id),[x,y]=score(t),count=t.level?x+'–'+y+', as the favourite':Math.max(x,y)+'–'+Math.min(x,y),lines=[];
    if(round===2){
      c.winner=w.id;s.cup.past.unshift([c.year,w.id,l.id]);reward(s,w.id,'winner');reward(s,l.id,'finalist');w.fans=P.clamp(w.fans+RULES.fans,5,100);
      lines.push({text:w.name+' wins the Schools Cup, beating '+l.name+' '+count+'.',ids:[],own:mine});
      if(House.offend(l,w,'cup'))lines.push({text:l.name+' and '+w.name+' are now bitter rivals.',ids:[],own:mine});
      return lines;
    }
    if(round===0)reward(s,w.id,'region');
    if(mine)lines.push({text:(isOwn(s,w.id)?'Your school beats '+l.name+' '+count+' and goes through to the Cup '+ROUNDS[round+1].toLowerCase()+' in week '+roundWeek(c,round+1)+'.':w.name+' beats your school '+count+' and knocks it out of the Schools Cup.'),ids:[],own:true});
    const list=c.rounds[round];
    if(list.every(t=>t.winner)){
      const through=list.map(t=>t.winner);c.rounds.push([]);
      for(let i=0;i<through.length;i+=2)c.rounds[round+1].push(tie(s,through[i],through[i+1]));
      const names=through.map(id=>school(s,id).name);
      lines.push({text:names.slice(0,-1).join(', ')+' and '+names.at(-1)+(round===0?' are in the semifinals of the Schools Cup.':' will meet in the final of the Schools Cup.'),ids:[]});
    }
    return lines;
  }

  /* ---- Keeping in step ---- */
  // Somebody in a named team has left or retired: their place is empty, unless it has been fought.
  function tidy(s){
    const lines=[];
    for(const x of open(s)){
      const t=x.tie;
      t.teams.forEach((team,i)=>team?.forEach((id,n)=>{if(id&&n>=t.bouts.length&&(s.fighters[id].status!=='active'||s.fighters[id].schoolId!==ids(t)[i]))team[n]=null;}));
      lines.push(...settleEmpty(s,x));
    }
    return lines;
  }
  // The start of a week: name the schools, and let a rival that is the favourite against the player show its team.
  function begin(s,rng){
    const lines=P.weekOfYear(s.week)===RULES.naming&&s.cup.now?.year!==P.yearOf(s.week)?name(s):[],x=own(s);
    if(x&&x.week===s.week)nameTeams(s,x.tie,rng);
    return lines;
  }
  // The player gives the place up before the first round, and the next school of the region takes it.
  const mayDecline=s=>{const x=own(s);return !!x&&x.round===0&&s.week<x.week&&standings(s,s.school.region).length>RULES.places;};
  function decline(s){
    if(!mayDecline(s))throw Error('The place can no longer be given up.');
    const list=s.cup.now.rounds[0],i=list.indexOf(own(s).tie),other=foe(s,list[i]),next=standings(s,s.school.region).find(h=>!isOwn(s,h.id)&&h.id!==other);
    list[i]=tie(s,other,next.id);
    return [{text:next.name+' takes your place in the Schools Cup.',ids:[],own:true}];
  }
  // Cups won by a school, or all of them, newest first: {year, school, beat}.
  const wins=(s,test=()=>true)=>s.cup.past.map(([year,school,beat])=>({year,school,beat})).filter(test);
  return {RULES,REWARDS,ROUNDS,CIRCUIT,start,roundWeek,nextNaming,standings,open,due,own,side,foe,score,alive,playing,resting,kept,picked,at,tired,barred,available,chance,edge,odds,suggest,answer,nameTeams,send,nextPair,record,settleEmpty,tidy,begin,mayDecline,decline,wins};
});
