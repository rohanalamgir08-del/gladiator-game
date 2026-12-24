/* The Treasury page: what is in it and what that means for the next budget, who is after number 1, and the stars
   whose contracts are ending. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./schools.js'),require('./interest.js'),require('./career.js'),require('./school-view.js'));
  else root.TreasuryView=factory(root.Arena,root.People,root.Economy,root.Schools,root.Interest,root.Career,root.SchoolView);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,House,Interest,C,S){
  'use strict';
  const BEST=3; // The fighters that say how strong a school is.
  const {coin}=S;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const name=(s,id)=>esc(House.find(s,id)?.name||'Another school');

  // Closed at first; game.js remembers what the player opened.
  const fold=(key,title,body)=>'<details class="fold" data-fold="treasury-'+key+'"><summary>'+title+'</summary>'+body+'</details>';

  function balance(s){
    const patrons=M.patronage(s)*M.weeksLeft(s),then=s.school.treasury+patrons;
    return '<div class="profile-stats"><div><span>In the treasury</span><strong>'+coin(s.school.treasury)+'</strong></div><div><span>Next year’s budget</span><strong>'+coin(M.nextBudget({...s,school:{...s.school,treasury:then}}))+'</strong></div></div>'+fold('money','How the treasury works','<p>Crowds and patrons fill the treasury, and it pays your budget every year. What is left can go on keeping a star.</p><table class="result-table outlook"><tbody><tr><th scope="row">In the treasury now</th><td>'+coin(s.school.treasury)+'</td></tr><tr><th scope="row">Patrons to the end of the year</th><td>+'+coin(patrons)+'</td></tr><tr class="total"><th scope="row">By the end of the year</th><td>'+coin(then)+'</td></tr></tbody></table><p>The most your reputation allows as a budget is '+coin(M.budgetMost(s))+'. Crowd takings from your matches come on top of this.</p>');
  }
  // How strong the best of a school are.
  function strength(s,id){const list=Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id&&f.retireWeek===null).map(E.overall).sort((a,b)=>b-a).slice(0,BEST);return list.length?Math.round(list.reduce((a,b)=>a+b)/list.length):0;}
  function chase(s){
    if(!s.chase)return '<p class="muted">Nobody has picked a target yet. The chase starts next week.</p>';
    const mine=House.hunted(s),row=(h,text)=>'<li><strong>'+esc(h.name)+'</strong><small>Reputation '+Math.round(h.reputation)+' · best three '+strength(s,h.id)+' overall'+(text?' · '+text:'')+'</small></li>';
    return '<p>'+(mine?'You began this year as number 1, so three schools are coming for you. Losing to one of them costs twice the reputation.':'<strong>'+name(s,s.chase.leader)+'</strong> began this year as number 1, and three schools are after it.')+'</p><ul class="facts chasers">'+House.chasers(s).map(h=>row(h,House.heat(s,h,s.school)?House.HEAT[House.heat(s,h,s.school)].toLowerCase():'')).join('')+'</ul>';
  }
  // Stars whose contracts end this year.
  const stars=s=>C.roster(s).filter(f=>f.retireWeek===null&&f.contract.until===P.yearOf(s.week)&&Interest.isStar(s,f));
  function keep(s){
    const list=stars(s),open=P.YEAR_WEEKS-M.RULES.renewWeeks+1;
    return '<p>When a star’s contract is ending, rivals often offer much more. Match the wage, or pay a bonus once and keep the wage as it is.</p>'+
      (list.length?list.map(f=>{const o=Interest.bid(s,f),t=o&&C.terms(s,f.id,1,{bonus:true});
        return '<button class="world-row" data-star="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+(o?esc(o.home.name)+' offers '+coin(o.wage)+' a week':M.inTalks(s,f)?'No offer from a rival yet':'Talks open in week '+open)+'</small>'+(t?.error?'<small class="unmet">'+esc(t.error)+'</small>':'')+'</span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span><span class="row-side"><strong>'+(t?.bonus?t.bonus.toLocaleString('en-US'):o&&!t.error?'✓':'–')+'</strong><small>'+(t?.bonus?'dn bonus':o&&!t.error?'would stay':'no bonus')+'</small></span></button>';}).join(''):'<p class="muted">No star’s contract ends this year. A star has '+Interest.RULES.star.overall+' overall or more, or a title.</p>');
  }
  const page=s=>'<section>'+balance(s)+'</section><section><h2>After number 1</h2>'+chase(s)+'</section><section><h2>Keep your stars</h2>'+keep(s)+'</section>';
  // How many stars have an offer that their school has not answered, for the list of the week.
  const wanted=s=>stars(s).filter(f=>Interest.bid(s,f));
  return {page,stars,wanted};
});
