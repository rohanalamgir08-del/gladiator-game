/* The Schools Cup page: the race for a place, see race-view.js, then the tie of your school as it is fought and the bracket;
   the note at the school, and cups on school pages. Builds HTML only; game.js wires the buttons. cup.js has the rules. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./cup.js'),require('./career.js'),require('./world-view.js'),require('./title-view.js'),require('./schools.js'),require('./race.js'),require('./race-view.js'));
  else root.CupView=factory(root.Arena,root.People,root.SchoolsCup,root.Career,root.WorldView,root.TitleView,root.Schools,root.Race,root.RaceView,Art,Emblem); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,K,C,V,TV,House,R,RV,A,Em){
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
  const round=n=>ROUNDS[n].toLowerCase(),rounds=['Quarterfinals','Semifinals','Final'];
  const about=(s,f)=>'<b>'+E.overall(f)+'</b> '+E.CLASSES[f.loadout].name+' · <span class="nowrap">Age '+f.age+'</span>'+(K.tired(s,f)?' · <span class="unmet">Tired</span>':'');
  const PURSE={quarter:REWARDS.quarter.purse,finalist:REWARDS.quarter.purse+REWARDS.finalist.purse,winner:REWARDS.quarter.purse+REWARDS.winner.purse};

  // The page's own state: that of the race, who is picked up for the tie, and what is folded out.
  const start=()=>({...RV.start(),pick:null,round:null,open:null,declining:false});

  /* ---- Where the school stands ---- */
  function standing(s){
    const c=s.cup.now,x=K.own(s),year=P.yearOf(s.week);
    if(c&&c.winner&&c.year===year)return {phase:'over',c};
    if(!c||c.winner)return {phase:'ahead',c:null};
    return {phase:x?x.week<=s.week?'now':'soon':K.alive(s,s.school.id)?'through':c.rounds.flat().some(t=>[t.a,t.b].includes(s.school.id))?'out':'watching',c,x};
  }
  function plate(s,id,t){
    const h=school(s,id),n=K.seed(s,id);
    return '<div class="plate'+(mine(s,id)?' mine':'')+'">'+emblem(h,'mid')+'<div>'+schoolLink(s,id)+'<small>'+(mine(s,id)?'Your school':esc(h.region))+'</small>'+(n?'<small><b>'+R.nth(n)+' seed</b></small>':'')+'</div></div>';
  }
  const plates=(s,t,me)=>{const list=me===1?[t.b,t.a]:[t.a,t.b];return '<div class="plates two">'+plate(s,list[0],t)+'<span>against</span>'+plate(s,list[1],t)+'</div>';};
  const box=(eyebrow,title,text,actions,extra='')=>'<section class="tour-lead" aria-label="What to do next"><p class="eyebrow">'+eyebrow+'</p><h2>'+title+'</h2>'+extra+(actions.length?'<div class="booking-actions">'+actions.join('')+'</div>':'')+'<div class="tour-words">'+text.filter(Boolean).map(t=>'<p>'+t+'</p>').join('')+'</div></section>';
  function lead(s,at,view){
    const {phase,c,x}=at,next=K.nextNaming(s),later='The next eight schools are chosen in week '+P.weekOfYear(next)+' of next year.';
    if(x){
      const t=x.tie,me=K.side(s,t),them=school(s,K.foe(s,t)),old=R.wound(s,s.school.id,them.id),heat=House.heat(s,s.school,them),where=K.at(s,x.round,t);
      const stakes=x.round===2?'The winner takes the Schools Cup.':'The winner goes on to the '+round(x.round+1)+' next week.',grudge=old&&old.year<c.year?'<b>A rivalry renewed.</b> In year '+old.year+' the last place in the Cup went to '+(mine(s,old.to)?'you and not to them':esc(school(s,old.to).name)+' and not to '+(mine(s,old.out)?'you':esc(school(s,old.out).name)))+'.':heat?House.HEAT[heat]+': your schools have a history.':'';
      if(phase==='soon')return box(ROUNDS[x.round]+' · '+inWeeks(x.week-s.week),'Your school meets '+esc(them.name),
        ['The rounds follow each other week by week, so whoever fights a hard match may be tired for the next. '+stakes,grudge],
        [button('data-to="trainingView"','Train your fighters',true),...(K.mayDecline(s)?view.declining?[button('data-cup-decline','Yes, give up the place'),button('data-cup-declining=""','Keep it')]:[button('data-cup-declining="1"','Give up the place')]:[])],plates(s,t,me));
      const [a,b]=me?K.score(t).reverse():K.score(t),bout=C.due(s).find(b=>b.cup),ask=K.asked(s),n=t.bouts.length+1,last=n===TEAM,level=a===b?'Level at '+a+'–'+b:a>b?'You lead '+a+'–'+b:'You are behind '+a+'–'+b;
      if(ask)return box(ROUNDS[x.round]+' · this week · '+esc(where.venue),ask.kind==='seal'?'Seal a name':level,
        [ask.kind==='seal'?stakes:'',grudge&&ask.kind==='seal'?grudge:''],[],plates(s,t,me));
      const f=s.fighters[bout.fighterId],o=s.fighters[bout.opponentId],met=f.met[o.id];
      return box(ROUNDS[x.round]+' · match '+n+' of '+TEAM,last?'The seals are broken':level,
        [last?'Everything comes down to '+esc(f.name)+' against '+esc(o.name)+'. '+(met?'They have met '+plural(met[0]+met[1]+met[2],'time')+' before: '+esc(f.name.split(' ')[0])+' won '+met[0]+' and lost '+met[1]+'.':'They have never met.'):'Next: '+esc(f.name)+' against '+esc(o.name)+'.',stakes],
        [button('data-play="'+bout.id+'"','Plan and watch match '+n,true),button('data-sim="'+bout.id+'"','Simulate it'),button('data-cup-finish','Simulate the rest')],last?broken(s,f,o):plates(s,t,me));
    }
    if(phase==='through')return box('Through to the '+round(c.rounds.length),'Your school goes on',['The other ties of this round are fought at the end of the week. You will then know whom you meet next week.'],[button('data-to="trainingView"','Train your fighters',true)]);
    if(phase==='over'){
      const own=mine(s,c.winner),t=c.rounds[2][0],lost=t.a===c.winner?t.b:t.a;
      return box('Year '+c.year+' · decided',(own?'Your school':esc(school(s,c.winner).name))+' won the Schools Cup',['The final against '+(mine(s,lost)?'your school':schoolLink(s,lost))+' ended '+Math.max(...K.score(t))+'–'+Math.min(...K.score(t))+'.',later],[],'<div class="plates one">'+plate(s,c.winner,t)+'</div>');
    }
    if(phase==='ahead'){const x=RV.place(s);return box('The race · week '+P.weekOfYear(s.week),x.head,[x.text],[]);}
    const n=c.rounds.length-1;
    return box(rounds[n]+' · '+inWeeks(K.roundWeek(c,n)-s.week),phase==='out'?'Your school is out':'Your school has no place this year',['The rest is fought without you, and you can follow it below.',later],[button('data-find=""','Find matches',true)]);
  }
  const broken=(s,f,o)=>'<div class="broken">'+[f,o].map((x,i)=>'<div>'+face(x)+'<strong>'+esc(x.name)+'</strong><small>'+about(s,x)+'</small></div>'+(i?'':'<span>against</span>')).join('')+'</div>';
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
    const c=at.c,week=n=>R.weekIn(c.year,n),steps=[['Chosen',week(RULES.naming)],...rounds.map((name,n)=>[name,week(RULES.weeks[n])])],done=c.winner?4:c.rounds.length;
    return '<ol class="season" aria-label="The Cup">'+steps.map(([name,w],i)=>'<li class="'+(i<done?'done':i===done?'next':'')+'"'+(i===done?' aria-current="step"':'')+'><i aria-hidden="true">'+(i<done?'✓':i+1)+'</i><strong>'+name+'</strong><small>'+(i<done?'done':i===done?inWeeks(w-s.week):'week '+P.weekOfYear(w))+'</small></li>').join('')+'</ol>';
  }

  /* ---- Taking turns ---- */
  // How a pairing looks, in words: from matches fought out in private (likely in career.js).
  function cue(s,f,o){
    if(!f)return ['bad','Lost without a match'];if(!o)return ['good','Won without a match'];
    const p=C.likely(s,f,o,{...K.at(s,K.asked(s).x.round,K.asked(s).x.tie),week:s.week,cup:true}),edge=K.edge(f,o);
    const [tone,text]=p>=.68?['good','Strong favourite']:p>=.56?['good','Favourite']:p>.44?['even','Even']:p>.32?['bad','Behind']:['bad','Far behind'];
    return [tone,text+(edge>0?'. A good matchup':edge<0?'. A bad matchup':'')];
  }
  const cueLine=(s,f,o)=>{const [tone,text]=cue(s,f,o);return '<small class="cue '+tone+'">'+text+'</small>';};
  // Whom the player has to name now, and the fighters it could be.
  function choice(s,view){
    const ask=K.asked(s);if(!ask)return '';
    const {x,kind}=ask,t=x.tie,them=school(s,K.foe(s,t)),o=ask.against?s.fighters[ask.against]:null,can=K.available(s,s.school.id),picked=can.find(f=>f.id===view.pick),out=C.roster(s).filter(f=>!can.includes(f)&&!t.seal.includes(f.id)&&!t.teams.flat().includes(f.id));
    const words={seal:['Whom do you keep for the end?','Write one name down in secret. '+esc(them.name)+' does the same. If the tie is level at 2–2 the seals are broken, and these two decide it. Until then your sealed fighter cannot be used.'],present:['You present a fighter','They will see whom you send, and choose their answer.'],answer:o?['Your answer','They present '+esc(o.name)+'. Whom do you send?']:['Your answer','They have nobody left for this match. Send anybody.']}[kind];
    const row=f=>'<li><button data-race="pick:'+esc(f.id)+'" aria-pressed="'+(f===picked)+'">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+about(s,f)+'</small></span>'+(o?cueLine(s,f,o):'')+'</button></li>';
    const theirs=K.available(s,them.id),left=theirs.length+(t.seal[1-ask.me]&&!theirs.some(f=>f.id===t.seal[1-ask.me])?1:0),others=[...theirs,...(s.fighters[t.seal[1-ask.me]]?[s.fighters[t.seal[1-ask.me]]]:[])].sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,8);
    return '<section id="cupTeam" class="cup-team turn" tabindex="-1" aria-label="Choose a fighter"><h3>'+words[0]+'</h3>'+(o?'<div class="shown">'+face(o)+'<span class="row-main">'+link(o)+'<small>'+about(s,o)+'</small></span></div>':'')+'<p>'+words[1]+'</p><ul class="choose">'+can.map(row).join('')+'</ul>'+
      (picked&&K.tired(s,picked)?'<p class="unmet">A tired fighter starts with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina.</p>':'')+
      '<div class="booking-actions"><button class="primary" data-cup-choose'+(picked?'="'+esc(picked.id)+'"':' disabled')+'>'+(picked?(kind==='seal'?'Seal ':'Send ')+esc(picked.name):'Choose a fighter')+'</button>'+(picked?button('data-profile="'+esc(picked.id)+'"','See the fighter'):'')+'</div>'+
      (kind==='answer'?'':'<details class="more"><summary>Who '+esc(them.name)+(kind==='seal'?' could send':' has left')+' ('+left+')</summary><ul class="entries">'+others.map(o=>'<li>'+face(o)+'<span class="row-main">'+link(o)+'<small>'+about(s,o)+'</small></span></li>').join('')+'</ul></details>')+
      (out.length?'<details class="more"><summary>'+plural(out.length,'fighter')+' cannot be sent</summary><ul class="entries">'+out.map(f=>'<li>'+face(f)+'<span class="row-main">'+link(f)+'<small>'+esc(K.barred(s,f))+'</small></span></li>').join('')+'</ul></details>':'')+'</section>';
  }

  /* ---- A tie, match by match ---- */
  function bouts(s,t,flip=false){
    if(!t.bouts.length&&!t.teams.flat().length)return '';
    const sides=flip?[1,0]:[0,1];
    return '<ol class="tie-list">'+Array.from({length:TEAM},(_,n)=>{
      if(t.winner&&n>=t.bouts.length)return '';
      const b=t.bouts[n],cell=i=>{const id=t.teams[i][n],f=id&&s.fighters[id],won=b&&b.winner===i,first=n<TEAM-1&&K.opener(n)===i;return '<div class="'+(b&&!won?'lost':won?'won':'')+(first?' first':'')+'">'+(f?face(f)+'<span>'+link(f)+'<small>'+E.overall(f)+(won?' · won':b?'':first?' · presents':'')+'</small></span>':'<span class="muted">'+(id===undefined?n===TEAM-1?'Sealed':first?'Presents':'Answers':'Nobody')+'</span>')+'</div>';};
      return '<li><b>'+(n+1)+'</b>'+sides.map(cell).join('')+'</li>';
    }).join('')+'</ol>';
  }
  function live(s,at){
    const t=at.x?.tie;if(at.phase!=='now'||!t.teams.flat().length&&!t.bouts.length)return '';
    return '<section class="cup-team"><h3>The tie so far</h3>'+bouts(s,t,K.side(s,t)===1)+'</section>';
  }

  /* ---- The bracket ---- */
  function side(s,t,id){
    const i=t.a===id?0:1,h=school(s,id),out=t.winner&&t.winner!==id;
    return '<li class="'+(out?'out':t.winner?'through':'')+(mine(s,id)?' mine':'')+'">'+emblem(h)+'<span class="row-main">'+schoolLink(s,id)+'<small>'+(K.seed(s,id)?R.nth(K.seed(s,id))+' seed':'')+(mine(s,id)?' · your school':'')+'</small></span>'+(t.bouts.length?'<b class="tally">'+K.score(t)[i]+'</b>':'')+'</li>';
  }
  function bracket(s,c,shown){
    return '<div class="rounds" role="group" aria-label="Round">'+rounds.map((name,n)=>'<button data-cup-round="'+n+'" aria-pressed="'+(n===shown)+'">'+name+'</button>').join('')+'</div><div class="bracket">'+rounds.map((name,n)=>{
      const list=c.rounds[n]||Array(4>>n).fill(null);
      return '<section class="'+(n===shown?'on':'')+'"><h4>'+name+'<small>Week '+P.weekOfYear(K.roundWeek(c,n))+(n===2?' · The Colosseum':'')+'</small></h4><div class="slots">'+list.map((t,i)=>{
        if(t)return '<div class="slot"><div class="tie-box"><ul class="pair'+(t.winner?' done':'')+'">'+side(s,t,t.a)+side(s,t,t.b)+'</ul>'+(t.winner&&t.teams[0]?'<details class="more"><summary>'+(t.level?'Level: the higher seed goes through':'Match by match')+'</summary>'+bouts(s,t)+'</details>':'')+'</div></div>';
        const before=c.rounds[n-1],who=k=>{const x=before?.[k];return x?.winner?esc(school(s,x.winner).name):x?esc(school(s,x.a).name)+' or '+esc(school(s,x.b).name):n===2?'A semifinal winner':'A quarterfinal winner';};
        return '<div class="slot"><ul class="pair later"><li class="open"><span class="row-main">'+who(i*2)+'</span></li><li class="open"><span class="row-main">'+who(i*2+1)+'</span></li></ul></div>';
      }).join('')+'</div></section>';
    }).join('')+'</div>';
  }
  function board(s,at,view){
    if(!at.c)return '<p>The bracket is drawn on Selection Day, week '+RULES.naming+'. The quarterfinals, semifinals and final follow in weeks '+RULES.weeks.join(', ')+'.</p>';
    return '<article class="board t-imperial"><div class="board-head"><h3>The Schools Cup, year '+at.c.year+'</h3><p>For the winner: '+PURSE.winner+' dn</p></div>'+bracket(s,at.c,view.round??at.c.rounds.length-1)+'</article>';
  }
  // How it works, for the Guide.
  const rules=()=>'<p>The season is a race for one of eight places. Every match your school fights before Selection Day, week '+RULES.naming+', counts towards its Season Merit.</p>'+RV.MERIT+'<p>From week '+R.RULES.weeks[0]+' the council publishes a ranking every two weeks. The best school of each of the four regions has a place, wherever it stands. The other four go to the best of the rest. If the last of them is nearly level with the next school, the five members of the council vote.</p><p>The first seed meets the eighth. A tie is five matches at most, and the first school to win three goes on. Before it begins both schools seal a name. Then they take turns: the lower seed presents a fighter and the other answers, and in the next match it is the other way round. At 2–2 the seals are broken, and the two sealed fighters decide the tie. If the wins are level after five, the higher seed goes on.</p><p>Quarterfinals, semifinals and final are in weeks '+RULES.weeks.join(', ')+'. A fighter is used once in a tie, and may be tired for the next: a tired one starts with '+C.TIRED.condition+' condition and '+C.TIRED.stamina+' stamina.</p><p>Winning the quarterfinal brings '+PURSE.quarter+' dn, reaching the final and losing it '+PURSE.finalist+' dn and winning the Cup '+PURSE.winner+' dn in all, with reputation at every step. Every match also pays its prize and takings.</p>';
  const TABS=[['rank','Ranking'],['mine','Your season'],['line','Last place'],['cup','The Cup']];
  // The tab that matters now, until the player chooses another.
  const tab=(s,view)=>view.tab||(s.cup.now&&s.cup.now.year===P.yearOf(s.week)?'cup':s.race.lists.length?'rank':'mine');
  // Whether the drawn arena stands above the page: for a tie and the winner, but not over lists.
  const scenic=(s,view)=>!RV.secret(s)&&!view.day&&!view.school&&tab(s,view)==='cup'&&!K.asked(s);
  function page(s,view){
    if(RV.secret(s)||view.day)return RV.day(s,view);
    if(view.school&&school(s,view.school))return RV.page(s,view);
    const at=standing(s),now=tab(s,view),past=K.wins(s).filter(w=>!at.c||w.year!==at.c.year),decided=s.race.pick&&P.weekOfYear(s.week)>=RULES.naming;
    const body={rank:()=>RV.ranking(s,view),mine:()=>RV.season(s,view),line:()=>RV.compare(s,view),cup:()=>choice(s,view)+live(s,at)+(at.c&&at.phase!=='now'?season(s,at):'')+(at.phase==='now'?'<details class="ladder"'+(view.open==='board'?' open':'')+' data-keep="board"><summary>The whole Cup</summary><div id="cupBoard">'+board(s,at,view)+'</div></details>':'<div id="cupBoard">'+board(s,at,view)+'</div>')+(decided?button('data-race="day:done"','See Selection Day again'):'')+
      '<details class="ladder"'+(view.open==='past'?' open':'')+' data-keep="past"><summary>Past winners ('+past.length+')</summary>'+(past.length?'<ul class="reigns">'+past.map(w=>'<li>'+schoolLink(s,w.school)+'<small>Year '+w.year+' · beat '+esc(school(s,w.beat).name)+' in the final</small></li>').join('')+'</ul>':'<p class="muted">The Cup has not been fought yet.</p>')+'</details>'+RV.archive(s,view)+RV.council(s,view)+'<button class="link" data-guide="events">How the Schools Cup works</button>'};
    return lead(s,now==='cup'||at.phase==='now'?at:{...at,phase:'ahead',x:null},view)+'<div class="world-tabs race-tabs" role="group" aria-label="The Schools Cup">'+TABS.map(([k,label])=>'<button data-race="tab:'+k+'" aria-pressed="'+(k===now)+'">'+label+'</button>').join('')+'</div>'+body[now]();
  }

  /* ---- Elsewhere ---- */
  // For the school's This week panel, while your school is still in.
  function note(s){
    const {phase,x}=standing(s),race=RV.note(s);if(race||!x)return race;
    const t=x.tie,them=esc(school(s,K.foe(s,t)).name),now=phase==='now',begun=now&&(t.bouts.length||t.teams.flat().length);
    return '<section class="tour-note" aria-label="Schools Cup"><h2>'+(now?'Schools Cup this week':'Schools Cup '+inWeeks(x.week-s.week))+'</h2><p>'+ROUNDS[x.round]+' against '+them+'.</p><button class="'+(now?'primary':'find')+'" data-to="cupView">'+(begun?'Go to the tie':now?'Seal a name':'See the Cup')+(now?'':'<span aria-hidden="true">›</span>')+'</button></section>';
  }
  const waiting=s=>!!C.cupTie(s),news=s=>!!RV.note(s),deciding=RV.secret; // news: a new ranking, or Selection Day that nobody has looked at yet.
  const label=b=>ROUNDS[b.round]+' of the Schools Cup, match '+(b.place+1);
  function honours(s,id){
    const list=K.wins(s,w=>w.school===id);
    return list.length?'<h3>Schools Cups won</h3><ul class="reigns">'+list.map(w=>'<li>'+TV.wreath+' <strong>Year '+w.year+'</strong><small>Beat '+esc(school(s,w.beat).name)+' in the final</small></li>').join('')+'</ul>':'';
  }
  // For the match report.
  function result(s,r){
    const [a,b]=r.me?K.score(r.tie).reverse():K.score(r.tie),them=esc(school(s,r.me?r.tie.a:r.tie.b).name);
    return '<p class="promoted"><strong>'+(r.over?r.won?r.round===2?'Your school wins the Schools Cup':'Through to the '+round(r.round+1):'Out of the Schools Cup':'Schools Cup, '+a+'–'+b)+'</strong> '+(r.over?'The tie with '+them+' ends '+a+'–'+b+(r.tie.level?', and the higher seed goes on':'')+'.'+(r.purse?' The school earns '+r.purse+' dn.':''):a===b?'The tie with '+them+' is level.':a>b?'You lead '+them+'.':them+' leads.')+'</p>';
  }
  return {rules,start,scenic,page,stage,note,waiting,news,deciding,label,honours,result};
});
