/* Tournaments: the page with every bracket, the note at the school while your fighters are in one,
   and tournament wins on profiles. Builds HTML only; game.js wires the buttons. tournaments.js has the rules. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./career.js'),require('./world-view.js'),require('./title-view.js'));
  else root.TournamentView=factory(root.Arena,root.People,root.Circuits,root.Titles,root.Tournaments,root.Career,root.WorldView,root.TitleView);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,B,T,C,V,TV){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const link=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const names=list=>list.map(esc).join(', ').replace(/, ([^,]*)$/,' and $1');
  const own=(s,t)=>t.field.filter(id=>C.inSchool(s,id)&&T.alive(t,id));
  const weeksText=T.RULES.weeks.join(', ').replace(/, ([^,]*)$/,' and $1');

  /* ---- Brackets ---- */
  function side(s,t,b,id){
    const out=b.winner&&b.winner!==id;
    return '<li class="'+(out?'out':b.winner?'through':'')+(C.inSchool(s,id)?' mine':'')+'"><span class="seed">'+t.seeds[id]+'</span>'+link(s,id)+'<small>'+E.CLASSES[s.fighters[id].loadout].name+' · '+E.overall(s.fighters[id])+'</small>'+(b.winner===id?'<b class="win">'+({draw:'Draw, higher seed',walkover:'Walkover'}[b.how]||'Won')+'</b>':'')+'</li>';
  }
  function bracket(s,t){
    return '<div class="bracket">'+T.ROUNDS.map((name,n)=>{
      const list=t.rounds[n],place=T.at(s,t,n);
      return '<section><h4>'+(n<2?name+'s':name)+'<small>Week '+T.roundWeek(t,n)+' · '+esc(place.venue)+'</small></h4>'+(list?list.map(b=>'<ul class="pair">'+side(s,t,b,b.a)+side(s,t,b,b.b)+'</ul>').join(''):'<p class="muted">'+(n===2?'The two semifinal winners':'The four quarterfinal winners')+'</p>')+'</section>';
    }).join('')+'</div>';
  }
  const reward=key=>{const x=T.kind(key),title=T.prizeTitle(key);return 'Winner: '+x.purse+' dn'+(title?' and the next match for the '+B.name(title):'')+'.';};
  const who=key=>T.isClass(key)?'The best '+E.CLASSES[key].name+' fighters who are not in the Imperial Tournament.':'The best ranked fighters on the '+Ring.LEVELS[T.kind(key).circuit].name+' circuit.';
  function tournament(s,t){
    const mine=own(s,t),w=t.winner&&s.fighters[t.winner];
    return '<article class="title tour'+(mine.length||w&&C.inSchool(s,w.id)?' mine':'')+'"><h3>'+TV.wreath+T.name(t.key)+'</h3>'+(w?'<p class="promoted"><strong>'+link(s,w.id)+' won</strong> '+(C.inSchool(s,w.id)?'for your school':esc(V.schoolName(s,w.schoolId)))+'</p>':'<p class="muted">'+reward(t.key)+'</p>')+bracket(s,t)+mine.map(id=>'<button data-withdraw="'+esc(id)+'">Withdraw '+esc(s.fighters[id].name)+'</button>').join('')+'</article>';
  }
  // Who would have a place if the draw were held today.
  function outlook(s,year){
    return '<div class="titles">'+T.places(s,year).map(({key,ids})=>'<article class="title tour"><h3>'+TV.wreath+T.name(key)+'</h3><p class="muted">'+who(key)+' '+reward(key)+'</p>'+(ids.length<T.RULES.size?'<p class="vacant">Too few fighters qualify.</p>':'<ol class="contenders">'+ids.map(id=>'<li'+(C.inSchool(s,id)?' class="mine"':'')+'>'+link(s,id)+' <span class="muted">'+E.overall(s.fighters[id])+'</span><small>'+E.CLASSES[s.fighters[id].loadout].name+' · '+(C.inSchool(s,id)?'Your school':esc(V.schoolName(s,s.fighters[id].schoolId)))+'</small></li>').join('')+'</ol>')+'</article>').join('')+'</div>';
  }
  function page(s,view={}){
    const now=s.tours.now,busy=now.some(t=>!t.winner),next=T.nextDraw(s),year=P.yearOf(next),past=s.tours.past.filter(x=>!now.some(t=>t.year===x[0]));
    const brackets=now.length?'<div class="tours">'+[...now].sort((a,b)=>!!own(s,b).length-!!own(s,a).length).map(t=>tournament(s,t)).join('')+'</div>':'';
    return (busy?brackets:'<p>The next draw is in week '+next+'. Rounds follow in weeks '+T.RULES.weeks.map(w=>next-T.RULES.draw+w).join(', ').replace(/, ([^,]*)$/,' and $1')+'.</p><h3>In line for a place</h3>'+outlook(s,year)+(now.length?'<h3>Year '+now[0].year+'</h3>'+brackets:''))+
      '<details class="ladder"'+(view.open==='past'?' open':'')+' data-keep="past"><summary>Past winners ('+past.length+')</summary>'+(past.length?'<ul class="reigns">'+past.map(([y,key,id,school])=>'<li>'+link(s,id)+' <span class="muted">'+esc(V.schoolName(s,school))+'</span><small>'+T.name(key)+', year '+y+'</small></li>').join('')+'</ul>':'<p class="muted">No tournaments have been held yet.</p>')+'</details>'+
      '<details class="ladder"'+(view.open==='rules'?' open':'')+' data-keep="rules"><summary>How tournaments work</summary><p>Four tournaments run every year, with eight fighters each: Provincial, Grand, Imperial, and one for a class that changes every year. Places go by world ranking in week '+T.RULES.draw+' of the year, and rounds are in weeks '+weeksText+'. A fighter can be in one tournament, and a school can have several fighters in each.</p><p>Fighters from one school are kept in opposite halves where possible. A draw sends the higher seed through. A fighter who has not recovered starts tired, with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina.</p><p>You may withdraw a fighter. Before the first round somebody else takes the place; after that the opponent goes through.</p><p class="muted">These rules are a first version and will be tuned.</p></details>';
  }

  /* ---- Elsewhere ---- */
  // For the school's This week panel, while fighters of yours are still in.
  function note(s){
    const list=s.tours.now.map(t=>[t,own(s,t)]).filter(x=>x[1].length);if(!list.length)return '';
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
  return {page,note,label,tired,career,school,result};
});
