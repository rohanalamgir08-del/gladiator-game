/* Persistent career rules, independent of DOM and browser storage. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world.js'),require('./development.js'));
  else root.Career=factory(root.Arena,root.People,root.World,root.Development);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,W,T){
  'use strict';
  const SAVE='bronze-banner-career-v4', SAVE_V3='bronze-banner-career-v3', SAVE_V2='bronze-banner-career-v2', LEGACY='bronze-banner-phase1-v1';
  const RULES={horizon:4,offersPerWeek:3,rosterMax:15,detailedHistory:60};
  const VENUES=['Sand Court','Ember Circle','Laurel Grounds'];
  const HOME={id:'ember',name:'School of the Ember',region:'Aurelia'};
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
  const retired=s=>everyone(s).filter(f=>f.status==='retired');

  /* ---- Saves ---- */
  // The starting eight and their school, before the wider world exists.
  function bare(week=1,seed=Math.floor(Math.random()*4294967296)|0){
    const s={version:4,week,seed,nextId:1,school:{...HOME,record:empty(),season:empty()},fighters:{},offers:[],bookings:[],history:[],digest:[],legacyImported:false};
    for(const f of E.ROSTER)s.fighters[f.id]=normalize({...f,birthWeek:birthWeek(f.id),schoolId:HOME.id,moves:[{week:1,type:'joined',schoolId:HOME.id}]});
    return s;
  }
  // A fixed, spread-out birthday for fighters who were created without one.
  const birthWeek=id=>[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))%9973,7)%P.YEAR_WEEKS+1;
  // A given seed always produces the same world.
  function fresh(seed){const s=W.generate(bare(1,seed));fillOffers(s);return s;}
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
    const per=RULES.offersPerWeek,first=(s.week-1)*per,count=RULES.horizon*per;
    s.offers=Array.from({length:count},(_,i)=>({id:(s.week+Math.floor(i/per))+'-'+i%per,week:s.week+Math.floor(i/per),opponentId:E.OPPONENTS[(first+i)%E.OPPONENTS.length].id,venue:VENUES[i%per]}));
    return s;
  }
  // Version 3 to version 4 (a living world around the career). Nothing the player had changes:
  // the world and its past are built around it, and the known opponents join rival schools.
  const RENAMED={Vespera:'Thessara',Nerath:'Vardania'};
  function upgradeV3(old){
    const {offerCursor,...rest}=old;
    const s={...bare(old.week),...rest,version:4,school:{...HOME,...old.school,season:empty()},fighters:{}};
    for(const [id,f] of Object.entries(old.fighters)){
      const a=s.fighters[id]=normalize({...f,birthWeek:birthWeek(id),region:RENAMED[f.region]||f.region});
      a.potential=Math.max(a.potential,E.overall(a)); // Potential now limits growth, so it can never be below what was already reached.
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
    fillOffers(s);return s;
  }
  const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  function check(ok){if(!ok)throw Error('Career save is not recognized.');}
  function load(storage){
    const raw=storage.getItem(SAVE);
    if(raw){
      const s=JSON.parse(raw);
      checkCareer(s,4);
      check(Number.isInteger(s.seed)&&isObject(s.schools)&&isObject(s.school.season)&&['regions','years','news','digest'].every(k=>Array.isArray(s[k])));
      check(everyone(s).every(f=>f.schoolId===null||W.school(s,f.schoolId)));
      return s;
    }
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
  // Checks shared by whole-fighter saves; also fills in missing fighter fields.
  function checkCareer(s,version){
    check(s?.version===version&&Number.isInteger(s.week)&&Number.isInteger(s.nextId)&&isObject(s.school)&&isObject(s.school.record)&&isObject(s.fighters)&&['offers','bookings','history'].every(k=>Array.isArray(s[k])));
    for(const [id,f] of Object.entries(s.fighters)){
      check(isObject(f)&&f.id===id&&Object.hasOwn(E.CLASSES,f.loadout)&&isObject(f.attrs));
      s.fighters[id]=normalize(f);
    }
    check([...s.offers.map(o=>o.opponentId),...s.bookings.flatMap(b=>[b.fighterId,b.opponentId])].every(id=>Object.hasOwn(s.fighters,id)));
  }
  const persist=(s,storage)=>storage.setItem(SAVE,JSON.stringify(s));

  /* ---- Joining and leaving ---- */
  // Put a new person into the world. They start unattached; use join to bring them into the school.
  function addFighter(s,spec){
    if(!spec.name?.trim())throw Error('A fighter needs a name.');
    if(!Object.hasOwn(E.CLASSES,spec.loadout))throw Error('Unknown class.');
    if(!Object.keys(E.ATTRS).every(k=>spec.attrs?.[k]>=0&&spec.attrs[k]<=99))throw Error('A fighter needs all seven attributes, from 0 to 99.');
    if(![...(spec.traits||[]),...(spec.hiddenTraits||[])].every(t=>Object.hasOwn(E.TRAITS,t)))throw Error('Unknown trait.');
    const id='f-'+s.nextId++;
    s.fighters[id]=normalize({readyWeek:s.week,birthWeek:birthWeek(id),...spec,id,schoolId:null,status:'active',moves:[]});
    fillOffers(s);return id;
  }
  function joinError(s,id){
    const f=entry(s,id);
    if(f.status!=='active')return 'This fighter has retired.';
    if(f.schoolId===s.school.id)return 'Already in your school.';
    if(f.schoolId)return 'This fighter belongs to another school.';
    if(f.retireWeek!==null)return 'This fighter is about to retire.';
    if(roster(s).length>=RULES.rosterMax)return 'Your school is full ('+RULES.rosterMax+' fighters).';
    return '';
  }
  // Pending matches are called off; finished ones and all history stay.
  function dropBookings(s,id){s.bookings=s.bookings.filter(b=>!(active(b)&&(b.fighterId===id||b.opponentId===id)));}
  function move(s,id,type,schoolId){entry(s,id).moves.push({week:s.week,type,schoolId});}
  function join(s,id){
    const error=joinError(s,id);if(error)throw Error(error);
    dropBookings(s,id);Object.assign(entry(s,id),{schoolId:s.school.id,plan:null,goal:null,auto:false});move(s,id,'joined',s.school.id);fillOffers(s);
  }
  function releaseError(s,id){
    if(!inSchool(s,id))return 'Not a school fighter.';
    return roster(s).length<2?'Your school needs at least one fighter.':'';
  }
  function release(s,id){
    const error=releaseError(s,id);if(error)throw Error(error);
    dropBookings(s,id);const f=entry(s,id);f.schoolId=null;f.contract=null;move(s,id,'left',s.school.id);fillOffers(s);
  }
  function retire(s,id){
    const f=entry(s,id);if(f.status!=='active')throw Error('This fighter has already retired.');
    dropBookings(s,id);W.retire(s,f);fillOffers(s);
  }
  const formerMember=(s,id)=>!inSchool(s,id)&&entry(s,id).moves.some(m=>m.type==='left'&&m.schoolId===s.school.id);

  /* ---- Calendar ---- */
  // Offers are stored, so a change in who is available never reshuffles matches already on the calendar.
  // Each week offers one opponent well below, one a little below and one level with a fighter of yours.
  const OFFER_STEPS=[-9,-4,1];
  const staysUntil=(f,week)=>f.retireWeek===null||f.retireWeek>week;
  function fillOffers(s){
    const pool=rivals(s),ratings=new Map(pool.map(f=>[f.id,E.overall(f)])),own=roster(s).map(E.overall),rng=()=>W.random(s);
    const old=new Map(s.offers.map(o=>[o.id,o])),booked=new Map(s.bookings.map(b=>[b.id,b])),next=[],weeks=[];
    for(let week=s.week;week<s.week+RULES.horizon;week++)weeks.push([week,Array.from({length:RULES.offersPerWeek},(_,slot)=>{
      const id=week+'-'+slot,b=booked.get(id),o=old.get(id);
      return b?b.opponentId:o&&ratings.has(o.opponentId)&&staysUntil(s.fighters[o.opponentId],week)?o.opponentId:null;
    })]);
    const taken=new Set(weeks.flatMap(([,kept])=>kept));
    for(const [week,kept] of weeks)for(let slot=0;slot<kept.length;slot++){
      if(!kept[slot]&&pool.length){
        const target=(own.length?own[Math.floor(rng()*own.length)]:60)+OFFER_STEPS[slot];
        let best=null,low=Infinity;
        for(const f of pool){
          if(kept.includes(f.id)||!staysUntil(f,week))continue;
          // Prefer fighters who are not already on the calendar and will be ready.
          const score=Math.abs(ratings.get(f.id)-target)+(taken.has(f.id)?200:0)+(f.readyWeek>week?100:0)+(f.region===s.school.region?0:2)+rng()*5;
          if(score<low){low=score;best=f.id;}
        }
        if(best){kept[slot]=best;taken.add(best);}
      }
      if(kept[slot])next.push({id:week+'-'+slot,week,opponentId:kept[slot],venue:VENUES[slot]});
    }
    s.offers=next;
  }
  const offers=s=>s.offers.map(o=>({...o,booking:s.bookings.find(b=>b.id===o.id)}));
  const active=b=>b.status==='booked';
  function eligibility(s,id,offer){
    if(!Object.hasOwn(s.fighters,id)||!inSchool(s,id))return 'Choose a school fighter.';
    if(!offer||offer.week<s.week||offer.week>=s.week+RULES.horizon||s.bookings.some(b=>b.id===offer.id))return 'Opportunity unavailable.';
    if(!staysUntil(entry(s,id),offer.week))return 'Fighter retires before then.';
    if(readyWeek(s,id)>offer.week)return 'Fighter recovering until week '+readyWeek(s,id)+'.';
    if(readyWeek(s,offer.opponentId)>offer.week)return 'Opponent recovering.';
    if(s.bookings.some(b=>b.week===offer.week&&b.status!=='cancelled'&&b.status!=='missed'&&[b.fighterId,b.opponentId].some(x=>x===id||x===offer.opponentId)))return 'Already has a match that week.';
    return '';
  }
  function book(s,id,offerId){
    const offer=offers(s).find(o=>o.id===offerId),error=eligibility(s,id,offer);if(error)throw Error(error);
    const b={id:offer.id,week:offer.week,venue:offer.venue,fighterId:id,opponentId:offer.opponentId,status:'booked'};s.bookings.push(b);return b;
  }
  function cancel(s,id){const i=s.bookings.findIndex(b=>b.id===id&&active(b));if(i<0)throw Error('No pending booking.');s.bookings.splice(i,1);}
  function due(s){return s.bookings.filter(b=>active(b)&&b.week===s.week);}
  function advance(s){
    if(due(s).length)throw Error('Complete or cancel this week’s matches first.');
    // Finished bookings are kept in the match history, so the calendar only needs recent ones.
    s.bookings=s.bookings.filter(b=>b.status!=='completed'||b.week>=s.week);
    s.digest=W.step(s);
    // A later booking can become incompatible with recovery after an earlier match.
    for(const b of due(s))if(readyWeek(s,b.fighterId)>s.week||readyWeek(s,b.opponentId)>s.week)b.status='missed';
    fillOffers(s);return s.week;
  }
  function matchup(s,id){
    const b=s.bookings.find(b=>b.id===id&&active(b));
    if(!b||b.week!==s.week||readyWeek(s,b.fighterId)>s.week||readyWeek(s,b.opponentId)>s.week)throw Error('This match is not available now.');
    return [fighter(s,b.fighterId),fighter(s,b.opponentId)];
  }
  function complete(s,id,match){
    const b=s.bookings.find(b=>b.id===id&&active(b));
    if(!b||b.week!==s.week||!match.done||match.sides[0].fighter.id!==b.fighterId||match.sides[1].fighter.id!==b.opponentId)throw Error('Match is not valid or was already recorded.');
    const outcome=W.settle(s,match),earned=P.XP[outcome];
    b.status='completed';b.outcome=outcome;
    const row={id:b.id,week:s.week,venue:b.venue,fighterId:b.fighterId,opponentId:b.opponentId,fighter:match.sides[0].fighter.name,opponent:match.sides[1].fighter.name,outcome,reason:match.reason,turns:match.turn,stats:match.sides.map(x=>({...x.stats,condition:x.condition,stamina:x.stamina}))};
    s.history.unshift(row);
    if(s.history[RULES.detailedHistory])delete s.history[RULES.detailedHistory].stats; // Older matches keep their result only.
    return {outcome,earned,row,trained:entry(s,b.fighterId).auto?autoTrain(s,b.fighterId):''};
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
    const news=Object.entries(stages()).filter(([k,n])=>n>(before[k]||0)).map(([k,n])=>E.technique(f,k).name+' '+E.LEVELS[n].toLowerCase());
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
    const t=E.technique(f,key);if(!t||t.foundation||E.level(f,t)>=3)throw Error('Choose a technique this fighter can still improve.');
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
  const upcoming=(s,id)=>s.bookings.filter(b=>active(b)&&b.fighterId===id).sort((a,b)=>a.week-b.week);
  return {SAVE,SAVE_V3,SAVE_V2,LEGACY,RULES,fresh,load,persist,roster,rivals,retired,inSchool,addFighter,join,joinError,release,releaseError,retire,formerMember,fighter,record,xp,readyWeek,popularity,offers,eligibility,book,cancel,due,advance,matchup,recovery:W.recovery,complete,train,setGoal,trainGoal,trainAll,setAuto,upcoming};
});
