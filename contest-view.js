/* The Treasury page: what is left by the end of the year and what that means for the next budget, who is after
   number 1, challenges to other schools, and the stars whose contracts are ending. Also the note about a challenge
   that waits for an answer. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./schools.js'),require('./interest.js'),require('./career.js'),require('./contest.js'),require('./school-view.js'));
  else root.ContestView=factory(root.Arena,root.People,root.Economy,root.Schools,root.Interest,root.Career,root.Contest,root.SchoolView);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,House,Interest,C,X,S){
  'use strict';
  const LISTED=6; // Schools suggested for a challenge.
  const {coin}=S;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const when=week=>'week '+P.weekOfYear(week)+' of year '+P.yearOf(week);
  const count=(n,word)=>n+' '+word+(n===1?'':'s');
  const name=(s,id)=>esc(House.find(s,id)?.name||'Another school');

  // Closed at first; game.js remembers what the player opened.
  const fold=(key,title,body)=>'<details class="fold" data-fold="treasury-'+key+'"><summary>'+title+'</summary>'+body+'</details>';

  function balance(s){
    const patrons=M.patronage(s)*M.weeksLeft(s),then=s.school.treasury+patrons;
    return '<div class="profile-stats"><div><span>In the treasury</span><strong>'+coin(s.school.treasury)+'</strong></div><div><span>Next year’s budget</span><strong>'+coin(M.nextBudget({...s,school:{...s.school,treasury:then}}))+'</strong></div></div>'+fold('money','How the treasury works','<p>Crowds and patrons fill the treasury, and it pays your budget every year. What is left can go on a challenge, or on keeping a star.</p><table class="result-table outlook"><tbody><tr><th scope="row">In the treasury now</th><td>'+coin(s.school.treasury)+'</td></tr><tr><th scope="row">Patrons to the end of the year</th><td>+'+coin(patrons)+'</td></tr><tr class="total"><th scope="row">By the end of the year</th><td>'+coin(then)+'</td></tr></tbody></table><p>The most your reputation allows as a budget is '+coin(M.budgetMost(s))+'. Crowd takings from your matches come on top of this.</p>');
  }
  // How strong the three best of a school are, next to yours.
  const strength=(s,id)=>Math.round(X.power(s,id));
  function chase(s){
    if(!s.chase)return '<p class="muted">Nobody has picked a target yet. The chase starts next week.</p>';
    const mine=X.hunted(s),row=(h,text)=>'<li><strong>'+esc(h.name)+'</strong><small>Reputation '+Math.round(h.reputation)+' · best three '+strength(s,h.id)+' overall'+(text?' · '+text:'')+'</small></li>';
    return '<p>'+(mine?'You began this year as number 1, so three schools are coming for you. Losing to one of them costs twice the reputation.':'<strong>'+name(s,s.chase.leader)+'</strong> began this year as number 1, and three schools are after it.')+'</p><ul class="facts chasers">'+X.chasers(s).map(h=>row(h,House.heat(s,h,s.school)?House.HEAT[House.heat(s,h,s.school)].toLowerCase():'')).join('')+'</ul>';
  }
  // What is at stake, in words.
  const effects=x=>'Reputation ±'+x.reputation+', supporters ±'+x.fans+', fame ±'+x.fame+' for those who fight.';
  function challenge(s){
    const c=s.contest,d=c.duel,last=c.held[0];
    if(d){
      const t=X.tally(s);
      return '<div class="aim"><h3>'+name(s,d.id)+' in '+when(d.week)+'</h3><p>'+t.booked+' of '+X.RULES.matches+' matches have a fighter of yours.'+(t.won+t.lost+t.drawn?' Won '+t.won+', lost '+t.lost+'.':'')+' The winner takes '+coin(X.pot(d.stake))+'.</p><p class="muted">Win more matches than you lose. A match you leave empty counts as a loss.</p><button data-duel-week="'+d.week+'">Choose who fights</button></div>';
    }
    if(c.call)return call(s);
    const closed=X.closed(s),list=X.willing(s).slice(0,LISTED);
    return '<p>Three matches in one week at your arena. Both schools put up the same money, and whoever wins more matches takes the pot.</p>'+
      (closed?'<p class="unmet">'+esc(closed)+'</p>':!list.length?'<p class="unmet">'+(s.school.treasury<X.STAKES[0].stake?'The smallest stake is '+coin(X.STAKES[0].stake)+'.':'No school would accept today. They say no when your best three are better than theirs, or your name is too small.')+'</p>':
      '<p class="muted">Your best three average '+strength(s,s.school.id)+' overall. These schools would accept today, the closest first:</p>'+list.map(x=>'<article class="opportunity duel"><div><strong>'+esc(x.h.name)+'</strong><small>Best three '+Math.round(x.power)+' overall · reputation '+Math.round(x.h.reputation)+(House.heat(s,x.h,s.school)?' · '+House.HEAT[House.heat(s,x.h,s.school)].toLowerCase():'')+'</small></div><div class="stakes">'+x.stakes.map(n=>'<button data-challenge="'+esc(x.h.id)+'" data-stake="'+n+'" aria-label="Challenge '+esc(x.h.name)+' for '+coin(n)+'">'+coin(n)+'</button>').join('')+'</div></article>').join('')+
      fold('stakes','What is at stake','<p>They send the three best who can come. A fifth of the money pays for the night. A draw gives both schools theirs back.</p><ul class="facts">'+X.STAKES.map(x=>'<li><strong>'+coin(x.stake)+'</strong>: the winner takes '+coin(X.pot(x.stake))+'. '+effects(x)+'</li>').join('')+'</ul>'))+
      (last?'<p class="muted">Last time, in year '+P.yearOf(last[0])+': '+last[3]+' to '+last[4]+' against '+name(s,last[1])+'.</p>':'');
  }
  // A challenge to you: on the school page and here.
  function call(s){
    const c=s.contest.call;if(!c)return '';
    const no=X.answerError(s),x=X.row(c.stake);
    return '<section class="dilemma" aria-label="Challenge"><h2>You are challenged</h2><p><strong>'+name(s,c.id)+'</strong> wants three matches at your arena for '+coin(c.stake)+' from each school. The winner takes '+coin(X.pot(c.stake))+'. Their best three average '+strength(s,c.id)+' overall, yours '+strength(s,s.school.id)+'.</p>'+
      '<button data-call="yes"'+(no?' disabled':'')+'><strong>Accept</strong><small>'+effects(x)+' You choose who fights.</small>'+(no?'<small class="unmet">'+esc(no)+'</small>':'')+'</button><button data-call="no"><strong>Turn them down</strong><small>Reputation −'+X.RULES.refuse.reputation+', supporters −'+X.RULES.refuse.fans+'.</small></button><p class="muted">No answer by '+when(c.until)+' means no.</p></section>';
  }
  // Stars whose contracts end this year.
  const stars=s=>C.roster(s).filter(f=>f.retireWeek===null&&f.contract.until===P.yearOf(s.week)&&Interest.isStar(s,f));
  function keep(s){
    const list=stars(s),open=P.YEAR_WEEKS-M.RULES.renewWeeks+1;
    return '<p>When a star’s contract is ending, rivals often offer much more. Match the wage, or pay a bonus once and keep the wage as it is.</p>'+
      (list.length?list.map(f=>{const o=Interest.bid(s,f),t=o&&C.terms(s,f.id,1,{bonus:true});
        return '<button class="world-row" data-star="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+(o?esc(o.home.name)+' offers '+coin(o.wage)+' a week':M.inTalks(s,f)?'No offer from a rival yet':'Talks open in week '+open)+'</small>'+(t?.error?'<small class="unmet">'+esc(t.error)+'</small>':'')+'</span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span><span class="row-side"><strong>'+(t?.bonus?t.bonus.toLocaleString('en-US'):o&&!t.error?'✓':'–')+'</strong><small>'+(t?.bonus?'dn bonus':o&&!t.error?'would stay':'no bonus')+'</small></span></button>';}).join(''):'<p class="muted">No star’s contract ends this year. A star has '+Interest.RULES.star.overall+' overall or more, or a title.</p>');
  }
  const page=s=>'<section>'+balance(s)+'</section><section><h2>After number 1</h2>'+chase(s)+'</section><section><h2>Challenge a school</h2>'+challenge(s)+'</section><section><h2>Keep your stars</h2>'+keep(s)+'</section>';
  // How many stars have an offer that their school has not answered, for the list of the week.
  const wanted=s=>stars(s).filter(f=>Interest.bid(s,f));
  return {page,call,stars,wanted,count};
});
