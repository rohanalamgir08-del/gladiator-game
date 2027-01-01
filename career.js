/* Persistent career rules, independent of DOM and browser storage. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world.js'),require('./economy.js'),require('./development.js'),require('./morale.js'),require('./dilemmas.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./starts.js'),require('./history.js'),require('./schools.js'),require('./cup.js'),require('./interest.js'),require('./laurels.js'),require('./vow.js'),require('./marks.js'),require('./supper.js'),require('./fame.js'),require('./life.js'),require('./gamble.js'),require('./gate.js'),require('./renown.js'),require('./keepsakes.js'),require('./follow.js'),require('./manner.js'),require('./race.js'),require('./consent.js'));
  else root.Career=factory(root.Arena,root.People,root.World,root.Economy,root.Development,root.Morale,root.Dilemmas,root.Circuits,root.Titles,root.Tournaments,root.Starts,root.History,root.Schools,root.SchoolsCup,root.Interest,root.Laurels,root.Vow,root.Marks,root.Supper,root.Fame,root.Life,root.Gamble,root.Gate,root.Renown,root.Keepsakes,root.Follow,root.Manner,root.Race,root.Consent);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,W,M,T,Mood,D,Ring,Belt,Tour,Starts,History,House,Cup,Interest,Laurels,Vow,Marks,Supper,Fame,Life,Gamble,Gate,Renown,Keep,Follow,Manner,Race,Consent){
  'use strict';
  const SAVE='bronze-banner-career-v5', SAVE_V4='bronze-banner-career-v4', SAVE_V3='bronze-banner-career-v3', SAVE_V2='bronze-banner-career-v2', LEGACY='bronze-banner-phase1-v1';
  const RULES={horizon:4,rosterMax:10,detailedHistory:60,signature:15,signatureLength:26};
  const OLD_OFFERS=3,VENUES=['Sand Court','Ember Circle','Laurel Grounds']; // The calendar of version 2.
  const HOME={id:'ember',name:'School of the Ember',region:'Aurelia'};
  const START_REPUTATION=35;
  // Years on the first contracts of the starting eight, in roster order.
  const FIRST_YEARS=[2,3,1,2,1,2,3,1];
  const {empty,clamp,normalize}=P;

  /* ---- Fighter records ----
     Every fighter in the world is one entry in save.fighters, keyed by a permanent id.
     Entries are never deleted: leaving or retiring only changes schoolId/status, so
     match history can always look a fighter up.
     people.js describes the fields. */
  const entry=(s,id)=>{const f=Object.hasOwn(s.fighters,id)?s.fighters[id]:null;if(!f)throw Error('Unknown fighter.');return f;};
  const fighter=(s,id)=>normalize(entry(s,id)); // A copy: changing it does not change the save.
  const record=(s,id)=>({...entry(s,id).record});
  const xp=(s,id)=>entry(s,id).xp;
  const readyWeek=(s,id)=>entry(s,id).readyWeek;
  const popularity=(s,id)=>entry(s,id).popularity;
  const everyone=s=>Object.values(s.fighters);
  const inSchool=(s,id)=>{const f=entry(s,id);return f.status==='active'&&f.schoolId===s.school.id;};
  const roster=s=>everyone(s).filter(f=>inSchool(s,f.id));
  const rivals=s=>everyone(s).filter(f=>f.status==='active'&&f.schoolId!==s.school.id);
  /* The same career with only those who still fight in its list. Retired people can still be looked up by id. In an
     old career they are nine in ten, and questions asked about everybody for hire need not go past them every time. */
  const today=s=>({...s,fighters:Object.assign(Object.create(s.fighters),Object.fromEntries(Object.entries(s.fighters).filter(([,f])=>f.status==='active')))});
  const retired=s=>everyone(s).filter(f=>f.status==='retired');

  /* ---- Saves ---- */
  const anySeed=()=>Math.floor(Math.random()*4294967296)|0;
  // A save with nobody in it. The player's school has no standing until a career begins.
  const blank=(week=1,seed=anySeed())=>({version:5,week,seed,nextId:1,school:{...HOME,record:empty(),season:empty(),reputation:0},fighters:{},offers:[],bookings:[],history:[],digest:[],dilemmas:D.start(),legacyImported:false});
  const starters=()=>Object.fromEntries(E.ROSTER.map(f=>[f.id,normalize({...f,birthWeek:birthWeek(f.id),schoolId:HOME.id,moves:[{week:1,type:'joined',schoolId:HOME.id}]})]));
  // The starting eight and their school, before the wider world exists.
  /* A new career begins with leaders, hopefuls and hands who still have everything to prove: points added to
     every attribute and skill. Older saves were built on the even eight, so bare() keeps those. */
  const SPREAD={oren:7,cassian:4,tavia:0,renn:-3,sila:-6,lyra:-7,vira:-10,maro:-10};
  function founders(){
    const people=starters(),shift=(x,n)=>{for(const k in x)x[k]=clamp(x[k]+n,30,99);};
    for(const f of Object.values(people)){shift(f.attrs,SPREAD[f.id]);shift(f.skills,SPREAD[f.id]);f.peak=E.overall(f);}
    return people;
  }
  function bare(week,seed){const s=blank(week,seed);openAccounts(s);s.fighters=starters();return s;}
  function openAccounts(s,{budget=M.RULES.firstBudget,...rest}={}){
    Object.assign(s.school,{money:0,treasury:300,fans:50,reputation:START_REPUTATION,reports:M.RULES.reportsMax,facilities:M.startFacilities()},rest);
    s.books=M.newBooks();M.pay(s,'allotment',budget);
  }
  /* Give rankings, contracts and market standing to anybody who lacks them: the starting
     eight in a new career, and everybody in a save from before contracts existed. */
  // Returns whether the save is from before the levels of today, whose calendar then needs filling.
  function settleIn(s){
    // Saves from before morale and dilemmas start neutral.
    // Older careers begin with every title vacant. No past champions are made up.
    s.titles??=Belt.start();for(const k of Belt.KEYS)s.titles[k].shot??=null;
    // Tournaments begin with the next draw.
    s.tours??=Tour.start();
    // Saves from before the laurels: the year so far counts as the records tell it, and last seasons now end with the year.
    if(!s.term)Laurels.resume(s);
    for(const f of everyone(s))if(f.status==='active'&&f.retireWeek!==null)f.retireWeek+=P.mod(1-f.retireWeek,P.YEAR_WEEKS);
    // So does the Schools Cup, with the next naming of schools.
    s.cup??=Cup.start();
    // Careers from before the race for the Cup: the season counts as far as it is remembered. A Cup under the old rules that is not over is dropped.
    if(!s.race){
      Race.resume(s);
      if(s.cup.now&&!s.cup.now.seeds){if(!s.cup.now.winner)s.cup.now=null;s.bookings=(s.bookings||[]).filter(b=>!b.cup||b.status!=='booked');}
    }
    // Challenges between schools were taken out of the game. A stake already paid for a coming one is returned.
    if(s.contest){
      const d=s.contest.duel,open=b=>b.duel&&b.status==='booked';delete s.contest;
      s.offers=s.offers.filter(o=>!o.duel);s.bookings=s.bookings.filter(b=>!open(b));
      if(Number.isFinite(d?.stake)){M.pay(s,'stakes',d.stake);W.news(s,'Schools no longer challenge each other for money. Your stake of '+d.stake.toLocaleString('en-US')+' dn is back in the treasury.',[],true);}
    }
    // Saves from when a school had an arena of its own: what the upgrades cost is paid back.
    const roadless=s.school.facilities?.arena!==undefined;
    if(roadless){
      const back=M.COSTS.slice(0,s.school.facilities.arena+1).reduce((a,b)=>a+b,0);delete s.school.facilities.arena;
      if(back)M.pay(s,'arena',back);
      W.news(s,'Schools no longer keep an arena of their own. Your fighters now climb the road from the Pits to the Colosseum.'+(back?' The '+back.toLocaleString('en-US')+' dn that went into your arena are back in your budget.':''),[],true);
    }
    const renamed=o=>{if(o?.venue==='Imperial Arena')o.venue='Colosseum';};
    for(const o of [...s.offers,...s.bookings,...Belt.KEYS.map(k=>s.titles[k].bout?.at)])renamed(o);
    s.dilemmas??=D.start();for(const f of roster(s))f.morale??=Mood.START;
    // Saves from before schools had a character: known schools get their own, others one that fits.
    for(const h of [s.school,...Object.values(s.schools||{})])House.settle(s,h,()=>W.random(s));
    const people=everyone(s),fresh=people.filter(f=>f.rating===null),year=P.yearOf(s.week);
    for(const f of fresh)f.rating=M.START_RATING;
    // Estimate ranking points from known results, repeatedly, so the strength of each opponent counts.
    for(let i=0;i<8;i++){
      const next=fresh.map(f=>{
        let n=0,sum=0;
        for(const [id,m] of Object.entries(f.met)){const k=m[0]+m[1]+m[2];n+=k;sum+=k*s.fighters[id].rating+(m[0]-m[1])*1300;}
        return Math.round((sum+M.START_RATING*6)/(n+6));
      });
      fresh.forEach((f,i)=>{f.rating=next[i];});
    }
    for(const f of people){M.estimateLine(f);f.peakElo=Math.max(f.peakElo??f.rating,f.rating);} // Saves from before the present scale can hold a peak from the old one.
    s.elo=1;s.craft=3;s.styled=1;
    for(const f of people)if(f.status==='active'&&!f.schoolId)f.freeSince??=s.week;
    const signed=people.filter(f=>f.status==='active'&&f.schoolId&&!f.contract),mine=signed.filter(f=>f.schoolId===s.school.id);
    for(const f of signed)f.contract={wage:M.wage(f),until:year+W.between(s,0,2)};
    mine.forEach((f,i)=>{f.scouted=true;f.contract.until=year+FIRST_YEARS[i%8]-(fresh.length<people.length||P.weekOfYear(s.week)===1?1:0);});
    // Saves from before circuits: everybody is placed by their record and ranking as they stand,
    // and matches already on the calendar become exhibitions with their old terms.
    const unplaced=people.some(f=>f.status==='active'&&f.circuit===null);if(unplaced)Ring.review(s,undefined,true);
    for(const o of [...s.offers,...s.bookings])if(o.circuit===undefined)Object.assign(o,{circuit:Ring.EXHIBITION,region:s.school.region});
    // A strong roster from before the wage limit keeps its fighters: their first contracts are cheaper to fit.
    const total=M.wages(s,s.school.id),most=M.RULES.wageLimit*.85;
    if(total>most)for(const f of mine)f.contract.wage=Math.max(2,Math.floor(f.contract.wage*most/total));
    return unplaced||roadless;
  }
  // A fixed, spread-out birthday for fighters who were created without one.
  const birthWeek=id=>[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))%9973,7)%P.YEAR_WEEKS+1;
  /* ---- Beginning a career ----
     First comes a world with its past (W.past plays it year by year), then the player's place in it.
     starts.js has the money, facilities and first aim of every kind of school. */
  const NAME_LENGTH=32;
  function nameError(s,name){
    const text=String(name||'').trim();
    if(!text)return 'Give your school a name.';
    if(text.length>NAME_LENGTH)return 'Keep the name to '+NAME_LENGTH+' letters.';
    return Object.values(s.schools).some(h=>h.name.toLowerCase()===text.toLowerCase())?'Another school already has that name.':'';
  }
  // Towns of a region without a school, where a new one can open.
  const freeTowns=(s,region)=>W.towns(region).filter(t=>!Object.values(s.schools).some(h=>h.town===t));
  // choice: {kind:'ember'}, {kind:'own', name, region, town} or {kind:'take', id}. Turns the world into the player's save.
  function begin(s,choice){
    let kind=choice.kind,x=null,twist=null;
    if(kind==='own'){
      const error=nameError(s,choice.name);if(error)throw Error(error);
      if(!freeTowns(s,choice.region).includes(choice.town))throw Error('Choose a town without a school.');
      s.school={id:'own',name:choice.name.trim(),region:choice.region,town:choice.town,founded:P.yearOf(s.week),emblem:String(choice.emblem||''),record:empty(),season:empty(),years:[]};
      if(choice.heraldry)s.school.heraldry={...choice.heraldry};
      // Unknown beginners, and two older hands nobody else wanted.
      for(let i=0;i<Starts.OWN.beginners;i++)W.newcomer(s,{...s.school,level:1},W.between(s,...Starts.OWN.ages));
      const hands=market(s).filter(f=>f.age>=24&&f.age<=32&&P.bouts(f)>=8&&Ring.reached(f)<=1&&f.potential<=Starts.OWN.promise&&M.wage(f)<=Starts.OWN.wage).sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,Starts.OWN.hands);
      for(const f of hands)W.sign(s,f,s.school,1);
    }else if(kind==='take'){
      const h=Object.hasOwn(s.schools,choice.id||'')?s.schools[choice.id]:null;if(!h)throw Error('Unknown school.');
      x=History.school(s,h);kind=History.kind(x);twist=Starts.twist(s,x);s.school=h;delete s.schools[choice.id];delete h.ambition; // From now on the player decides what it wants.
    }else{s.fighters={...founders(),...s.fighters};s.school={...HOME,record:empty(),season:empty()};}
    if(kind==='ember'){openAccounts(s);settleIn(s);}
    else{
      W.fillFloor(s); // A school that has almost emptied still has somebody to field.
      openAccounts(s,Starts.terms(x,M.wages(s,s.school.id)));settleIn(s);
      for(const f of roster(s))Object.assign(f,{scouted:true,morale:Mood.START,plan:null,goal:null,auto:false});
    }
    for(const f of roster(s))W.arrived(f);
    s.start={kind,twist,who:Starts.TWISTS[twist]?.who?.(x).id||null,foe:House.foe(s,s.school)?.id||null,beaten:0,week:s.week,reputation:Math.round(s.school.reputation),rank:M.schoolRank(s,s.school),kept:0,done:null};
    if(s.term)s.term.rank=s.start.rank;
    syncTitles(s);fillOffers(s);Supper.settle(s);Fame.settle(s);Keep.settle(s);Follow.settle(s);if(s.school.stars===undefined)standings(s);
    if(kind!=='ember')W.news(s,Starts.opening(s.school,Starts.TWISTS[twist]?.name),[],true);
    return s;
  }
  // The original start with the eight of the School of the Ember, all at once. The game no longer offers it, but
  // careers begun there go on, and tests use it. A given seed always produces the same world.
  const fresh=seed=>begin(W.generate(blank(1,seed)),{kind:'ember'});
  // Whether there is a career in this browser, of any version.
  const saved=storage=>[SAVE,SAVE_V4,SAVE_V3,SAVE_V2,LEGACY].some(k=>storage.getItem(k));
  // Version 1 (exhibition prototype) to version 2 (differences from the starting fighters).
  function upgradeV1(old){
    const s={version:2,week:1,records:{},training:{},upgrades:{},skills:{},techniques:{},ready:{},popularity:{},bookings:[],history:[],legacyImported:false};
    if(!old||old.version!==1)return s;
    const people=[...E.ROSTER,...E.OPPONENTS];
    for(const f of E.ROSTER){
      if(old.records?.[f.id])s.records[f.id]={...empty(),...old.records[f.id]};
      if(old.training?.[f.id])s.training[f.id]=old.training[f.id];
      const a=old.upgrades?.[f.id]||{};
      // Preserve the total number of attribute purchases, one-to-one.
      s.upgrades[f.id]={power:a.power||0,speed:a.agility||0,endurance:a.endurance||0,resilience:a.guard||0,dexterity:a.skill||0};
      s.techniques[f.id]={...old.techniques?.[f.id]};
    }
    s.history=(old.history||[]).map((h,i)=>{
      const a=people.find(f=>f.name===h.fighter),b=people.find(f=>f.name===h.opponent);
      if(b&&['win','loss','draw'].includes(h.outcome)){
        const inverse=h.outcome==='win'?'loss':h.outcome==='loss'?'win':'draw';
        s.records[b.id]??=empty();s.records[b.id][inverse]++;
      }
      return {id:'legacy-'+i,week:null,fighterId:a?.id,opponentId:b?.id,fighter:h.fighter,opponent:h.opponent,outcome:h.outcome,reason:h.reason};
    });
    s.legacyImported=true;return s;
  }
  // Version 2 to version 3 (whole fighters in the save). Relies on the starting fighters keeping their ids and values.
  function upgradeV2(old){
    const s={version:3,week:old.week,nextId:1,school:{id:HOME.id,name:HOME.name,record:empty()},fighters:{},offers:[]};
    for(const f of E.ROSTER)s.fighters[f.id]=normalize({...f,schoolId:HOME.id,moves:[{week:1,type:'joined',schoolId:HOME.id}]});
    for(const f of E.OPPONENTS)s.fighters[f.id]=normalize(f);
    for(const f of everyone(s)){
      for(const [k,v] of Object.entries(old.upgrades[f.id]||{}))if(k in f.attrs)f.attrs[k]=clamp(f.attrs[k]+v,0,99);
      for(const [k,v] of Object.entries(old.skills[f.id]||{}))if(k in f.skills)f.skills[k]=clamp(f.skills[k]+v,0,99);
      Object.assign(f.techniques,old.techniques[f.id]);
      f.record={...empty(),...old.records[f.id]};
      f.xp=(old.training[f.id]||0)*P.POINT_XP;f.readyWeek=old.ready[f.id]||1;f.popularity=old.popularity[f.id]??f.popularity;
      if(f.schoolId)for(const k of Object.keys(s.school.record))s.school.record[k]+=f.record[k];
    }
    s.bookings=old.bookings.map(b=>({...b}));s.history=old.history.map(h=>({...h}));s.legacyImported=!!old.legacyImported;
    // Version 2 worked opponents out from the week number. Store that same calendar.
    const per=OLD_OFFERS,first=(s.week-1)*per,count=RULES.horizon*per;
    s.offers=Array.from({length:count},(_,i)=>({id:(s.week+Math.floor(i/per))+'-'+i%per,week:s.week+Math.floor(i/per),opponentId:E.OPPONENTS[(first+i)%E.OPPONENTS.length].id,venue:VENUES[i%per]}));
    return s;
  }
  // Version 3 to version 4 (a living world around the career). Nothing the player had changes:
  // the world and its past are built around it, and the known opponents join rival schools.
  const RENAMED={Vespera:'Thessara',Nerath:'Vardania'};
  function upgradeV3(old){
    const {offerCursor,...rest}=old;
    const s={...bare(old.week),...rest,version:5,school:{...HOME,...old.school,season:empty()},fighters:{}};
    openAccounts(s);
    for(const [id,f] of Object.entries(old.fighters)){
      const a=s.fighters[id]=normalize({...f,birthWeek:birthWeek(id),region:RENAMED[f.region]||f.region});
      P.revalue(a);a.potential=a.born=Math.max(a.potential,E.overall(a)); // Potential now limits growth, so it can never be below what was already reached.
      if(P.bouts(a))a.seasons=[[null,a.record.win,a.record.loss,a.record.draw,E.overall(a)]];
    }
    // Known meetings and recent results come from the stored matches.
    for(const h of [...s.history].reverse()){
      const pair=[h.fighterId,h.opponentId].map(id=>Object.hasOwn(s.fighters,id||'')?s.fighters[id]:null);
      if(!pair[0]||!pair[1])continue;
      [h.outcome,P.inverse(h.outcome)].forEach((r,i)=>{
        const f=pair[i],m=f.met[pair[1-i].id]??=[0,0,0];m[['win','loss','draw'].indexOf(r)]++;
        if(h.week!==null){f.recent.unshift([h.week,pair[1-i].id,r]);f.recent.length=Math.min(6,f.recent.length);}
        f.streak=r==='win'?f.streak+1:0;f.bestStreak=Math.max(f.bestStreak,f.streak);
      });
    }
    W.generate(s);
    for(const f of everyone(s))if(f.status==='active'&&!f.schoolId&&!formerMember(s,f.id))W.place(s,f);
    settleIn(s);fillOffers(s);Supper.settle(s);Fame.settle(s);Keep.settle(s);Follow.settle(s);if(s.school.stars===undefined)standings(s);return s;
  }
  // Version 4 to version 5 (contracts, money, reputation and rankings).
  function upgradeV4(s){
    s.version=5;openAccounts(s);for(const f of everyone(s))P.revalue(f);
    s.school.reputation=clamp(START_REPUTATION+(s.school.record.win-s.school.record.loss)*.3,20,60);
    for(const h of Object.values(s.schools))h.reputation=20+h.level*10;
    for(const f of everyone(s))if(f.status==='active'&&!f.hiddenTraits.length)f.hiddenTraits=W.hiddenTraits(s);
    settleIn(s);
    for(let i=0;i<W.RULES.prospects;i++)W.newcomer(s,{region:s.regions[i%s.regions.length].id});
    fillOffers(s);Supper.settle(s);Fame.settle(s);Keep.settle(s);Follow.settle(s);if(s.school.stars===undefined)standings(s);return s;
  }
  const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  function check(ok){if(!ok)throw Error('Career save is not recognized.');}
  // Saves from before styles changed: the player's own learn from the matches they still remember, and everybody else from here on.
  function restyle(s,people=roster(s)){
    if(s.styled)return;s.styled=1;
    for(const f of people)if(f.recent.length&&!f.ways){for(const [week,x] of Manner.recall(f,id=>s.fighters[id]))if(x)Life.add(f,week,'style',null,x.to+x.why);}
  }
  function load(storage){
    const raw=storage.getItem(SAVE);
    if(raw){
      const s=JSON.parse(raw);
      checkCareer(s,5);
      checkWorld(s);
      check(['money','treasury','fans','reputation','reports'].every(k=>Number.isFinite(s.school[k]))&&isObject(s.school.facilities)&&Object.keys(M.FACILITIES).every(k=>Number.isInteger(s.school.facilities[k])));
      check(isObject(s.books)&&Object.keys(M.newBooks()).every(k=>isObject(s.books[k])));
      check(s.dilemmas===undefined||isObject(s.dilemmas)&&Array.isArray(s.dilemmas.recent)&&(s.dilemmas.now===null||isObject(s.dilemmas.now)));
      check(s.table===undefined||isObject(s.table)&&Number.isInteger(s.table.cup)&&['ties','gone'].every(k=>Array.isArray(s.table[k]))&&s.table.ties.every(t=>Array.isArray(t)&&Object.hasOwn(Supper.WHY,t[4])&&[t[0],t[1],t[5]??t[0]].every(id=>Object.hasOwn(s.fighters,id))));
      check(s.titles===undefined||isObject(s.titles)&&Belt.KEYS.every(k=>isObject(s.titles[k])&&Array.isArray(s.titles[k].reigns)&&(s.titles[k].holder===null||Object.hasOwn(s.fighters,s.titles[k].holder))));
      check(s.tours===undefined||isObject(s.tours)&&Array.isArray(s.tours.now)&&Array.isArray(s.tours.past)&&s.tours.now.every(t=>isObject(t)&&Array.isArray(t.field)&&Array.isArray(t.rounds)&&t.field.every(id=>Object.hasOwn(s.fighters,id))));
      check(s.cup===undefined||isObject(s.cup)&&Array.isArray(s.cup.past)&&(s.cup.now===null||isObject(s.cup.now)&&Array.isArray(s.cup.now.rounds)&&s.cup.now.rounds.flat().every(t=>isObject(t)&&W.school(s,t.a)&&W.school(s,t.b)&&Array.isArray(t.bouts)&&Array.isArray(t.teams)&&t.teams.every(x=>x===null||Array.isArray(x)&&x.every(id=>id===null||Object.hasOwn(s.fighters,id)))&&(t.seal===undefined||Array.isArray(t.seal)&&t.seal.every(id=>!id||Object.hasOwn(s.fighters,id))))));
      check(s.race===undefined||isObject(s.race)&&['log','lists','past'].every(k=>Array.isArray(s.race[k]))&&s.race.log.every(m=>Array.isArray(m)&&m.length===8&&[m[1],m[2]].every(id=>Object.hasOwn(s.fighters,id))&&[m[3],m[4]].every(id=>!id||W.school(s,id)))&&s.race.lists.every(l=>isObject(l)&&Array.isArray(l.rows)&&l.rows.every(r=>W.school(s,r[0])))&&(s.race.pick===null||isObject(s.race.pick)&&Array.isArray(s.race.pick.field)&&s.race.pick.field.every(id=>W.school(s,id))));
      check(s.trips===undefined||isObject(s.trips)&&Number.isInteger(s.trips.week)&&Array.isArray(s.trips.to));
      check(Fame.sound(s)&&Gamble.sound(s)&&Gate.sound(s)&&Keep.sound(s)&&Follow.sound(s));
      check(s.plans===undefined||Array.isArray(s.plans)&&s.plans.every(isObject));if(s.plans)s.plans=s.plans.map(E.cleanPlan);
      // A match left halfway under the rules of before version 88 starts again: it could not go on as it began.
      if(!(s.craft>=3)||!s.styled)for(const b of s.bookings)delete b.fight;
      // Saves from when overall left out skills and techniques.
      if(!s.craft)for(const f of everyone(s))P.revalue(f);
      // Saves from before version 88.
      else if(s.craft<3)for(const f of everyone(s))P.rescale(f,s.craft);
      // Saves from before Elo had its present scale.
      if(!s.elo)for(const f of everyone(s))M.widen(f);
      // Saves from before marks: everybody gets what they have earned so far.
      if(!everyone(s).some(f=>f.marks.length))for(const f of everyone(s))Marks.check(s,f);
      if(settleIn(s))fillOffers(s);
      Supper.settle(s);Fame.settle(s);Keep.settle(s);Follow.settle(s);if(s.school.stars===undefined)standings(s); // Saves from before the supper, the Hall of Fame, the shelf and the list of those who are followed.
      restyle(s);return s;
    }
    const v4=storage.getItem(SAVE_V4);
    if(v4){const s=JSON.parse(v4);checkCareer(s,4);checkWorld(s);return upgradeV4(s);}
    const v3=storage.getItem(SAVE_V3);
    if(v3){const s=JSON.parse(v3);checkCareer(s,3);return upgradeV3(s);}
    const v2=storage.getItem(SAVE_V2);
    if(v2){
      const s=JSON.parse(v2);
      check(s?.version===2&&Number.isInteger(s.week)&&Array.isArray(s.bookings)&&Array.isArray(s.history)&&['records','training','upgrades','skills','techniques','ready','popularity'].every(k=>isObject(s[k])));
      return upgradeV3(upgradeV2(s));
    }
    const v1=storage.getItem(LEGACY);return v1?upgradeV3(upgradeV2(upgradeV1(JSON.parse(v1)))):fresh();
  }
  // Opens a career from its text alone, whatever version of the game wrote it.
  const KEYS=[LEGACY,SAVE_V2,SAVE_V3,SAVE_V4,SAVE];
  function open(text){
    const version=JSON.parse(text)?.version;
    if(version>KEYS.length)throw Error('This career comes from a newer version of the game. Reload the page to update the game, then try again.');
    check(Number.isInteger(version)&&version>0);
    return load({getItem:k=>k===KEYS[version-1]?text:null});
  }
  function checkWorld(s){
    check(Number.isInteger(s.seed)&&isObject(s.schools)&&isObject(s.school.season)&&['regions','years','news','digest'].every(k=>Array.isArray(s[k])));
    check(everyone(s).every(f=>f.schoolId===null||W.school(s,f.schoolId)));
  }
  // Checks shared by whole-fighter saves; also fills in missing fighter fields.
  function checkCareer(s,version){
    check(s?.version===version&&Number.isInteger(s.week)&&Number.isInteger(s.nextId)&&isObject(s.school)&&isObject(s.school.record)&&isObject(s.fighters)&&['offers','bookings','history'].every(k=>Array.isArray(s[k])));
    for(const [id,f] of Object.entries(s.fighters)){
      check(isObject(f)&&f.id===id&&Object.hasOwn(E.CLASSES,f.loadout)&&(isObject(f.attrs)||Array.isArray(f.attrs)));
      s.fighters[id]=normalize(f);
    }
    check(s.bookings.every(b=>b.fight===undefined||isObject(b.fight)&&Number.isInteger(b.fight.seed)&&Number.isInteger(b.fight.round)&&isObject(b.fight.plans)));
    if(s.feuds)s.feuds=Life.unfoldFeuds(s.feuds);
    s.history=s.history.map(h=>unfoldRow(h,s.fighters));s.history.slice(RULES.detailedHistory).forEach(trim);
    check([...s.offers.map(o=>o.opponentId),...s.bookings.flatMap(b=>[b.fighterId,b.opponentId])].every(id=>Object.hasOwn(s.fighters,id)));
  }
  // Phones allow a page little room, and most people in an old world have retired. What a fighter does not
  // have is left out, and P.normalize fills it in again.
  const unsaid=v=>v===null||v===false||Array.isArray(v)&&!v.length;
  const LEFT_OUT=['build','background','from','debut','kin','schoolId','contract','freeSince','bid','retireWeek','plan','goal','battlePlan','high','signed','sway','turns','confidence','turn','morale','moraleLog','promise','hiddenTraits','auto','scouted','elos','life','vow','keeps','marks','nick','uses','signature','summons','climb','tale','path','sword','was','heirloom','ways'],PLAIN={titleWait:0,waits:0,readyWeek:1,streak:0};
  /* A match in the history, as a list: these values in this order, then anything else it has. How it ended and the names
     follow from the rest, so they are written down only where they do not. Rows from the oldest careers stay as they are. */
  const ROW=['id','week','fighterId','opponentId','outcome','method','round','time','turns','venue','circuit','region'];
  function foldRow(h,people){
    if(!ROW.every(k=>h[k]!==undefined))return h;
    const {fighter,opponent,reason,...rest}=h;
    if(fighter!==people[h.fighterId]?.name)rest.fighter=fighter;
    if(opponent!==people[h.opponentId]?.name)rest.opponent=opponent;
    if(reason!==E.METHODS[h.method])rest.reason=reason;
    for(const k of ROW)delete rest[k];
    const list=ROW.map(k=>h[k]);if(Object.keys(rest).length)list.push(rest);
    return list;
  }
  function unfoldRow(x,people){
    if(!Array.isArray(x))return x;
    const h=Object.fromEntries(ROW.map((k,i)=>[k,x[i]]));
    return {...h,fighter:people[h.fighterId]?.name??'Somebody',opponent:people[h.opponentId]?.name??'Somebody',reason:E.METHODS[h.method],...x[ROW.length]};
  }
  // Older matches keep their result only.
  function trim(h){delete h.stats;delete h.cards;}
  const pack=s=>JSON.stringify({...s,...(s.feuds&&{feuds:Life.foldFeuds(s.feuds)}),history:s.history&&s.history.map(h=>foldRow(h,s.fighters)),fighters:Object.fromEntries(Object.entries(s.fighters).map(([id,f])=>{const x={...f};for(const k of LEFT_OUT)if(unsaid(x[k]))delete x[k];for(const k in PLAIN)if(x[k]===PLAIN[k])delete x[k];if(x.marks)x.marks=P.foldMarks(x.marks);if(x.status!=='active'){P.foldNumbers(x);x.moves=P.foldMoves(x.moves);}return [id,x];}))});
  const persist=(s,storage)=>storage.setItem(SAVE,pack(s));

  // backup: {from, file}. The weeks to count from, and of the last backup file (null: none yet).
  const backupDue=s=>!!s.backup&&s.week-s.backup.from>=P.YEAR_WEEKS;

  /* ---- Joining and leaving ---- */
  // Put a new person into the world. They start unattached; use join to bring them into the school.
  function addFighter(s,spec){
    if(!spec.name?.trim())throw Error('A fighter needs a name.');
    if(!Object.hasOwn(E.CLASSES,spec.loadout))throw Error('Unknown class.');
    if(!Object.keys(E.ATTRS).every(k=>spec.attrs?.[k]>=0&&spec.attrs[k]<=99))throw Error('A fighter needs all seven attributes, from 0 to 99.');
    if(!(spec.traits||[]).every(t=>Object.hasOwn(E.TRAITS,t))||!(spec.hiddenTraits||[]).every(t=>Object.hasOwn(P.HIDDEN,t)))throw Error('Unknown trait.');
    const id='f-'+s.nextId++;
    s.fighters[id]=normalize({readyWeek:s.week,birthWeek:birthWeek(id),rating:M.START_RATING,freeSince:s.week,circuit:0,...spec,id,schoolId:null,status:'active',moves:[]});
    fillOffers(s);return id;
  }
  // Careers from when a school had more places keep everybody they have.
  const places=s=>{const n=roster(s).length;return n+' of '+RULES.rosterMax+' places filled.'+(n>RULES.rosterMax?' Everybody can stay, but nobody new can join until you have fewer than '+RULES.rosterMax+'.':'');};
  const fullError=s=>roster(s).length>=RULES.rosterMax?'Your school is full: '+roster(s).length+' of '+RULES.rosterMax+' places filled.':'';
  function joinError(s,id){
    const f=entry(s,id);
    if(f.status!=='active')return 'This fighter has retired.';
    if(f.schoolId===s.school.id)return 'Already in your school.';
    if(f.schoolId)return 'This fighter belongs to another school.';
    if(f.retireWeek!==null)return 'This fighter is about to retire.';
    return fullError(s);
  }
  // Pending matches are called off; finished ones and all history stay.
  function dropBookings(s,id){s.bookings=s.bookings.filter(b=>!(active(b)&&(b.fighterId===id||b.opponentId===id)));}
  // Brings somebody in without a fee. Players sign fighters with sign, below.
  function join(s,id,years=1,wage=undefined){
    const error=joinError(s,id);if(error)throw Error(error);
    const f=entry(s,id);dropBookings(s,id);W.sign(s,f,s.school,years,wage);Object.assign(f,{scouted:true,plan:null,goal:null,auto:false});syncTitles(s);fillOffers(s);
  }

  /* ---- Contracts and scouting ---- */
  /* interest.js says whether they want to come. how: {extra: pay what it takes to win them over, promise: a
     match within a few weeks}. Adds to the terms of economy.js: interest, need (the extra pay it takes)
     and forced. A fighter of the player's own only thinks twice when a rival makes an offer. */
  // vow: their vow goes into the contract of one of the player's own, for a lower wage; see hurtVow in world.js.
  function terms(s,id,years,{extra=false,promise=false,vow=false}={}){
    const f=entry(s,id),own=inSchool(s,id),envy=(own&&Interest.envies(s,f)?Interest.RULES.envy.pay:1)*(own?Vow.wage(s,f,vow)*Supper.wage(s,f)*Keep.wage(s,f):1),plain=M.terms(s,f,years,{envy});
    const options={wage:plain.usual,promise:promise&&!own},asked=!own||!!Interest.bid(s,f),interest=asked?Interest.of(s,f,s.school,options):null,need=asked?Interest.price(s,f,s.school,options):{extra:0,forced:false,error:''};
    const t=extra&&need.extra?M.terms(s,f,years,{envy,extra:need.extra}):plain;
    const doubt=need.error||need.extra&&!extra?'Interest '+interest.total+' of '+Interest.RULES.signs+'. '+(need.error||interest.reasons.reduce((a,b)=>b.n<a.n?b:a).text+'.'):'';
    const cold=own&&f.contract.forced&&f.morale<Interest.RULES.wonOver?'Came only for the money. Will not renew until their morale is '+Interest.RULES.wonOver+'.':'';
    return {...t,interest,need,error:own?t.error||cold||doubt:joinError(s,id)||doubt||t.error};
  }
  function sign(s,id,years,how={}){
    if(!M.YEARS.includes(years))throw Error('Choose one to five years.');
    const t=terms(s,id,years,how),f=entry(s,id),own=inSchool(s,id),extra=how.extra?t.need.extra:0,forced=!own&&!!extra&&t.need.forced;if(t.error)throw Error(t.error);
    if(t.fee)M.pay(s,'fees',-t.fee);
    if(!own)join(s,id);
    f.contract={wage:t.wage,until:t.until,...(years>=M.RULES.oath?{oath:true}:{}),...(extra?{extra}:{}),...(forced?{forced}:{}),...(own&&how.vow&&Vow.open(f)?{vow:true}:{})};f.bid=null;
    if(forced)Mood.shift(s,f,'forced',Interest.RULES.morale-Mood.START);
    if(extra)for(const x of Interest.envious(s,f,t.wage))Mood.shift(s,x,'envy',Interest.RULES.envy.morale);
    if(how.promise&&!own)Mood.promise(s,f);
    if(f.contract.oath)swear(s,f);
    return t;
  }
  /* ---- Oaths ----
     A contract of five years is sworn at the gate. Whoever breaks the oath pays for it: the player in reputation, supporters
     and the morale of everybody else, a fighter in popularity. A sworn fighter breaks it after OATH.weeks bitter weeks.
     contract.sour is the week in which those began. */
  const OATH={morale:8,weeks:4,broke:{reputation:-4,fans:-8,morale:-6},fame:-20};
  function swear(s,f){Mood.shift(s,f,'oath',OATH.morale);W.news(s,f.name+' swears an oath to your school, to the end of year '+f.contract.until+'.',[f.id],true);}
  function oaths(s){
    for(const f of roster(s).filter(f=>f.contract.oath&&f.retireWeek===null)){
      const c=f.contract;
      if(!Mood.band(f).leaves){delete c.sour;continue;}
      if(c.sour===undefined){c.sour=s.week;W.news(s,f.name+' is bitter, and talks of breaking the oath. Lift their morale within '+OATH.weeks+' weeks, or they walk out.',[f.id],true);continue;}
      if(s.week-c.sour<OATH.weeks||roster(s).length<2)continue;
      dropBookings(s,f.id);W.leave(s,f,'own');f.popularity=Math.max(0,f.popularity+OATH.fame);syncTitles(s);
      W.news(s,f.name+' breaks the oath and walks out of your school. The crowds will not forget it.',[f.id],true);
    }
  }

  function scoutError(s,id){
    const f=entry(s,id);
    if(M.known(s,f))return 'Already known.';
    return s.school.reports<1?'No scouts’ reports left. A new one arrives every '+M.RULES.reportEvery+' weeks.':'';
  }
  function scout(s,id){
    const error=scoutError(s,id);if(error)throw Error(error);
    s.school.reports--;entry(s,id).scouted=true;return fighter(s,id);
  }
  const market=s=>everyone(s).filter(f=>f.status==='active'&&!f.schoolId&&f.retireWeek===null);
  // Free agents who would come to this school for the usual wage. Money and places are a separate matter.
  const convinced=(s,f)=>Interest.of(s,f,s.school).total>=Interest.RULES.signs;
  const willing=s=>market(s).filter(f=>convinced(s,f));
  const talks=s=>roster(s).filter(f=>f.retireWeek===null&&M.inTalks(s,f));
  const upgradeFacility=(s,key)=>M.upgrade(s,key);
  function releaseError(s,id){
    if(!inSchool(s,id))return 'Not a school fighter.';
    if(entry(s,id).path?.kind==='captive')return 'Serves a sentence. You can hand over the wooden sword instead.';
    return roster(s).length<2?'Your school needs at least one fighter.':M.parting(s,entry(s,id)).error;
  }
  function release(s,id){
    const error=releaseError(s,id);if(error)throw Error(error);
    dropBookings(s,id);const f=entry(s,id),{budget,treasury}=M.parting(s,f),oath=f.contract.oath&&f.retireWeek===null;
    if(budget)M.pay(s,'severance',-budget);if(treasury)M.pay(s,'release',-treasury);
    W.leave(s,f);
    if(oath){
      const h=s.school,x=OATH.broke;h.reputation=clamp(h.reputation+x.reputation,0,100);h.fans=clamp(h.fans+x.fans,5,100);
      for(const g of roster(s))Mood.shift(s,g,'oathbroke',x.morale);
      W.news(s,'You broke the oath you shared with '+f.name+'. People talk about it everywhere.',[f.id],true);
    }
    syncTitles(s);fillOffers(s);
  }
  // Hands a prisoner the wooden sword before its time, or pays what a debtor still owes; see gate.js.
  const setFree=(s,id)=>Gate.setFree(s,entry(s,id));
  function retire(s,id){
    const f=entry(s,id);if(f.status!=='active')throw Error('This fighter has already retired.');
    dropBookings(s,id);W.retire(s,f);syncTitles(s);fillOffers(s);
  }
  const formerMember=(s,id)=>!inSchool(s,id)&&entry(s,id).moves.some(m=>m.type==='left'&&m.schoolId===s.school.id);

  // Following somebody at another school, or no longer; see follow.js. Returns whether they are followed now.
  function follow(s,id){
    const f=entry(s,id);if(Follow.has(s,id)){Follow.drop(s,id);return false;}
    if(f.status!=='active'||inSchool(s,id))throw Error('Only fighters outside your school can be followed.');
    Follow.add(s,f);return true;
  }

  /* ---- Calendar ---- */
  // Events are stored as offers, so a change in who is available never reshuffles matches already on
  // the calendar. circuits.js says what each week holds; this finds the opponents. An opponent has
  // qualified for the event, comes from its region where possible, and stands near the standard
  // of its circuit, moved a little towards your own fighters who compete there. Old names whose ranking has slipped are asked last. An event nobody suits is not held.
  // Old opponents of a similar standard come back more often, which is how grudges grow.
  const OFFER_STEPS=[-10,-5,0],OWN_PULL=.35; // The rest comes from the standard of the circuit, so opponents get better up the ladder.
  /* Small local rings know who is coming. The better your best fighters, the more often a local event finds somebody
     for one of them instead of for a beginner, and the closer the match. from and to: the average of your best
     five at which that starts and is complete; aim: the share of local events; pull and level replace OWN_PULL and
     PLACE.level in those. */
  const LOCAL={from:60,to:78,aim:.75,pull:.8,level:3};
  function standard(people){
    const best=people.map(E.overall).sort((a,b)=>b-a).slice(0,M.TEAM);
    return best.length?clamp((best.reduce((a,b)=>a+b)/best.length-LOCAL.from)/(LOCAL.to-LOCAL.from),0,1):0;
  }
  const staysUntil=(f,week)=>f.retireWeek===null||f.retireWeek>week;
  const REMATCH={pull:3,perGrudge:2,near:12};
  const PLACE={region:10,host:4,level:9,faded:25,near:2}; // Points of overall that a wrong region, a visiting school, each level above the event and a ranking more than near times too low weigh.
  function rematch(own,f,rating){
    let most=0;
    for(const a of own){
      if(!P.meetings(a,f.id)||Math.abs(E.overall(a)-rating)>REMATCH.near||a.recent.slice(0,2).some(r=>r[1]===f.id))continue;
      most=Math.max(most,REMATCH.pull+P.grudge(a,f.id)*REMATCH.perGrudge);
    }
    return most;
  }
  function fillOffers(s){
    const people=roster(s),pool=rivals(s),ratings=new Map(pool.map(f=>[f.id,E.overall(f)])),rng=()=>W.random(s),grown=standard(people);
    const old=new Map(s.offers.map(o=>[o.id,o])),booked=new Set(s.bookings.map(b=>b.id)),places=new Map(M.rankings(s).map((f,i)=>[f.id,i+1])),reserved=new Set([...Belt.reserved(s),...Tour.entrants(s),...s.bookings.filter(b=>b.qualifier&&active(b)).map(b=>b.opponentId)]),next=[],taken=new Set(),busy=new Map(),empty=[];
    // Rivals likely to fight a Cup tie then, or to be recovering from one.
    const cups=new Map(Array.from({length:RULES.horizon},(_,i)=>[s.week+i,Cup.kept(s,s.week+i)]));
    const put=o=>{next.push(o);taken.add(o.opponentId);busy.get(o.week).add(o.opponentId);};
    for(let week=s.week;week<s.week+RULES.horizon;week++)busy.set(week,new Set());
    for(let week=s.week;week<s.week+RULES.horizon;week++){
      for(let slot=0;slot<Ring.SLOTS;slot++){
        const o=old.get(week+'-'+slot);
        if(o&&(booked.has(o.id)||ratings.has(o.opponentId)&&Ring.open(s.fighters[o.opponentId],o.circuit)&&!busy.get(week).has(o.opponentId)&&!reserved.has(o.opponentId)&&!cups.get(week).has(o.opponentId)&&s.fighters[o.opponentId].readyWeek<=week&&staysUntil(s.fighters[o.opponentId],week)))put(o);
        else empty.push([week,slot]);
      }
    }
    for(const [week,slot] of empty){
      const o=Ring.event(s,week,slot),fits=pool.filter(f=>Ring.open(f,o.circuit)&&!busy.get(week).has(f.id)&&!reserved.has(f.id)&&!cups.get(week).has(f.id)&&staysUntil(f,week));
      if(!fits.length)continue;
      // Aim at your fighters whose own level this is, then at anybody of yours who may enter.
      const may=people.filter(f=>Ring.open(f,o.circuit)),level=may.filter(f=>Ring.reached(f)===o.circuit),keen=o.circuit===0&&grown>0&&rng()<grown*LOCAL.aim,aim=level.length&&!keen?level:may,pull=keen?LOCAL.pull:OWN_PULL,{standard}=Ring.LEVELS[o.circuit],top=Ring.top(s,o.circuit);
      const near=aim.length?E.overall(aim[Math.floor(rng()*aim.length)])+OFFER_STEPS[Math.floor(rng()*OFFER_STEPS.length)]:standard,target=standard+(near-standard)*pull;
      let best=null,low=Infinity;
      for(const f of fits){
        const home=W.school(s,f.schoolId),rating=ratings.get(f.id);
        // Prefer fighters who are not already on the calendar and will be ready.
        const score=Math.abs(rating-target)+(top&&(places.get(f.id)||Infinity)>top*PLACE.near?PLACE.faded:0)+(taken.has(f.id)?200:0)+(f.readyWeek>week?100:0)+((home||f).region===o.region||o.circuit===3?0:PLACE.region)+(o.host&&f.schoolId!==o.host?PLACE.host:0)+(Ring.reached(f)-o.circuit)*(keen?LOCAL.level:PLACE.level)-rematch(people,f,rating)-House.pull(s,s.school,home)+rng()*5;
        if(score<low){low=score;best=f.id;}
      }
      put({...o,opponentId:best});
    }
    const slotOf=o=>Number(o.id.split('-').pop());
    s.offers=next.sort((a,b)=>a.week-b.week||slotOf(a)-slotOf(b));
  }
  const offers=s=>s.offers.map(o=>({...o,booking:s.bookings.find(b=>b.id===o.id)}));
  const active=b=>b.status==='booked';
  // unfit: ask as if the fighter had already recovered.
  function eligibility(s,id,offer,unfit=false){
    if(!Object.hasOwn(s.fighters,id)||!inSchool(s,id))return 'Choose a school fighter.';
    if(!offer||offer.week<s.week||offer.week>=s.week+RULES.horizon||s.bookings.some(b=>b.id===offer.id))return 'Opportunity unavailable.';
    if(s.feast&&offer.week<=s.week)return 'The matches of this year are over.';
    const barred=Ring.entryError(s,entry(s,id),offer);if(barred)return barred;
    if(!Ring.open(entry(s,offer.opponentId),offer.circuit))return Ring.reached(entry(s,offer.opponentId))<offer.circuit?'Opponent has not qualified.':'Opponent has moved on.';
    if(!staysUntil(entry(s,id),offer.week))return 'Fighter retires before then.';
    if(entry(s,id).retireWeek===null&&entry(s,id).contract.until<P.yearOf(offer.week))return 'Contract ends before then.';
    if(!unfit&&readyWeek(s,id)>offer.week)return 'Fighter recovering until week '+readyWeek(s,id)+'.';
    if(readyWeek(s,offer.opponentId)>offer.week)return 'Opponent recovering.';
    const clash=x=>s.bookings.some(b=>b.week===offer.week&&b.status!=='cancelled'&&b.status!=='missed'&&[b.fighterId,b.opponentId].includes(x));
    if(clash(id))return 'Already has a match that week.';
    if(s.bookings.some(b=>b.week===offer.week&&active(b)&&b.spar===id&&partner(s,b)))return 'Is a sparring partner that week.';
    if(Belt.KEYS.some(k=>{const t=s.titles[k].bout;return t&&t.week===offer.week&&[t.a,t.b].includes(id);}))return 'Has a title match that week.';
    if(Tour.playing(s,id,offer.week))return 'In a tournament that week.';
    if(offer.week===s.week&&Cup.picked(s,id))return 'In your team for the Schools Cup this week.';
    if(offer.week===s.week&&Cup.picked(s,offer.opponentId))return 'Opponent is in the Schools Cup this week.';
    if(Tour.entrants(s).has(offer.opponentId))return 'Opponent is in a tournament.';
    if(Belt.reserved(s).has(offer.opponentId))return 'Opponent is preparing for a title match.';
    return clash(offer.opponentId)?'Opponent already has a match that week.':'';
  }
  // Whether the longest recovery from the first of two matches would reach the second. Returns the
  // booking in the way, or undefined. It is a warning, not a rule.
  const tight=(s,id,offer)=>s.bookings.find(b=>active(b)&&[b.fighterId,b.opponentId].includes(id)&&b.id!==offer.id&&Math.abs(b.week-offer.week)<Ring.rest(b.week<offer.week?b:offer)[1]);
  /* What an ordinary match in a given week could cost a fighter: a title match ahead, being next in line for one, or a
     tournament round too close to rest for, or a Cup tie the week after (any earlier and it would ask about five fighters each time). Soonest first: {kind, week, ...}. late: the most weeks of rest
     still missing on the day. A title match is always named, even with time to rest. */
  const STAKES={soon:4}; // How many weeks ahead a title shot counts as close.
  function atStake(s,id,week=s.week){
    const f=entry(s,id),most=Ring.longest(f),list=[],late=w=>Math.max(0,week+most-w),again={recent:[[week],...f.recent]};
    for(const k of Belt.KEYS){
      const t=s.titles[k],b=t.bout;
      if(b&&[b.a,b.b].includes(id)&&b.week>week)list.push({kind:'title',key:k,week:b.week,late:late(b.week),holder:t.holder===id,lost:b.moved+late(b.week)>Belt.RULES.delay,start:P.starts(again,b.week)});
      const next=!b&&Belt.nextNamed(s,k);
      if(next&&next.week>week&&next.week-s.week<=STAKES.soon&&next.ids.includes(id))list.push({kind:'next',key:k,week:next.week});
    }
    const call=s.bookings.find(b=>b.qualifier&&active(b)&&b.fighterId===id&&b.week>week&&late(b.week));
    if(call)list.push({kind:'call',key:call.circuit,week:call.week,late:late(call.week)});
    const five=roster(s).sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,Cup.RULES.team).some(x=>x.id===id);
    for(let w=week+1;w<week+most;w++){
      if(Tour.playing(s,id,w))list.push({kind:'tour',key:Tour.find(s,id).key,week:w,late:late(w)});
      if(five&&w===week+1&&Cup.playing(s,s.school.id,w))list.push({kind:'cup',week:w,late:late(w)});
    }
    return list.sort((a,b)=>a.week-b.week);
  }
  function book(s,id,offerId){
    const offer=offers(s).find(o=>o.id===offerId),error=eligibility(s,id,offer);if(error)throw Error(error);
    const {booking,...event}=offer,b={...event,fighterId:id,status:'booked'};s.bookings.push(b);return b;
  }
  /* ---- Who wants the match ----
     consent.js says why somebody would rather not. Matches the player did not ask for (titles, tournaments, the Cup,
     qualifying matches, sworn ones, dilemmas) are never refused. */
  const CALL={weeks:6,win:{fear:[2,0],scorn:[6,1]},loss:{fear:[-6,-1],scorn:[-3,-.5]},fans:2,above:12,name:2}; // Weeks between two call outs of a school; fame of the fighter and reputation of the school after one; supporters who like to see it won; and how many points of overall a bigger name may be better, and how many times higher they rank.
  function placesNow(s){const at=new Map(M.rankings(s).map((f,i)=>[f.id,i+1]));return id=>at.get(id)||0;}
  const answer=(s,f,x,o,place=placesNow(s))=>Consent.answer(f,x,{place:place(f.id),foePlace:place(x.id),circuit:o.circuit,week:o.week});
  /* Everybody on that week's calendar this fighter could meet: {willing, shy: [{offer, no, says, why}]}. Somebody always
     says yes: when nobody would, whoever minds least does. The first of the shy is a bigger name, if there is one: somebody
     who is not on the calendar and would come to one of its events for nothing less than a call out (star). */
  function field(s,id,week){
    const f=entry(s,id),place=placesNow(s),all=offers(s).filter(o=>o.week===week&&!o.booking&&!eligibility(s,id,o)).map(offer=>({offer,x:entry(s,offer.opponentId)})).map(e=>({...e,...answer(s,f,e.x,e.offer,place)}));
    if(all.length&&all.every(e=>e.no))all.reduce((a,b)=>b.much<a.much?b:a).no=null;
    const shy=all.filter(e=>e.no).sort((a,b)=>E.overall(b.x)-E.overall(a.x)),star=all.length&&bigger(s,f,week,place);
    return {willing:all.filter(e=>!e.no).map(e=>e.offer),shy:[...(star?[star]:[]),...shy].map(({offer,x,no,star=false})=>({offer,no,star,says:Consent.says(f,x,no),why:Consent.why(f,x,no,{place:place(id),foePlace:place(x.id)})}))};
  }
  // The best ranked rival far above this fighter in the rankings who is free that week and not out of reach: {offer, x, no, star}, or null.
  function bigger(s,f,week,place){
    const slot=s.offers.filter(o=>o.week===week&&!s.bookings.some(b=>b.id===o.id)&&!Ring.entryError(s,f,o)).sort((a,b)=>b.circuit-a.circuit),asked=new Set(s.offers.filter(o=>o.week===week).map(o=>o.opponentId)),resting=Cup.kept(s,week);
    for(const x of rivals(s).filter(x=>place(x.id)&&place(x.id)*CALL.name<=(place(f.id)||Consent.RULES.unranked)&&!asked.has(x.id)&&!resting.has(x.id)&&E.overall(x)>=E.overall(f)&&E.overall(x)-E.overall(f)<=CALL.above).sort((a,b)=>place(a.id)-place(b.id))){
      const o=slot.find(o=>!eligibility(s,f.id,{...o,opponentId:x.id}));
      if(o)return {offer:{...o,opponentId:x.id},x,no:'scorn',star:true};
    }
    return null;
  }
  // The first week in which the school may call somebody out again.
  const callFrom=s=>s.called?s.called+CALL.weeks:0;
  /* A public call out: they have to come. It is a grudge match for the crowd, and both the fighter's name and the
     school's are on it. */
  function challenge(s,id,offerId,foeId=null){
    const o=offers(s).find(o=>o.id===offerId),x=o&&field(s,id,o.week).shy.find(e=>e.offer.id===offerId&&(!foeId||e.offer.opponentId===foeId));
    if(!x)throw Error('There is no need to call them out.');
    if(callFrom(s)>s.week)throw Error('Your school can call somebody out again in week '+callFrom(s)+'.');
    const b=take(s,id,x),f=entry(s,id),g=entry(s,b.opponentId);b.challenge=true;b.called=x.no;s.called=s.week;
    W.news(s,f.name+' calls out '+g.name+' in front of everybody. '+g.name.split(' ')[0]+' has to accept.',[id,g.id],true);return b;
  }
  // What a call out did to the names on it: {fame, reputation}, or null for a draw.
  function answered(s,f,b,outcome){
    const [fame,name]=CALL[outcome]?.[b.called]||[];if(fame===undefined)return null;
    const was=f.popularity;f.popularity=clamp(was+fame,0,100);s.school.reputation=clamp(s.school.reputation+name,0,100);
    if(outcome==='win')s.school.fans=clamp(s.school.fans+CALL.fans,5,100);
    return {no:b.called,fame:f.popularity-was,reputation:name};
  }
  /* ---- The summons ----
     A fighter of the player's who meets the marks of the next level gets a letter, and one win against somebody who
     holds that level gets them in. The match is not one of the events on the calendar: it is made for them, on the
     first date that suits both, against the free opponent closest to their own strength. */
  const called=s=>roster(s).filter(f=>f.summons&&!s.bookings.some(b=>b.qualifier&&active(b)&&b.fighterId===f.id));
  function qualifier(s,id){
    const f=entry(s,id),circuit=Ring.reached(f)+1;if(!f.summons||circuit>=Ring.LEVELS.length)return null;
    const able=rivals(s).filter(x=>Ring.reached(x)===circuit).sort((a,b)=>Math.abs(E.overall(a)-E.overall(f))-Math.abs(E.overall(b)-E.overall(f)));
    for(let week=Math.max(s.week+1,f.readyWeek);week<s.week+RULES.horizon;week++){
      const asked=new Set(s.offers.filter(o=>o.week===week).map(o=>o.opponentId)),resting=Cup.kept(s,week);
      const x=able.find(x=>!asked.has(x.id)&&!resting.has(x.id)&&staysUntil(x,week)&&!eligibility(s,id,{id:'q',week,circuit,opponentId:x.id,qualifier:true}));if(!x)continue;
      const home=W.school(s,x.schoolId)||x,region=circuit===3?Ring.CAPITAL:s.regions.some(r=>r.id===home.region)?home.region:s.school.region,{venue,town}=Ring.arenas(s,region).find(a=>a.circuit===circuit);
      return {id:'q-'+id+'-'+week,week,circuit,region,venue,town,host:null,qualifier:true,opponentId:x.id};
    }
    return null;
  }
  function answerSummons(s,id){
    const x=inSchool(s,id)?qualifier(s,id):null;if(!x)throw Error('There is no date for a qualifying match yet.');
    const b={...x,fighterId:id,status:'booked'};s.bookings.push(b);fillOffers(s);return b;
  }
  // Not yet: the letter comes back after a few weeks, as long as they still meet the marks.
  function putOffSummons(s,id){const f=entry(s,id);f.summons=null;f.climb=s.week+Ring.RULES.again.lost;return f.name+' stays in '+Ring.LEVELS[Ring.reached(f)].place+' for now.';}
  function summon(s){
    for(const f of Ring.summon(s,roster(s)))W.news(s,f.name+' is called to a qualifying match for '+Ring.LEVELS[Ring.reached(f)+1].place+'.',[f.id],true);
  }
  // Records a qualifying match. Returns the new level, or null.
  function qualify(s,f,b,won){
    f.summons=null;
    if(!won){f.climb=s.week+Ring.RULES.again.lost;return null;}
    f.circuit=b.circuit;f.climb=null;Life.add(f,s.week,'rise',b.opponentId,b.circuit);
    W.news(s,f.name+' wins the qualifying match, and a place in '+Ring.LEVELS[b.circuit].place+'.',[f.id],true);return b.circuit;
  }
  // Years since a fighter who retired from this school had a place in the Colosseum: 0 while somebody has one, Infinity for
  // never, and null when only people who left for another school got there, who may have done so later.
  function sinceColosseum(s){
    let last=-Infinity,unsure=false;
    for(const f of everyone(s))if(Ring.reached(f)===3){
      if(inSchool(s,f.id))return 0;
      const end=f.moves.at(-1);
      if(end?.type==='retired'&&end.schoolId===s.school.id)last=Math.max(last,end.week);else if(f.moves.some(m=>m.schoolId===s.school.id))unsure=true;
    }
    return last>-Infinity?P.yearOf(s.week)-P.yearOf(last):unsure?null:Infinity;
  }
  /* Fight Now: the fairest match of this week for one fighter. It is one of the events on the calendar, if somebody there
     is close enough. Otherwise a rival who is, and has nothing else on, comes to an open event in place of whoever was
     asked. close: how far from even a match may look, as a chance of winning; climb: how much of that one circuit higher
     is worth; again: how much somebody they have just met counts against, which fades over weeks; new: how little of that
     is left before somebody counts as new. Bitter rivals may meet again after soon weeks, though not twice in a row.
     What looks even on paper often is not, because of how the two fight. So the match is tried out first (trials, never
     shown): even is how far from even it may turn out, floor what nobody is sent into, and tries how many opponents are
     looked at before settling for the best of them. Whoever looks good after a few trials is tried more often (likely). */
  const QUICK={close:.1,climb:.03,again:.12,weeks:24,new:.34,soon:8,rivals:2,trials:48,even:.15,floor:.35,tries:10};
  // How fresh the last meeting is: 1 just now, 0 for long ago or never.
  function metLately(s,f,id){
    const last=f.recent.findIndex(r=>r[1]===id);
    if(last<0)return 0;
    const ago=s.week-f.recent[last][0];if(last>0&&ago>=QUICK.soon&&P.grudge(f,id)>=QUICK.rivals)return 0;
    return Math.max(0,1-ago/QUICK.weeks);
  }
  /* How often a would beat b, fought out in private: what every label about a coming match is made from, since what the
     numbers say on paper is off by some fifteen points. e: the event or booking, for its week, its editor and whether
     somebody would begin it tired. most: how many matches at the most. The same match always gives the same answer, and a
     pair is only tried again once something about one of them has changed. */
  const TRIALS=120,tried=new Map();
  function likely(s,a,b,e={},most=TRIALS){
    const week=e.week??s.week,taste=e.region?Ring.editor(e).taste:'skill',start=f=>P.starts(f,week,(e.tour||e.cup)&&f.readyWeek>week?W.RULES.tired:null);
    const sides=e.fighterId===a.id&&e.opponentId===b.id?corners(s,e):[a,b].map(f=>{const x=start(f);return x?{...f,start:x}:f;});
    const key=[a.id,b.id,week,taste].join(' '),mark=E.Styles.hash(JSON.stringify(sides));let x=tried.get(key);
    if(x?.mark!==mark){if(tried.size>400)tried.clear();tried.set(key,x={mark,won:0,n:0,rng:E.seeded(E.Styles.hash(key)*4294967296)});}
    for(;x.n<most;x.n++){const {winner}=E.run(E.createMatch(...sides,x.rng,taste));x.won+=winner===0?1:winner===null?.5:0;}
    return x.won/x.n;
  }
  // The same for picking somebody: whoever looks bad after a few matches is not tried any further.
  function tryOut(s,a,b,e){const first=likely(s,a,b,e,QUICK.trials);return first>=QUICK.floor&&first<=.5+QUICK.even?likely(s,a,b,e):first;}
  /* Returns {best: {offer, opponentId, gap, again, win} or null, bad: whether there were opponents, but only bad ones}.
     Whoever would rather not is left alone, unless nobody else is fit for it. */
  function seek(s,id){const x=search(s,id,true);return x.best?x:search(s,id,false);}
  function search(s,id,asking){
    const place=placesNow(s),wants=(o,x)=>!asking||!answer(s,f,x,o,place).no,f=entry(s,id),off=x=>Math.abs(Cup.chance(s,f,x)-.5),open=offers(s).filter(o=>o.week===s.week&&!o.booking),list=[],tried=[];
    const weigh=(offer,opponentId)=>{const gap=off(entry(s,opponentId)),again=metLately(s,f,opponentId);list.push({offer,opponentId,gap,score:gap-Math.min(offer.circuit,Ring.reached(f))*QUICK.climb+again*QUICK.again,again});};
    // The first of them that turns out even.
    const even=few=>{for(const x of few.sort((a,b)=>a.score-b.score)){if(tried.length>=QUICK.tries)return null;if(tried.includes(x))continue;x.win=tryOut(s,f,entry(s,x.opponentId),x.offer);tried.push(x);if(Math.abs(x.win-.5)<=QUICK.even)return x;}return null;};
    for(const o of open)if(!eligibility(s,id,o)&&wants(o,entry(s,o.opponentId)))weigh(o,o.opponentId);
    const here=even(list.filter(x=>x.gap<=QUICK.close&&x.again<QUICK.new));if(here)return {best:here,bad:false};
    // Whoever is on this week's calendar already, or resting for a Cup tie, is not asked.
    const asked=new Set(offers(s).filter(o=>o.week===s.week).map(o=>o.opponentId)),resting=Cup.kept(s,s.week),mine=open.filter(o=>!Ring.entryError(s,f,o)).sort((a,b)=>b.circuit-a.circuit);
    for(const x of rivals(s)){
      if(asked.has(x.id)||resting.has(x.id)||!staysUntil(x,s.week))continue;
      const o=mine.find(o=>!eligibility(s,id,{...o,opponentId:x.id}));if(o&&wants(o,x))weigh(o,x.id);
    }
    const best=even(list)||tried.filter(x=>x.win>=QUICK.floor).sort((a,b)=>a.win-b.win)[0]||null;
    return {best,bad:!best&&list.length>0};
  }
  const fairest=(s,id)=>seek(s,id).best;
  // Whether there are opponents for them this week, but only bad matchups.
  const onlyBad=(s,id)=>readyWeek(s,id)<=s.week&&seek(s,id).bad;
  /* ---- Calling somebody out: a match against the one they have sworn to beat, on the first date open to both ----
     Returns {offer, error}. */
  function duel(s,id){
    const f=entry(s,id),v=Vow.open(f);if(!inSchool(s,id)||v?.kind!=='foe')return {error:'There is nobody to call out.'};
    const g=entry(s,v.id),both=b=>active(b)&&[b.fighterId,b.opponentId].includes(id)&&[b.fighterId,b.opponentId].includes(v.id),set=s.bookings.find(both);
    if(set)return {error:'They meet in week '+set.week+'.'};
    if(inSchool(s,v.id))return {error:'Fighters of one school never meet in the arena.'};
    const met=f.recent.find(r=>r[1]===v.id),from=met?met[0]+Vow.RULES.again:0;
    if(from>=s.week+RULES.horizon)return {error:g.name+' will not meet them again before week '+from+'.'};
    const open=s.offers.filter(o=>o.week>=from&&(o.opponentId===v.id||!s.offers.some(x=>x.week===o.week&&x.opponentId===v.id))&&!eligibility(s,id,{...o,opponentId:v.id}))
      .sort((a,b)=>a.week-b.week||(b.opponentId===v.id)-(a.opponentId===v.id)||(Ring.LEVELS[b.circuit]?b.circuit:0)-(Ring.LEVELS[a.circuit]?a.circuit:0));
    return open.length?{offer:open[0],error:''}:{error:'No date in the next '+RULES.horizon+' weeks suits them both.'};
  }
  function callOut(s,id){
    const {offer,error}=duel(s,id);if(error)throw Error(error);
    const first=offer.opponentId,foe=entry(s,id).vow.id;offer.opponentId=foe;
    const b=book(s,id,offer.id);if(first!==foe)b.swapped=first;return b;
  }
  // Books that match and returns the booking. swapped: whoever the event had asked before, for cancel to bring back.
  function bookFairest(s,id){
    if(!inSchool(s,id))throw Error('Choose a school fighter.');
    const {best,bad}=seek(s,id),{name}=entry(s,id);
    if(!best)throw Error(readyWeek(s,id)>s.week?name+' is still recovering.':bad?'Everybody '+name.split(' ')[0]+' could meet this week is a bad matchup, so nothing was booked. You can still choose somebody yourself.':name+' has nobody to meet this week.');
    return take(s,id,best);
  }
  function take(s,id,x){
    const foe=x.opponentId??x.offer.opponentId,offer=s.offers.find(o=>o.id===x.offer.id),first=offer.opponentId;offer.opponentId=foe;
    const b=book(s,id,offer.id);if(first!==foe)b.swapped=first;return b;
  }
  /* A fair match for everybody who is free, except those with something bigger to lose. There are not enough places for
     all of them every week, so whoever has waited longest chooses first, and of two who waited alike the weaker one.
     Returns {made: the bookings, saved: those with something bigger ahead, over: those nobody was left for, bad: those
     who could only have met somebody who has their number}. */
  function bookAll(s){
    const last=f=>Math.max(f.recent[0]?.[0]??-Infinity,f.moves.filter(m=>m.type==='joined').pop()?.week??-Infinity),out={made:[],saved:[],over:[],bad:[]};
    for(const f of [...roster(s)].sort((a,b)=>last(a)-last(b)||E.overall(a)-E.overall(b))){
      if(readyWeek(s,f.id)>s.week||due(s).some(b=>[b.fighterId,b.opponentId].includes(f.id)))continue;
      if(atStake(s,f.id).length){out.saved.push(f);continue;}
      const {best,bad}=seek(s,f.id);
      if(best)out.made.push(take(s,f.id,best));else out[bad?'bad':'over'].push(f);
    }
    return out;
  }
  // The event of a called off match goes back to whoever it had asked, unless they are on that week's calendar elsewhere by now.
  function unswap(s,b){
    const offer=b.swapped&&s.offers.find(o=>o.id===b.id);
    if(offer&&!s.offers.some(o=>o.week===b.week&&o.opponentId===b.swapped))offer.opponentId=b.swapped;
  }
  /* Once a match has begun, its seed and every plan given are written on the booking (fight), so leaving halfway or
     loading the page again leads back to the same match; see catchUp in engine.js. word: only word of it has come. */
  function beginFight(s,id,plan,{seed=anySeed(),word=false}={}){
    const b=s.bookings.find(b=>b.id===id&&active(b));if(!b)throw Error('No pending booking.');
    b.fight={seed,round:1,plans:plan?{1:plan}:{},...(word?{word}:{})};return b.fight;
  }
  // A new round begins. plan is undefined when nobody was asked for one.
  function fightRound(b,round,plan){if(!b?.fight)return;b.fight.round=round;if(plan!==undefined)b.fight.plans[round]=plan;}
  const begunFight=s=>s.bookings.find(b=>active(b)&&b.week===s.week&&b.fight&&!b.fight.word);
  function cancel(s,id){
    const i=s.bookings.findIndex(b=>b.id===id&&active(b));if(i<0)throw Error('No pending booking.');
    if(s.bookings[i].fight)throw Error('This match has begun, so it has to be fought to the end.');
    if(s.bookings[i].cup)throw Error('A Cup match cannot be called off once the names are given.');
    if(s.bookings[i].title)return refuseTitle(s,s.bookings[i].title);
    if(s.bookings[i].tour)return withdraw(s,Tour.isOwn(s,s.bookings[i].opponentId)?s.bookings[i].opponentId:s.bookings[i].fighterId);
    const [b]=s.bookings.splice(i,1),f=entry(s,b.fighterId);unswap(s,b);
    if(b.unfit)f.readyWeek=b.unfit.ready;  // Back to the infirmary.
    if(b.challenge)backDown(s,f);
  }
  // Refusing a challenge, or calling it off after accepting.
  function backDown(s,f){Mood.shift(s,f,'backdown',-4);s.school.fans=clamp(s.school.fans-3,5,100);}
  /* ---- Title matches: titles.js has the rules. Here they become bookings. ---- */
  function acceptTitle(s,k){
    const t=s.titles[k].bout;if(!t||t.answer!=='asked')throw Error('There is no title match to accept.');
    t.answer='yes';const [me,other]=Belt.isOwn(s,t.a)?[t.a,t.b]:[t.b,t.a];
    const b={id:'t-'+k+'-'+t.week,week:t.week,...t.at,title:k,fighterId:me,opponentId:other,status:'booked'};s.bookings.push(b);clearWay(s,b);return b;
  }
  // Turns a title match down. Returns what happened.
  function refuseTitle(s,k){
    if(!s.titles[k]?.bout)throw Error('There is no title match to turn down.');
    const f=entry(s,Belt.refuser(s,k));if(inSchool(s,f.id)&&Vow.open(f)?.kind==='title')W.hurtVow(s,f);
    const lines=Belt.refuse(s,k,Belt.refuser(s,k));W.tell(s,lines);syncTitles(s);fillOffers(s);return lines.map(x=>x.text).join(' ');
  }
  // A title match comes before anything else its fighters have that week.
  function clearWay(s,b){
    for(const x of s.bookings.filter(x=>x!==b&&active(x)&&!x.title&&!x.tour&&x.week===b.week&&[x.fighterId,x.opponentId].some(id=>id===b.fighterId||id===b.opponentId))){
      s.bookings.splice(s.bookings.indexOf(x),1);W.news(s,entry(s,x.fighterId).name+' against '+entry(s,x.opponentId).name+' is called off: a '+(b.title?'title':'tournament')+' match comes first.',[x.fighterId,x.opponentId],true);
    }
  }
  // Brings bookings back in step after people leave, join or retire, or a title match moves.
  function syncTitles(s){
    W.tell(s,Belt.tidy(s));
    s.bookings=s.bookings.filter(b=>{
      if(!b.title||!active(b))return true;
      const t=s.titles[b.title].bout,same=t&&t.answer==='yes'&&[t.a,t.b].includes(b.fighterId)&&[t.a,t.b].includes(b.opponentId)&&Belt.isOwn(s,b.fighterId);
      if(same)b.week=t.week;return same;
    });
    for(const k of Belt.KEYS){const t=s.titles[k].bout;if(t?.answer==='yes'&&!s.bookings.some(b=>b.title===k&&active(b)))t.answer='asked';}
    for(const b of s.bookings.filter(b=>b.title&&active(b)))clearWay(s,b);
    syncTours(s);syncCup(s);
  }
  /* ---- Tournament matches: tournaments.js has the rules. ---- */
  // Every tournament match of the player's fighters is on the calendar as soon as it is known.
  function syncTours(s){
    W.tell(s,Tour.tidy(s));
    const open=Tour.open(s),fits=(b,x)=>x.key===b.tour&&x.round===b.round&&[x.bout.a,x.bout.b].includes(b.fighterId)&&[x.bout.a,x.bout.b].includes(b.opponentId);
    s.bookings=s.bookings.filter(b=>!b.tour||!active(b)||Tour.isOwn(s,b.fighterId)&&open.some(x=>fits(b,x)));
    for(const x of open){
      const {a,b}=x.bout;if(!Tour.isOwn(s,a)&&!Tour.isOwn(s,b)||s.bookings.some(k=>k.tour&&active(k)&&fits(k,x)))continue;
      const [me,other]=Tour.isOwn(s,a)?[a,b]:[b,a],k={id:'c-'+x.key+'-'+x.week+'-'+me,week:x.week,...Tour.at(s,x.t,x.round),tour:x.key,round:x.round,fighterId:me,opponentId:other,status:'booked'};
      s.bookings.push(k);clearWay(s,k);
    }
  }
  // Takes one of the player's fighters out of a tournament. Returns what happened.
  function withdraw(s,id){
    if(!inSchool(s,id))throw Error('Choose a school fighter.');
    if(Vow.open(entry(s,id))?.kind==='crown')W.hurtVow(s,entry(s,id));
    const lines=Tour.withdraw(s,id);W.tell(s,lines);syncTours(s);fillOffers(s);return lines.map(x=>x.text).join(' ');
  }
  /* ---- The Schools Cup: cup.js has the rules. ---- */
  // The next match of the player's tie is on the calendar once both fighters are named, one at a time.
  function syncCup(s){
    W.tell(s,Cup.tidy(s,()=>W.random(s)));cupPurse(s);
    const x=Cup.own(s),pair=x&&x.week===s.week?Cup.nextPair(x.tie):null,place=pair&&x.tie.bouts.length;
    s.bookings=s.bookings.filter(b=>!b.cup||!active(b)||pair&&b.week===s.week&&b.place===place&&pair.includes(b.fighterId)&&pair.includes(b.opponentId));
    if(!pair||s.bookings.some(b=>b.cup&&active(b)))return;
    const me=Cup.side(s,x.tie);
    s.bookings.push({id:'k-'+s.week+'-'+place,week:s.week,...Cup.at(s,x.round,x.tie),cup:true,round:x.round,place,fighterId:pair[me],opponentId:pair[1-me],status:'booked'});
  }
  // What the player's school has earned since last asked, in dn.
  function cupPurse(s){const n=s.cup.owed||0;delete s.cup.owed;return n?M.pay(s,'prizes',n):0;}
  // The tie that waits for the player this week, or null: {tie, round, week}.
  const cupTie=s=>{const x=Cup.own(s);return x&&x.week===s.week?x:null;};
  // Names somebody: for the seal, to present, or to answer. See asked in cup.js.
  function cupChoose(s,id){W.tell(s,Cup.choose(s,id,()=>W.random(s)));syncCup(s);fillOffers(s);}
  /* Unfinished business. A school that was in a vote for the last place against the player's asks for a match in week 4 of
     the next year: one of its fighters takes the place of an opponent who was asked for one of the coming weeks. */
  function confront(s){
    if(P.weekOfYear(s.week)!==4)return;
    const d=Race.disputes(s,x=>x.year===P.yearOf(s.week)-1&&[x.to,x.out].includes(s.school.id))[0],them=d&&W.school(s,d.to===s.school.id?d.out:d.to);if(!them)return;
    const mine=roster(s),keen=rivals(s).filter(f=>f.schoolId===them.id&&!s.offers.some(o=>o.opponentId===f.id)&&!s.bookings.some(b=>active(b)&&b.opponentId===f.id)).sort((a,b)=>E.overall(b)-E.overall(a));let best=null;
    for(const o of s.offers)if(o.week<=s.week+4&&!s.bookings.some(b=>b.id===o.id))for(const x of keen)if(Ring.open(x,o.circuit)&&x.readyWeek<=o.week)for(const f of mine)if(!eligibility(s,f.id,{...o,opponentId:x.id})){
      const gap=Math.abs(E.overall(f)-E.overall(x))-E.overall(f)*.1;if(!best||gap<best.gap)best={gap,o,x,f};
    }
    if(best){best.o.opponentId=best.x.id;best.o.seat=d.year;}
    W.news(s,'Unfinished business: '+(d.out===s.school.id?them.name+' took the last place in the Cup from your school.':them.name+' has not forgiven your school for the last place in the Cup.')+(best?' '+best.x.name+' asks for a match against '+best.f.name+' in week '+best.o.week+'.':''),best?[best.x.id]:[],true);
  }
  function declineCup(s){const lines=Cup.decline(s);W.tell(s,lines);fillOffers(s);return lines.map(x=>x.text).join(' ');}
  // Fights what is left of the player's tie at once, with the names that look best.
  function finishTie(s){
    if(!cupTie(s))throw Error('There is no Cup tie this week.');
    for(let x;syncCup(s),x=cupTie(s);){
      if(Cup.asked(s)){cupChoose(s,Cup.choices(s,x.tie,Cup.side(s,x.tie))[0]);continue;}
      const b=due(s).find(b=>b.cup);if(!b)break;
      complete(s,b.id,E.run(E.createMatch(...matchup(s,b.id),()=>W.random(s),Ring.editor(b).taste)));
    }
  }

  // A tournament or Cup match goes ahead even if somebody has not recovered: they begin it tired.
  const tired=(s,b,id)=>!!(b.tour||b.cup)&&readyWeek(s,id)>b.week;

  /* ---- The supper: supper.js has the rules ---- */
  const shareCup=(s,id)=>Supper.share(s,entry(s,id));
  const makePeace=(s,id)=>Supper.peace(s,entry(s,id));

  /* ---- Statues, last matches and the Hall of Fame: fame.js has the rules ---- */
  const lastMatch=(s,id,foeId)=>Fame.lastMatch(s,id,foeId,()=>W.random(s));
  const voteStones=(s,mine)=>Fame.vote(s,mine);
  const raiseStatue=(s,choice)=>Fame.raise(s,choice);

  /* ---- Dilemmas: dilemmas.js has the kinds ---- */
  const calendar={eligibility,book,backDown,join,full:s=>!!fullError(s),playing:(s,id)=>Tour.entrants(s).has(id),tidy(s){syncTitles(s);fillOffers(s);}}; // For the choices of dilemmas.js and gamble.js.
  const dilemma=s=>D.current(s,calendar);
  const decide=(s,index)=>D.answer(s,index,calendar);
  function due(s){return s.bookings.filter(b=>active(b)&&b.week===s.week);}
  /* ---- From one week to the next ----
     Next week does both halves at once. At the end of a year the player stops in between, with closeYear: the matches
     are over, the laurels are given and s.feast is there until advance opens the new year. Contracts can still be
     renewed. feast: {step, lapsed, talks: whether any contract was ending}. */
  const yearEnds=s=>P.weekOfYear(s.week)===P.YEAR_WEEKS;
  function closeYear(s){
    if(!yearEnds(s)||s.feast)throw Error('The year is not over yet.');
    endWeek(s);
  }
  function advance(s){
    if(s.fair)throw Error('Finish free agency first.');
    if(!s.feast)endWeek(s);
    startWeek(s);while(s.fair)nextRound(s);return s.week;
  }
  /* ---- Free agency as a year begins ----
     openYear opens the new year and stops at the first of a few rounds. Rival schools make their offers, the player
     signs whom they like, and nextRound settles what is left. s.fair is there until the last round is over:
     {round, signed: who went to a rival since the round before, as [id, school id], gone: ids who left the player's school}. */
  function openYear(s){
    if(!s.feast)throw Error('The year is not over yet.');
    const before=roster(s).map(f=>f.id);startWeek(s);s.fair.gone=before.filter(id=>!inSchool(s,id));
  }
  function nextRound(s){
    if(!s.fair)throw Error('Free agency is over.');
    s.fair.signed=W.settleBids(s);
    if(s.fair.round<W.RULES.fair.rounds){s.fair.round++;W.fairOffers(s);return;}
    delete s.fair;fill(s);fillOffers(s);
  }
  // Nobody has to manage an empty school.
  const fill=s=>{W.fillFloor(s);for(const f of roster(s))f.scouted=true;};
  // Next year's sums. Once the matches are over, what the season does to the school's reputation counts too, and so they are exact.
  const yearAhead=(s,change)=>M.yearAhead(s,{...(s.feast&&yearEnds(s)?{reputation:W.names(s,P.yearOf(s.week))[s.school.id]?.reputation??s.school.reputation}:{}),...change});
  function endWeek(s){
    if(due(s).length)throw Error('Complete or cancel this week’s matches first.');
    if(cupTie(s))finishTie(s);
    // Finished bookings are kept in the match history, so the calendar only needs recent ones.
    s.bookings=s.bookings.filter(b=>b.status!=='completed'||b.week>=s.week);
    // No answer to a title match means yes.
    for(const k of Belt.asked(s))acceptTitle(s,k);
    const lapsed=D.lapse(s,calendar);
    closeWeek(s);s.digest=W.finish(s);cupPurse(s);
    if(yearEnds(s))Fame.nominate(s);
    standings(s);
    s.feast={step:0,lapsed,talks:yearEnds(s)&&talks(s).length>0};
  }
  // How many stars every school has today. turn: a new year begins, with the wage limits that go with them.
  function standings(s,turn=false){
    const all=History.ratings(s);
    for(const h of [s.school,...Object.values(s.schools)]){h.now=all[h.id].stars;if(turn||h.stars===undefined)h.stars=h.stars===undefined?h.now:M.starsNext(h);}
  }
  function startWeek(s){
    const told=[],{lapsed}=s.feast,honoured=Fame.close(s);delete s.feast;
    if(yearEnds(s)){
      const was=M.limit(s);standings(s,true);
      const now=M.limit(s);if(now!==was)told.push('Your school begins the year with '+s.school.stars+' star'+(s.school.stars===1?'':'s')+'. Its wage limit '+(now>was?'rises':'falls')+' from '+was+' to '+now+' dn a week.');
    }
    W.begin(s);cupPurse(s);if(P.weekOfYear(s.week)===1)s.fair={round:1,signed:[],gone:[]};
    openWeek(s);syncTitles(s);
    if(!s.chase||P.weekOfYear(s.week)===1){
      told.push(...House.chase(s));
      for(const h of House.chasers(s)){const x=W.strengthen(s,h);if(x)W.news(s,x.text,x.ids,House.hunted(s));}
      if(P.weekOfYear(s.week)===1)W.hope(s);
    }
    for(const x of honoured)W.news(s,x.text,x.ids,x.own);
    for(const line of told)W.news(s,line,[],true);
    for(const line of Starts.week(s))W.news(s,line,[],true);
    if(lapsed)W.news(s,lapsed,[],true);
    // A later booking can become incompatible with recovery after an earlier match.
    for(const b of due(s))if(!b.tour&&!b.cup&&(readyWeek(s,b.fighterId)>s.week||readyWeek(s,b.opponentId)>s.week))b.status='missed';
    for(const f of roster(s))for(const line of Mood.week(s,f))W.news(s,line,[f.id],true);
    oaths(s);
    if(Supper.isNight(s))for(const x of Supper.gather(s))W.news(s,x.text,x.ids,true);
    Follow.week(s);summon(s);Gamble.week(s,calendar);Gate.week(s,calendar);fillOffers(s);confront(s);D.pose(s,calendar);
    if(s.fair)W.fairOffers(s);
  }
  // Wages, patrons and building are settled for the week that is ending.
  function closeWeek(s){
    const home=s.school,wages=M.wages(s,home.id),fought=s.history[0]?.week===s.week;
    M.pay(s,'patrons',M.patronage(s));
    const first=!s.school.over?.paid,short=M.payOver(s);
    if(s.school.over?.paid&&first)W.news(s,'Your school pays more than the wage limit. This year it costs '+M.overRate(s)+' dn a week for each dn over, from the treasury.',[],true);
    if(short)W.news(s,'The treasury could not pay the whole fee for going over the wage limit. '+short.toLocaleString('en-US')+' dn came out of your budget.',[],true);
    if(wages)M.pay(s,'wages',-wages);
    // Strong feelings cool with time, and a school that does not compete is forgotten.
    home.fans=clamp(home.fans+((50+House.warmth(home))/2-home.fans)*.02-(fought?0:1.5),5,100);
    if(s.week%M.RULES.reportEvery===0)home.reports=Math.min(M.RULES.reportsMax,home.reports+1);
  }
  function openWeek(s){
    s.books.lastWeek=s.books.week;s.books.week={};
    if(P.weekOfYear(s.week)===1){
      for(const f of roster(s))if(f.contract.then?.from===P.yearOf(s.week))W.news(s,f.name+' now earns full pay: '+f.contract.then.wage+' dn a week, as agreed.',[f.id],true);
      const budget=M.newYear(s),kept=s.books.year.carried||0;
      W.news(s,'The school grants you a budget of '+budget.toLocaleString('en-US')+' dn for year '+P.yearOf(s.week)+(kept>0?', on top of '+kept.toLocaleString('en-US')+' kept from last year':'')+'.',[],true);
    }
    if(s.school.money<-M.RULES.debtLimit){
      // Nobody is stuck in debt: a patron clears it, but the best-paid fighter leaves with them.
      const f=roster(s).sort((a,b)=>b.contract.wage-a.contract.wage)[0],leaves=roster(s).length>W.RULES.playerFloor;
      M.pay(s,'relief',-s.school.money);s.school.fans=Math.max(5,s.school.fans-15);
      if(leaves){dropBookings(s,f.id);W.leave(s,f);}
      W.news(s,'A patron settles your school’s debts.'+(leaves?' In return, '+f.name+' leaves for the open market.':'')+' Supporters are unhappy.',leaves?[f.id]:[],true);
    }
    if(!s.fair)fill(s);
  }
  function matchup(s,id){
    const b=s.bookings.find(b=>b.id===id&&active(b));
    if(!b||b.week!==s.week||!b.tour&&!b.cup&&(readyWeek(s,b.fighterId)>s.week||readyWeek(s,b.opponentId)>s.week))throw Error('This match is not available now.');
    return corners(s,b);
  }
  // Both fighters as they will begin a booked match.
  function corners(s,b){
    const side=id=>{const f=fighter(s,id),start=P.starts(f,b.week,tired(s,b,id)?W.RULES.tired:null);return {...f,...(start?{start}:{})};};
    const {mine,theirs}=helpers(s,b);
    return [{...side(b.fighterId),spar:mine?.[1]||0,...(b.unfit?{start:D.UNFIT}:{})},{...side(b.opponentId),spar:theirs?.[1]||0,...(Gate.paidOff(entry(s,b.fighterId))?{start:Gate.paidOff(entry(s,b.fighterId))}:{})}];
  }
  /* ---- Sparring partners ----
     Before a title match or the final of a tournament, one teammate can play the opponent: booking.spar is their id. Only how
     alike the two fight counts. It costs the partner the week, and teaches them a little. */
  const SPARRING={xp:12};
  const bigMatch=b=>!!b.title||!!b.tour&&b.round===2;
  const alike=(s,id,foe)=>E.Styles.alike(E.prepared(entry(s,id)),E.prepared(entry(s,foe)));
  // Why somebody cannot help with a match, or ''.
  function sparError(s,b,id){
    if(!inSchool(s,id)||id===b.fighterId||id===b.opponentId)return 'Not in your school.';
    if(s.bookings.some(x=>x.week===b.week&&x.id!==b.id&&x.status!=='cancelled'&&x.status!=='missed'&&[x.fighterId,x.opponentId].includes(id)))return 'Has a match of their own that week.';
    if(s.bookings.some(x=>x!==b&&x.week===b.week&&active(x)&&x.spar===id))return 'Already helps somebody else that week.';
    return readyWeek(s,id)>b.week?'Still resting then.':'';
  }
  const partner=(s,b)=>bigMatch(b)&&b.spar&&!sparError(s,b,b.spar)?entry(s,b.spar):null;
  // Everybody who could, the most alike first: [fighter, how alike from 0 to 1, why not].
  const sparring=(s,b)=>roster(s).filter(f=>f.id!==b.fighterId&&f.id!==b.opponentId).map(f=>[f,alike(s,f.id,b.opponentId),sparError(s,b,f.id)]).sort((x,y)=>!!x[2]-!!y[2]||y[1]-x[1]);
  // Both partners for a match: [fighter, how alike] or null. A rival school sends whoever is most like the player's fighter.
  function helpers(s,b){const x=partner(s,b);return {mine:x&&[x,alike(s,x.id,b.opponentId)],theirs:bigMatch(b)?W.sparring(s,entry(s,b.opponentId),entry(s,b.fighterId)):null};}
  function spar(s,id,who){
    const b=s.bookings.find(b=>b.id===id&&active(b));if(!b||!bigMatch(b)||b.fight)throw Error('It is too late to prepare for this match.');
    if(!who){delete b.spar;return null;}
    const error=sparError(s,b,who);if(error)throw Error(error);
    b.spar=who;return entry(s,who);
  }
  // Level of a grudge, 0 to 3, for a booking. A public challenge raises it by one.
  // Bad blood between the two schools fills seats like one more level, but no fighter takes it to heart.
  const feud=(s,id)=>House.feud(s,s.school,W.school(s,entry(s,id).schoolId));
  const renown=(s,f)=>Renown.about(f,W.school(s,f.schoolId)?.region);
  const crowdHeat=(s,b)=>Math.min(3,grudge(s,b)+(feud(s,b.opponentId)?1:0));
  const grudge=(s,b)=>Math.min(3,P.grudge(entry(s,b.fighterId),b.opponentId)+(b.challenge?1:0));
  /* ---- Where the player is ----
     There is time to be at two matches a week; messengers tell about the others. A Cup tie is one journey, however many
     matches it has. s.trips: {week, to: keys of the matches}, there once the player has gone anywhere. */
  const TRIPS=2,tripKey=b=>b.cup?'cup':b.id;
  const trips=s=>s.trips?.week===s.week?s.trips.to:[];
  const tripsLeft=s=>TRIPS-trips(s).length;
  const wasThere=(s,b)=>trips(s).includes(tripKey(b));
  const canGo=(s,b)=>wasThere(s,b)||tripsLeft(s)>0;
  function travel(s,b){
    if(wasThere(s,b))return;
    if(!tripsLeft(s))throw Error('You have been at '+TRIPS+' matches this week already.');
    s.trips={week:s.week,to:[...trips(s),tripKey(b)]};
  }
  function complete(s,id,match){
    const b=s.bookings.find(b=>b.id===id&&active(b));
    if(!b||b.week!==s.week||!match.done||match.sides[0].fighter.id!==b.fighterId||match.sides[1].fighter.id!==b.opponentId)throw Error('Match is not valid or was already recorded.');
    const helper=partner(s,b);if(helper)helper.xp+=SPARRING.xp;
    const own=entry(s,b.fighterId),heat=grudge(s,b),seats=crowdHeat(s,b),mood=s.school.fans,foe=entry(s,b.opponentId).schoolId,was=Ring.reached(own),met=[...own.met[b.opponentId]||[0,0,0]],sworn=own.vow,shelf=[...own.keeps],dared=own.turn?.[0]==='slump'&&own.turn[2]==='risk',turn=own.turn?.[0]||null,tooStrong=!b.title&&!b.tour&&!b.cup&&!b.challenge&&E.overall(entry(s,b.opponentId))-E.overall(own)>=Vow.RULES.stronger;
    const rival=entry(s,b.opponentId),before={rating:rival.rating,popularity:rival.popularity},could=own.potential,fought=Manner.code(own),knew=!!own.ways?.seen,result=match.winner===null?'draw':match.winner===0?'win':'loss',pay=Ring.prize(b,rival,result,own),gap=E.overall(rival)-E.overall(own),outcome=W.settle(s,match,b),earned=Ring.xp(b,outcome,gap,match),lesson=Ring.lesson(b,gap,outcome,match);
    // The prize is the one shown on the calendar, from before the result moved the rankings.
    const income=M.matchIncome(s,own,before,outcome,seats,pay,Ring.level(b).crowd*Ring.worth(b,rival,own)*renown(s,own).seats*renown(s,rival).seats);
    [[own,outcome],[rival,P.inverse(outcome)]].forEach(([f,result])=>{f.popularity=Math.min(100,f.popularity+heat+Ring.fame(b,result));});
    if(outcome==='win'){
      s.school.fans=clamp(mood+(s.school.fans-mood+House.cheer(s.school,own))*House.thaw(s.school),5,100);
      if(s.start&&foe&&foe===s.start.foe)s.start.beaten=(s.start.beaten||0)+1;
    }
    const promoted=b.qualifier?qualify(s,own,b,outcome==='win'):null,fell=was>Ring.reached(own);Ring.review(s,[rival]);
    const called=b.called?answered(s,own,b,outcome):null,title=b.title?titleResult(s,b,match):null,both=inSchool(s,rival.id);
    Mood.afterMatch(s,own,outcome,heat);if(wasThere(s,b))Mood.shift(s,own,'there',Mood.RULES.there);if(both)Mood.afterMatch(s,rival,P.inverse(outcome),heat);
    if(title&&match.winner!==null){const w=[own,rival][match.winner];if(inSchool(s,w.id))Mood.shift(s,w,'title',Mood.RULES.title);}
    const tour=b.tour?tourResult(s,b,match):null;
    if(tour?.won&&inSchool(s,tour.winner)){income.purse=M.pay(s,'prizes',Tour.kind(b.tour).purse);Mood.shift(s,entry(s,tour.winner),'title',Mood.RULES.title);}
    const cup=b.cup?cupResult(s,b,match):null;
    if(cup?.purse)income.purse=cup.purse;
    if(b.unfit){own.readyWeek++;income.patron=M.pay(s,'choices',b.unfit.fee);}
    // Whoever will not be stopped minds a match nobody should have made, however it ended.
    if(tooStrong&&Vow.open(own)?.kind==='unbowed')W.hurtVow(s,own);
    const vow=W.vow(s,own);W.vow(s,rival);
    const honour=title&&match.winner===0||tour?.won&&tour.winner===own.id;
    if(Gamble.afterMatch(s,b,own,rival,outcome,honour)&&!D.current(s,calendar))s.dilemmas.now={kind:'gamble',week:s.week};
    const way=[Gate.afterMatch(s,own,outcome,income,honour),both?Gate.afterMatch(s,rival,P.inverse(outcome),{},title&&match.winner===1||tour?.won&&tour.winner===rival.id):null].filter(Boolean).join(' ');
    const marks=W.mark(s,own);W.mark(s,rival);
    remember(s,b,own,{outcome,honour,early:E.isEarly(match.method),risk:dared&&own.turn?.[0]!=='slump'});
    const now=P.grudge(own,rival.id),grew=now>P.grudge({met:{[rival.id]:met}},rival.id)?now:0;
    if(grew>1)W.news(s,own.name+' and '+rival.name+' are now '+P.GRUDGES[grew].toLowerCase()+'.',[own.id,rival.id],true);
    [own,rival].forEach((f,i)=>{if(inSchool(s,f.id))tallyMoves(f,match.sides[i].stats.techniques);});
    b.status='completed';b.outcome=outcome;delete b.fight;if(b.tour)syncTours(s);if(b.cup)syncCup(s);
    const row={id:b.id,week:s.week,venue:b.venue,circuit:b.circuit,region:b.region,...(b.title?{title:b.title,champion:title.champion,changed:title.changed}:{}),...(b.tour?{tour:b.tour,round:b.round,through:tour.winner,how:tour.how}:{}),...(b.cup?{cup:true,round:b.round,place:b.place}:{}),...(b.qualifier?{qualifier:true}:{}),fighterId:b.fighterId,opponentId:b.opponentId,fighter:match.sides[0].fighter.name,opponent:match.sides[1].fighter.name,outcome,...E.summary(match),turns:match.turn,stats:match.sides.map(x=>({...x.stats,condition:x.condition,stamina:x.stamina}))};
    s.history.unshift(row);
    if(s.history[RULES.detailedHistory])trim(s.history[RULES.detailedHistory]);
    const turned=own.turn?.[0]||null;
    return {helper:helper&&{id:helper.id,name:helper.name,like:match.sides[0].fighter.spar||0,xp:SPARRING.xp},way,called,turned:turned!==turn?turned||(turn==='slump'?'back':null):null,outcome,earned,lesson:{part:lesson,gap},row,income,heat,seats,grew,style:Manner.code(own)!==fought?Manner.code(own):null,learned:!knew&&!!own.ways?.seen,moved:own.potential-could,promoted,fell,title,tour,cup,marks,keeps:own.keeps.filter(m=>!shelf.includes(m)),vow:sworn&&(vow==='kept'||vow==='broken')?vow:null,trained:[own,...(both?[rival]:[])].filter(f=>f.auto).map(f=>autoTrain(s,f.id)).filter(Boolean).join(' ')};
  }
  // What the fighter will remember about this match, and about where the player was; see keepsakes.js.
  function remember(s,b,f,{outcome,honour,early,risk}){
    const there=wasThere(s,b),other=there?null:s.bookings.find(x=>x.week===s.week&&x!==b&&x.fighterId!==f.id&&wasThere(s,x)),near=other?entry(s,other.fighterId):null;
    // In the first weeks of a career almost everybody has a first match, and nobody can be at all of them.
    if(P.bouts(f)===1&&(there||s.week-(s.start?.week??0)>=Keep.RULES.settling))Keep.keep(s,f,there?'first':'alone',near);
    if(honour)Keep.keep(s,f,there?'crown':'unseen',near);
    if(there&&outcome==='loss'&&early)Keep.keep(s,f,'carried');
    if(!there&&outcome==='loss'&&(b.title||b.tour))Keep.keep(s,f,'fallen',near);
    if(risk&&outcome==='win')Keep.keep(s,f,'dared');
  }
  function titleResult(s,b,match){
    const winner=match.winner===null?null:match.sides[match.winner].fighter.id===s.titles[b.title].bout.a?'a':'b',r=Belt.decide(s,b.title,winner);
    W.tell(s,r.lines);return r;
  }
  function tourResult(s,b,match){
    const {bout}=Tour.open(s).find(x=>x.key===b.tour&&[x.bout.a,x.bout.b].includes(b.fighterId));
    const r=Tour.decide(s,b.tour,bout,match.winner===null?null:match.sides[match.winner].fighter.id);W.tell(s,r.lines);return r;
  }
  // One place of the player's tie. Returns the tie, whether it is over, and what it paid.
  function cupResult(s,b,match){
    const x=Cup.own(s),me=Cup.side(s,x.tie);
    W.tell(s,Cup.record(s,x,match.winner===null?null:match.winner===0?me:1-me,()=>W.random(s)));
    return {tie:x.tie,round:x.round,me,over:!!x.tie.winner,won:x.tie.winner===s.school.id,purse:cupPurse(s)};
  }
  /* ---- Moves: how often each has worked, and the one that carries a name ---- */
  // uses: {move: [tries, how many worked, how many had worked when it was mastered]}. Only for the player's fighters.
  function tallyMoves(f,used){
    f.uses??={};
    for(const [id,x] of Object.entries(used))if(E.technique(f,id)){const u=f.uses[id]??=[0,0];u[0]+=x.attempts;u[1]+=x.success;}
  }
  // How many more times a mastered move has to work before it can be a signature: 0 is ready, null is not possible.
  function toSignature(f,id){
    if(f.signature||E.level(f,E.technique(f,id))<3)return null;
    const [,worked=0,since=0]=f.uses?.[id]||[];return Math.max(0,RULES.signature-(worked-since));
  }
  const readyToSign=f=>f.uses?Object.keys(f.uses).find(id=>toSignature(f,id)===0)||null:null;
  function nameMove(s,id,move,name){
    const f=trainee(s,id),text=String(name||'').trim().replace(/\s+/g,' ');
    if(toSignature(f,move)!==0)throw Error('This move cannot be the signature yet.');
    if(!text)throw Error('Give the move a name.');
    if(text.length>RULES.signatureLength)throw Error('Keep the name to '+RULES.signatureLength+' letters.');
    f.signature={move,name:text};
    W.news(s,f.name+' has a signature: '+text+'.',[id],true);
    return f.name+'’s signature is '+text+'.';
  }

  /* ---- Training: development.js has the rules ---- */
  function trainee(s,id){
    if(!Object.hasOwn(s.fighters,id)||!inSchool(s,id))throw Error('Not a school fighter.');
    return entry(s,id);
  }
  // Runs fn on one fighter and returns a line about any technique learned or goal reached.
  function develop(s,id,fn){
    const f=trainee(s,id),stages=()=>Object.fromEntries(E.knownTechniques(f).map(t=>[t.id,E.level(f,t)])),before=stages(),goal=f.goal;
    fn(f);
    const risen=Object.entries(stages()).filter(([k,n])=>n>(before[k]||0));
    // A signature grows from what a move does after it is mastered.
    for(const [k,n] of risen)if(n===3&&f.uses?.[k])f.uses[k][2]=f.uses[k][1];
    const news=risen.map(([k,n])=>E.technique(f,k).name+' '+E.LEVELS[n].toLowerCase());
    if(goal&&T.goalMet(f)){f.goal=null;news.push('goal reached');}
    return news.length?f.name+': '+news.join(', ')+'.':'';
  }
  const train=(s,id,kind,key)=>develop(s,id,f=>P.train(f,kind,key));
  // Buys every step towards the goal that the fighter can afford now, in order.
  function spendOnGoal(f){
    for(let step;(step=T.nextStep(f))&&!P.quote(f,...step).error&&P.quote(f,...step).cost<=f.xp;)P.train(f,...step);
  }
  // Runs fn on one fighter and describes everything that improved.
  function session(s,id,fn){
    const f=trainee(s,id),was={...f.attrs,...f.skills};
    const news=develop(s,id,fn),now={...f.attrs,...f.skills};
    const raised=Object.keys(was).filter(k=>now[k]>was[k]).map(k=>(E.ATTRS[k]||E.DISCIPLINES[k])+' +'+(now[k]-was[k]));
    return [raised.length?f.name+': '+raised.join(', ')+'.':'',news].filter(Boolean).join(' ');
  }
  function trainGoal(s,id){
    if(!T.chosenGoal(trainee(s,id)))throw Error('Choose a goal first.');
    const text=session(s,id,spendOnGoal);if(!text)throw Error('Not enough XP for the next step yet.');
    return text;
  }
  // Every fighter with a goal, one after another.
  function trainAll(s){
    return roster(s).filter(T.chosenGoal).map(f=>session(s,f.id,spendOnGoal)).filter(Boolean).join(' ')||'Nobody has enough XP for the next step yet.';
  }
  function setGoal(s,id,key){
    const f=trainee(s,id);
    if(key===null){f.goal=null;return '';}
    const t=E.technique(f,key);if(!t||E.level(f,t)>=3)throw Error('Choose a technique this fighter can still improve.');
    f.goal=['technique',key,E.level(f,t)+1];
    return f.auto?autoTrain(s,id):'';
  }
  // Optional: the fighter spends XP as it comes, on the player's goal first and then as a rival trainer would.
  function autoTrain(s,id){
    const text=[];
    if(T.chosenGoal(entry(s,id)))text.push(session(s,id,spendOnGoal));
    // The goal is cleared once reached. One that potential has put out of reach is dropped.
    const f=entry(s,id);if(T.goalError(f))f.goal=null;
    if(!T.chosenGoal(f))text.push(session(s,id,x=>W.spend(s,x)));
    return text.filter(Boolean).join(' ');
  }
  function setAuto(s,id,on){
    const f=trainee(s,id);f.auto=!!on;
    if(!on){if(!T.chosenGoal(f))f.goal=null;f.plan=null;return '';}
    return autoTrain(s,id);
  }
  // Remembered per fighter, so the next match starts from it.
  function setBattlePlan(s,id,plan){
    if(!inSchool(s,id))throw Error('Not a school fighter.');
    const p=E.cleanPlan(plan);entry(s,id).battlePlan=E.hasPlan(p)?p:null;
  }
  // Plans the player kept, for any fighter. Used again only when the player asks.
  const KEPT=6,keptPlans=s=>s.plans||[],samePlan=(a,b)=>JSON.stringify(E.cleanPlan(a))===JSON.stringify(E.cleanPlan(b));
  function forgetPlan(s,plan){s.plans=keptPlans(s).filter(p=>!samePlan(p,plan));if(!s.plans.length)delete s.plans;}
  function keepPlan(s,plan){if(!E.hasPlan(E.cleanPlan(plan)))return;s.plans=[...keptPlans(s).filter(p=>!samePlan(p,plan)),E.cleanPlan(plan)].slice(-KEPT);}
  const upcoming=(s,id)=>s.bookings.filter(b=>active(b)&&[b.fighterId,b.opponentId].includes(id)).sort((a,b)=>a.week-b.week);
  return {CALL,answer,placesNow,field,callFrom,challenge,likely,onlyBad,SPARRING,helpers,bigMatch,partner,sparring,spar,restyle,keptPlans,keepPlan,forgetPlan,beginFight,fightRound,begunFight,today,fullError,follow,TRIPS,tripKey,tripsLeft,wasThere,canGo,travel,renown,cupChoose,shareCup,makePeace,lastMatch,voteStones,raiseStatue,TIRED:W.RULES.tired,FAIR:W.RULES.fair,SAVE,SAVE_V4,SAVE_V3,SAVE_V2,LEGACY,RULES,blank,begin,saved,nameError,freeTowns,NAME_LENGTH,toSignature,readyToSign,nameMove,fresh,load,open,pack,persist,backupDue,roster,rivals,retired,inSchool,addFighter,join,joinError,places,terms,sign,scout,scoutError,market,convinced,willing,talks,topSchool:W.topSchool,yearEnds,yearAhead,closeYear,openYear,nextRound,upgradeFacility,release,OATH,swear,releaseError,setFree,retire,formerMember,fighter,record,xp,readyWeek,popularity,offers,eligibility,called,qualifier,answerSummons,putOffSummons,sinceColosseum,tight,atStake,tired,withdraw,cupTie,declineCup,finishTie,acceptTitle,refuseTitle,book,fairest,bookFairest,bookAll,duel,callOut,cancel,grudge,dilemma,decide,due,advance,matchup,recovery:W.recovery,complete,feud,crowdHeat,HEAT:House.HEAT,train,setGoal,trainGoal,trainAll,setAuto,setBattlePlan,upcoming};
});
