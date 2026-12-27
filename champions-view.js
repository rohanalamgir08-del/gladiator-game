/* Who holds what right now: every title, the latest winner of every tournament and of the Schools Cup, and for how long.
   Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./titles.js'),require('./tournaments.js'),require('./cup.js'),require('./career.js'),require('./world-view.js'),require('./title-view.js'),require('./history-view.js'));
  else root.Champions=factory(root.Arena,root.People,root.Titles,root.Tournaments,root.SchoolsCup,root.Career,root.WorldView,root.TitleView,root.HistoryView,Art); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,B,T,K,C,V,Belt,HV,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  // Weeks in words: 5 weeks, 1 year, 2 years and 3 weeks.
  function span(weeks){
    const y=Math.floor(weeks/P.YEAR_WEEKS),w=weeks%P.YEAR_WEEKS;
    return !y&&w<1?'since this week':'for '+[y&&plural(y,'year'),w&&plural(w,'week')].filter(Boolean).join(' and ');
  }
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'<span class="portrait"></span>';
  const link=f=>'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>';
  const home=(s,f)=>f.status==='retired'?'Retired':C.inSchool(s,f.id)?'Your school':esc(V.schoolName(s,f.schoolId));
  const row=(mine,picture,what,who,small,more,button)=>'<li class="champ'+(mine?' mine':'')+'">'+picture+'<div><h4>'+what+'</h4>'+who+small.filter(Boolean).map(x=>'<small>'+x+'</small>').join('')+(more?'<small class="next">'+more+'</small>':'')+'</div>'+button+'</li>';
  const person=(s,f)=>link(f)+(f.status==='retired'?'':' <b class="ovr">'+E.overall(f)+'</b>');

  function title(s,k){
    const t=s.titles[k],h=t.holder&&s.fighters[t.holder],b=t.bout,foe=b&&s.fighters[b.a===t.holder?b.b:b.a],week=b?b.week:B.nextDate(s,k);
    const when=week<=s.week?'this week':'in '+plural(week-s.week,'week');
    return row(h&&C.inSchool(s,h.id),h?face(h):'<span class="portrait vacant"></span>',Belt.wreath+B.name(k),h?person(s,h):'<strong>Vacant</strong>',
      h?[home(s,h),'<span class="reign">Champion '+span(s.week-t.since)+'</span> · '+plural(t.defenses,'defense')]:[],
      h?'Defends '+when+(foe?' against '+esc(foe.name):''):b?esc(s.fighters[b.a].name)+' and '+esc(s.fighters[b.b].name)+' fight for it '+when:'Fought for '+when,'<button data-to="titlesView" aria-label="More about the '+B.name(k)+'">More</button>');
  }
  // A tournament has a winner until the next one is over. Those of the classes take turns, one a year.
  function tour(s,k){
    const [x]=T.wins(s,w=>w.key===k),f=x&&s.fighters[x.id],n=x?T.wins(s,w=>w.key===k&&w.id===x.id).length:0;
    return row(f&&C.inSchool(s,f.id),f?face(f):'<span class="portrait vacant"></span>',T.name(k),f?person(s,f):'<strong>No winner yet</strong>',
      f?[home(s,f),'<span class="reign">Won in year '+x.year+'</span>'+(n>1?' · '+n+' times in all':'')]:[],'','<button data-to="toursView"'+(s.tours.now.some(t=>t.key===k)?' data-tour="'+k+'"':'')+' aria-label="More about the '+T.name(k)+'">More</button>');
  }
  function cup(s){
    const all=K.wins(s),[x]=all,h=x&&(x.school===s.school.id?s.school:s.schools[x.school]);let run=0;while(h&&all[run]?.school===x.school)run++;
    return row(h===s.school,h?HV.emblem(h,'mid'):'<span class="portrait vacant"></span>','Schools Cup',h?'<button class="link" data-champion-school="'+esc(h.id)+'">'+esc(h.name)+'</button>':'<strong>No winner yet</strong>',
      h?['<span class="reign">Won in year '+x.year+'</span>'+(run>1?' · '+run+' years in a row':'')]:[],'','<button data-to="cupView" aria-label="More about the Schools Cup">More</button>');
  }
  function page(s){
    const mine=B.KEYS.filter(k=>s.titles[k].holder&&C.inSchool(s,s.titles[k].holder)).length;
    return '<p class="muted">'+(mine?'Your school holds '+plural(mine,'title')+' of '+B.KEYS.length+'.':'Your school holds none of the '+B.KEYS.length+' titles yet.')+'</p><h3>Titles</h3><ul class="champs">'+B.KEYS.map(k=>title(s,k)).join('')+'</ul><h3>Schools Cup</h3><ul class="champs">'+cup(s)+'</ul><h3>Tournaments</h3><ul class="champs">'+['imperial','grand','provincial',...Object.keys(E.CLASSES)].map(k=>tour(s,k)).join('')+'</ul>';
  }
  return {page,span};
});
