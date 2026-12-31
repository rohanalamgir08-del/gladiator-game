/* The end of a year, one step at a time: how it went, the laurels, farewells, the vote for the Hall of Fame,
   contracts and the year ahead.
   laurels.js names the winners and career.js keeps the year open in between. Builds HTML only; game.js wires the
   buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./titles.js'),require('./tournaments.js'),require('./cup.js'),require('./schools.js'),require('./interest.js'),require('./laurels.js'),require('./career.js'),require('./world-view.js'),require('./school-view.js'),require('./history-view.js'),require('./fame-view.js'),null,null,null);
  else root.FeastView=factory(root.Arena,root.People,root.Economy,root.Titles,root.Tournaments,root.SchoolsCup,root.Schools,root.Interest,root.Laurels,root.Career,root.WorldView,root.SchoolView,root.HistoryView,root.FameView,IconArt,Art,KeepView); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,B,T,K,House,Interest,L,C,V,S,HV,FV,I,Art,Keep){
  'use strict';
  const STEPS={year:'Your year',laurels:'The laurels',farewell:'Farewell',vote:'The Hall of Fame',contracts:'Contracts',market:'Free agency',ahead:'The new year'};
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s'),coin=S.coin;
  const icon=(k,size)=>I?I.html(k,size):'';
  const face=(f,cls='')=>'<span class="portrait '+cls+'" data-who="'+esc(f.id)+'"'+(Art?' style="background-image:url('+Art.portraitURL(f)+')"':'')+' aria-hidden="true"></span>';
  const link=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const total=x=>x[0]+'–'+x[1]+(x[2]?'–'+x[2]:'');
  const tile=(label,value,note='')=>'<div><span>'+label+'</span><strong>'+value+'</strong>'+(note?'<small>'+note+'</small>':'')+'</div>';
  const season=(s,f)=>{const x=L.line(f,P.yearOf(s.week));return x?x.slice(1,4):[0,0,0];};
  // The steps of this year. Nobody leaves and no contract ends in some years, so those steps come only when needed.
  const steps=s=>['year','laurels',...(s.term.farewells.length?['farewell']:[]),...(s.fame?.ballot?['vote']:[]),...(s.feast.talks?['contracts']:[]),'market','ahead'];

  /* ---- Your year ---- */
  // Everybody who fought for the school until the year ended.
  const team=s=>[...C.roster(s),...s.term.farewells.map(id=>s.fighters[id])];
  function honours(s){
    const year=P.yearOf(s.week),home=s.school.id;
    return [...B.reigns(s,r=>r.school===home&&P.yearOf(r.from)===year).map(r=>['crown','New '+B.champion(r.key),link(s,r.id)]),
      ...T.wins(s,x=>x.year===year&&x.school===home).map(x=>['cup',T.name(x.key)+' won',link(s,x.id)]),
      ...K.wins(s,x=>x.year===year&&x.school===home).map(()=>['banner','Schools Cup won','Your school'])];
  }
  function money(s){
    const page=s.books.year,sum=keep=>Object.entries(page).filter(([k,n])=>!['carried','allotment','funding','returned','unspent'].includes(k)&&keep(n)).reduce((a,[,n])=>a+n,0);
    return {earned:sum(n=>n>0),spent:-sum(n=>n<0)};
  }
  function year(s){
    const home=s.school,{win,loss,draw}=home.season,was=s.term.rank,rank=M.schoolRank(s,home),{earned,spent}=money(s),best=s.term.best;
    const star=team(s).filter(f=>L.line(f,P.yearOf(s.week))).sort((a,b)=>L.score(s,b.id,P.yearOf(s.week))-L.score(s,a.id,P.yearOf(s.week)))[0],won=honours(s);
    const row=([k,title,who])=>'<li>'+icon(k,36)+'<span><strong>'+title+'</strong><small>'+who+'</small></span></li>';
    return '<div class="feast-rank">'+HV.emblem(home,'mid')+'<div><p class="muted">'+esc(home.name)+'</p><strong>'+(was&&was!==rank?'#'+was+' <span aria-label="to">→</span> ':'')+'<b class="'+(was&&rank<was?'win':was&&rank>was?'loss':'')+'">#'+rank+'</b></strong><small>in reputation, among '+(Object.keys(s.schools).length+1)+' schools</small></div></div>'+
      '<div class="profile-stats">'+tile('Matches',total([win,loss,draw]),'won and lost'+(draw?', drawn':''))+tile('Earned',coin(earned))+tile('Spent',coin(spent))+'</div>'+
      '<ul class="feast-list">'+won.map(row).join('')+(won.length?'':row(['crown','No titles this year','There is always the next one']))+
      (star?row(['palm','Best season',link(s,star.id)+' · '+total(season(s,star))]):'')+
      (best?row(['sword','Biggest win',link(s,best[0])+' ('+best[2]+') beat '+link(s,best[1])+' ('+best[3]+')']):'')+'</ul>';
  }

  /* ---- The laurels ---- */
  // Why somebody won, in a few words.
  function why(s,k,x){
    const f=s.fighters[x[0]];
    if(k==='rise')return x[2]+' <span aria-label="to">→</span> '+x[3]+' overall';
    if(k==='people')return 'Popularity '+x[2];
    if(k==='upset')return 'Beat '+link(s,x[2])+', '+x[4]+' against '+x[3];
    const held=B.held(s,f.id)[0];
    return total(season(s,f))+(held?' · '+B.champion(held):'');
  }
  function laurels(s){
    const mine=x=>x[1]===s.school.id,all=Object.entries(s.term.laurels),top=C.topSchool(s);
    const cards=[...all.map(([k,x])=>({k,mine:mine(x),html:face(s.fighters[x[0]])+'<div><p class="feast-award">'+L.NAMES[k]+'</p>'+link(s,x[0])+'<small>'+(mine(x)?'Your school':esc(V.schoolName(s,x[1])))+'</small><p>'+why(s,k,x)+'</p></div>'})),
      ...(top?[{k:'school',mine:top.id===s.school.id,html:'<span class="feast-crest">'+HV.emblem(top,'mid')+'</span><div><p class="feast-award">'+L.NAMES.school+'</p><strong>'+(top.id===s.school.id?'Your school':esc(top.name))+'</strong><small>'+esc(top.region)+'</small><p>'+total([top.season.win,top.season.loss,top.season.draw])+'</p></div>'}]:[])];
    const own=cards.filter(c=>c.mine).length;
    return '<p>'+(own?'<strong class="win">'+(own===1?'One laurel comes':own+' laurels come')+' to your school.</strong>':'None for your school this year.')+'</p><ul class="feast-laurels">'+cards.sort((a,b)=>b.mine-a.mine).map(c=>'<li class="'+(c.mine?'mine':'')+(c.k==='gladiator'?' first':'')+'">'+c.html+'</li>').join('')+'</ul>';
  }

  /* ---- Farewells ---- */
  // Years spent in the player's school, stays counted together.
  function served(s,f){
    let weeks=0,from=null;
    for(const m of f.moves){if(m.type==='joined'){from=m.schoolId===s.school.id?m.week:null;}else if(from!==null){weeks+=m.week-from;from=null;}}
    return Math.max(1,Math.round(weeks/P.YEAR_WEEKS));
  }
  function farewell(s,view){
    return '<p>The wooden sword is given to a gladiator who has earned their freedom.</p>'+s.term.farewells.map(id=>{
      const f=s.fighters[id],r=f.record,rival=P.rivalries(f)[0],reigns=B.reigns(s,x=>x.id===id),cups=T.wins(s,x=>x.id===id),count=L.won(s,id).length;
      const deeds=[...new Set(reigns.map(x=>x.key))].map(k=>{const n=reigns.filter(x=>x.key===k).length;return ['crown',B.champion(k)+(n>1?', '+n+' times':'')];}).concat(cups.length?[['cup',plural(cups.length,'tournament')+' won']]:[],count?[['palm',plural(count,'laurel')]]:[]);
      return '<article class="feast-farewell"><div class="feast-freed">'+face(f,'big')+icon('rudis',60)+'</div><div><h3>'+link(s,id)+'</h3><p class="muted">'+E.CLASSES[f.loadout].name+' · Age '+f.age+' · '+plural(served(s,f),'year')+' at your school</p>'+
        '<div class="profile-stats">'+tile('Record',total([r.win,r.loss,r.draw]))+tile('Peak overall',f.peak)+tile('Longest run',plural(f.bestStreak,'win'))+'</div>'+
        (deeds.length?'<ul class="feast-list">'+deeds.map(([k,text])=>'<li>'+icon(k,28)+'<span>'+text+'</span></li>').join('')+'</ul>':'')+
        (rival?'<p>Greatest rival: '+link(s,rival[0])+', '+total(rival[1])+' against them.</p>':'')+FV.lastMatch(s,f,view.picking)+'</div></article>';
    }).join('');
  }

  /* ---- Contracts ---- */
  function contracts(s){
    const list=C.talks(s).sort((a,b)=>E.overall(b)-E.overall(a)),kept=M.nextWages(s),over=M.overPlan(s);
    const head='<div class="profile-stats">'+tile('Wages next year',kept+' of '+M.nextLimit(s),over.next?'fee '+coin(over.next)+' a week':'dn a week')+tile('Your budget now',coin(M.spare(s)),'pays the fees')+tile('Left next year',coin(C.yearAhead(s).left),'after wages')+'</div>'+S.sums(s);
    return head+(list.length?'<p>'+plural(list.length,'contract')+' ending. Whoever has no new one leaves your school.</p>':'<p class="win">Every contract is settled.</p>')+list.map(f=>{
      const offer=Interest.bid(s,f),terms=M.YEARS.map(n=>C.terms(s,f.id,n)),shared=terms.every(t=>t.error===terms[0].error)?terms[0].error:'';
      return '<article class="feast-deal"><div class="feast-who">'+face(f)+'<div>'+link(s,f.id)+'<small>'+E.CLASSES[f.loadout].name+' · Age '+f.age+' · '+total(season(s,f))+' this year</small><small>Paid '+f.contract.wage+' dn a week now</small></div><strong class="rating">'+E.overall(f)+'<span class="sr-only"> overall</span></strong></div>'+
        (offer?'<p class="rival-offer"><strong>'+esc(offer.home.name)+'</strong> offers '+coin(offer.wage)+' a week.</p>':'')+(Keep?Keep.talk(s,f):'')+
        (shared?'<p class="unmet">'+esc(shared)+'</p>':'<div class="feast-terms">'+terms.map(t=>'<button data-renew="'+esc(f.id)+'" data-years="'+t.years+'" '+(t.error?'disabled title="'+esc(t.error)+'"':'')+'><strong>'+plural(t.years,'year')+'</strong>'+(t.years>=M.RULES.oath?'<span class="gift">An oath</span>':'')+'<span>Wage '+t.wage+' dn</span><span>'+(t.fee?'Fee '+coin(t.fee):'No fee')+'</span>'+(t.over.next?'<span class="gift">Over the limit: '+coin(t.over.next)+' a week from the treasury</span>':'')+'</button>').join('')+'</div>'+[...new Set(terms.filter(t=>t.error).map(t=>t.error))].map(x=>'<p class="unmet">'+esc(x)+'</p>').join(''))+
        (offer||shared?'<button data-bargain-with="'+esc(f.id)+'">See their contract</button>':'')+'</article>';
    }).join('');
  }

  /* ---- Free agency ----
     The line at the gate from Recruit goes into #fair; see scout-view.js. */
  function market(s){
    const {round,signed}=s.fair,offers=C.market(s).filter(f=>Interest.bid(s,f)).length,R=C.FAIR.rounds;
    return '<p>'+(round<R?'Round '+round+' of '+R:'<strong>The last round</strong>')+'. '+(offers?'<strong>'+plural(offers,'fighter')+'</strong> '+(offers===1?'has':'have')+' a rival offer, and may be gone when the round ends.':'No rival school has an offer out this round.')+'</p>'+
      (signed.length?'<details class="fold" open><summary>Gone since the last round <small>'+signed.length+'</small></summary><ul class="feast-gone">'+signed.map(([id,home])=>'<li>'+link(s,id)+' <b>'+E.overall(s.fighters[id])+'</b><small>'+esc(V.schoolName(s,home))+'</small></li>').join('')+'</ul></details>':'')+'<div id="fair"></div>';
  }

  /* ---- The year ahead ---- */
  // gone: ids of those who left as the year turned.
  function ahead(s,{gone=[]}={}){
    const from=s.week-1,n=C.roster(s).length,{RULES:R}=B,leader=s.chase&&House.find(s,s.chase.leader),chasers=House.chasers(s),classes=B.KEYS.length-1;
    const dates=[[K.RULES.naming,'banner','Selection Day: the council names the eight schools of the Cup'],[R.first,'crown','Class champions defend, one each week'],[T.RULES.draw,'cup','Tournament places are given out'],[R.second,'crown','Class champions defend again'],[R.grandWeek,'crown','The Imperial Grand Championship']].sort((a,b)=>a[0]-b[0]);
    return '<div class="profile-stats">'+tile('Your budget',coin(s.school.money))+tile('Free to spend',coin(M.spare(s)),'after wages')+tile('Fighters',n+' of '+C.RULES.rosterMax)+'</div>'+
      (gone.length?'<p>Left your school: '+gone.map(id=>link(s,id)).join(' · ')+'</p>':'')+
      (leader?'<p>'+(leader===s.school?'<strong class="win">Your school is number 1 in reputation.</strong> After you this year: '+chasers.map(h=>esc(h.name)).join(', ')+'.':'<strong>'+esc(leader.name)+'</strong> is number 1 in reputation.'+(chasers.length?' Schools after them: '+chasers.map(h=>esc(h.name)).join(', ')+'.':''))+'</p>':'')+
      '<h3>Dates to know</h3><ul class="feast-list">'+dates.map(([w,k,text])=>'<li>'+icon(k,36)+'<span><strong>Week '+(from+w)+(w===R.first||w===R.second?'–'+(from+w+classes-1):'')+'</strong><small>'+text+'</small></span></li>').join('')+'</ul>';
  }

  /* view: {step, steps, gone, picking: whose last match is being arranged, fresh: stones just dropped}. The whole page, with the way on at its foot. */
  function page(s,view){
    const at=view.step,i=view.steps.indexOf(at),next=view.steps[i+1],leaving=s.feast?C.talks(s).length:0,turning=next==='market',over=P.yearOf(s.week)-(s.feast?0:1);
    const cast=at==='vote'&&!s.fame.ballot.white,go=cast?'Drop the stones':at==='ahead'?'Begin year '+(over+1):at==='market'?s.fair.round<C.FAIR.rounds?'End round '+s.fair.round:'End free agency':turning&&leaving?'Let '+leaving+' leave and go on':'Next: '+STEPS[next];
    const body={year,laurels,farewell,vote:()=>FV.vote(s,view.fresh),contracts,market,ahead}[at](s,view);
    return '<header class="feast-head"><p class="eyebrow">The end of year '+over+'</p><h2 tabindex="-1">'+(at==='ahead'?'Year '+(over+1):STEPS[at])+'</h2><ol class="feast-steps" aria-label="Step '+(i+1)+' of '+view.steps.length+'">'+view.steps.map((k,j)=>'<li class="'+(j<i?'done':j===i?'now':'')+'"></li>').join('')+'</ol></header>'+
      '<div class="feast-body">'+body+'</div>'+
      '<footer class="feast-foot">'+(i&&s.feast?'<button data-feast="back">Back</button>':'')+'<button class="'+(at==='farewell'&&/data-last|data-foe/.test(body)?'':'primary')+'" data-feast="next">'+go+'</button>'+(at!=='ahead'&&!(turning&&leaving)?'<button class="feast-skip" data-feast="skip">Skip to the new year</button>':'')+'</footer>';
  }
  return {STEPS,steps,page,served};
});
