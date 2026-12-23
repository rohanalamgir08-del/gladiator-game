/* Tournaments: the page that shows where you stand, what to do next and every bracket, the note at the school while your fighters are in one,
   and tournament wins on profiles. Builds HTML only; game.js wires the buttons. tournaments.js has the rules. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./career.js'),require('./world-view.js'),require('./title-view.js'),require('./economy.js'));
  else root.TournamentView=factory(root.Arena,root.People,root.Circuits,root.Titles,root.Tournaments,root.Career,root.WorldView,root.TitleView,root.Economy,Art); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,B,T,C,V,TV,M,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const link=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const names=list=>list.map(esc).join(', ').replace(/, ([^,]*)$/,' and $1');
  const own=(s,t)=>t.field.filter(id=>C.inSchool(s,id)&&T.alive(t,id));
  const weeksText=T.RULES.weeks.join(', ').replace(/, ([^,]*)$/,' and $1');

  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const face=f=>A?'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const last=f=>esc(f.name.split(' ').at(-1));
  const inWeeks=n=>n<=0?'this week':n===1?'next week':'in '+n+' weeks';
  const round=n=>T.ROUNDS[n].toLowerCase();
  const CUP=['.#######.','#.#####.#','#.#####.#','.#.###.#.','..#####..','...###...','....#....','...###...','..#####..'];
  const cup='<svg class="cup" viewBox="0 0 9 9" aria-hidden="true">'+CUP.map((r,y)=>[...r].map((c,x)=>c==='#'?'<rect x="'+x+'" y="'+y+'" width="1.03" height="1.03"/>':'').join('')).join('')+'</svg>';
  const tone=key=>T.isClass(key)?'class':key;
  const short=key=>T.name(key).replace(' Tournament','');

  /* ---- Where the player stands ----
     Everything at the top of the page follows from this: the drawing, the headline and what to do.
     phase is 'ahead' before a draw, 'on' while rounds are fought, and 'over' until the year ends. */
  function standing(s){
    const now=s.tours.now,busy=now.some(t=>!t.winner),over=!busy&&now.length>0&&now[0].year===P.yearOf(s.week);
    const mine=T.open(s).filter(x=>[x.bout.a,x.bout.b].some(id=>C.inSchool(s,id))).sort((a,b)=>a.week-b.week||T.keys(a.t.year).indexOf(a.key)-T.keys(b.t.year).indexOf(b.key));
    return {phase:busy?'on':over?'over':'ahead',mine,next:T.nextDraw(s)};
  }
  const booked=(s,x)=>s.bookings.find(b=>b.tour===x.key&&b.status==='booked'&&[b.fighterId,b.opponentId].includes(x.bout.a));
  const through=s=>s.tours.now.filter(t=>!t.winner).flatMap(t=>t.rounds.at(-1).filter(b=>b.winner&&C.inSchool(s,b.winner)).map(b=>({t,id:b.winner,round:t.rounds.length})));
  // Who a fighter who has won their match will meet: the other half of the next pair.
  const rivalBout=(t,id)=>{const list=t.rounds.at(-1),i=list.findIndex(b=>b.winner===id);return list[i^1];};
  // Your fighters with a place if the draw were held now, best tournament first: {id, key, seed}.
  const inLine=(s,places)=>places.flatMap(({key,ids})=>ids.length<T.RULES.size?[]:ids.map((id,i)=>({id,key,seed:i+1})).filter(x=>C.inSchool(s,x.id)));

  function plate(s,id,t){
    const f=s.fighters[id],r=f.record;
    return '<div class="plate'+(C.inSchool(s,id)?' mine':'')+'">'+face(f)+'<div>'+link(s,id)+'<small>'+E.CLASSES[f.loadout].name+' · '+(C.inSchool(s,id)?'your school':esc(V.schoolName(s,f.schoolId)))+'</small><small><b>'+E.overall(f)+'</b> overall · '+r.win+'–'+r.loss+(r.draw?'–'+r.draw:'')+(t?' · seed '+t.seeds[id]:'')+'</small></div></div>';
  }
  const button=(attr,label,main)=>'<button '+attr+(main?' class="primary"':'')+'>'+label+'</button>';
  // The headline, one sentence on what to do, and the buttons that do it.
  function lead(s,at){
    const {phase,mine,next}=at,box=(eyebrow,title,text,actions,plates='')=>'<section class="tour-lead" aria-label="What to do next"><p class="eyebrow">'+eyebrow+'</p><h2>'+title+'</h2>'+plates+'<div class="booking-actions">'+actions.join('')+'</div><div class="tour-words">'+text.map(x=>'<p>'+x+'</p>').join('')+'</div></section>';
    if(phase==='on'&&mine.length){
      const x=mine[0],{a,b}=x.bout,me=C.inSchool(s,a)?a:b,foe=me===a?b:a,both=C.inSchool(s,foe),due=x.week<=s.week,f=s.fighters[me],o=s.fighters[foe],gap=E.overall(o)-E.overall(f),bout=booked(s,x),others=mine.length-1;
      const plates='<div class="plates">'+plate(s,me,x.t)+'<span>against</span>'+plate(s,foe,x.t)+'</div>',ready=C.readyWeek(s,me);
      const stakes=x.round===2?'The winner takes the tournament'+(T.prizeTitle(x.key)?' and earns the next match for the '+B.name(T.prizeTitle(x.key)):'')+'.':'The winner goes through to the '+round(x.round+1)+' in week '+T.roundWeek(x.t,x.round+1)+'.';
      const odds=both?'Both are yours, so one of them goes through.':gap>3?last(o)+' is the stronger fighter, '+E.overall(o)+' to '+E.overall(f)+' overall. Plan for it.':gap<-3?last(f)+' is the favourite, '+E.overall(f)+' to '+E.overall(o)+' overall.':'They are closely matched, '+E.overall(f)+' to '+E.overall(o)+' overall.';
      const more=others>0?plural(others,'more match').replace('matchs','matches')+' of yours in this round.':'';
      if(due&&bout)return box(T.ROUNDS[x.round]+' · '+T.name(x.key)+' · this week',x.round===2?'It is time for the final':esc(f.name)+' fights now',[stakes+' '+odds,...(tired(s,bout)?['<span class="unmet">'+esc(tired(s,bout))+'</span>']:[]),...(more?[more]:[])],[button('data-play="'+bout.id+'"','Plan and watch the match',true),button('data-sim="'+bout.id+'"','Simulate')],plates);
      const rest=ready>x.week?'<span class="unmet">'+last(f)+' recovers only in week '+ready+' and would start tired.</span>':ready>s.week?last(f)+' has recovered by week '+ready+', in time for the round.':'Train '+last(f)+' and keep them rested, then press Next week until week '+x.week+'.';
      return box(T.ROUNDS[x.round]+' · '+T.name(x.key)+' · week '+x.week+', '+inWeeks(x.week-s.week),esc(f.name)+(x.round===2?' is in the final':' is up next'),[odds+' '+stakes,rest,...(more?[more]:[])],[button('data-train="'+esc(me)+'"','Train '+last(f),true),button('data-profile="'+esc(foe)+'"','Study '+last(o))],plates);
    }
    if(phase==='on'){
      const won=through(s),t=[...s.tours.now].find(t=>!t.winner),n=t.rounds.length-1;
      if(won.length){
        const {t,id,round:r}=won[0],b=rivalBout(t,id),f=s.fighters[id];
        return box('Through to the '+round(r)+' · '+T.name(t.key),esc(f.name)+' goes on',[b.winner?'':'The opponent will be '+link(s,b.a)+' or '+link(s,b.b)+', whose match is still to come.','The '+round(r)+' is in week '+T.roundWeek(t,r)+', '+inWeeks(T.roundWeek(t,r)-s.week)+'. Press Next week to go on.'].filter(Boolean),[button('data-train="'+esc(id)+'"','Train '+last(f),true)],'<div class="plates one">'+plate(s,id,t)+'</div>');
      }
      const entered=s.tours.now.some(t=>t.field.some(id=>C.inSchool(s,id)));
      return box(T.ROUNDS[n]+'s · week '+T.roundWeek(t,n)+', '+inWeeks(T.roundWeek(t,n)-s.week),entered?'Your fighters are out':'Nobody of yours has a place this year',['The rest is fought without you, and you can follow it below. The next draw is in week '+next+', '+inWeeks(next-s.week)+'.','Win matches until then: places go to the best ranked fighters of each circuit.'],[button('data-find=""','Find matches',true)]);
    }
    if(phase==='over'){
      const own=s.tours.now.find(t=>C.inSchool(s,t.winner)),t=own||s.tours.now[0],w=s.fighters[t.winner],title=T.prizeTitle(t.key),shot=title&&s.titles[title].shot===w.id;
      return box('Year '+t.year+' · all four are decided',own?esc(w.name)+' won the '+T.name(t.key):'This year’s winners are known',[own?(shot?'They have earned the next match for the '+B.name(title)+'.':'The win stays on their record for good.'):esc(w.name)+' took the '+T.name(t.key)+' for '+esc(V.schoolName(s,w.schoolId))+'.','The next draw is in week '+next+', '+inWeeks(next-s.week)+'. Every win until then moves your fighters towards a place.'],[button('data-find=""','Find matches',true)],'<div class="plates one">'+plate(s,w.id,t)+'</div>');
    }
    const line=inLine(s,at.places),soon=next-s.week,best=line[0];
    return box('The draw · week '+next+', '+inWeeks(soon),line.length?names(line.slice(0,3).map(x=>s.fighters[x.id].name))+(line.length>3?' and '+(line.length-3)+' more':'')+(line.length>1?' are':' is')+' in line for a place':'Win a place before the draw',
      [line.length?'The eight best ranked fighters of each circuit get in. Keep winning to hold '+(line.length>1?'these places':'the place')+' or to be seeded higher.':'The eight best ranked fighters of each circuit get in, and none of yours are among them yet. Your fighters below shows who is closest.','The rounds follow in weeks '+T.RULES.weeks.map(w=>next-T.RULES.draw+w).join(', ').replace(/, ([^,]*)$/,' and $1')+'.'],
      [button('data-find=""','Find matches',true)],best?'<div class="plates one">'+plate(s,best.id)+'</div>':'');
  }
  // Who stands in the arena at the top, and how: {fighters, poses, sign}.
  function stage(s){
    const at=standing(s),is=id=>s.fighters[id];
    if(at.phase==='on'&&at.mine.length){const x=at.mine[0],me=C.inSchool(s,x.bout.a)?x.bout.a:x.bout.b,foe=me===x.bout.a?x.bout.b:x.bout.a;return {fighters:[is(me),is(foe)],poses:['guard','guard'],sign:T.name(x.key)};}
    if(at.phase==='on'){const w=through(s)[0];if(w)return {fighters:[is(w.id)],poses:['win'],sign:T.name(w.t.key)};const t=s.tours.now.find(t=>!t.winner),b=t.rounds.at(-1).find(b=>!b.winner);return {fighters:[is(b.a),is(b.b)],poses:['guard','guard'],sign:T.name(t.key)};}
    if(at.phase==='over'){const t=s.tours.now.find(t=>C.inSchool(s,t.winner))||s.tours.now[0];return {fighters:[is(t.winner)],poses:['win'],sign:T.name(t.key)};}
    const best=inLine(s,T.places(s,P.yearOf(at.next)))[0];return {fighters:best?[is(best.id)]:[],poses:['idle'],sign:'Tournaments'};
  }

  /* ---- The season: the draw and three rounds, and where the year is ---- */
  function season(s,at){
    const first=at.phase==='on'?T.roundWeek(s.tours.now[0],0)-T.RULES.weeks[0]+T.RULES.draw:at.next,steps=[['Draw',first],...T.ROUNDS.map((name,n)=>[n<2?name+'s':name,first-T.RULES.draw+T.RULES.weeks[n]])];
    const done=at.phase==='on'?s.tours.now.find(t=>!t.winner).rounds.length:0;
    return '<ol class="season" aria-label="The season">'+steps.map(([name,week],i)=>'<li class="'+(i<done?'done':i===done?'next':'')+'"'+(i===done?' aria-current="step"':'')+'><i aria-hidden="true">'+(i<done?'✓':i+1)+'</i><strong>'+name+'</strong><small>'+(i<done?'done':i===done&&week-s.week<=9?inWeeks(week-s.week):'week '+week)+'</small></li>').join('')+'</ol>';
  }

  /* ---- Your fighters: who is in, and what the others still need ---- */
  // How a fighter without a place could get one: {text, far}, far is for sorting.
  function chase(s,f,places){
    if(f.retireWeek!==null)return {text:'Retires in week '+f.retireWeek,far:1e4};
    const at=Ring.reached(f),place=M.rank(s,f);
    if(!at)return {text:'First the Provincial circuit: '+Ring.needs(s,f,1,place).filter(x=>!x.ok).map(x=>x.text.toLowerCase()+' ('+x.now+')').join(', '),far:1000+Math.max(0,Ring.LEVELS[1].wins-f.record.win)};
    if(!place)return {text:'Needs '+M.RANKED_BOUTS+' matches, one of them in the last year, to be ranked',far:900};
    const key=Object.keys(T.KINDS).find(k=>T.KINDS[k].circuit===at),x=places.find(x=>x.key===key),least=x.ids.length===T.RULES.size&&s.fighters[x.ids.at(-1)];
    if(!least)return {text:'Waiting for enough fighters in the '+T.name(key),far:800};
    const gap=place-M.rank(s,least);
    return {text:'#'+place+' in the world. Pass '+esc(least.name)+' at #'+(place-gap)+' for the '+T.name(key),far:gap};
  }
  function people(s,at){
    const row=(f,text,kind,extra='')=>'<li class="'+kind+'">'+face(f)+'<span class="row-main">'+link(s,f.id)+'<small>'+text+'</small></span>'+extra+'</li>',rows=[],rest=[];
    for(const f of C.roster(s)){
      const t=at.phase==='ahead'?null:s.tours.now.find(t=>t.field.includes(f.id));
      if(t){
        const b=[...t.rounds].reverse().flatMap((list,i)=>list.filter(b=>[b.a,b.b].includes(f.id)).map(b=>({b,n:t.rounds.length-1-i})))[0],foe=b.b.a===f.id?b.b.b:b.b.a,key=' data-tour="'+t.key+'"';
        const text=t.winner===f.id?'Won the '+T.name(t.key):b.b.winner&&b.b.winner!==f.id?'Out in the '+round(b.n)+', '+T.name(t.key):b.b.winner?'Through to the '+round(b.n+1)+', week '+T.roundWeek(t,b.n+1):T.ROUNDS[b.n]+' in week '+T.roundWeek(t,b.n)+' against '+esc(s.fighters[foe].name);
        const alive=t.winner===f.id||T.alive(t,f.id);
        rows.push([alive?0:1,row(f,text,alive?'in':'out','<button'+key+' aria-label="See the '+T.name(t.key)+'">Bracket</button>')]);
      }else if(at.phase==='on')rest.push(f);
      else{const x=inLine(s,at.places).find(x=>x.id===f.id);
        if(x)rows.push([x.seed/100,row(f,'In line for the '+T.name(x.key)+', seed '+x.seed,'in','<button data-tour="'+x.key+'" aria-label="See the '+T.name(x.key)+'">Field</button>')]);
        else{const c=chase(s,f,at.places);rows.push([10+c.far,row(f,c.text,'near','<button data-find="'+esc(f.id)+'" aria-label="Find matches for '+esc(f.name)+'">Matches</button>')]);}}
    }
    rows.sort((a,b)=>a[0]-b[0]);const top=rows.filter((x,i)=>x[0]<10||i<4),more=rows.slice(top.length);
    return '<h3>'+(at.phase==='ahead'?'Your fighters':at.phase==='on'?'Your fighters this year':'Your fighters, this year and next')+'</h3>'+(top.length?'<ul class="entries">'+top.map(x=>x[1]).join('')+'</ul>':'')+(more.length?'<details class="more"><summary>'+plural(more.length,'more fighter')+' without a place</summary><ul class="entries">'+more.map(x=>x[1]).join('')+'</ul></details>':'')+(rest.length?'<p class="muted">Without a place this year: '+rest.map(f=>link(s,f.id)).join(', ')+'. They can fight elsewhere.</p>':'');
  }

  /* ---- The board: one tournament at a time ---- */
  function side(s,t,b,id){
    const f=s.fighters[id],out=b.winner&&b.winner!==id;
    return '<li class="'+(out?'out':b.winner?'through':'')+(C.inSchool(s,id)?' mine':'')+'">'+face(f)+'<span class="row-main">'+link(s,id)+'<small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+' · seed '+t.seeds[id]+'</small></span>'+(b.winner===id?'<b>'+({draw:'Higher seed',walkover:'Walkover'}[b.how]||'Won')+'</b>':'')+'</li>';
  }
  // A place that is still open: who can come through to it.
  function waiting(s,t,n,i){
    const b=n===t.rounds.length&&t.rounds[n-1][i];
    if(!b)return '<li class="open">'+(n===2?'A semifinal winner':'A quarterfinal winner')+'</li>';
    return b.winner?side(s,t,{},b.winner):'<li class="open'+([b.a,b.b].some(id=>C.inSchool(s,id))?' mine':'')+'"><span class="row-main">'+last(s.fighters[b.a])+' or '+last(s.fighters[b.b])+'</span></li>';
  }
  function bracket(s,t,shown){
    return '<div class="rounds" role="group" aria-label="Round">'+T.ROUNDS.map((name,n)=>'<button data-round="'+n+'" aria-pressed="'+(n===shown)+'">'+(n<2?name+'s':name)+'</button>').join('')+'</div><div class="bracket">'+T.ROUNDS.map((name,n)=>{
      const list=t.rounds[n],place=T.at(s,t,n),pairs=list?list.map(b=>['<ul class="pair'+(b.winner?' done':'')+'">'+side(s,t,b,b.a)+side(s,t,b,b.b)+'</ul>']):Array.from({length:4>>n},(_,i)=>'<ul class="pair later">'+waiting(s,t,n,i*2)+waiting(s,t,n,i*2+1)+'</ul>');
      return '<section class="'+(n===shown?'on':'')+'"><h4>'+(n<2?name+'s':name)+'<small>Week '+T.roundWeek(t,n)+' · '+esc(place.venue)+'</small></h4><div class="slots">'+pairs.map(x=>'<div class="slot">'+x+'</div>').join('')+'</div></section>';
    }).join('')+'</div>';
  }
  const reward=key=>{const x=T.kind(key),title=T.prizeTitle(key);return x.purse+' dn'+(title?' and the next match for the '+B.name(title):'');};
  const who=key=>T.isClass(key)?'The best '+E.CLASSES[key].name+' fighters who are not in the Imperial Tournament.':'The best ranked fighters on the '+Ring.LEVELS[T.kind(key).circuit].name+' circuit.';
  function board(s,at,view){
    const live=at.phase!=='ahead',list=live?s.tours.now:at.places,keys=live?T.keys(s.tours.now[0].year).filter(k=>list.some(t=>t.key===k)):list.map(x=>x.key);
    const mine=key=>{if(live){const t=list.find(t=>t.key===key);if(t.winner)return 'Won by '+last(s.fighters[t.winner]);const n=own(s,t).length;return n?n+' of yours in':t.field.some(id=>C.inSchool(s,id))?'Yours are out':'None of yours';}const n=inLine(s,list).filter(x=>x.key===key).length;return n?n+' of yours in line':'None of yours yet';};
    const lead=at.mine[0]?.key||through(s)[0]?.t.key||(live?list.find(t=>t.winner&&C.inSchool(s,t.winner))?.key:inLine(s,list)[0]?.key),key=keys.includes(view.key)?view.key:lead||keys[0];
    const tabs='<div class="cups" role="group" aria-label="Tournament">'+keys.map(k=>'<button class="t-'+tone(k)+'" data-tour="'+k+'" aria-pressed="'+(k===key)+'">'+cup+'<span><strong>'+short(k)+'</strong><small>'+mine(k)+'</small></span></button>').join('')+'</div>';
    const head='<div class="board-head"><h3>'+cup+T.name(key)+'</h3><p>For the winner: '+reward(key)+'</p></div>';
    if(!live){const {ids}=list.find(x=>x.key===key);return '<h3>Who would get in today</h3>'+tabs+'<article class="board t-'+tone(key)+'">'+head+'<p>'+who(key)+'</p>'+(ids.length<T.RULES.size?'<p>Too few fighters qualify, so it would not be held.</p>':'<ol class="field">'+ids.map((id,i)=>{const f=s.fighters[id];return '<li class="'+(C.inSchool(s,id)?'mine':'')+'"><b class="seed">'+(i+1)+'</b>'+face(f)+'<span class="row-main">'+link(s,id)+'<small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+' · '+(C.inSchool(s,id)?'your school':esc(V.schoolName(s,f.schoolId)))+'</small></span></li>';}).join('')+'</ol>')+'</article>';}
    const t=list.find(t=>t.key===key),w=t.winner&&s.fighters[t.winner],shown=view.round??t.rounds.length-1;
    return '<h3>The brackets</h3>'+tabs+'<article class="board t-'+tone(key)+'">'+head+(w?'<div class="crowned">'+face(w)+'<p><strong>'+link(s,w.id)+' won</strong>'+(C.inSchool(s,w.id)?'for your school':'for '+esc(V.schoolName(s,w.schoolId)))+'</p></div>':'')+bracket(s,t,shown)+own(s,t).filter(()=>!t.winner).map(id=>'<button data-withdraw="'+esc(id)+'">Withdraw '+esc(s.fighters[id].name)+'</button>').join('')+'</article>';
  }
  function page(s,view={}){
    const at=standing(s);at.places=at.phase==='on'?[]:T.places(s,P.yearOf(at.next));
    const past=s.tours.past.filter(x=>at.phase==='ahead'||x[0]!==s.tours.now[0].year);
    return lead(s,at)+season(s,at)+'<div id="tourPeople">'+people(s,at)+'</div><div id="tourBoard">'+board(s,at,view)+'</div>'+
      '<details class="ladder"'+(view.open==='past'?' open':'')+' data-keep="past"><summary>Past winners ('+past.length+')</summary>'+(past.length?'<ul class="reigns">'+past.map(([y,key,id,school])=>'<li>'+link(s,id)+' <span class="muted">'+esc(V.schoolName(s,school))+'</span><small>'+T.name(key)+', year '+y+'</small></li>').join('')+'</ul>':'<p class="muted">No tournaments have been held yet.</p>')+'</details>'+
      '<details class="ladder"'+(view.open==='rules'?' open':'')+' data-keep="rules"><summary>How tournaments work</summary><p>Four tournaments run every year, with eight fighters each: Provincial, Grand, Imperial, and one for a class that changes every year. Places go by world ranking in week '+T.RULES.draw+' of the year, and rounds are in weeks '+weeksText+'. A fighter can be in one tournament, and a school can have several fighters in each.</p><p>Fighters from one school are kept in opposite halves where possible. A draw sends the higher seed through. A fighter who has not recovered starts tired, with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina.</p><p>You may withdraw a fighter. Before the first round somebody else takes the place; after that the opponent goes through.</p><p class="muted">These rules are a first version and will be tuned.</p></details>';
  }

  /* ---- Elsewhere ---- */
  // For the school's This week panel, while fighters of yours are still in.
  function note(s){
    const list=s.tours.now.map(t=>[t,own(s,t)]).filter(x=>x[1].length),soon=T.nextDraw(s)-s.week;
    if(!list.length&&soon<=3){const n=inLine(s,T.places(s)).length;return '<section class="tour-note" aria-label="Tournaments"><h2>Tournament draw '+inWeeks(soon)+'</h2><p>'+(n?plural(n,'fighter')+' of yours '+(n>1?'are':'is')+' in line for a place.':'None of your fighters is in line for a place yet.')+'</p><button class="find" data-to="toursView">See who gets in<span aria-hidden="true">›</span></button></section>';}
    if(!list.length)return '';
    return '<section class="tour-note" aria-label="Tournaments"><h2>In tournaments</h2><ul class="reigns">'+list.map(([t,ids])=>{
      const waiting=t.rounds.at(-1).some(b=>ids.includes(b.winner)),n=t.rounds.length-1;
      return '<li><strong>'+names(ids.map(id=>s.fighters[id].name))+'</strong><small>'+T.name(t.key)+' · '+(waiting?'through to the '+T.ROUNDS[n+1].toLowerCase()+', week '+T.roundWeek(t,n+1):T.ROUNDS[n].toLowerCase()+' in week '+T.roundWeek(t,n))+'</small></li>';
    }).join('')+'</ul><button class="find" data-to="toursView">See the brackets<span aria-hidden="true">›</span></button></section>';
  }
  // What a booking is part of, and whether anybody begins it tired.
  const label=b=>T.ROUNDS[b.round]+' of the '+T.name(b.tour);
  const tired=(s,b)=>{const list=[b.fighterId,b.opponentId].filter(id=>C.tired(s,b,id)).map(id=>s.fighters[id].name);return list.length?names(list)+(list.length>1?' have':' has')+' not recovered and will start tired.':'';};
  function honours(s,test,withName){
    const list=T.wins(s,test);
    return list.length?'<h3>Tournaments won</h3><ul class="reigns">'+list.map(x=>'<li>'+TV.wreath+' <strong>'+T.name(x.key)+'</strong>'+(withName?' '+link(s,x.id):'')+'<small>Year '+x.year+' · beat '+esc(s.fighters[x.beat].name)+' in the final</small></li>').join('')+'</ul>':'';
  }
  const career=(s,f)=>honours(s,x=>x.id===f.id,false),school=(s,id)=>honours(s,x=>x.school===id,true);
  // For the match report.
  function result(s,b,r,purse){
    const w=s.fighters[r.winner],title=T.prizeTitle(b.tour);
    return '<p class="promoted"><strong>'+(r.won?T.name(b.tour)+' won':T.ROUNDS[b.round]+' decided')+'</strong> '+esc(w.name)+(r.won?' wins the tournament'+(purse?' and a purse of '+purse+' dn':'')+(title&&s.titles[title].shot===w.id?', and earns the next match for the '+B.name(title):'')+'.':' goes through to the '+T.ROUNDS[b.round+1].toLowerCase()+(r.how==='draw'?' as the higher seed':'')+'.')+'</p>';
  }
  return {page,stage,note,label,tired,career,school,result};
});
