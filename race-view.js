/* The race for the Schools Cup on the page: the council's ranking, your season, two schools compared, the page of a school,
   the council itself and selection day. Builds HTML only. race.js has the rules and cup-view.js puts the page together.
   A button with data-race="key:value" changes the state of the page; game.js wires them. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./race.js'),require('./cup.js'),require('./titles.js'),require('./schools.js'));
  else root.RaceView=factory(root.Arena,root.People,root.Race,root.SchoolsCup,root.Titles,root.Schools,Art,Emblem,RaceArt); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,R,K,Belt,House,A,Em,RA){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s'),pct=v=>(v*100).toFixed(1)+'%';
  const inWeeks=n=>n<=0?'this week':n===1?'next week':'in '+n+' weeks';
  const matches=n=>n+(n===1?' match':' matches'),{nth}=R,school=(s,id)=>House.find(s,id),mine=(s,id)=>id===s.school.id,name=(s,id)=>esc(school(s,id)?.name),weekOf=P.weekOfYear;
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const member=m=>RA?'<span class="portrait drawn" style="background-image:url('+RA.face(m.id)+')" aria-hidden="true"></span>':'';
  const emblem=(h,size)=>Em&&h?Em.html(h,size):'';
  const link=f=>'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>';
  const to=(k,v)=>'data-race="'+k+':'+esc(v)+'"';
  const score=x=>x.win+'–'+x.loss+(x.draw?'–'+x.draw:'');
  const start=()=>({tab:null,at:null,all:false,explain:false,school:null,pair:null,member:null,meet:false,day:null});

  /* ---- Words ---- */
  const MERIT='<p>Season Merit says how good a season has been. It is not a win percentage.</p><p>How strong an opponent was, judged by results alone, counts for '+Math.round((1-R.RULES.result)*100)+'% of a match. Whether you won counts for the other '+Math.round(R.RULES.result*100)+'%. A loss to somebody great can be worth as much as a win over somebody weak, and matches against the same opponent count once.</p><p>A school’s Season Merit is the average of its best six fighters, with a little on top for a good seventh and eighth. Who is among the six can change after every match.</p>';
  const merit=(view,label='Season Merit')=>'<button class="link what" '+to('explain',view.explain?'':'1')+' aria-expanded="'+!!view.explain+'">'+label+' <i aria-hidden="true">?</i></button>',explain=view=>view.explain?'<div class="explain">'+MERIT+'</div>':'';
  // The small marks beside a school.
  function tags(s,id,inside,leads){
    const m=R.marks(s,id,inside),out=[];
    if(leads)out.push('<b>Leads '+esc(school(s,id).region)+'</b>');
    if(m.holder)out.push('<span title="Won the last Schools Cup">Defending champion</span>');
    if(m.region&&!leads)out.push('Best of '+esc(school(s,id).region)+' last year');
    if(m.first)out.push('First time in the field');else if(m.streak)out.push(nth(m.streak)+' year in a row');
    return out;
  }
  // As many marks as fit in one line.
  const short=t=>t.length>1&&(t[0]+t[1]).replace(/<[^>]*>/g,'').length<24?t[0]+' · '+t[1]:t[0];
  const WHY={titles:'their champions',history:'their past in this Cup',opposition:'whom they had to fight',scalps:'their wins over the best',crowd:'the crowd behind them',fame:'the names people shout',poor:'what they do with so little',youth:'their young fighters',depth:'their depth',steady:'how seldom they lose',merit:'the season itself',heart:'a feeling'};
  const QUOTE={titles:n=>n+' keeps champions. That is what this Cup was made for.',history:n=>'I have seen '+n+' here before. They know what this means.',opposition:n=>'Look at whom '+n+' had to fight.',scalps:n=>n+' has beaten people nobody else could.',crowd:n=>'When '+n+' fights, no seat is empty.',fame:n=>'People shout the names of '+n+' in the street.',poor:n=>'They did all this with so little. '+n+' has earned it.',youth:n=>n+' does it with the young. I want to see more of them.',depth:n=>n+' has good fighters all the way down.',steady:n=>n+' seldom loses, and never through carelessness.',merit:n=>'The season is plain enough. '+n+'.',heart:n=>'It is very close. My heart says '+n+'.'};

  /* ---- The council’s ranking ---- */
  const list=(s,view)=>s.race.lists[view.at??s.race.lists.length-1]||null;
  function row(s,l,before,id,f){
    const h=school(s,id),n=R.place(l,id),was=before&&R.place(before,id),up=was?was-n:0,inside=f.in.includes(id),t=tags(s,id,inside,f.leaders.has(id));
    return '<li class="'+(mine(s,id)?'mine ':'')+(inside?'in':'')+'"><button '+to('school',id)+'><b class="n">'+n+'</b>'+emblem(h)+'<span class="row-main"><strong>'+esc(h.name)+'</strong><small>'+(mine(s,id)&&!t.length?'Your school':t.length?short(t):esc(h.region))+'</small></span><span class="value"><strong>'+pct(R.merit(l,id))+'</strong><small class="'+(up>0?'up':up<0?'down':'')+'">'+(!before?'':up>0?'▲ '+up+'<span class="was"> was '+nth(was)+'</span>':up<0?'▼ '+-up+'<span class="was"> was '+nth(was)+'</span>':'no change')+'</small></span></button></li>';
  }
  const said=(s,x)=>{const [head,text]=R.story(s,x);return '<p class="said"><b>'+esc(head)+'</b> '+esc(text)+'</p>';};
  function ranking(s,view){
    const l=list(s,view);if(!l)return '<p>The council looks at the season for the first time in week '+R.RULES.weeks[0]+', and again every two weeks until Selection Day in week '+R.RULES.day+'.</p>'+field(s);
    const i=s.race.lists.indexOf(l),before=s.race.lists[i-1],f=R.standing(s,l),ids=R.order(l),own=ids.indexOf(s.school.id),show=ids.filter((id,n)=>view.all||n<10||n===own);
    const line=Math.max(f.last?ids.indexOf(f.last):0,0),rows=[];
    // The line falls after the last open place, wherever the best of the regions stand.
    show.forEach((id,k)=>{if(k&&ids.indexOf(id)-ids.indexOf(show[k-1])>1)rows.push('<li class="gap" aria-hidden="true">···</li>');rows.push(row(s,l,before,id,f));if(ids.indexOf(id)===line)rows.push('<li class="cut"><span>'+(weekOf(l.week)===R.RULES.day?'The last open place':'The line today')+'</span></li>');});
    const below=ids.filter((id,n)=>n>line&&f.in.includes(id)),talk=l.say;
    return (s.race.lists.length>1?'<div class="weeks" role="group" aria-label="Earlier rankings">'+s.race.lists.map((x,n)=>'<button '+to('at',n)+' aria-pressed="'+(n===i)+'">Week '+weekOf(x.week)+'</button>').join('')+'</div>':'')+
      '<div class="rank-head"><span>'+(view.all?'All schools':'Top 10')+'</span>'+merit(view)+'</div>'+explain(view)+'<ol class="race">'+rows.join('')+'</ol>'+
      (below.length?'<p class="muted fine">'+below.map(id=>name(s,id)).join(' and ')+(below.length>1?' stand':' stands')+' below the line and still '+(below.length>1?'get in as the best of their regions':'gets in as the best of '+esc(school(s,below[0]).region))+', so the line lies higher than eighth.</p>':'')+
      '<button '+to('all',view.all?'':'1')+'>'+(view.all?'Show the top 10':'Show all '+ids.length)+'</button>'+
      (talk.length?'<h3>What people talk about</h3>'+talk.slice(0,2).map(x=>said(s,x)).join('')+(talk.length>2?'<details class="more"><summary>More</summary>'+talk.slice(2).map(x=>said(s,x)).join('')+'</details>':''):'');
  }
  // Last year's eight, while there is no ranking yet.
  function field(s){
    const x=s.race.past[0];return x?'<h3>The eight of year '+x[0]+'</h3><ol class="eight">'+x[1].map((id,n)=>'<li class="'+(mine(s,id)?'mine':'')+'"><button '+to('school',id)+'>'+emblem(school(s,id))+'<span>'+(n+1)+'. '+name(s,id)+'</span></button></li>').join('')+'</ol>':'';
  }

  /* ---- Your season ---- */
  function person(s,p,x){
    const f=s.fighters[p.id],here=f.schoolId===x.id;
    return '<li>'+face(f)+'<span class="row-main">'+link(f)+'<small>'+(here?'<b>'+E.overall(f)+'</b> overall':'has left')+' · '+score(p)+' · '+R.opposition(p.strength)+'</small><i class="bar"><i style="width:'+Math.round(p.merit*100)+'%"></i></i></span><strong class="value">'+Math.round(p.merit*100)+'%</strong></li>';
  }
  const pos=(v)=>v>=.012?'a lot':v>=.005?'clearly':'a little';
  function route(s,r){
    const f=r.id&&s.fighters[r.id],o=r.foe&&s.fighters[r.foe];
    return '<li>'+(r.kind==='rival'?emblem(school(s,r.home)):face(f))+'<p>'+{
      match:()=>'<b>'+esc(f.name)+'</b> meets '+esc(o.name)+' '+inWeeks(r.week-s.week)+'. A win would lift the school '+pos(r.gain)+(r.risk>.005?', and a loss would hurt.':r.risk<.001?'. A loss would hardly matter.':'.'),
      strong:()=>'A win over a strong opponent for <b>'+esc(f.name)+'</b> would lift the school '+pos(r.gain)+'.',
      sixth:()=>'<b>'+esc(f.name)+'</b> is close to overtaking '+esc(s.fighters[r.over].name)+' for the sixth place.',
      few:()=>'<b>'+esc(f.name)+'</b> has fought only '+(r.n===1?'once':'twice')+'. One more match counts for more than usual.',
      rival:()=>'<b>'+name(s,r.home)+'</b>, just ahead of you, has '+r.list.length+(r.list.length===1?' hard match':' hard matches')+' to come.'
    }[r.kind]()+'</p></li>';
  }
  function season(s,view){
    const t=R.table(s),x=t.find(q=>q.id===s.school.id);if(!x||!x.people.length)return '<p>No match of yours counts yet this year. Everything until Selection Day in week '+R.RULES.day+' does.</p>'+(weekOf(s.week)<R.RULES.day?'<button class="primary" data-find="">Find matches</button>':'');
    const six=x.people.slice(0,R.RULES.best),rest=x.people.slice(R.RULES.best),ways=R.routes(s,x.id,t),aged=x.people.flatMap(p=>p.list.filter(m=>m.result===1&&m.now-m.then>=.1).map(m=>({...m,id:p.id}))).sort((a,b)=>b.now-b.then-a.now+a.then)[0];
    const good=x.people.filter(p=>s.fighters[p.id].schoolId===x.id&&p.list.length>=2),top=[...good].sort((a,b)=>(b.merit-b.usual)-(a.merit-a.usual))[0],people=C=>C.map(p=>person(s,p,x)).join('');
    return '<div class="three"><div><small>'+merit(view)+'</small><strong>'+pct(x.merit)+'</strong></div><div><small>Record</small><strong>'+score(x)+'</strong></div><div><small>Strength of Schedule</small><strong>'+R.opposition(x.strength)+'</strong></div></div>'+explain(view)+
      (ways.length?'<h3>What would help most</h3><ul class="ways">'+ways.slice(0,3).map(r=>route(s,r)).join('')+'</ul>'+(ways.length>3?'<details class="more"><summary>More ways</summary><ul class="ways">'+ways.slice(3).map(r=>route(s,r)).join('')+'</ul></details>':''):'')+
      '<h3>Your best six today</h3><ul class="six">'+people(six)+'</ul>'+(six.length<R.RULES.best?'<p class="muted fine">'+plural(R.RULES.best-six.length,'place')+' still empty. An empty place counts for very little.</p>':'')+
      (rest.length?'<details class="more"><summary>The others ('+rest.length+')</summary><p class="muted fine">The first two add a little when their season is good. Every match can change who is among the six.</p><ul class="six rest">'+people(rest)+'</ul></details>':'')+
      (aged||top?'<h3>Looking back</h3>':'')+(aged?said(s,['aged',aged.id,aged.foe,aged.week]):'')+(top&&top.merit-top.usual>=.04?'<p class="said"><b>Better than expected</b> '+esc(s.fighters[top.id].name)+' ('+E.overall(s.fighters[top.id])+') is having the best season of your school for the level they fight at.</p>':'');
  }

  /* ---- Two schools side by side ---- */
  function pair(s,view){
    const l=R.latest(s),f=l&&R.standing(s,l),ids=l?R.order(l):R.table(s).map(x=>x.id),own=s.school.id,i=ids.indexOf(own);
    if(view.pair&&view.pair!==own&&i>=0)return ids.indexOf(view.pair)<i?[view.pair,own]:[own,view.pair];
    return f&&f.last&&f.out?[f.last,f.out]:[ids[0],ids[1]];
  }
  const squares=x=>'<span class="form">'+x.people.flatMap(p=>p.list).sort((a,b)=>b.week-a.week).slice(0,5).reverse().map(m=>m.result===1?'<i class="w">W</i>':m.result===0?'<i>L</i>':'<i>D</i>').join('')+'</span>';
  const meetings=(x,y)=>x.people.flatMap(p=>p.list.filter(m=>m.home===y).map(m=>({...m,id:p.id}))).sort((a,b)=>a.week-b.week);
  function opinions(s,view,x,y,t){
    const list=R.opinions(s,x,y,t);if(!list.length)return '';
    const n=id=>list.filter(o=>o.to===id).length,open=list.find(o=>o.member.id===view.member),none=n(null);
    return '<h3>What the council says</h3><p>'+(n(x)===n(y)?'They are divided':(n(x)>n(y)?name(s,x):name(s,y))+' is ahead')+', '+Math.max(n(x),n(y))+' to '+Math.min(n(x),n(y))+(none?', and '+(none===1?'one has':none+' have')+' not decided':'')+'. Minds can change until the day.</p><div class="council">'+list.map(o=>'<button '+to('member',view.member===o.member.id?'':o.member.id)+' aria-pressed="'+(view.member===o.member.id)+'">'+member(o.member)+'<span>'+o.member.name.split(' ')[1]+'</span>'+(o.to?emblem(school(s,o.to))+'<small class="sr-only">for '+name(s,o.to)+'</small>':'<b class="unsure" title="Undecided">?</b>')+'</button>').join('')+'</div>'+(open?about(s,open.member,'<p>'+(open.to?'Leans towards <b>'+name(s,open.to)+'</b>, mostly for '+WHY[open.why]+'.':'Has not decided. If it had to be today, it would come down to '+WHY[open.why]+'.')+'</p>'):'');
  }
  function about(s,m,extra=''){
    const [yes,no]=R.record(s,m,s.school.id);
    return '<div class="about-member">'+member(m)+'<div><h4>'+m.name+'</h4><small>'+m.role+' · '+m.values+'</small><p>“'+m.says+'”</p>'+extra+(yes+no?'<p class="muted">In votes about your school: '+plural(yes,'time')+' for you, '+plural(no,'time')+' against.</p>':'')+'</div></div>';
  }
  function compare(s,view){
    if(!R.latest(s)&&!view.pair)return '<p>The first ranking comes in week '+R.RULES.weeks[0]+'. From then on you can follow here which two schools are closest to the last place, and what the council thinks of them.</p>';
    const t=R.table(s),[a,b]=pair(s,view),x=t.find(q=>q.id===a),y=t.find(q=>q.id===b),l=R.latest(s);if(!x||!y)return '<p>There is nothing to compare yet.</p>';
    const champs=q=>Belt.KEYS.filter(k=>s.fighters[s.titles[k].holder]?.schoolId===q.id).length,elite=q=>q.people.reduce((n,p)=>n+p.list.filter(m=>m.result===1&&m.at>=.8).length,0),good=q=>q.people.filter(p=>p.merit>=R.RULES.good).length;
    const line=(label,v,w,show=v=>v)=>'<span class="'+(v>w?'better':'')+'">'+show(v,x)+'</span><span class="label">'+label+'</span><span class="'+(w>v?'better':'')+'">'+show(w,y)+'</span>';
    const best=[x,y].map(q=>R.finest(q.people)),met=meetings(x,b),won=[met.filter(m=>m.result===1).length,met.filter(m=>m.result===0).length],left=weekOf(s.week)<R.RULES.day,ahead=[x,y].map(q=>R.ahead(s,q.id)),was=[x,y].map(q=>R.years(s,q.id).length);
    const words=(label,v,w)=>'<span class="text">'+v+'</span><span class="label">'+label+'</span><span class="text">'+w+'</span>',win=m=>m?esc(s.fighters[m.id].name)+' beat '+esc(s.fighters[m.foe].name):'None yet';
    const head=q=>'<div class="'+(mine(s,q.id)?'me':'')+'"><button '+to('school',q.id)+'>'+emblem(school(s,q.id),'mid')+'<strong>'+name(s,q.id)+'</strong><small>'+(l?nth(R.place(l,q.id)):'')+(mine(s,q.id)?' · yours':'')+'</small></button></div>';
    const f=l&&R.standing(s,l),others=(l?R.order(l):[]).filter(id=>id!==s.school.id);
    return '<div class="duo">'+head(x)+head(y)+'</div>'+explain(view)+'<div class="compare">'+
      line(merit(view),x.merit,y.merit,pct)+line('Record',x.win/Math.max(1,x.win+x.loss),y.win/Math.max(1,y.win+y.loss),(v,q)=>score(q))+line('Strength of Schedule',Math.round(x.strength*100),Math.round(y.strength*100),(v,q)=>R.opposition(q.strength))+line('Reigning Champions',champs(x),champs(y))+line('Wins over the elite',elite(x),elite(y))+line('Successful Fighters',good(x),good(y))+
      words('Recent form',squares(x),squares(y))+line('<button class="link" '+to('meet',view.meet?'':'1')+' aria-expanded="'+!!view.meet+'">Head-to-Head</button>',won[0],won[1])+'</div>'+
      (view.meet?'<div class="explain">'+(met.length?'<ul class="meets">'+met.map(m=>'<li><small>Week '+weekOf(m.week)+'</small> '+(m.result===.5?esc(s.fighters[m.id].name)+' drew with '+esc(s.fighters[m.foe].name):m.result===1?'<b>'+esc(s.fighters[m.id].name)+'</b> beat '+esc(s.fighters[m.foe].name):'<b>'+esc(s.fighters[m.foe].name)+'</b> beat '+esc(s.fighters[m.id].name))+'</li>').join('')+'</ul>':'<p>Their fighters have not met this season.</p>')+'</div>':'')+
      '<details class="more"><summary>Best wins, matches to come and earlier Cups</summary><div class="compare">'+words('Best win',win(best[0]),win(best[1]))+(left?line('Matches to come',ahead[0].length,ahead[1].length):'')+line('Earlier Cup places',was[0],was[1])+line('Cups won',...[a,b].map(id=>s.cup.past.filter(c=>c[1]===id).length))+'</div></details>'+
      (R.wound(s,a,b)?(d=>'<p class="said"><b>Old wounds</b> In year '+d.year+' the last place went to '+name(s,d.to)+' and not to '+name(s,d.out)+'.</p>')(R.wound(s,a,b)):'')+
      (left?opinions(s,view,a,b,t):'')+
      (others.length&&R.place(l,s.school.id)?'<label class="rank-filter">Compare yours with <select data-race-pair><option value="">'+(f.last===s.school.id||f.out===s.school.id?'the school next to you':'nobody')+'</option>'+others.map(id=>'<option value="'+esc(id)+'"'+(view.pair===id?' selected':'')+'>'+name(s,id)+'</option>').join('')+'</select></label>':'');
  }

  /* ---- The page of a school ---- */
  function chart(s,id){
    const at=s.race.lists.map(l=>[weekOf(l.week),R.place(l,id)]).filter(p=>p[1]),n=R.latest(s)?.rows.length||20;if(at.length<2)return at.length?'<p>'+nth(at[0][1])+' in week '+at[0][0]+'.</p>':'';
    const X=w=>24+(w-10)/8*272,Y=p=>18+(p-1)/(n-1)*74;
    return '<svg class="climb" viewBox="0 0 320 112" role="img" aria-label="Places this season: '+at.map(([w,p])=>nth(p)+' in week '+w).join(', ')+'"><path class="eighth" d="M8 '+Y(8.5)+'H312"/><path d="M'+at.map(([w,p])=>X(w)+' '+Y(p)).join('L')+'"/>'+at.map(([w,p])=>'<rect x="'+(X(w)-3.5)+'" y="'+(Y(p)-3.5)+'" width="7" height="7"/><text x="'+X(w)+'" y="'+(Y(p)-7)+'">'+nth(p)+'</text><text class="week" x="'+X(w)+'" y="110">week '+w+'</text>').join('')+'</svg>';
  }
  function page(s,view){
    const id=view.school,h=school(s,id);if(!h)return '';
    const t=R.table(s),x=t.find(q=>q.id===id),l=R.latest(s),f=l&&R.standing(s,l),mark=tags(s,id,f?.in.includes(id),f?.leaders.has(id)),years=R.years(s,id),won=s.cup.past.filter(c=>c[1]===id).map(c=>c[0]),lost=s.cup.past.filter(c=>c[2]===id).map(c=>c[0]);
    const crew=Object.values(s.fighters).filter(q=>q.status==='active'&&q.schoolId===id).sort((a,b)=>E.overall(b)-E.overall(a)),by=new Map((x?.people||[]).map((p,i)=>[p.id,[p,i]]));
    return '<button class="link back" '+to('school','')+'>← Back</button><div class="crest-head">'+emblem(h,'mid')+'<div><h2>'+esc(h.name)+'</h2><small>'+(mine(s,id)?'Your school · ':'')+esc(h.region)+(l&&R.place(l,id)?' · '+nth(R.place(l,id)):'')+(x?' · '+score(x):'')+'</small>'+(mark.length?'<p class="tags">'+mark.join(' · ')+'</p>':'')+'</div></div>'+
      '<h3>This season</h3>'+(chart(s,id)||'<p class="muted">The first ranking comes in week '+R.RULES.weeks[0]+'.</p>')+
      '<div class="three"><div><small>'+merit(view)+'</small><strong>'+(x?pct(x.merit):'–')+'</strong></div><div><small>Cup places</small><strong>'+years.length+'</strong></div><div><small>Cups won</small><strong>'+won.length+'</strong></div></div>'+explain(view)+
      (years.length?'<p class="fine">In the Cup: '+years.slice(0,8).map(y=>'<span class="nowrap">year '+y.year+(won.includes(y.year)?' <b class="gold">won it</b>':lost.includes(y.year)?' (final)':' ('+nth(y.seed)+' seed)')+'</span>').join(', ')+(years.length>8?' and '+(years.length-8)+' more':'')+'.</p>':'<p class="fine">It has not been in the Cup yet.</p>')+
      '<h3>The fighters</h3><ul class="six crew">'+crew.map(q=>{const [p,i]=by.get(q.id)||[];return '<li>'+face(q)+'<span class="row-main">'+link(q)+'<small><b>'+E.overall(q)+'</b> overall · '+E.CLASSES[q.loadout].name+(p?' · '+score(p):'')+'</small></span><strong class="value">'+(p?Math.round(p.merit*100)+'%':'–')+(p&&i<R.RULES.best?'<small>best six</small>':'')+'</strong></li>';}).join('')+'</ul>'+
      '<div class="booking-actions">'+(mine(s,id)?'':'<button '+to('versus',id)+'>Compare with yours</button><button data-cup-school="'+esc(id)+'">The whole school</button>')+'</div>';
  }

  /* ---- Selection day ---- */
  // Where the day finds your school: 'first', 'region', 'invited', 'saved', 'refused' or 'out'.
  function fate(s){
    const p=s.race.pick,own=s.school.id,l=R.latest(s),f=R.field(s,R.order(l));
    return p.field[0]===own?'first':f.leaders.has(own)?'region':p.last===own?(p.votes?'saved':'invited'):p.field.includes(own)?'invited':p.out===own?'refused':'out';
  }
  const EVE={
    first:s=>['The first seed is called','No school has done better this season. The official turns to you before anybody else.','Step forward'],
    region:s=>['A banner is raised','The best school of '+esc(s.school.region)+' is called by the name of its region.','Raise the banner'],
    invited:s=>['An invitation for your school','The official crosses the sand with a sealed parchment.','Open the invitation'],
    saved:s=>['One place is left','Seven invitations are open. The last one is between '+[s.race.pick.last,s.race.pick.out].sort().map(id=>name(s,id)).join(' and ')+'. The council has voted.','Break the seal'],
    refused:s=>s.race.pick.votes?EVE.saved(s):['One place is left','Your school stands next to the line. The official holds the last invitation.','Break the seal'],
    out:s=>['The eight are called','Your season ends here. Hear who goes on.','Hear the names']
  };
  const tally=p=>[p.votes.replace(/0/g,'').length,p.votes.replace(/1/g,'').length];
  function votes(s,d){
    const why=i=>Array.isArray(d.why)?d.why[i]:R.reason(R.COUNCIL[i],d.why[i])||'heart';
    return '<ul class="votes">'+R.COUNCIL.map((m,i)=>{const id=d.votes[i]==='1'?d.to:d.out;return '<li>'+member(m)+'<span class="row-main"><strong>'+m.name+'</strong><small>'+m.values+'</small><q>'+QUOTE[why(i)](name(s,id))+'</q></span>'+emblem(school(s,id))+'<span class="sr-only">voted for '+name(s,id)+'</span></li>';}).join('')+'</ul>';
  }
  function decree(s,kind){
    const p=s.race.pick,own=s.school.id,l=R.latest(s),seed=p.field.indexOf(own)+1,years=R.years(s,own),n=R.place(l,own),box=(crest,head,text)=>'<div class="decree '+kind+'"><div class="crest">'+crest+'</div><h2>'+head+'</h2>'+text.filter(Boolean).map(x=>'<p>'+x+'</p>').join('')+'</div>',ours=emblem(s.school,'mid'),again=years.length>1?'It is your '+nth(years.length)+' time in the Schools Cup.':'It is the first time your school is in the Schools Cup.';
    if(kind==='first')return box(ours,'First seed of the empire',['Before the whole Colosseum the council names <b>'+esc(s.school.name)+'</b> first of all schools.','Your Season Merit of '+pct(R.merit(l,own))+' is the best of the year. You meet the eighth seed.',again]);
    if(kind==='region')return box('<span class="pole">'+ours+'</span>','Champions of '+esc(s.school.region),['The banner of '+esc(s.school.region)+' goes up with your emblem on it. No other school of the region did better.','You go into the Cup as the '+nth(seed)+' seed. '+again]);
    if(kind==='invited')return box(ours,'You are invited',['The council invites <b>'+esc(s.school.name)+'</b> to the Schools Cup, as the '+nth(seed)+' seed.','You finished '+nth(n)+' of all schools.',again]);
    if(kind==='saved'){const [y,z]=tally(p);return box(ours,'The last place is yours!',['By '+y+' votes to '+z+' the council chooses <b>'+esc(s.school.name)+'</b>.',name(s,p.out)+' goes home, and will not forget it.']);}
    if(kind==='refused'){const [y,z]=p.votes?tally(p):[];return box(emblem(school(s,p.last),'mid'),'The last place goes to '+name(s,p.last),[p.votes?'By '+y+' votes to '+z+'. Your school was the last one left out.':'Your school finished '+nth(n)+', one place short. It was too far behind for the council to step in.',p.votes?'Their fighters and yours will meet again. Next year the crowd will remember this.':'The next ranking is a year away. Nobody was closer than you.']);}
    const x=R.table(s).find(q=>q.id===own),best=x?.people[0];
    return box(ours,'Your season',[n?'You finished '+nth(n)+' of '+l.rows.length+(x?', with '+score(x)+' in '+matches(x.win+x.loss+x.draw)+' against '+R.opposition(x.strength).toLowerCase()+' opponents':'')+'.':'',best?'The best season of your school was '+esc(s.fighters[best.id].name)+'’s, '+score(best)+'.':'',years.length?'Your last Cup was in year '+years[0].year+'.':'The Cup still waits for your school.']);
  }
  const eight=s=>{const p=s.race.pick,f=R.field(s,R.order(R.latest(s)));return '<h3>The eight</h3><ol class="eight">'+p.field.map((id,n)=>'<li class="'+(mine(s,id)?'mine':'')+'"><button '+to('school',id)+'>'+emblem(school(s,id))+'<span>'+(n+1)+'. '+name(s,id)+'<small>'+(f.leaders.has(id)?'Best of '+esc(school(s,id).region):id===p.last?p.votes?'The council’s choice':'The last place':'Invited')+'</small></span></button></li>').join('')+'</ol>';};
  // The whole page on selection day. view.day: null before, 'open' while the seal breaks, 'done' after it.
  function day(s,view){
    const p=s.race.pick,kind=fate(s),stage=view.day||'eve',scene='<div class="day-scene"><canvas id="dayScene" role="img" aria-label="Night in the Colosseum: the five members of the council sit above the sand, and an official holds a scroll"></canvas><p class="stage-sign">Selection Day · year '+P.yearOf(s.week)+'</p></div>';
    if(stage==='eve'){const [head,text,go]=EVE[kind](s);return '<section class="day">'+scene+'<div class="eve"><h2>'+head+'</h2><p>'+text+'</p><button class="primary" '+to('day','open')+'>'+go+'</button></div></section>';}
    const seals=RA?[0,1,2].map(n=>'<img class="wax s'+n+'" src="'+RA.sealURL(n)+'" alt="">').join(''):'',inside=p.field.includes(s.school.id);
    return '<section class="day '+stage+'">'+scene+'<div class="reveal" '+(stage==='open'?to('day','done')+' role="button" tabindex="0" aria-label="Skip to the decision"':'')+'><div class="seal" aria-hidden="true">'+seals+'</div><div class="scrolling">'+decree(s,kind)+'</div></div><div class="after">'+
      '<div class="booking-actions"><button class="primary" '+to('tab','cup')+'>'+(inside?'See whom you meet':'Follow the Cup')+'</button></div>'+
      (p.votes&&(kind==='saved'||kind==='refused')?'<h3>How they voted</h3>'+votes(s,{to:p.last,out:p.out,votes:p.votes,why:p.why}):'')+eight(s)+
      (p.votes&&kind!=='saved'&&kind!=='refused'?'<details class="more"><summary>The last place: '+name(s,p.last)+' over '+name(s,p.out)+', '+tally(p).join('–')+'</summary>'+votes(s,{to:p.last,out:p.out,votes:p.votes,why:p.why})+'</details>':'')+'</div></section>';
  }
  // Earlier votes, for the history on the Cup's page.
  function archive(s,view){
    const own=s.school.id,all=R.disputes(s).filter(d=>!(s.race.pick&&!s.race.pick.seen&&d.year===P.yearOf(s.week))),near=all.filter(d=>d.to===own||d.out===own),rest=all.filter(d=>!near.includes(d)).slice(0,12-Math.min(12,near.length));
    const one=d=>'<details class="more"><summary><span>Year '+d.year+': '+name(s,d.to)+' over '+name(s,d.out)+', '+tally(d).join('–')+(d.to===own||d.out===own?' <b class="gold">yours</b>':'')+'</span></summary>'+votes(s,d)+'</details>';
    return '<details class="ladder"'+(view.open==='votes'?' open':'')+' data-keep="votes"><summary>Disputed last places ('+all.length+')</summary>'+(all.length?[...near,...rest].map(one).join(''):'<p class="muted">The council has not had to vote yet.</p>')+'</details>';
  }
  const council=(s,view)=>'<details class="ladder"'+(view.open==='council'?' open':'')+' data-keep="council"><summary>The council</summary>'+R.COUNCIL.map(m=>about(s,m)).join('')+'</details>';

  /* ---- At the top of the page and elsewhere ---- */
  // Selection day is this week and nobody has looked yet: nothing else may give it away.
  const secret=s=>!!s.race.pick&&!s.race.pick.seen&&weekOf(s.week)===R.RULES.day;
  // Where your school stands in the latest ranking: {head, text}.
  function place(s){
    const l=R.latest(s),f=l&&R.standing(s,l),own=s.school.id,n=l&&R.place(l,own),left=R.weekIn(P.yearOf(s.week),R.RULES.day)-s.week;
    if(!n)return {head:'The road to the Schools Cup',text:'Every match counts until Selection Day in week '+R.RULES.day+'. The first ranking comes in week '+R.RULES.weeks[0]+'.'};
    const day='Selection Day is '+inWeeks(left)+'.',gap=f.next.indexOf(own);
    if(f.leaders.has(own))return {head:'Your school is '+nth(n),text:'You lead '+esc(s.school.region)+', and the best of every region is safe. '+day};
    if(f.in.includes(own))return {head:'Your school is '+nth(n),text:(f.last===own?'You hold the last open place. ':'You would be invited today. ')+day};
    return {head:'Your school is '+nth(n),text:(gap===0?'One place short of the Cup. ':gap<3?gap+1+' places short of the Cup. ':'A good way from the eight. ')+day};
  }
  function note(s){
    if(secret(s))return '<section class="tour-note" aria-label="Schools Cup"><h2>Selection Day</h2><p>The council sits in the Colosseum tonight and names the eight schools of the Cup.</p><button class="primary" data-to="cupView">Go to the Colosseum</button></section>';
    const l=R.latest(s);if(!l||l.week!==s.week||weekOf(s.week)===R.RULES.day)return '';
    const p=place(s);return '<section class="tour-note" aria-label="Schools Cup"><h2>New ranking</h2><p>'+p.head+'. '+p.text+'</p><button class="find" data-to="cupView">See the ranking<span aria-hidden="true">›</span></button></section>';
  }
  return {start,ranking,season,compare,page,day,archive,council,secret,place,note,fate,tags,MERIT,WHY,QUOTE};
});
