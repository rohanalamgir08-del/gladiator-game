/* School and Market screens, and the contract panel on a profile. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./career.js'),require('./morale.js'),require('./starts.js'),require('./schools.js'),require('./history-view.js'),require('./interest.js'));
  else root.SchoolView=factory(root.Arena,root.People,root.Economy,root.Career,root.Morale,root.Starts,root.Schools,root.HistoryView,root.Interest);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,C,Mood,Starts,House,HV,Interest){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const coin=n=>(n<0?'−':'')+Math.abs(Math.round(n)).toLocaleString('en-US')+' dn';
  const signed=n=>(n>0?'+':'')+coin(n);
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const mood=fans=>fans>=75?'Adoring':fans>=58?'Happy':fans>=42?'Content':fans>=25?'Restless':'Angry';

  /* ---- Stars: gold for ability now, pale for what they could become ---- */
  function stars(s,f){
    const now=E.starRating(E.overall(f)),[low,high]=M.potential(s,f).map(E.starRating),most=Math.max(now,high),least=Math.max(now,low);
    const could=f.status==='retired'||most===now?'':least===most?', could reach '+most:', could reach '+least+' to '+most;
    return '<span class="star-bar" role="img" aria-label="'+now+' out of 5 stars'+could+'"><i class="could'+(least===most?'':' unsure')+'" style="width:'+most*20+'%">★★★★★</i><i class="now" style="width:'+now*20+'%">★★★★★</i>★★★★★</span>'+(least===most?'':'<span aria-hidden="true">?</span>');
  }
  const potential=(s,f)=>{const [a,b]=M.potential(s,f);return a===b?String(a):a+' to '+b;};

  /* ---- Morale: a face and a word, for the player's own fighters ---- */
  const FACES={good:['.........','.##...##.','.##...##.','.........','.........','#.......#','##.....##','.#######.','..#####..'],even:['.........','.##...##.','.##...##.','.........','.........','.........','.#######.','.#######.','.........'],low:['.........','.##...##.','.##...##.','.........','.........','..#####..','.#######.','##.....##','#.......#']};
  const pixels=rows=>'<svg viewBox="0 0 9 9" aria-hidden="true">'+rows.map((r,y)=>[...r].map((c,x)=>c==='#'?'<rect x="'+x+'" y="'+y+'" width="1.03" height="1.03"/>':'').join('')).join('')+'</svg>';
  function morale(f){
    if(f.morale===null)return '';
    const b=Mood.band(f);return '<span class="morale '+b.tone+'"><span class="sr-only">Morale: </span>'+pixels(FACES[b.tone])+b.name+'</span>';
  }
  // What it does now and what moved it lately.
  function moralePanel(s,f){
    const b=Mood.band(f),pay=Math.round((b.pay-1)*100),points=Math.round((f.morale-Mood.START)/E.FORM.range*E.FORM.accuracy*1000)/10;
    const does=[Math.abs(points)>=.5?'Attacks are '+Math.abs(points)+' points '+(points>0?'more':'less')+' accurate':'No real effect in a fight',b.leaves?'will not renew a contract':pay?'asks for '+Math.abs(pay)+'% '+(pay>0?'more':'less')+' to renew':'normal wage to renew'];
    return '<h2>Morale</h2><p>'+morale(f)+' <span class="muted">'+Math.round(f.morale)+' of 100</span></p><p class="muted">'+does.join('; ')+'.</p>'+
      (f.promise!==null?'<p class="promise">You promised a match by week '+f.promise+'.</p>':'')+
      (f.moraleLog.length?'<ul class="mood-log">'+f.moraleLog.map(([week,why,n])=>'<li><span>'+Mood.REASONS[why]+' <small>week '+week+'</small></span><strong class="'+(n>0?'win':'loss')+'">'+(n>0?'+':'−')+Math.abs(Math.round(n))+'</strong></li>').join('')+'</ul>':'<p class="muted">Matches, waiting and your choices move it.</p>');
  }

  /* ---- Contract panel on a profile ---- */
  function contractLine(s,f){
    if(!f.contract)return f.status==='retired'?'':'Free agent';
    return 'Contract: '+coin(f.contract.wage)+' a week, '+(f.retireWeek!==null?'until retirement':'to the end of year '+f.contract.until);
  }
  // Which rivals would sign a free agent, the keenest by name.
  const wanted=homes=>'Wanted by '+esc(homes[0].name)+(homes.length>1?' and '+(homes.length-1)+' more':'');
  // Three lengths side by side. Shown for free agents and during renewal talks.
  function offers(s,f,how){
    const own=C.inSchool(s,f.id),all=[1,2,3].map(n=>C.terms(s,f.id,n,how)),errors=all.map(t=>t.error);
    const shared=errors[0]&&errors.every(e=>e===errors[0])?errors[0]:'';
    return '<div class="terms">'+all.map(t=>'<div class="term"><strong>'+plural(t.years,'year')+'</strong><span>'+coin(t.wage)+' a week</span><span>'+(t.fee?coin(t.fee)+' to sign':'No signing fee')+'</span><small>To the end of year '+t.until+'</small>'+(t.error&&!shared?'<small class="unmet">'+esc(t.error)+'</small>':'')+'<button data-sign="'+t.years+'" '+(t.error?'disabled':'')+' aria-label="'+(own?'Renew':'Sign')+' for '+plural(t.years,'year')+'">'+(own?'Renew':'Sign')+'</button></div>').join('')+'</div>'+(shared?'<p class="unmet">'+esc(shared)+'</p>':'');
  }
  function scouting(s,f){
    if(f.status==='retired')return '';
    if(M.known(s,f))return f.hiddenTraits.length?'':'<p class="muted">Scouted: no hidden trait.</p>';
    const error=C.scoutError(s,f.id);
    return '<p class="muted">Potential is an estimate, and there may be a hidden trait. Signing a fighter also reveals both.</p><button data-scout="'+esc(f.id)+'" '+(error?'disabled':'')+'>Scout · '+plural(Math.floor(s.school.reports),'report')+' left</button>'+(error?'<p class="muted">'+esc(error)+'</p>':'');
  }
  /* ---- What they think of the school ----
     how is what the player has chosen to add: {extra, promise}, as in Career.terms. */
  function interest(s,f,how){
    const own=C.inSchool(s,f.id),t=C.terms(s,f.id,1,how),x=t.interest,{signs}=Interest.RULES,sure=x.total>=signs,need=t.need,offer=Interest.bid(s,f),near=E.overall(f);
    const line=r=>'<li><span><strong>'+r.name+'</strong>'+(r.most?' <b class="most">Matters most</b>':'')+'<small>'+esc(r.text)+'.</small></span><strong class="'+(r.n>0?'win':r.n<0?'loss':'')+'">'+(r.n>0?'+':r.n<0?'−':'')+Math.abs(r.n)+'</strong></li>';
    let html='<h3>'+(own?'Will they stay?':'Do they want to join?')+'</h3>'+(offer?'<p class="rival-offer"><strong>'+esc(offer.home.name)+'</strong> offers '+coin(offer.wage)+' a week. '+(own?'They go there when the year ends, unless you agree on a new contract first.':'They sign there next week, unless you sign them first.')+'</p>':'')+
      '<p>Interest <strong>'+x.total+'</strong> of 100. '+(sure?'<span class="win">Ready to '+(own?'renew':'sign')+'.</span>':'They '+(own?'renew':'sign')+' at '+signs+'.')+'</p><div class="meter interest" role="progressbar" aria-label="Interest" aria-valuenow="'+x.total+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+x.total+'%"></i><b style="left:'+signs+'%"></b></div><p class="muted">Everybody starts at '+Interest.RULES.starts+'. These reasons move it:</p><ul class="mood-log reasons">'+x.reasons.map(line).join('')+'</ul>';
    if(!sure){const tip=Interest.advice(s,f,s.school,x);if(tip)html+='<p class="muted">'+esc(tip)+'</p>';}
    if(!own&&(how.promise||!sure))html+='<label class="choice"><input type="checkbox" data-bargain="promise"'+(how.promise?' checked':'')+'> Promise a match within '+Mood.RULES.promiseWeeks+' weeks. Breaking it hurts morale badly.</label>';
    if(need.error)return html+'<p class="unmet">'+esc(need.error)+'</p>';
    if(!need.extra)return html;
    const paid=C.terms(s,f.id,1,{...how,extra:true}),jealous=Interest.envious(s,f,paid.wage),left=Math.max(M.wages(s,s.school.id)-(own?f.contract.wage:0)+paid.wage,0);
    html+='<label class="choice"><input type="checkbox" data-bargain="extra"'+(how.extra?' checked':'')+'> Pay '+coin(paid.wage)+' a week instead of '+coin(paid.usual)+' to win them over.</label>';
    if(how.extra)html+='<div class="cost"><h4>What it costs you</h4><ul><li>Your wages rise to '+left+' of '+M.RULES.wageLimit+' dn a week until the contract ends.</li><li>'+(jealous.length?esc(jealous.map(j=>j.name).join(', '))+' earn'+(jealous.length===1?'s':'')+' less while being about as good or better. They lose morale and ask for more when they renew.':'No teammate has a reason to be jealous today. Anyone of '+(near-Interest.RULES.envy.near)+' overall or better who earns less will ask for more when they renew.')+'</li>'+(need.forced&&!own?'<li>They arrive unhappy, and will not renew until their morale is '+Interest.RULES.wonOver+'.</li>':'')+'<li>Letting them go early costs half of the wages left on the contract.</li></ul></div>';
    return html;
  }
  function contract(s,f,how={}){
    const own=C.inSchool(s,f.id);
    if(f.status==='retired')return '';
    let html='<h2>Contract</h2><p>'+contractLine(s,f)+'.</p>';
    if(own){
      const talks=f.retireWeek===null&&M.inTalks(s,f);
      html+=talks?'<p>Renewal talks are open. Without a new deal they leave when the year ends.</p>'+(f.contract.forced?'<p>They came only for the money, and renew only with a morale of '+Interest.RULES.wonOver+' or more.</p>':'')+(Interest.envies(s,f)?'<p>They ask for more because '+esc(Interest.envies(s,f).name)+' is paid so well.</p>':'')+(Interest.bid(s,f)?interest(s,f,how):'')+offers(s,f,how):f.retireWeek===null?'<p class="muted">Renewal talks open in week '+(P.YEAR_WEEKS-M.RULES.renewWeeks+1)+' of year '+f.contract.until+'.</p>':'';
    }else if(!f.schoolId){
      const n=House.suitors(s,f);if(f.retireWeek===null)html+=interest(s,f,how);
      html+='<p class="muted">'+(f.retireWeek!==null?'About to retire.':n.length?wanted(n)+'.':'No rival school can sign them at the moment.')+' Wages: '+M.wages(s,s.school.id)+' of '+M.RULES.wageLimit+' dn a week.</p>'+offers(s,f,how);
    }
    return html+(own?'':scouting(s,f));
  }

  /* ---- Market ---- */
  const GROUPS={all:['Everyone',()=>true],willing:['Want to join you',(f,s)=>C.convinced(s,f)],persuade:['Would join for extra pay',(f,s)=>{const n=Interest.price(s,f,s.school);return n.extra>0;}],offered:['With a rival offer',(f,s)=>!!Interest.bid(s,f)],prospects:['Prospects (21 or younger)',f=>f.age<=21],proven:['Proven (75 or better)',f=>E.overall(f)>=75],possible:['Can sign now',(f,s)=>[1,2,3].some(n=>!C.terms(s,f.id,n).error)]};
  const middle=(s,f)=>M.potential(s,f).reduce((a,b)=>a+b)/2;
  const SORTS={overall:['Overall',(s,f)=>E.overall(f)],potential:['Potential',middle],wage:['Lowest wage',(s,f)=>-M.wage(f)],young:['Youngest',(s,f)=>-f.age]};
  const start=()=>({group:'all',loadout:'',sort:'overall'});
  const options=(entries,current)=>entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===current?' selected':'')+'>'+esc(label)+'</option>').join('');
  function market(s,view){
    const by=SORTS[view.sort][1],all=C.market(s),list=all.filter(f=>GROUPS[view.group][1](f,s)&&(!view.loadout||f.loadout===view.loadout)).sort((a,b)=>by(s,b)-by(s,a)||E.overall(b)-E.overall(a));
    const select=(key,label,entries)=>'<label>'+label+'<select data-market="'+key+'">'+options(entries,view[key])+'</select></label>';
    return '<p class="muted">'+coin(M.spare(s))+' free to spend after this year’s wages · wages '+M.wages(s,s.school.id)+' of '+M.RULES.wageLimit+' · '+C.roster(s).length+' of '+C.RULES.rosterMax+' places · '+plural(s.school.reports,'scouting report')+'</p><div class="filters">'+select('group','Show',Object.entries(GROUPS).map(([k,x])=>[k,x[0]]))+select('loadout','Class',[['','All classes'],...Object.entries(E.CLASSES).map(([k,c])=>[k,c.name])])+select('sort','Order by',Object.entries(SORTS).map(([k,x])=>[k,x[0]]))+'</div>'+
      (list.length?list.map(f=>{
        const t=C.terms(s,f.id,1),n=House.suitors(s,f),{interest:x,need}=t,offer=Interest.bid(s,f),blocked=x.total<Interest.RULES.signs;
        return '<button class="world-row market-row" data-profile="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+f.age+' · '+total(f.record)+'</small><span class="stars">'+stars(s,f)+'</span><small class="'+(blocked?'unmet':'')+'">'+'Interest '+x.total+' of '+Interest.RULES.signs+(blocked?need.error?', cannot be persuaded':', would join for '+Math.round(t.usual*(1+need.extra))+' dn':'')+'</small><small>'+(offer?'<b class="offered">'+esc(offer.home.name)+' offers '+offer.wage+' dn. Decide this week</b>':n.length?wanted(n):'No rival interest')+'</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>could reach<br>'+potential(s,f)+'</small></span><span class="row-side"><strong>'+t.wage+' dn</strong><small>a week<br>'+(t.fee?'+'+t.fee+' to sign':'no fee')+'</small></span></button>';
      }).join(''):'<p class="muted">Nobody matches. New prospects arrive through the year, and many contracts end when a new year begins.</p>')+
      '<p class="muted">Fees shown are for one year. Longer deals cost more to sign, but the wage stays the same as a fighter improves.</p>';
  }
  const total=r=>r.win+'–'+r.loss+(r.draw?'–'+r.draw:'');

  /* ---- School ---- */
  function ledger(s){
    return '<h3>Your budget</h3>'+accounts(s,M.KINDS)+'<h3>School treasury</h3>'+accounts(s,M.TREASURY);
  }
  function accounts(s,kinds){
    const pages=[['This year',s.books.year],['Last week',s.books.lastWeek],['Last year',s.books.lastYear]],used=Object.keys(kinds).filter(k=>pages.some(([,p])=>p[k]));
    const net=p=>used.reduce((a,k)=>a+(p[k]||0),0),cell=n=>'<td>'+(n?signed(n).replace(' dn',''):'–')+'</td>';
    if(!used.length)return '<p class="muted">The first entries appear after a match or at the end of the week.</p>';
    return '<table class="result-table"><thead><tr><th scope="col">Denarii</th>'+pages.map(([t])=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+used.map(k=>'<tr><th scope="row">'+kinds[k]+'</th>'+pages.map(([,p])=>cell(p[k])).join('')+'</tr>').join('')+'<tr class="total"><th scope="row">Total</th>'+pages.map(([,p])=>cell(net(p))).join('')+'</tr></tbody></table>';
  }
  // The first aim of this career, and how it is going.
  function aim(s){
    const a=Starts.aim(s);
    return a?'<div class="aim'+(a.done?' done':'')+'"><h3>'+a.title+'</h3><p>'+a.text+'</p><p class="muted">'+a.now+'.</p></div>':'';
  }
  // Whom the supporters come to see, and who cannot stand this school.
  function supporters(s){
    const h=s.school,taste=House.taste(h),foes=House.grudges(s,h).filter(x=>x.heat>=2).slice(0,3);
    return (taste?'<p>Supporters here come to see '+taste.kind(h)+'. When one of them wins, their mood rises a little more.'+(House.thaw(h)<1?' The name is not well liked, so wins bring back fewer people than elsewhere.':'')+'</p>':'')+(foes.length?'<h3>Grudges</h3>'+foes.map(x=>{const [w,l,d]=House.duel(h,x.h.id);return '<p class="feud"><strong>'+esc(x.h.name)+'</strong> · '+House.HEAT[x.heat]+'<br><span class="muted">'+esc(x.why)+(w+l+d?' This year you have won '+w+' and lost '+l+'.':'')+(x.heat>=3?' Matches between you draw a bigger crowd.':'')+'</span></p>';}).join(''):'');
  }
  function school(s){
    const home=s.school,wages=M.wages(s,home.id),left=M.weeksLeft(s),spare=M.spare(s);
    const people=C.roster(s).sort((a,b)=>(a.contract.until-b.contract.until)||b.contract.wage-a.contract.wage);
    return HV.crest(s,home)+'<div class="profile-stats"><div><span>Your budget</span><strong>'+coin(home.money)+'</strong></div><div><span>Free to spend</span><strong>'+coin(spare)+'</strong></div><div><span>School treasury</span><strong>'+coin(home.treasury)+'</strong></div><div><span>Reputation</span><strong>'+Math.round(home.reputation)+' · #'+M.schoolRank(s,home)+' of '+(Object.keys(s.schools).length+1)+'</strong></div><div><span>Supporters</span><strong>'+mood(home.fans)+' · '+Math.round(home.fans)+'</strong></div><div><span>All-time record</span><strong>'+total(home.record)+'</strong></div></div>'+aim(s)+supporters(s)+
      '<p>Your budget pays wages, signings and upgrades. '+coin(wages*left)+' of it is set aside for '+plural(left,'more week')+' of wages. Prize money adds to it.</p><p class="muted">Crowds and patrons fill the treasury instead, and the school gives you a new budget from it every year. On today’s figures the next one is '+coin(M.nextBudget(s))+(M.nextBudget(s)>=M.budgetMost(s)?', the most a school of your reputation allows':'')+'. You also keep half of what you do not spend.</p>'+
      (home.money<0?'<p class="unmet">You are in debt. Past '+coin(M.RULES.debtLimit)+', a patron clears it and your best-paid fighter leaves.</p>':'')+
      '<h3>Facilities</h3><div class="facilities">'+Object.entries(M.FACILITIES).map(([k,x])=>{
        const n=M.level(s,k),top=n>=M.MAX_LEVEL,error=M.upgradeError(s,k);
        return '<article class="opportunity"><strong>'+x.name+'</strong> <span class="muted">Level '+n+' of '+M.MAX_LEVEL+'</span><div class="tree-mastery" aria-hidden="true">'+[1,2,3,4,5].map(i=>'<i class="'+(i<=n?'filled':'')+'"></i>').join('')+'</div><p>'+x.effect(n)+'</p>'+(top?'<p class="muted">Fully upgraded.</p>':'<p class="muted">Next: '+x.effect(n+1)+'</p><button data-upgrade="'+k+'" '+(error?'disabled':'')+'>Upgrade · '+coin(M.COSTS[n+1])+'</button>')+'</article>';
      }).join('')+'</div>'+
      '<h3>Contracts</h3><p class="muted">Wages '+wages+' of '+M.RULES.wageLimit+' dn a week. No school in the empire may pay more.</p><div class="meter" role="progressbar" aria-label="Wage limit used" aria-valuenow="'+wages+'" aria-valuemin="0" aria-valuemax="'+M.RULES.wageLimit+'"><i style="width:'+Math.min(100,wages/M.RULES.wageLimit*100)+'%"></i></div>'+
      people.map(f=>'<button class="world-row" data-profile="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+f.age+(f.retireWeek!==null?' · Final season':M.inTalks(s,f)?' · <b class="unmet">Renewal talks open</b>':'')+'</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span><span class="row-side"><strong>'+f.contract.wage+' dn</strong><small>a week</small></span><span class="row-side"><strong>'+f.contract.until+'</strong><small>ends</small></span></button>').join('')+
      ledger(s);
  }
  return {aim,morale,moralePanel,stars,potential,contract,contractLine,market,school,start,coin,mood};
});
