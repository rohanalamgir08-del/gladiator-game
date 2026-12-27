/* The week's matches together. The player has time to be at two of them and stands in those corners; messengers tell
   about the rest, and word of one may come while it is still going on. Where the player has been is in career.js.
   Builds the board on the page of the week, what stands between two matches, and the report. HTML only; game.js runs
   it and wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./career.js'),require('./circuits.js'),require('./tournament-view.js'),require('./cup-view.js'),require('./plan-view.js'));
  else root.CardView=factory(root.Arena,root.Career,root.Circuits,root.TournamentView,root.CupView,root.PlanView,Art);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,C,Ring,Tour,Cup,Plan,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // helm: '' for the bare face, or how the helmet is worn.
  const face=(f,helm='')=>!A?'':helm?A.helmed(f,helm):'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const name=(f,short)=>'<span data-name="'+esc(f.id)+'">'+esc(short?f.name.split(' ')[0]:f.name)+'</span>';
  const matches=n=>n+' match'+(n===1?'':'es'),weeks=n=>n+' week'+(n===1?'':'s');
  // More is at stake than in an ordinary match.
  const big=b=>!!(b.title||b.tour||b.cup||b.qualifier);
  const what=b=>b.title?'Title match':b.tour?Tour.label(b):b.cup?Cup.label(b):(b.qualifier?'Qualifying match · ':'')+Ring.level(b).name;
  // The order of the card: the big matches last, and before them the smaller arenas first.
  const order=(s,list)=>[...list].sort((a,b)=>big(a)-big(b)||(a.circuit>=0?a.circuit:0)-(b.circuit>=0?b.circuit:0)||E.overall(s.fighters[a.fighterId])-E.overall(s.fighters[b.fighterId]));

  /* Seconds a match takes to watch at 1×, measured over some 400 matches of simulated careers: the big blows, which a
     higher speed hurries less, and what each feed shows besides (hurried or, in Play by play, partly left out); between two matches; and to read what a messenger says. */
  const BLOWS=24,REST={highlights:10,play:30,all:50},BETWEEN=6,STORY=10;
  const seconds=(watched,told,viewing)=>watched*(BLOWS/Math.sqrt(viewing.speed)+REST[viewing.feed]/viewing.speed+BETWEEN)+told*STORY;
  const about=n=>n<45?'under a minute':n<90?'about a minute':'about '+Math.round(n/60)+' minutes';
  const CORNERS={always:'Always',matters:'When it matters',never:'Never'};

  /* ---- On the page of the week ---- */
  // seen(b): whether the player goes there. room: whether they can go anywhere. plans: {fighter id: plan}. full: everything about the match.
  const SIMPLE=[{tempo:'press'},{tempo:'wait'},{distance:'far'},{distance:'close'}]; // Always on the list, after the plans the player kept.
  function row(s,b,{seen,room,full,plans}){
    const f=C.fighter(s,b.fighterId),x=C.fighter(s,b.opponentId),here=seen(b),plan=plans[f.id]||null,choices=[plan,f.battlePlan,...C.keptPlans(s),...SIMPLE].filter((p,i,l)=>p&&E.hasPlan(p)&&l.findIndex(q=>q&&Plan.same(p,q))===i);
    return '<div class="card-row'+(big(b)?' big':'')+(here?' here':'')+'"><details><summary>'+face(f)+'<span class="row-main"><strong>'+name(f,true)+' <b>'+E.overall(f)+'</b> <i>v</i> '+name(x,true)+' <b>'+E.overall(x)+'</b></strong><small>'+what(b)+' · '+esc(b.town||b.region)+(E.hasPlan(plan)?' · '+Plan.label(plan):'')+'</small></span></summary>'+
      '<label class="orders-for">Plan <select data-orders-for="'+esc(f.id)+'">'+'<option value="">'+Plan.label(null)+'</option>'+choices.map(p=>'<option value="'+esc(JSON.stringify(E.cleanPlan(p)))+'"'+(plan&&Plan.same(p,plan)?' selected':'')+'>'+Plan.label(p)+'</option>').join('')+'</select></label>'+full+'</details>'+
      (room||here?'<button data-go-to="'+esc(C.tripKey(b))+'" aria-pressed="'+here+'" aria-label="Be there for '+esc(f.name)+'">'+(here?'✓ You go':'Go')+'</button>':'')+'</div>';
  }
  const choice=(key,label,list,now)=>'<h4>'+label+'</h4><div class="choices" role="group" aria-label="'+label+'">'+list.map(([v,text])=>'<button data-watch="'+key+'" data-value="'+v+'" aria-pressed="'+(String(v)===String(now))+'">'+text+'</button>').join('')+'</div>';
  // settings: {speeds: [1, 1.5, ...], feeds: [[key, name], ...]}. free: how many could still be added.
  function board(s,{due,free,full,seen,viewing,settings,open,plans}){
    const going=due.filter(seen),left=C.tripsLeft(s),room=left>0;
    return '<section class="week-card" aria-label="This week’s matches"><p class="ways-note">'+(!due.length?'Nobody has a match yet. You can be at '+C.TRIPS+' a week, and messengers bring word of the rest.':left===C.TRIPS?'You have time for two matches this week. Who needs you in their corner? Messengers bring word of the rest.':room?'You have time for one more match this week. Messengers bring word of the rest.':'You have been at two matches this week. Messengers bring word of the rest.')+'</p>'+
      order(s,due).map(b=>row(s,b,{seen,room,full:full(b),plans})).join('')+
      '<div class="card-acts">'+(free?'<button data-add-all'+(due.length?'':' class="primary"')+'>Add a fair match for '+(free===1?'the one':'all '+free)+' still free</button>':'')+
      (due.length?'<button class="primary" data-start-card>'+(going.length?'Set out for '+[...new Set(going.map(b=>esc(b.venue)))].join(' and '):'Stay home and wait for news')+'<small>'+matches(due.length)+' · '+about(seconds(going.length,due.length-going.length,viewing))+'</small></button>':'')+'</div>'+
      '<details class="watching" data-keep="watching"'+(open?' open':'')+'><summary>'+viewing.speed+'× · '+settings.feeds.find(([k])=>k===viewing.feed)[1]+' · Corner breaks: '+CORNERS[viewing.corner].toLowerCase()+'</summary>'+
        choice('speed','Match speed',settings.speeds.map(n=>[n,n+'×']),viewing.speed)+choice('feed','Commentary',settings.feeds,viewing.feed)+choice('corner','Stop at corner breaks',Object.entries(CORNERS),viewing.corner)+
        '<p class="muted">In Play by play, 2× and 4× leave out small exchanges, so the rest stays easy to follow. Big blows keep most of their time.</p><p class="muted">When it matters: after a knockdown, when your fighter is badly hurt or worn out, before a last round you are not winning, and in every title, tournament, Cup and qualifying match.</p></details></section>';
  }

  /* ---- Between two matches ---- */
  // word: what an opponent who once was in the school has to say. back(f): the back of a fighter's card, or nothing to
  // show the cards face up; they turn over by themselves, and a tap hurries them.
  function between(s,b,{record,odds,word='',back=null}){
    const f=C.fighter(s,b.fighterId),x=C.fighter(s,b.opponentId);
    const side=(f,who)=>'<div class="faceoff-side">'+(back?'<span class="card-back" aria-hidden="true">'+back(f)+'</span>':'')+'<small class="who">'+who+'</small>'+face(f,'down')+'<b class="ovr">'+E.overall(f)+'</b><strong>'+name(f)+'</strong><span>'+E.CLASSES[f.loadout].name+'</span><small>'+record(f.id)+'</small></div>';
    return '<div class="panel search-panel between"><h1 tabindex="-1">'+esc(b.venue)+'</h1><p class="muted">You are in the corner · '+what(b)+'</p><div class="faceoff'+(back?' turning':'')+'">'+side(f,'You')+'<span class="vs">VS</span>'+side(x,'Foe')+'</div>'+(word?'<p class="on-wall">'+esc(word)+'<small>'+esc(x.name)+', who once was yours</small></p>':'')+'<p>'+odds+'</p>'+
      '<button class="primary go" data-card-go>Send them in</button><div class="between-acts"><button data-card-plan>Choose a plan</button><button data-card-skip>Skip this match</button></div><button class="link" data-card-leave>Stop here</button></div>';
  }
  // A runner with news of a match that is not over yet.
  const word=(s,b,text)=>{const f=C.fighter(s,b.fighterId);return '<div class="panel search-panel between word"><p class="eyebrow">WORD FROM '+esc(b.venue.toUpperCase())+'</p><div class="word-face">'+face(f)+'</div><h1 tabindex="-1">'+esc(text)+'</h1><p class="muted">'+name(f)+' against '+esc(s.fighters[b.opponentId].name)+' · '+what(b)+'</p><button class="primary" data-word=yes>See how it ends</button><button data-word=no>Wait for the messenger</button></div>';};

  /* ---- The report ---- */
  /* done: {name, label: the name as HTML, foe, face, venue, outcome, how, xp, coins, rest, notes: [[tone, text], ...], html: the
     full report of the match, story: what the messenger says, or null, quote: what the fighter says, tape: whether it can be watched back} */
  const facts=x=>'<small>'+esc(x.how)+' · +'+x.xp+' XP · rests '+weeks(x.rest)+'</small>',tag=x=>'<b class="'+x.outcome+'">'+{win:'Won',loss:'Lost',draw:'Drew'}[x.outcome]+'</b>';
  const notes=x=>x.notes.map(([tone,text])=>'<span class="note '+tone+'">'+esc(text)+'</span>').join('');
  const more=(x,i)=>(x.quote?'<p class="quote">'+esc(x.name.split(' ')[0])+': “'+esc(x.quote)+'”</p>':'')+'<div class="letter-acts">'+(x.tape?'<button data-back="'+i+'">Watch it back</button>':'')+'<details><summary>Full report</summary><div class="report-full">'+x.html+'</div></details></div>';
  function report(done,{week,next,coin}){
    const n=k=>done.filter(x=>x.outcome===k).length,sum=k=>done.reduce((a,x)=>a+x[k],0),tile=(n,what)=>'<div><strong>'+n+'</strong><span>'+what+'</span></div>';
    const line=(x,i)=>'<article class="report-row '+x.outcome+'">'+x.face+'<div class="row-main"><strong>'+tag(x)+' '+x.label+'</strong><small>against '+esc(x.foe)+'</small>'+facts(x)+notes(x)+more(x,i)+'</div></article>';
    const letter=(x,i,k)=>'<article class="letter" style="--i:'+k+'"><header>'+x.face+'<div><strong>'+x.label+'</strong><small>From '+esc(x.venue)+', against '+esc(x.foe)+'</small></div></header><p class="story">'+x.story.map(esc).join(' ')+'</p><p class="end">'+tag(x)+' '+facts(x)+'</p>'+notes(x)+more(x,i)+'</article>';
    const at=done.map((x,i)=>[x,i]),seen=at.filter(([x])=>!x.story),told=at.filter(([x])=>x.story);
    return '<div class="panel card-report"><p class="eyebrow">WEEK '+week+'</p><h1 tabindex="-1">'+(told.length?'The messengers ride in':'The road home')+'</h1>'+
      (seen.length?'<h3>What you saw</h3>'+seen.map(([x,i])=>line(x,i)).join(''):'')+(told.length?'<h3>What you heard</h3>'+told.map(([x,i],k)=>letter(x,i,k)).join(''):'')+
      '<h2 class="score">'+[n('win')+' won',n('loss')+' lost',n('draw')&&n('draw')+' drawn'].filter(Boolean).join(' · ')+'</h2><div class="takings">'+tile('+'+sum('xp'),'XP')+tile('+'+coin(sum('coins')),'earned')+tile(done.length,done.length===1?'match':'matches')+'</div>'+
      '<button class="primary" data-card-next>'+next+'</button><button data-card-home>Back to the school</button></div>';
  }
  return {big,order,board,between,word,report,seconds,about,face,name,CORNERS};
});
