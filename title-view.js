/* Championships: the page with every title, the offer of a title match, and titles on profiles.
   Builds HTML only; game.js wires the buttons. titles.js has the rules. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./titles.js'),require('./career.js'),require('./world-view.js'));
  else root.TitleView=factory(root.Arena,root.People,root.Circuits,root.Titles,root.Career,root.WorldView,Art); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,B,C,V,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const WREATH=['..#...#..','.##...##.','##.....##','#..###..#','##.###.##','#..###..#','##.....##','.##.#.##.','...###...'];
  const wreath='<svg class="wreath" viewBox="0 0 9 9" aria-hidden="true">'+WREATH.map((r,y)=>[...r].map((c,x)=>c==='#'?'<rect x="'+x+'" y="'+y+'" width="1.03" height="1.03"/>':'').join('')).join('')+'</svg>';
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const link=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const when=week=>'year '+P.yearOf(week)+', week '+P.weekOfYear(week);
  const record=r=>r.win+'–'+r.loss+(r.draw?'–'+r.draw:'');
  // What a champion is called, for cards and lists. '' for everybody else.
  const tag=(s,f)=>B.held(s,f.id).map(k=>'<span class="belt">'+wreath+B.champion(k)+'</span>').join(' ');

  /* ---- Offers ---- */
  const away=(s,week)=>{const n=week-s.week;return n<1?'This week':n===1?'Next week':'In '+n+' weeks';};
  function offer(s,k){
    const t=s.titles[k],b=t.bout,mine=B.refuser(s,k),other=b.a===mine?b.b:b.a,defending=mine===t.holder,x=Ring.level(b.at),both=B.isOwn(s,b.a)&&B.isOwn(s,b.b);
    const side=(id,who)=>{const f=C.fighter(s,id);return '<div'+(B.isOwn(s,id)?' class="own"':'')+'>'+(both?'':'<small class="who">'+who+'</small>')+(A?A.helmed(f):'')+link(s,id)+'<small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+' · Age '+f.age+' · '+record(f.record)+'</small></div>';};
    return '<section class="title-offer" aria-label="Title match"><p class="belt">'+wreath+B.name(k)+'</p><h2>'+(both?'Your own two fighters for the title':b.vacant?'A chance at a vacant title':defending?'A title to defend':'A title shot')+'</h2><div class="bout">'+side(mine,'Your fighter')+'<span>against</span>'+side(other,b.vacant?'Challenger':defending?'Challenger':'Champion')+'</div><dl class="deadlines"><div><dt>Your answer</dt><dd>This week</dd></div><div><dt>The match</dt><dd>'+away(s,b.week)+'<small>Week '+P.weekOfYear(b.week)+' of the year</small></dd></div></dl><p>At '+esc(b.at.venue)+', '+esc(b.at.region)+'. '+(b.vacant?'The winner becomes champion.':'A draw keeps the champion.')+' Prize and crowd are ×'+x.prize+' and ×'+x.crowd+' of the usual.</p>'+
      '<button class="primary" data-title-yes="'+k+'">Accept</button><button data-title-no="'+k+'">'+(defending?t.refused?'Give up the title':'Put it off':'Turn it down')+'</button><small>'+B.refusal(s,k)+' If you go to next week without answering, that means yes.</small></section>';
  }
  const offers=s=>B.asked(s).map(k=>offer(s,k)).join('');

  /* ---- Every title ---- */
  function next(s,k){
    const t=s.titles[k],b=t.bout;
    if(!b)return '<p class="muted">Next match for this title: week '+B.nextDate(s,k)+'. Opponents are named '+B.RULES.notice+' weeks before.</p>';
    return '<p>Week '+b.week+', '+esc(b.at.venue)+': '+link(s,b.a)+' against '+link(s,b.b)+(b.vacant?', for the vacant title':'')+(b.answer==='yes'?'. <span class="win">Booked</span>':b.answer==='later'?'. Put off by the champion':'')+'.</p>';
  }
  function title(s,k,view){
    const t=s.titles[k],h=t.holder&&C.fighter(s,t.holder),mine=h&&C.inSchool(s,h.id);
    const list=B.contenders(s,k),past=t.reigns;
    return '<article class="title'+(k===B.GRAND?' grand':'')+(mine?' mine':'')+'"><h3>'+wreath+B.name(k)+'</h3>'+(h?'<div class="holder">'+face(h)+'<div>'+link(s,h.id)+'<small>'+E.CLASSES[h.loadout].name+' · '+E.overall(h)+' · Age '+h.age+' · '+record(h.record)+'<br>'+(mine?'Your school':esc(V.schoolName(s,h.schoolId)))+'<br>Champion since '+when(t.since)+' · '+plural(t.defenses,'defense')+'</small></div></div>':'<p class="vacant">Vacant. The top two challengers will fight for it.</p>')+next(s,k)+
      '<details'+(view.open==='c-'+k?' open':'')+' data-keep="c-'+k+'"><summary>Challengers</summary>'+(list.length?'<ol class="contenders">'+list.map(c=>'<li'+(C.inSchool(s,c.id)?' class="mine"':'')+'>'+link(s,c.id)+' <span class="muted">#'+c.place+' in the world</span><small class="'+(c.error?'unmet':'met')+'">'+(c.error||(c.shot?'Won a tournament, so is next in line':'Can challenge'))+'</small></li>').join('')+'</ol>':'<p class="muted">Nobody is ranked high enough yet.</p>')+'</details>'+
      '<details'+(view.open==='h-'+k?' open':'')+' data-keep="h-'+k+'"><summary>Past champions ('+past.length+')</summary>'+(past.length?'<ul class="reigns">'+past.map(([id,school,from,to,n,how])=>'<li>'+link(s,id)+' <span class="muted">'+esc(V.schoolName(s,school))+'</span><small>'+when(from)+' to '+when(to)+' · '+plural(n,'defense')+' · '+B.ENDS[how]+'</small></li>').join('')+'</ul>':'<p class="muted">No past champions. History starts here.</p>')+'</details></article>';
  }
  // How it works, for the Guide.
  function rules(){
    const R=B.RULES;
    return '<p>The highest ranked challenger who is fit gets each title match. A class title takes a place in the top '+R.contenders+' of that class and a place in the grand arenas. The Imperial Grand Championship is open to the class champions, and to the top '+R.contenders+' in the world with a place in the Colosseum.</p><p>Class champions defend twice a year, from week '+R.first+' and week '+R.second+', one class a week. The grand title is fought in week '+R.grandWeek+'. A draw keeps the champion. After losing a title match, a fighter needs '+R.winsBack+' wins before another.</p><p>Winning a class tournament earns the next match for that title, and winning the Imperial Tournament earns the next match for the grand title.</p><p>A match moves by up to '+R.delay+' weeks when somebody is recovering. A champion who cannot or will not defend after that loses the title. Fighters keep their title when they change schools.</p>';
  }
  function page(s,view={}){
    return offers(s)+'<div class="titles">'+B.KEYS.map(k=>title(s,k,view)).join('')+'</div><button class="link" data-guide="events">How championships work</button>';
  }

  /* ---- On a profile or a school's page ---- */
  function honours(s,test,withName){
    const list=B.reigns(s,test);if(!list.length)return '';
    return '<h3>Championships</h3><ul class="reigns">'+list.map(r=>'<li>'+wreath+' <strong>'+B.champion(r.key)+'</strong>'+(withName?' '+link(s,r.id):'')+'<small>'+(r.to===null?'Since '+when(r.from):when(r.from)+' to '+when(r.to)+' · '+B.ENDS[r.how])+' · '+plural(r.defenses,'defense')+'</small></li>').join('')+'</ul>';
  }
  const career=(s,f)=>honours(s,r=>r.id===f.id,false),school=(s,id)=>honours(s,r=>r.school===id,true);
  // For the match report.
  const result=(s,b,r)=>'<p class="promoted"><strong>'+(r.changed?'New '+B.champion(b.title):r.champion?'Still '+B.champion(b.title):'The title stays vacant')+'</strong> '+(r.champion?esc(s.fighters[r.champion].name)+(r.changed?' takes the title for ':' keeps the title for ')+(C.inSchool(s,r.champion)?'your school':esc(V.schoolName(s,s.fighters[r.champion].schoolId)))+'.':'A draw settles nothing. There will be another match.')+'</p>';
  return {rules,page,offers,tag,career,school,result,wreath,refusal:B.refusal,open:s=>B.asked(s).length};
});
