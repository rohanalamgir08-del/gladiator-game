/* The school grounds: a drawn scene whose buildings are buttons, and the panel beside it.
   Builds HTML and draws the scene; game.js wires the buttons. */
const HomeView=(function(E,M,C,S,A,Mood,Belt,Cup,Events,Interest,Starts,Icon,Purse,Temper,Info,Page,Wall,Supper){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const PLACES={training:'Training yard',medical:'Infirmary',arena:'Home arena',barracks:'Barracks',scouts:'Scouts’ tower',gate:'Main gate'};
  const LISTED=5; // Most fighters shown in one building.
  const facility=k=>Object.hasOwn(M.FACILITIES,k);
  const face=f=>'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const person=(s,f,note)=>'<button class="world-row" data-profile="'+esc(f.id)+'">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+note+'</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong></span></button>';
  const goTo=(view,label,cls='',group='')=>'<button class="'+cls+'" data-to="'+view+'"'+(group?' data-group="'+group+'"':'')+'>'+label+'</button>';

  /* ---- One building ---- */
  function building(s,k){
    const n=M.level(s,k),x=M.FACILITIES[k],error=M.upgradeError(s,k);
    return '<p class="level">Level '+n+' of '+M.MAX_LEVEL+'</p><p>'+x.effect(n)+'</p>'+(n>=M.MAX_LEVEL?'<p class="muted">Fully upgraded.</p>':'<p class="muted">Level '+(n+1)+': '+x.effect(n+1)+'</p>'+'<button class="primary" data-upgrade="'+k+'"'+(error?' disabled':'')+'>Upgrade for '+S.coin(M.COSTS[n+1])+'</button>'+(error?'<p class="unmet">'+esc(error)+'</p>':''));
  }
  const byPotential=(s,a,b)=>M.potential(s,b)[1]-M.potential(s,a)[1]||a.age-b.age;
  // The tower when no free agent would come: who is closest, and what would change their mind.
  function nobody(s){
    const near=C.market(s).map(f=>({f,x:Interest.of(s,f,s.school)})).sort((a,b)=>b.x.total-a.x.total||E.overall(b.f)-E.overall(a.f))[0];
    if(!near)return '<p>Nobody is for hire right now. New ones arrive through the year.</p>';
    return '<p>Nobody wants to join you yet.</p><h3>Closest to saying yes</h3>'+person(s,near.f,'Interest '+near.x.total+' of '+Interest.RULES.signs)+'<p class="muted">'+esc(Interest.advice(s,near.f,s.school,near.x))+' New fighters also arrive through the year.</p>';
  }
  const INSIDE={
    barracks:s=>'<p class="muted">'+C.places(s)+'</p>'+C.roster(s).map(x=>C.fighter(s,x.id)).sort((a,b)=>E.overall(b)-E.overall(a)).map(f=>person(s,f,E.CLASSES[f.loadout].name+' · '+(C.readyWeek(s,f.id)>s.week?'Recovering to week '+C.readyWeek(s,f.id):'Ready')+' '+S.morale(f))).join('')+goTo('tableView','See the table'),
    scouts:s=>{
      const all=C.willing(s).map(f=>({f,block:C.terms(s,f.id,1).error})).sort((a,b)=>!!a.block-!!b.block||byPotential(s,a.f,b.f)),list=all.slice(0,LISTED);
      if(!list.length)return nobody(s)+goTo('marketView','See everyone for hire');
      const shared=list.every(x=>x.block&&x.block===list[0].block)?list[0].block:''; // One reason for everybody is said once.
      return '<p>'+(all.length===1?'1 fighter for hire wants':all.length+' fighters for hire want')+' to join you.'+(all.some(x=>x.block)&&!shared?' You can sign '+all.filter(x=>!x.block).length+' of them now.':'')+'</p>'+(shared?'<p class="unmet">'+esc(shared)+'</p>':'')+
        list.map(({f,block})=>person(s,f,E.CLASSES[f.loadout].name+' · '+f.age+' · '+M.wage(f)+' dn a week</small><small>'+(M.known(s,f)?'Can reach ':'Could reach ')+S.potential(s,f)+(block&&!shared?'</small><small class="unmet">'+esc(block):''))).join('')+
        (all.length>LISTED?goTo('marketView','See all '+all.length,'','willing'):'')+
        '<p class="muted">'+(s.school.reports>=1?plural(Math.floor(s.school.reports),'scouts’ report')+' to use. Open a fighter to spend one and learn exactly how good they can become.':'No scouts’ reports left. A new one arrives every '+M.RULES.reportEvery+' weeks.')+'</p>';
    },
    gate:s=>{
      const list=signable(s).slice(0,LISTED);
      return '<h3>Fighters you can sign now</h3>'+(list.map(f=>person(s,f,E.CLASSES[f.loadout].name+' · '+f.age+' · '+C.terms(s,f.id,1).wage+' dn a week')).join('')||'<p class="muted">Nobody will sign with your current budget and places.</p>')+goTo('marketView','See everyone for hire');
    }
  };
  const place=(s,k)=>'<h2>'+PLACES[k]+'</h2>'+(facility(k)?building(s,k):INSIDE[k](s))+(k==='training'?goTo('trainingView','Train your fighters'):k==='arena'?goTo('mapView','See the events'):'');

  // Free agents who would sign today, best first.
  const signable=s=>C.market(s).filter(f=>!C.terms(s,f.id,1).error).sort((a,b)=>E.overall(b)-E.overall(a));
  // What can be done now, as pictures with a number and a word. goal: also the school's aim, which opens the week.
  function tiles(s,goal=false){
    const roster=C.roster(s),list=[],tile=(n,to,icon,word,cls='')=>{if(n)list.push('<button class="tile '+cls+'" data-'+to+'>'+Icon.html(icon,30)+'<strong>'+n+'</strong><span>'+word+'</span></button>');};
    const upgrades=Object.keys(M.FACILITIES).filter(k=>!M.upgradeError(s,k)),aim=goal&&Starts.aim(s);
    tile(signable(s).length,'to="marketView"','scroll','to sign','good');
    tile(upgrades.length,'place="'+upgrades[0]+'"','strength',upgrades.length===1?'upgrade':'upgrades');
    tile(Math.floor(s.school.reports),'place="scouts"','awareness','to scout');
    tile(roster.filter(f=>Mood.band(f).tone==='low').length,'place="barracks"','resilience','unhappy','bad');
    tile(roster.filter(f=>C.readyWeek(s,f.id)>s.week).length,'place="barracks"','heal','resting');
    if(aim&&!aim.done)tile('Goal','week','palm','see it');
    return list.length?'<div class="tiles" role="group" aria-label="What you can do now">'+list.join('')+'</div>':'';
  }

  /* ---- This week ---- */
  function bout(s,b){
    const side=id=>{const f=C.fighter(s,id);return '<div>'+face(f)+'<strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+'</small></div>';};
    return '<div class="bout">'+side(b.fighterId)+'<span>against</span>'+side(b.opponentId)+'</div>';
  }
  // The choice of the week, if there is one. Every answer says what it does.
  function dilemma(s){
    const d=C.dilemma(s);if(!d)return '';
    return '<section class="dilemma" aria-label="Decision"><h2>'+esc(d.title)+'</h2><div class="dilemma-text">'+(d.people.length?face(C.fighter(s,d.people[0])):'')+'<p>'+esc(d.text)+'</p></div>'+(d.kind==='vow'?Page.tablet(s,s.fighters[d.people[0]]):'')+
      d.options.map((o,i)=>'<button data-decide="'+i+'"'+(o.error?' disabled':'')+'><strong>'+esc(o.label)+'</strong><small>'+esc(o.effect)+'</small>'+(o.error?'<small class="unmet">'+esc(o.error)+'</small>':'')+'</button>').join('')+
      '<p class="muted">No answer by next week means “'+esc(d.options[d.options.length-1].label)+'”.</p></section>';
  }
  function tasks(s){
    const roster=C.roster(s),list=[],add=(when,to,text)=>{if(when)list.push('<li><button data-'+to+'>'+text+'<span aria-hidden="true">›</span></button></li>');};
    const promised=roster.filter(f=>f.promise!==null&&!Mood.booked(s,f)).sort((a,b)=>a.promise-b.promise)[0];
    const wanted=Purse.wanted(s);
    add(wanted.length,'to="treasuryView"',wanted.length===1?esc(wanted[0].name)+' has an offer from a rival':wanted.length+' of your stars have offers from rivals');
    add(promised,'to="calendarView"',promised&&esc(promised.name)+' was promised a match by week '+promised.promise);
    add(C.backupDue(s),'to="careersView"','Save a backup file of your career');
    return list.length?'<ul class="tasks">'+list.join('')+'</ul>':'';
  }
  // One voice from the barracks each week. Whoever is unhappy or waiting is heard first.
  function overheard(s){
    const roster=C.roster(s).map(x=>C.fighter(s,x.id));if(!roster.length)return '';
    const upset=roster.filter(f=>Mood.band(f).tone==='low'||Mood.waited(s,f)>Mood.patience(f)&&!Mood.booked(s,f)),from=upset.length&&s.week%2?upset:roster,f=from[s.week%from.length],text=Mood.says(s,f,M.inTalks(s,f));
    return text?'<h3>In the barracks</h3><button class="voice" data-profile="'+esc(f.id)+'">'+face(f)+'<span><q>'+esc(text)+'</q><small>'+esc(f.name)+' · '+Info.about('temper:'+Temper.of(f)).name+'</small></span></button>':'';
  }
  function week(s){
    const due=C.due(s);
    const now=Cup.waiting(s);
    return Belt.offers(s)+(now?Cup.note(s):'')+dilemma(s)+Supper.invite(s)+'<h2>This week</h2>'+(due.length?bout(s,due[0])+'<button class="primary" data-match="'+due[0].id+'">Go to the match</button>'+(due.length>1?goTo('calendarView',plural(due.length-1,'more match').replace('matchs','matches')+' this week'):''):'<p>'+(time(s)==='night'?'This week’s matches are done.':'No match is booked for this week.')+'</p>'+goTo('calendarView','Choose a match',now?'':'primary'))+tiles(s)+tasks(s)+Wall.teaser(s)+overheard(s)+Events.short(s)+S.aim(s);
  }
  // The strip under the scene on a phone, where the panel is closed at first.
  function strip(s){
    const [b]=C.due(s),name=id=>esc(C.fighter(s,id).name.split(' ')[0]);
    return '<button data-week><small>This week'+(Cup.waiting(s)?' · <b class="unmet">Schools Cup tie</b>':Belt.open(s)?' · <b class="unmet">Title match offered</b>':C.dilemma(s)?' · <b class="unmet">1 choice to make</b>':'')+'</small>'+(b?name(b.fighterId)+' v '+name(b.opponentId):time(s)==='night'?'Matches done':'No match booked')+' <span aria-hidden="true">›</span></button>'+(b?'<button class="primary" data-match="'+b.id+'">Fight</button>':Cup.waiting(s)?goTo('cupView','Name your team','primary'):goTo('calendarView','Choose a match','primary'))+tiles(s,true)+Events.short(s);
  }
  const signs=(s,open)=>Object.entries(PLACES).map(([k,name])=>'<button class="sign" data-place="'+k+'" aria-pressed="'+(k===open)+'">'+name+(k==='gate'&&signable(s).length?' <b class="hiring">'+signable(s).length+' to sign</b>':'')+(facility(k)?' <b aria-label="level '+M.level(s,k)+'">'+M.level(s,k)+'</b>':'')+'</button>').join('');

  // The week sets the time of day: morning to plan, dusk once a match is waiting, night when the week's matches are done.
  const time=s=>C.due(s).length?'dusk':s.bookings.some(b=>b.week===s.week&&b.status==='completed')?'night':'day';
  // Fights are held at dusk. The last one of the week ends at night.
  const fightTime=(s,over)=>over&&time(s)==='night'?'night':'dusk';

  /* ---- The drawing ----
     Eight frames, each drawn once per size, level and time of day, then repeated while the scene is on screen. */
  function scene(canvas,levels,hour,placed){
    const box=canvas.parentElement,FRAMES=8,still=matchMedia('(prefers-reduced-motion: reduce)');
    let frames=[],at=0,key='',size=null,timer=null;
    function draw(){
      const {clientWidth:w,clientHeight:h}=box;if(!w||!h)return;
      const unit=w<700?2:3,W=Math.ceil(w/unit),H=Math.ceil(h/unit),now=[W,H,hour(),...Object.values(levels())].join();
      if(now!==key){key=now;frames=[];size=[W,H];canvas.style.width=W*unit+'px';canvas.style.height=H*unit+'px';}
      if(!frames[at]){const x=A.school(...size,at,levels(),hour());frames[at]=x.p;placed(x.spots);}
      frames[at].to(canvas);
    }
    const tick=()=>{if(document.hidden||still.matches)return;at=(at+1)%FRAMES;draw();};
    new ResizeObserver(draw).observe(box);
    return {redraw:draw,run(on){clearInterval(timer);timer=on?setInterval(tick,240):null;if(on)draw();}};
  }
  return {signable,place,week,strip,signs,time,fightTime,scene};
})(Arena,Economy,Career,SchoolView,Art,Morale,TitleView,CupView,EventsView,Interest,Starts,IconArt,TreasuryView,Temper,InfoView,FighterView,WallView,SupperView);
