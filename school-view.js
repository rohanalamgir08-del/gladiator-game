/* School screen, and the contract panel on a profile. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./career.js'),require('./morale.js'),require('./starts.js'),require('./schools.js'),require('./history-view.js'),require('./interest.js'),require('./info-view.js'),require('./vow.js'),require('./supper.js'),require('./keepsakes.js'),require('./temper.js'),require('./history.js'),null,null);
  else root.SchoolView=factory(root.Arena,root.People,root.Economy,root.Career,root.Morale,root.Starts,root.Schools,root.HistoryView,root.Interest,root.InfoView,root.Vow,root.Supper,root.Keepsakes,root.Temper,root.History,Art,KeepView); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,C,Mood,Starts,House,HV,Interest,Info,Vow,Supper,Keepsakes,Temper,H,A,Keep){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const coin=n=>(n<0?'−':'')+Math.abs(Math.round(n)).toLocaleString('en-US')+' dn';
  const signed=n=>(n>0?'+':'')+coin(n);
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const mood=fans=>fans>=75?'Adoring':fans>=58?'Happy':fans>=42?'Content':fans>=25?'Restless':'Angry';

  /* ---- Stars: gold for ability now, pale for what they could become ---- */
  function stars(s,f){
    const now=E.starRating(E.overall(f)),[low,high]=M.scoutPotential(s,f).map(E.starRating),most=Math.max(now,high),least=Math.max(now,low);
    const could=f.status==='retired'||most===now?'':least===most?', could reach '+most:', could reach '+least+' to '+most;
    return '<span class="star-bar" role="img" aria-label="'+now+' out of 5 stars'+could+'"><i class="could'+(least===most?'':' unsure')+'" style="width:'+most*20+'%">★★★★★</i><i class="now" style="width:'+now*20+'%">★★★★★</i>★★★★★</span>'+(least===most?'':'<span aria-hidden="true">?</span>');
  }
  const potential=(s,f)=>{const [a,b]=M.scoutPotential(s,f);return a===b?String(a):a+' to '+b;};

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
    return '<h2>'+Info.term('morale')+'</h2><p>'+morale(f)+' <span class="muted">'+Math.round(f.morale)+' of 100</span></p><p class="muted">'+does.join('; ')+'.</p>'+
      (f.promise!==null?'<p class="promise">You promised a match by week '+f.promise+'.</p>':'')+
      (f.moraleLog.length?'<ul class="mood-log">'+f.moraleLog.map(([week,why,n])=>'<li><span>'+Mood.REASONS[why]+' <small>week '+week+'</small></span><strong class="'+(n>0?'win':'loss')+'">'+(n>0?'+':'−')+Math.abs(Math.round(n))+'</strong></li>').join('')+'</ul>':'<p class="muted">Matches, waiting and your choices move it.</p>');
  }

  /* ---- Contract panel on a profile ---- */
  function contractLine(s,f){
    if(!f.contract)return f.status==='retired'?'':'For hire';
    if(f.path&&['captive','debtor'].includes(f.path.kind))return coin(f.contract.wage)+' a week, until '+(f.path.kind==='captive'?'the wooden sword':'the debt is paid');
    const c=f.contract;
    return 'Contract: '+coin(c.wage)+' a week, '+(c.then?coin(c.then.wage)+' from year '+c.then.from+', ':'')+(f.retireWeek!==null?'until retirement':(c.oath?'sworn ':'')+'to the end of year '+c.until);
  }
  // Which rivals would sign a free agent, the keenest by name.
  const wanted=homes=>'Wanted by '+esc(homes[0].name)+(homes.length>1?' and '+(homes.length-1)+' more':'');
  // All lengths side by side. Shown for free agents and during renewal talks.
  function offers(s,f,how){
    const own=C.inSchool(s,f.id),verb=own?'Renew':'Sign',all=M.YEARS.map(n=>C.terms(s,f.id,n,how)),errors=all.map(t=>t.error);
    const shared=errors[0]&&errors.every(e=>e===errors[0])?errors[0]:'';
    return '<div class="terms">'+all.map(t=>'<div class="term"><strong>'+plural(t.years,'year')+'</strong><span>'+coin(t.wage)+' a week</span><span>'+(t.fee?coin(t.fee)+' to sign':'No signing fee')+'</span>'+(t.over.fee||t.over.next?'<span class="gift">Over the limit</span>':'')+'<small>To the end of year '+t.until+(t.years>=M.RULES.oath?', sworn as an oath':'')+'</small>'+(t.error&&!shared?'<small class="unmet">'+esc(t.error)+'</small>':'')+'<button data-sign="'+t.years+'" '+(t.error?'disabled':'')+' aria-label="'+verb+' for '+plural(t.years,'year')+'">'+verb+'</button></div>').join('')+'</div>'+(shared?'<p class="unmet">'+esc(shared)+'</p>':'');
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
    let html='<h3>'+(own?'Will they stay?':'Do they want to join?')+'</h3>'+(offer?'<p class="rival-offer"><strong>'+esc(offer.home.name)+'</strong> offers '+coin(offer.wage)+' a week. '+(own?'They go there when the year ends, unless you agree on a new contract first.':'They sign there '+(offer.week>s.week?'next week':'when this round ends')+', unless you sign them first.')+'</p>':'')+
      '<p>Interest <strong>'+x.total+'</strong> of 100. '+(sure?'<span class="win">Ready to '+(own?'renew':'sign')+'.</span>':'They '+(own?'renew':'sign')+' at '+signs+'.')+'</p><div class="meter interest" role="progressbar" aria-label="Interest" aria-valuenow="'+x.total+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+x.total+'%"></i><b style="left:'+signs+'%"></b></div><p class="muted">Everybody starts at '+Interest.RULES.starts+'. These reasons move it:</p><ul class="mood-log reasons">'+x.reasons.map(line).join('')+'</ul>';
    if(!sure){const tip=Interest.advice(s,f,s.school,x);if(tip)html+='<p class="muted">'+esc(tip)+'</p>';}
    if(!own&&(how.promise||!sure))html+='<label class="choice"><input type="checkbox" data-bargain="promise"'+(how.promise?' checked':'')+'> Promise a match within '+Mood.RULES.promiseWeeks+' weeks. Breaking it hurts morale badly.</label>';
    if(need.error)return html+'<p class="unmet">'+esc(need.error)+'</p>';
    if(!need.extra)return html;
    const paid=C.terms(s,f.id,1,{...how,extra:true}),jealous=Interest.envious(s,f,paid.wage),left=Math.max(M.wages(s,s.school.id)-(own?f.contract.wage:0)+paid.wage,0);
    html+='<label class="choice"><input type="checkbox" data-bargain="extra"'+(how.extra?' checked':'')+'> Pay '+coin(paid.wage)+' a week instead of '+coin(paid.usual)+' to win them over.</label>';
    if(how.extra)html+='<div class="cost"><h4>What it costs you</h4><ul><li>Your wages rise to '+left+' dn a week until the contract ends. The limit is '+M.limit(s)+'.</li><li>'+(jealous.length?esc(jealous.map(j=>j.name).join(', '))+' earn'+(jealous.length===1?'s':'')+' less while being about as good or better. They lose morale and ask for more when they renew.':'No teammate has a reason to be jealous today. Anyone of '+(near-Interest.RULES.envy.near)+' overall or better who earns less will ask for more when they renew.')+'</li>'+(need.forced&&!own?'<li>They arrive unhappy, and will not renew until their morale is '+Interest.RULES.wonOver+'.</li>':'')+'<li>Letting them go early costs half of the wages left on the contract.</li></ul></div>';
    return html;
  }
  // What going over the wage limit costs with a plan from Economy.overPlan. Empty for a school within the limit.
  function overLine(plan){
    const {fee,next,rate,nextRate}=plan;if(!fee&&!next)return '';
    return [...(fee?[coin(fee)+' a week this year ('+rate+' for each dn over)']:[]),...(next?[coin(next)+' a week next year ('+nextRate+' for each dn over)']:[])].join(', then ');
  }
  // Why somebody costs more than others as good.
  function success(s,f){
    const {fame,standing}=M.asks(f),part=n=>Math.round((n-1)*100),home=M.raised(s,f),parts=[...(part(fame)>=5&&!home?['their fame adds '+part(fame)+'%']:[]),...(part(standing)>=5?['their Elo adds '+part(standing)+'%']:[])];
    return (home&&part(fame)>=5?'<p class="win">You raised them, so they do not charge you for their fame. Others would pay '+part(fame)+'% more.</p>':'')+(parts.length?'<p class="muted">Success has its price: '+parts.join(' and ')+' to the wage they ask.</p>':'');
  }
  // The vow as part of a new contract.
  const written=(s,f,how)=>Vow.open(f)?'<label class="choice"><input type="checkbox" data-bargain="vow"'+(how.vow?' checked':'')+'> Write the vow into the contract, for '+Math.round((1-Vow.RULES.pay)*100)+'% less pay. '+(f.vow.kind==='home'?'If you let them go, supporters lose '+-Vow.RULES.booed+' more.':'If '+esc(Vow.risk(s,f))+', it costs '+-Vow.RULES.hurtWritten+' morale instead of '+-Vow.RULES.hurt+', supporters mind too, and the usual wage is due again.')+'</label>':'';
  // Who would mind losing them; see supper.js.
  function missed(s,f){
    const near=Supper.friends(s,f).map(t=>esc(t.f.name.split(' ')[0]));
    return near.length?' '+near.join(' and ')+' would lose a friend, and they ask '+Math.round((1-Supper.RULES.pay)*100)+'% less to stay.':'';
  }
  function contract(s,f,how={}){
    const own=C.inSchool(s,f.id);
    if(f.status==='retired')return '';
    let html='<h2>Contract</h2><p>'+contractLine(s,f)+'.</p>';
    if(own){
      const talks=f.retireWeek===null&&M.inTalks(s,f);
      html+=talks?'<p>Renewal talks are open. Without a new deal they leave when the year ends.'+missed(s,f)+'</p>'+(Keep?Keep.talk(s,f):'')+success(s,f)+(f.contract.forced?'<p>They came only for the money, and renew only with a morale of '+Interest.RULES.wonOver+' or more.</p>':'')+(Interest.envies(s,f)?'<p>They ask for more because '+esc(Interest.envies(s,f).name)+' is paid so well.</p>':'')+(Interest.bid(s,f)?interest(s,f,how):'')+written(s,f,how)+offers(s,f,how):f.retireWeek===null&&!(f.path&&f.path.kind!=='heir')?'<p class="muted">Renewal talks open in week '+(P.YEAR_WEEKS-M.RULES.renewWeeks+1)+' of year '+f.contract.until+'.</p>':'';
    }else if(!f.schoolId){
      const n=House.suitors(s,f);if(f.retireWeek===null)html+=interest(s,f,how);
      html+='<p class="muted">'+(f.retireWeek!==null?'About to retire.':n.length?wanted(n)+'.':'No rival school can sign them at the moment.')+' You pay '+M.wages(s,s.school.id)+' dn a week in wages and have room for '+Math.max(0,M.limit(s)-M.wages(s,s.school.id))+' more.</p>'+offers(s,f,how);
    }
    return html+(own?'':scouting(s,f));
  }

  /* ---- Next year in advance ---- */
  const TIGHT=300; // Less than this for a whole year buys a beginner or two.
  // What will be left once the wages already promised are paid, and for how many fighters. Said wherever contracts are decided.
  function sums(s){
    const {budget,kept,wages,cost,left}=C.yearAhead(s),n=C.roster(s).filter(f=>f.retireWeek===null&&f.contract.until>P.yearOf(s.week)).length;
    const row=(title,x,kind='')=>'<tr'+kind+'><th scope="row">'+title+'</th><td>'+x+'</td></tr>';
    return '<div class="next-year"><h3>Next year’s sums</h3><table class="result-table outlook"><tbody>'+row('Budget, about',coin(budget))+(kept?row(kept>0?'Kept from this year':'Debt from this year',(kept>0?'+':'−')+coin(Math.abs(kept))):'')+row('Wages promised, '+wages+' dn a week','−'+coin(cost))+row(left<0?'Short':'Left to spend',coin(Math.abs(left)),' class="total"')+'</tbody></table>'+
      '<p class="'+(left<TIGHT?'unmet':'muted')+'">'+plural(n,'fighter')+' '+(n===1?'is':'are')+' under contract for next year. '+(left<0?'Their wages are more than your budget. Only prize money could make up for it.':left<TIGHT?'That leaves little for renewals, signings and upgrades.':'What is left pays for renewals, signings and upgrades. Prize money comes on top.')+'</p></div>';
  }
  // The same after one more contract, in a line.
  function after(s,f,t){
    const own=C.inSchool(s,f.id),year=P.yearOf(s.week),weekly=M.wages(s,s.school.id)-(own?f.contract.wage:0)+t.wage;
    const coming=M.nextWages(s)-(own&&f.contract.until>year?f.contract.wage:0)+(t.until>year?t.wage:0),{left}=C.yearAhead(s,{weekly,coming,fee:t.fee});
    return left<0?'<strong class="unmet">'+coin(-left)+' short</strong> for the wages you promised':coin(left)+' left to spend after wages';
  }

  /* ---- Before and after a signature ----
     deal asks once more, with everything it costs; agreed is the moment itself. how is what was added, as in Career.terms. */
  const big=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  function deal(s,f,years,how={}){
    const own=C.inSchool(s,f.id),t=C.terms(s,f.id,years,how),first=esc(f.name.split(' ')[0]),wages=M.wages(s,s.school.id)-(own?f.contract.wage:0)+t.wage,cost=M.spare(s)-M.spare(s,wages)+t.fee,row=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
    return '<header><h2>'+(own?'Renew this contract?':'Sign '+esc(f.name)+'?')+'</h2></header><div class="picker-body"><div class="deal-who">'+big(f)+'<div><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · Age '+f.age+'</small><small><b>'+E.overall(f)+'</b> overall</small></div></div><dl class="deal-terms">'+
      row('Length',plural(years,'year')+', to the end of year '+t.until)+row('Wage',coin(t.wage)+' a week'+(own&&t.wage!==f.contract.wage?' <small>now '+coin(f.contract.wage)+'</small>':''))+row(own?'To renew':'To sign',t.fee?coin(t.fee)+' from your budget':'Free')+(how.promise&&!own?row('Promise','A match within '+Mood.RULES.promiseWeeks+' weeks'):'')+(how.vow&&own?row('Vow','Written into the contract'):'')+
      row('All your wages',coin(wages)+' a week. The limit is '+M.limit(s))+(overLine(t.over)?row('Fee for going over',overLine(t.over)+', from the treasury'):'')+(cost>t.fee?row('Cost this year',coin(cost)+' of the '+coin(M.spare(s))+' you have to spend'):'')+row('Next year',after(s,f,t))+(years>1?row('Letting them go early','Half of the wages left <small>'+coin(M.owed(s,{wage:t.wage,until:t.until})*M.RULES.severanceShare)+' today</small>'):'')+(own?'':row('Your fighters',C.roster(s).length+1+' of '+C.RULES.rosterMax))+'</dl>'+(years>=M.RULES.oath?'<p class="oath-note"><strong>Five years are sworn as an oath.</strong> Their morale rises by '+C.OATH.morale+'. If you break it, you lose '+-C.OATH.broke.reputation+' reputation and '+-C.OATH.broke.fans+' supporters, and everybody else loses '+-C.OATH.broke.morale+' morale. If they stay bitter for '+C.OATH.weeks+' weeks, they break it.</p>':'')+(t.error?'<p class="unmet">'+esc(t.error)+'</p>':'')+'<div class="risk-acts"><button data-deal="no">Not yet</button><button class="primary" data-deal="yes"'+(t.error?' disabled':'')+'>'+(years>=M.RULES.oath?'Hear the oath':own?'Renew':'Sign '+first)+'</button></div></div>';
  }
  // What it takes to let somebody go, before the player does it.
  function parting(s,f){
    const {cost,treasury,error}=M.parting(s,f),x=C.OATH.broke;
    return error?esc(error):'This costs '+coin(cost)+(cost>f.contract.wage*M.RULES.severanceWeeks?', half of the wages left on the contract':'')+(treasury?'. '+coin(treasury)+' of it comes from the treasury':'')+'.'+(f.contract.oath&&f.retireWeek===null?' <strong class="loss">You swore an oath with them.</strong> Breaking it costs '+-x.reputation+' reputation, '+-x.fans+' supporters and '+-x.morale+' morale for everybody else.':'');
  }
  // Five years at the gate, with the school looking on.
  function sworn(s,f){
    const mates=C.roster(s).filter(x=>x.id!==f.id).sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,6);
    return '<p class="oath-words">“My sword for this school, and my name with it.<br>Five years, in the sand and out of it.”</p><p class="signed-says">“'+esc(Temper.line(f,'oath'))+'”</p>'+(A&&mates.length?'<div class="witnesses" aria-hidden="true">'+mates.map(x=>'<span class="portrait" style="background-image:url('+A.portraitURL(x)+')"></span>').join('')+'</div>':'')+(mates.length?'<p class="muted">Your fighters have come to the gate to hear it.</p>':'');
  }
  // What the player learns with the signature is new only for somebody nobody had scouted.
  function agreed(s,f,t,renewed,learned){
    const memory=renewed&&Keepsakes.sum(s,f)>0?Keepsakes.speaks(s,f):null,text=memory?memory.says:Mood.says(s,f,false),hidden=(f.hiddenTraits||[]).map(k=>'<li><strong>'+P.HIDDEN[k].name+'</strong> '+P.HIDDEN[k].desc+'</li>').join('');
    return '<div class="signed'+(f.contract?.oath?' oath':'')+'"><p class="eyebrow">'+(f.contract?.oath?'The oath':renewed?'Contract renewed':'Contract signed')+'</p>'+big(f)+'<h2 tabindex="-1">'+esc(f.name)+(renewed?' stays':' joins your school')+'</h2><p>To the end of year '+t.until+', for '+coin(t.wage)+' a week.</p>'+(f.contract?.oath?sworn(s,f):text?'<p class="signed-says">“'+esc(text)+'”</p>':'')+
      (learned?'<div class="signed-news"><p>You now know: can reach <strong>'+potential(s,f)+'</strong> overall'+(hidden?'':', and has no hidden trait')+'.</p>'+(hidden?'<ul>'+hidden+'</ul>':'')+'</div>':'')+'<div class="risk-acts"><button data-deal="page">See their page</button><button class="primary" data-deal="done">Done</button></div></div>';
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
  const fold=(key,title,body,note='')=>'<details class="fold" data-fold="school-'+key+'"'+(key==='facilities'?' data-wide':'')+'><summary>'+title+(note?' <small>'+note+'</small>':'')+'</summary>'+body+'</details>';
  // What the treasury will hold when the year ends, and the budget that comes out of it.
  function ahead(s){const patrons=M.patronage(s)*M.weeksLeft(s),fee=M.overFee(s)*M.weeksLeft(s),then=Math.max(0,s.school.treasury+patrons-fee);return {patrons,fee,then,next:C.yearAhead(s).budget};}
  function outlook(s){
    const {patrons,fee,then,next}=ahead(s),row=(title,n,kind='')=>'<tr'+kind+'><th scope="row">'+title+'</th><td>'+n+'</td></tr>';
    return '<table class="result-table outlook"><tbody>'+row('In the treasury now',coin(s.school.treasury))+row('Patrons to the end of the year','+'+coin(patrons))+(fee?row('Fee for going over the wage limit','−'+coin(fee)):'')+row('By the end of the year',coin(then))+row('Next year’s budget',coin(next),' class="total"')+'</tbody></table><p class="muted">Crowd takings from your matches come on top of this. '+(next>=M.budgetMost(s)?'That budget is the most a school of your reputation allows.':'The most your reputation allows as a budget is '+coin(M.budgetMost(s))+'.')+'</p>';
  }
  // How strong the best of a school are.
  const BEST=3;
  function strength(s,id){const list=Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id&&f.retireWeek===null).map(E.overall).sort((a,b)=>b-a).slice(0,BEST);return list.length?Math.round(list.reduce((a,b)=>a+b)/list.length):0;}
  // Who is after number 1 this year.
  function chase(s){
    if(!s.chase)return '<p class="muted">Nobody has picked a target yet. The chase starts next week.</p>';
    const mine=House.hunted(s),row=(h,text)=>'<li><strong>'+esc(h.name)+'</strong><small>Reputation '+Math.round(h.reputation)+' · best three '+strength(s,h.id)+' overall'+(text?' · '+text:'')+'</small></li>';
    return '<p>'+(mine?'You began this year as number 1 in reputation, so three schools are coming for you. Losing to one of them costs twice the reputation.':'<strong>'+esc(House.find(s,s.chase.leader)?.name||'Another school')+'</strong> began this year as number 1 in reputation, and three schools are after it.')+' <span class="muted">Rankings has another list, by Elo, for who wins the most.</span></p><ul class="facts chasers">'+House.chasers(s).map(h=>row(h,House.heat(s,h,s.school)?House.HEAT[House.heat(s,h,s.school)].toLowerCase():'')).join('')+'</ul>';
  }
  // Stars whose contracts end this year, and those among them with an offer their school has not answered.
  const ending=s=>C.roster(s).filter(f=>f.retireWeek===null&&f.contract.until===P.yearOf(s.week)&&Interest.isStar(s,f));
  const tempted=s=>ending(s).filter(f=>Interest.bid(s,f));
  // Shown only in a year when a star's contract ends.
  function keep(s){
    const list=ending(s),open=P.YEAR_WEEKS-M.RULES.renewWeeks+1;if(!list.length)return '';
    return '<h3>Keep your stars</h3><p>When a star’s contract is ending, rivals often offer much more. You can match the wage. If that takes you over the wage limit, you pay a fee from the treasury for as long as you are over.</p><div class="keep">'+list.map(f=>{
      const o=Interest.bid(s,f),t=o&&C.terms(s,f.id,1,{extra:true});
      return '<button class="world-row" data-star="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+(o?esc(o.home.name)+' offers '+coin(o.wage)+' a week':M.inTalks(s,f)?'No offer from a rival yet':'Talks open in week '+open)+'</small>'+(t?.error?'<small class="unmet">'+esc(t.error)+'</small>':'')+'</span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span><span class="row-side"><strong>'+(t&&!t.error?t.wage+' dn':'–')+'</strong><small>'+(t&&!t.error?'a week to stay':o?'cannot match':'')+'</small></span></button>';}).join('')+'</div>';
  }
  // Wages against the limit, what being over costs, and how long the treasury can carry it.
  function limits(s,wages){
    const {fee}=M.overPlan(s),most=M.limit(s);
    if(!fee)return '<p class="muted">Wages '+wages+' of '+most+' dn a week</p>';
    const weeks=Math.floor(Math.max(0,s.school.treasury)/fee);
    return '<div class="over-limit"><p><strong>'+(wages-most)+' dn over the wage limit.</strong> This costs <strong>'+coin(fee)+' a week</strong> from the treasury, which can pay for '+(weeks>P.YEAR_WEEKS*2?'more than two years':plural(weeks,'week'))+'.</p><p class="muted">Next year each dn over costs '+M.overRate(s,(s.school.over?.years||0)+1)+' instead of '+M.overRate(s)+'.</p></div>';
  }
  // What every star is worth, where the school stands and what comes next.
  function ladder(s){
    const now=M.limit(s),then=M.nextLimit(s),has=Math.max(1,Math.floor(s.school.stars||0)),{place,of,next,needs}=H.standingOf(s);
    return '<ol class="star-limits" aria-label="Wage limit by school stars">'+[1,2,3,4,5].map(n=>'<li'+(n===has?' class="now" aria-current="true"':n<has?' class="had"':'')+'><span>'+n+' <i aria-hidden="true">★</i><span class="sr-only">star'+(n>1?'s':'')+'</span></span><strong>'+M.limitFor(n)+'</strong></li>').join('')+'</ol><p class="muted">Your stars set the wage limit when a year begins. '+(then!==now?'<strong class="'+(then>now?'win':'loss')+'">As things stand, it will be '+then+' next year.</strong> ':'')+'By stars you are number '+place+' of '+of+' schools'+(next?', and '+plural(next,'star')+' start'+(next===1?'s':'')+' at number '+needs:', the best there is')+'.</p>';
  }
  // What part of the wages one fighter takes. The bars compare everybody with whoever earns the most.
  function share(f,wages,top){
    const w=f.contract.wage;if(!w)return '<small>No wage</small>';
    return '<span class="wage-share"><i style="width:'+w/top.contract.wage*100+'%"></i></span><small>'+Math.max(1,Math.round(w/wages*100))+'% of the wages</small>';
  }
  // What comes free when the year ends, if nobody renews.
  function expiring(s,people){
    const out=people.filter(f=>f.contract.wage&&f.contract.until===P.yearOf(s.week)),sum=out.reduce((n,f)=>n+f.contract.wage,0);
    return out.length?'<p class="muted">'+plural(out.length,'contract')+' worth '+coin(sum)+' a week end'+(out.length===1?'s':'')+' with this year.</p>':'';
  }
  // The rule itself, for whoever wants to know.
  const limitRule=s=>'<p class="muted">The wage limit is '+M.limit(s)+' dn a week. You may go up to '+M.RULES.over.most+' over, for a fee from the treasury. It starts at '+M.RULES.over.first+' dn a week for each dn over and rises by '+M.RULES.over.step+' every year in a row. A whole year within the limit resets it. If the treasury runs out, your budget pays.</p>';
  function school(s){
    const ready=Object.keys(M.FACILITIES).filter(k=>!M.upgradeError(s,k)).length;
    const home=s.school,wages=M.wages(s,home.id),left=M.weeksLeft(s),spare=M.spare(s);
    const people=C.roster(s).sort((a,b)=>b.contract.wage-a.contract.wage||E.overall(b)-E.overall(a)),full=Math.max(wages,M.limit(s));
    return '<div class="profile-stats"><div><span>'+Info.term('budget','Your budget')+'</span><strong>'+coin(home.money)+'</strong></div><div><span>'+Info.term('spend','Free to spend')+'</span><strong>'+coin(spare)+'</strong></div><div><span>'+Info.term('treasury')+'</span><strong>'+coin(home.treasury)+'</strong></div><div><span>Next year’s budget</span><strong>'+coin(ahead(s).next)+'</strong></div></div>'+(home.money<0?'<p class="unmet">You are in debt. Past '+coin(M.RULES.debtLimit)+', a patron clears it and your best-paid fighter leaves.</p>':'')+keep(s)+
      '<h3>Contracts</h3>'+limits(s,wages)+'<div class="meter bill'+(wages>M.limit(s)?' over':'')+'" role="progressbar" aria-label="Wage limit used" aria-valuenow="'+Math.min(wages,M.limit(s))+'" aria-valuemin="0" aria-valuemax="'+M.limit(s)+'">'+people.filter(f=>f.contract.wage).map(f=>'<i style="width:'+f.contract.wage/full*100+'%"></i>').join('')+'</div>'+ladder(s)+'<h3>Who takes up the wages</h3>'+expiring(s,people)+
      '<p class="contract-heads" aria-hidden="true"><span>Overall</span><span>A week</span><span>Ends</span></p>'+people.map(f=>'<button class="world-row" data-profile="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · Age '+f.age+(f.retireWeek!==null?' · Final season':M.inTalks(s,f)?' · <b class="unmet">Renewal talks open</b>':'')+'</small>'+share(f,wages,people[0])+'</span><span class="row-side"><strong>'+E.overall(f)+'</strong><small class="sr-only">overall</small></span><span class="row-side"><strong>'+f.contract.wage+' dn</strong><small class="sr-only">a week</small></span><span class="row-side"><strong>'+(f.path&&f.path.kind!=='heir'?'Free':f.contract.until)+'</strong><small class="sr-only">ends</small></span></button>').join('')+sums(s)+
      '<div class="folds">'+fold('money','How the money works','<p>Your budget pays wages, signings and upgrades. '+coin(wages*left)+' of it is set aside for '+plural(left,'more week')+' of wages. Prize money adds to it.</p><p class="muted">Crowds and patrons fill the treasury instead, and the school gives you a new budget from it every year. You also keep a quarter of what you do not spend, and the rest returns to the treasury.</p>'+limitRule(s)+outlook(s))+fold('facilities','Facilities','<p class="muted">Your budget pays for an upgrade. Levels 4 and 5 also need a respected school.</p><div class="facilities">'+Object.entries(M.FACILITIES).map(([k,x])=>{
        const n=M.level(s,k),top=n>=M.MAX_LEVEL,error=M.upgradeError(s,k);
        return '<article class="opportunity"><strong>'+x.name+'</strong> <span class="muted">Level '+n+' of '+M.MAX_LEVEL+'</span><div class="tree-mastery" aria-hidden="true">'+[1,2,3,4,5].map(i=>'<i class="'+(i<=n?'filled':'')+'"></i>').join('')+'</div><p>'+x.effect(n)+'</p>'+(top?'<p class="muted">Fully upgraded.</p>':'<p class="muted">Next: '+x.effect(n+1)+'</p><button data-upgrade="'+k+'" '+(error?'disabled':'')+'>Upgrade · '+coin(M.COSTS[n+1])+'</button>'+(error&&M.spare(s)>=M.COSTS[n+1]?'<p class="unmet">'+error+'</p>':''))+'</article>';
      }).join('')+'</div>',ready?plural(ready,'upgrade')+' to buy':'')+fold('accounts','Accounts',ledger(s))+fold('chase','After number 1 in reputation',chase(s),s.chase&&House.hunted(s)?'they are after you':'')+
      fold('about','About your school',HV.crest(s,home)+'<div class="profile-stats"><div><span>'+Info.term('reputation')+'</span><strong>'+Math.round(home.reputation)+' · #'+M.schoolRank(s,home)+' of '+(Object.keys(s.schools).length+1)+'</strong></div><div><span>'+Info.term('supporters')+'</span><strong>'+mood(home.fans)+' · '+Math.round(home.fans)+'</strong></div><div><span>All-time record</span><strong>'+total(home.record)+'</strong></div></div>'+aim(s)+supporters(s),'#'+M.schoolRank(s,home)+' in reputation')+'</div>';
  }
  return {overLine,deal,agreed,parting,sums,aim,morale,moralePanel,stars,potential,contract,contractLine,school,tempted,coin,mood};
});
