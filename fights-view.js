/* Matches, week by week: what is booked, who is free and who is resting; and the list of opponents for one
   fighter. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./circuits.js'),require('./career.js'),require('./training-view.js'),require('./title-view.js'),require('./tournament-view.js'),require('./cup-view.js'),require('./map-view.js'),require('./info-view.js'),require('./vow.js'),require('./marks.js'),require('./titles.js'),require('./tournaments.js'),require('./reasons.js'),require('./road-view.js'),require('./scouting.js'));
  else root.FightsView=factory(root.Arena,root.People,root.Economy,root.Circuits,root.Career,root.TrainingView,root.TitleView,root.TournamentView,root.CupView,root.MapView,root.InfoView,root.Vow,root.Marks,root.Titles,root.Tournaments,root.Reasons,root.RoadView,root.Scouting,Art,IconArt);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Ring,C,T,Belt,Tour,Cup,Map,Info,Vow,Marks,Titles,Tours,R,Road,Scouting,A,I){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const first=f=>esc(f.name.split(' ')[0]);
  const link=f=>'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>';
  const start=()=>({week:null,climb:false,wary:{week:0,ids:[]}}); // week null is the current one. wary: those the scouts found only bad matchups for, and when.
  // The chance of winning in words, from matches fought out in private (likely in career.js). e: the event or booking.
  const ODDS=[[.7,'Should win',''],[.56,'Favourite',''],[.44,'Even match','even'],[.28,'Risky','risk'],[0,'Long shot','risk']];
  const odds=(s,a,b,e)=>{const p=C.likely(s,a,b,e),[,text,tone]=ODDS.find(x=>p>=x[0]);return '<span class="odds '+tone+'">'+text+'</span>';};
  const heatLine=(level,seats=level)=>'<p class="heat">'+P.GRUDGES[level]+' · crowd takings +'+Math.round(seats*M.GRUDGE_CROWD*100)+'%</p>';
  // A mismatch in the fighter's favour pays less, and somebody who fights too often begins a little worn.
  // The other way round, somebody better teaches more.
  const easy=(o,f,x)=>{
    const pay=Math.round(Ring.worth(o,x,f)*100),xp=Math.round(Ring.lesson(o,E.overall(x)-E.overall(f))*100);
    return pay<100||xp<=90?'<p class="easy">Easy opponent: '+[pay<100&&'pays '+pay+'%',xp<100&&'teaches '+xp+'%'].filter(Boolean).join(' and ')+' of the usual</p>':xp>=110?'<p class="easy">Strong opponent: teaches '+(xp-100)+'% more</p>':'';
  };
  // After a match: why it taught more or less than usual, or ''. lesson: {part, gap} from career.js.
  function taught({part,gap},outcome,foe){
    const by=Math.round((part-1)*100),n=first(foe);if(Math.abs(by)<10)return '';
    const why=outcome==='loss'&&by>0?'Holding out against somebody as good as '+n+' teaches more than most wins.':outcome==='loss'&&gap>0?'It was over too soon to learn much from '+n+'.':by>0?n+' was the stronger one on paper, so there was more to learn.':n+' was not much of a test.';
    return '<p class="way-note">'+why+' <span class="nowrap">'+(by>0?'+':'−')+Math.abs(by)+'% XP</span></p>';
  }
  // What came of a call out. called: from career.js.
  function named({no,fame,reputation},won,foe){
    const n=first(foe),sign=x=>(x>0?'+':'−')+Math.abs(x);
    const text=won?no==='scorn'?n+' has to remember the name now.':n+' was right to stay away.':no==='scorn'?n+' was right not to bother, and says so to everybody.':'The one who was afraid has won, and everybody was there to see it.';
    return '<p class="way-note">'+text+' <span class="nowrap">'+[fame&&sign(fame)+' popularity',reputation&&sign(reputation)+' reputation'].filter(Boolean).join(', ')+'</span></p>';
  }
  const worn=(f,week)=>{const x=P.WORK.start[P.workload(f,week)];return x?first(f)+' has fought '+f.recent.filter(r=>r[0]>week-P.WORK.weeks).length+' times in the last '+P.WORK.weeks+' weeks, and would start with '+x.condition+' condition and '+x.stamina+' stamina.':'';};
  // A match that touches a vow: theirs against this very opponent, or the other way round.
  function vowLine(s,f,x){
    const v=Vow.open(f),w=Vow.open(x);
    return (v?.kind==='foe'&&v.id===x.id?'<p class="vow-line">'+first(f)+' has sworn to win this one</p>':v?.kind==='unbowed'&&E.overall(x)-E.overall(f)>=Vow.RULES.stronger?'<p class="unmet">Too strong for somebody who has sworn never to be stopped</p>':'')+(w?.kind==='foe'&&w.id===f.id?'<p class="vow-line">'+first(x)+' has sworn to beat '+first(f)+'</p>':'');
  }
  // Reasons to pick an opponent, from reasons.js: a few words each, and the sentences behind a tap.
  const chip=r=>'<span class="why'+(r.tone?' t-'+r.tone:'')+'">'+esc(r.tag)+'</span>';
  const why=(s,b)=>{const [r]=R.reasons(s,s.fighters[b.fighterId],b);return r?'<p class="card-why">'+chip(r)+'</p>':'';};
  const TAGS=2; // Shown on an opponent; the rest open with a tap.
  const tags=list=>list.length?'<details class="whys"><summary>'+list.slice(0,TAGS).map(chip).join('')+(list.length>TAGS?'<span class="muted">+'+(list.length-TAGS)+'</span>':'')+'</summary>'+list.map(r=>'<p>'+esc(r.text)+'</p>').join('')+'</details>':'';
  // How close they are to a tournament, once a draw is near, and what nearly every match on the list would bring.
  const goal=b=>(b.me.key&&(b.me.weeks<=R.SOON||['on','out'].includes(b.me.state))?'<div class="goal-line">'+Tour.badge(b.me)+'<p><strong>'+Tour.nameOf(b.me.key)+'</strong> '+Tour.status(b.me)+'.</p></div>':'')+(b.shared.length?'<div class="any-win">'+(b.shared.every(c=>c.all)?'Any':'Almost any')+' win here: '+b.shared.map(chip).join(' ')+'</div>':'');
  const choices=(s,id,week)=>C.offers(s).filter(o=>o.week===week&&!o.booking&&!C.eligibility(s,id,o));
  const firstWeek=(s,id)=>Array.from({length:C.RULES.horizon},(_,i)=>s.week+i).find(w=>choices(s,id,w).length);

  /* ---- Who plays the opponent before a big match ---- */
  function sparring(s,b){
    if(!C.bigMatch(b))return '';
    const foe=s.fighters[b.opponentId],now=C.partner(s,b),list=C.sparring(s,b),like=n=>Scouting.likeness(n)+' '+first(foe),same=f=>{const t=Scouting.common(f,foe);return t?' Also '+t+'.':'';};
    if(!list.length)return '';
    const row=([f,n,error])=>'<div class="free-row">'+face(f)+'<span class="row-main">'+link(f)+'<small>'+E.overall(f)+' overall</small><small>'+(error?'<span class="reason">'+error+'</span>':'Fights '+like(n)+'.'+(n>=.25?same(f):''))+'</small></span><span class="free-acts"><button data-spar="'+esc(f===now?'':f.id)+'" data-for="'+b.id+'" aria-pressed="'+(f===now)+'"'+(error?' disabled':'')+' aria-label="'+(f===now?'Stop sparring with ':'Spar with ')+esc(f.name)+'">'+(f===now?'Chosen':'Choose')+'</button></span></div>';
    return '<details class="sparring" data-keep="spar-'+b.id+'"><summary>'+(now?'Sparring with '+esc(now.name)+', who fights '+like(list.find(x=>x[0]===now)[1]):'Choose a sparring partner')+'</summary><p class="muted">Somebody who fights like '+first(foe)+' prepares '+first(s.fighters[b.fighterId])+' for this match. How good they are does not matter. They cannot fight that week, and learn a little (+'+C.SPARRING.xp+' XP).</p>'+list.map(row).join('')+'</details>';
  }

  /* ---- One booked match ---- */
  function card(s,b){
    const sides=[b.fighterId,b.opponentId].map(id=>C.fighter(s,id)),now=b.week===s.week,waiting=b.status==='booked',heat=waiting?C.grudge(s,b):0,tired=waiting&&Tour.tired(s,b);
    const side=f=>'<div>'+(A?A.helmed(f):'')+'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>'+(Marks.nick(f)?'<span class="nick">“'+esc(Marks.nick(f))+'”</span>':'')+'<small>'+T.PLAIN[f.loadout]+'<br>Age '+f.age+'</small><b class="ovr">'+E.overall(f)+'</b></div>';
    const result='<p class="stake">'+(b.status==='completed'?'<strong class="'+b.outcome+'">'+{win:'Won',loss:'Lost',draw:'Drew'}[b.outcome]+'</strong>':'Missed, still recovering. No loss is recorded.')+'</p>';
    return '<article class="fight-card"><p class="where"><span>'+(b.title||b.tour||b.cup?Ring.level(b).name:esc(Ring.where(b)))+'</span><span>'+esc(b.region)+'</span></p>'+(b.qualifier?'<p class="belt">Qualifying match</p>':'')+(b.tour||b.cup?'<p class="belt">'+(b.cup?Cup:Tour).label(b)+'</p>':'')+'<div class="bout">'+side(sides[0])+'<span>VS</span>'+side(sides[1])+'</div>'+
      (waiting?'<div class="stake">'+odds(s,...sides,b)+'<span>Prize '+Ring.prize(b,sides[1],'win',sides[0])+' dn</span></div>'+(b.called?'<p class="heat">Called out in public</p>':'')+why(s,b)+Info.editor(Ring.editor(b))+easy(b,...sides)+(heat?heatLine(heat):'')+(waiting?vowLine(s,...sides)+sparring(s,b):'')+(tired?'<p class="unmet">'+esc(tired)+'</p>':worn(sides[0],b.week)?'<p class="unmet">'+worn(sides[0],b.week)+'</p>':'')+
        '<div class="booking-actions">'+(now?'<button class="primary" data-play="'+b.id+'">Fight</button><button data-sim="'+b.id+'">Quick result</button>':'')+(b.cup?'<button data-to="cupView">See the tie</button>':'<button data-cancel="'+b.id+'">'+(b.title||b.tour?'Withdraw':'Cancel')+'</button>')+'</div>'+(b.title?'<p><small>Withdrawing: '+Belt.refusal(s,b.title)+'</small></p>':''):result)+'</article>';
  }

  // Why somebody cannot be sent out in a week, and when they can be again.
  const BUSY={'Fighter retires before then.':'Retires before then.','Contract ends before then.':'The contract ends before then.','Has a title match that week.':'Has a title match that week.','In a tournament that week.':'Has a tournament match that week.','In your team for the Schools Cup this week.':'In your team for the Schools Cup this week.','The matches of this year are over.':'The matches of this year are over.'};
  function absent(s,f,week){
    const ready=C.readyWeek(s,f.id),away=n=>n===s.week+1?'next week':n===s.week?'this week':'in week '+n,last=f.recent[0];
    if(ready>week)return 'Resting'+(last&&ready-last[0]<=Ring.LEVELS.at(-1).rest[1]&&s.fighters[last[1]]?' after the match with '+esc(s.fighters[last[1]].name):'')+'. Can fight again '+away(ready)+'.';
    const all=C.offers(s).filter(o=>o.week===week),errors=all.filter(o=>!o.booking).map(o=>C.eligibility(s,f.id,o)),mine=errors.find(e=>BUSY[e]);if(mine)return BUSY[mine];
    const next=firstWeek(s,f.id),low=errors.find(e=>/ events need /.test(e));
    return (!errors.length?'Every match of that week is taken':errors.every(e=>/ events need /.test(e))?'The matches left that week are at a higher level. '+low.replace(/\.$/,''):'Nobody they could meet is free that week')+'.'+(next?' Next chance: '+away(next)+'.':'');
  }
  /* ---- The page ---- */
  function page(s,view,board){
    if(!view.week||view.week<s.week)view.week=s.week;
    const w=view.week,on=s.bookings.filter(b=>b.week===w),busy=new Set(on.flatMap(b=>[b.fighterId,b.opponentId])),rest=C.roster(s).filter(f=>!busy.has(f.id)).sort((a,b)=>E.overall(b)-E.overall(a)),asCard=!!board&&w===s.week,free=rest.filter(f=>choices(s,f.id,w).length),out=rest.filter(f=>!free.includes(f));
    const weeks=Array.from({length:C.RULES.horizon},(_,i)=>s.week+i).map((k,i)=>{const n=s.bookings.filter(b=>b.week===k).length;return '<button data-fight-week="'+k+'" aria-pressed="'+(k===w)+'">'+(i===0?'This week':i===1?'Next week':'Week '+k)+'<small'+(n?' class="met"':'')+'>'+(n?plural(n,'match').replace('matchs','matches'):'Free')+'</small></button>';}).join('');
    return Road.notes(s)+Belt.offers(s)+(Cup.waiting(s)?Cup.note(s):'')+'<div class="fight-weeks" role="group" aria-label="Week">'+weeks+'</div>'+(asCard?board({due:on.filter(b=>b.status==='booked'),free:free.length,full:b=>card(s,b)}):'')+'<div class="fight-cards">'+on.filter(b=>!asCard||b.status!=='booked').map(b=>card(s,b)).join('')+'</div>'+
      (free.length?'<h3 class="free-title">Ready to fight</h3>'+(w===s.week?'<p class="muted">'+(asCard?'Add puts a fair match on the card, and stays away from bad matchups. Choose lets you pick the opponent.':'Fight now finds a fair opponent, and stays away from bad matchups. Choose lets you pick one.')+'</p>':'')+free.map(f=>'<div class="free-row">'+face(f)+'<span class="row-main">'+link(f)+'<small>'+T.PLAIN[f.loadout]+' · <span class="nowrap">Age '+f.age+'</span></small>'+(w===s.week&&view.wary.week===w&&view.wary.ids.includes(f.id)?'<small class="unmet">Only bad matchups found this week</small>':'')+'</span><b class="ovr">'+E.overall(f)+'</b><span class="free-acts"><button data-pick="'+esc(f.id)+'" aria-label="Find a match for '+esc(f.name)+'">'+(w===s.week?'Choose':'Find a match')+'</button>'+(asCard?'<button data-add="'+esc(f.id)+'" aria-label="Add a fair match for '+esc(f.name)+'">Add</button>':w===s.week?'<button class="primary" data-quick="'+esc(f.id)+'" aria-label="Fight now: a fair match for '+esc(f.name)+'">Fight now</button>':'')+'</span></div>').join(''):'')+
      (out.length?'<h3 class="free-title">Not available</h3><div class="resting">'+out.map(f=>'<div>'+face(f)+'<span class="row-main">'+link(f)+'<small>Age '+f.age+'</small><small class="reason">'+absent(s,f,w)+'</small></span><b class="ovr">'+E.overall(f)+'</b></div>').join('')+'</div>':'')+
      '<details class="ladder" data-keep="climb"'+(view.climb?' open':'')+'><summary>What each fighter needs for bigger matches</summary>'+[...C.roster(s)].sort((a,b)=>Ring.reached(b)-Ring.reached(a)||E.overall(b)-E.overall(a)).map(f=>'<div class="climber"><div><p>'+link(f)+' '+Map.levelBadge(f)+'</p><small>'+Map.next(s,f)+'</small></div><button data-find="'+esc(f.id)+'" aria-label="Find a match for '+esc(f.name)+'">Find a match</button></div>').join('')+'</details>';
  }

  // What a match may cost this fighter: a later one that comes too soon, and a tired start.
  function warnings(s,id,offer,week){
    const f=s.fighters[id],near=offer&&C.tight(s,id,offer),load=worn(f,week);
    return (near?'<p class="picker-warn">'+first(f)+' also has a '+(near.title?'title match':near.qualifier?'qualifying match':near.tour?'tournament match':'match')+' in week '+near.week+'. After the first, a fighter rests '+Ring.rest(near.week<offer.week?near:offer).join(' to ')+' weeks, so the later one may be missed.</p>':'')+(load?'<p class="picker-warn">'+load+'</p>':'');
  }
  /* ---- Asking first ----
     What a match could cost somebody with something important ahead (atStake in career.js), or '' when nothing is. */
  function risk(s,id,week=s.week){
    const f=s.fighters[id],list=C.atStake(s,id,week);if(!list.length)return '';
    const away=w=>w===s.week+1?'next week':'in '+(w-s.week)+' weeks',rest='A match can cost up to '+Ring.longest(f)+' weeks of rest. ',tired='If they are not rested, they start it tired, with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina.';
    const say={
      call:x=>['ladder','Qualifying match for '+Ring.LEVELS[x.key].place+' '+away(x.week),rest+'If they are not fit in time, the match is missed and has to be arranged again.'],
      title:x=>['crown',(x.holder?'Defends the ':'Fights for the ')+Titles.name(x.key)+' '+away(x.week),x.late?rest+(x.lost?x.holder?'If they are not fit in time, they lose the title.':'If they are not fit in time, the chance is gone.':'If they are not fit in time, the title match moves back by up to '+plural(x.late,'week')+'.'):x.start?'They will be rested by then, but so many matches would leave them worn: '+x.start.condition+' condition and '+x.start.stamina+' stamina at the start.':'There is still time to rest before it.'],
      next:x=>['crown','Next in line for a title match','The challenger for the '+Titles.name(x.key)+' is named '+away(x.week)+'. A defeat before then could cost them the place.'],
      tour:x=>['cup',Tours.name(x.key)+' '+away(x.week),rest+tired],
      cup:x=>['banner','Schools Cup tie '+away(x.week),'One of your five strongest. '+rest+tired]
    };
    return '<header>'+face(f)+'<h2>Should '+first(f)+' fight '+(week===s.week?'now':'in week '+week)+'?</h2></header><div class="picker-body"><p>There is something important ahead.</p>'+list.map(x=>{const [icon,title,text]=say[x.kind](x);return '<div class="at-stake">'+(I?I.html(icon,36):'')+'<div><strong>'+title+'</strong><p>'+text+'</p></div></div>';}).join('')+'<div class="risk-acts"><button data-risk="no" class="primary" autofocus>Not now</button><button data-risk="yes">'+(week===s.week?'Fight anyway':'Book it anyway')+'</button></div></div>';
  }
  // The stakes of a match that Fight Now has found, for the corner.
  const found=(s,b)=>'<div class="stake">'+odds(s,s.fighters[b.fighterId],s.fighters[b.opponentId],b)+'<span>Prize '+Ring.prize(b,s.fighters[b.opponentId],'win',s.fighters[b.fighterId])+' dn</span></div>'+warnings(s,b.fighterId,b,b.week);

  /* ---- Those who would rather not ----
     Out of the way below the others, with what they say, so that nobody asks in vain. A call out makes them come. */
  function reluctant(s,f,shy){
    if(!shy.length)return '';
    const from=C.callFrom(s),wait=from>s.week,fame=n=>(n>0?'+':'−')+Math.abs(n),{win,loss}=C.CALL;
    const row=({offer:o,no,star,says,why})=>{
      const x=s.fighters[o.opponentId];
      return (star?'<h3 class="bigger">A bigger name</h3>':'')+'<div class="versus-foe shy'+(star?' star':'')+'">'+face(x)+'<div><button class="link" data-profile="'+esc(x.id)+'"><strong>'+esc(x.name)+'</strong></button> <b class="ovr">'+E.overall(x)+'</b><small>'+T.PLAIN[x.loadout]+' · <span class="nowrap">Age '+x.age+'</span></small></div><button data-call="'+o.id+'" data-foe="'+esc(x.id)+'" data-with="'+esc(f.id)+'"'+(wait?' disabled':'')+' aria-label="Call out '+esc(x.name)+'">Call out</button><div class="foe-more"><p class="shy-says"><q>'+esc(says)+'</q></p><p class="muted">'+esc(why)+'</p><div class="stake">'+odds(s,f,x,o)+'<span>Prize '+Ring.prize(o,x,'win',f)+' dn</span>'+Map.badge(o)+'</div><p class="easy">Win: '+fame(win[no][0])+' popularity'+(win[no][1]?', '+fame(win[no][1])+' reputation':'')+'<br>Loss: '+fame(loss[no][0])+' popularity, '+fame(loss[no][1])+' reputation</p></div></div>';
    };
    return '<details class="shy-list"><summary>Call somebody out <small>'+(shy[0].star?'A bigger name'+(shy.length>1?', and '+(shy.length-1)+' who would rather not':''):shy.length+' who would rather not')+'</small></summary><p class="muted">'+(wait?'Your school has called somebody out lately, and can do it again in week '+from+'.':'Call somebody out in public and they have to come. The crowd loves it, and both names are on the line. Your school can do it once every '+C.CALL.weeks+' weeks.')+'</p>'+shy.map((e,i)=>(i===(shy[0].star?1:0)?'<h3 class="bigger">Would rather not</h3>':'')+row(e)).join('')+'</details>';
  }
  /* ---- Choosing an opponent ---- */
  function picker(s,id,week){
    // Whoever there is most to say about comes first, then the easier ones.
    const f=s.fighters[id],{willing:open,shy}=C.field(s,id,week),b=R.board(s,f,open),odd=new globalThis.Map(open.map(o=>[o,C.likely(s,f,s.fighters[o.opponentId],o)])),says=new globalThis.Map(open.map((o,i)=>[o,b.lists[i]])),score=o=>says.get(o)[0]?.score||0;
    const list=[...open].sort((x,y)=>score(y)-score(x)||odd.get(y)-odd.get(x)),easiest=[...open].sort((x,y)=>odd.get(y)-odd.get(x))[0];
    const style=x=>{const n=Scouting.suits(s,f,x);return n>=2.5?'. <span class="win">A good matchup</span>':n<=-2.5?'. <span class="loss">A bad matchup</span>':'';};
    return '<header>'+face(f)+'<h2>Who should '+first(f)+' fight?<small>'+E.overall(f)+' overall · Age '+f.age+'</small></h2><button class="panel-close" aria-label="Close">×</button></header><div class="picker-body">'+warnings(s,id,list[0],week)+goal(b)+list.map(o=>{
      const x=s.fighters[o.opponentId],heat=P.grudge(f,x.id),feud=C.feud(s,x.id);
      return '<div class="versus-foe'+(o===easiest?' easiest':'')+'">'+face(x)+'<div><button class="link" data-profile="'+esc(x.id)+'"><strong>'+esc(x.name)+'</strong></button> <b class="ovr">'+E.overall(x)+'</b><small>'+T.PLAIN[x.loadout]+' · <span class="nowrap">Age '+x.age+'</span>'+style(x)+'</small></div><button class="primary" data-book="'+o.id+'" data-with="'+esc(id)+'">Pick</button><div class="foe-more"><div class="stake">'+odds(s,f,x,o)+'<span>Prize '+Ring.prize(o,x,'win',f)+' dn</span>'+Map.badge(o)+'</div>'+easy(o,f,x)+vowLine(s,f,x)+(o.seat?'<p class="heat">Unfinished business · '+esc(s.schools[x.schoolId]?.name)+' took the last place in the Schools Cup</p>':'')+(heat?heatLine(heat):feud?'<p class="heat">'+C.HEAT[feud]+' of your school · crowd takings +'+Math.round(M.GRUDGE_CROWD*100)+'%</p>':'')+tags(says.get(o))+'</div></div>';
    }).join('')+reluctant(s,f,shy)+'</div>';
  }
  return {taught,named,odds,start,page,picker,risk,found,choices,firstWeek};
});
