/* The Treasury page: what the school's wealth is for. Shows what is left by the end of the year and what that means
   for the next budget, then the games to host, the great works and buying a fighter out of a contract.
   Also the buyout panel on a rival's profile. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./schools.js'),require('./career.js'),require('./estate.js'),require('./school-view.js'));
  else root.EstateView=factory(root.Arena,root.People,root.Economy,root.Schools,root.Career,root.Estate,root.SchoolView);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,House,C,X,S){
  'use strict';
  const LISTED=6; // Fighters suggested for a buyout.
  const {coin}=S;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const when=week=>'week '+P.weekOfYear(week)+' of year '+P.yearOf(week);
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const note=error=>error?'<p class="unmet">'+esc(error)+'</p>':'';

  function balance(s){
    const o=X.outlook(s),w=X.under(s),row=(label,n)=>n?'<tr><th scope="row">'+label+'</th><td>'+(n>0?'+':'')+coin(n)+'</td></tr>':'';
    return '<p>Crowds and patrons fill the treasury. It pays next year’s budget first of all, so whatever you spend here competes with that.</p><table class="result-table outlook"><tbody><tr><th scope="row">In the treasury now</th><td>'+coin(s.school.treasury)+'</td></tr>'+
      row('Patrons to the end of the year',o.patrons)+row('Building upkeep',-o.upkeep)+(w?row('Work on the '+X.WORKS[w.key].name.toLowerCase(),-o.work):'')+'<tr class="total"><th scope="row">Left at the end of the year</th><td>'+coin(o.treasury)+'</td></tr></tbody></table><p><strong>Next budget: '+coin(o.budget)+'.</strong> The most your reputation allows is '+coin(M.budgetMost(s))+'. Crowd takings from your matches come on top of this.</p>'+(o.treasury<0?note('At this rate the treasury runs dry. Work would stop, and buildings without upkeep lose a level.'):'');
  }
  // What spending this much now does to next year's budget, or ''.
  function effect(s,cost){
    const now=X.outlook(s).budget,then=X.outlook(s,cost).budget;
    return then<now?'<small class="muted">Next budget falls from '+coin(now)+' to '+coin(then)+', before crowd takings.</small>':'<small class="muted">Next budget stays at '+coin(now)+'.</small>';
  }
  function games(s){
    const g=s.estate.games,held=s.estate.held[0];
    if(g){
      const x=X.SIZES[g.size],list=s.bookings.filter(b=>b.games&&b.week===g.week&&b.status!=='missed'),t=X.tally(s);
      return '<div class="aim"><h3>'+x.name+' in '+when(g.week)+'</h3><p>'+list.length+' of '+x.matches+' matches have a fighter of yours.'+(t.won+t.lost+t.drawn?' Won '+t.won+', lost '+t.lost+'.':'')+'</p><p class="muted">Win more than you lose. An empty place counts as a loss.</p><button data-games-week="'+g.week+'">Choose who fights</button></div>';
    }
    const week=X.gamesWeek(s);
    return '<p>Once a year your arena can hold games. Well-known rivals of about the level of your best fighters come to meet them, and you choose who fights whom. The next free date is '+when(week)+'.</p><p class="muted">Win more than you lose and your fighters gain fame, and supporters are happier. Do badly, or leave a match empty, and you lose as much.</p>'+
      '<div class="facilities">'+Object.entries(X.SIZES).map(([k,x])=>{const error=X.gamesError(s,k);
        return '<article class="opportunity"><strong>'+x.name+'</strong><p>'+plural(x.matches,'match').replace('matchs','matches')+'. Fame ±'+x.fame+' for everybody who fights, supporters ±'+x.fans+'.</p>'+(error?note(error):effect(s,x.cost))+'<button data-host="'+k+'"'+(error?' disabled':'')+'>Host · '+coin(x.cost)+'</button></article>';}).join('')+'</div>'+
      (held?'<p class="muted">Last time, in year '+P.yearOf(held[0])+': won '+held[2]+', lost '+held[3]+(held[4]?', '+held[4]+' empty':'')+'. '+(held[5]>0?'A fine showing.':held[5]<0?'A poor showing.':'Neither good nor bad.')+'</p>':'');
  }
  function works(s){
    const now=X.under(s),done=s.estate.works.filter(w=>w.done);
    const picker=k=>{
      const list=k==='statue'?X.heroes(s).slice(0,20).map(f=>[f.id,f.name+' · '+f.record.win+' wins']):k==='yard'?X.elsewhere(s).map(r=>[r,r]):[];
      return list.length?'<label>'+(k==='statue'?'Who':'Where')+'<select data-choice="'+k+'">'+list.map(([v,label])=>'<option value="'+esc(v)+'">'+esc(label)+'</option>').join('')+'</select></label>':'';
    };
    let html='<p>Buildings for the ages. A quarter is paid at once and the rest week by week, one work at a time. They stand on your grounds for good.</p>';
    if(now){
      const x=X.WORKS[now.key],share=Math.floor(now.paid/x.cost*100),left=Math.ceil((x.cost-now.paid)/X.weekly(now.key));
      html+='<div class="aim"><h3>'+esc(X.title(s,now))+'</h3><div class="meter" role="progressbar" aria-label="Work done" aria-valuenow="'+share+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+share+'%"></i></div><p>'+(now.idle?'<span class="unmet">Work has stopped: the treasury is empty.</span>':plural(left,'week')+' to go, at '+coin(X.weekly(now.key))+' a week.')+'</p></div>';
    }
    if(done.length)html+='<ul class="facts">'+done.map(w=>'<li><strong>'+esc(X.title(s,w))+'</strong>, finished in '+when(w.done)+'</li>').join('')+'</ul>';
    return html+'<div class="works">'+Object.entries(X.WORKS).filter(([k,x])=>s.estate.works.filter(w=>w.key===k).length<x.most).map(([k,x])=>{
      const error=X.workError(s,k),first=x.cost*X.FOUNDATION;
      return '<article class="opportunity"><strong>'+x.name+'</strong> <span class="muted">'+coin(x.cost)+' over '+x.weeks+' weeks</span><p>'+x.text+'</p>'+(error?note(error):picker(k)+'<small class="muted">Then '+coin(X.weekly(k))+' a week. '+'</small>'+effect(s,first+Math.min(x.cost-first,X.weekly(k)*M.weeksLeft(s))))+'<button data-work="'+k+'"'+(error?' disabled':'')+'>Begin · '+coin(first)+' now</button></article>';}).join('')+'</div>';
  }
  // Those who would come today, whose school would sell, and whom the player can pay.
  const candidates=s=>C.rivals(s).filter(f=>f.schoolId&&!C.terms(s,f.id,1,{buyout:true}).error).sort((a,b)=>E.overall(b)-E.overall(a)||a.age-b.age);
  function buyouts(s){
    const html='<p>Once a year you can pay a rival school to let a fighter go. Expect '+coin(X.BUYOUT.least)+' to '+coin(X.BUYOUT.most)+'. They must want to join you, and their wage counts against your limit like any other. The other school becomes richer, and will hold a grudge.</p>';
    if(s.estate.bought===P.yearOf(s.week))return html+'<p class="muted">You have already bought somebody this year.</p>';
    const all=candidates(s);
    return html+(all.length?'<h3>Best who would come today</h3>'+all.slice(0,LISTED).map(f=>'<button class="world-row" data-profile="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+f.age+' · '+esc(House.find(s,f.schoolId).name)+'</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span><span class="row-side"><strong>'+X.price(s,f).toLocaleString('en-US')+'</strong><small>dn</small></span></button>').join(''):'')+
      '<p class="muted">'+(all.length?'Open any fighter of a rival school to see their price.':s.school.treasury<X.BUYOUT.least?'The treasury holds '+coin(s.school.treasury)+', too little for anybody.':C.roster(s).length>=C.RULES.rosterMax?'Your school is full.':'Nobody you can pay would come today. Open a fighter of a rival school to see what stands in the way.')+'</p>';
  }
  const page=s=>'<section>'+balance(s)+'</section><section><h2>Host games</h2>'+games(s)+'</section><section><h2>Great works</h2>'+works(s)+'</section><section class="buyouts"><h2>Buy out a contract</h2>'+buyouts(s)+'</section>';

  // On the profile of a rival's fighter. terms is the interest and the three lengths, from school-view.js.
  function buyout(s,f,terms){
    const home=House.find(s,f.schoolId),cost=X.price(s,f),error=X.buyoutError(s,f);
    return '<h3>Buy out this contract</h3><p>'+esc(home.name)+' would let '+esc(f.name)+' go for <strong>'+coin(cost)+'</strong> from your treasury. You can do this once a year.</p>'+(error?note(error):'<ul class="facts"><li>'+effect(s,cost)+'</li><li>'+esc(home.name)+' becomes richer, and will hold a grudge.</li><li>The signing fee and the wages come from your budget, as always.</li></ul>'+terms);
  }
  return {page,buyout,candidates};
});
