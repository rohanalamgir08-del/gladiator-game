/* A fighter's page: where they stand and how their Elo moved, rivals, every recent match, how matches end,
   seasons and abilities. The same page for the player's fighters and everybody else.
   Builds HTML only, apart from wire, which lets a finger or mouse read the Elo line. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./laurels.js'),require('./engine.js'),require('./people.js'),require('./world.js'),require('./economy.js'),require('./circuits.js'),require('./world-view.js'),require('./school-view.js'),require('./history-view.js'),require('./title-view.js'),require('./tournament-view.js'),require('./potential.js'),require('./info-view.js'),require('./morale.js'),require('./life.js'),require('./vow.js'),require('./marks.js'),require('./career.js'),require('./fame-view.js'),require('./spirit.js'),require('./fame.js'),require('./report.js'),require('./gate.js'),require('./scouting.js'),require('./manner.js'),require('./history.js'),require('./temper.js'),null);
  else root.FighterView=factory(root.Laurels,root.Arena,root.People,root.World,root.Economy,root.Circuits,root.WorldView,root.SchoolView,root.HistoryView,root.TitleView,root.TournamentView,root.Potential,root.InfoView,root.Morale,root.Life,root.Vow,root.Marks,root.Career,root.FameView,root.Spirit,root.Fame,root.Report,root.Gate,root.Scouting,root.Manner,root.History,root.Temper,Art); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(Laurels,E,P,W,M,Ring,V,S,HV,Belt,Tour,Can,Info,Mood,Life,Vow,Marks,C,FV,Spirit,Fame,Report,Gate,Scouting,Manner,H,Temper,A){
  'use strict';
  const FIRST=5,SCORES=3; // Matches and unanswered losses shown before "show more".
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
  const number=n=>n.toLocaleString('en-US');
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const link=f=>'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>';
  const section=(title,body,cls='')=>body?'<section class="sheet '+cls+'"><h2>'+title+'</h2>'+body+'</section>':'';
  // The same, but folded shut until the player opens it.
  const folded=(title,body,cls='',count='')=>body?'<section class="sheet '+cls+'"><details class="fold" data-fold="'+title+'" data-wide><summary><h2>'+title+(count?' <small>'+count+'</small>':'')+'</h2></summary>'+body+'</details></section>':'';
  const tiles=list=>'<div class="profile-stats">'+list.filter(Boolean).map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('')+'</div>';

  /* ---- Who they are ---- */
  function overview(s,f,climb=''){
    const retired=f.status==='retired',belt=Belt.tag(s,f),story=H.careerStory(s,f);
    const drive=!retired&&f.schoolId===s.school.id&&Temper.drive(f);
    const note=x=>x?'<p class="muted"><strong>'+esc(x[0])+'</strong> · '+esc(x[1])+'</p>':'';
    return '<section class="sheet">'+(belt?'<p>'+belt+'</p>':'')+
      '<p>Age '+f.age+' · '+P.stage(f)+' · '+esc(f.region)+'</p>'+(retired?'':'<p>'+esc(V.schoolName(s,f.schoolId))+(f.retireWeek!==null?' · Retires at the end of year '+P.lastYear(f):'')+'</p>')+
      tiles([[Info.term('potential'),retired?Math.max(f.potential,f.peak):S.potential(s,f)],[Info.term('peak'),f.peak],[Info.term('circuit'),Ring.LEVELS[Ring.reached(f)].name],[Info.term('popularity'),f.popularity]])+sword(s,f)+(retired?'':fame(s,f))+
      note(story)+note(drive)+(climb?'<p class="climb">'+climb+'</p>':'')+'</section>';
  }

  // The distinction of whoever has earned their freedom.
  const sword=(s,f)=>f.sword?'<p class="fame gold"><strong>The wooden sword</strong> Earned in year '+P.yearOf(f.sword[0])+', after '+plural(f.sword[2],'match','matches')+' for '+esc(V.schoolName(s,f.sword[1]))+'.</p>':'';
  /* ---- The way to freedom, for the player's own; see gate.js ---- */
  function path(s,f){
    const p=f.path;if(!p||f.schoolId!==s.school.id)return '';
    if(p.kind==='heir')return section('A senator’s child','<p>'+(p.pay?'The senator pays '+S.coin(p.pay)+' a week, as long as things go well.':'The senator does not pay any more.')+'</p>');
    if(p.kind==='child'){const r=Gate.RULES.child,g=s.fighters[f.kin.id];return section('In the helmet of '+esc(g.name),p.on?'<p class="nerve-now"><strong>'+p.wins+' of '+plural(r.need,'win')+'</strong><span class="muted">'+p.losses+' of '+plural(r.most,'defeat')+'</span></p><div class="nerve" aria-hidden="true"><b style="width:'+Math.round(p.wins/r.need*100)+'%"></b></div><p>'+r.need+' wins, or a title, make the name theirs. '+r.most+' defeats before that, and the crowd takes it back.</p>':'<p>The crowd cheers for '+esc(g.name)+'. A win makes them '+r.win+' more popular, and a defeat costs '+-r.loss+' popularity and some supporters.</p>');}
    const captive=p.kind==='captive',lean=Gate.lean(s,f),r=Gate.release(s,f);
    return section(captive?'The way to freedom':'The debt','<p class="nerve-now"><strong>'+(captive?p.done+' of '+plural(p.need,'match','matches'):number(p.done)+' of '+S.coin(p.need)+' paid')+'</strong><span class="muted">'+(captive?Gate.left(f)+' to go':number(Gate.left(f))+' left')+'</span></p><div class="nerve" aria-hidden="true"><b style="width:'+Math.round(Gate.share(f)*100)+'%"></b></div>'+
      '<p>'+(captive?'Then they get the wooden sword and are free. A title frees them at once, and the sentence ends in year '+P.yearOf(p.by)+' at the latest.':'Their prize money goes to the lenders until it is paid. Then they decide whether to go on.')+(p.wager?' The next match decides a bet: a win forgives half of the rest, anything else adds half as much again.':'')+'</p>'+
      '<p class="fame '+lean.tone+'"><strong>'+lean.name+'</strong> '+lean.text+'</p>'+
      '<button data-set-free'+(r.error?' disabled':'')+'>'+(captive?'Hand over the sword now':'Pay the rest · '+S.coin(r.cost))+'</button><p class="'+(r.error?'unmet':'muted')+'">'+(r.error?esc(r.error):'Free before their time, they are likelier to stay. They may still go.')+'</p>','path');
  }

  // What the crowd makes of them, in words; see renown.js.
  function fame(s,f){const x=C.renown(s,f);return '<p class="fame '+x.tone+'"><strong>'+x.name+'</strong> '+x.text+'</p>';}

  // What they have to say this week, in their own way. shown: with their face, where it is not on the page already.
  function voice(s,f,shown=false){
    const text=Mood.says(s,f,M.inTalks(s,f));
    return text?'<figure class="voice">'+(shown?face(f):'')+'<blockquote>“'+esc(text)+'”</blockquote><figcaption class="sr-only">'+esc(f.name)+'</figcaption></figure>':'';
  }

  /* ---- How they feel about fighting ----
     Two marks on the bar show where a turning point waits: a slump at the low end, and at the high end a
     breakthrough, golden years or a second wind, for whoever may still have one. */
  function spirit(s,f){
    if(f.status==='retired')return '';
    const R=Spirit.RULES,n=Math.round(Spirit.of(f)),b=Spirit.band(f),t=f.turn&&Spirit.TURNS[f.turn[0]],own=f.schoolId===s.school.id,had=k=>f.life.filter(x=>x[1]===k).length;
    const next=Spirit.ahead(f),high=next&&[next,{break:'a breakthrough',prime:'golden years',second:'a second wind'}[next]],low=had('slump')<R.slump.most;
    const mark=(at,cls)=>'<i class="'+cls+'" style="left:'+at+'%"></i>',edge=Math.round((n-Spirit.START)/50*E.CONFIDENCE.accuracy*1000)/10;
    const ends=[low?'a loss at '+R.slump.at+' or less starts a slump':'',high?'a win at '+R[high[0]].at+' or more starts '+high[1]:''].filter(Boolean).join(', and ');
    return section(Info.term('confidence'),(t?'<div class="turn '+t.tone+'"><strong>'+t.name+'</strong><p>'+Spirit.tells(f)+'</p><p class="muted">'+(f.turn[0]==='slump'?'Left alone, it passes in ':'It lasts ')+(f.turn[1]>s.week?plural(f.turn[1]-s.week,'more week'):'this week')+'.'+(own&&f.turn[2]==='risk'?' You chose to gamble on an opponent who is at least '+R.risk.gap+' overall stronger.':'')+'</p></div>':'')+
      '<p class="nerve-now"><strong class="'+b.tone+'">'+b.name+'</strong><span class="muted">'+n+' of 100</span></p><div class="nerve" role="img" aria-label="Confidence '+n+' of 100"><b style="width:'+n+'%"></b>'+(low&&!t?mark(R.slump.at,'low'):'')+(high&&!t?mark(R[high[0]].at,'high'):'')+'</div>'+
      '<p class="muted">'+(Math.abs(edge)>=.5?'Attacks are '+Math.abs(edge)+' points '+(edge>0?'more':'less')+' accurate.':'No real effect in a fight.')+(ends&&!t?' '+ends[0].toUpperCase()+ends.slice(1)+'.':'')+'</p>','spirit');
  }
  // After a match that was a turning point.
  function turned(s,f,kind){
    if(!kind)return '';
    const t=Spirit.TURNS[kind];
    return '<div class="turn '+(t?.tone||'good')+'">'+face(f)+'<div><strong>'+(t?.name||'Out of the slump')+'</strong><p>'+(t?f.turn?Spirit.tells(f):t.tells:esc(f.name)+' is back to their best.')+'</p></div></div>';
  }

  /* ---- What they have sworn, on a tablet ----
     What it asks of the player is shown only for the player's own. */
  const ENDED={kept:'The vow is kept',broken:'The vow is broken',open:'The vow was never kept'};
  function tablet(s,f){
    const v=f.vow,bar=Vow.open(f)?Vow.bar(s,f):null;
    return '<blockquote class="tablet '+(v.how||'')+'"><small>'+(v.how?ENDED[v.how]:'Sworn in year '+P.yearOf(v.week))+'</small>'+esc(Vow.says(s,f))+(bar===null?'':'<span class="vow-bar" aria-hidden="true"><i style="width:'+Math.round(bar*100)+'%"></i></span>')+'</blockquote>';
  }
  function vow(s,f){
    if(f.status==='retired'&&!f.vow)return '';
    const own=f.schoolId===s.school.id,v=Vow.open(f),hunters=f.status==='retired'?[]:Vow.hunters(s,f).slice(0,SCORES);
    let html=f.vow?tablet(s,f):own?'<p class="muted">Has not sworn a vow yet. That comes after some matches.</p>':'';
    if(v){
      html+='<p>'+esc(Vow.near(s,f))+'</p>';
      if(own){
        const cost=f.contract.vow?Vow.RULES.hurtWritten:Vow.RULES.hurt;
        html+='<p><span class="loss">What hurts it:</span> '+esc(Vow.risk(s,f))+'. '+(v.kind==='home'?'The others lose '+-Vow.RULES.left+' morale and supporters '+-Vow.RULES.leftFans+'.':'That costs '+-cost+' morale.')+'</p>'+(f.contract.vow?'<p class="gift">It is written into the contract, for a lower wage.</p>':'');
        if(v.kind==='foe'){const d=C.duel(s,f.id);html+='<button data-call-out '+(d.error?'disabled':'')+'>Call out '+esc(s.fighters[v.id].name)+(d.offer?' · '+(d.offer.week===s.week?'this week':'week '+d.offer.week):'')+'</button>'+(d.error?'<p class="muted">'+esc(d.error)+'</p>':'');}
      }else if(v.kind==='foe')html+='<p>'+link(s.fighters[v.id])+'</p>';
    }else if(own&&f.vow?.how==='kept'&&f.vow.home===s.school.id)html+='<p>They have not forgotten where they kept it, and ask for a tenth less when they renew.</p>';
    html+=hunters.map(x=>'<p class="hunter">'+link(x)+' has sworn to beat them.</p>').join('');
    return html?section('The vow',html,'vow'):'';
  }

  /* ---- The story of the career, newest first ---- */
  const LATEST=6; // Lines shown before "show more".
  // How they fight, by name, what taught them that, and what they are like once a match gets to them.
  function manner(s,f){
    const code=Manner.code(f),old=f.life.filter(x=>x[1]==='style'),{good,bad}=Manner.lessons(f),own=f.schoolId===s.school.id,seen=Scouting.discovered(f,own);
    const steps=old.map(([week,,,n])=>'<li><b>'+P.yearOf(week)+'</b><span><strong>'+E.Styles.title(n.slice(0,4))+'</strong>. '+Manner.WHY[n.slice(4)]+'.</span></li>').reverse();
    return section('Fighting style','<p class="style-name"><strong>'+Manner.name(f)+'</strong></p><p>'+Manner.described(f)+'</p>'+
      (good.length||bad.length?'<ul class="factors">'+good.map(t=>'<li class="up"><span class="sr-only">Better: </span>'+t+'</li>').join('')+bad.map(t=>'<li class="down"><span class="sr-only">Worse: </span>'+t+'</li>').join('')+'</ul>':'')+
      (seen?'<h3>In a hard match</h3><p>'+Scouting.moment(f)+'</p>':f.status==='retired'?'':'<p class="muted">'+(own?'You have not seen yet what a hard match brings out in them.':'Nobody has seen yet what a hard match brings out in them.')+'</p>')+
      (f.status==='active'?'<h3>What the arena knows</h3><p>'+Scouting.book(f)+'</p>':'')+
      (steps.length?'<h3>How it has changed</h3><ol class="life">'+steps.join('')+'</ol>':''),'manner');
  }
  function life(s,f){
    const all=Life.story(s,f,id=>V.schoolName(s,id)).reverse(),part=p=>typeof p==='string'?esc(p):link(s.fighters[p.id]);
    const lines=l=>'<ol class="life">'+l.map((x,i)=>'<li><b>'+(i&&P.yearOf(l[i-1].week)===P.yearOf(x.week)?'':P.yearOf(x.week))+'</b><span>'+x.parts.map(part).join('')+'</span></li>').join('')+'</ol>';
    return section('Life so far',all.length?lines(all.slice(0,LATEST))+(all.length>LATEST?'<details class="unfold"><summary>Show '+plural(all.length-LATEST,'earlier moment')+'</summary>'+lines(all.slice(LATEST))+'</details>':''):'');
  }

  /* ---- What it has left on them ---- */
  const MARKS=4; // Shown before "show more".
  const nick=f=>Marks.nick(f)?'<span class="nick">“'+esc(Marks.nick(f))+'”</span>':'';
  // One mark with where it came from.
  function mark(s,m){
    const [kind,week,id]=m,part=p=>typeof p==='string'?esc(p):p.school?esc(V.schoolName(s,p.school)):link(s.fighters[p.id]);
    return '<li><strong>'+Marks.KINDS[kind].name+'</strong> <span>'+Marks.KINDS[kind].tells(id).map(part).join('')+(week===null?'':' <small>Year '+P.yearOf(week)+'</small>')+'</span></li>';
  }
  // The newest first.
  function marks(s,f){
    const all=[...f.marks].reverse(),list=l=>'<ul class="marks">'+l.map(m=>mark(s,m)).join('')+'</ul>',more=all.length-MARKS;
    return section('Marks',all.length?list(all.slice(0,MARKS))+(more>0?'<details class="unfold"><summary>Show '+plural(more,'earlier mark')+'</summary>'+list(all.slice(MARKS))+'</details>':''):'');
  }
  // After a match: the marks it left. kinds: those that are new.
  function marked(s,f,kinds){
    const list=f.marks.slice(-kinds.length);
    return kinds.length?'<div class="marked">'+face(f)+'<ul class="marks">'+list.map(m=>mark(s,m)).join('')+'</ul></div>':'';
  }

  /* ---- Development: whether they are growing, and why ---- */
  /* How far they have come: from their first day with the player, or else from the start of their career, to today and
     to the best they have been. Only numbers the player may see. */
  function journey(s,f){
    const first=f.signed;if(!first&&f.status!=='retired'&&!M.known(s,f))return '';
    const retired=f.status==='retired',now=M.potential(s,f)[1],row=(name,a,b,c)=>'<tr><th scope="row">'+name+'</th><td>'+a+'</td>'+(retired?'':'<td><strong>'+b+'</strong></td>')+'<td>'+c+'</td></tr>',beyond=Fame.surprise(f);
    return '<table class="result-table journey"><thead><tr><th scope="col"><span class="sr-only">What</span></th><th scope="col">'+(first?'On joining':'At the start')+'</th>'+(retired?'':'<th scope="col">Now</th>')+'<th scope="col">Career peak</th></tr></thead><tbody>'+row('Overall',first?first[0]:'–',E.overall(f),f.peak)+row('Potential',first?first[1]:f.born,now,Math.max(now,Can.best(f)))+'</tbody></table>'+
      (beyond>0?'<p class="win">'+plural(beyond,'point')+' better than anybody expected on that day.</p>':'');
  }
  // Overall against the end of the last year with a match.
  function lately(s,f){
    const last=[...f.seasons].reverse().find(x=>x[0]!==null&&x[0]<P.yearOf(s.week));if(!last)return '';
    const by=E.overall(f)-last[4];return by?(by>0?'+':'−')+Math.abs(by)+' since last year':'';
  }
  const HEADING={'1':['win','Potential is rising'],'0':['','Potential is steady'],'-1':['loss','Potential is slipping']};
  // Why somebody is growing or stalling, in a few words; see report.js.
  function growth(s,f){
    if(f.status==='retired')return section('Development',journey(s,f));
    if(!M.known(s,f))return section('Development','<p>Could reach '+S.potential(s,f)+' overall.</p><p class="muted">A scout can tell the exact number, how they grow and where they are heading.</p>');
    const r=Report.growth(f),style=Can.STYLES[Can.style(f)],settled=Can.settled(f),[tone,word]=HEADING[Can.trend(f)],pushes=Report.pushes(f);
    return section('Development','<p class="nerve-now"><strong class="'+r.tone+'">'+r.name+'</strong><span class="muted">'+lately(s,f)+'</span></p>'+
      '<ul class="factors">'+r.reasons.map(x=>'<li class="'+(x.up?'up':'down')+'"><span class="sr-only">'+(x.up?'Helps: ':'Holds back: ')+'</span>'+x.text+'</li>').join('')+'</ul>'+(r.tip?'<p class="muted">'+r.tip+'</p>':'')+
      (settled?'<p class="muted">Potential no longer moves at this age.</p>':'<p><strong class="'+tone+'">'+word+'.</strong>'+(pushes.length?' <span class="muted">'+pushes.map(k=>Can.REASONS[k]).join('. ')+'.</span>':'')+'</p>')+journey(s,f)+
      '<details class="unfold"><summary>More about their growth</summary>'+(settled?'':'<p><strong>'+style.name+'.</strong> '+style.desc+'</p>')+
      (f.turns.length?'<p>What moved their potential:</p><ul class="mood-log">'+f.turns.map(([week,n,why])=>'<li><span>'+Can.REASONS[why]+' <small>'+V.when(week)+'</small></span><strong class="'+(n>0?'win':'loss')+'">'+(n>0?'+':'−')+Math.abs(n)+'</strong></li>').join('')+'</ul>':'')+
      (settled?'<p>Potential settles at about '+Can.RULES.settled+'.</p>':'<p>Doing better than expected raises potential: beating stronger opponents, winning even matches, a breakthrough and high morale. Losing to weaker opponents, a slump that drags on, low morale and more than '+Can.RULES.patience+' weeks without a match lower it. It counts most while they are young, more in bigger arenas, and stops at about '+Can.RULES.settled+'.</p><p>There is no fixed limit, but every point further from the start is harder, and so are the last ones before 99. Winning back what was lost is easier than passing a best.</p>')+'</details>');
  }

  const story=(s,f)=>section('Background',HV.origins(s,f)+'<p class="muted">'+E.CLASSES[f.loadout].name+': '+E.CLASSES[f.loadout].equipment+'. '+E.CLASSES[f.loadout].desc+'</p>');

  /* ---- Elo ---- */
  // The Elo after each match, and where it is now if rest or a new year has moved it since.
  function line(f){const all=f.elos;return all.length&&all[all.length-1]!==f.rating?[...all,f.rating]:all;}
  function graph(f){
    const all=line(f);
    if(all.length<2)return '<p class="elo-empty muted">The line starts after the first matches.</p>';
    const low=Math.min(...all),high=Math.max(...all),room=Math.max(high-low,40),at=(v,i)=>[i/(all.length-1)*100,(high-v)/room*100],end=at(all[all.length-1],all.length-1);
    return '<div class="elo-graph" data-elos="'+all.join(',')+'"'+(f.elos.length===P.bouts(f)?' data-whole':'')+' role="img" aria-label="Elo over the career: from '+number(all[0])+' to '+number(all[all.length-1])+', between '+number(low)+' and '+number(high)+'">'+
      '<span class="elo-high">'+number(high)+'</span>'+(high-low>=20?'<span class="elo-low">'+number(low)+'</span>':'')+
      '<div class="elo-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="grid" d="M0 0H100M0 100H100"/><path class="line" d="M'+all.map((v,i)=>at(v,i).map(x=>+x.toFixed(2)).join(' ')).join('L')+'"/></svg><i class="elo-dot" style="left:'+end[0]+'%;top:'+end[1]+'%"></i></div>'+
      '<p class="elo-read" aria-hidden="true">'+READ+'</p></div>';
  }
  const READ='Touch to read';
  function elo(s,f){
    const ranked=M.isRanked(s,f),place=(only,label)=>[label,'#'+M.rank(s,f,only)],more=M.RANKED_BOUTS-P.bouts(f);
    return section('Elo','<div class="elo"><div class="elo-now"><strong>'+number(f.rating)+'</strong><span>'+(f.status==='retired'?'Final Elo':Info.term('elo','Elo now'))+'</span></div><div class="elo-peak"><strong>'+number(f.peakElo)+'</strong><span>Peak Elo</span></div>'+graph(f)+'</div>'+
      (ranked?'<div class="standing">'+tiles([place(undefined,'World'),place(x=>x.loadout===f.loadout,E.CLASSES[f.loadout].name),place(x=>x.region===f.region,esc(f.region))])+'</div>':f.status==='retired'?'':'<p class="muted">Not ranked. '+(more>0?plural(more,'more match','more matches')+' to get a place.':'One match brings the place back.')+'</p>'));
  }
  // Reading the line: the nearest match to a finger or the mouse.
  function wire(box){
    const g=box.querySelector('.elo-graph');if(!g)return;
    const all=g.dataset.elos.split(',').map(Number),plot=g.querySelector('.elo-plot'),dot=g.querySelector('.elo-dot'),read=g.querySelector('.elo-read'),low=Math.min(...all),high=Math.max(...all),whole='whole' in g.dataset;
    const put=i=>{dot.style.left=i/(all.length-1)*100+'%';dot.style.top=(high-all[i])/Math.max(high-low,40)*100+'%';};
    const show=e=>{const r=plot.getBoundingClientRect(),i=Math.max(0,Math.min(all.length-1,Math.round((e.clientX-r.left)/r.width*(all.length-1))));put(i);read.textContent=number(all[i])+(i===all.length-1?' now':whole?' after match '+(i+1):'');};
    const rest=()=>{put(all.length-1);read.textContent=READ;};
    g.onpointerdown=g.onpointermove=show;g.onpointerleave=g.onpointercancel=rest;
  }

  /* ---- Rivals: everything comes from the results against each opponent ---- */
  // Each is an [opponent id, results] pair or undefined. Nobody appears twice.
  function rivals(f){
    const all=Object.entries(f.met),most=(list,by)=>list.sort((a,b)=>by(b[1])-by(a[1])||P.meetings(f,b[0])-P.meetings(f,a[0]))[0];
    const nemesis=most(all.filter(([,m])=>m[1]>=2&&m[1]>m[0]),m=>m[1]-m[0]);
    const prey=most(all.filter(([,m])=>m[0]>=2&&m[0]>m[1]),m=>m[0]-m[1]);
    const rival=P.rivalries(f).find(([id,m])=>P.isRivalry(m)&&id!==nemesis?.[0]&&id!==prey?.[0]);
    const scores=all.filter(([id,m])=>m[1]&&!m[0]&&id!==nemesis?.[0]).sort((a,b)=>b[1][1]-a[1][1]);
    return {nemesis,prey,rival,scores};
  }
  const score=m=>'<strong class="duel">'+m[0]+'–'+m[1]+(m[2]?'–'+m[2]:'')+'</strong>';
  const early=(f,n)=>P.endsKnown(f)&&n?', '+n+' before the last bell':'';
  const feud=(f,id)=>P.grudge(f,id)>=2?P.GRUDGES[P.grudge(f,id)]+' · ':''; // Said where it is more than a second meeting.
  function foe(s,fighter,[id,m],label,tone,text){
    const g=s.fighters[id],context=H.connection(s,fighter,g);
    if(context)text+=' · '+esc(context);
    return '<button class="world-row opponent" data-profile="'+esc(id)+'">'+face(g)+'<span class="row-main">'+(label?'<b class="'+tone+'">'+label+'</b>':'')+'<strong>'+esc(g.name)+'</strong><small>'+text+(g.status==='retired'?' · Retired':'')+'</small></span>'+score(m)+'</button>';
  }
  function rivalry(s,f){
    const r=rivals(f),again=Object.entries(f.met).filter(([id])=>P.meetings(f,id)>=2).sort((a,b)=>P.meetings(f,b[0])-P.meetings(f,a[0]));
    const who=id=>{const g=s.fighters[id];return E.CLASSES[g.loadout].name+' · '+(g.status==='retired'?'peak ':'')+(g.status==='retired'?g.peak:E.overall(g))+' overall'+(g.status==='retired'?'':' · Age '+g.age);};
    // The bitterest of the three, where there is something to look back on.
    const feudWith=[r.nemesis,r.prey,r.rival].filter(x=>x&&P.grudge(f,x[0])>=2).map(x=>x[0]).sort((a,b)=>P.meetings(f,b)-P.meetings(f,a))[0];
    const active=r.scores.filter(([id])=>s.fighters[id].status==='active'),gone=r.scores.length-active.length;
    const body=(r.nemesis?foe(s,f,r.nemesis,'Nemesis','loss',feud(f,r.nemesis[0])+(r.nemesis[1][1]>=3&&f.record.loss>r.nemesis[1][1]?r.nemesis[1][1]+' of '+plural(f.record.loss,'career defeat'):plural(r.nemesis[1][1],'loss','losses'))+early(f,r.nemesis[1][4])):'')+
      (r.prey?foe(s,f,r.prey,'Favourite opponent','win',feud(f,r.prey[0])+plural(r.prey[1][0],'win')+early(f,r.prey[1][3])):'')+
      (r.rival?foe(s,f,r.rival,'Fiercest rival','draw',P.GRUDGES[P.grudge(f,r.rival[0])]+', '+P.meetings(f,r.rival[0])+' matches'):'')+
      (feudWith?'<button data-meetings="'+esc(feudWith)+'">Every meeting with '+esc(s.fighters[feudWith].name)+'</button>':'')+
      (r.scores.length?'<h3>Unanswered losses</h3><p class="muted">Lost to them, and never beat them.</p>'+(f.status==='retired'?r.scores:active).slice(0,SCORES).map(x=>foe(s,f,x,'','',who(x[0]))).join('')+(f.status!=='retired'&&gone?'<p class="muted">'+(active.length?'And ':'')+plural(gone,'opponent')+' who retired first.</p>':''):'')+
      (again.length>1?'<details class="unfold"><summary>Everybody met more than once ('+again.length+')</summary>'+again.map(x=>foe(s,f,x,'','',feud(f,x[0])+who(x[0]))).join('')+'</details>':'');
    return folded('Rivals',body||'<p class="muted">No rivals yet. They appear when the same two fighters meet again.</p>','',again.length||'');
  }

  /* ---- Matches ---- */
  const HOW={knockout:'KO',spent:'Stop',umpire:'Stop',yield:'Yield'},SIGN={win:'W',loss:'L',draw:'D'};
  // Latest matches with the record they led to, then older ones the player's calendar still knows.
  function fights(s,f){
    const now={...f.record},kept=s.history.filter(h=>h.fighterId===f.id||h.opponentId===f.id),calendar=(week,id)=>kept.find(h=>h.week===week&&(h.fighterId===id||h.opponentId===id));
    const list=f.recent.map(([week,id,result,method,round,change])=>{
      const h=calendar(week,id),x={week,id,result,early:E.isEarly(method),how:HOW[method],ending:method?E.METHODS[method]+(E.isEarly(method)?', round '+round:''):'',change,record:W.total(now),event:h};
      now[result]--;return x;
    });
    for(const h of kept)if(h.week===null||!f.recent.some(r=>r[0]===h.week&&(r[1]===h.fighterId||r[1]===h.opponentId))){
      const own=h.fighterId===f.id;list.push({week:h.week,id:own?h.opponentId:h.fighterId,name:own?h.opponent:h.fighter,result:own?h.outcome:P.inverse(h.outcome),how:HOW[h.method],ending:E.ending(h),event:h});
    }
    return list;
  }
  const special=h=>h&&(Ring.LEVELS[h.circuit]||h.title||h.tour||h.cup)?Ring.level(h).name:'';
  function fight(s,x){
    const g=s.fighters[x.id];
    return '<li class="fight '+x.result+'"><b class="fight-sign"><span class="sr-only">'+x.result+'</span><span aria-hidden="true">'+SIGN[x.result]+'</span><small aria-hidden="true">'+(x.how||'Dec')+'</small></b><div><p class="fight-who">'+(x.record?'<strong class="'+x.result+'">'+x.record+'</strong> ':'')+'v '+(g?link(g):esc(x.name))+'</p><p class="fight-how">'+esc(x.ending||'')+(Number.isFinite(x.change)?' <span class="'+(x.change>0?'win':x.change<0?'loss':'muted')+'">Elo '+(x.change>0?'+':x.change<0?'−':'±')+Math.abs(x.change)+'</span>':'')+'</p><small>'+[x.week===null?'Before the records':V.when(x.week),special(x.event),g?g.status==='retired'?'now retired':'now '+E.overall(g)+' overall':''].filter(Boolean).join(' · ')+'</small></div></li>';
  }
  function matches(s,f){
    const all=fights(s,f),list=l=>'<ul class="fights">'+l.map(x=>fight(s,x)).join('')+'</ul>',total=P.bouts(f);
    const run=f.bestStreak>=3?'<p>Longest winning run: '+f.bestStreak+(f.streak>=3?' · Current run: '+f.streak:'')+'</p>':'';
    return folded('Fight history',all.length?run+list(all.slice(0,FIRST))+(all.length>FIRST?'<details class="unfold"><summary>Show '+plural(all.length-FIRST,'earlier match','earlier matches')+'</summary>'+list(all.slice(FIRST))+'</details>':'')+(total>all.length?'<p class="muted">The latest '+all.length+' of '+total+' matches.</p>':''):'<p class="muted">No matches yet.</p>','matches',plural(total,'match','matches'));
  }

  /* ---- How matches end ---- */
  const WAYS={knockout:'Knockout',umpire:'Stopped by the umpire',spent:'Could not continue',yield:'Yielded',decision:'Editor’s verdict'};
  function ways(f){
    const wins=P.endings(f,'win'),losses=P.endings(f,'loss'),rows=P.ENDS.map((k,i)=>[WAYS[k],wins[i],losses[i]]),most=Math.max(...rows.flatMap(r=>[r[1],r[2]]));
    if(!most)return '';
    const sum=i=>rows.reduce((a,r)=>a+r[i],0),won=sum(1),lost=sum(2),bar=(n,cls)=>'<td><span class="way '+cls+'"><i style="width:'+n/most*100+'%"></i></span>'+n+'</td>',known=P.endsKnown(f);
    const early=won-rows[rows.length-1][1];
    return section('How matches end',(won?'<p>'+early+' of '+(known?'':'the last ')+plural(won,'win')+' came before the last bell.</p>':'')+
      '<table class="ways"><thead><tr><th scope="col"><span class="sr-only">Ending</span></th><th scope="col">Won</th><th scope="col">Lost</th></tr></thead><tbody>'+rows.map(([name,a,b])=>'<tr><th scope="row">'+name+'</th>'+bar(a,'win-bar')+bar(b,'loss-bar')+'</tr>').join('')+'</tbody></table>'+(known?'':'<p class="muted">Counted over '+plural(won+lost,'match','matches')+'. Endings were not written down before that.</p>'));
  }

  function seasons(f){
    const rows=[...f.seasons].reverse().map(x=>'<tr><th scope="row">'+(x[0]===null?'Earlier':x[0])+'</th><td>'+x[1]+'</td><td>'+x[2]+'</td><td>'+x[3]+'</td><td>'+x[4]+'</td></tr>');
    const table=list=>'<table class="result-table"><thead><tr><th scope="col">Year</th><th scope="col">Won</th><th scope="col">Lost</th><th scope="col">Drawn</th><th scope="col">Overall</th></tr></thead><tbody>'+list.join('')+'</tbody></table>';
    return folded('Season by season',rows.length?table(rows.slice(0,FIRST))+(rows.length>FIRST?'<details class="unfold"><summary>Show '+plural(rows.length-FIRST,'earlier year')+'</summary>'+table(rows.slice(FIRST))+'</details>':''):'','',plural(rows.length,'year'));
  }

  /* ---- Abilities ---- */
  const level=(name,n,extra='')=>'<div><span>'+name+'</span> <span class="meter" aria-hidden="true"><i style="width:'+n+'%"></i></span> <strong>'+n+extra+'</strong></div>';
  // The way of fighting, what is mastered, and how often each move has worked.
  function moves(f){
    const style=E.styleOf(f),own=E.knownTechniques(f),best=own.filter(t=>E.level(f,t)===3),used=own.filter(t=>f.uses?.[t.id]?.[0]).sort((a,b)=>f.uses[b.id][1]-f.uses[a.id][1]);
    return section('Moves',(style?'<p><b class="win">'+E.STYLES[style].name+'.</b> '+E.STYLES[style].desc+'</p>':'')+(f.signature?'<p>Signature: <b class="sig">'+esc(f.signature.name)+'</b> <small class="muted">'+E.techniqueName(f,f.signature.move)+'</small></p>':'')+
      (best.length?'<ul class="mastered">'+best.map(t=>'<li>★ '+t.name+'</li>').join('')+'</ul>':'<p class="muted">Nothing mastered yet.</p>')+
      (used.length?'<details class="unfold"><summary>How often they work</summary><table class="result-table"><thead><tr><th scope="col">Move</th><th scope="col">Tried</th><th scope="col">Worked</th></tr></thead><tbody>'+used.map(t=>'<tr><th scope="row">'+t.name+'</th><td>'+f.uses[t.id][0]+'</td><td>'+f.uses[t.id][1]+'</td></tr>').join('')+'</tbody></table></details>':''));
  }
  function abilities(f){
    const more=k=>{const n=E.proficiency(f,k)-f.skills[k];return n>0?' <small>+'+n+'</small>':'';};
    const known=E.knownTechniques(f);
    return section('Attributes','<p class="muted">Overall '+E.overall(f)+' is about six tenths body ('+Math.round(E.body(f))+', these attributes) and the rest craft ('+Math.min(99,Math.round(E.craft(f)))+', their skills and techniques).'+(E.turnBy(f)?' '+Spirit.TURNS[f.turn[0]].name+': '+(E.turnBy(f)<0?'−':'+')+Math.abs(E.turnBy(f))+' overall for now.':'')+'</p><div class="levels">'+Object.entries(f.attrs).map(([k,v])=>level(Info.term(k),v)).join('')+'</div>')+
      section('Skills','<div class="levels">'+Object.entries(f.skills).sort((a,b)=>b[1]-a[1]).map(([k,v])=>level(Info.term(k),v,more(k))).join('')+'</div>'+(known.length?'<details class="unfold"><summary>'+plural(known.length,'technique')+'</summary><ul class="facts">'+known.map(t=>'<li>'+t.name+' · '+E.LEVELS[E.level(f,t)]+'</li>').join('')+'</ul></details>':''));
  }

  function missed(s,f){
    const list=s.bookings.filter(b=>b.status==='missed'&&(b.fighterId===f.id||b.opponentId===f.id)).map(b=>'<li>'+V.when(b.week)+' · '+esc(s.fighters[b.fighterId===f.id?b.opponentId:b.fighterId].name)+' · Still recovering (no record change)</li>').join('');
    return section('Missed bookings',list&&'<ul class="facts">'+list+'</ul>');
  }
  function laurels(s,f){
    const list=Laurels.won(s,f.id).reverse();
    return list.length?'<h3>Laurels</h3><ul class="reigns">'+list.map(x=>'<li>'+Belt.wreath+' <strong>'+Laurels.NAMES[x.key]+'</strong><small>Year '+x.year+'</small></li>').join('')+'</ul>':'';
  }
  const career=(s,f)=>section('Who could trouble them',Scouting.trouble(s,f,face))+manner(s,f)+life(s,f)+marks(s,f)+elo(s,f)+section('Honours',FV.career(s,f)+laurels(s,f)+Belt.career(s,f)+Tour.career(s,f))+rivalry(s,f)+matches(s,f)+ways(f)+section('In the arena',Scouting.report(s,f))+moves(f)+abilities(f)+seasons(f)+story(s,f)+missed(s,f);
  return {manner,path,fame,spirit,turned,nick,marks,marked,voice,tablet,vow,life,overview,growth,career,wire,rivals,fights,line};
});
