/* Persistent career rules, independent of DOM and browser storage. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.Career=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const SAVE='bronze-banner-career-v2', LEGACY='bronze-banner-phase1-v1';
  const RULES={horizon:4,offersPerWeek:3};
  const people=[...E.ROSTER,...E.OPPONENTS], byId=id=>people.find(f=>f.id===id);
  const empty=()=>({win:0,loss:0,draw:0});
  const record=(s,id)=>s.records[id]||empty();
  const points=(s,id)=>s.training[id]||0;
  const readyWeek=(s,id)=>s.ready[id]||1;
  const popularity=(s,id)=>s.popularity[id]??byId(id).popularity;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function fresh(){return {version:2,week:1,records:{},training:{},upgrades:{},skills:{},techniques:{},ready:{},popularity:{},bookings:[],history:[],legacyImported:false};}
  function migrate(old){
    const s=fresh();
    if(!old||old.version!==1)return s;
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
        s.records[b.id]=record(s,b.id);s.records[b.id][inverse]++;
      }
      return {id:'legacy-'+i,week:null,fighterId:a?.id,opponentId:b?.id,fighter:h.fighter,opponent:h.opponent,outcome:h.outcome,reason:h.reason};
    });
    s.legacyImported=true;return s;
  }
  function load(storage){
    const raw=storage.getItem(SAVE);
    if(raw){const s=JSON.parse(raw);if(s.version!==2||!Number.isInteger(s.week)||!Array.isArray(s.bookings)||!Array.isArray(s.history)||!['records','training','upgrades','skills','techniques','ready','popularity'].every(k=>s[k]&&typeof s[k]==='object'))throw Error('Career save is not recognized.');return s;}
    const old=storage.getItem(LEGACY);return old?migrate(JSON.parse(old)):fresh();
  }
  const persist=(s,storage)=>storage.setItem(SAVE,JSON.stringify(s));
  function fighter(s,id){
    const f=byId(id);if(!f)throw Error('Unknown fighter.');
    return {...f,attrs:Object.fromEntries(Object.entries(f.attrs).map(([k,v])=>[k,clamp(v+(s.upgrades[id]?.[k]||0),0,99)])),
      skills:Object.fromEntries(Object.entries(f.skills).map(([k,v])=>[k,clamp(v+(s.skills[id]?.[k]||0),0,99)])),
      techniques:{...f.techniques,...s.techniques[id]},popularity:popularity(s,id)};
  }
  function offers(s){
    const out=[];
    for(let week=s.week;week<s.week+RULES.horizon;week++)for(let slot=0;slot<RULES.offersPerWeek;slot++){
      const id=week+'-'+slot, opponent=E.OPPONENTS[((week-1)*RULES.offersPerWeek+slot)%E.OPPONENTS.length];
      const booked=s.bookings.find(b=>b.id===id);
      out.push({id,week,opponentId:opponent.id,venue:['Sand Court','Ember Circle','Laurel Grounds'][slot],booking:booked});
    }return out;
  }
  const active=b=>b.status==='booked';
  function eligibility(s,id,offer){
    if(!E.ROSTER.some(f=>f.id===id))return 'Choose a school fighter.';
    if(!offer||offer.week<s.week||offer.week>=s.week+RULES.horizon||s.bookings.some(b=>b.id===offer.id))return 'Opportunity unavailable.';
    if(readyWeek(s,id)>offer.week)return 'Fighter recovering until week '+readyWeek(s,id)+'.';
    if(readyWeek(s,offer.opponentId)>offer.week)return 'Opponent recovering.';
    if(s.bookings.some(b=>b.week===offer.week&&b.status!=='cancelled'&&b.status!=='missed'&&(b.fighterId===id||b.opponentId===offer.opponentId)))return 'Already has a match that week.';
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
    return s.week;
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
      const f=side.fighter, result=i?inverse:outcome;
      s.records[f.id]=record(s,f.id);s.records[f.id][result]++;
      s.ready[f.id]=s.week+recovery(side);
      s.popularity[f.id]=Math.min(100,popularity(s,f.id)+(result==='win'?3:1)+(E.has(f,'showman')?2:0));
    });
    const earned=outcome==='win'?2:1;s.training[b.fighterId]=points(s,b.fighterId)+earned;
    b.status='completed';b.outcome=outcome;
    const row={id:b.id,week:s.week,venue:b.venue,fighterId:b.fighterId,opponentId:b.opponentId,fighter:match.sides[0].fighter.name,opponent:match.sides[1].fighter.name,outcome,reason:match.reason,turns:match.turn,stats:match.sides.map(x=>({...x.stats,condition:x.condition,stamina:x.stamina}))};
    s.history.unshift(row);return {outcome,earned,row};
  }
  function train(s,id,kind,key){
    if(!E.ROSTER.some(f=>f.id===id))throw Error('Not a school fighter.');
    const f=fighter(s,id);let cost=1,inc=1,store;
    if(kind==='attribute'&&key in f.attrs&&f.attrs[key]<99)store=s.upgrades;
    else if(kind==='skill'&&key in f.skills&&f.skills[key]<99){store=s.skills;inc=Math.min(99-f.skills[key],E.has(f,'prodigy')?2:1);}
    else if(kind==='technique'){
      const t=E.TECHNIQUES[f.loadout].find(t=>t.id===key),next=t&&E.nextTechnique(f,t);
      if(!next?.allowed)throw Error('Technique is locked or mastered.');
      cost=next.cost;store=s.techniques;inc=E.level(f,t)+1;
    }else throw Error('Training unavailable.');
    if(points(s,id)<cost)throw Error('Not enough training points.');
    s.training[id]=points(s,id)-cost;store[id]??={};store[id][key]=kind==='technique'?inc:(store[id][key]||0)+inc;
  }
  const upcoming=(s,id)=>s.bookings.filter(b=>active(b)&&b.fighterId===id).sort((a,b)=>a.week-b.week);
  return {SAVE,LEGACY,RULES,fresh,migrate,load,persist,fighter,record,points,readyWeek,popularity,offers,eligibility,book,cancel,due,advance,matchup,recovery,complete,train,upcoming};
});
