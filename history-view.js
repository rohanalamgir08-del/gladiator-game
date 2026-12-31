/* History on the World screen: the Hall of Fame (see fame-view.js), ages, legends, the time before the records and every year since; the story of a
   school; and where a fighter comes from. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./laurels.js'),require('./engine.js'),require('./people.js'),require('./world.js'),require('./titles.js'),require('./tournaments.js'),require('./world-data.js'),require('./history.js'),require('./schools.js'),require('./economy.js'),require('./fame-view.js'),null);
  else root.HistoryView=factory(root.Laurels,root.Arena,root.People,root.World,root.Titles,root.Tournaments,root.WorldData,root.History,root.Schools,root.Economy,root.FameView,typeof Emblem==='undefined'?null:Emblem);
})(typeof globalThis!=='undefined'?globalThis:this,function(L,E,P,W,B,T,D,H,House,M,FV,Emblem){
  'use strict';
  const PAGES={fame:'Hall of Fame',ages:'Ages',legends:'Legends',records:'Records',years:'Year by year',before:'Before the records'},SHOWN=15;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {plural,list}=H;
  const person=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const house=(s,id)=>W.school(s,id)?'<button class="link" data-school="'+esc(id)+'">'+esc(W.school(s,id).name)+'</button>':'no school';

  /* ---- The four pages ---- */
  function ages(s){
    const all=H.ages(s);
    if(!all.length)return '<p class="muted">An age is named after ten years of records.</p>';
    return '<p class="muted">The school that stood above the rest in every ten years, by leading years, championships, Schools Cups and tournaments.</p>'+[...all].reverse().map(a=>{
      const deeds=[a.led?'led '+plural(a.led,'year'):'',a.reigns?'crowned '+plural(a.reigns,'champion'):'',a.schoolsCups?'won '+plural(a.schoolsCups,'Schools Cup'):'',a.cups?'won '+plural(a.cups,'tournament'):''].filter(Boolean);
      const lore=D.SCHOOLS.find(x=>x.id===a.id),era=H.decade(s,a);
      return '<article class="age"><span class="age-years">'+a.from+'–'+a.to+'</span><div><h3>The age of '+house(s,a.id)+'</h3><p>It '+list(deeds)+'.'+(a.star?' Its brightest name was '+person(s,a.star.id)+', '+B.champion(a.star.key)+(a.star.defenses?' through '+plural(a.star.defenses,'defense'):'')+'.':'')+'</p>'+(era?'<p>'+esc(era)+'</p>':'')+(lore?'<p class="muted">Home: '+esc(lore.town)+', '+esc(lore.region)+'.</p>':'')+'</div></article>';
    }).join('');
  }
  function legends(s){
    const all=H.greatness(s).slice(0,SHOWN);
    return '<p class="muted">Career legacy ranks achievements: title reigns (10, or 20 for imperial), defenses (3), tournaments (5–10), results (up to 60), winning seasons (up to 15), streaks and annual awards (up to 20), and retained wins over career titleholders (up to 12). Hall of Fame voting is separate. Individual Schools Cup contributions and older head-to-head records are incomplete.</p>'+(all.length?all.map(({f,reigns,cups,from,to,points},i)=>{
      const titles=[...new Set(reigns.map(r=>B.champion(r.key)))];
      return '<button class="world-row" data-profile="'+esc(f.id)+'"><span class="rank-place">'+(i+1)+'</span><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+(from===null?'':from+(to===null?' to today':to===from?'':'–'+to))+'</small><small>'+(list([...titles,...(cups.length?[plural(cups.length,'tournament win')]:[])])||'Never a champion')+'</small></span><span class="row-side"><strong>'+points+' pts</strong><small>'+W.total(f.record)+'</small></span></button>';
    }).join(''):'<p class="muted">Nobody has earned a place yet.</p>');
  }
  function years(s){
    const line=r=>W.total({win:r[1],loss:r[2],draw:r[3]}),known=H.legends(s);
    return [...s.years].reverse().map(y=>{
      const x=H.year(s,y.year,known),rows=[
        L.NAMES.school+': '+house(s,y.school[0])+' '+line(y.school),
        (y.laurels?L.NAMES.gladiator:'Best season')+': '+person(s,y.best[0])+' '+line(y.best),
        ...Object.entries(y.laurels||{}).filter(([k])=>k!=='gladiator').map(([k,a])=>L.NAMES[k]+': '+person(s,a[0])),
        ...x.crowned.map(r=>'New '+B.champion(r.key)+': '+person(s,r.id)),
        ...(x.schoolsCup?['Schools Cup: '+house(s,x.schoolsCup.school)]:[]),
        ...(x.cups.length?['Tournaments: '+x.cups.map(c=>person(s,c.id)+' ('+T.name(c.key).replace(' Tournament','')+')').join(', ')]:[]),
        ...x.farewells.slice(0,3).map(k=>'Farewell: '+person(s,k.f.id)+', '+W.total(k.f.record))];
      return '<details class="year"><summary><strong>'+y.year+'</strong><span>'+esc(H.headline(s,y.year,known))+'</span></summary><p>'+rows.join('<br>')+'<br><span class="muted">'+plural(y.debuts,'newcomer')+' · '+plural(y.retired,'retirement')+'</span></p></details>';
    }).join('')||'<p class="muted">The first year is still being written.</p>';
  }
  const before=()=>'<p class="muted">What people tell about the time before every match was written down.</p>'+H.LEGENDS.map(([when,text])=>'<article class="age"><span class="age-years">'+when.replace('Year ','')+'</span><div><p>'+text+'</p></div></article>').join('');
  function recordRows(s,rows){
    return rows.length?'<dl class="character">'+rows.map(r=>'<div><dt>'+esc(r.label)+'</dt><dd><strong>'+esc(r.value)+'</strong> '+(r.id&&s.fighters[r.id]?person(s,r.id):'')+(r.detail?'<p class="muted">'+esc(r.detail)+'</p>':'')+'</dd></div>').join('')+'</dl>':'<p class="muted">No eligible records yet.</p>';
  }
  function records(s){
    const table=H.schoolTable(s);
    return '<h3>Empire record book</h3><p class="muted">From recorded careers and completed seasons.</p>'+recordRows(s,H.recordBook(s))+
      '<h3>All-time schools</h3><p class="muted">12 points per Schools Cup, 4 per title reign (8 for imperial), 1 per defense, 2 per individual tournament and 3 per leading year.</p>'+
      table.map((r,i)=>'<button class="world-row" data-school="'+esc(r.id)+'"><span class="rank-place">'+(i+1)+'</span><span class="row-main"><strong>'+esc(W.school(s,r.id)?.name)+'</strong><small>'+plural(r.cups,'Schools Cup')+' · '+plural(r.titles,'title reign')+' · '+plural(r.led,'leading year')+'</small></span><span class="row-side"><strong>'+r.points+'</strong><small>pts</small></span></button>').join('');
  }
  const BODY={fame:(s,view)=>FV.hall(s,view.name),ages,legends,records,years,before};
  const page=(s,view)=>{const open=Object.hasOwn(PAGES,view.past)?view.past:'fame';return '<div class="rank-tabs" role="group" aria-label="History pages">'+Object.entries(PAGES).map(([k,label])=>'<button data-past="'+k+'" aria-pressed="'+(k===open)+'">'+label+'</button>').join('')+'</div>'+BODY[open](s,view);};

  /* ---- One school ---- */
  const emblem=(h,size)=>Emblem?Emblem.html(h,size):''; // Tests run without a canvas.
  const stars=n=>'<span class="star-bar" role="img" aria-label="'+n+' out of 5 stars"><i class="now" style="width:'+n*20+'%">★★★★★</i>★★★★★</span>';
  // Emblem, name and stars of a school, and what the stars are made of.
  function crest(s,h,line=''){
    const r=H.ratings(s)[h.id];
    return '<div class="crest">'+(Emblem?'<img class="school-standard" alt="" src="'+Emblem.banner(s,h).toDataURL()+'">':'')+'<div><h3>'+esc(h.name)+'</h3><p class="muted">'+(h.town?esc(h.town)+', ':'')+esc(h.region)+line+'</p>'+stars(r.stars)+'</div></div>'+ratings(r.numbers);
  }
  const ratings=numbers=>'<dl class="parts">'+Object.entries(H.PARTS).map(([k,[name]])=>'<div><dt>'+name+'</dt><dd><span class="meter" aria-hidden="true"><i style="width:'+numbers[k]+'%"></i></span>'+numbers[k]+'</dd></div>').join('')+'</dl>';

  // What a school is like and wants, in the words of the rules it follows. See schools.js.
  function character(s,h){
    const mine=h===s.school,taste=House.taste(h),a=House.ambition(h),row=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
    const feuds=House.grudges(s,h).slice(0,4).map(x=>{const [w,l,d]=House.duel(h,x.h.id);return '<p>'+house(s,x.h.id)+' · <strong>'+House.HEAT[x.heat]+'</strong><br><span class="muted">'+esc(x.why)+(w+l+d?' This year '+w+' won, '+l+' lost.':'')+'</span></p>';}).join('');
    return '<h3>Character</h3><dl class="character">'+
      (taste?row(mine?'Known for':'Looks for','<strong>'+taste.name+'</strong> '+(mine?'Its supporters come to see '+taste.kind(h)+'.':esc(taste.text(h)))):'')+
      (!mine&&a?row('Wants','<strong>'+a.name+'</strong> '+esc(a.text(s,h))+' <span class="muted">To call it a good year, it must '+esc(a.goal(s,h))+'. '+a.now(s,h)+'.</span>'):'')+
      (mine?'':row('Purse','<strong>'+House.purse(h)+'</strong> Pays up to '+House.limit(s,h)+' dn a week in wages.'))+
      row('Public','<strong>'+House.standing(h)+'</strong> <span class="muted">'+Math.round(h.fans)+' of 100</span>')+
      (feuds?row('Grudges',feuds):'')+'</dl>'+(mine?'':moves(s,h));
  }
  // Who came and went in the last year, and why.
  function moves(s,h){
    const all=[];
    for(const f of Object.values(s.fighters))for(const m of f.moves)if(m.schoolId===h.id&&m.week>s.week-P.YEAR_WEEKS&&m.type!=='retired')all.push({f,m});
    return all.length?'<h3>Came and went</h3><ul class="facts">'+all.sort((a,b)=>b.m.week-a.m.week).slice(0,6).map(({f,m})=>'<li>'+(m.type==='left'?person(s,f.id)+' left'+(m.why?': '+House.PARTINGS[m.why]:''):person(s,f.id)+' joined at '+(f.debut!==null&&P.bouts(f)<3?'the start of their career':E.overall(f)+' overall')+(House.likes(h,f)?', the kind it likes':''))+'.</li>').join('')+'</ul>':'';
  }
  function school(s,h){
    const lore=H.lore(h),x=H.school(s,h),former=x.reigns.filter(r=>r.to!==null),roll=H.honourRoll(s,x);
    return '<div class="lore">'+(lore?'<p>'+lore.story+'</p><p class="muted">Founded in year '+lore.founded+'. Known for its '+E.CLASSES[lore.favours].name+' fighters.'+'</p>':h.founded?'<p>Opened in year '+h.founded+' in '+esc(h.town)+'. Its story is yours to write.</p>':'')+'</div>'+character(s,h)+
      H.tradition(s,x).map(([label,line])=>'<p><strong>'+esc(label)+'</strong> · '+esc(line)+'</p>').join('')+
      '<details class="unfold"><summary>School record book</summary>'+recordRows(s,H.recordBook(s,h.id))+'</details>'+
      (roll.length?'<details class="unfold"><summary>All-time team</summary><p class="muted">One per class, ranked by titles, defenses and tournaments credited to this school.</p><ul class="facts">'+roll.map(r=>'<li>'+esc(E.CLASSES[r.loadout].name)+' · '+person(s,r.id)+'</li>').join('')+'</ul></details>':'')+
      (s.years.length?'<h3>In the records</h3><ul class="facts">'+H.facts(s,x).map(t=>'<li>'+esc(t)+'</li>').join('')+(former.length?'<li>Former champions: '+former.slice(0,5).map(r=>person(s,r.id)+' <span class="muted">('+B.champion(r.key).replace(' Champion','')+', '+P.yearOf(r.from)+')</span>').join(', ')+(former.length>5?' and '+(former.length-5)+' more':'')+'</li>':'')+'</ul>':'');
  }

  /* ---- One fighter ---- */
  const build=f=>E.buildOf(f)?.name||'';
  function origins(s,f){
    const b=D.BACKGROUNDS[f.background],style=E.buildOf(f),kin=f.kin&&s.fighters[f.kin.id],family=Object.values(s.fighters).filter(x=>x.kin?.id===f.id);
    return (b?'<p class="origin"><strong>'+b.name+'.</strong> '+esc(b.line.replace('{town}',f.from).replace('a {was}',/^[aeiou]/.test(f.was||'')?'an '+f.was:'a '+f.was))+(f.debut?' Entered the arena at '+f.debut+'.':'')+'</p>':'')+
      (kin?'<p class="legacy">'+W.RELATION[f.kin.relation][0].toUpperCase()+W.RELATION[f.kin.relation].slice(1)+' of '+person(s,kin.id)+' <span class="muted">('+W.total(kin.record)+'). A known name fills seats, but promises nothing.</span></p>':'')+
      (family.length?'<p class="legacy">In the family: '+family.map(x=>person(s,x.id)+' <span class="muted">('+W.RELATION[x.kin.relation]+')</span>').join(', ')+'</p>':'')+
      (style?'<p class="origin"><strong>'+style.name+'.</strong> '+esc(style.desc)+'</p>':'');
  }
  return {PAGES,page,school,crest,ratings,stars,emblem,build,origins};
});
