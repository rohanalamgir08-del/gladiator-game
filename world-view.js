/* World screen: news, schools, fighters and past years. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world.js'),require('./economy.js'),require('./history-view.js'),require('./schools.js'),require('./history.js'));
  else root.WorldView=factory(root.Arena,root.People,root.World,root.Economy,root.HistoryView,root.Schools,root.History);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,W,M,HV,House,H){
  'use strict';
  const PAGE=30;
  const TABS={news:'News',rankings:'Rankings',schools:'Schools',fighters:'Fighters',past:'History'};
  const SORTS={overall:['Overall',f=>E.overall(f)],season:['Wins this year',(f,year)=>thisYear(f,year)[1]],wins:['Career wins',f=>f.record.win],popularity:['Popularity',f=>f.popularity],young:['Youngest',f=>-f.age]};
  const start=()=>({tab:'news',school:null,region:'',loadout:'',sort:'overall',list:'world',past:'ages',shown:PAGE});
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const thisYear=(f,year)=>{const x=f.seasons[f.seasons.length-1];return x&&x[0]===year?x:[year,0,0,0,0];};
  const when=week=>'Year '+P.yearOf(week)+', week '+P.weekOfYear(week);
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const schoolName=(s,id)=>W.school(s,id)?.name||'Free agent';
  const person=(s,id)=>'<button class="link" data-profile="'+esc(id)+'">'+esc(s.fighters[id].name)+'</button>';
  const house=(s,id)=>'<button class="link" data-school="'+esc(id)+'">'+esc(schoolName(s,id))+'</button>';
  function row(s,f){
    const year=P.yearOf(s.week),x=thisYear(f,year);
    return '<button class="world-row" data-profile="'+esc(f.id)+'"><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+f.age+' · '+(f.status==='retired'?'Retired':esc(schoolName(s,f.schoolId)))+'</small></span><span class="row-side"><strong>'+(f.status==='retired'?f.peak:E.overall(f))+'</strong><small>'+(f.status==='retired'?'peak':W.total(f.record))+'</small></span>'+(f.status==='retired'?'<span class="row-side"><strong>'+W.total(f.record)+'</strong><small>career</small></span>':'<span class="row-side"><strong>'+W.total({win:x[1],loss:x[2],draw:x[3]})+'</strong><small>this year</small></span>')+'</button>';
  }
  // Names in a news line become links to those fighters.
  function newsLine(s,n){
    const text=n.ids.reduce((t,id)=>s.fighters[id]?t.replace(esc(s.fighters[id].name),()=>person(s,id)):t,esc(n.text));
    return '<li'+(n.own?' class="own"':'')+'><span class="muted">'+when(n.week)+'</span><br>'+text+'</li>';
  }
  // Everybody at the top of the overall scale, the player's own included.
  function greatest(s){
    const list=Object.values(s.fighters).filter(f=>f.status==='active'&&W.isGreat(f)).sort((a,b)=>E.overall(b)-E.overall(a));
    return '<h3>The greatest alive</h3><p class="muted">'+(list.length?'Fighters at '+W.RULES.great.at+' overall or more.':'Nobody has reached '+W.RULES.great.at+' overall.')+'</p>'+list.map(f=>row(s,f)).join('')+'<h3>Latest news</h3>';
  }
  const news=s=>greatest(s)+(s.news.length?'<ul class="news">'+s.news.map(n=>newsLine(s,n)).join('')+'</ul>':'<p class="muted">Nothing to report yet.</p>');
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
    return '<button data-school="">← All schools</button>'+HV.crest(s,h,h===s.school?' · Your school':'')+'<div class="profile-stats"><div><span>This year</span><strong>'+W.total(h.season)+'</strong></div><div><span>All time</span><strong>'+W.total(h.record)+'</strong></div><div><span>Reputation</span><strong>'+Math.round(h.reputation)+' · #'+M.schoolRank(s,h)+'</strong></div><div><span>Average overall</span><strong>'+average(list)+'</strong></div><div><span>Leading school</span><strong>'+(best.length?plural(best.length,'year'):'Never')+'</strong></div></div>'+HV.school(s,h)+'<h3>Fighters</h3>'+list.map(f=>row(s,f)).join('')+(past.length?'<h3>Remembered here</h3>'+past.map(f=>row(s,f)).join(''):'');
  }
  function options(entries,current){return entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===current?' selected':'')+'>'+esc(label)+'</option>').join('');}
  function fighters(s,view){
    const year=P.yearOf(s.week),by=SORTS[view.sort][1];
    const list=Object.values(s.fighters).filter(f=>f.status==='active'&&(!view.region||f.region===view.region)&&(!view.loadout||f.loadout===view.loadout)).sort((a,b)=>by(b,year)-by(a,year)||E.overall(b)-E.overall(a));
    const select=(key,label,entries)=>'<label>'+label+'<select data-filter="'+key+'">'+options(entries,view[key])+'</select></label>';
    return '<div class="filters">'+select('region','Region',[['','All regions'],...s.regions.map(r=>[r.id,r.id])])+select('loadout','Class',[['','All classes'],...Object.entries(E.CLASSES).map(([k,c])=>[k,c.name])])+select('sort','Order by',Object.entries(SORTS).map(([k,x])=>[k,x[0]]))+'</div><p class="muted">'+plural(list.length,'active fighter')+', yours included.</p>'+list.slice(0,view.shown).map(f=>row(s,f)).join('')+(list.length>view.shown?'<button data-more>Show more</button>':'');
  }
  // Every list uses the same ranking points; only who is included changes.
  const LISTS=s=>[['world','World',()=>true],...Object.entries(E.CLASSES).map(([k,c])=>[k,c.name,f=>f.loadout===k]),...s.regions.map(r=>[r.id,r.id,f=>f.region===r.id])];
  function rankings(s,view){
    const lists=LISTS(s),[id,,only]=lists.find(x=>x[0]===view.list)||lists[0],list=M.rankings(s,only);
    return '<div class="rank-tabs" role="group" aria-label="Ranking lists">'+lists.map(([k,label])=>'<button data-list="'+esc(k)+'" aria-pressed="'+(k===id)+'">'+esc(label)+'</button>').join('')+'</div><p class="muted">Places come from results: beating strong opponents counts most, and idle fighters slip. A fighter needs '+M.RANKED_BOUTS+' matches, one of them in the past year.</p>'+
      (list.length?list.slice(0,view.shown).map((f,i)=>'<button class="world-row'+(f.schoolId===s.school.id?' mine':'')+'" data-profile="'+esc(f.id)+'"><span class="rank-place">'+(i+1)+'</span><span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+esc(schoolName(s,f.schoolId))+'</small></span><span class="row-side"><strong>'+W.total(f.record)+'</strong><small>record</small></span><span class="row-side"><strong>'+f.rating+'</strong><small>points</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong><small>overall</small></span></button>').join(''):'<p class="muted">Nobody is ranked here yet.</p>')+(list.length>view.shown?'<button data-more>Show more</button>':'');
  }
  function places(s,f){
    if(!M.isRanked(s,f))return 'Unranked';
    return '#'+M.rank(s,f)+' in the world<br>#'+M.rank(s,f,x=>x.loadout===f.loadout)+' '+E.CLASSES[f.loadout].name+'<br>#'+M.rank(s,f,x=>x.region===f.region)+' in '+esc(f.region);
  }
  function render(s,view){
    const body={news:()=>news(s),rankings:()=>rankings(s,view),schools:()=>view.school?schoolPage(s,view.school):schools(s),fighters:()=>fighters(s,view),past:()=>HV.page(s,view)}[view.tab]();
    return '<div class="world-tabs" role="group" aria-label="World pages">'+Object.entries(TABS).map(([k,label])=>'<button data-world-tab="'+k+'" aria-pressed="'+(k===view.tab)+'">'+label+'</button>').join('')+'</div>'+body;
  }
  // Career so far, for a fighter's profile.
  function career(s,f){
    const foes=P.rivalries(f).slice(0,5);
    const seasons=[...f.seasons].reverse().map(x=>'<tr><th scope="row">'+(x[0]===null?'Earlier':x[0])+'</th><td>'+x[1]+'</td><td>'+x[2]+'</td><td>'+x[3]+'</td><td>'+x[4]+'</td></tr>').join('');
    return (seasons?'<h3>Season by season</h3><table class="result-table"><thead><tr><th scope="col">Year</th><th scope="col">Won</th><th scope="col">Lost</th><th scope="col">Drawn</th><th scope="col">Overall</th></tr></thead><tbody>'+seasons+'</tbody></table>':'')+
      (f.bestStreak>=3?'<p>Longest winning run: '+f.bestStreak+(f.streak>=3?' · Current run: '+f.streak:'')+'</p>':'')+
      (foes.length?'<h3>Rivalries</h3>'+foes.map(([id,m])=>'<p>'+person(s,id)+' · '+P.GRUDGES[P.grudge(f,id)]+' <span class="muted">Won '+m[0]+', lost '+m[1]+(m[2]?', drew '+m[2]:'')+'</span></p>').join(''):'')+
      (f.recent.length?'<h3>Latest matches</h3>'+f.recent.map(([week,id,r,method,round])=>'<div class="history-row"><strong class="'+r+'">'+r.toUpperCase()+'</strong><span>'+person(s,id)+(method?' <span class="muted">'+E.METHODS[method]+(E.isEarly(method)?', round '+round:'')+'</span>':'')+'</span><span class="muted">'+when(week)+'</span></div>').join(''):'');
  }
  return {start,render,career,places,when,schoolName,PAGE};
});
