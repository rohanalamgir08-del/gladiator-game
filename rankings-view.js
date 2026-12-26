/* Rankings screen: every fighter and school in order of Elo, and how the player's own fighters stand.
   The order comes from economy.js; this only shows it. Builds HTML only; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world.js'),require('./economy.js'),require('./history-view.js'));
  else root.RankingsView=factory(root.Arena,root.People,root.World,root.Economy,root.HistoryView);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,W,M,HV){
  'use strict';
  const PAGE=25;
  const TABS={fighters:'Fighters',schools:'Schools',yours:'Your fighters'};
  const start=()=>({tab:'fighters',list:'',shown:PAGE,by:'elo'});
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
  const results=r=>plural(r.win,'win')+', '+plural(r.loss,'loss','losses')+(r.draw?', '+plural(r.draw,'draw'):'');
  const side=(value,label)=>'<span class="row-side"><strong>'+value+'</strong><small>'+label+'</small></span>';
  const place=n=>'<span class="rank-place">'+n+'</span>';
  const schoolName=(s,f)=>W.school(s,f.schoolId)?.name||'For hire';
  const isOwn=(s,f)=>f.schoolId===s.school.id;

  // Why a fighter has no place yet, or ''.
  function missing(s,f){
    if(M.isRanked(s,f))return '';
    const more=M.RANKED_BOUTS-P.bouts(f);
    return more>0?plural(more,'more match','more matches')+' to be ranked':'Fight once to be ranked again';
  }
  function row(s,f,n,short){ // short leaves out the school, where it is the same for all.
    const name=E.CLASSES[f.loadout].name+' · Age '+f.age,wait=missing(s,f);
    return '<button class="world-row'+(isOwn(s,f)?' mine':'')+'" data-profile="'+esc(f.id)+'">'+place(wait?'–':n)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+name+(short?'':' · '+esc(schoolName(s,f)))+'</small><small>'+(wait||results(f.record))+'</small></span>'+side(E.overall(f),'overall')+side(f.rating.toLocaleString('en-US'),'Elo')+'</button>';
  }

  /* ---- The three pages ---- */
  const lists=s=>[['','Everyone',[['','Everyone',()=>true]]],['class','Class',Object.entries(E.CLASSES).map(([k,c])=>[k,c.name,f=>f.loadout===k])],['region','Region',s.regions.map(r=>[r.id,r.id,f=>f.region===r.id])]];
  function fighters(s,view){
    const groups=lists(s),all=groups.flatMap(g=>g[2]),[id,,only]=all.find(x=>x[0]===view.list)||all[0],list=M.rankings(s,only);
    const option=([k,label])=>'<option value="'+esc(k)+'"'+(k===id?' selected':'')+'>'+esc(label)+'</option>';
    return '<label class="rank-filter">Show <select data-rank-list>'+groups.map(([k,label,entries])=>k?'<optgroup label="'+label+'">'+entries.map(option).join('')+'</optgroup>':entries.map(option).join('')).join('')+'</select></label>'+
      (list.slice(0,view.shown).map((f,i)=>row(s,f,i+1)).join('')||'<p class="muted">Nobody is ranked here yet.</p>')+(list.length>view.shown?'<button data-rank-more>Show more</button>':'');
  }
  // Two lists that may disagree: who wins, and who is known. Each row shows its place in the other one.
  const ORDERS={elo:['Elo','Elo is about results: the average of a school’s '+M.TEAM+' best fighters.'],reputation:['Reputation','Reputation is about fame. Number 1 here is the school that rivals chase, and the best known get into the Schools Cup.']};
  function schools(s,view){
    const by=Object.hasOwn(ORDERS,view.by)?view.by:'elo',elo=M.schoolRankings(s),known=[...elo].sort((a,b)=>b.reputation-a.reputation),list=by==='elo'?elo:known,other=by==='elo'?known:elo;
    return '<div class="rank-orders" role="group" aria-label="Order schools by"><span>Order by</span>'+Object.entries(ORDERS).map(([k,[name]])=>'<button data-rank-by="'+k+'" aria-pressed="'+(k===by)+'">'+name+'</button>').join('')+'</div><p class="muted">'+ORDERS[by][1]+'</p>'+list.map((h,i)=>{
      const best=M.best(s,h)[0],there=by==='elo'?M.schoolRank(s,h):other.indexOf(h)+1;
      return '<button class="world-row'+(h===s.school?' mine':'')+'" data-rank-school="'+esc(h.id)+'">'+place(i+1)+HV.emblem(h)+'<span class="row-main"><strong>'+esc(h.name)+'</strong><small>'+(best?'Best: '+esc(best.name):'No fighters')+'</small><small>#'+there+' in '+(by==='elo'?'reputation':'Elo')+'</small></span>'+(by==='elo'?side(M.schoolElo(s,h).toLocaleString('en-US'),'Elo'):side(Math.round(h.reputation),'reputation'))+'</button>';
    }).join('');
  }
  function yours(s){
    const places=new Map(M.rankings(s).map((f,i)=>[f.id,i+1])),own=M.own(s);
    return '<p class="muted">Their places in the whole world.</p>'+own.sort((a,b)=>(places.get(a.id)||Infinity)-(places.get(b.id)||Infinity)||b.rating-a.rating).map(f=>row(s,f,places.get(f.id),true)).join('');
  }

  // How it works, for the Guide.
  const rules=()=>'<p>Elo shows how well a fighter has done. Overall shows how good they are: about two thirds of it is the body, and one third the skills and techniques of their class.</p><ul><li>Everybody starts at '+M.START_RATING.toLocaleString('en-US')+'. A good contender has about 1,900, a champion about 2,200, and the very best reach 2,600.</li><li>Wins raise it and losses lower it. Beating somebody stronger is worth more, and so are titles and tournaments.</li><li>It slips when a fighter rests for long, and a little at the end of every year.</li><li>The top fighters get the title shots.</li><li>A school’s Elo is the average of its '+M.TEAM+' best fighters.</li></ul>';
  const about='<button class="link" data-guide="numbers">What is Elo?</button>';
  function render(s,view){
    const tab=Object.hasOwn(TABS,view.tab)?view.tab:'fighters',body={fighters,schools,yours}[tab](s,view);
    return '<div class="world-tabs" role="group" aria-label="Rankings pages">'+Object.entries(TABS).map(([k,label])=>'<button data-rank-tab="'+k+'" aria-pressed="'+(k===tab)+'">'+label+'</button>').join('')+'</div>'+about+body;
  }
  return {rules,start,render,PAGE};
});
