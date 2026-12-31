/* World screen: news, schools, fighters and past years. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world.js'),require('./economy.js'),require('./history-view.js'),require('./schools.js'),require('./history.js'));
  else root.WorldView=factory(root.Arena,root.People,root.World,root.Economy,root.HistoryView,root.Schools,root.History);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,W,M,HV,House,H){
  'use strict';
  const PAGE=30;
  const TABS={news:'News',schools:'Schools',fighters:'Fighters',followed:'Following',past:'History'}; // game.js fills Following.
  const SORTS={overall:['Overall',f=>E.overall(f)],season:['Wins this year',(f,year)=>thisYear(f,year)[1]],wins:['Career wins',f=>f.record.win],popularity:['Popularity',f=>f.popularity],young:['Youngest',f=>-f.age]};
  const start=()=>({tab:'news',school:null,region:'',loadout:'',sort:'overall',past:'fame',name:null,shown:PAGE,allNews:false});
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const thisYear=(f,year)=>{const x=f.seasons[f.seasons.length-1];return x&&x[0]===year?x:[year,0,0,0,0];};
  const when=week=>'Year '+P.yearOf(week)+', week '+P.weekOfYear(week);
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const schoolOf=(s,f)=>W.school(s,f.schoolId)||null;
  const schoolName=(s,id)=>W.school(s,id)?.name||'For hire';
  const person=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const house=(s,id)=>'<button class="link" data-school="'+esc(id)+'">'+esc(schoolName(s,id))+'</button>';
  function row(s,f){
    const year=P.yearOf(s.week),x=thisYear(f,year);
    return '<button class="world-row" data-profile="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · Age '+f.age+' · '+(f.status==='retired'?'Retired':esc(schoolName(s,f.schoolId)))+'</small></span><span class="row-side"><strong>'+(f.status==='retired'?f.peak:E.overall(f))+'</strong><small>'+(f.status==='retired'?'peak':W.total(f.record))+'</small></span>'+(f.status==='retired'?'<span class="row-side"><strong>'+W.total(f.record)+'</strong><small>career</small></span>':'<span class="row-side"><strong>'+W.total({win:x[1],loss:x[2],draw:x[3]})+'</strong><small>this year</small></span>')+'</button>';
  }
  // Weeks count from the start of the career, so one before it is told as the week of its own year.
  const dated=text=>text.replace(/\bweek (0|-\d+)\b/g,(_,n)=>'week '+P.weekOfYear(Number(n)));
  // Names in a news line become links to those fighters.
  function newsLine(s,n){
    const text=n.ids.reduce((t,id)=>s.fighters[id]?t.replace(esc(s.fighters[id].name),()=>person(s,id)):t,esc(dated(n.text)));
    return '<li'+(n.own?' class="own"':'')+'><span class="muted">'+when(n.week)+'</span><br>'+text+'</li>';
  }
  // Everybody at the top of the overall scale, the player's own included.
  function greatest(s){
    const list=Object.values(s.fighters).filter(f=>f.status==='active'&&W.isGreat(f)).sort((a,b)=>E.overall(b)-E.overall(a));
    return '<h3>The greatest alive</h3><p class="muted">'+(list.length?'Fighters at '+W.RULES.great.at+' overall or more.':'Nobody has reached '+W.RULES.great.at+' overall.')+'</p>'+list.map(f=>row(s,f)).join('');
  }
  // At first only what concerns the player's school, and titles and trophies won. The rest is one tap away.
  const TOP=12,big=n=>n.own||/ is the new .*Champion|wins the .*(Tournament|Schools Cup)/.test(n.text);
  function news(s,view){
    const feature=H.feature(s),lead=feature?'<h3>From the stands</h3><ul class="news">'+newsLine(s,feature)+'</ul>':'';
    if(!s.news.length)return lead+ '<p class="muted">Nothing to report yet.</p>'+greatest(s);
    const list=view.allNews?s.news:s.news.filter(big).slice(0,TOP);
    return lead+'<h3>'+(view.allNews?'All news':'Your school and the titles')+'</h3><ul class="news">'+list.map(n=>newsLine(s,n)).join('')+'</ul><button data-all-news aria-pressed="'+!!view.allNews+'">'+(view.allNews?'Show less':'Show all '+s.news.length+' stories')+'</button>'+greatest(s);
  }
  const average=list=>list.length?Math.round(list.reduce((a,f)=>a+E.overall(f),0)/list.length):'–';
  function schools(s){
    const ratings=H.ratings(s);
    return s.regions.map(r=>{
      const homes=[s.school,...Object.values(s.schools)].filter(h=>h.region===r.id).sort((a,b)=>(b.season.win-b.season.loss)-(a.season.win-a.season.loss));
      return '<section class="region"><h3>'+esc(r.id)+'</h3><p class="muted">'+esc(r.desc)+' Known for '+r.classes.map(c=>E.CLASSES[c].name).join(' and ')+'.</p>'+homes.map(h=>{
        const list=W.members(s,h.id);
        return '<button class="world-row" data-school="'+esc(h.id)+'">'+HV.emblem(h)+'<span class="row-main"><strong>'+esc(h.name)+'</strong>'+HV.stars(ratings[h.id].stars)+'<small>'+(h===s.school?'Your school':esc(h.town))+' · '+plural(list.length,'fighter')+' · Reputation '+Math.round(h.reputation)+'</small><small class="nature">'+[House.taste(h)?.name,h===s.school?'':House.purse(h),House.standing(h)].filter(Boolean).join(' · ')+'</small></span><span class="row-side"><strong>'+average(list)+'</strong><small>average</small></span><span class="row-side"><strong>'+W.total(h.season)+'</strong><small>this year</small></span></button>';
      }).join('')+'</section>';
    }).join('');
  }
  function schoolPage(s,id){
    const h=W.school(s,id),list=W.members(s,id).sort((a,b)=>E.overall(b)-E.overall(a));
    const best=s.years.filter(y=>y.school[0]===id).map(y=>y.year);
    const past=Object.values(s.fighters).filter(f=>f.status==='retired'&&f.moves[f.moves.length-1].schoolId===id).sort((a,b)=>b.record.win-a.record.win).slice(0,5);
    return '<button data-school="">← All schools</button>'+HV.crest(s,h,h===s.school?' · Your school':'')+'<div class="profile-stats"><div><span>This year</span><strong>'+W.total(h.season)+'</strong></div><div><span>All time</span><strong>'+W.total(h.record)+'</strong></div><div><span>Reputation</span><strong>'+Math.round(h.reputation)+' · #'+M.schoolRank(s,h)+' of '+(Object.keys(s.schools).length+1)+'</strong></div><div><span>Average overall</span><strong>'+average(list)+'</strong></div><div><span>Leading school</span><strong>'+(best.length?plural(best.length,'year'):'Never')+'</strong></div></div>'+HV.school(s,h)+'<h3>Fighters</h3>'+list.map(f=>row(s,f)).join('')+(past.length?'<h3>Remembered here</h3>'+past.map(f=>row(s,f)).join(''):'');
  }
  function options(entries,current){return entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===current?' selected':'')+'>'+esc(label)+'</option>').join('');}
  function fighters(s,view){
    const year=P.yearOf(s.week),by=SORTS[view.sort][1];
    const list=Object.values(s.fighters).filter(f=>f.status==='active'&&(!view.region||f.region===view.region)&&(!view.loadout||f.loadout===view.loadout)).sort((a,b)=>by(b,year)-by(a,year)||E.overall(b)-E.overall(a));
    const select=(key,label,entries)=>'<label>'+label+'<select data-filter="'+key+'">'+options(entries,view[key])+'</select></label>';
    return '<div class="filters">'+select('region','Region',[['','All regions'],...s.regions.map(r=>[r.id,r.id])])+select('loadout','Class',[['','All classes'],...Object.entries(E.CLASSES).map(([k,c])=>[k,c.name])])+select('sort','Order by',Object.entries(SORTS).map(([k,x])=>[k,x[0]]))+'</div><p class="muted">'+plural(list.length,'active fighter')+', yours included.</p>'+list.slice(0,view.shown).map(f=>row(s,f)).join('')+(list.length>view.shown?'<button data-more>Show more</button>':'');
  }
  function render(s,view){
    const body={news:()=>news(s,view),schools:()=>view.school?schoolPage(s,view.school):schools(s),fighters:()=>fighters(s,view),followed:()=>'<div id="followed"></div>',past:()=>HV.page(s,view)}[view.tab]();
    return '<div class="world-tabs" role="group" aria-label="World pages">'+Object.entries(TABS).map(([k,label])=>'<button data-world-tab="'+k+'" aria-pressed="'+(k===view.tab)+'">'+label+'</button>').join('')+'</div>'+body;
  }
  return {start,render,when,schoolName,schoolOf,PAGE};
});
