/* The Schools Cup: a yearly knockout between the eight schools chosen on selection day, see race.js. Says how a tie
   between two schools works, how a rival picks its fighters, and what a school earns. The player's school and rivals
   follow the same rules, in the simulated past too. Works on a save; uses no randomness of its own (rng is passed in)
   and no browser. Functions that change something return lines of news: {text, ids, own}. All numbers are first guesses.

   save.cup:
     now    this year's Cup from selection day on, kept until the next: {year, seeds, rounds, winner}.
            seeds are ids of schools, the best first. rounds is a list of rounds, each a list of ties in bracket order.
     past   winners, newest first: [year, school id, id of the beaten finalist]
   A tie is {a, b, seal, teams, bouts, winner, level}. a is the higher seed and b the lower: ids of schools.
     seal   for each the fighter named in secret before the first match, who only fights if the tie is level at the
            end: null until named, '' for nobody.
     teams  who each has sent so far, in order; null for a place nobody could fill.
     bouts  the results so far, one for each match: {winner: 0, 1 or null, how}, where how is '' for a match in the arena
            and 'empty' when a place was not filled.
   The schools take turns: one presents a fighter and the other answers. The lower seed presents first, so the higher
   seed answers first. level is true if the higher seed went through on level wins. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./titles.js'),require('./world-data.js'),require('./schools.js'),require('./race.js'));
  else root.SchoolsCup=factory(root.Arena,root.People,root.Circuits,root.Titles,root.WorldData,root.Schools,root.Race);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,Belt,D,House,Race){
  'use strict';
  const RULES={
    naming:Race.RULES.day, // Week of the year when the schools are named.
    weeks:[19,20,21], // Quarterfinals, semifinals and final, clear of tournaments and the grand title. So close together that a school needs more than five.
    team:5,wins:3,    // Matches in a tie, and how many win it.
    fans:6            // Supporters won over by winning the Cup.
  };
  // What each step adds, so a finalist has earned 150 dn and a winner 400 in all.
  const REWARDS={quarter:{purse:80,reputation:1.5},finalist:{purse:70,reputation:1.5},winner:{purse:320,reputation:6}};
  const LOOKS_AT=6; // Fighters a rival chooses from.
  const ROUNDS=['Quarterfinal','Semifinal','Final'],CIRCUIT='schools';
  const start=()=>({now:null,past:[]});
  const members=(s,id)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id);
  const school=(s,id)=>House.find(s,id);
  const isOwn=(s,id)=>id===s.school.id;

  /* ---- Dates ---- */
  const weekIn=(year,n)=>(year-P.FIRST_YEAR)*P.YEAR_WEEKS+n;
  const roundWeek=(cup,n)=>weekIn(cup.year,RULES.weeks[n]);
  const nextNaming=s=>{const y=P.yearOf(s.week);return weekIn(P.weekOfYear(s.week)<RULES.naming?y:y+1,RULES.naming);};

  /* ---- The bracket ---- */
  // Which seeds meet, in bracket order: the first two can only meet in the final.
  const DRAW=[[1,8],[4,5],[2,7],[3,6]];
  const seed=(s,id)=>{const n=s.cup.now?.seeds?.indexOf(id)??-1;return n<0?null:n+1;};
  const tie=(s,x,y)=>{const [a,b]=seed(s,x)<=seed(s,y)?[x,y]:[y,x];return {a,b,seal:[null,null],teams:[[],[]],bouts:[],winner:null,level:false};};
  function name(s){
    const pick=s.race.pick;if(!pick)return [];
    s.cup.now={year:P.yearOf(s.week),seeds:[...pick.field],rounds:[],winner:null};
    s.cup.now.rounds.push(DRAW.map(pair=>tie(s,...pair.map(n=>pick.field[n-1]))));
    return [];
  }
  // Two schools with an old quarrel over a place in the Cup have to meet in it.
  const renewed=(s,ties)=>ties.map(t=>[t,Race.wound(s,t.a,t.b)]).filter(([,d])=>d&&d.year<s.cup.now.year).map(([t,d])=>({text:'A rivalry renewed: '+school(s,t.a).name+' and '+school(s,t.b).name+' meet in the Schools Cup. In year '+d.year+' the last place went to '+school(s,d.to).name+'.',ids:[],own:isOwn(s,t.a)||isOwn(s,t.b)}));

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
  const picked=(s,id)=>open(s).some(({tie:t})=>t.seal.includes(id)||t.teams.some(team=>team.includes(id)));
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
  // Whoever is sealed is kept for the end.
  function available(s,id){
    const kept=new Set(open(s).flatMap(x=>x.tie.seal));
    return members(s,id).filter(f=>!kept.has(f.id)&&!barred(s,f)).map(f=>[f,strength(s,f)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  }

  /* ---- Picking a team ----
     How likely one fighter is to beat another, measured in simulated matches: a point of overall, how their ways of
     fighting suit each other (see suits in engine.js, also in points of overall), morale, and starting tired or worn. */
  const ODDS={overall:.113,morale:3,tired:.6,worn:[0,.1,.25]};
  const strength=(s,f)=>E.rating(f)+E.formOf(f)*ODDS.morale/ODDS.overall-Math.max(tired(s,f)?ODDS.tired:0,ODDS.worn[P.workload(f,s.week)])/ODDS.overall;
  // Whether the way one fights suits them against the other: 1, -1, or 0 when it makes little difference.
  const edge=(a,b)=>{const n=E.suits(a,b);return n>=2?1:n<=-2?-1:0;};
  // suits: how well a's way of fighting works against b's, unless somebody knows less than all of it.
  const lean=(s,a,b,suits=E.suits(a,b))=>(strength(s,a)-strength(s,b))*ODDS.overall+suits*ODDS.overall;
  const chance=(s,a,b,suits)=>1/(1+Math.exp(-lean(s,a,b,suits)));

  /* ---- Taking turns ---- */
  const LAST=RULES.team-1;
  // Who presents match n (0 for the first): 1 is the lower seed.
  const opener=n=>n%2?0:1;
  /* What a tie waits for: {kind: 'seal', sides}, {kind: 'present', side}, {kind: 'answer', side, against}, {kind: 'fight', pair},
     or null when it is over. against and pair are ids of fighters, or null for nobody. */
  function step(t){
    if(t.winner)return null;
    const sides=[0,1].filter(i=>t.seal[i]===null),n=t.bouts.length;if(sides.length)return {kind:'seal',sides};
    if(n===LAST)for(const i of [0,1])if(t.teams[i].length===LAST)t.teams[i].push(t.seal[i]||null);
    const side=opener(n);
    if(t.teams[side].length===n)return {kind:'present',side};
    if(t.teams[1-side].length===n)return {kind:'answer',side:1-side,against:t.teams[side][n]};
    return {kind:'fight',pair:t.teams.map(team=>team[n])};
  }
  /* How a tie looks to a side: every way it can go, with both choosing well. mine and theirs are fighters, p[i][j] what it
     believes the chance of mine[i] against theirs[j] to be. It does not know whom the other has sealed. */
  const SEEN={turn:0,at:new Int32Array(65536),value:new Float64Array(65536)}; // Situations already worked out, for the present question.
  function outlook(p,last,n,won,first){
    const now=++SEEN.turn,mine=p.length,theirs=p[0]?.length||0;
    // Who can still be sent is counted in bits.
    const go=(a,b,n,won)=>{
      if(won===RULES.wins)return 1;if(n-won===RULES.wins)return 0;if(n===LAST)return last;
      const key=a|b<<6|n<<12|won<<14;if(SEEN.at[key]===now)return SEEN.value[key];
      let best;
      if(opener(n)===first){best=-1;for(let i=0;i<mine;i++)if(!(a>>i&1)){let low=2;for(let j=0;j<theirs;j++)if(!(b>>j&1))low=Math.min(low,after(a,b,n,won,i,j));if(low===2)low=after(a,b,n,won,i,-1);best=Math.max(best,low);}if(best<0)best=go(a,b,n+1,won);}
      else{best=2;for(let j=0;j<theirs;j++)if(!(b>>j&1)){let high=-1;for(let i=0;i<mine;i++)if(!(a>>i&1))high=Math.max(high,after(a,b,n,won,i,j));if(high<0)high=go(a,b|1<<j,n+1,won);best=Math.min(best,high);}if(best===2)best=go(a,b,n+1,Math.min(RULES.wins,won+1));}
      SEEN.at[key]=now;SEEN.value[key]=best;return best;
    };
    const after=(a,b,n,won,i,j)=>{const q=j<0?1:p[i][j];return q*go(a|1<<i,j<0?b:b|1<<j,n+1,won+1)+(1-q)*go(a|1<<i,j<0?b:b|1<<j,n+1,won);};
    return {go,after:(i,j)=>after(0,0,n,won,i,j),go0:()=>go(0,0,n,won)};
  }
  const DOUBT=1.2; // How far off, at most, a rival's belief about a pair is: it chooses well but not perfectly.
  // How two suit each other takes long to work out and hardly changes during a tie.
  const SUITS=new WeakMap();
  function suits(t,f,o){let m=SUITS.get(t);if(!m)SUITS.set(t,m=new Map());const k=f.id+' '+o.id;let v=m.get(k);if(v===undefined)m.set(k,v=E.suits(f,o));return v;}
  // Whom a side would name now, best first: ids. For a rival, rng makes it a little unsure; for advice to the player it is left out.
  function choices(s,t,side,rng=null){
    const now=step(t),mine=available(s,ids(t)[side]).slice(0,LOOKS_AT),theirs=available(s,ids(t)[1-side]).slice(0,LOOKS_AT),off=()=>rng?(rng()+rng()-1)*DOUBT:0;
    const power=new Map([...mine,...theirs].map(f=>[f,strength(s,f)])),of=f=>power.get(f)??strength(s,f);
    const believe=(f,o)=>1/(1+Math.exp(-(of(f)-of(o)+suits(t,f,o))*ODDS.overall-off())),mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:1,n=t.bouts.length,won=score(t)[side];
    if(now.kind==='seal'){
      const p=mine.map(f=>theirs.slice(0,LAST).map(o=>believe(f,o)));
      return mine.map((f,i)=>[f.id,outlook(p.filter((_,k)=>k!==i),mean(p[i]),0,0,side).go0()+off()*.03]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
    }
    const kept=s.fighters[t.seal[side]],last=kept?mean(theirs.map(o=>believe(kept,o))):theirs.length?0:.5;
    if(now.kind==='answer'){
      const o=s.fighters[now.against],list=o?[o,...theirs.filter(x=>x!==o)]:theirs,p=mine.map(f=>list.map(o=>believe(f,o))),look=outlook(p,last,n,won,side);
      return mine.map((f,i)=>[f.id,look.after(i,o?0:-1)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
    }
    const p=mine.map(f=>theirs.map(o=>believe(f,o))),look=outlook(p,last,n,won,side);
    return mine.map((f,i)=>[f.id,theirs.length?Math.min(...theirs.map((_,j)=>look.after(i,j))):look.after(i,-1)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  }
  // Puts a name down for a side: an id, or null for nobody.
  function put(t,side,id){if(t.seal[side]===null)t.seal[side]=id||'';else t.teams[side].push(id);}
  /* Goes on until the player has to choose or two people can meet. Rivals choose as far as it is their turn, and a side
     without anybody left leaves the place empty. all: choose for the player too. Returns lines of news. */
  function proceed(s,x,rng,all=false){
    const t=x.tie,lines=[],may=i=>all||!isOwn(s,ids(t)[i])||!available(s,ids(t)[i]).length;
    for(let now;now=step(t);){
      if(now.kind==='seal'){
        // Both are written down before either is known.
        const names=now.sides.filter(may).map(i=>[i,choices(s,t,i,rng)[0]||null]);for(const [i,id] of names)put(t,i,id);
        if(t.seal.includes(null))break;
      }else if(now.kind==='fight'){
        if(!now.pair.includes(null))break;
        lines.push(...decide(s,x,now.pair[0]?0:now.pair[1]?1:null,'empty'));
      }else if(may(now.side))put(t,now.side,choices(s,t,now.side,rng)[0]||null);
      else break;
    }
    return lines;
  }
  // The player's side of the tie this week and what it has to choose: 'seal', 'present', 'answer' or null.
  function asked(s){
    const x=own(s);if(!x||x.week!==s.week)return null;
    const me=side(s,x.tie),now=step(x.tie);return !now||now.kind==='fight'||!(now.sides?now.sides.includes(me):now.side===me)?null:{...now,x,me};
  }
  // The player names somebody, for the seal or the next match.
  function choose(s,id,rng){
    const ask=asked(s);if(!ask)throw Error('There is nobody to choose for the Schools Cup now.');
    if(!available(s,s.school.id).some(f=>f.id===id))throw Error('This fighter cannot take a place now.');
    put(ask.x.tie,ask.me,id);return proceed(s,ask.x,rng);
  }

  /* ---- Results ---- */
  // The two fighters of the next match, or null when somebody has to choose first or the tie is over.
  const nextPair=t=>{const now=step(t);return now?.kind==='fight'&&!now.pair.includes(null)?now.pair:null;};
  // The result of one match: 0 for the higher seed, 1 for the lower, null for a draw.
  function decide(s,{tie:t,round},winner,how=''){
    t.bouts.push({winner,how});
    const [x,y]=score(t);if(Math.max(x,y)<RULES.wins&&t.bouts.length<RULES.team)return [];
    t.level=x===y;t.winner=x>=y?t.a:t.b;return finish(s,t,round);
  }
  // A result in the arena, and then whatever follows without the player.
  const record=(s,x,winner,rng,all)=>[...decide(s,x,winner),...proceed(s,x,rng,all)];
  // earned collects what the player's school is owed, for career.js to pay.
  function reward(s,id,step){
    const h=school(s,id),{purse,reputation}=REWARDS[step];h.reputation=P.clamp(h.reputation+reputation,0,100);
    if(isOwn(s,id))s.cup.owed=(s.cup.owed||0)+purse;
  }
  function finish(s,t,round){
    const c=s.cup.now,w=school(s,t.winner),lost=t.winner===t.a?t.b:t.a,l=school(s,lost),mine=isOwn(s,w.id)||isOwn(s,l.id),[x,y]=score(t),count=t.level?x+'–'+y+', as the higher seed':Math.max(x,y)+'–'+Math.min(x,y),lines=[];
    if(round===2){
      c.winner=w.id;s.cup.past.unshift([c.year,w.id,l.id]);reward(s,w.id,'winner');reward(s,l.id,'finalist');w.fans=P.clamp(w.fans+RULES.fans,5,100);
      lines.push({text:w.name+' wins the Schools Cup, beating '+l.name+' '+count+'.',ids:[],own:mine});
      if(House.offend(l,w,'cup'))lines.push({text:l.name+' and '+w.name+' are now bitter rivals.',ids:[],own:mine});
      return lines;
    }
    if(round===0)reward(s,w.id,'quarter');
    if(mine)lines.push({text:(isOwn(s,w.id)?'Your school beats '+l.name+' '+count+' and goes through to the Cup '+ROUNDS[round+1].toLowerCase()+' in week '+roundWeek(c,round+1)+'.':w.name+' beats your school '+count+' and knocks it out of the Schools Cup.'),ids:[],own:true});
    const list=c.rounds[round];
    if(list.every(t=>t.winner)){
      const through=list.map(t=>t.winner);c.rounds.push([]);
      for(let i=0;i<through.length;i+=2)c.rounds[round+1].push(tie(s,through[i],through[i+1]));
      const names=through.map(id=>school(s,id).name);
      lines.push(...renewed(s,c.rounds[round+1]));
      lines.push({text:names.slice(0,-1).join(', ')+' and '+names.at(-1)+(round===0?' are in the semifinals of the Schools Cup.':' will meet in the final of the Schools Cup.'),ids:[]});
    }
    return lines;
  }

  /* ---- Keeping in step ---- */
  // Somebody who was named has left or retired: their place is empty, unless it has been fought.
  function tidy(s,rng){
    const lines=[],gone=(id,home)=>s.fighters[id].status!=='active'||s.fighters[id].schoolId!==home;
    for(const x of open(s)){
      const t=x.tie;
      ids(t).forEach((home,i)=>{const n=t.bouts.length;if(t.seal[i]&&gone(t.seal[i],home)){if(t.teams[i][LAST]===t.seal[i])t.teams[i][LAST]=null;t.seal[i]='';}if(t.teams[i][n]&&gone(t.teams[i][n],home))t.teams[i][n]=null;});
      if(x.week<=s.week&&(isOwn(s,t.a)||isOwn(s,t.b)))lines.push(...proceed(s,x,rng));
    }
    return lines;
  }
  // The start of a week: draw the bracket on selection day, and let a rival who meets the player make its first choice.
  function begin(s,rng){
    const lines=P.weekOfYear(s.week)===RULES.naming&&s.cup.now?.year!==P.yearOf(s.week)?name(s):[],x=own(s);
    if(s.cup.now?.seeds&&s.week===roundWeek(s.cup.now,0))lines.push(...renewed(s,s.cup.now.rounds[0]));
    if(x&&x.week===s.week)lines.push(...proceed(s,x,rng));
    return lines;
  }
  // The player gives the place up before the first round, and the next school in the ranking takes it, as the last seed was.
  const heir=s=>{const list=Race.latest(s);return list?Race.order(list).find(id=>!s.cup.now.seeds.includes(id)):null;};
  const mayDecline=s=>{const x=own(s);return !!x&&x.round===0&&s.week<x.week&&!!heir(s);};
  function decline(s){
    if(!mayDecline(s))throw Error('The place can no longer be given up.');
    const c=s.cup.now,next=heir(s),t=own(s).tie,at=side(s,t)?'b':'a';
    c.seeds[c.seeds.indexOf(s.school.id)]=next;t[at]=next;
    return [{text:school(s,next).name+' takes your place in the Schools Cup.',ids:[],own:true}];
  }
  // Cups won by a school, or all of them, newest first: {year, school, beat}.
  const wins=(s,test=()=>true)=>s.cup.past.map(([year,school,beat])=>({year,school,beat})).filter(test);
  return {RULES,REWARDS,ROUNDS,CIRCUIT,DRAW,start,seed,roundWeek,nextNaming,open,due,own,side,foe,score,alive,playing,resting,kept,picked,at,tired,barred,available,chance,edge,opener,step,choices,proceed,asked,choose,nextPair,record,tidy,begin,mayDecline,decline,wins};
});
