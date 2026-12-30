/* The school grounds: a drawn scene whose buildings are buttons, and the panel beside it.
   Builds HTML and draws the scene; game.js wires the buttons. */
const HomeView=(function(E,M,C,S,A,Mood,Belt,Cup,Events,Interest,Starts,Icon,Temper,Info,Page,Wall,Supper,Road,T,Gate){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const PLACES={training:'Training yard',medical:'Infirmary',road:'The road',barracks:'Barracks',scouts:'Scouts’ tower',gate:'Main gate'};
  const LISTED=5; // Most fighters shown in one building.
  const facility=k=>Object.hasOwn(M.FACILITIES,k);
  const face=f=>'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const person=(s,f,note)=>'<button class="world-row" data-profile="'+esc(f.id)+'">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+note+'</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong></span></button>';
  const goTo=(view,label,cls='',group='')=>'<button class="'+cls+'" data-to="'+view+'"'+(group?' data-group="'+group+'"':'')+'>'+label+'</button>';

  /* ---- One building ---- */
  function building(s,k){
    const n=M.level(s,k),x=M.FACILITIES[k],error=M.upgradeError(s,k);
    return '<p class="level">Level '+n+' of '+M.MAX_LEVEL+'</p><p>'+x.effect(n)+'</p>'+(n>=M.MAX_LEVEL?'<p class="muted">Fully upgraded.</p>':'<p class="muted">Level '+(n+1)+': '+x.effect(n+1)+'</p>'+'<button class="primary" data-upgrade="'+k+'"'+(error?' disabled':'')+'>Upgrade for '+S.coin(M.COSTS[n+1])+'</button>'+(error?'<p class="unmet">'+esc(error)+'</p>':''));
  }
  const byPotential=(s,a,b)=>M.scoutPotential(s,b)[1]-M.scoutPotential(s,a)[1]||a.age-b.age;
  // The tower when no free agent would come: who is closest, and what would change their mind.
  function nobody(s){
    const near=C.market(s).map(f=>({f,x:Interest.of(s,f,s.school)})).sort((a,b)=>b.x.total-a.x.total||E.overall(b.f)-E.overall(a.f))[0];
    if(!near)return '<p>Nobody is for hire right now. New ones arrive through the year.</p>';
    return '<p>Nobody wants to join you yet.</p><h3>Closest to saying yes</h3>'+person(s,near.f,'Interest '+near.x.total+' of '+Interest.RULES.signs)+'<p class="muted">'+esc(Interest.advice(s,near.f,s.school,near.x))+' New fighters also arrive through the year.</p>';
  }
  const INSIDE={
    barracks:s=>'<p class="muted">'+C.places(s)+'</p>'+C.roster(s).map(x=>C.fighter(s,x.id)).sort((a,b)=>E.overall(b)-E.overall(a)).map(f=>person(s,f,E.CLASSES[f.loadout].name+' · Age '+f.age+' · '+(C.readyWeek(s,f.id)>s.week?'Recovering to week '+C.readyWeek(s,f.id):'Ready')+' '+S.morale(f))).join('')+goTo('tableView','See the table'),
    scouts:s=>{
      const all=C.willing(s).map(f=>({f,block:C.terms(s,f.id,1).error})).sort((a,b)=>!!a.block-!!b.block||byPotential(s,a.f,b.f)),list=all.slice(0,LISTED);
      if(!list.length)return nobody(s)+goTo('marketView','See everyone for hire');
      const shared=list.every(x=>x.block&&x.block===list[0].block)?list[0].block:''; // One reason for everybody is said once.
      return '<p>'+(all.length===1?'1 fighter for hire wants':all.length+' fighters for hire want')+' to join you.'+(all.some(x=>x.block)&&!shared?' You can sign '+all.filter(x=>!x.block).length+' of them now.':'')+'</p>'+(shared?'<p class="unmet">'+esc(shared)+'</p>':'')+
        list.map(({f,block})=>person(s,f,E.CLASSES[f.loadout].name+' · Age '+f.age+' · '+M.wage(f)+' dn a week</small><small>'+(M.known(s,f)?'Can reach ':'Could reach ')+S.potential(s,f)+(block&&!shared?'</small><small class="unmet">'+esc(block):''))).join('')+
        (all.length>LISTED?goTo('marketView','See all '+all.length,'','willing'):'')+
        '<p class="muted">'+(s.school.reports>=1?plural(Math.floor(s.school.reports),'scouts’ report')+' to use. Open a fighter to spend one and learn exactly how good they can become.':'No scouts’ reports left. A new one arrives every '+M.RULES.reportEvery+' weeks.')+'</p>';
    },
    road:s=>Road.page(s),
    gate:s=>{
      const list=signable(s).slice(0,LISTED);
      return '<h3>Fighters you can sign now</h3>'+(list.map(f=>person(s,f,E.CLASSES[f.loadout].name+' · Age '+f.age+' · '+C.terms(s,f.id,1).wage+' dn a week')).join('')||'<p class="muted">Nobody will sign with your current budget and places.</p>')+goTo('marketView','See everyone for hire');
    }
  };
  const place=(s,k)=>'<h2>'+PLACES[k]+'</h2>'+(facility(k)?building(s,k):INSIDE[k](s))+(k==='training'?goTo('trainingView','Train your fighters'):k==='road'?goTo('calendarView','Choose a match'):'');

  // Free agents who would sign today, best first.
  const signable=s=>{const now=C.today(s);return C.fullError(s)?[]:C.market(now).filter(f=>!C.terms(now,f.id,1).error).sort((a,b)=>E.overall(b)-E.overall(a));};

  /* ---- This week ---- */
  function bout(s,b){
    const side=id=>{const f=C.fighter(s,id);return '<div>'+face(f)+'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button><small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+'</small><small>Age '+f.age+'</small></div>';};
    return '<div class="bout">'+side(b.fighterId)+'<span>against</span>'+side(b.opponentId)+'</div>';
  }
  // Whoever stays or goes is worth a picture, and so is the day it pays off. A knock has a scene of its own: gate-view.js.
  const staged=d=>!!A&&(['stays','goes','sword'].includes(d.step)||d.end==='won'),pictures=new Map();
  // Somebody alone on the sand, lifting a sword made of wood.
  function ceremony(f){
    const {figure,RAMP}=A.kit,p=A.arenaBack(180,84,'day'),x=90,y=78,[hx,hy]=A.POSE.win.hw;
    figure(p,{...A.features(f),cls:'Home'},x,y,1,A.POSE.win);
    p.cap(x+hx-1,y+hy+5,x+hx+3,y+hy-14,1.6,1.1,RAMP.wood);p.cap(x+hx-4,y+hy-1,x+hx+5,y+hy+1,1.1,1.1,RAMP.gold);
    return p;
  }
  function stage(s,d){
    if(!staged(d))return '';
    const f=C.fighter(s,d.people[0]),won=d.end==='won',free=d.step==='sword',key=won?'won:'+f.id:free?'free:'+f.id:'gate';
    if(!pictures.has(key))pictures.set(key,(won?A.arena(180,84,'day',[f],['win']):free?ceremony(f):A.gate(180,84,'day')).to(document.createElement('canvas')).toDataURL());
    return '<div class="stage" style="background-image:url('+pictures.get(key)+')">'+(won||free?'':'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>')+'</div>';
  }
  // The choice of the week, if there is one. Every answer says what it does.
  function dilemma(s,met){
    const d=C.dilemma(s);if(!d)return '';
    if(d.step==='knock')return Gate.card(s,met===d.people[0]);
    return '<section class="dilemma" aria-label="Decision"><h2>'+esc(d.title)+'</h2>'+stage(s,d)+'<div class="dilemma-text">'+(d.people.length&&!staged(d)?face(C.fighter(s,d.people[0])):'')+'<p>'+esc(d.text)+'</p></div>'+(d.facts?'<div class="profile-stats gate-facts">'+d.facts.map(([k,v])=>'<div><span>'+k+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div>':'')+(d.kind==='vow'?Page.tablet(s,s.fighters[d.people[0]]):d.kind==='gamble'?Page.fame(s,s.fighters[d.people[0]]):'')+
      d.options.map((o,i)=>'<button data-decide="'+i+'"'+(o.error?' disabled':'')+'><strong>'+esc(o.label)+'</strong><small>'+esc(o.effect)+'</small>'+(o.error?'<small class="unmet">'+esc(o.error)+'</small>':'')+'</button>').join('')+
      (d.end?'':'<p class="muted">No answer by next week means “'+esc(d.options[d.options.length-1].label)+'”.</p>')+'</section>';
  }
  function tasks(s){
    const roster=C.roster(s),list=[],add=(when,to,text)=>{if(when)list.push('<li><button data-'+to+'>'+text+'<span aria-hidden="true">›</span></button></li>');};
    const promised=roster.filter(f=>f.promise!==null&&!Mood.booked(s,f)).sort((a,b)=>a.promise-b.promise)[0];
    const wanted=S.tempted(s);
    add(wanted.length,'to="schoolView"',wanted.length===1?esc(wanted[0].name)+' has an offer from a rival':wanted.length+' of your stars have offers from rivals');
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
  // One voice a week: the street wall or the barracks, in turn.
  const voice=s=>s.week%2&&Wall.teaser(s)||overheard(s)||Wall.teaser(s);
  // met: the visitor the player has already opened the gate to.
  function week(s,met){
    const due=C.due(s);
    const now=Cup.waiting(s);
    const choice=dilemma(s,met),gate=C.dilemma(s)?.step==='knock'||s.dilemmas.now?.kind==='gate'; // Nobody is kept waiting outside.
    return (gate?choice:'')+Road.letters(s)+Belt.offers(s)+(now||Cup.news(s)?Cup.note(s):'')+(gate?'':choice)+Supper.invite(s)+'<h2>This week</h2>'+(due.length?bout(s,due[0])+goTo('calendarView','Open this week’s matches','primary')+(due.length>1?'<p class="muted">And '+plural(due.length-1,'more match').replace('matchs','matches')+' this week.</p>':''):'<p>'+(time(s)==='night'?'This week’s matches are done.':'No match is booked for this week.')+'</p>'+goTo('calendarView','Choose a match',now?'':'primary'))+tasks(s)+unspent(s)+voice(s)+Events.short(s)+S.aim(s);
  }
  // Who has XP worth spending, the most first. A tap opens their upgrades.
  function unspent(s){
    const list=C.roster(s).map(x=>C.fighter(s,x.id)).filter(T.worth).sort((a,b)=>b.xp-a.xp);
    return list.length?'<div class="unspent" role="group" aria-label="XP to spend"><span class="unspent-title">XP to spend</span><div>'+list.map(f=>'<button data-spend="'+esc(f.id)+'">'+face(f)+'<span>'+esc(f.name.split(' ')[0])+'<b>'+f.xp.toLocaleString('en-US')+' XP</b></span></button>').join('')+'</div></div>':'';
  }
  // Under the scene on a phone: one line, which opens the panel, and one large button.
  function strip(s){
    const [b]=C.due(s),name=id=>'<span data-name="'+esc(id)+'">'+esc(C.fighter(s,id).name.split(' ')[0])+'</span>';
    return unspent(s)+'<button data-week><small>'+(C.dilemma(s)?.step==='knock'?'<b class="unmet">Somebody at the gate</b>':Cup.waiting(s)?'<b class="unmet">Schools Cup tie</b>':Cup.deciding(s)?'<b class="unmet">Selection Day</b>':Belt.open(s)?'<b class="unmet">Title match offered</b>':C.called(s).length?'<b class="unmet">A summons</b>':C.dilemma(s)?'<b class="unmet">1 choice to make</b>':'This week')+'</small>'+(b?name(b.fighterId)+' v '+name(b.opponentId):time(s)==='night'?'Matches done':'No match booked')+' <span aria-hidden="true">›</span></button>'+(b?goTo('calendarView','To the matches','primary'):Cup.waiting(s)?goTo('cupView','To the Schools Cup','primary'):Cup.deciding(s)?goTo('cupView','Hear the decision','primary'):goTo('calendarView','Choose a match','primary'));
  }
  // What can be done in each building hangs on its sign: [number, word, class]. The words need a wide screen.
  function news(s,k){
    const roster=C.roster(s),low=roster.filter(f=>Mood.band(f).tone==='low').length,rest=roster.filter(f=>C.readyWeek(s,f.id)>s.week).length;
    if(k==='road')return [C.called(s).length,'called','good'];
    if(k==='gate')return [signable(s).length,'to sign','good'];
    if(k==='scouts')return [Math.floor(s.school.reports),'to scout',''];
    if(k==='barracks')return low?[low,'unhappy','bad']:[rest,'resting','rest'];
    return [0];
  }
  const signs=(s,open)=>Object.entries(PLACES).map(([k,name])=>{
    const [n,word,cls]=news(s,k),up=facility(k)&&!M.upgradeError(s,k);
    return '<button class="sign" data-place="'+k+'" aria-pressed="'+(k===open)+'">'+name+(facility(k)?' <b class="level" aria-label="level '+M.level(s,k)+'">'+M.level(s,k)+'</b>':'')+(n?' <b class="badge '+cls+'">'+n+'<span> '+word+'</span></b>':up?' <b class="badge up" role="img" aria-label="You can upgrade it">▲</b>':'')+'</button>';
  }).join('');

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
})(Arena,Economy,Career,SchoolView,Art,Morale,TitleView,CupView,EventsView,Interest,Starts,IconArt,Temper,InfoView,FighterView,WallView,SupperView,RoadView,TrainingView,GateView);
