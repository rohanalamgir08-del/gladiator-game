/* Scouting: the free agents lined up at the gate, and a card on the one who has stepped forward: how good they
   are, what they cost, whether they would come. Builds HTML and draws the line; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./career.js'),require('./interest.js'),require('./school-view.js'),require('./training-view.js'),require('./potential.js'),require('./world-data.js'),null,null,null);
  else root.ScoutView=factory(root.Arena,root.People,root.Economy,root.Career,root.Interest,root.SchoolView,root.TrainingView,root.Potential,root.WorldData,root.InfoView,Art,IconArt); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,C,Interest,S,T,Can,D,Info,A,Icon){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const YOUNG=21,STEP=46,HIGH=88; // Oldest in Young; drawing units between two fighters in line, and the height of the line.

  /* ---- What stands between the player and this fighter ----
     how: ready (signs for the usual pay), extra (signs for more, and the player has it), money or no. */
  function deal(s,f,years=1){
    const usual=C.terms(s,f.id,years),more=usual.need.extra?C.terms(s,f.id,years,{extra:true}):null,t=more||usual;
    const how=usual.need.error?'no':t.error?'money':more?'extra':'ready';
    return {t,usual,how,left:M.spare(s,M.wages(s,s.school.id)+t.wage)-t.fee};
  }
  const TABS={affordable:['Affordable',(s,f,d)=>(d.how==='ready'||d.how==='extra')&&(d.left>=0||!d.t.fee),''],willing:['Want to join',(s,f)=>C.convinced(s,f),'Nobody wants to join you yet. Winning matches raises your reputation.'],young:['Young',(s,f)=>f.age<=YOUNG,'No free agent is '+YOUNG+' or younger. New ones arrive through the year.'],all:['Everyone',()=>true,'There are no free agents right now. New ones arrive through the year.']};
  // Why nobody is affordable: the first thing in the way.
  function broke(s){
    const wages=M.wages(s,s.school.id),n=C.roster(s).length;
    return n>=C.RULES.rosterMax?'Your school is full. Release somebody to make a place.':wages>M.limit(s)*.9?'You pay '+wages+' dn a week in wages, and the limit is '+M.limit(s)+'. Going over it takes savings in the treasury. Release somebody, or wait for a contract to end.':'Nobody fits your budget right now. Prize money adds to it, and a new budget comes every year.';
  }
  const top=(s,f)=>M.scoutPotential(s,f).reduce((a,b)=>a+b)/2;
  const SORTS={overall:['Best now',(s,f)=>E.overall(f)],upside:['Most room to grow',(s,f)=>top(s,f)-E.overall(f)],reports:['Scout priorities',(s,f)=>M.known(s,f)?-100:top(s,f)-E.overall(f)+(M.scoutPotential(s,f)[1]-M.scoutPotential(s,f)[0])/2],potential:['Best later',top],arrival:['Recently available',(s,f)=>f.freeSince??-Infinity],price:['Lowest price',(s,f,d)=>-d.t.fee],wage:['Lowest wage',(s,f,d)=>-d.t.wage],young:['Youngest',(s,f)=>-f.age]};
  const start=()=>({group:'affordable',loadout:'',region:'',report:'',sort:'overall',pick:null,years:1});

  /* Everybody on the market with their deal for the length picked, then the ones in this tab, in order. Settles who
     has stepped forward: they stay when only a longer contract is too much, so picking a length never swaps the card. */
  const matchesFilters=(s,f,view)=>(!view.loadout||f.loadout===view.loadout)&&(!view.region||f.region===view.region)&&
    (!view.report||(view.report==='known')===M.known(s,f));
  function line(career,view){
    const s=C.today(career),all=C.market(s).map(f=>({f,d:deal(s,f,view.years)})),by=SORTS[view.sort][1];
    const test=TABS[view.group][1],stays=x=>x.f.id===view.pick&&view.years>1&&test(s,x.f,deal(s,x.f));
    const list=all.filter(x=>(test(s,x.f,x.d)||stays(x))&&matchesFilters(s,x.f,view)).sort((a,b)=>by(s,b.f,b.d)-by(s,a.f,a.d)||E.overall(b.f)-E.overall(a.f));
    if(!list.some(x=>x.f.id===view.pick))view.pick=list[0]?.f.id??null;
    return {all,list};
  }

  /* ---- The card ---- */
  // What they do best: their three highest, from the body and the skills their class trains.
  function best(f){
    const all=[...E.trainedBy(f).map(k=>[k,E.DISCIPLINES[k],f.skills[k]]),...Object.entries(E.ATTRS).map(([k,name])=>[k,name,f.attrs[k]])];
    return all.sort((a,b)=>b[2]-a[2]).slice(0,3);
  }
  function fits(s,f){
    const mates=C.roster(s),place=mates.filter(x=>E.overall(x)>E.overall(f)).length+1,same=mates.filter(x=>x.loadout===f.loadout).length;
    const off=M.discount(f);
    return (off?'<strong>Asks '+Math.round(off*100)+'% less</strong> after '+plural(f.waits,'week')+' without a school. ':'')+'Would be your '+(place===1?'best fighter':nth(place)+' best of '+(mates.length+1))+'. '+(same?'You have '+same+' of this class.':'You have nobody of this class.');
  }
  const SCALE=[40,99],at=n=>Math.max(0,Math.min(100,(n-SCALE[0])/(SCALE[1]-SCALE[0])*100));
  // Recruitment circumstances come from the fighter's actual history.
  function marketStory(s,f){
    const titles=Object.values(s.titles||{}),champion=titles.some(t=>t.holder===f.id),
      former=titles.some(t=>t.reigns?.some(r=>r[0]===f.id)),
      last=f.moves?.filter(m=>m.type==='left').at(-1),home=last&&(last.schoolId===s.school.id?s.school:s.schools?.[last.schoolId]);
    const label=champion?'Reigning champion':former?'Former champion':f.age>=29&&P.bouts(f)>=25?'Experienced veteran':P.bouts(f)<5?f.background==='abroad'?'New to these arenas':'Unproven recruit':home?'Free agent with experience':'Independent fighter';
    const background=D.BACKGROUNDS[f.background]?.name,kin=f.kin&&s.fighters?.[f.kin.id],origin=D.MARKET_ORIGINS[f.marketOrigin];
    const detail=(background?background+' · ':'')+(home?'Previously at '+home.name+' · ':'')+(f.marketOrigin==='foreign'?'Registered in '+f.region:f.region!==s.school.region?'From '+f.region:'From your region');
    return {label,detail:detail+(kin?' · Family of '+kin.name:'')+(origin?' · '+origin:'')};
  }
  function growth(s,f){
    const now=E.overall(f),[low,high]=M.scoutPotential(s,f),sure=M.known(s,f);
    const style=M.known(s,f)&&high>now&&!Can.settled(f)?Can.STYLES[Can.style(f)]:null; // Only a scout can tell.
    return '<div class="grow"><div class="grow-bar" aria-hidden="true"><i class="now" style="width:'+at(now)+'%"></i>'+(high>now?'<i class="could'+(sure?'':' unsure')+'" style="left:'+at(now)+'%;width:'+(at(high)-at(now))+'%"></i>':'')+'</div><p>'+(high<=now&&sure?'<span class="muted">At their best already</span>':'<span class="muted">Could reach</span> <strong>'+S.potential(s,f)+'</strong>'+'<span class="muted"> · '+M.scoutConfidence(s,f)+'</span>'+(style?'<small>'+style.name+'. '+style.desc+'</small>':''))+'</p></div>';
  }
  const worst=x=>[...x.reasons].sort((a,b)=>a.n-b.n)[0].text;
  function verdict(s,f,{t,usual,how}){
    const x=usual.interest;
    if(how==='ready')return ['good','Wants to join you',''];
    if(how==='extra')return ['ask','Asks '+t.wage+' dn a week, not '+usual.wage,worst(x)+'.'];
    if(how==='no')return ['bad','Will not come',worst(x)+'.'];
    return ['bad',C.convinced(s,f)?'Wants to join, but you cannot sign them':'You cannot sign them',t.wage>M.limit(s)+M.RULES.over.most-M.wages(s,s.school.id)?'Their wage is too high for you, even if you pay to go over the limit.':t.error]; // The numbers stand below it.
  }
  function card(s,f,view){
    const d=deal(s,f,view.years),{t,how}=d,room=Math.max(0,M.limit(s)-M.wages(s,s.school.id)),over=t.error?'':t.over.fee?S.coin(t.over.fee)+' a week':t.over.next?S.coin(t.over.next)+' a week from next year':'',[tone,title,why]=verdict(s,f,d),offer=Interest.bid(s,f),known=M.known(s,f),error=C.scoutError(s,f.id);
    const story=marketStory(s,f);
    const weekly=(label,n,cls='')=>'<div><small>'+label+'</small><strong'+(cls?' class="'+cls+'"':'')+'>'+S.coin(n)+'</strong><small>a week</small></div>',once=(label,value)=>'<p class="scout-once"><span>'+label+'</span><strong>'+value+'</strong></p>';
    return '<article class="scout-card" aria-label="'+esc(f.name)+'">'+
      '<div class="scout-who">'+face(f)+'<div><h3>'+esc(f.name)+'</h3><p>'+(Info?Info.role(f):E.CLASSES[f.loadout].name)+'</p><small>'+T.PLAIN[f.loadout]+' · <span class="nowrap">Age '+f.age+'</span> · '+'<span class="nowrap">'+f.record.win+'–'+f.record.loss+'</span></small></div><b class="up-ovr">'+E.overall(f)+'<small>overall</small></b></div>'+
      '<p class="muted scout-fit"><strong>'+esc(story.label)+'</strong> · '+esc(story.detail)+'</p>'+growth(s,f)+
      '<ul class="scout-best" aria-label="Best at">'+best(f).map(([k,name,n])=>'<li>'+(Icon?Icon.html(k,30):'')+'<span>'+name+'</span><b>'+n+'</b></li>').join('')+'</ul>'+
      '<p class="muted scout-fit">'+fits(s,f)+(known&&f.hiddenTraits.length&&Info?' '+Info.traits({...f,traits:[]},true):'')+'</p>'+
      (offer?'<p class="rival-offer"><strong>'+esc(offer.home.name)+'</strong> offers '+offer.wage+' dn a week and signs them '+(offer.week>s.week?'next week':'when this round ends')+', unless you do first.</p>':'')+
      '<div class="scout-deal '+tone+'"><p class="scout-say"><strong>'+esc(title)+'</strong>'+(why?'<small>'+esc(why)+'</small>':'')+'</p>'+
      (how==='no'?'':'<div class="scout-years" role="group" aria-label="Length of the contract"><span aria-hidden="true">Years</span>'+M.YEARS.map(n=>'<button data-years="'+n+'" aria-pressed="'+(n===view.years)+'" aria-label="'+plural(n,'year')+'">'+n+'</button>').join('')+'</div>'+(view.years>=M.RULES.oath?'<p class="scout-oath">Sworn as an oath at the gate.</p>':'')+'<div class="scout-cost">'+weekly('Wage they ask',t.wage)+weekly('You have room for',room,room<t.wage?'unmet':'')+'</div>'+once('Signing fee, paid once',t.fee?S.coin(t.fee):'Free')+(over?once('Going over the wage limit, from the treasury',over):''))+'</div>'+
      '<div class="scout-acts">'+(how==='ready'?'<button class="primary" data-sign-now="'+esc(f.id)+'">Sign'+(t.fee?' for '+t.fee+' dn':'')+'</button>':how==='extra'?'<button class="primary" data-talk="'+esc(f.id)+'">Offer more</button>':'')+
      (known?'':'<button data-scout="'+esc(f.id)+'"'+(error?' disabled title="'+esc(error)+'"':'')+'>Scout <span class="nowrap">(1 report)</span></button>')+'<button data-profile="'+esc(f.id)+'">Details</button></div>'+(!known&&error?'<p class="muted scout-fit">'+esc(error)+'</p>':'')+'</article>';
  }

  /* ---- The page ---- */
  const TAGS={ready:'Wants to join',extra:'Asks for more',money:'Out of reach',no:'Will not come'};
  const status=(s,f,d)=>Interest.bid(s,f)?'<em class="late">Rival offer</em>':'<em class="'+d.how+'">'+TAGS[d.how]+'</em>';
  function page(s,view){
    const {all,list}=line(s,view),chosen=list.find(x=>x.f.id===view.pick),options=(entries,now)=>entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===now?' selected':'')+'>'+esc(label)+'</option>').join('');
    const tabs='<div class="world-tabs" role="group" aria-label="Which fighters for hire">'+Object.entries(TABS).map(([k,[name,test]])=>'<button data-group="'+k+'" aria-pressed="'+(k===view.group)+'">'+name+' <b>'+all.filter(x=>test(s,x.f,x.d)&&matchesFilters(s,x.f,view)).length+'</b></button>').join('')+'</div>';
    const filters='<div class="scout-filters"><label><span class="sr-only">Class</span><select data-market="loadout">'+options([['','All classes'],...Object.entries(E.CLASSES).map(([k,c])=>[k,c.name])],view.loadout)+'</select></label><label><span class="sr-only">Order by</span><select data-market="sort">'+options(Object.entries(SORTS).map(([k,x])=>[k,x[0]]),view.sort)+'</select></label><label><span class="sr-only">Region</span><select data-market="region">'+options([['','All regions'],...[...new Set([...all.map(x=>x.f.region),view.region].filter(Boolean))].sort().map(x=>[x,x])],view.region||'')+'</select></label><label><span class="sr-only">Scouts’ reports</span><select data-market="report">'+options([['','All reports'],['unknown','Unscouted'],['known','Scouted']],view.report||'')+'</select></label></div>';
    if(!chosen)return tabs+filters+'<p class="scout-empty">'+(view.loadout||view.region||view.report?'No fighters match these filters.':TABS[view.group][2]||broke(s))+'</p>'+(view.group==='affordable'&&view.years>1?'<p class="scout-empty">These are prices for '+plural(view.years,'year')+'. <button data-years="1">Look at 1 year</button></p>':'');
    return tabs+filters+'<div class="scout-stage"><div class="scout-line" tabindex="-1"><div class="scout-track"><canvas aria-hidden="true"></canvas>'+list.map(({f,d})=>'<button class="scout-stand" data-stand="'+esc(f.id)+'" aria-pressed="'+(f===chosen.f)+'" aria-label="'+esc(f.name)+', overall '+E.overall(f)+', '+TAGS[d.how]+'"><span class="'+d.how+'"><b>'+E.overall(f)+'</b>'+esc(f.name.split(' ')[0])+'</span></button>').join('')+'</div></div><button class="scout-step" data-step-line="-1" aria-label="Previous fighter">‹</button><button class="scout-step next" data-step-line="1" aria-label="Next fighter">›</button></div>'+
      '<div class="scout-split">'+card(s,chosen.f,view)+'<details class="scout-all fold" data-fold="compare"><summary>Compare all '+list.length+'</summary><p class="muted">Prices for a contract of '+plural(view.years,'year')+'</p><p class="scout-heads" aria-hidden="true"><span>To sign</span><span>A week</span><span>Overall</span></p>'+
      list.map(({f,d})=>'<button class="scout-row" data-pick-row="'+esc(f.id)+'" aria-pressed="'+(f===chosen.f)+'">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · Age '+f.age+' · Potential '+S.potential(s,f)+'</small>'+status(s,f,d)+'</span><span>'+(d.t.fee||'Free')+'</span><span>'+d.t.wage+'</span><b>'+E.overall(f)+'</b></button>').join('')+'</details></div>';
  }

  /* ---- The line at the gate, drawn. One fighter every STEP units; the chosen one raises their weapon. ---- */
  let back=null,backKey='';
  function draw(box,fighters,pick,time){
    const track=box.querySelector('.scout-track'),canvas=track.querySelector('canvas'),wide=box.clientWidth;if(!wide)return;
    const unit=wide<700?2:3,W=Math.max(Math.ceil(wide/unit),fighters.length*STEP+24),from=(W-fighters.length*STEP)/2+STEP/2,key=[W,time].join();
    if(key!==backKey){back=A.gate(W,HIGH,time);backKey=key;}
    A.arenaFrame(back,fighters,fighters.map((f,i)=>({x:from+i*STEP,joints:A.POSE[f.id===pick?'win':'idle'],dir:1}))).to(canvas);
    canvas.style.width=track.style.width=W*unit+'px';canvas.style.height=HIGH*unit+'px';
    track.querySelectorAll('.scout-stand').forEach((b,i)=>{b.style.left=(from+(i-.5)*STEP)*unit+'px';b.style.width=STEP*unit+'px';});
  }
  return {marketStory,matchesFilters,growth,start,TABS,SORTS,deal,line,page,draw,best};
});
