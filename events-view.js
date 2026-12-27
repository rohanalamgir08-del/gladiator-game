/* What is ahead for the school: title matches, tournaments, the Schools Cup, contracts and farewells.
   Shown short on the school page and in full under Big events. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./people.js'),require('./economy.js'),require('./titles.js'),require('./tournaments.js'),require('./cup.js'),require('./schools.js'),require('./career.js'),require('./title-view.js'),require('./race.js'),require('./race-view.js'));
  else root.EventsView=factory(root.People,root.Economy,root.Titles,root.Tournaments,root.SchoolsCup,root.Schools,root.Career,root.TitleView,root.Race,root.RaceView,IconArt); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(P,M,B,T,K,House,C,Belt,R,RV,I){
  'use strict';
  const SHORT=3; // Most shown on the school page.
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const icon=(k,size)=>I?I.html(k,size):'';
  const names=list=>list.map(f=>esc(f.name.split(' ')[0])).join(', ');
  /* Everything ahead, soonest first: {week, due, icon, title, text, why, to, go}. why explains it to somebody
     who has never met it; due is the week an answer
     is needed by, if that comes before the event; to and go are the page that deals with it and the words on its button. */
  function ahead(s){
    const list=[],roster=C.roster(s),name=id=>esc(s.fighters[id].name),first=id=>esc(s.fighters[id].name.split(' ')[0]);
    for(const k of B.asked(s)){
      const b=s.titles[k].bout,mine=B.refuser(s,k);
      list.push({week:b.week,due:s.week,icon:'crown',title:'Title match offered',text:first(mine)+' against '+name(b.a===mine?b.b:b.a)+'. Answer this week. The match is '+(b.week-s.week>1?'in '+(b.week-s.week)+' weeks':b.week>s.week?'next week':'this week')+'.',why:'The winner holds the '+B.name(k)+'.',to:'titlesView',go:'Answer'});
    }
    for(const b of s.bookings.filter(b=>b.status==='booked')){
      const text=first(b.fighterId)+' against '+name(b.opponentId);
      if(b.title)list.push({week:b.week,icon:'crown',title:'Title match',text,why:'The winner holds the '+B.name(b.title)+'.',to:'titlesView',go:'See the title'});
      if(b.tour)list.push({week:b.week,icon:'cup',title:'Tournament '+T.ROUNDS[b.round].toLowerCase(),text,why:'Eight fighters start the '+T.name(b.tour)+'. Only the winner of each match goes on.',to:'toursView',go:'See the bracket'});
    }
    const tie=RV.secret(s)?null:K.own(s),next=R.nextList(s);
    if(RV.secret(s))list.push({week:s.week,icon:'banner',title:'Selection Day',text:'The council names the eight schools',why:'Eight schools get into the Schools Cup. The council sits in the Colosseum tonight.',to:'cupView',go:'Go to the Colosseum'});
    else if(next)list.push(P.weekOfYear(next)===R.RULES.day?{week:next,icon:'banner',title:'Selection Day',text:'The council names the eight schools',why:'Every match before that week counts for the ranking.',to:'cupView',go:'See the ranking'}:{week:next,icon:'banner',title:s.race.lists.length?'Next ranking of schools':'First ranking of schools',text:'The race for the Schools Cup',why:'The council looks at the season of every school. Eight of them get into the Cup in the end.',to:'cupView',go:'See the race'});
    if(tie)list.push({week:tie.week,icon:'banner',title:'Schools Cup '+K.ROUNDS[tie.round].toLowerCase(),text:'Against '+esc(House.find(s,K.foe(s,tie.tie)).name),why:'The schools take turns to present a fighter, and the first to win three matches goes on.',to:'cupView',go:C.cupTie(s)?'Go to the tie':'See the Cup'});
    const talks=C.talks(s);
    if(talks.length)list.push({week:s.week+M.weeksLeft(s),icon:'scroll',title:plural(talks.length,'contract')+' ending',text:names(talks),why:'Agree new contracts before the year ends, or they may leave your school.',to:'schoolView',go:'See contracts'});
    for(const f of roster.filter(f=>f.retireWeek!==null))list.push({week:f.retireWeek-1,icon:'rudis',title:'Last matches',text:name(f.id)+' retires',why:'They can still fight until then. You may want somebody to take their place.',to:'marketView',go:'Find a fighter'});
    const draw=T.nextDraw(s),own=T.places(s,P.yearOf(draw)).flatMap(x=>x.ids).filter(id=>C.inSchool(s,id)).length;
    list.push({week:draw,icon:'cup',title:'Tournament places given out',text:own?plural(own,'fighter')+' of yours in line for a place':'None of yours in line yet',why:'The best ranked fighters get in. Winning matches moves your fighters up.',to:'toursView',go:'See who gets in'});
    return list.sort((a,b)=>(a.due??a.week)-(b.due??b.week));
  }
  const when=(s,x)=>{const n=(x.due??x.week)-s.week;return '<span class="when'+(n<2?' soon':'')+'">'+(n<1?'Now':n===1?'Next week':n+' weeks')+'</span>';};
  const inside=(s,x)=>icon(x.icon,36)+'<span><strong>'+x.title+'</strong><small>'+x.text+'</small></span>'+when(s,x);
  const short=s=>'<section class="coming-short" aria-label="Coming up"><div class="coming-title"><h3>Coming up</h3><button class="link" data-to="eventsView">See all</button></div>'+ahead(s).slice(0,SHORT).map(x=>'<button class="coming-row" data-to="'+x.to+'">'+inside(s,x)+'</button>').join('')+'</section>';
  function page(s){
    return Belt.offers(s)+ahead(s).map((x,i)=>'<details class="coming"'+(i?'':' open')+'><summary class="coming-row">'+inside(s,x)+'</summary><div class="coming-why"><p>'+x.why+'</p><button data-to="'+x.to+'">'+x.go+'</button></div></details>').join('')+
      '<div class="event-pages">'+[['titlesView','crown','Titles'],['toursView','cup','Tournaments'],['cupView','banner','Schools Cup']].map(([to,k,label])=>'<button data-to="'+to+'">'+icon(k,36)+label+'</button>').join('')+'</div>';
  }
  return {ahead,short,page};
});
