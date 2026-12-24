/* Rivals: the schools that come after number 1, and challenges between two schools for a pot from both treasuries.
   career.js carries challenges into the calendar, world.js recruits for the schools in the chase, and schools.js
   knows who they are (chasing). Works on a save; uses no browser. All numbers are first guesses, checked in
   simulated careers.

   save.contest:
     duel   the coming challenge: {week, id: the other school, stake, theirs: they asked}, or null
     call   a challenge to you that waits for an answer: {id, stake, until: week}, or null
     last   the week of the latest challenge that was fought, agreed or refused, or null
     met    {school id: week of the latest challenge with it}
     held   past challenges, newest first: [week, id, stake, won, lost, result: 1, 0 or -1]
   save.chase: {year, leader: school id, ids: the schools after it} */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./world.js'),require('./schools.js'),require('./tournaments.js'),require('./cup.js'));
  else root.Contest=factory(root.Arena,root.People,root.Economy,root.World,root.Schools,root.Tournaments,root.SchoolsCup);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,W,House,Tour,Cup){
  'use strict';
  const {clamp}=P;
  const start=()=>({duel:null,call:null,last:null,met:{},held:[]});
  const homes=s=>[s.school,...Object.values(s.schools)];
  const active=(s,id)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id&&f.retireWeek===null);
  const dn=n=>Math.round(n).toLocaleString('en-US')+' dn';

  /* ---- The chase ----
     At the start of a year the leading school gets followers: the next best rivals. They spend to the full wage
     limit, look for new people more often and want the best, and go after the leader's stars and matches.
     Whoever leads is chased, the player or not. */
  const CHASE={schools:3};
  function chase(s){
    const list=homes(s).sort((a,b)=>b.reputation-a.reputation),leader=list[0],ids=list.slice(1).filter(h=>h!==s.school).slice(0,CHASE.schools).map(h=>h.id);
    const was=s.chase?.leader;s.chase={year:P.yearOf(s.week),leader:leader.id,ids};
    const names=ids.map(id=>s.schools[id].name),all=names.slice(0,-1).join(', ')+' and '+names[names.length-1];
    if(leader===s.school)return [(was===leader.id?'You are still number 1. ':'You are number 1. ')+all+' are coming after you: they will spend, make offers to your best fighters and call you out.'];
    return was===leader.id?[]:[leader.name+' is number 1 now. '+all+' are after it.'];
  }
  const hunted=s=>s.chase?.leader===s.school.id;
  const chasers=s=>(s.chase?.ids||[]).map(id=>s.schools[id]).filter(Boolean);

  /* ---- Challenges ----
     Three matches in one week at your arena, against the three best the other school can send. Both schools put up
     the same stake. A fifth of it pays for the night, and whoever wins more matches takes the rest. fame goes to
     those of yours who fought, reputation and fans to the school, and all of it is lost the same way. purse is the least a rival needs, 1 to 5. */
  const STAKES=[
    {stake:1000,purse:1,fame:2,fans:4,reputation:.5},
    {stake:2000,purse:3,fame:3,fans:6,reputation:1},
    {stake:3500,purse:4,fame:5,fans:8,reputation:1.5}
  ];
  /* fear: how much better your three best may be, on average, before a rival declines. proud: how far below its own reputation
     yours may be. gap: weeks between two challenges; again: with the same school. notice: weeks before the date.
     call: how a rival decides to challenge you: the weekly chance, how much weaker it may be, and how long you have. */
  const RULES={matches:3,fear:0,proud:20,gap:12,again:24,notice:2,call:{chance:.12,near:2,answer:2,from:2,to:19},refuse:{reputation:1,fans:4},heat:3};
  // What the winner takes: both stakes, less what the night costs.
  const CITY=.2,pot=stake=>Math.round(stake*2*(1-CITY)/10)*10;
  const row=stake=>STAKES.find(x=>x.stake===stake);
  // The average overall of the three best of a school.
  const power=(s,id)=>{const list=active(s,id).map(E.overall).sort((a,b)=>b-a).slice(0,RULES.matches);return list.length<RULES.matches?0:list.reduce((a,b)=>a+b)/list.length;};
  // The best of every school are kept for the tournaments from the draw to the last round.
  const LAST=Math.max(...Tour.RULES.weeks),games=week=>{const n=P.weekOfYear(week);return n>=Tour.RULES.draw&&n<=LAST;};
  // Weeks of the year without a Cup tie, the tournaments or the grand title.
  const clear=week=>{const n=P.weekOfYear(week);return !Cup.RULES.weeks.includes(n)&&!games(week)&&n!==P.YEAR_WEEKS;};
  const NEAR=3; // The most weeks to wait for a clear one, so the date is always on the calendar.
  function date(s){let week=s.week+RULES.notice;while(!clear(week))week++;return week;}
  // Why no challenge at all is possible now, or ''.
  function closed(s){
    const c=s.contest;
    if(c.duel)return 'Your next challenge is already agreed.';
    if(c.call)return 'Answer '+House.find(s,c.call.id).name+' first.';
    if(c.last!==null&&s.week<c.last+RULES.gap)return 'Your supporters want a rest between challenges. The next one can be made in week '+P.weekOfYear(c.last+RULES.gap)+'.';
    if(date(s)>s.week+NEAR)return 'Every school is busy with the tournaments. Challenges can be made again from week '+(LAST+1-NEAR)+'.';
    return power(s,s.school.id)?'':'You need three fighters.';
  }
  // Why this school would not accept this stake, or ''.
  function error(s,id,stake){
    const h=Object.hasOwn(s.schools,id||'')?s.schools[id]:null,x=row(stake),theirs=h&&power(s,id);if(!h||!x)return 'Unknown challenge.';
    const no=closed(s);if(no)return no;
    if(!theirs)return 'They do not have three fighters.';
    if(s.contest.met[id]!==undefined&&s.week<s.contest.met[id]+RULES.again)return 'You met less than a year ago.';
    if(power(s,s.school.id)-theirs>RULES.fear)return 'They would lose, and know it.';
    if(h.reputation-s.school.reputation>RULES.proud)return 'They do not know your name well enough.';
    if(h.wealth<x.purse)return 'They cannot match this stake.';
    return s.school.treasury<stake?'Your treasury holds '+dn(s.school.treasury)+'.':'';
  }
  function agree(s,id,stake,theirs){
    M.pay(s,'stakes',-stake);const c=s.contest;c.call=null;c.last=s.week;c.met[id]=s.week;
    return c.duel={week:date(s),id,stake,theirs};
  }
  function challenge(s,id,stake){const no=error(s,id,stake);if(no)throw Error(no);return agree(s,id,stake,false);}
  const answerError=s=>s.contest.call&&s.school.treasury<s.contest.call.stake?'Your treasury holds '+dn(s.school.treasury)+'.':power(s,s.school.id)?'':'You need three fighters.';
  function accept(s){
    const c=s.contest.call;if(!c)throw Error('Nobody has challenged you.');
    const no=answerError(s);if(no)throw Error(no);return agree(s,c.id,c.stake,true);
  }
  function refuse(s){
    const c=s.contest.call;if(!c)throw Error('Nobody has challenged you.');
    s.contest.call=null;s.contest.last=s.week;s.contest.met[c.id]=s.week;
    s.school.reputation=clamp(s.school.reputation-RULES.refuse.reputation,0,100);s.school.fans=clamp(s.school.fans-RULES.refuse.fans,5,100);
    return 'You turn '+House.find(s,c.id).name+' down. People talk.';
  }
  // At the start of a week: an answer that is late, and a new challenge to you. Returns news.
  function week(s){
    const c=s.contest;
    if(c.call){return s.week>c.call.until?[refuse(s)]:[];}
    const r=RULES.call,n=P.weekOfYear(s.week);
    if(closed(s)||date({week:s.week+r.answer})>s.week+r.answer+NEAR||n<r.from||n>r.to||s.school.treasury<STAKES[0].stake)return [];
    const mine=power(s,s.school.id),list=Object.values(s.schools).filter(h=>(hunted(s)&&House.chasing(s,h)||House.heat(s,h,s.school)>=RULES.heat)&&!(s.week<c.met[h.id]+RULES.again)&&power(s,h.id)>=mine-r.near);
    if(!list.length||W.random(s)>=r.chance)return [];
    const h=list[Math.floor(W.random(s)*list.length)],x=STAKES.filter(x=>x.purse<=h.wealth&&x.stake<=s.school.treasury*.6).pop()||STAKES[0];
    c.call={id:h.id,stake:x.stake,until:s.week+r.answer};
    return [h.name+' challenges you: three matches for a pot of '+dn(pot(x.stake))+'. Answer by week '+P.weekOfYear(c.call.until)+'.'];
  }

  /* ---- The night itself ---- */
  // The places on the calendar, without opponents.
  const places=s=>{const d=s.contest.duel;return d?Array.from({length:RULES.matches},(_,i)=>({id:'d-'+d.week+'-'+i,week:d.week,duel:d.id,circuit:'duel',region:s.school.region,venue:'Sand Court',town:s.school.town||'',host:s.school.id})):[];};
  // Whom they send to a place. pool are the rivals who can come that week.
  const guest=(s,pool)=>pool.filter(f=>f.schoolId===s.contest.duel.id&&f.retireWeek===null).sort((a,b)=>E.overall(b)-E.overall(a)||(a.id<b.id?-1:1))[0]||null;
  // {won, lost, drawn, open: your places left, missing: theirs, ids: who fought for you}
  function tally(s){
    const d=s.contest.duel,list=s.bookings.filter(b=>b.duel&&b.week===d.week&&b.status!=='missed'&&b.status!=='cancelled'),done=list.filter(b=>b.status==='completed'),n=k=>done.filter(b=>b.outcome===k).length;
    const shown=new Set([...s.offers.filter(o=>o.duel&&o.week===d.week),...list].map(o=>o.id)).size;
    return {won:n('win'),lost:n('loss'),drawn:n('draw'),booked:list.length,open:shown-done.length,missing:RULES.matches-shown,ids:done.map(b=>b.fighterId)};
  }
  // Call at the end of the week of the challenge. A place either school leaves empty is lost. Returns news.
  function close(s){
    const d=s.contest.duel;if(!d||d.week>s.week)return [];
    const x=row(d.stake),h=s.schools[d.id],t=tally(s),won=t.won+t.missing,lost=t.lost+t.open,good=Math.sign(won-lost),me=s.school;
    if(good>=0)M.pay(s,'stakes',good?pot(d.stake):d.stake);
    me.reputation=clamp(me.reputation+x.reputation*good,0,100);h.reputation=clamp(h.reputation-x.reputation*good,0,100);
    me.fans=clamp(me.fans+x.fans*good,5,100);
    for(const id of t.ids){const f=s.fighters[id];f.popularity=clamp(f.popularity+x.fame*good,0,100);}
    if(x.purse>1)h.wealth=clamp(h.wealth-good,1,5);
    if(good>0)House.offend(h,me,'duel');else if(good<0)House.offend(me,h,'duel');
    s.contest.held.unshift([d.week,d.id,d.stake,won,lost,good]);s.contest.held.length=Math.min(s.contest.held.length,20);s.contest.duel=null;
    const score=won+' to '+lost;
    return [good>0?'You beat '+h.name+' '+score+' and take the pot of '+dn(pot(d.stake))+'.':good<0?h.name+' beats you '+lost+' to '+won+' and takes the pot of '+dn(pot(d.stake))+'.':'The challenge against '+h.name+' ends '+score+'. Both schools keep their stake.'];
  }
  // Rival schools worth showing: those who would accept some stake today, the closest in strength first.
  function willing(s){
    const mine=power(s,s.school.id);
    return Object.values(s.schools).map(h=>({h,stakes:STAKES.filter(x=>!error(s,h.id,x.stake)).map(x=>x.stake),power:power(s,h.id)})).filter(x=>x.stakes.length).sort((a,b)=>Math.abs(a.power-mine)-Math.abs(b.power-mine));
  }
  return {CHASE,STAKES,RULES,start,pot,chase,hunted,chasers,row,power,date,closed,error,challenge,answerError,accept,refuse,week,places,guest,tally,close,willing};
});
