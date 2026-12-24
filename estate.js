/* What a school does with its treasury: the games it hosts, the great works it builds, and buying a fighter out of
   a contract. Upkeep of buildings is in economy.js. All of it is paid from the treasury, which also pays next
   year's budget, so every one of them competes with the rest. Only the player's school does this.
   career.js carries the results into the calendar and the rosters. Works on a save; uses no browser. All
   numbers are first guesses, checked in simulated careers.

   save.estate:
     games   the next games: {week, size}, or null
     year    the year of the latest games that were held or announced
     held    past games, newest first: [week, size, won, lost, places left empty, showing: 1, 0 or -1]
     works   [{key, paid, from: week, done: week or null, who: fighter id, region}], oldest first
     bought  the year of the latest buyout
     unpaid  {facility: weeks without upkeep} */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./world.js'),require('./schools.js'),require('./titles.js'),require('./tournaments.js'),require('./cup.js'));
  else root.Estate=factory(root.Arena,root.People,root.Economy,root.World,root.Schools,root.Titles,root.Tournaments,root.SchoolsCup);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,W,House,Belt,Tour,Cup){
  'use strict';
  const {clamp}=P;
  const start=()=>({games:null,year:null,held:[],works:[],bought:null,unpaid:{}});
  const dn=n=>Math.round(n).toLocaleString('en-US')+' dn';
  const short=(s,cost)=>s.school.treasury<cost?'The treasury holds '+dn(s.school.treasury)+'.':'';
  const active=(s,id)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id);

  /* ---- Games at home, once a year ----
     Rivals close to your own best come to your arena. Winning more than you lose, with every place filled,
     makes a good showing. matches is also how many opponents are invited; fame goes to everybody of yours who
     fought, fans to the mood of the supporters. A poor showing costs as much as a good one earns. */
  const SIZES={
    small:{name:'Local games',cost:1500,matches:3,arena:1,fame:3,fans:8,reputation:.5},
    grand:{name:'Great games',cost:2500,matches:4,arena:3,fame:5,fans:12,reputation:1},
    imperial:{name:'Imperial games',cost:4000,matches:5,arena:5,work:'marble',fame:8,fans:16,reputation:2}
  };
  const NOTICE=2; // Weeks between the announcement and the games, at least.
  // Weeks of the year without a Cup tie, a tournament round or the grand title.
  const clear=week=>{const n=P.weekOfYear(week);return !Cup.RULES.weeks.includes(n)&&!Tour.RULES.weeks.includes(n)&&n!==P.YEAR_WEEKS;};
  function gamesWeek(s){let week=s.week+NOTICE;while(!clear(week))week++;return week;}
  function gamesError(s,size){
    const x=SIZES[size],e=s.estate,year=P.yearOf(gamesWeek(s));if(!x)return 'Unknown games.';
    if(e.games)return 'Your next games are already announced.';
    if(e.year===year)return 'You have hosted games in year '+year+'. Once a year is enough.';
    if(M.level(s,'arena')<x.arena)return 'Needs a home arena of level '+x.arena+'.';
    if(x.work&&!built(s,x.work))return 'Needs the '+WORKS[x.work].name.toLowerCase()+'.';
    return short(s,x.cost);
  }
  function host(s,size){
    const error=gamesError(s,size);if(error)throw Error(error);
    const week=gamesWeek(s);M.pay(s,'games',-SIZES[size].cost);
    s.estate.games={week,size};s.estate.year=P.yearOf(week);return s.estate.games;
  }
  // The places of the coming games, without opponents, as events for the calendar.
  const places=s=>{const g=s.estate.games;return g?Array.from({length:SIZES[g.size].matches},(_,i)=>({id:'g-'+g.week+'-'+i,week:g.week,games:g.size,circuit:'games-'+g.size,region:s.school.region,venue:'Sand Court',town:s.school.town||'',host:s.school.id})):[];};
  // The best guest for one place: near one of your own best fighters, the better known the better. pool may come.
  function guest(s,i,pool,rng){
    const best=active(s,s.school.id).sort((a,b)=>E.overall(b)-E.overall(a)),aim=best.length?E.overall(best[Math.min(i,best.length-1)])+1:70;
    let pick=null,low=Infinity;
    for(const f of pool){
      const score=Math.abs(E.overall(f)-aim)-f.popularity*.04-House.pull(s,s.school,House.find(s,f.schoolId))+rng()*3;
      if(score<low){low=score;pick=f;}
    }
    return pick;
  }
  // How the games stand so far: {won, lost, drawn, empty}. empty counts places without a match that has been fought.
  function tally(s){
    const g=s.estate.games,list=s.bookings.filter(b=>b.games&&b.week===g.week&&b.status==='completed'),n=k=>list.filter(b=>b.outcome===k).length;
    return {won:n('win'),lost:n('loss'),drawn:n('draw'),empty:SIZES[g.size].matches-list.length,ids:list.map(b=>b.fighterId)};
  }
  const showing=({won,lost,empty})=>Math.sign(won-lost-empty);
  // Call at the end of the week of the games. Returns lines of news.
  function closeGames(s){
    const g=s.estate.games;if(!g||g.week>s.week)return [];
    const x=SIZES[g.size],t=tally(s),good=showing(t),h=s.school;
    h.fans=clamp(h.fans+x.fans*good,5,100);h.reputation=clamp(h.reputation+x.reputation*good,0,100);
    for(const id of t.ids){const f=s.fighters[id];f.popularity=clamp(f.popularity+x.fame*good,0,100);}
    s.estate.held.unshift([g.week,g.size,t.won,t.lost,t.empty,good]);s.estate.games=null;
    const score='won '+t.won+' and lost '+t.lost+(t.empty?', and '+t.empty+' of the matches never took place':'');
    return ['Your '+x.name.toLowerCase()+' are over: you '+score+'. '+(good>0?'The crowd goes home happy, and talks about your fighters.':good<0?'A poor showing at home. Supporters are disappointed, and your fighters lose fame.':'The crowd has seen better and worse.')];
  }

  /* ---- Great works ----
     One at a time. A quarter is paid at the start and the rest week by week. Work stops while the treasury is
     empty. most: how often it can be built. They give a school a look and a past more than an advantage. */
  const FOUNDATION=.25,HONOURED=40; // Wins that earn a statue without a title.
  const WORKS={
    statue:{name:'Statue of a champion',cost:5000,weeks:24,most:4,text:'A marble likeness of one of your retired greats, at the gate for good. Supporters are a little happier every week.',warmth:3},
    baths:{name:'Public baths',cost:6000,weeks:30,most:1,text:'The town bathes at your expense, and remembers it. Supporters are happier every week.',warmth:8},
    trophies:{name:'Hall of trophies',cost:8000,weeks:40,most:1,text:'Every title, tournament and Cup you win is on show. Supporters who walk through it forgive a defeat: a loss costs half as much goodwill.'},
    yard:{name:'Second yard',cost:10000,weeks:48,most:1,text:'A small yard of yours in another region. Once a year it finds a prospect there, scouted, who hears from you before any other school.'},
    marble:{name:'Marble arena',cost:16000,weeks:72,most:1,text:'Your arena in marble from sand to sky. Only here can you host imperial games.'}
  };
  const under=s=>s.estate.works.find(w=>!w.done)||null;
  const built=(s,key)=>s.estate.works.filter(w=>w.key===key&&w.done).length;
  // Retired fighters who ended with this school or won a title there, and have no statue yet, the greatest first.
  function heroes(s){
    const have=new Set(s.estate.works.map(w=>w.who)),reigns=Belt.reigns(s,r=>r.school===s.school.id),crowned=new Set(reigns.map(r=>r.id));
    return Object.values(s.fighters).filter(f=>f.status==='retired'&&!have.has(f.id)&&(crowned.has(f.id)||f.record.win>=HONOURED&&f.moves[f.moves.length-1].schoolId===s.school.id))
      .sort((a,b)=>crowned.has(b.id)-crowned.has(a.id)||b.record.win-a.record.win);
  }
  const elsewhere=s=>s.regions.map(r=>r.id).filter(r=>r!==s.school.region);
  function workError(s,key){
    const x=WORKS[key];if(!x)return 'Unknown work.';
    if(s.estate.works.filter(w=>w.key===key).length>=x.most)return x.most>1?'There is no room for another.':'You already have one.';
    if(under(s))return 'One great work at a time.';
    if(key==='marble'&&M.level(s,'arena')<M.MAX_LEVEL)return 'Needs a home arena of level '+M.MAX_LEVEL+'.';
    if(key==='statue'&&!heroes(s).length)return 'Nobody to honour yet: it takes a retired fighter of yours with a title or '+HONOURED+' wins.';
    return short(s,x.cost*FOUNDATION);
  }
  // choice: the fighter of a statue, or the region of a second yard.
  function begin(s,key,choice){
    const error=workError(s,key);if(error)throw Error(error);
    const x=WORKS[key],w={key,paid:x.cost*FOUNDATION,from:s.week,done:null};
    if(key==='statue'){if(!heroes(s).some(f=>f.id===choice))throw Error('Choose somebody to honour.');w.who=choice;}
    if(key==='yard'){if(!elsewhere(s).includes(choice))throw Error('Choose another region.');w.region=choice;}
    M.pay(s,'works',-w.paid);s.estate.works.push(w);return w;
  }
  const weekly=key=>Math.ceil(WORKS[key].cost*(1-FOUNDATION)/WORKS[key].weeks);
  const title=(s,w)=>w.key==='statue'?'Statue of '+s.fighters[w.who].name:WORKS[w.key].name+(w.region?' in '+w.region:'');
  // One week of building. Returns lines of news.
  function build(s){
    const w=under(s);if(!w)return [];
    const x=WORKS[w.key],cost=Math.min(weekly(w.key),x.cost-w.paid);
    if(s.school.treasury<cost){if(w.idle)return [];w.idle=true;return ['Work on the '+WORKS[w.key].name.toLowerCase()+' stops until the treasury can pay for it.'];}
    M.pay(s,'works',-cost);w.paid+=cost;delete w.idle;
    if(w.paid<x.cost)return [];
    w.done=s.week;return [title(s,w)+' is finished.'];
  }
  // How much happier the works keep the supporters.
  const warmth=s=>Object.keys(WORKS).reduce((a,k)=>a+(WORKS[k].warmth||0)*built(s,k),0);
  const forgiving=s=>built(s,'trophies')?.5:1;
  // The second yard finds somebody at the start of a year. Rivals may only ask FIRST weeks later. Returns lines and ids.
  const FIRST=4;
  function prospect(s){
    const w=s.estate.works.find(w=>w.key==='yard'&&w.done);if(!w||P.weekOfYear(s.week)!==2)return null;
    const f=W.newcomer(s,{region:w.region,level:4});f.scouted=true;f.freeSince=s.week+FIRST;return f;
  }

  /* ---- Buying a fighter out of a contract, once a year ----
     The price follows what everybody can see: the usual wage, the years left, and the promise of the young. */
  const BUYOUT={wage:100,least:2000,most:8000,perYear:.15,promise:130,champion:1.25,keep:5,heat:2};
  function price(s,f){
    const [low,high]=M.potential({...s,school:{}},{...f,scouted:false}),promise=f.age<=23?Math.max(0,(low+high)/2-E.overall(f)-12)*BUYOUT.promise:0;
    const years=Math.max(0,(f.contract?.until??0)-P.yearOf(s.week)),holds=Belt.KEYS.some(k=>s.titles[k].holder===f.id);
    return Math.round(clamp((M.wage(f)*BUYOUT.wage*(1+years*BUYOUT.perYear)+promise)*(holds?BUYOUT.champion:1),BUYOUT.least,BUYOUT.most)/50)*50;
  }
  // Why the other school will not talk, or the player cannot pay. Whether the fighter wants to come is in Career.terms.
  function buyoutError(s,f){
    const h=f.schoolId&&f.schoolId!==s.school.id?s.schools[f.schoolId]:null;
    if(!h||f.status!=='active')return 'Not under contract with another school.';
    if(f.retireWeek!==null)return 'This fighter is about to retire.';
    if(s.estate.bought===P.yearOf(s.week))return 'You have already bought somebody this year.';
    if(House.heat(s,h,s.school)>=House.RULES.most)return h.name+' would never sell to a sworn enemy.';
    if(active(s,h.id).length<=BUYOUT.keep)return h.name+' has too few fighters to let anybody go.';
    return short(s,price(s,f));
  }
  // Pays the other school and frees the fighter. The new contract is up to career.js.
  function buy(s,f){
    const error=buyoutError(s,f);if(error)throw Error(error);
    const h=s.schools[f.schoolId],cost=price(s,f);
    M.pay(s,'buyout',-cost);s.estate.bought=P.yearOf(s.week);h.wealth=Math.min(5,h.wealth+1);
    House.dropped(h,f);for(let i=0;i<BUYOUT.heat;i++)House.offend(h,s.school,'bought',f.id);
    W.leave(s,f,'bought');return cost;
  }

  /* ---- What is spoken for ---- */
  // The treasury at the end of the year if nothing else is spent or earned: what patrons,
  // upkeep and work come to, and the budget it would pay.
  // spend: something else paid from it now.
  function outlook(s,spend=0){
    const left=M.weeksLeft(s),w=under(s),upkeep=M.upkeep(s)*left,work=w?Math.min(WORKS[w.key].cost-w.paid,weekly(w.key)*left):0,patrons=M.patronage(s)*left;
    const treasury=s.school.treasury-spend+patrons-upkeep-work;
    return {patrons,upkeep,work,treasury,budget:M.nextBudget({...s,school:{...s.school,treasury}})};
  }
  return {start,SIZES,WORKS,BUYOUT,HONOURED,FOUNDATION,FIRST,gamesWeek,gamesError,host,places,guest,tally,showing,closeGames,under,built,heroes,elsewhere,workError,begin,weekly,title,build,warmth,forgiving,prospect,price,buyoutError,buy,outlook};
});
