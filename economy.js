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
    wageLimit:120,        // Most a school may pay per week...
    starLimits:[120,120,125,130,135,145], // ...and more with stars, by whole stars from 0 to 5; see limit.
    // ...but the player's may go this much over, for a fee from the treasury: for each dn over the limit it is
    // first dn a week, and step more for every year in a row.
    over:{most:40,first:4,step:2},
    firstBudget:1900,     // The first year's budget, and the least and most any later year brings.
    budgetFloor:1400,
    budgetShare:.85,      // Part of the treasury handed over each year, up to the most.
    carryOver:.25,        // Part of an unspent budget the player keeps for the next year.
    debtLimit:150,        // Deeper debt than this is settled by a patron, at a price.
    maxYears:5,
    oath:5,               // A contract this long is sworn as an oath; see release and oaths in career.js.
    renewWeeks:12,        // Renewal talks open this long before the end of the last year.
    severanceWeeks:4,     // Letting somebody go costs at least this many weeks of wages...
    severanceShare:.5,    // ...or this part of all the wages left on the contract.
    raised:74,            // Whoever came to the player no better than this, and stayed, was raised by the school.
    // When somebody outgrows a contract: how much more than their wage they are worth by then, as a factor and in dn, and the part of the gap that settles it.
    raise:{factor:1.5,least:6,meet:.6},
    reportsMax:3,         // Scouting reports that can be saved up...
    reportEvery:2,        // ...and how many weeks each new one takes.
    freeSigningBelow:6    // A school with fewer fighters than this signs beginners without a fee.
  };
  const LENGTHS={1:1,2:1.6,3:2.1,4:2.5,5:2.8},YEARS=Object.keys(LENGTHS).map(Number); // Signing fee multiplier by contract years.
  const isOwn=(s,f)=>f.schoolId===s.school.id;
  const own=s=>Object.values(s.fighters).filter(f=>f.status==='active'&&isOwn(s,f));

  /* ---- The player's accounts ----
     The treasury is the school's own wealth: crowds and patrons fill it. Each year the school
     hands the player a budget from it. Prize money goes straight into the budget. The most a
     year can bring depends on reputation, so wealth alone never makes choices free. */
  const KINDS={carried:'Kept from last year',allotment:'The year’s purse',prizes:'Prize money',choices:'Choices you made',arena:'Home arena, paid back',wages:'Wages',overdue:'Wage limit fee the treasury could not pay',fees:'Signing fees',severance:'Release payments',building:'Facility upgrades',lenders:'Prize money for a fighter’s debt',patron:'A senator’s purse',relief:'Debt settled by a patron',returned:'Unspent, returned to the school'};
  const TREASURY={crowd:'Crowd takings',patrons:'Patrons',unspent:'Returned budget',funding:'Budget handed to you',bonus:'Bonuses for your stars',over:'Fee for going over the wage limit',release:'Release payments the budget could not cover',statues:'Statues',stakes:'Challenges'}; // Bonuses and challenges are gone, but older accounts may name them.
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
  // None once the year's matches are over and its wages paid; see feast in career.js.
  const weeksLeft=s=>s.feast?0:P.YEAR_WEEKS+1-P.weekOfYear(s.week);
  // Budget not yet spoken for by wages up to the end of the year.
  const spare=(s,weekly=wages(s,s.school.id))=>Math.round(s.school.money-weekly*weeksLeft(s)-Math.max(0,overFee(s,weekly)*weeksLeft(s)-Math.max(0,s.school.treasury)));

  /* ---- The wage limit ----
     It rises with the stars of a school (History.ratings). school.stars are those the year began with and decide the limit
     for the whole year; school.now are those of today, from which the next year follows. A school loses at most one star's
     worth from one year to the next. Schools in the chase have the same limits; see limit in schools.js. */
  const limitFor=stars=>RULES.starLimits[clamp(Math.floor(stars||0),0,5)];
  const starsNext=h=>Math.max(h.now??h.stars??0,(h.stars??0)-1);
  const limit=s=>limitFor(s.school.stars),nextLimit=s=>limitFor(starsNext(s.school));
  /* ---- Over the wage limit ----
     s.school.over: {years: how many years in a row before this one, paid: whether a fee was due this year}. */
  const overRate=(s,years=s.school.over?.years||0)=>RULES.over.first+RULES.over.step*years;
  const overFee=(s,weekly=wages(s,s.school.id),rate=overRate(s),most=limit(s))=>Math.max(0,weekly-most)*rate;
  // What a contract pays in a year. then: {from: year, wage} is a step up agreed at the start, for a diva.
  const wageIn=(c,year)=>c.then&&year>=c.then.from?c.then.wage:c.wage;
  // Those with a contract for next year, or whose last season goes on.
  const nextWages=s=>own(s).filter(f=>f.contract&&(f.contract.until>P.yearOf(s.week)||f.retireWeek!==null)).reduce((a,f)=>a+wageIn(f.contract,P.yearOf(s.week)+1),0);
  /* Next year in advance, if nothing else changes: {budget, kept: carried over from this one, wages: a week already promised, cost: those
     wages for the whole year, left: for signings, renewals and upgrades}. weekly and coming are the wages of this year and
     the next once a contract is signed, fee what it costs to sign, and reputation what the school will have. Crowd takings and prize money come on top. */
  function yearAhead(s,{weekly=wages(s,s.school.id),coming=nextWages(s),fee=0,reputation=s.school.reputation}={}){
    const left=weeksLeft(s),unspent=spare(s,weekly)-fee,kept=Math.round(unspent>0?unspent*RULES.carryOver:unspent),back=unspent-kept;
    const treasury=Math.max(0,s.school.treasury+patronage(s)*left-overFee(s,weekly)*left)+back,budget=nextBudget({...s,school:{...s.school,treasury,reputation}}),cost=coming*P.YEAR_WEEKS;
    return {budget,kept,wages:coming,cost,left:budget+kept-cost};
  }
  /* What it takes to go over: {fee a week now, next: a week next year, rate, nextRate, need, have}. need has to be in
     the treasury: the fee for the rest of the year and, once renewal talks are open, for the whole next year too. Next
     year's budget comes out of the treasury first, so then it does not count. */
  function overPlan(s,weekly=wages(s,s.school.id),coming=nextWages(s)){
    const left=weeksLeft(s),planning=P.weekOfYear(s.week)>P.YEAR_WEEKS-RULES.renewWeeks,rate=overRate(s),fee=overFee(s,weekly);
    const nextRate=overRate(s,s.school.over?.paid||fee&&left?(s.school.over?.years||0)+1:0),next=planning?overFee(s,coming,nextRate,nextLimit(s)):0;
    return {fee,next,rate,nextRate,planning,need:fee*left+next*P.YEAR_WEEKS,have:Math.max(0,Math.round(s.school.treasury-(planning?nextBudget(s):0)))};
  }
  // Pays the fee of the week that is ending. What the treasury cannot pay comes out of the budget. Returns that part.
  function payOver(s){
    const fee=overFee(s);if(!fee)return 0;
    const part=Math.min(fee,Math.max(0,s.school.treasury)),rest=fee-part;s.school.over={years:s.school.over?.years||0,paid:true};
    if(part)pay(s,'over',-part);if(rest)pay(s,'overdue',-rest);
    return rest;
  }
  // Closes one year's accounts and opens the next.
  function newYear(s){
    const kept=s.school.money>0?Math.round(s.school.money*RULES.carryOver):s.school.money,back=s.school.money-kept;
    if(back){pay(s,'returned',-back);pay(s,'unspent',back);}
    const budget=nextBudget(s);
    if(s.school.over?.paid)s.school.over={years:s.school.over.years+1,paid:false};else delete s.school.over;
    s.books.lastYear=s.books.year;s.books.year={};
    for(const f of own(s))if(f.contract?.then&&P.yearOf(s.week)>=f.contract.then.from){f.contract.wage=f.contract.then.wage;delete f.contract.then;}
    if(kept)s.books.year.carried=kept;
    // Patrons make up the difference when a poor school cannot fund the smallest budget.
    pay(s,'funding',-Math.min(budget,s.school.treasury));pay(s,'allotment',budget);
    return budget;
  }

  /* ---- Facilities ---- */
  // What each level is worth, from the first to the fifth. Every step up adds less than the one before.
  const GAINS={training:[.04,.09,.13,.16,.18],medical:[0,.2,.35,.45,.5]};
  const percent=(k,n)=>Math.round(GAINS[k][n-1]*100);
  const FACILITIES={
    training:{name:'Training yard',effect:n=>'Each fighter has a '+percent('training',n)+'% chance of an extra training point every week.'},
    medical:{name:'Infirmary',effect:n=>n===1?'Basic care. Upgrades give a chance to recover a week sooner.':percent('medical',n)+'% chance to recover a week sooner after a match.'}
  };
  // COSTS[n] is the price of reaching level n, and NEEDS[n] the reputation it takes.
  const COSTS=[0,0,200,500,900,1400],NEEDS=[0,0,0,0,45,55],MAX_LEVEL=5;
  const startFacilities=()=>({training:1,medical:1});
  const level=(s,key)=>s.school.facilities[key];
  function upgradeError(s,key){
    if(!Object.hasOwn(FACILITIES,key))return 'Unknown facility.';
    if(level(s,key)>=MAX_LEVEL)return 'Fully upgraded.';
    const n=level(s,key)+1;
    if(s.school.reputation<NEEDS[n])return 'Needs a reputation of '+NEEDS[n]+'. Yours is '+Math.floor(s.school.reputation)+'.';
    return spare(s)<COSTS[n]?'Not enough budget left after this year’s wages.':'';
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
     idle     lost every week by a fighter who has not competed for ten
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
  const fadeIdle=(s,f)=>{if(f.rating>START_RATING&&f.recent.length&&f.recent[0][0]<s.week-10)f.rating=Math.max(START_RATING,f.rating-ELO.idle);};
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
  /* match     the most a match can move
     fighters  how much the two who met count; the names of the schools are the rest. Beating somebody much weaker impresses nobody.
     overall   the part of that which comes from their overall, the rest from Elo; point: what one point of overall is worth, as in ODDS of cup.js
     easy      a win over somebody more than "from" overall worse moves less, down to "least" of the usual at "to". Upsets and draws count in full.
     So even matches hold a name, and a season of easy ones earns no more than a season of fair ones. This changes no fight.
     How their ways of fighting suit each other never counts: a clever win is worth all of it. */
  const REPUTATION={match:.8,fighters:.8,overall:.7,point:.127,easy:{from:3,to:10,least:.3}};
  // The 30-year starting history was calibrated separately to give each new career a varied, established world.
  const HISTORICAL_REPUTATION={match:.8,fighters:.8,overall:.7,point:.127};
  // weight: how much a match counts, for a loss that everybody was waiting for.
  function shiftReputation(a,b,winner,fighters,weight=1,historical=false){
    const rules=historical?HISTORICAL_REPUTATION:REPUTATION;
    const byName=expected(a.reputation,b.reputation,50),{overall,point}=rules,byRank=fighters?overall/(1+Math.exp(point*(E.overall(fighters[1])-E.overall(fighters[0]))))+(1-overall)*expected(fighters[0].rating,fighters[1].rating,ELO.spread):byName;
    const {easy}=rules,lead=easy&&fighters&&winner!==null?E.overall(fighters[winner])-E.overall(fighters[1-winner]):0;
    const worth=easy?1-(1-easy.least)*clamp((lead-easy.from)/(easy.to-easy.from),0,1):1;
    const score=winner===null?.5:winner===0?1:0,change=rules.match*weight*worth*(score-(byRank*rules.fighters+byName*(1-rules.fighters)));
    a.reputation=clamp(a.reputation+change,0,100);b.reputation=clamp(b.reputation-change,0,100);
  }
  const schoolRank=(s,home)=>[s.school,...Object.values(s.schools)].filter(h=>h.reputation>home.reputation).length+1;

  // How big a world is, where 1 is sixteen schools: places in a list mean the same share of the world in all.
  // A school beside the others, such as one the player founds, does not count: every world has four regions of the same number.
  const size=s=>Math.max(1,Math.floor((1+Object.keys(s.schools||{}).length)/4)/4);
  // The same for numbers that were tuned in worlds of twenty schools, which older and smaller worlds keep.
  const growth=s=>Math.max(1,size(s)/1.25);

  /* ---- What is known about a fighter ---- */
  const known=(s,f)=>f.scouted||isOwn(s,f)||f.status==='retired';
  const hash=id=>[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))%99991,17);
  // [low, high]. Without a report it is a range that always contains the truth, but not in its middle.
  function potential(s,f){
    if(known(s,f)){const most=Math.max(f.potential,E.overall(f));return [most,most];}
    const off=hash(f.id)%9-4,now=E.overall(f);
    return [clamp(f.potential+off-6,now,99),clamp(f.potential+off+6,now,99)];
  }

  // Player-facing scouting estimate. Experience and age narrow the uncertainty;
  // the older fixed estimate above stays in wage calculations and rival selection.
  function scoutConfidence(s,f){
    if(known(s,f))return 'Confirmed';
    const bouts=P.bouts(f);
    if(bouts<8||(bouts<12&&f.age<=23))return f.marketOrigin==='trial'?'Trial report':'Limited evidence';
    if(bouts>=35||(f.age>=29&&bouts>=15))return 'Established';
    return 'Some evidence';
  }
  function scoutPotential(s,f){
    if(known(s,f))return potential(s,f);
    const confidence=scoutConfidence(s,f),width=confidence==='Limited evidence'?10:confidence==='Established'?4:7,
      spread=width-2,offset=hash(f.id)%(spread*2+1)-spread,now=E.overall(f);
    return [clamp(f.potential+offset-width,now,99),clamp(f.potential+offset+width,now,99)];
  }

  /* ---- Contracts ---- */
  const wages=(s,id)=>Object.values(s.fighters).reduce((a,f)=>a+(f.status==='active'&&f.schoolId===id&&f.contract?f.contract.wage:0),0);
  // What success adds to a wage. Titles, defenses and tournament wins all raise Elo, so winners cost more to keep.
  const asks=f=>({fame:1+f.popularity/200,standing:1+clamp((merit(f)-70)/450,0,.5)});
  /* Good fighters whom nobody signs come down in price. f.waits counts their weeks without a school. After a while each week
     takes a little off the wage they ask, for every school, until somebody signs them. They hope for as good a name as ever:
     when that came down too, the weakest schools could sign fighters of 87, and no fewer went without a school.
     The most that comes off stays below what makes a fighter ask for a raise soon after signing; see raise. */
  const WAITING={overall:70,after:4,wage:.02,most:.3};
  const discount=f=>f.schoolId||E.overall(f)<WAITING.overall?0:clamp(((f.waits||0)-WAITING.after)*WAITING.wage,0,WAITING.most);
  // The going weekly wage. Better, better known and higher ranked fighters ask for more. home: without the part for their fame.
  function wage(f,home=false){
    const {fame,standing}=asks(f);
    const price=4*Math.exp((E.overall(f)-60)*.075)*(home?1:fame)*standing;
    // Above 55 dn, taper the premium toward 20 more. Keep room for teammates even at a small school.
    const premium=Math.max(0,price-55);
    return Math.max(2,Math.round((Math.min(price,55)+20*premium/(20+premium))*(1-discount(f))));
  }
  /* Fighters the player raised do not charge the school for their fame. They came before anybody knew them and have
     never left, and lose it for the next contract when the player refuses them a raise. */
  const raised=(s,f)=>isOwn(s,f)&&!!f.signed&&Math.max(f.signed[0],f.signed[2]||0)<=RULES.raised&&!f.contract?.refused&&!f.moves.some(m=>m.type==='left'&&m.schoolId===s.school.id);
  // Reputation a school needs before this fighter listens.
  const wanted=f=>Math.round(clamp((E.overall(f)-70)*3-(f.age>=33?10:0),0,75));
  const refusal=(f,home)=>home.reputation<wanted(f)?'Wants a school with a reputation of '+wanted(f)+' or more.':'';
  const inTalks=(s,f)=>isOwn(s,f)&&f.contract?.until===P.yearOf(s.week)&&P.weekOfYear(s.week)>P.YEAR_WEEKS-RULES.renewWeeks;
  const hidden=(f,t)=>f.hiddenTraits.includes(t);
  // Why the money is not there, next to what there is: a weekly wage against the weekly room, a year's cost against the budget.
  function tooDear(pay,others,limit){
    const room=Math.max(0,limit-others),most=limit+RULES.over.most-others;
    return most<1?'There is no room for another wage. You are as far over the limit as a school may go.':'They ask '+pay+' dn a week. You have room for '+room+(most>room?', or '+most+' if you pay the fee for going over the wage limit':'')+'.';
  }
  function short(have,cost,renewing,fee){
    const dn=n=>n.toLocaleString('en-US')+' dn';
    return have<1?'Your budget is already spoken for by this year’s wages.':(renewing?'Renewing takes '+dn(cost)+' this year':(fee?'The signing fee and their':'Their')+' wages to the end of the year come to '+dn(cost))+'. You have '+dn(have)+' to spend.';
  }
  /* Terms for the player: {years, wage, fee, until, error}. The price uses only what the
     player can see, so it never gives away hidden potential. Loyal, ambitious and restless
     show themselves at renewal, and so does morale. */
  // how: {extra: pay above the usual wage, as a part of it; envy: what an overpaid teammate adds; weeks: of pay that signing costs}. Whether they
  // want to come at all is decided in interest.js.
  function terms(s,f,years,{extra=0,envy=1,weeks=6}={}){
    const renewing=isOwn(s,f),home=s.school,year=P.yearOf(s.week),size=own(s).length;
    let pay=wage(f,raised(s,f));
    if(renewing&&hidden(f,'loyal'))pay=Math.max(2,Math.round(pay*.8));
    if(renewing&&hidden(f,'ambitious')&&home.reputation<60)pay=Math.round(pay*1.2);
    const mood=renewing?Mood.renewal(f):{pay:1,error:''};
    pay=Math.max(2,Math.round(pay*mood.pay*envy));
    const usual=pay;pay=Math.round(pay*(1+extra));
    const [low,high]=potential({...s,school:{}},{...f,scouted:false}),promise=f.age<=23?Math.max(0,(low+high)/2-E.overall(f)-12):0;
    let fee=Math.round((pay*(renewing?3:weeks)+(renewing?0:promise))*LENGTHS[years]);
    if(!renewing&&size<RULES.freeSigningBelow&&pay<=5)fee=0;
    // A new deal signed late in the year does not count the few weeks left as a whole year.
    const until=renewing?year+years:year+years-(P.weekOfYear(s.week)<=P.YEAR_WEEKS/2?1:0);
    const total=wages(s,home.id)-(renewing?f.contract?.wage||0:0)+pay;
    const over=overPlan(s,total,nextWages(s)-(renewing&&f.contract?.until>year?wageIn(f.contract,year+1):0)+(until>year?pay:0)),most=limit(s)+RULES.over.most,due=over.fee||over.next;
    let error='';
    if(f.status!=='active')error='This fighter has retired.';
    else if(f.retireWeek!==null)error='This fighter is about to retire.';
    else if(renewing&&!inTalks(s,f))error='Talks open in the last '+RULES.renewWeeks+' weeks of the contract.';
    else if(mood.error)error=mood.error;
    else if(!renewing&&f.schoolId)error='Under contract with another school.';
    else if(renewing&&hidden(f,'restless')&&years>1)error='Will only agree to one year at a time.';
    else if(renewing&&hidden(f,'ambitious')&&refusal(f,home))error=refusal(f,home);
    else if(total>most)error=tooDear(pay,total-pay,limit(s));
    else if(due&&over.need>over.have)error='Over the wage limit. The fee takes '+over.need.toLocaleString('en-US')+' dn from the treasury'+(over.planning?' to the end of next year, and '+over.have.toLocaleString('en-US')+' dn is left after next year’s budget.':' to the end of the year, and it holds '+over.have.toLocaleString('en-US')+' dn.');
    else if((fee>0||renewing)&&spare(s,total)<fee)error=short(spare(s),spare(s)-spare(s,total)+fee,renewing,fee);
    return {years,wage:pay,usual,fee,until,over,error};
  }
  // Everything still to be paid on a contract. A last season ends it early.
  function owed(s,c,last=false){
    const year=P.yearOf(s.week);let sum=c.wage*weeksLeft(s);
    for(let y=year+1;y<=c.until&&!last;y++)sum+=wageIn(c,y)*P.YEAR_WEEKS;
    return sum;
  }
  // Letting somebody go costs part of what is left, so a long contract is a bet.
  function severance(s,f){
    if(!f.contract)return 0;
    return Math.max(f.contract.wage*RULES.severanceWeeks,Math.round(owed(s,f.contract,f.retireWeek!==null)*RULES.severanceShare));
  }
  // Who pays for it: the budget as far as it goes, then the treasury. {cost, budget, treasury, error}. A few weeks of wages can always be paid.
  function parting(s,f){
    const cost=severance(s,f),have=Math.max(0,spare(s,wages(s,s.school.id)-(f.contract?.wage||0))),chest=Math.max(0,Math.round(s.school.treasury)),budget=Math.min(cost,have),rest=cost-budget;
    if(cost<=(f.contract?.wage||0)*RULES.severanceWeeks||!rest)return {cost,budget:cost,treasury:0,error:''};
    return {cost,budget,treasury:rest,error:rest>chest?'Letting them go costs '+cost.toLocaleString('en-US')+' dn, half of the wages left. Your budget and treasury can pay '+(have+chest).toLocaleString('en-US')+'.':''};
  }
  /* ---- Outgrowing a contract ----
     Once a year somebody who has become worth far more than they are paid may ask for a raise; see dilemmas.js. Returns
     {usual, wage: what would settle it, error} or null. contract.asked is the last year they did. */
  function raise(s,f){
    const c=f.contract,year=P.yearOf(s.week),r=RULES.raise;
    if(!isOwn(s,f)||!c||c.then||f.path||f.retireWeek!==null||c.until<=year||c.asked===year||hidden(f,'loyal'))return null;
    const usual=wage(f,raised(s,f));if(usual<c.wage*r.factor||usual-c.wage<r.least)return null;
    const pay=Math.round(c.wage+(usual-c.wage)*r.meet),total=wages(s,s.school.id)-c.wage+pay,over=overPlan(s,total,nextWages(s)-c.wage+pay);
    return {usual,wage:pay,error:total>limit(s)+RULES.over.most?tooDear(pay,total-pay,limit(s)):(over.fee||over.next)&&over.need>over.have?'Over the wage limit, and the treasury cannot pay the fee.':spare(s,total)<0?'Not enough budget left after this year’s wages.':''};
  }
  /* ---- Match income ---- */
  // Prize for beating an opponent; a draw pays half and a loss a quarter.
  const prize=(opponent,result='win')=>Math.round(clamp(18+merit(opponent)/16,8,45)*({win:1,draw:.5,loss:.25})[result]);
  // Famous fighters fill the seats, happy supporters pay more, and a grudge (level 1 to 3) draws a bigger crowd.
  const GRUDGE_CROWD=.25;
  /* Nobody pays much to see a mismatch: the pay falls with every point of overall above EASY.from that a fighter is
     better than the opponent, down to EASY.least. Titles, tournaments and Cup ties always pay in full. */
  const EASY={from:3,to:15,least:.5};
  const worth=(f,opponent)=>1-(1-EASY.least)*clamp((E.overall(f)-E.overall(opponent)-EASY.from)/(EASY.to-EASY.from),0,1);
  const crowd=(s,f,opponent,heat=0,draw=1)=>Math.round((2.2+f.popularity*.09+opponent.popularity*.045)*draw*(.5+s.school.fans/100)*1.15*(1+heat*GRUDGE_CROWD));
  // won and draw come from the event: the prize money, and how much its arena multiplies the crowd.
  function matchIncome(s,f,opponent,result,heat=0,won=prize(opponent,result),draw=1){
    const income={prize:won,crowd:crowd(s,f,opponent,heat,draw)};
    pay(s,'prizes',income.prize);pay(s,'crowd',income.crowd);
    // Winning over the last doubters is hard, and spoiled supporters take defeats badly.
    const fans=s.school.fans;
    s.school.fans=clamp(fans+(result==='win'?(100-fans)*.05:result==='loss'?-fans*.06:0),5,100);
    return income;
  }
  const patronage=s=>Math.round(8+s.school.reputation*.2);
  return {RULES,RANKED_BOUTS,KINDS,TREASURY,budgetMost,nextBudget,weeksLeft,spare,newYear,fadeIdle,FACILITIES,COSTS,NEEDS,MAX_LEVEL,START_RATING,ELO,honour,merit,estimateLine,widen,own,newBooks,pay,startFacilities,level,upgradeError,upgrade,soonerChance,
    GAINS,gain,overRate,overFee,overPlan,nextWages,yearAhead,payOver,asks,WAITING,discount,EASY,worth,rate,fadeRating,isRanked,rankings,rank,TEAM,best,schoolElo,schoolRankings,shiftReputation,schoolRank,size,growth,known,potential,scoutPotential,scoutConfidence,wages,wage,wanted,refusal,inTalks,terms,severance,parting,owed,raise,raised,YEARS,limit,nextLimit,limitFor,starsNext,prize,GRUDGE_CROWD,crowd,matchIncome,patronage};
});
