/* The school grounds: a drawn scene whose buildings are buttons, and the panel beside it.
   Builds HTML and draws the scene; game.js wires the buttons. */
const HomeView=(function(E,M,C,S,A,Mood,Belt,Tour,Cup,Interest){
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
    return '<p class="level">Level '+n+' of '+M.MAX_LEVEL+'</p><p>'+x.effect(n)+'</p>'+(n>=M.MAX_LEVEL?'<p class="muted">Fully upgraded.</p>':'<p class="muted">Level '+(n+1)+': '+x.effect(n+1)+'</p><button class="primary" data-upgrade="'+k+'"'+(error?' disabled':'')+'>Upgrade for '+S.coin(M.COSTS[n+1])+'</button>'+(error?'<p class="unmet">'+esc(error)+'</p>':''));
  }
  const byPotential=(s,a,b)=>M.potential(s,b)[1]-M.potential(s,a)[1]||a.age-b.age;
  // The tower when no free agent would come: who is closest, and what would change their mind.
  function nobody(s){
    const near=C.market(s).map(f=>({f,x:Interest.of(s,f,s.school)})).sort((a,b)=>b.x.total-a.x.total||E.overall(b.f)-E.overall(a.f))[0];
    if(!near)return '<p>There are no free agents right now. New ones arrive through the year.</p>';
    return '<p>Nobody wants to join you yet.</p><h3>Closest to saying yes</h3>'+person(s,near.f,'Interest '+near.x.total+' of '+Interest.RULES.signs)+'<p class="muted">'+esc(Interest.advice(s,near.f,s.school,near.x))+' New fighters also arrive through the year.</p>';
  }
  const INSIDE={
    barracks:s=>'<p class="muted">'+C.roster(s).length+' of '+C.RULES.rosterMax+' places filled.</p>'+C.roster(s).map(x=>C.fighter(s,x.id)).sort((a,b)=>E.overall(b)-E.overall(a)).map(f=>person(s,f,E.CLASSES[f.loadout].name+' · '+(C.readyWeek(s,f.id)>s.week?'Recovering to week '+C.readyWeek(s,f.id):'Ready')+' '+S.morale(f))).join(''),
    scouts:s=>{
      const all=C.willing(s).map(f=>({f,block:C.terms(s,f.id,1).error})).sort((a,b)=>!!a.block-!!b.block||byPotential(s,a.f,b.f)),list=all.slice(0,LISTED);
      if(!list.length)return nobody(s)+goTo('marketView','See all free agents');
      const shared=list.every(x=>x.block&&x.block===list[0].block)?list[0].block:''; // One reason for everybody is said once.
      return '<p>'+(all.length===1?'1 free agent wants':all.length+' free agents want')+' to join you.'+(all.some(x=>x.block)&&!shared?' You can sign '+all.filter(x=>!x.block).length+' of them now.':'')+'</p>'+(shared?'<p class="unmet">'+esc(shared)+'</p>':'')+
        list.map(({f,block})=>person(s,f,E.CLASSES[f.loadout].name+' · '+f.age+' · '+M.wage(f)+' dn a week</small><small>'+(M.known(s,f)?'Can reach ':'Could reach ')+S.potential(s,f)+(block&&!shared?'</small><small class="unmet">'+esc(block):''))).join('')+
        (all.length>LISTED?goTo('marketView','See all '+all.length,'','willing'):'')+
        '<p class="muted">'+(s.school.reports>=1?plural(Math.floor(s.school.reports),'scouting report')+' to use. Open a fighter to spend one and learn exactly how good they can become.':'No scouting reports left. A new one arrives every '+M.RULES.reportEvery+' weeks.')+'</p>';
    },
    gate:s=>{
      const list=signable(s).slice(0,LISTED);
      return '<h3>Free agents you can sign now</h3>'+(list.map(f=>person(s,f,E.CLASSES[f.loadout].name+' · '+f.age+' · '+C.terms(s,f.id,1).wage+' dn a week')).join('')||'<p class="muted">Nobody will sign with your current budget and places.</p>')+goTo('marketView','See all free agents');
    }
  };
  const place=(s,k)=>'<h2>'+PLACES[k]+'</h2>'+(facility(k)?building(s,k):INSIDE[k](s))+(k==='training'?goTo('trainingView','Train your fighters'):k==='arena'?goTo('mapView','See the events'):'');

  // Free agents who would sign today, best first.
  const signable=s=>C.market(s).filter(f=>!C.terms(s,f.id,1).error).sort((a,b)=>E.overall(b)-E.overall(a));
  function recruit(s){
    const list=signable(s);if(!list.length)return '';
    return '<button class="recruit" data-to="marketView"><span class="faces">'+list.slice(0,3).map(face).join('')+'</span><span class="words"><strong>'+plural(list.length,'free agent')+'</strong><small>Ready to sign now. Best: '+E.overall(list[0])+'</small></span><b aria-hidden="true">›</b></button>';
  }
  const featured=s=>{const all=signable(s),list=all.slice(0,3);return list.length?'<h3 class="open-title"><span>Ready to sign now</span><span>'+all.length+'</span></h3><div class="featured">'+list.map(f=>'<button data-profile="'+esc(f.id)+'">'+face(f)+'<span class="fighter-name">'+esc(f.name)+'</span><small>'+E.CLASSES[f.loadout].name+' · '+f.age+'</small><span class="rating">'+E.overall(f)+'</span><em>'+C.terms(s,f.id,1).wage+' dn a week</em></button>').join('')+'</div>':'';};

  /* ---- This week ---- */
  function bout(s,b){
    const side=id=>{const f=C.fighter(s,id);return '<div>'+face(f)+'<strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+'</small></div>';};
    return '<div class="bout">'+side(b.fighterId)+'<span>against</span>'+side(b.opponentId)+'</div>';
  }
  // The choice of the week, if there is one. Every answer says what it does.
  function dilemma(s){
    const d=C.dilemma(s);if(!d)return '';
    return '<section class="dilemma" aria-label="Decision"><h2>'+esc(d.title)+'</h2><div class="dilemma-text">'+(d.people.length?face(C.fighter(s,d.people[0])):'')+'<p>'+esc(d.text)+'</p></div>'+
      d.options.map((o,i)=>'<button data-decide="'+i+'"'+(o.error?' disabled':'')+'><strong>'+esc(o.label)+'</strong><small>'+esc(o.effect)+'</small>'+(o.error?'<small class="unmet">'+esc(o.error)+'</small>':'')+'</button>').join('')+
      '<p class="muted">No answer by next week means “'+esc(d.options[d.options.length-1].label)+'”.</p></section>';
  }
  function tasks(s){
    const roster=C.roster(s),list=[],add=(when,to,text)=>{if(when)list.push('<li><button data-'+to+'>'+text+'<span aria-hidden="true">›</span></button></li>');};
    const upgrades=Object.keys(M.FACILITIES).filter(k=>!M.upgradeError(s,k)),talks=C.talks(s);
    add(upgrades.length,'place="'+upgrades[0]+'"','You can afford '+plural(upgrades.length,'upgrade'));
    add(s.school.reports>=1,'place="scouts"',plural(Math.floor(s.school.reports),'scouting report')+' to use');
    add(talks.length,'to="schoolView"',plural(talks.length,'contract')+' to renew this year');
    const low=roster.filter(f=>Mood.band(f).tone==='low'),promised=roster.filter(f=>f.promise!==null&&!Mood.booked(s,f)).sort((a,b)=>a.promise-b.promise)[0];
    add(promised,'to="mapView"',promised&&esc(promised.name)+' was promised a match by week '+promised.promise);
    add(low.length,'place="barracks"',plural(low.length,'fighter')+' '+(low.length===1?'is':'are')+' unhappy');
    const hurt=roster.filter(f=>C.readyWeek(s,f.id)>s.week);
    add(hurt.length,'place="barracks"',plural(hurt.length,'fighter')+' recovering');
    return list.length?'<ul class="tasks">'+list.join('')+'</ul>':'';
  }
  function week(s){
    const due=C.due(s);
    const cup=Cup.note(s),now=Cup.waiting(s);
    return Belt.offers(s)+(now?cup:'')+dilemma(s)+'<h2>This week</h2>'+(due.length?bout(s,due[0])+'<button class="primary" data-match="'+due[0].id+'">Go to the match</button>'+(due.length>1?goTo('calendarView',plural(due.length-1,'more match').replace('matchs','matches')+' this week'):''):'<p>'+(time(s)==='night'?'This week’s matches are done.':'No match is booked for this week.')+'</p>'+goTo('mapView','Choose a match',now?'':'primary'))+(now?'':cup)+Tour.note(s)+recruit(s)+tasks(s)+S.aim(s);
  }
  // The strip under the scene on a phone, where the panel is closed at first.
  function strip(s){
    const [b]=C.due(s),name=id=>esc(C.fighter(s,id).name.split(' ')[0]);
    return recruit(s)+'<button data-week><small>This week'+(Cup.waiting(s)?' · <b class="unmet">Schools Cup tie</b>':Belt.open(s)?' · <b class="unmet">Title match offered</b>':C.dilemma(s)?' · <b class="unmet">1 choice to make</b>':'')+'</small>'+(b?name(b.fighterId)+' v '+name(b.opponentId):time(s)==='night'?'Matches done':'No match booked')+'</button>'+(b?'<button class="primary" data-match="'+b.id+'">Fight</button>':Cup.waiting(s)?goTo('cupView','Name your team','primary'):goTo('mapView','Choose a match','primary'));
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
  return {signable,featured,place,week,strip,signs,time,fightTime,scene};
})(Arena,Economy,Career,SchoolView,Art,Morale,TitleView,TournamentView,CupView,Interest);
