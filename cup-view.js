/* The Schools Cup page: where your school stands, the screen where you name a team, the tie as it is
   fought and the bracket; the note at the school, and cups on school pages. Builds HTML only; game.js
   wires the buttons. cup.js has the rules. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./cup.js'),require('./career.js'),require('./world-view.js'),require('./title-view.js'),require('./schools.js'));
  else root.CupView=factory(root.Arena,root.People,root.SchoolsCup,root.Career,root.WorldView,root.TitleView,root.Schools,Art,Emblem); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,K,C,V,TV,House,A,Em){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const inWeeks=n=>n<=0?'this week':n===1?'next week':'in '+n+' weeks';
  const {RULES,REWARDS,ROUNDS}=K,TEAM=RULES.team;
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const emblem=(h,size)=>Em?Em.html(h,size):'';
  const link=f=>'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>';
  const school=(s,id)=>House.find(s,id),mine=(s,id)=>id===s.school.id;
  const schoolLink=(s,id)=>'<button class="link" data-cup-school="'+esc(id)+'">'+esc(school(s,id).name)+'</button>';
  const button=(attr,label,main)=>'<button '+attr+(main?' class="primary"':'')+'>'+label+'</button>';
  const round=n=>ROUNDS[n].toLowerCase(),rounds=['Regional finals','Semifinals','Final'];
  const about=(s,f)=>'<b>'+E.overall(f)+'</b> '+E.CLASSES[f.loadout].name+' · <span class="nowrap">Age '+f.age+'</span>'+(K.tired(s,f)?' · <span class="unmet">tired</span>':'');
  const PURSE={region:REWARDS.region.purse,finalist:REWARDS.region.purse+REWARDS.finalist.purse,winner:REWARDS.region.purse+REWARDS.winner.purse};

  // The page's own state: the team being put together, the place picked up, and what is folded out.
  const start=()=>({week:null,team:[],slot:null,round:null,open:null,declining:false});
  // Keeps the team on the screen possible: a new week starts from the suggestion, and nobody who cannot fight stays in.
  function ready(s,view){
    if(view.week!==s.week)Object.assign(view,{week:s.week,team:K.suggest(s,s.school.id),slot:null,declining:false});
    const can=new Set(K.available(s,s.school.id).map(f=>f.id));view.team=view.team.map(id=>can.has(id)?id:null);
    return view.team;
  }
  // Puts a fighter in a place. Somebody already in the team changes places with whoever stands there.
  function put(team,slot,id){const next=[...team],was=id?next.indexOf(id):-1;if(was>=0)next[was]=next[slot];next[slot]=id;return next;}

  /* ---- Where the school stands ---- */
  function standing(s){
    const c=s.cup.now,x=K.own(s),year=P.yearOf(s.week);
    if(c&&c.winner&&c.year===year)return {phase:'over',c};
    if(!c||c.winner)return {phase:'ahead',c:null};
    return {phase:x?x.week<=s.week?'now':'soon':K.alive(s,s.school.id)?'through':c.rounds.flat().some(t=>[t.a,t.b].includes(s.school.id))?'out':'watching',c,x};
  }
  function plate(s,id,t){
    const h=school(s,id),role=t.a===id?'Favourite':'Underdog';
    return '<div class="plate'+(mine(s,id)?' mine':'')+'">'+emblem(h,'mid')+'<div>'+schoolLink(s,id)+'<small>'+(mine(s,id)?'Your school':esc(h.region))+'</small><small><b>'+role+'</b> · reputation '+Math.round(h.reputation)+'</small></div></div>';
  }
  const plates=(s,t,me)=>{const list=me===1?[t.b,t.a]:[t.a,t.b];return '<div class="plates">'+plate(s,list[0],t)+'<span>against</span>'+plate(s,list[1],t)+'</div>';};
  function lead(s,at,view){
    const {phase,c,x}=at,box=(eyebrow,title,text,actions,extra='')=>'<section class="tour-lead" aria-label="What to do next"><p class="eyebrow">'+eyebrow+'</p><h2>'+title+'</h2>'+extra+'<div class="booking-actions">'+actions.join('')+'</div><div class="tour-words">'+text.filter(Boolean).map(t=>'<p>'+t+'</p>').join('')+'</div></section>';
    const next=K.nextNaming(s),later='The next eight schools are named in week '+next+', '+inWeeks(next-s.week)+'.';
    if(x){
      const t=x.tie,me=K.side(s,t),them=school(s,K.foe(s,t)),heat=House.heat(s,s.school,them),where=K.at(s,x.round,t);
      const stakes=x.round===2?'The winner takes the Schools Cup.':'The winner goes through to the '+round(x.round+1)+' in week '+K.roundWeek(c,x.round+1)+'.',grudge=heat?House.HEAT[heat]+': your schools have a history'+(House.feud(s,s.school,them)?', and it draws a bigger crowd':'')+'.':'';
      if(phase==='soon')return box(ROUNDS[x.round]+' · week '+x.week+', '+inWeeks(x.week-s.week),'Your school meets '+esc(them.name),
        [me?'You are the underdog, so you will see their team in order before you name yours.':'You are the favourite. You name your five first, and they answer.','Matches in the last weeks before it can leave your best fighters tired. '+stakes,grudge],
        [button('data-to="trainingView"','Train your fighters',true),...(K.mayDecline(s)?view.declining?[button('data-cup-decline','Yes, give up the place'),button('data-cup-declining=""','Keep it')]:[button('data-cup-declining="1"','Give up the place')]:[])],plates(s,t,me));
      if(!t.teams[me])return box(ROUNDS[x.round]+' · this week · '+esc(where.venue),'Name your team',
        [me?'They have named their five in order. Find the matches you can win: three are enough.':'You are the favourite, so you name your five first and they answer. Leave no easy place.',stakes,grudge],
        [button('data-cup-jump','Choose your team',true)],plates(s,t,me));
      const [a,b]=me?K.score(t).reverse():K.score(t),bout=C.due(s).find(b=>b.cup),n=t.bouts.length+1;
      return box(ROUNDS[x.round]+' · match '+n+' of '+TEAM,a===b?'Level at '+a+'–'+b:a>b?'You lead '+a+'–'+b:'You are behind '+a+'–'+b,
        ['Next: '+esc(s.fighters[bout.fighterId].name)+' against '+esc(s.fighters[bout.opponentId].name)+'.','The first to three wins goes through. '+stakes],
        [button('data-play="'+bout.id+'"','Plan and watch match '+n,true),button('data-sim="'+bout.id+'"','Simulate it'),button('data-cup-finish','Simulate the rest')],plates(s,t,me));
    }
    if(phase==='through')return box('Through to the '+round(c.rounds.length),'Your school goes on',['The other ties of this round are fought at the end of the week. You will then know who you meet in week '+K.roundWeek(c,c.rounds.length)+'.'],[button('data-to="trainingView"','Train your fighters',true)]);
    if(phase==='over'){
      const own=mine(s,c.winner),t=c.rounds[2][0],lost=t.a===c.winner?t.b:t.a;
      return box('Year '+c.year+' · decided',(own?'Your school':esc(school(s,c.winner).name))+' won the Schools Cup',['The final against '+(mine(s,lost)?'your school':schoolLink(s,lost))+' ended '+Math.max(...K.score(t))+'–'+Math.min(...K.score(t))+'.',later],[button('data-find=""','Find matches',true)],'<div class="plates one">'+plate(s,c.winner,t)+'</div>');
    }
    if(phase==='ahead'){
      const list=K.standings(s,s.school.region),place=list.indexOf(s.school)+1,last=list[RULES.places-1],inside=place<=RULES.places;
      return box('The Cup · week '+next+', '+inWeeks(next-s.week),inside?'Your school is in line for a place':'Climb into the top two of '+esc(s.school.region),
        [inside?'The two best known schools of every region get in. Yours is number '+place+' in '+esc(s.school.region)+'.':'You are number '+place+' in '+esc(s.school.region)+' with a reputation of '+Math.round(s.school.reputation)+'. '+esc(last.name)+' holds the last place with '+Math.round(last.reputation)+'.','Reputation grows with wins against other schools, titles and tournaments.'],[button('data-find=""','Find matches',true)]);
    }
    const n=c.rounds.length-1;
    return box(rounds[n]+' · week '+K.roundWeek(c,n)+', '+inWeeks(K.roundWeek(c,n)-s.week),phase==='out'?'Your school is out':'Your school has no place this year',['The rest is fought without you, and you can follow it below.',later],[button('data-find=""','Find matches',true)]);
  }
  // Who stands in the arena at the top: the next two, or the best of each school.
  function stage(s){
    const {phase,c,x}=standing(s),best=id=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id).sort((a,b)=>E.overall(b)-E.overall(a))[0],pair=(...list)=>{const fighters=list.filter(Boolean);return {fighters,poses:fighters.map(()=>'guard'),sign:'Schools Cup'};};
    const b=C.due(s).find(b=>b.cup);if(b)return pair(s.fighters[b.fighterId],s.fighters[b.opponentId]);
    if(x)return pair(best(s.school.id),best(K.foe(s,x.tie)));
    if(phase==='over'){const f=best(c.winner);return {fighters:f?[f]:[],poses:['win'],sign:'Schools Cup'};}
    if(phase==='ahead'||phase==='through'){const f=best(s.school.id);return {fighters:f?[f]:[],poses:['idle'],sign:'Schools Cup'};}
    const t=c.rounds.at(-1).find(t=>!t.winner);return pair(best(t.a),best(t.b));
  }
  function season(s,at){
    const year=at.c?at.c.year:P.yearOf(K.nextNaming(s)),week=n=>(year-P.FIRST_YEAR)*P.YEAR_WEEKS+n,steps=[['Named',week(RULES.naming)],...rounds.map((name,n)=>[name,week(RULES.weeks[n])])],done=!at.c?0:at.c.winner?4:at.c.rounds.length;
    return '<ol class="season" aria-label="The season">'+steps.map(([name,w],i)=>'<li class="'+(i<done?'done':i===done?'next':'')+'"'+(i===done?' aria-current="step"':'')+'><i aria-hidden="true">'+(i<done?'✓':i+1)+'</i><strong>'+name+'</strong><small>'+(i<done?'done':i===done&&w-s.week<=9?inWeeks(w-s.week):'week '+w)+'</small></li>').join('')+'</ol>';
  }

  /* ---- Naming a team ---- */
  // How a pairing looks, in words: from the same measure the rivals use.
  function cue(s,f,o){
    if(!f)return ['bad','Lost without a match'];if(!o)return ['good','Won without a match'];
    const p=K.chance(s,f,o),edge=K.edge(f,o);
    const [tone,text]=p>=.68?['good','Strong favourite']:p>=.56?['good','Favourite']:p>.44?['even','Even']:p>.32?['bad','Behind']:['bad','Far behind'];
    return [tone,text+(edge>0?'. Your class beats theirs':edge<0?'. Their class beats yours':'')];
  }
  const cueLine=(s,f,o)=>{const [tone,text]=cue(s,f,o);return '<small class="cue '+tone+'">'+text+'</small>';};
  function team(s,view){
    const x=C.cupTie(s),t=x?.tie,me=t&&K.side(s,t);if(!t||t.teams[me])return '';
    const list=ready(s,view),their=t.teams[1-me],they=school(s,K.foe(s,t)),is=id=>id?s.fighters[id]:null,picked=view.slot;
    const foeCell=n=>{const o=their&&is(their[n]);return their?o?'<div class="foe">'+face(o)+'<span class="row-main">'+link(o)+'<small>'+about(s,o)+'</small></span></div>':'<div class="foe empty">Nobody</div>':'<div class="foe empty">Named after yours</div>';};
    const own=f=>'<div class="pick">'+(f?face(f)+'<span class="row-main">'+link(f)+'<small>'+about(s,f)+'</small></span>':'<span class="row-main">Empty place</span>')+'</div>',held=picked===null?null:is(list[picked]),short=f=>esc(f.name.split(' ')[0]);
    // The button beside a place or a reserve: it picks somebody up, and then says who goes where.
    const move=(attr,text,label,on='')=>'<button class="move" '+attr+on+' aria-label="'+label+'">'+text+'</button>';
    const placeMove=(f,n)=>{const at='data-slot="'+n+'" aria-pressed="'+(picked===n)+'"',no='match '+(n+1);return picked===n?move(at,'Cancel','Leave '+no+' as it is'):picked===null?move(at,f?'Move':'Fill',f?'Move '+esc(f.name)+' from '+no:'Fill '+no):move(at,held&&f?'Swap':'Move here',(held?'Move '+esc(held.name):'Fill match '+(picked+1)+' from')+' '+no);};
    const places=list.map((id,n)=>{const f=is(id);return '<li class="'+(picked===n?'picked':'')+'"><b class="seed">'+(n+1)+'</b><div class="pairing">'+own(f)+foeCell(n)+'</div><div class="place-foot">'+(their?cueLine(s,f,is(their[n])):'<span></span>')+placeMove(f,n)+'</div></li>';}).join('');
    const can=K.available(s,s.school.id),bench=can.filter(f=>!list.includes(f.id)),out=C.roster(s).filter(f=>K.barred(s,f)),against=picked!==null&&their?is(their[picked]):null;
    const empty=list.filter(id=>!id).length;
    const theirs=their?'':'<details class="more"><summary>Who '+esc(they.name)+' could send</summary><ul class="entries">'+K.available(s,they.id).slice(0,8).map(o=>'<li>'+face(o)+'<span class="row-main">'+link(o)+'<small>'+about(s,o)+'</small></span></li>').join('')+'</ul></details>';
    return '<section id="cupTeam" class="cup-team" tabindex="-1" aria-label="Your team"><h3>Your team</h3><p>'+(picked===null?'The five strongest are filled in. Press Move to change the order. Tap a name to see the fighter.':held?'Where should '+short(held)+' go? Pick another match to swap, or a reserve to take the place in match '+(picked+1)+'.':'Who fights match '+(picked+1)+'? Pick a reserve or somebody from another match.')+'</p><ol class="places">'+places+'</ol>'+
      '<h4>Reserves</h4>'+(bench.length?'<ul class="reserves">'+bench.map(f=>'<li>'+own(f)+'<div class="place-foot">'+(against?cueLine(s,f,against):'<span></span>')+(picked===null?'':move('data-reserve="'+esc(f.id)+'"','Bring in','Bring in '+esc(f.name)+' for match '+(picked+1)))+'</div>'+'</li>').join('')+'</ul>':'<p class="muted">Nobody else can fight this week.</p>')+
      (out.length?'<details class="more"><summary>'+plural(out.length,'fighter')+' cannot be picked</summary><ul class="entries">'+out.map(f=>'<li>'+face(f)+'<span class="row-main">'+link(f)+'<small>'+esc(K.barred(s,f))+'</small></span></li>').join('')+'</ul></details>':'')+theirs+
      (list.some(id=>id&&K.tired(s,is(id)))?'<p class="unmet">A tired fighter starts with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina.</p>':'')+(empty?'<p class="unmet">'+plural(empty,'empty place')+': '+(empty===1?'that match is':'those matches are')+' lost.</p>':'')+
      '<div class="booking-actions">'+button('data-cup-send',can.length?'Send this team':'Give up the tie',true)+button('data-cup-reset','Start over')+'</div></section>';
  }

  /* ---- A tie, match by match ---- */
  function bouts(s,t,round,flip=false){
    if(!t.teams[0]||!t.teams[1])return '';
    const sides=flip?[1,0]:[0,1];
    return '<ol class="places tie">'+Array.from({length:TEAM},(_,n)=>{
      const b=t.bouts[n],cell=i=>{const id=t.teams[i][n],f=id&&s.fighters[id],won=b&&b.winner===i;return '<div class="foe'+(b&&!won?' lost':'')+(won?' won':'')+'">'+(f?face(f)+'<span class="row-main">'+link(f)+'<small>'+E.CLASSES[f.loadout].name+' · '+E.overall(f)+(won?' · <b>won</b>':'')+'</small></span>':'Nobody')+'</div>';};
      return '<li><b class="seed">'+(n+1)+'</b><div class="pairing">'+sides.map(cell).join('')+'</div>'+(b?b.winner===null?'<small class="cue even">'+(b.how==='empty'?'Nobody on either side':'A draw')+'</small>':b.how==='empty'?'<small class="cue even">No match</small>':'':t.winner?'<small class="cue even">Not needed</small>':'')+'</li>';
    }).join('')+'</ol>';
  }
  function live(s,at){
    const t=at.x?.tie;if(at.phase!=='now'||!t.teams[K.side(s,t)])return '';
    return '<section class="cup-team"><h3>The tie so far</h3>'+bouts(s,t,at.x.round,K.side(s,t)===1)+'</section>';
  }

  /* ---- The bracket ---- */
  function side(s,t,id){
    const i=t.a===id?0:1,h=school(s,id),out=t.winner&&t.winner!==id;
    return '<li class="'+(out?'out':t.winner?'through':'')+(mine(s,id)?' mine':'')+'">'+emblem(h)+'<span class="row-main">'+schoolLink(s,id)+'<small>'+(i?'Underdog':'Favourite')+(mine(s,id)?' · your school':'')+'</small></span>'+(t.bouts.length?'<b class="tally">'+K.score(t)[i]+'</b>':'')+'</li>';
  }
  function bracket(s,c,shown){
    return '<div class="rounds" role="group" aria-label="Round">'+rounds.map((name,n)=>'<button data-cup-round="'+n+'" aria-pressed="'+(n===shown)+'">'+name+'</button>').join('')+'</div><div class="bracket">'+rounds.map((name,n)=>{
      const list=c.rounds[n]||Array(4>>n).fill(null);
      return '<section class="'+(n===shown?'on':'')+'"><h4>'+name+'<small>Week '+K.roundWeek(c,n)+(n===2?' · The Imperial Arena':'')+'</small></h4><div class="slots">'+list.map((t,i)=>{
        if(t)return '<div class="slot"><div class="tie-box"><ul class="pair'+(t.winner?' done':'')+'">'+side(s,t,t.a)+side(s,t,t.b)+'</ul>'+(t.winner&&t.teams[0]?'<details class="more"><summary>'+(t.level?'Level: the favourite goes through':'Match by match')+'</summary>'+bouts(s,t,n)+'</details>':'')+'</div></div>';
        const before=c.rounds[n-1],who=k=>{const x=before?.[k];return x?.winner?esc(school(s,x.winner).name):x?esc(school(s,x.a).name)+' or '+esc(school(s,x.b).name):n===2?'A semifinal winner':'A regional winner';};
        return '<div class="slot"><ul class="pair later"><li class="open"><span class="row-main">'+who(i*2)+'</span></li><li class="open"><span class="row-main">'+who(i*2+1)+'</span></li></ul></div>';
      }).join('')+'</div></section>';
    }).join('')+'</div>';
  }
  function board(s,at,view){
    const head='<div class="board-head"><h3>'+(at.c?'The Schools Cup, year '+at.c.year:'Who would get in today')+'</h3><p>For the winner: '+PURSE.winner+' dn</p></div>';
    if(!at.c)return '<article class="board t-imperial">'+head+'<div class="regions">'+s.regions.map(r=>'<section><h4>'+esc(r.id)+'</h4><ol class="field one">'+K.standings(s,r.id).slice(0,r.id===s.school.region?9:RULES.places).map((h,i)=>'<li class="'+(h===s.school?'mine':'')+(i<RULES.places?'':' outside')+'"><b class="seed">'+(i+1)+'</b>'+emblem(h)+'<span class="row-main">'+schoolLink(s,h.id)+'<small>Reputation '+Math.round(h.reputation)+(i<RULES.places?' · in':'')+'</small></span></li>').join('')+'</ol></section>').join('')+'</div></article>';
    return '<article class="board t-imperial">'+head+bracket(s,at.c,view.round??at.c.rounds.length-1)+'</article>';
  }
  // How it works, for the Guide.
  const rules=()=>'<p>The two schools with the highest reputation in every region are named in week '+RULES.naming+' of the year. They meet in regional finals in week '+RULES.weeks[0]+'; the semifinals are in week '+RULES.weeks[1]+' and the final in week '+RULES.weeks[2]+'.</p><p>A tie is five matches, one after another, and the first school to win three goes through. The favourite, with the higher reputation, names its five in order. The underdog sees that order and answers. If the wins are level after five matches, the favourite goes through.</p><p>An empty place is a lost match. A tired fighter may be picked, and starts with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina. A fighter with a title match that week, or any other match, cannot. Those who are not needed stay fresh.</p><p>Winning the regional final brings '+PURSE.region+' dn, reaching the final '+PURSE.finalist+' dn and winning the Cup '+PURSE.winner+' dn in all, with reputation at every step. Every match also pays its prize and takings.</p>';
  function page(s,view){
    const at=standing(s),past=K.wins(s).filter(w=>!at.c||w.year!==at.c.year);
    return lead(s,at,view)+season(s,at)+team(s,view)+live(s,at)+'<div id="cupBoard">'+board(s,at,view)+'</div>'+
      '<details class="ladder"'+(view.open==='past'?' open':'')+' data-keep="past"><summary>Past winners ('+past.length+')</summary>'+(past.length?'<ul class="reigns">'+past.map(w=>'<li>'+schoolLink(s,w.school)+'<small>Year '+w.year+' · beat '+esc(school(s,w.beat).name)+' in the final</small></li>').join('')+'</ul>':'<p class="muted">The Cup has not been fought yet.</p>')+'</details>'+
      '<button class="link" data-guide="events">How the Schools Cup works</button>';
  }

  /* ---- Elsewhere ---- */
  // For the school's This week panel, while your school is still in.
  function note(s){
    const {phase,x}=standing(s);if(!x)return '';
    const t=x.tie,them=esc(school(s,K.foe(s,t)).name),now=phase==='now',named=now&&t.teams[K.side(s,t)];
    return '<section class="tour-note" aria-label="Schools Cup"><h2>'+(now?'Schools Cup this week':'Schools Cup '+inWeeks(x.week-s.week))+'</h2><p>'+ROUNDS[x.round]+' against '+them+(now?'':', in week '+x.week)+'.</p><button class="'+(now?'primary':'find')+'" data-to="cupView">'+(named?'Go to the tie':now?'Name your team':'See the Cup')+(now?'':'<span aria-hidden="true">›</span>')+'</button></section>';
  }
  const waiting=s=>!!C.cupTie(s);
  const label=b=>ROUNDS[b.round]+' of the Schools Cup, match '+(b.place+1);
  function honours(s,id){
    const list=K.wins(s,w=>w.school===id);
    return list.length?'<h3>Schools Cups won</h3><ul class="reigns">'+list.map(w=>'<li>'+TV.wreath+' <strong>Year '+w.year+'</strong><small>Beat '+esc(school(s,w.beat).name)+' in the final</small></li>').join('')+'</ul>':'';
  }
  // For the match report.
  function result(s,r){
    const [a,b]=r.me?K.score(r.tie).reverse():K.score(r.tie),them=esc(school(s,r.me?r.tie.a:r.tie.b).name);
    return '<p class="promoted"><strong>'+(r.over?r.won?r.round===2?'Your school wins the Schools Cup':'Through to the '+round(r.round+1):'Out of the Schools Cup':'Schools Cup, '+a+'–'+b)+'</strong> '+(r.over?'The tie with '+them+' ends '+a+'–'+b+(r.tie.level?', and the favourite goes through':'')+'.'+(r.purse?' The school earns '+r.purse+' dn.':''):a===b?'The tie with '+them+' is level.':a>b?'You lead '+them+'.':them+' leads.')+'</p>';
  }
  return {rules,start,ready,put,page,stage,note,waiting,label,honours,result};
});
