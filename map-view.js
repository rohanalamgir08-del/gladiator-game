/* Matches: the map of the four regions with its events, and the schedule of booked matches.
   Builds HTML and draws the map; game.js wires the buttons. circuits.js has the rules. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./circuits.js'),require('./career.js'),require('./school-view.js'),require('./world-view.js'),require('./title-view.js'),require('./tournament-view.js'),require('./cup-view.js'));
  else root.MapView=factory(root.Arena,root.People,root.Economy,root.Circuits,root.Career,root.SchoolView,root.WorldView,root.TitleView,root.TournamentView,root.CupView,Art,MapArt); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Ring,C,S,V,Belt,Tour,Cup,A,Land){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  // region null shows every region; fighter and week '' mean any; open is the event looked into.
  const start=s=>({region:s.school.region,fighter:'',week:'',open:null});
  const name=(s,id)=>esc(s.fighters[id].name);
  const face=f=>A?'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const badge=o=>'<span class="circuit c-'+(Ring.level(o).id||'show')+'">'+Ring.level(o).name+'</span>';
  const levelBadge=f=>badge({circuit:Ring.reached(f)});
  const place=(s,o)=>esc(o.venue)+(o.town&&!o.venue.includes(o.town)?', '+esc(o.town):'');
  const host=(s,o)=>!o.host?'':o.host===s.school.id?'Held at your own school':'Hosted by '+esc(V.schoolName(s,o.host));
  const open=(s,o)=>C.roster(s).filter(f=>!C.eligibility(s,f.id,o));

  /* ---- A fighter's climb ---- */
  function next(s,f){
    const n=Ring.reached(f)+1;if(n>=Ring.LEVELS.length)return 'Nothing is closed to them.';
    return 'For '+Ring.LEVELS[n].name+': '+Ring.needs(s,f,n,M.rank(s,f)).map(x=>'<span class="'+(x.ok?'met':'unmet')+'">'+(x.ok?'✓ ':'')+x.text.toLowerCase()+' ('+x.now+')</span>').join(', ')+'.';
  }

  /* ---- Filters and the list of events ---- */
  function picker(s,view){
    const option=(v,label,now)=>'<option value="'+esc(v)+'"'+(String(v)===String(now)?' selected':'')+'>'+esc(label)+'</option>';
    return '<div class="filters map-filters"><label>Fighter<select data-map="fighter">'+option('','Any of yours',view.fighter)+C.roster(s).map(f=>option(f.id,f.name+' · '+Ring.LEVELS[Ring.reached(f)].name,view.fighter)).join('')+'</select></label><label>Week<select data-map="week">'+option('','Next four weeks',view.week)+Array.from({length:C.RULES.horizon},(_,i)=>s.week+i).map(w=>option(w,'Week '+w+(w===s.week?' (now)':''),view.week)).join('')+'</select></label></div>';
  }
  const inWeek=(view,o)=>!view.week||o.week===Number(view.week);
  // What one row says about entering: the chosen fighter's answer, or how many of yours could go.
  function status(s,view,o){
    if(o.booking)return '<small class="'+(o.booking.status==='missed'?'unmet':'met')+'">'+({booked:'Booked: ',completed:'Fought: ',missed:'Missed: '}[o.booking.status])+name(s,o.booking.fighterId)+'</small>';
    if(view.fighter){const error=C.eligibility(s,view.fighter,o);return error?'<small class="unmet">'+esc(error)+'</small>':'<small class="met">'+name(s,view.fighter)+' can enter</small>';}
    const n=open(s,o).length;return n?'<small class="met">'+plural(n,'fighter')+' can enter</small>':'<small class="unmet">None of yours can enter</small>';
  }
  function row(s,view,o){
    const f=s.fighters[o.opponentId],on=view.open===o.id;
    return '<div class="event'+(on?' open':'')+'"><button class="event-head" data-event="'+o.id+'" aria-expanded="'+on+'"><span class="row-main">'+badge(o)+' <strong>'+place(s,o)+'</strong><small>Week '+o.week+(o.week===s.week?', now':'')+(view.region?'':' · '+esc(o.region))+' · against '+esc(f.name)+', '+E.CLASSES[f.loadout].name+'</small>'+status(s,view,o)+'</span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span><span class="row-side"><strong>'+Ring.prize(o,f)+'</strong><small>dn prize</small></span></button>'+(on?details(s,view,o):'')+'</div>';
  }
  function details(s,view,o){
    const x=Ring.level(o),f=C.fighter(s,o.opponentId),b=o.booking;
    const about='<div class="event-foe">'+face(f)+'<div><button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button><small>'+E.CLASSES[f.loadout].name+' · '+esc(V.schoolName(s,f.schoolId))+'<br>'+f.record.win+' won, '+f.record.loss+' lost'+(f.record.draw?', '+f.record.draw+' drawn':'')+(M.isRanked(s,f)?' · #'+M.rank(s,f)+' in the world':' · Unranked')+'</small></div></div>'+(C.feud(s,f.id)?'<p class="heat">'+C.HEAT[C.feud(s,f.id)]+' of your school · crowd takings +'+Math.round(M.GRUDGE_CROWD*100)+'%</p>':'')+
      '<p class="muted">'+x.desc+(host(s,o)?' '+host(s,o)+'.':'')+'</p>'+
      '<ul class="rewards"><li>Prize <b>'+Ring.prize(o,f)+' dn</b> to win, '+Ring.prize(o,f,'loss')+' dn if you lose</li><li>Crowd takings <b>×'+x.crowd+'</b> of the usual</li>'+(x.fame?'<li>Extra popularity <b>+'+x.fame+'</b> to win</li>':'')+'</ul>';
    if(b)return '<div class="event-body">'+about+booking(s,b)+'</div>';
    const own=[...C.roster(s)].sort((a,b)=>(b.id===view.fighter)-(a.id===view.fighter)||P.grudge(b,f.id)-P.grudge(a,f.id)||E.overall(b)-E.overall(a)),errors=new Map(own.map(a=>[a.id,C.eligibility(s,a.id,o)]));
    const can=own.filter(a=>!errors.get(a.id)),cannot=own.filter(a=>errors.get(a.id));
    const line=a=>{const heat=P.grudge(a,f.id),near=C.tight(s,a.id,o);
      return '<li><span class="row-main"><strong>'+esc(a.name)+'</strong> '+levelBadge(a)+'<small>'+E.CLASSES[a.loadout].name+' · '+E.overall(a)+' overall</small>'+(heat?'<small class="heat">'+P.GRUDGES[heat]+' · crowd takings +'+Math.round(heat*M.GRUDGE_CROWD*100)+'%</small>':'')+(near?'<small class="unmet">Also booked in week '+near.week+'. Recovery takes 1 to 3 weeks, so the later match may be missed.</small>':'')+'</span><button class="primary" data-book="'+o.id+'" data-with="'+esc(a.id)+'">Book</button></li>';};
    return '<div class="event-body">'+about+'<h4>Send a fighter</h4>'+(can.length?'<ul class="entrants">'+can.map(line).join('')+'</ul>':'<p class="unmet">None of your fighters can enter.</p>')+
      (cannot.length?'<details'+(can.length?'':' open')+'><summary>'+plural(cannot.length,'fighter')+' cannot enter</summary><ul class="entrants">'+cannot.map(a=>'<li><span class="row-main"><strong>'+esc(a.name)+'</strong> '+levelBadge(a)+'<small class="unmet">'+esc(errors.get(a.id))+'</small></span></li>').join('')+'</ul></details>':'')+'</div>';
  }
  function booking(s,b){
    const now=b.week===s.week;
    if(b.status!=='booked')return '<p><strong>'+name(s,b.fighterId)+'</strong> · '+(b.status==='completed'?'<span class="'+b.outcome+'">'+{win:'Won',loss:'Lost',draw:'Drew'}[b.outcome]+'</span>':'Missed, still recovering. No loss is recorded.')+'</p>';
    return '<div class="booking-actions">'+(now?'<button class="primary" data-play="'+b.id+'">Watch match</button><button data-sim="'+b.id+'">Simulate</button>':'')+(b.cup?'<button data-to="cupView">See the tie</button>':'<button data-cancel="'+b.id+'">'+(b.title||b.tour?'Withdraw':'Cancel booking')+'</button>')+'</div>';
  }

  /* ---- The map page ---- */
  function region(s,id){
    const r=s.regions.find(r=>r.id===id),homes=[s.school,...Object.values(s.schools)].filter(h=>h.region===id),best=M.rankings(s,f=>f.region===id)[0];
    return {about:'<div class="region-head"><h2>'+esc(id)+'</h2><button data-region="">See all regions</button></div><p>'+esc(r.desc)+' Known for '+r.classes.map(c=>E.CLASSES[c].name).join(' and ')+'.</p>',places:'<details class="places"><summary>Arenas and schools</summary><ul>'+Ring.arenas(s,id).reverse().map(a=>'<li>'+badge(a)+' <strong>'+place(s,a)+'</strong>'+(a.host?'<small>'+host(s,a)+'</small>':'')+'</li>').join('')+'</ul><p class="muted">'+plural(homes.length,'school')+'.'+(best?' Highest ranked from here: <button class="link" data-profile="'+esc(best.id)+'">'+esc(best.name)+'</button>.':'')+'</p></details>'};
  }
  function rules(s){
    const roster=C.roster(s);
    return '<details class="ladder"><summary>How the circuits work</summary><p>Every fighter climbs alone, by career wins and world ranking. Once qualified they keep the level for good, and may still enter lower events for smaller rewards. Rivals follow the same rules.</p>'+Ring.LEVELS.map((x,n)=>'<div class="rung"><p>'+badge({circuit:n})+' '+(x.wins?x.wins+' career wins, top '+x.top+' in the world and '+x.overall+' overall':'Open to everybody')+'</p><small>'+x.desc+' Opponents around '+x.standard+' overall. Prize ×'+x.prize+', crowd ×'+x.crowd+', XP ×'+x.xp+(x.fame?', popularity +'+x.fame:'')+'.</small><small>Yours: '+(roster.filter(f=>Ring.reached(f)===n).map(f=>esc(f.name.split(' ')[0])).join(', ')||'nobody yet')+'</small></div>').join('')+'<p class="muted">You can enter events in any region, with no cost to travel. These numbers are a first version and will be tuned.</p></details>';
  }
  function page(s,view){
    if(view.fighter&&!C.inSchool(s,view.fighter))view.fighter='';
    if(view.week&&Number(view.week)<s.week)view.week='';
    const events=C.offers(s).filter(o=>inWeek(view,o)&&(!view.region||o.region===view.region)),f=view.fighter&&s.fighters[view.fighter];
    // Across all regions only events that can be entered are listed, or it would be too long to read.
    const usable=o=>f?o.booking?.fighterId===f.id||!C.eligibility(s,f.id,o):o.booking||open(s,o).length,list=view.region?events:events.filter(usable),hidden=events.length-list.length;
    const due=C.due(s),here=view.region?region(s,view.region):{about:'<h2>All regions</h2><p>Tap a region on the map to see its arenas and every event there.</p>',places:''};
    return Belt.offers(s)+(due.length?'<div class="due"><span>This week: <strong>'+name(s,due[0].fighterId)+'</strong> against <strong>'+name(s,due[0].opponentId)+'</strong>'+(due.length>1?' and '+(due.length-1)+' more':'')+'</span><button class="primary" data-play="'+due[0].id+'">Watch match</button></div>':'')+
      here.about+picker(s,view)+(f?'<p class="climb">'+levelBadge(f)+' '+esc(f.name)+'. '+next(s,f)+'</p>':'')+
      '<div class="events">'+(list.map(o=>row(s,view,o)).join('')||'<p class="muted">No events here'+(f?' for '+esc(f.name):'')+' in that time.</p>')+'</div>'+
      (hidden?'<p class="muted">'+plural(hidden,'more event')+' you cannot enter now. Pick a region to see why.</p>':'')+here.places+rules(s);
  }
  // Region names on the map, with how many events your fighters, or the chosen one, can enter there.
  const signs=(s,view)=>s.regions.map(r=>{
    const n=C.offers(s).filter(o=>o.region===r.id&&inWeek(view,o)&&!o.booking&&(view.fighter?!C.eligibility(s,view.fighter,o):open(s,o).length)).length;
    return '<button class="sign" data-region="'+esc(r.id)+'" aria-pressed="'+(r.id===view.region)+'">'+esc(r.id)+' <b aria-label="'+plural(n,'event')+' to enter">'+n+'</b></button>';
  }).join('');

  /* ---- The schedule ---- */
  function schedule(s){
    const weeks=Array.from({length:C.RULES.horizon},(_,i)=>s.week+i),offers=C.offers(s);
    return Belt.offers(s)+weeks.map(w=>{
      const list=s.bookings.filter(b=>b.week===w),free=offers.filter(o=>o.week===w&&!o.booking&&open(s,o).length).length;
      return '<section class="schedule-week"><h3>Week '+w+(w===s.week?' · now':'')+'</h3>'+list.map(b=>{
        const side=id=>{const f=C.fighter(s,id);return '<div>'+face(f)+'<button class="link" data-profile="'+esc(id)+'">'+esc(f.name)+'</button><small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+'</small></div>';},heat=C.grudge(s,b);
        return '<article class="opportunity"><p>'+badge(b)+' '+place(s,b)+'<span class="muted">, '+esc(b.region)+'</span></p><div class="bout">'+side(b.fighterId)+'<span>against</span>'+side(b.opponentId)+'</div>'+(b.tour||b.cup?'<p class="belt">'+(b.cup?Cup:Tour).label(b)+'</p>':'')+(b.status==='booked'&&Tour.tired(s,b)?'<p class="unmet">'+esc(Tour.tired(s,b))+'</p>':'')+(b.status==='booked'&&heat?'<p class="heat">'+P.GRUDGES[heat]+' · crowd takings +'+Math.round(heat*M.GRUDGE_CROWD*100)+'%</p>':'')+(b.status==='booked'?'<p class="muted">Prize '+Ring.prize(b,s.fighters[b.opponentId])+' dn to win</p>':'')+booking(s,b)+(b.title&&b.status==='booked'?'<small class="muted">Withdrawing: '+Belt.refusal(s,b.title)+'</small>':'')+'</article>';
      }).join('')+(free?'<button class="find" data-find-week="'+w+'">'+(list.length?'':'Nothing booked. ')+plural(free,'event')+' your fighters can enter<span aria-hidden="true">›</span></button>':list.length?'':'<p class="muted">Nobody is free to fight.</p>')+'</section>';
    }).join('')+'<h2>Your fighters’ climb</h2>'+[...C.roster(s)].sort((a,b)=>Ring.reached(b)-Ring.reached(a)||E.overall(b)-E.overall(a)).map(f=>'<div class="climber"><div><p><strong>'+esc(f.name)+'</strong> '+levelBadge(f)+'</p><small>'+next(s,f)+'</small></div><button data-find="'+esc(f.id)+'" aria-label="Find events for '+esc(f.name)+'">Find events</button></div>').join('');
  }

  /* ---- The drawing: redrawn when its size or the time of day changes ---- */
  function map(canvas,hour,placed){
    const box=canvas.parentElement;let key='';
    function draw(){
      const {clientWidth:w,clientHeight:h}=box;if(!w||!h)return;
      const unit=w<700?2:3,W=Math.ceil(w/unit),H=Math.ceil(h/unit),now=[W,H,hour()].join();
      if(now!==key){key=now;Land.draw(W,H,hour()).to(canvas);canvas.style.width=W*unit+'px';canvas.style.height=H*unit+'px';}
      placed(Land.PLACES);
    }
    new ResizeObserver(draw).observe(box);return {draw};
  }
  return {start,page,signs,schedule,map,badge,levelBadge,next,place};
});
