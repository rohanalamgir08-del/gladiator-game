/* History on the World screen: ages, legends, the time before the records and every year since; the story of a
   school; and where a fighter comes from. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world.js'),require('./titles.js'),require('./tournaments.js'),require('./world-data.js'),require('./history.js'));
  else root.HistoryView=factory(root.Arena,root.People,root.World,root.Titles,root.Tournaments,root.WorldData,root.History);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,W,B,T,D,H){
  'use strict';
  const PAGES={ages:'Ages',legends:'Legends',years:'Year by year',before:'Before the records'},SHOWN=15;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {plural,list}=H;
  const person=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const house=(s,id)=>W.school(s,id)?'<button class="link" data-school="'+esc(id)+'">'+esc(W.school(s,id).name)+'</button>':'no school';

  /* ---- The four pages ---- */
  function ages(s){
    const all=H.ages(s);
    if(!all.length)return '<p class="muted">An age is named after ten years of records.</p>';
    return '<p class="muted">The school that stood above the rest in every ten years, by leading years, championships and tournaments.</p>'+[...all].reverse().map(a=>{
      const deeds=[a.led?'led '+plural(a.led,'year'):'',a.reigns?'crowned '+plural(a.reigns,'champion'):'',a.cups?'won '+plural(a.cups,'tournament'):''].filter(Boolean);
      const lore=D.SCHOOLS.find(x=>x.id===a.id);
      return '<article class="age"><span class="age-years">'+a.from+'–'+a.to+'</span><div><h3>The age of '+house(s,a.id)+'</h3><p>It '+list(deeds)+'.'+(a.star?' Its brightest name was '+person(s,a.star.id)+', '+B.champion(a.star.key)+(a.star.defenses?' through '+plural(a.star.defenses,'defense'):'')+'.':'')+'</p>'+(lore?'<p class="muted">Home: '+esc(lore.town)+', '+esc(lore.region)+'.</p>':'')+'</div></article>';
    }).join('');
  }
  function legends(s){
    const all=H.legends(s).slice(0,SHOWN);
    return '<p class="muted">The greatest of all time, by wins, championships, defenses and tournaments. Those still fighting can climb.</p>'+(all.length?all.map(({f,reigns,cups,from,to},i)=>{
      const titles=[...new Set(reigns.map(r=>B.champion(r.key)))];
      return '<button class="world-row" data-profile="'+esc(f.id)+'"><span class="rank-place">'+(i+1)+'</span><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+(from===null?'':from+(to===null?' to today':to===from?'':'–'+to))+'</small><small>'+(list([...titles,...(cups.length?[plural(cups.length,'tournament win')]:[])])||'Never a champion')+'</small></span><span class="row-side"><strong>'+W.total(f.record)+'</strong><small>'+(to===null?'record':'career')+'</small></span></button>';
    }).join(''):'<p class="muted">Nobody has earned a place yet.</p>');
  }
  function years(s){
    const line=r=>W.total({win:r[1],loss:r[2],draw:r[3]}),known=H.legends(s);
    return [...s.years].reverse().map(y=>{
      const x=H.year(s,y.year,known),rows=[
        'Leading school: '+house(s,y.school[0])+' '+line(y.school),
        'Best season: '+person(s,y.best[0])+' '+line(y.best),
        ...x.crowned.map(r=>'New '+B.champion(r.key)+': '+person(s,r.id)),
        ...(x.cups.length?['Tournaments: '+x.cups.map(c=>person(s,c.id)+' ('+T.name(c.key).replace(' Tournament','')+')').join(', ')]:[]),
        ...x.farewells.slice(0,3).map(k=>'Farewell: '+person(s,k.f.id)+', '+W.total(k.f.record))];
      return '<details class="year"><summary><strong>'+y.year+'</strong><span>'+esc(H.headline(s,y.year,known))+'</span></summary><p>'+rows.join('<br>')+'<br><span class="muted">'+plural(y.debuts,'newcomer')+' · '+plural(y.retired,'retirement')+'</span></p></details>';
    }).join('')||'<p class="muted">The first year is still being written.</p>';
  }
  const before=()=>'<p class="muted">What people tell about the time before every match was written down.</p>'+H.LEGENDS.map(([when,text])=>'<article class="age"><span class="age-years">'+when.replace('Year ','')+'</span><div><p>'+text+'</p></div></article>').join('');
  const BODY={ages,legends,years,before};
  const page=(s,view)=>{const open=Object.hasOwn(PAGES,view.past)?view.past:'ages';return '<div class="rank-tabs" role="group" aria-label="History pages">'+Object.entries(PAGES).map(([k,label])=>'<button data-past="'+k+'" aria-pressed="'+(k===open)+'">'+label+'</button>').join('')+'</div>'+BODY[open](s);};

  /* ---- One school ---- */
  function school(s,h){
    const lore=H.lore(h),x=H.school(s,h),foe=lore&&W.school(s,lore.foe),former=x.reigns.filter(r=>r.to!==null);
    return '<div class="lore">'+(lore?'<p>'+lore.story+'</p><p class="muted">Founded in year '+lore.founded+'. Known for its '+E.CLASSES[lore.favours].name+' fighters.'+(foe?' It has never forgiven '+house(s,foe.id)+'.':'')+'</p>':h.founded?'<p>Opened in year '+h.founded+' in '+esc(h.town)+'. Its story is yours to write.</p>':'')+'</div>'+
      (s.years.length?'<h3>In the records</h3><ul class="facts">'+H.facts(s,x).map(t=>'<li>'+esc(t)+'</li>').join('')+(former.length?'<li>Former champions: '+former.slice(0,5).map(r=>person(s,r.id)+' <span class="muted">('+B.champion(r.key).replace(' Champion','')+', '+P.yearOf(r.from)+')</span>').join(', ')+(former.length>5?' and '+(former.length-5)+' more':'')+'</li>':'')+'</ul>':'');
  }

  /* ---- One fighter ---- */
  const build=f=>E.buildOf(f)?.name||'';
  function origins(s,f){
    const b=D.BACKGROUNDS[f.background],style=E.buildOf(f),kin=f.kin&&s.fighters[f.kin.id],family=Object.values(s.fighters).filter(x=>x.kin?.id===f.id);
    return (b?'<p class="origin"><strong>'+b.name+'.</strong> '+esc(b.line.replace('{town}',f.from))+(f.debut?' Entered the arena at '+f.debut+'.':'')+'</p>':'')+
      (kin?'<p class="legacy">'+W.RELATION[f.kin.relation][0].toUpperCase()+W.RELATION[f.kin.relation].slice(1)+' of '+person(s,kin.id)+' <span class="muted">('+W.total(kin.record)+'). A known name fills seats, but promises nothing.</span></p>':'')+
      (family.length?'<p class="legacy">In the family: '+family.map(x=>person(s,x.id)+' <span class="muted">('+W.RELATION[x.kin.relation]+')</span>').join(', ')+'</p>':'')+
      (style?'<p class="origin"><strong>'+style.name+'.</strong> '+esc(style.desc)+'</p>':'');
  }
  return {PAGES,page,school,build,origins};
});
