/* Money, contracts, reputation, rankings and facilities. One set of contract rules serves the
   player and every rival school. Works on a save; uses no randomness and no browser.
   Every number here is provisional and was tuned in long simulated careers. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./morale.js'));
  else root.Economy=factory(root.Arena,root.People,root.Morale);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Mood){
  'use strict';
  const {clamp}=P;
  const RULES={
    wageLimit:120,        // Most any school may pay per week, the player's and rivals' alike.
    firstBudget:1900,     // The first year's budget, and the least and most any later year brings.
    budgetFloor:1400,
    budgetShare:.85,      // Part of the treasury handed over each year, up to the most.
    carryOver:.25,        // Part of an unspent budget the player keeps for the next year.
    debtLimit:150,        // Deeper debt than this is settled by a patron, at a price.
    maxYears:3,
    renewWeeks:12,        // Renewal talks open this long before the end of the last year.
    severanceWeeks:4,
    reportsMax:3,         // Scouting reports that can be saved up...
    reportEvery:2,        // ...and how many weeks each new one takes.
    upkeepWarning:4,      // Weeks a building may go without its upkeep before it loses a level.
    freeSigningBelow:6    // A school with fewer fighters than this signs beginners without a fee.
  };
  const LENGTHS={1:1,2:1.6,3:2.1}; // Signing fee multiplier by contract years.
  const isOwn=(s,f)=>f.schoolId===s.school.id;
  const own=s=>Object.values(s.fighters).filter(f=>f.status==='active'&&isOwn(s,f));

  /* ---- The player's accounts ----
     The treasury is the school's own wealth: crowds and patrons fill it. Each year the school
     hands the player a budget from it. Prize money goes straight into the budget. The most a
     year can bring depends on reputation, so wealth alone never makes choices free. */
  const KINDS={carried:'Kept from last year',allotment:'Budget from the school',prizes:'Prize money',choices:'Choices you made',wages:'Wages',fees:'Signing fees',severance:'Release payments',building:'Facility upgrades',relief:'Debt settled by a patron',returned:'Unspent, returned to the school'};
  const TREASURY={crowd:'Crowd takings',patrons:'Patrons',unspent:'Returned budget',funding:'Budget handed to you',upkeep:'Building upkeep',games:'Games you hosted',works:'Great works',buyout:'Contracts bought out'};
  const newBooks=()=>({week:{},lastWeek:{},year:{},lastYear:{}});
  function pay(s,kind,amount){
    s.school[Object.hasOwn(TREASURY,kind)?'treasury':'money']+=amount;
    for(const page of [s.books.week,s.books.year])page[kind]=(page[kind]||0)+amount;
    return amount;
  }

  // Flat on purpose: a great name brings half as much again, not three times as much.
  const budgetMost=s=>Math.round(1700+s.school.reputation*10);
  // What next year's budget would be if the year ended now, before anything kept over.
  const nextBudget=s=>Math.round(clamp(s.school.treasury*RULES.budgetShare,RULES.budgetFloor,budgetMost(s)));
  const weeksLeft=s=>P.YEAR_WEEKS+1-P.weekOfYear(s.week);
  // Budget not yet spoken for by wages up to the end of the year.
  const spare=(s,weekly=wages(s,s.school.id))=>Math.round(s.school.money-weekly*weeksLeft(s));
  // Closes one year's accounts and opens the next.
  function newYear(s){
    const kept=s.school.money>0?Math.round(s.school.money*RULES.carryOver):s.school.money,back=s.school.money-kept;
    if(back){pay(s,'returned',-back);pay(s,'unspent',back);}
    const budget=nextBudget(s);
    s.books.lastYear=s.books.year;s.books.year={};
    if(kept)s.books.year.carried=kept;
    // Patrons make up the difference when a poor school cannot fund the smallest budget.
    pay(s,'funding',-Math.min(budget,s.school.treasury));pay(s,'allotment',budget);
    return budget;
  }

  /* ---- Facilities ---- */
  // What each level is worth, from the first to the fifth. Every step up adds less than the one before.
  const GAINS={training:[.04,.09,.13,.16,.18],medical:[0,.2,.35,.45,.5],arena:[0,.25,.45,.6,.7]};
  const percent=(k,n)=>Math.round(GAINS[k][n-1]*100);
  const FACILITIES={
    training:{name:'Training yard',effect:n=>'Each fighter has a '+percent('training',n)+'% chance of an extra training point every week.'},
    medical:{name:'Infirmary',effect:n=>n===1?'Basic care. Upgrades give a chance to recover a week sooner.':percent('medical',n)+'% chance to recover a week sooner after a match.'},
    arena:{name:'Home arena',effect:n=>n===1?'Plain benches. Upgrades raise crowd takings.':'Crowd takings are '+percent('arena',n)+'% higher.'}
  };
  const COSTS=[0,0,200,400,700,1100],MAX_LEVEL=5; // COSTS[n] is the price of reaching level n.
  // What a building of each level costs the treasury every week, by level.
  const UPKEEP=[0,0,2,5,9,15];
  const upkeep=s=>Object.keys(FACILITIES).reduce((a,k)=>a+UPKEEP[level(s,k)],0);
  /* Pays the upkeep of the week from the treasury, as far as it goes. A building left unpaid for a few weeks in
     a row loses a level. unpaid is {facility: weeks} and is changed. Returns lines of news. */
  function maintain(s,unpaid){
    const lines=[];
    for(const k of Object.keys(FACILITIES)){
      const cost=UPKEEP[level(s,k)];
      if(!cost){delete unpaid[k];continue;}
      if(s.school.treasury>=cost){pay(s,'upkeep',-cost);delete unpaid[k];continue;}
      unpaid[k]=(unpaid[k]||0)+1;
      if(unpaid[k]>=RULES.upkeepWarning){s.school.facilities[k]--;delete unpaid[k];lines.push(FACILITIES[k].name+' has gone without upkeep for too long, and falls to level '+level(s,k)+'.');}
      else if(unpaid[k]===1)lines.push('The treasury cannot pay for the upkeep of the '+FACILITIES[k].name.toLowerCase()+'. In '+(RULES.upkeepWarning-1)+' more weeks it loses a level.');
    }
    return lines;
  }
  const startFacilities=()=>({training:1,medical:1,arena:1});
  const level=(s,key)=>s.school.facilities[key];
  function upgradeError(s,key){
    if(!Object.hasOwn(FACILITIES,key))return 'Unknown facility.';
    if(level(s,key)>=MAX_LEVEL)return 'Fully upgraded.';
    return spare(s)<COSTS[level(s,key)+1]?'Not enough budget left after this year’s wages.':'';
  }
  function upgrade(s,key){
    const error=upgradeError(s,key);if(error)throw Error(error);
    pay(s,'building',-COSTS[level(s,key)+1]);s.school.facilities[key]++;
  }
  const gain=(s,key)=>GAINS[key][level(s,key)-1],soonerChance=s=>gain(s,'medical');

  /* ---- Rankings: Elo (f.rating) moves with results and with who they were against ---- */
  const START_RATING=1500,RANKED_BOUTS=5;
  /* spread   points of difference that make the stronger fighter a ten to one favourite
     step     the most a match can move; first is for new fighters, who find their level faster
     fade     share of the distance from the start that is lost every year, so old results count for less
     idle     lost every week by a fighter who has not competed for eight
     earned   added for what a fighter wins on top of the match itself: [any class, the grand or Imperial one];
              less the higher they stand already, and nothing from most on */
  const ELO={spread:900,step:72,first:120,early:10,fade:.05,idle:8,earned:{title:[200,240],defense:[100,140],tournament:[100,140]},most:2700};
  // With these, a class champion stands at about 2,200, a contender at 1,700 to 2,100 and the best of an age at 2,600.
  const expected=(a,b,scale)=>1/(1+10**((b-a)/scale));
  // Every change goes through here, so the best a fighter has stood is never missed.
  function moveElo(f,by){f.rating+=by;f.peakElo=Math.max(f.peakElo??f.rating,f.rating);}
  function rate(a,b,winner){
    const score=winner===null?.5:winner===0?1:0,surprise=score-expected(a.rating,b.rating,ELO.spread);
    const step=f=>P.bouts(f)<=ELO.early?ELO.first:ELO.step;
    const moved=[Math.round(step(a)*surprise),-Math.round(step(b)*surprise)];
    [a,b].forEach((f,i)=>{moveElo(f,moved[i]);f.elos.push(f.rating);f.recent[0]?.push(moved[i]||0);});
  }
  // A title, a defense or a tournament win, on top of the match that has just decided it.
  function honour(s,f,kind,top){
    const by=Math.round(ELO.earned[kind][top?1:0]*clamp((ELO.most-f.rating)/(ELO.most-START_RATING),0,1));moveElo(f,by);
    if(f.recent[0]?.[0]===s.week&&f.recent[0].length>5){f.recent[0][5]+=by;f.elos[f.elos.length-1]=f.rating;}
  }
  const fadeRating=f=>{f.rating=Math.round(f.rating+(START_RATING-f.rating)*ELO.fade);};
  // A fighter who stops competing slips down the rankings.
  const fadeIdle=(s,f)=>{if(f.rating>START_RATING&&f.recent.length&&f.recent[0][0]<s.week-8)f.rating=Math.max(START_RATING,f.rating-ELO.idle);};
  /* Prizes and wages were set for a narrower scale. merit brings Elo back to it (0 for a beginner, about 200
     for a champion), so that bigger numbers for the player do not mean bigger bills. */
  const MERIT=4.3,merit=f=>(f.rating-START_RATING)/MERIT;
  /* ---- Careers from before the wider scale, or from before Elo was kept over time ---- */
  // A line for a fighter whose matches were not followed: every season pulls towards how good its results
  // were, and the whole is then tilted to end at the Elo they really have.
  const AVERAGE=1600;
  function estimateLine(f){
    if(f.elos.length||!P.bouts(f))return;
    let elo=START_RATING;
    const line=f.seasons.filter(x=>x[1]+x[2]+x[3]).map(([,w,l,d])=>elo+=(AVERAGE+ELO.spread*Math.log10((w+d/2+1)/(l+d/2+1))-elo)*Math.min(.6,(w+l+d)*.08));
    const off=f.rating-elo;
    f.elos=line.map((x,i)=>Math.round(clamp(x+off*(i+1)/line.length,500,Math.max(ELO.most,f.rating))));
    f.peakElo=Math.max(START_RATING,f.rating,...f.elos);
  }
  // From the old scale, which began at 1,000. The order stays, and so do prizes and wages.
  function widen(f){if(f.rating!==null)f.rating=Math.round(START_RATING+(f.rating-1000)*MERIT);for(const r of f.recent)r.length=Math.min(5,r.length);}

  const isRanked=(s,f)=>f.status==='active'&&P.bouts(f)>=RANKED_BOUTS&&f.recent.length>0&&f.recent[0][0]>s.week-P.YEAR_WEEKS;
  // One score, many lists: pass a test to rank only a class or a region.
  const rankings=(s,only=()=>true)=>Object.values(s.fighters).filter(f=>isRanked(s,f)&&only(f)).sort((a,b)=>b.rating-a.rating||b.record.win-a.record.win);
  const rank=(s,f,only)=>rankings(s,only).findIndex(x=>x.id===f.id)+1; // 0 means unranked.

  // A school's Elo is the average of its best fighters, and only for show. An empty place counts as a beginner.
  const TEAM=5;
  const best=(s,home)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===home.id).sort((a,b)=>b.rating-a.rating).slice(0,TEAM);
  const schoolElo=(s,home)=>{const list=best(s,home);return Math.round((list.reduce((a,f)=>a+f.rating,0)+(TEAM-list.length)*START_RATING)/TEAM);};
  function schoolRankings(s){
    const elo=new Map([s.school,...Object.values(s.schools)].map(h=>[h,schoolElo(s,h)]));
    return [...elo.keys()].sort((a,b)=>elo.get(b)-elo.get(a)||b.reputation-a.reputation);
  }

  /* ---- School reputation: 0 to 100, moved the same way by every match between schools ---- */
  // fighters are the two who met: beating somebody much weaker impresses nobody.
  const REPUTATION={match:.8,fighters:.6};
  function shiftReputation(a,b,winner,fighters){
    const byName=expected(a.reputation,b.reputation,50),byRank=fighters?expected(fighters[0].rating,fighters[1].rating,ELO.spread):byName;
    const score=winner===null?.5:winner===0?1:0,change=REPUTATION.match*(score-(byRank*REPUTATION.fighters+byName*(1-REPUTATION.fighters)));
    a.reputation=clamp(a.reputation+change,0,100);b.reputation=clamp(b.reputation-change,0,100);
  }
  const schoolRank=(s,home)=>[s.school,...Object.values(s.schools)].filter(h=>h.reputation>home.reputation).length+1;

  // How big a world is, where 1 is sixteen schools: places in a list mean the same share of the world in all.
  // A school beside the others, such as one the player founds, does not count: every world has four regions of the same number.
  const size=s=>Math.max(1,Math.floor((1+Object.keys(s.schools||{}).length)/4)/4);

  /* ---- What is known about a fighter ---- */
  const known=(s,f)=>f.scouted||isOwn(s,f)||f.status==='retired';
  const hash=id=>[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))%99991,17);
  // [low, high]. Without a report it is a range that always contains the truth, but not in its middle.
  function potential(s,f){
    if(known(s,f)){const most=Math.max(f.potential,E.overall(f));return [most,most];}
    const off=hash(f.id)%9-4,now=E.overall(f);
    return [clamp(f.potential+off-6,now,99),clamp(f.potential+off+6,now,99)];
  }

  /* ---- Contracts ---- */
  const wages=(s,id)=>Object.values(s.fighters).reduce((a,f)=>a+(f.status==='active'&&f.schoolId===id&&f.contract?f.contract.wage:0),0);
  // What success adds to a wage. Titles, defenses and tournament wins all raise Elo, so winners cost more to keep.
  const asks=f=>({fame:1+f.popularity/200,standing:1+clamp((merit(f)-70)/450,0,.5)});
  // The going weekly wage. Better, better known and higher ranked fighters ask for more.
  function wage(f){
    const {fame,standing}=asks(f);
    return Math.max(2,Math.round(4*Math.exp((E.overall(f)-60)*.075)*fame*standing));
  }
  // Reputation a school needs before this fighter listens.
  const wanted=f=>Math.round(clamp((E.overall(f)-70)*3-(f.age>=33?10:0),0,75));
  const refusal=(f,home)=>home.reputation<wanted(f)?'Wants a school with a reputation of '+wanted(f)+' or more.':'';
  const inTalks=(s,f)=>isOwn(s,f)&&f.contract?.until===P.yearOf(s.week)&&P.weekOfYear(s.week)>P.YEAR_WEEKS-RULES.renewWeeks;
  const hidden=(f,t)=>f.hiddenTraits.includes(t);
  /* Terms for the player: {years, wage, fee, until, error}. The price uses only what the
     player can see, so it never gives away hidden potential. Loyal, ambitious and restless
     show themselves at renewal, and so does morale. */
  // how: {extra: pay above the usual wage, as a part of it; envy: what an overpaid teammate adds}. Whether they
  // want to come at all is decided in interest.js. buyout: their school lets them go for a price (estate.js).
  function terms(s,f,years,{extra=0,envy=1,buyout=false}={}){
    const renewing=isOwn(s,f),home=s.school,year=P.yearOf(s.week),size=own(s).length;
    let pay=wage(f);
    if(renewing&&hidden(f,'loyal'))pay=Math.max(2,Math.round(pay*.8));
    if(renewing&&hidden(f,'ambitious')&&home.reputation<60)pay=Math.round(pay*1.2);
    const mood=renewing?Mood.renewal(f):{pay:1,error:''};
    pay=Math.max(2,Math.round(pay*mood.pay*envy));
    const usual=pay;pay=Math.round(pay*(1+extra));
    const [low,high]=potential({...s,school:{}},{...f,scouted:false}),promise=f.age<=23?Math.max(0,(low+high)/2-E.overall(f)-12):0;
    let fee=Math.round((pay*(renewing?3:6)+(renewing?0:promise))*LENGTHS[years]);
    if(!renewing&&size<RULES.freeSigningBelow&&pay<=5)fee=0;
    // A new deal signed late in the year does not count the few weeks left as a whole year.
    const until=renewing?year+years:year+years-(P.weekOfYear(s.week)<=P.YEAR_WEEKS/2?1:0);
    const total=wages(s,home.id)-(renewing?f.contract?.wage||0:0)+pay;
    let error='';
    if(f.status!=='active')error='This fighter has retired.';
    else if(f.retireWeek!==null)error='This fighter is about to retire.';
    else if(renewing&&!inTalks(s,f))error='Talks open in the last '+RULES.renewWeeks+' weeks of the contract.';
    else if(mood.error)error=mood.error;
    else if(!renewing&&f.schoolId&&!buyout)error='Under contract with another school.';
    else if(renewing&&hidden(f,'restless')&&years>1)error='Will only agree to one year at a time.';
    else if(renewing&&hidden(f,'ambitious')&&refusal(f,home))error=refusal(f,home);
    else if(total>RULES.wageLimit)error='Over the wage limit ('+total+' of '+RULES.wageLimit+').';
    else if((fee>0||renewing)&&spare(s,total)<fee)error='Not enough budget for '+(fee?'the fee and ':'')+'this year’s wages.';
    return {years,wage:pay,usual,fee,until,error};
  }
  // Letting somebody go costs a few weeks of wages; somebody who was overpaid is owed half of what is left.
  function severance(s,f){
    if(!f.contract)return 0;
    const few=f.contract.wage*RULES.severanceWeeks,left=Math.max(0,f.contract.until-P.yearOf(s.week))*P.YEAR_WEEKS+weeksLeft(s);
    return f.contract.extra?Math.max(few,Math.round(f.contract.wage*left/2)):few;
  }
  /* ---- Match income ---- */
  // Prize for beating an opponent; a draw pays half and a loss a quarter.
  const prize=(opponent,result='win')=>Math.round(clamp(18+merit(opponent)/16,8,45)*({win:1,draw:.5,loss:.25})[result]);
  // Famous fighters fill the seats, happy supporters pay more, and a grudge (level 1 to 3) draws a bigger crowd.
  const GRUDGE_CROWD=.25;
  /* Nobody pays much to see a mismatch: the pay falls with every point of overall above EASY.from that a fighter is
     better than the opponent, down to EASY.least. Titles, tournaments and Cup ties always pay in full. */
  const EASY={from:6,to:18,least:.5};
  const worth=(f,opponent)=>1-(1-EASY.least)*clamp((E.overall(f)-E.overall(opponent)-EASY.from)/(EASY.to-EASY.from),0,1);
  const crowd=(s,f,opponent,heat=0,draw=1)=>Math.round((4+f.popularity*.16+opponent.popularity*.08)*draw*(.5+s.school.fans/100)*(1+gain(s,'arena'))*(1+heat*GRUDGE_CROWD));
  // won and draw come from the event: the prize money, and how much its arena multiplies the crowd.
  function matchIncome(s,f,opponent,result,heat=0,won=prize(opponent,result),draw=1){
    const income={prize:won,crowd:crowd(s,f,opponent,heat,draw)};
    pay(s,'prizes',income.prize);pay(s,'crowd',income.crowd);
    // Winning over the last doubters is hard, and spoiled supporters take defeats badly.
    const fans=s.school.fans;
    s.school.fans=clamp(fans+(result==='win'?(100-fans)*.05:result==='loss'?-fans*.06:0),5,100);
    return income;
  }
  const patronage=s=>Math.round(14+s.school.reputation*.3);
  return {RULES,RANKED_BOUTS,KINDS,TREASURY,budgetMost,nextBudget,weeksLeft,spare,newYear,fadeIdle,FACILITIES,COSTS,MAX_LEVEL,START_RATING,ELO,honour,merit,estimateLine,widen,own,newBooks,pay,startFacilities,level,upgradeError,upgrade,soonerChance,
    UPKEEP,GAINS,gain,asks,upkeep,maintain,EASY,worth,rate,fadeRating,isRanked,rankings,rank,TEAM,best,schoolElo,schoolRankings,shiftReputation,schoolRank,size,known,potential,wages,wage,wanted,refusal,inTalks,terms,severance,prize,GRUDGE_CROWD,crowd,matchIncome,patronage};
});
