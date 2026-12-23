/* Fighter rules shared by the player's school and every rival: records, training,
   growth, aging, results and retirement. Works on one fighter object at a time and
   knows nothing about saves, schools or the browser. Rates are provisional. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.People=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const YEAR_WEEKS=24, FIRST_YEAR=300; // Week 1 opens year 300. Earlier weeks are zero or negative.
  const DISCIPLINE_MARGIN=10;          // Disciplines can pass potential by this much; overall cannot.
  const RECENT=6, RIVALRY=3;
  const empty=()=>({win:0,loss:0,draw:0});
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const inverse=r=>r==='win'?'loss':r==='loss'?'win':'draw';
  const mod=(a,n)=>((a%n)+n)%n;
  const yearOf=week=>FIRST_YEAR+Math.floor((week-1)/YEAR_WEEKS);
  const weekOfYear=week=>mod(week-1,YEAR_WEEKS)+1;

  /* A fighter record. Fields beyond identity, attributes and techniques:
     schoolId     null means unattached; status is active or retired
     birthWeek    week of the year (1-24) when age goes up
     retireWeek   set when a fighter announces a last season
     seasons      one [year, wins, losses, draws, overall] per year with a match; a null
                  year holds results from before the world kept a calendar.
                  Their sum always equals record.
     recent       latest matches, newest first: [week, opponent id, result, method, round];
                  method and round are missing on matches from before rounds existed
     met          results against each opponent: {id: [wins, losses, draws]}
     streak       wins in a row now; bestStreak is the longest
     peak         highest overall reached
     plan, goal   what a fighter outside the player's school is training towards
     battlePlan   the last fight plan the player gave, reused for the next match; see PACES in engine.js
     contract     {wage per week, until: last year it covers}, or null when unattached
     hiddenTraits traits from HIDDEN, seen only once scouted
     scouted      the player knows this fighter's exact potential and hidden trait
     freeSince    week a fighter without a school came onto the market
     rating       ranking points; null only while an old save is being upgraded */
  // Kept apart from the match traits in engine.js: these shape a career, not a fight.
  const HIDDEN={
    loyal:{name:'Loyal',desc:'Asks for a fifth less to renew.'},
    ambitious:{name:'Ambitious',desc:'Asks for a fifth more to renew until your reputation is 60, and leaves a school that falls behind.'},
    restless:{name:'Restless',desc:'Renews for only one year at a time.'},
    late:{name:'Late Bloomer',desc:'Keeps improving about three years longer.'},
    hardy:{name:'Hardy',desc:'Never needs more than two weeks to recover.'}
  };
  function normalize(f){
    const out={hiddenTraits:[],age:20,region:'Unknown',potential:0,popularity:0,schoolId:null,status:'active',contract:null,points:0,rating:null,scouted:false,freeSince:null,readyWeek:1,birthWeek:1,retireWeek:null,streak:0,bestStreak:0,peak:0,plan:null,goal:null,battlePlan:null,...f};
    out.battlePlan=f.battlePlan?E.cleanPlan(f.battlePlan):null;
    out.attrs={...f.attrs};out.techniques={...f.techniques};out.traits=[...(f.traits||[])];out.hiddenTraits=[...out.hiddenTraits];
    out.record={...empty(),...f.record};out.moves=(f.moves||[]).map(m=>({...m}));
    out.seasons=(f.seasons||[]).map(x=>[...x]);out.recent=(f.recent||[]).map(x=>[...x]);
    out.met=Object.fromEntries(Object.entries(f.met||{}).map(([k,v])=>[k,[...v]]));
    // Fill disciplines the save does not know about, for new fighters and for ones added to the game later.
    const own=E.CLASSES[f.loadout].skills,base=(out.attrs.dexterity+out.attrs.iq)/2;
    out.skills={...Object.fromEntries([...E.UNIVERSAL,...own].map(k=>[k,clamp(Math.round(base+(own.includes(k)?3:-3)),0,99)])),...f.skills};
    out.peak=Math.max(out.peak,E.overall(out));
    return out;
  }
  const bouts=f=>f.record.win+f.record.loss+f.record.draw;
  const sum=f=>Object.values(f.attrs).reduce((a,b)=>a+b,0);
  const room=f=>f.potential*Object.keys(E.ATTRS).length-sum(f); // Attribute points left before potential.
  const skillCap=f=>Math.min(99,f.potential+DISCIPLINE_MARGIN);

  /* ---- Training: one set of rules for everybody ---- */
  // Returns {cost, amount} or {error}.
  function quote(f,kind,key){
    if(kind==='attribute'&&Object.hasOwn(f.attrs,key))
      return f.attrs[key]>=99?{error:'Already at the maximum.'}:room(f)<1?{error:'Overall has reached this fighter’s potential.'}:{cost:1,amount:1};
    if(kind==='skill'&&Object.hasOwn(f.skills,key)){
      const left=skillCap(f)-f.skills[key];
      return left<1?{error:'This discipline has reached its limit.'}:{cost:1,amount:Math.min(left,E.has(f,'prodigy')?2:1)};
    }
    if(kind==='technique'){
      const t=E.technique(f,key),next=t&&E.nextTechnique(f,t);
      return next?.allowed?{cost:next.cost,amount:1}:{error:'Technique is locked or mastered.'};
    }
    return {error:'Training unavailable.'};
  }
  function train(f,kind,key){
    const q=quote(f,kind,key);
    if(q.error)throw Error(q.error);
    if(f.points<q.cost)throw Error('Not enough training points.');
    f.points-=q.cost;
    if(kind==='attribute')f.attrs[key]+=q.amount;
    else if(kind==='skill')f.skills[key]+=q.amount;
    else f.techniques[key]=E.level(f,E.technique(f,key))+1;
    f.peak=Math.max(f.peak,E.overall(f));
  }

  /* ---- Growth and aging ---- */
  // Overall gained or lost in a year, by age, before potential is considered.
  const RATES=[[20,3.2],[23,2.6],[26,1.8],[28,1],[30,.3],[31,-.3],[32,-.8],[33,-1.3],[34,-1.9],[35,-2.6]];
  const yearlyRate=age=>(RATES.find(([limit])=>age<=limit)||[0,-3.4])[1];
  // A late bloomer grows like somebody three years younger, then ages like anyone else.
  const rateFor=f=>yearlyRate(f.hiddenTraits.includes('late')&&f.age<=32?f.age-3:f.age);
  const stage=f=>f.status==='retired'?'Retired':f.retireWeek!==null?'Final season':f.age<=23?'Rising':f.age<=30?'Prime':'Declining';
  // Legs go first; reading a fight does not fade.
  const FADES={speed:3,endurance:2,power:2,resilience:1.5,strength:1.5,dexterity:1,iq:0};
  function pick(weights,rng){
    const list=Object.entries(weights);let x=rng()*list.reduce((a,[,w])=>a+w,0);
    for(const [k,w] of list){x-=w;if(x<0)return k;}
    return list[list.length-1][0];
  }
  // One week of natural change. Growth slows as a fighter nears potential. Returns {attribute: change}.
  function grow(f,rng){
    const attributes=Object.keys(E.ATTRS).length,rate=rateFor(f),changes={};
    const speed=rate>0?rate*clamp(room(f)/attributes/10,.15,1.2):rate;
    for(let n=Math.floor(Math.abs(speed)*attributes/YEAR_WEEKS+rng());n>0;n--){
      if(rate>0){
        const open=Object.fromEntries(Object.keys(f.attrs).filter(k=>f.attrs[k]<99).map(k=>[k,1]));
        if(room(f)<1||!Object.keys(open).length)break;
        const k=pick(open,rng);f.attrs[k]++;changes[k]=(changes[k]||0)+1;
      }else{
        const k=pick(FADES,rng);if(f.attrs[k]>30){f.attrs[k]--;changes[k]=(changes[k]||0)-1;}
      }
    }
    f.peak=Math.max(f.peak,E.overall(f));
    return changes;
  }
  // Chance, at a birthday, that the coming months are the last.
  const LAST_SEASON={31:.04,32:.08,33:.15,34:.24,35:.36,36:.5,37:.65,38:.8,39:.9};
  function retireChance(f){
    const r=f.record;
    if(f.age>=40)return 1;
    if(f.age<31)return f.age>=25&&bouts(f)>=15&&r.loss>r.win*1.6?.15:0; // Some never break through.
    const fading=f.peak-E.overall(f),form=f.recent.filter(x=>x[2]==='win').length/Math.max(1,f.recent.length);
    return clamp(LAST_SEASON[f.age]*(1+fading*.06)*(form>=.6?.6:1),0,1);
  }

  /* ---- Results ---- */
  // how is [method, round] as the engine reports them.
  function applyResult(f,opponentId,result,week,ready,how=[]){
    const year=yearOf(week),index=['win','loss','draw'].indexOf(result);
    f.record[result]++;f.readyWeek=ready;
    f.popularity=Math.min(100,f.popularity+(result==='win'?3:1)+(E.has(f,'showman')?2:0));
    let season=f.seasons[f.seasons.length-1];
    if(!season||season[0]!==year)f.seasons.push(season=[year,0,0,0,0]);
    season[index+1]++;season[4]=E.overall(f);
    f.recent.unshift([week,opponentId,result,...how]);f.recent.length=Math.min(RECENT,f.recent.length);
    (f.met[opponentId]??=[0,0,0])[index]++;
    f.streak=result==='win'?f.streak+1:0;f.bestStreak=Math.max(f.bestStreak,f.streak);
  }
  const meetings=(f,id)=>Object.hasOwn(f.met,id)?f.met[id].reduce((a,b)=>a+b,0):0;
  // Rivalries: met often enough, and each has beaten the other. Most meetings first.
  const isRivalry=m=>m[0]+m[1]+m[2]>=RIVALRY&&m[0]>0&&m[1]>0;
  const rivalries=f=>Object.entries(f.met).filter(([,m])=>isRivalry(m)).sort((a,b)=>meetings(f,b[0])-meetings(f,a[0]));
  function retire(f){
    f.status='retired';f.schoolId=null;f.contract=null;f.plan=f.goal=null;
    // Retired records are kept for good, so drop one-off opponents to keep saves small.
    for(const id of Object.keys(f.met))if(meetings(f,id)<RIVALRY)delete f.met[id];
  }
  return {HIDDEN,YEAR_WEEKS,FIRST_YEAR,yearOf,weekOfYear,empty,clamp,inverse,pick,normalize,bouts,room,skillCap,quote,train,yearlyRate,stage,grow,retireChance,applyResult,meetings,isRivalry,rivalries,retire};
});
