/* Morale of the player's fighters: what moves it and what it changes. Rival fighters have none,
   which counts as neutral. Its effect on a fight is FORM in engine.js.
   Uses no randomness and no browser. Every number here is a first guess. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./keepsakes.js'));
  else root.Morale=factory(root.Arena,root.People,root.Temper,root.Keepsakes);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,Keep){
  'use strict';
  const {clamp}=P,START=E.FORM.neutral;
  const RULES={
    settle:.06,         // Part of the way back to START that feelings move each week.
    win:5,loss:-5,      // Each level of grudge adds grudgeWin or grudgeLoss.
    grudgeWin:2,grudgeLoss:-1,
    patience:5,         // Weeks a ready fighter without a booking waits before minding.
    bench:-2,benchFloor:25, // What each week after that costs. Waiting alone never drops them below the floor.
    there:3,            // You stood in their corner.
    title:10,           // Winning a title match, on top of the win.
    kept:4,broken:-18,  // A promised match given or not given in time.
    promiseWeeks:4,
    log:4
  };
  // Lowest morale for each word, best first. mark is a drawing in home-view.js.
  const BANDS=[
    {from:80,name:'Inspired',tone:'good',pay:.9},
    {from:65,name:'Happy',tone:'good',pay:1},
    {from:45,name:'Content',tone:'even',pay:1},
    {from:25,name:'Unhappy',tone:'low',pay:1.15},
    {from:0,name:'Bitter',tone:'low',pay:1.15,leaves:true}
  ];
  const REASONS={cared:'You helped when it mattered',shown:'You made a show of their story',company:'A good day at the school',disliked:'Did not like a choice you made',free:'Free to go, and stayed',own:'You let them be themselves',shadow:'Lost in their parent’s helmet',bought:'Found out that a match was bought',lenders:'The lenders came to the gate',stay:'You told them they can stay',there:'You were in their corner',win:'Won a match',loss:'Lost a match',grudgeWin:'Won a grudge match',grudgeLoss:'Lost a grudge match',title:'Won a title match',bench:'Waiting too long for a match',promise:'You promised a match',kept:'You kept your promise',broken:'You broke your promise',patience:'You asked for patience',unfit:'Sent to fight before recovering',spared:'You let them recover',feast:'You sent them to a feast',snub:'You turned down a feast for them',bonus:'You paid a bonus',nobonus:'You refused a bonus',backed:'You took their side',blamed:'You took the other side',raise:'You raised their pay',noraise:'You refused them a raise',oath:'Swore an oath to the school',oathbroke:'You broke an oath',envy:'A teammate is paid more for less',forced:'Came only for the money',drills:'Extra drills after a quarrel',backdown:'You turned down a challenge for them',leave:'You granted time at home',noleave:'You refused time at home',vowBacked:'You read their vow to the crowd',vowKept:'Kept their vow',vowHurt:'You got in the way of their vow',vowBroken:'You broke what the contract says about their vow',vowLeft:'You let somebody go who had sworn to stay',cup:'You shared a cup with them',peace:'You made them settle a quarrel',sour:'A quarrel at the table',friendLeft:'Their friend is gone',friendFreed:'Their friend has retired',rid:'Whoever they quarrelled with is gone',shamed:'You asked about the match in front of everyone',heard:'You were kind at supper',cleared:'The truth cleared their name',exposed:'The truth came out',burned:'You burned the ledger unread',betrayed:'You took silver to keep them home',spoiled:'You let the diva have their way',dealt:'You stood up to the diva',indulged:'You gave them what they asked for',refused:'You refused them something',beneath:'The opponent was beneath them',chosen:'You chose them',unheard:'You would not choose',ownway:'You let them fight their own way',otherway:'You made them fight another way'};
  const band=f=>BANDS.find(b=>(f.morale??START)>=b.from);
  const hidden=(f,t)=>f.hiddenTraits.includes(t);
  // What a change really comes to for this fighter.
  const effect=(f,amount)=>Math.round(amount*(E.has(f,'steady')?.7:1)*(amount<0&&hidden(f,'loyal')?.67:1));
  // about: somebody else it has to do with, for what they remember; see keepsakes.js.
  function shift(s,f,reason,amount,about=null){
    Keep.felt(s,f,reason,about);
    let change=effect(f,amount*Temper.feels(f,reason));
    if(reason==='bench')change=Math.max(change,Math.ceil(RULES.benchFloor-f.morale)); // However impatient, waiting never makes anybody bitter.
    if(!change||reason==='bench'&&change>0)return 0;
    f.morale=clamp((f.morale??START)+change,0,100);
    const last=f.moraleLog[0];
    if(last&&last[1]===reason&&reason==='bench'){last[0]=s.week;last[2]+=change;}
    else{f.moraleLog.unshift([s.week,reason,change]);f.moraleLog.length=Math.min(RULES.log,f.moraleLog.length);}
    return change;
  }
  const patience=f=>E.has(f,'patient')?8:E.has(f,'driven')||hidden(f,'ambitious')?3:RULES.patience;
  // Weeks this fighter has been ready, in the school and without a match.
  function waited(s,f){
    const joined=f.moves.filter(m=>m.type==='joined').pop()?.week??s.week;
    return Math.max(0,s.week-Math.max(f.readyWeek,joined));
  }
  const booked=(s,f)=>s.bookings.some(b=>b.status==='booked'&&(b.fighterId===f.id||b.opponentId===f.id));
  const promise=(s,f)=>{f.promise=s.week+RULES.promiseWeeks;};
  // After a match of the player's. heat is the grudge level, 0 to 3.
  function afterMatch(s,f,outcome,heat){
    const grudge=heat?'grudge':'';
    if(outcome==='win')shift(s,f,grudge?'grudgeWin':'win',RULES.win+heat*RULES.grudgeWin+(heat&&E.has(f,'showman')?2:0));
    if(outcome==='loss')shift(s,f,grudge?'grudgeLoss':'loss',RULES.loss+heat*RULES.grudgeLoss);
    if(f.promise!==null){f.promise=null;shift(s,f,'kept',RULES.kept);}
  }
  // One week for one fighter. Returns lines worth telling the player.
  function week(s,f){
    const was=band(f),lines=[];
    f.morale=Math.round((f.morale+(START-f.morale)*RULES.settle)*10)/10;
    if(f.promise!==null&&s.week>f.promise){f.promise=null;shift(s,f,'broken',RULES.broken);lines.push('You promised '+f.name+' a match and did not arrange one.');}
    if(waited(s,f)>patience(f)&&!booked(s,f)&&f.retireWeek===null&&f.morale>RULES.benchFloor)shift(s,f,'bench',Math.max(RULES.bench,RULES.benchFloor-f.morale));
    const now=band(f);
    if(now.tone==='low'&&was!==now&&BANDS.indexOf(now)>BANDS.indexOf(was))lines.push(f.name+' is now '+now.name.toLowerCase()+': '+REASONS[f.moraleLog[0]?.[1]||'bench'].toLowerCase()+'.');
    return lines;
  }
  // At renewal: how the wage changes, and whether they will talk at all.
  const renewal=f=>({pay:band(f).pay,error:band(f).leaves?'Too bitter to renew. Raise their morale first.':''});
  /* What a fighter has to say this week: the most pressing thing, as an event of temper.js. Null for the retired.
     talks: whether a contract of the player's is up for renewal. */
  function says(s,f,talks=false){
    if(f.status==='retired')return null;
    const own=f.schoolId===s.school.id,[last]=f.recent,met=last&&last[0]>=s.week-1?last:null,foe=met&&s.fighters[met[1]];
    const event=!P.bouts(f)?'fresh':own&&band(f).tone==='low'?'unhappy':met?(met[2]!=='draw'&&P.grudge(f,met[1])>=2?'grudge'+(met[2]==='win'?'Win':'Loss'):met[2]):
      own&&talks&&f.retireWeek===null?'talks':f.readyWeek>s.week?'resting':f.retireWeek!==null?'last':own&&waited(s,f)>patience(f)&&!booked(s,f)?'waiting':own&&band(f)===BANDS[0]?'happy':'ready';
    return Temper.line(f,event,s.week,foe);
  }
  return {says,START,RULES,BANDS,REASONS,band,effect,shift,patience,waited,booked,promise,afterMatch,week,renewal};
});
