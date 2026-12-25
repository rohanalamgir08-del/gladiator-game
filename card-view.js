/* The week's matches together. Two ways to play them, to compare:
   travel  the player has time for two matches a week, and stands in those corners; messengers bring the rest.
   card    every match is fought one after another, watched or not.
   Builds the board on the page of the week, what stands between two matches, and the report. HTML only; game.js runs
   it and wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./career.js'),require('./circuits.js'),require('./tournament-view.js'),require('./cup-view.js'));
  else root.CardView=factory(root.Arena,root.Career,root.Circuits,root.TournamentView,root.CupView,Art);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,C,Ring,Tour,Cup,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const face=f=>A?'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const name=(f,short)=>'<span data-name="'+esc(f.id)+'">'+esc(short?f.name.split(' ')[0]:f.name)+'</span>';
  const matches=n=>n+' match'+(n===1?'':'es'),weeks=n=>n+' week'+(n===1?'':'s');
  // More is at stake than in an ordinary match.
  const big=b=>!!(b.title||b.tour||b.cup||b.qualifier);
  const what=b=>b.title?'Title match':b.tour?Tour.label(b):b.cup?Cup.label(b):(b.qualifier?'Qualifying match · ':'')+Ring.level(b).name;
  // The order of the card: the big matches last, and before them the smaller arenas first.
  const order=(s,list)=>[...list].sort((a,b)=>big(a)-big(b)||(a.circuit>=0?a.circuit:0)-(b.circuit>=0?b.circuit:0)||E.overall(s.fighters[a.fighterId])-E.overall(s.fighters[b.fighterId]));
  const PICKS=2; // Matches a week the player can be at.

  /* Seconds a match takes to watch at 1×, measured over some 400 matches of simulated careers: the big blows, which a
     higher speed hurries less, and what each feed shows besides; between two matches; and to read what a messenger says. */
  const BLOWS=24,REST={highlights:10,play:30,all:50},BETWEEN=6,STORY=10;
  const seconds=(watched,told,viewing)=>watched*(BLOWS/Math.sqrt(viewing.speed)+REST[viewing.feed]/viewing.speed+BETWEEN)+told*STORY;
  const about=n=>n<45?'under a minute':n<90?'about a minute':'about '+Math.round(n/60)+' minutes';
  const CORNERS={always:'Always',matters:'When it matters',never:'Never'};
  const MODES={travel:'You travel',card:'Fight card'};

  /* ---- On the page of the week ---- */
  // view: {picks: ids of the matches travelled to, plans: {fighter id: pace}}. seen(b): whether this match is watched. full(b): everything about it.
  function row(s,b,{travel,seen,full,plans}){
    const f=C.fighter(s,b.fighterId),x=C.fighter(s,b.opponentId),here=travel&&seen(b),on=seen(b),pace=plans[f.id]||'own';
    const button=travel?'<button data-go-to="'+esc(b.id)+'" aria-pressed="'+here+'" aria-label="Be there for '+esc(f.name)+'">'+(here?'✓ You go':'Go')+'</button>':
      '<button data-view-as="'+esc(b.fighterId)+'" aria-pressed="'+on+'" aria-label="'+esc(f.name)+': '+(on?'watch the match':'only the result')+'. Change">'+(on?'Watch':'Result only')+'</button>';
    return '<div class="card-row'+(big(b)?' big':'')+(here?' here':'')+'"><details><summary>'+face(f)+'<span class="row-main"><strong>'+name(f,true)+' <b>'+E.overall(f)+'</b> <i>v</i> '+name(x,true)+' <b>'+E.overall(x)+'</b></strong><small>'+what(b)+(travel?' · '+esc(b.town||b.region):'')+(pace==='own'?'':' · '+E.PACES[pace].name)+'</small></span></summary>'+
      '<label class="orders-for">Plan <select data-orders-for="'+esc(f.id)+'">'+Object.entries(E.PACES).map(([k,p])=>'<option value="'+k+'"'+(k===pace?' selected':'')+'>'+p.name+'</option>').join('')+'</select></label>'+
      full+'</details>'+button+'</div>';
  }
  const choice=(key,label,list,now)=>'<h4>'+label+'</h4><div class="choices" role="group" aria-label="'+label+'">'+list.map(([v,text])=>'<button data-watch="'+key+'" data-value="'+v+'" aria-pressed="'+(String(v)===String(now))+'">'+text+'</button>').join('')+'</div>';
  // settings: {speeds: [1, 1.5, ...], feeds: [[key, name], ...]}. free: how many could still be added.
  function board(s,{due,free,full,seen,viewing,settings,open,plans}){
    const travel=viewing.mode==='travel',watched=due.filter(seen).length;
    return '<section class="week-card" aria-label="This week’s matches"><div class="ways" role="group" aria-label="Way to play the week">'+Object.entries(MODES).map(([k,text])=>'<button data-watch="mode" data-value="'+k+'" aria-pressed="'+(k===viewing.mode)+'">'+text+'</button>').join('')+'</div>'+
      '<p class="ways-note">'+(travel?'You have time for two matches this week. Who needs you in their corner? Messengers bring word of the rest.':'Every match on the card, one after another, and one report at the end.')+'</p>'+
      order(s,due).map(b=>row(s,b,{travel,seen,full:full(b),plans})).join('')+
      '<div class="card-acts">'+(free?'<button data-add-all'+(due.length?'':' class="primary"')+'>Add a fair match for '+(free===1?'the one':'all '+free)+' still free</button>':'')+
      (due.length?'<button class="primary" data-start-card>'+(travel?watched?'Set out for '+[...new Set(due.filter(seen).map(b=>esc(b.venue)))].join(' and '):'Stay home and wait for news':'Start the fight card')+'<small>'+matches(due.length)+' · '+(watched||travel?about(seconds(watched,travel?due.length-watched:0,viewing)):'results only')+'</small></button>':'')+'</div>'+
      '<details class="watching" data-keep="watching"'+(open?' open':'')+'><summary>'+viewing.speed+'× · '+settings.feeds.find(([k])=>k===viewing.feed)[1]+' · Corner breaks: '+CORNERS[viewing.corner].toLowerCase()+'</summary>'+
        choice('speed','Match speed',settings.speeds.map(n=>[n,n+'×']),viewing.speed)+choice('feed','Commentary',settings.feeds,viewing.feed)+choice('corner','Stop at corner breaks',Object.entries(CORNERS),viewing.corner)+
        '<p class="muted">A higher speed hurries the small exchanges. Big blows keep most of their time.</p><p class="muted">When it matters: after a knockdown, when your fighter is badly hurt or worn out, before a last round you are not winning, and in every title, tournament, Cup and qualifying match.</p></details></section>';
  }

  /* ---- Between two matches ---- */
  // done: what has been fought, as in report(). waits: whether the next match only starts when the player says so.
  const tally=(done,left)=>'<div class="tally" role="img" aria-label="'+done.filter(x=>x.outcome==='win').length+' won so far, '+left+' to go">'+done.map(x=>'<i class="'+x.outcome+'"></i>').join('')+'<i></i>'.repeat(left)+'</div>';
  const END={win:'won',loss:'lost',draw:'drew'};
  function between(s,b,{done,left,waits,record,odds,travel}){
    const last=done.at(-1),f=C.fighter(s,b.fighterId),x=C.fighter(s,b.opponentId);
    const side=(f,who)=>'<div class="faceoff-side"><small class="who">'+who+'</small>'+face(f)+'<b class="ovr">'+E.overall(f)+'</b><strong>'+name(f)+'</strong><span>'+E.CLASSES[f.loadout].name+'</span><small>'+record(f.id)+'</small></div>';
    return '<div class="panel search-panel between">'+(travel?'':tally(done,left))+
      (last?'<p class="last '+last.outcome+'" role="status"><strong>'+esc(last.name.split(' ')[0])+' '+END[last.outcome]+'</strong> '+esc(last.how)+' · +'+last.xp+' XP</p>':'')+
      '<h1 tabindex="-1">'+(travel?esc(b.venue):big(b)?what(b):'Match '+(done.length+1)+(b.cup?'':' of '+(done.length+left)))+'</h1><p class="muted">'+(travel?'You are in the corner'+' · '+what(b):(big(b)?'Match '+(done.length+1)+' · ':'')+esc(Ring.where(b)))+'</p><div class="faceoff">'+side(f,'You')+'<span class="vs">VS</span>'+side(x,'Foe')+'</div><p>'+odds+'</p>'+
      '<button class="primary go'+(waits?'':' counting')+'" data-card-go>'+(waits?'Send them in':'Starting…')+'</button><div class="between-acts">'+'<button data-card-plan>Choose a plan</button><button data-card-quick>'+(travel?'Skip this match':'Result only')+'</button></div>'+
      (travel?'':'<button class="link" data-card-rest>'+(left>1?'Only show the results of the last '+left:'Only show the result')+'</button>')+'<button class="link" data-card-leave>Stop here</button></div>';
  }
  // A runner with news of a match that is not over yet.
  const word=(s,b,text)=>{const f=C.fighter(s,b.fighterId);return '<div class="panel search-panel between word"><p class="eyebrow">WORD FROM '+esc(b.venue.toUpperCase())+'</p><div class="word-face">'+face(f)+'</div><h1 tabindex="-1">'+esc(text)+'</h1><p class="muted">'+name(f)+' against '+esc(s.fighters[b.opponentId].name)+' · '+what(b)+'</p><button class="primary" data-word=yes>See how it ends</button><button data-word=no>Wait for the messenger</button></div>';};

  /* ---- The report ---- */
  /* done: {name, label: the name as HTML, foe, face, venue, outcome, how, xp, coins, rest, notes: [[tone, text], ...], html: the
     full report of the match, story: what the messenger says, or null, quote: what the fighter says, tape: whether it can be watched back} */
  const facts=x=>'<small>'+esc(x.how)+' · +'+x.xp+' XP · rests '+weeks(x.rest)+'</small>',tag=x=>'<b class="'+x.outcome+'">'+{win:'Won',loss:'Lost',draw:'Drew'}[x.outcome]+'</b>';
  const notes=x=>x.notes.map(([tone,text])=>'<span class="note '+tone+'">'+esc(text)+'</span>').join('');
  const more=(x,i)=>(x.quote?'<p class="quote">'+esc(x.name.split(' ')[0])+': “'+esc(x.quote)+'”</p>':'')+'<div class="letter-acts">'+(x.tape?'<button data-back="'+i+'">Watch it back</button>':'')+'<details><summary>Full report</summary><div class="report-full">'+x.html+'</div></details></div>';
  function report(done,{week,next,coin,travel}){
    const n=k=>done.filter(x=>x.outcome===k).length,sum=k=>done.reduce((a,x)=>a+x[k],0),tile=(n,what)=>'<div><strong>'+n+'</strong><span>'+what+'</span></div>';
    const score=[n('win')+' won',n('loss')+' lost',n('draw')&&n('draw')+' drawn'].filter(Boolean).join(' · ');
    const totals='<div class="takings">'+tile('+'+sum('xp'),'XP')+tile('+'+coin(sum('coins')),'earned')+tile(done.length,done.length===1?'match':'matches')+'</div>';
    const line=(x,i)=>'<article class="report-row '+x.outcome+'">'+x.face+'<div class="row-main"><strong>'+tag(x)+' '+x.label+'</strong><small>against '+esc(x.foe)+'</small>'+facts(x)+notes(x)+more(x,i)+'</div></article>';
    const letter=(x,i,k)=>'<article class="letter" style="--i:'+k+'"><header>'+x.face+'<div><strong>'+x.label+'</strong><small>From '+esc(x.venue)+', against '+esc(x.foe)+'</small></div></header><p class="story">'+x.story.map(esc).join(' ')+'</p><p class="end">'+tag(x)+' '+facts(x)+'</p>'+notes(x)+more(x,i)+'</article>';
    const at=done.map((x,i)=>[x,i]),seen=at.filter(([x])=>!x.story),told=at.filter(([x])=>x.story);
    return '<div class="panel card-report"><p class="eyebrow">WEEK '+week+'</p>'+
      (travel?'<h1 tabindex="-1">'+(told.length?'The messengers ride in':'The road home')+'</h1>'+(seen.length?'<h3>What you saw</h3>'+seen.map(([x,i])=>line(x,i)).join(''):'')+(told.length?'<h3>What you heard</h3>'+told.map(([x,i],k)=>letter(x,i,k)).join(''):'')+'<h2 class="score">'+score+'</h2>'+totals:
        '<h1 tabindex="-1">'+score+'</h1>'+totals+at.map(([x,i])=>line(x,i)).join(''))+
      '<button class="primary" data-card-next>'+next+'</button><button data-card-home>Back to the school</button></div>';
  }
  return {big,order,PICKS,board,between,word,report,seconds,about,face,name,CORNERS,MODES};
});
