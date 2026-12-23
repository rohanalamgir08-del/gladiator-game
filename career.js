/* Persistent career rules, independent of DOM and browser storage. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.Career=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const SAVE='bronze-banner-career-v3', SAVE_V2='bronze-banner-career-v2', LEGACY='bronze-banner-phase1-v1';
  const RULES={horizon:4,offersPerWeek:3,rosterMax:15};
  const VENUES=['Sand Court','Ember Circle','Laurel Grounds'];
  const HOME={id:'ember',name:'School of the Ember'};
  const empty=()=>({win:0,loss:0,draw:0});
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

  /* ---- Fighter records ----
     Every fighter in the world is one entry in save.fighters, keyed by a permanent id.
     Entries are never deleted: leaving or retiring only changes schoolId/status, so
     match history can always look a fighter up.
     schoolId null means unattached. contract and hiddenTraits are not used by any rule yet. */
  function normalize(f){
    const out={hiddenTraits:[],age:20,region:'Unknown',potential:0,popularity:0,schoolId:null,status:'active',contract:null,points:0,readyWeek:1,...f};
    out.attrs={...f.attrs};out.techniques={...f.techniques};out.traits=[...(f.traits||[])];out.hiddenTraits=[...out.hiddenTraits];
    out.record={...empty(),...f.record};out.moves=(f.moves||[]).map(m=>({...m}));
    // Fill disciplines the save does not know about, for new fighters and for ones added to the game later.
    const own=E.CLASSES[f.loadout].skills,base=(out.attrs.dexterity+out.attrs.iq)/2;
    out.skills={...Object.fromEntries([...E.UNIVERSAL,...own].map(k=>[k,clamp(Math.round(base+(own.includes(k)?3:-3)),0,99)])),...f.skills};
    return out;
  }
  const entry=(s,id)=>{const f=Object.hasOwn(s.fighters,id)?s.fighters[id]:null;if(!f)throw Error('Unknown fighter.');return f;};
  const fighter=(s,id)=>normalize(entry(s,id)); // A copy: changing it does not change the save.
  const record=(s,id)=>({...entry(s,id).record});
  const points=(s,id)=>entry(s,id).points;
  const readyWeek=(s,id)=>entry(s,id).readyWeek;
  const popularity=(s,id)=>entry(s,id).popularity;
  const everyone=s=>Object.values(s.fighters);
  const inSchool=(s,id)=>{const f=entry(s,id);return f.status==='active'&&f.schoolId===s.school.id;};
  const roster=s=>everyone(s).filter(f=>inSchool(s,f.id));
  const rivals=s=>everyone(s).filter(f=>f.status==='active'&&f.schoolId!==s.school.id);
  const retired=s=>everyone(s).filter(f=>f.status==='retired');

  /* ---- Saves ---- */
  function world(week=1){
    const s={version:3,week,nextId:1,school:{...HOME,record:empty()},fighters:{},offers:[],offerCursor:0,bookings:[],history:[],legacyImported:false};
    for(const f of E.ROSTER)s.fighters[f.id]=normalize({...f,schoolId:HOME.id,moves:[{week:1,type:'joined',schoolId:HOME.id}]});
    for(const f of E.OPPONENTS)s.fighters[f.id]=normalize(f);
    return s;
  }
  function fresh(){const s=world();fillOffers(s);return s;}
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
    const s=world(old.week);
    for(const f of everyone(s)){
      for(const [k,v] of Object.entries(old.upgrades[f.id]||{}))if(k in f.attrs)f.attrs[k]=clamp(f.attrs[k]+v,0,99);
      for(const [k,v] of Object.entries(old.skills[f.id]||{}))if(k in f.skills)f.skills[k]=clamp(f.skills[k]+v,0,99);
      Object.assign(f.techniques,old.techniques[f.id]);
      f.record={...empty(),...old.records[f.id]};
      f.points=old.training[f.id]||0;f.readyWeek=old.ready[f.id]||1;f.popularity=old.popularity[f.id]??f.popularity;
      if(f.schoolId)for(const k of Object.keys(s.school.record))s.school.record[k]+=f.record[k];
    }
    s.bookings=old.bookings.map(b=>({...b}));s.history=old.history.map(h=>({...h}));s.legacyImported=!!old.legacyImported;
    // Version 2 worked opponents out from the week number. Store that same calendar and carry on after it.
    const per=RULES.offersPerWeek,first=(s.week-1)*per,count=RULES.horizon*per;
    s.offers=Array.from({length:count},(_,i)=>({id:(s.week+Math.floor(i/per))+'-'+i%per,week:s.week+Math.floor(i/per),opponentId:E.OPPONENTS[(first+i)%E.OPPONENTS.length].id,venue:VENUES[i%per]}));
    s.offerCursor=(first+count)%E.OPPONENTS.length;
    return s;
  }
  const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  function check(ok){if(!ok)throw Error('Career save is not recognized.');}
  function load(storage){
    const raw=storage.getItem(SAVE);
    if(raw){
      const s=JSON.parse(raw);
      check(s?.version===3&&Number.isInteger(s.week)&&Number.isInteger(s.nextId)&&Number.isInteger(s.offerCursor)&&isObject(s.school)&&isObject(s.school.record)&&isObject(s.fighters)&&['offers','bookings','history'].every(k=>Array.isArray(s[k])));
      for(const [id,f] of Object.entries(s.fighters)){
        check(isObject(f)&&f.id===id&&Object.hasOwn(E.CLASSES,f.loadout)&&isObject(f.attrs));
        s.fighters[id]=normalize(f);
      }
      check([...s.offers.map(o=>o.opponentId),...s.bookings.flatMap(b=>[b.fighterId,b.opponentId])].every(id=>Object.hasOwn(s.fighters,id)));
      return s;
    }
    const v2=storage.getItem(SAVE_V2);
    if(v2){
      const s=JSON.parse(v2);
      check(s?.version===2&&Number.isInteger(s.week)&&Array.isArray(s.bookings)&&Array.isArray(s.history)&&['records','training','upgrades','skills','techniques','ready','popularity'].every(k=>isObject(s[k])));
      return upgradeV2(s);
    }
    const v1=storage.getItem(LEGACY);return v1?upgradeV2(upgradeV1(JSON.parse(v1))):fresh();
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
    s.fighters[id]=normalize({...spec,id,schoolId:null,status:'active',moves:[]});
    fillOffers(s);return id;
  }
  function joinError(s,id){
    const f=entry(s,id);
    if(f.status!=='active')return 'This fighter has retired.';
    if(f.schoolId===s.school.id)return 'Already in your school.';
    if(f.schoolId)return 'This fighter belongs to another school.';
    if(roster(s).length>=RULES.rosterMax)return 'Your school is full ('+RULES.rosterMax+' fighters).';
    return '';
  }
  // Pending matches are called off; finished ones and all history stay.
  function dropBookings(s,id){s.bookings=s.bookings.filter(b=>!(active(b)&&(b.fighterId===id||b.opponentId===id)));}
  function move(s,id,type,schoolId){entry(s,id).moves.push({week:s.week,type,schoolId});}
  function join(s,id){
    const error=joinError(s,id);if(error)throw Error(error);
    dropBookings(s,id);entry(s,id).schoolId=s.school.id;move(s,id,'joined',s.school.id);fillOffers(s);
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
    dropBookings(s,id);move(s,id,'retired',f.schoolId);f.status='retired';f.schoolId=null;f.contract=null;fillOffers(s);
  }
  const formerMember=(s,id)=>!inSchool(s,id)&&entry(s,id).moves.some(m=>m.type==='left'&&m.schoolId===s.school.id);

  /* ---- Calendar ---- */
  // Offers are stored, so a change in who is available never reshuffles matches already on the calendar.
  function fillOffers(s){
    const pool=rivals(s),old=new Map(s.offers.map(o=>[o.id,o])),booked=new Map(s.bookings.map(b=>[b.id,b])),next=[];
    for(let week=s.week;week<s.week+RULES.horizon;week++){
      const kept=Array.from({length:RULES.offersPerWeek},(_,slot)=>{
        const id=week+'-'+slot,b=booked.get(id),o=old.get(id);
        if(b)return b.opponentId;
        return o&&pool.some(f=>f.id===o.opponentId)?o.opponentId:null;
      });
      for(let slot=0;slot<kept.length;slot++){
        for(let tries=0;!kept[slot]&&tries<pool.length;tries++){
          const f=pool[s.offerCursor%pool.length];s.offerCursor=(s.offerCursor+1)%pool.length;
          if(!kept.includes(f.id))kept[slot]=f.id;
        }
        if(kept[slot])next.push({id:week+'-'+slot,week,opponentId:kept[slot],venue:VENUES[slot]});
      }
    }
    s.offers=next;
  }
  const offers=s=>s.offers.map(o=>({...o,booking:s.bookings.find(b=>b.id===o.id)}));
  const active=b=>b.status==='booked';
  function eligibility(s,id,offer){
    if(!Object.hasOwn(s.fighters,id)||!inSchool(s,id))return 'Choose a school fighter.';
    if(!offer||offer.week<s.week||offer.week>=s.week+RULES.horizon||s.bookings.some(b=>b.id===offer.id))return 'Opportunity unavailable.';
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
    s.week++;
    // A later booking can become incompatible with recovery after an earlier match.
    for(const b of due(s))if(readyWeek(s,b.fighterId)>s.week||readyWeek(s,b.opponentId)>s.week)b.status='missed';
    fillOffers(s);return s.week;
  }
  function matchup(s,id){
    const b=s.bookings.find(b=>b.id===id&&active(b));
    if(!b||b.week!==s.week||readyWeek(s,b.fighterId)>s.week||readyWeek(s,b.opponentId)>s.week)throw Error('This match is not available now.');
    return [fighter(s,b.fighterId),fighter(s,b.opponentId)];
  }
  function recovery(side){
    // Abstract sporting readiness: one to three weeks, not injury simulation.
    const workload=(100-side.condition)*.65+(100-side.stamina)*.35-side.fighter.attrs.endurance*.20;
    return workload>=55?3:workload>=25?2:1;
  }
  function complete(s,id,match){
    const b=s.bookings.find(b=>b.id===id&&active(b));
    if(!b||b.week!==s.week||!match.done||match.sides[0].fighter.id!==b.fighterId||match.sides[1].fighter.id!==b.opponentId)throw Error('Match is not valid or was already recorded.');
    const outcome=match.winner===null?'draw':match.winner===0?'win':'loss';
    const inverse=outcome==='win'?'loss':outcome==='loss'?'win':'draw';
    match.sides.forEach((side,i)=>{
      const f=entry(s,side.fighter.id), result=i?inverse:outcome;
      f.record[result]++;
      f.readyWeek=s.week+recovery(side);
      f.popularity=Math.min(100,f.popularity+(result==='win'?3:1)+(E.has(f,'showman')?2:0));
    });
    s.school.record[outcome]++;
    const earned=outcome==='win'?2:1;entry(s,b.fighterId).points+=earned;
    b.status='completed';b.outcome=outcome;
    const row={id:b.id,week:s.week,venue:b.venue,fighterId:b.fighterId,opponentId:b.opponentId,fighter:match.sides[0].fighter.name,opponent:match.sides[1].fighter.name,outcome,reason:match.reason,turns:match.turn,stats:match.sides.map(x=>({...x.stats,condition:x.condition,stamina:x.stamina}))};
    s.history.unshift(row);return {outcome,earned,row};
  }
  function train(s,id,kind,key){
    if(!Object.hasOwn(s.fighters,id)||!inSchool(s,id))throw Error('Not a school fighter.');
    const f=entry(s,id);let cost=1,inc=1,store;
    if(kind==='attribute'&&key in f.attrs&&f.attrs[key]<99)store=f.attrs;
    else if(kind==='skill'&&key in f.skills&&f.skills[key]<99){store=f.skills;inc=Math.min(99-f.skills[key],E.has(f,'prodigy')?2:1);}
    else if(kind==='technique'){
      const t=E.TECHNIQUES[f.loadout].find(t=>t.id===key),next=t&&E.nextTechnique(f,t);
      if(!next?.allowed)throw Error('Technique is locked or mastered.');
      cost=next.cost;store=f.techniques;inc=E.level(f,t)+1;
    }else throw Error('Training unavailable.');
    if(f.points<cost)throw Error('Not enough training points.');
    f.points-=cost;store[key]=kind==='technique'?inc:store[key]+inc;
  }
  const upcoming=(s,id)=>s.bookings.filter(b=>active(b)&&b.fighterId===id).sort((a,b)=>a.week-b.week);
  return {SAVE,SAVE_V2,LEGACY,RULES,fresh,load,persist,roster,rivals,retired,inSchool,addFighter,join,joinError,release,releaseError,retire,formerMember,fighter,record,points,readyWeek,popularity,offers,eligibility,book,cancel,due,advance,matchup,recovery,complete,train,upcoming};
});
