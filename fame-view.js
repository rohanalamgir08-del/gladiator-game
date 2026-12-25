/* How the great are remembered, on screen: the courtyard and the making of a statue (School, then Courtyard), the last
   match and the vote in the ceremony that closes a year, and the Hall of Fame under World, then History. The rules are
   in fame.js, the drawings in stone-art.js. The HTML can be built without a browser; game.js wires the buttons. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./titles.js'),require('./tournaments.js'),require('./history.js'),require('./world.js'),require('./marks.js'),require('./fame.js'),null,null,null);
  else root.FameView=factory(root.Arena,root.People,root.Economy,root.Titles,root.Tournaments,root.History,root.World,root.Marks,root.Fame,Art,StoneArt,Emblem); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,B,T,H,W,Marks,F,Art,Stone,Emblem){
  'use strict';
  const {plural}=H,U=2; // Screen dots for one drawn dot.
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const face=(f,cls='')=>'<span class="portrait '+cls+'" data-who="'+esc(f.id)+'"'+(Art?' style="background-image:url('+Art.portraitURL(f)+')"':'')+' aria-hidden="true"></span>';
  const emblem=h=>Emblem?Emblem.html(h):'';
  const link=f=>'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button>';
  const last=f=>esc(f.name.split(' ').at(-1)),coin=n=>n.toLocaleString('en-US')+' dn';
  const total=r=>W.total(r),tile=(k,v)=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>';
  const count=(s,f)=>[B.reigns(s,r=>r.id===f.id).length,T.wins(s,x=>x.id===f.id).length];
  const deeds=(s,f)=>{const [titles,cups]=count(s,f);return '<div class="profile-stats fame-tiles">'+tile('Record',total(f.record))+tile('Titles',titles)+tile('Cups',cups)+'</div>';};
  const years=f=>(f.seasons[0]?.[0]?f.seasons[0][0]+'–':'')+F.left(f);
  const about=f=>'<p class="muted">'+E.CLASSES[f.loadout].name+' · '+years(f)+(Marks.nick(f)?' · '+esc(Marks.nick(f)):'')+'</p>';

  /* ---- The courtyard ----
     view: {open: place looked at, making: null or {id, stone, pose, line}, all: whether everybody is listed,
     cloth: whether the statue looked at has only just been put up, so its cloth falls} */
  const start=()=>({open:0,making:null,all:false}),SPARE=2,LISTED=6;
  const room=s=>Math.max(4,s.fame.statues.length+SPARE);
  const TAKES='A statue takes a whole career that ended in your school, with <strong>'+F.RULES.wins+' wins</strong>, a <strong>championship</strong> or a <strong>tournament win</strong>.';
  // Those still fighting for the school who come closest.
  function onTheWay(s){
    const list=Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===s.school.id&&f.record.win).map(f=>[f,F.earned(s,f)]).sort((a,b)=>b[1]-a[1]||b[0].record.win-a[0].record.win).slice(0,3);
    return list.length?'<div class="panel"><h2>On their way</h2><ul class="on-the-way">'+list.map(([f,done])=>'<li>'+link(f)+'<strong class="'+(done?'win':'')+'">'+(done?'Earned a statue':f.record.win+' of '+F.RULES.wins+' wins')+'</strong><div class="chase" aria-hidden="true"><i style="width:'+(done?100:Math.round(f.record.win/F.RULES.wins*100))+'%"></i></div></li>').join('')+'</ul></div>':'';
  }
  // The school record for whoever went furthest past what was expected of them.
  function surprise(s){
    const x=F.greatestSurprise(s);if(!x)return '';
    const [overall,potential]=x.f.signed;
    return '<div class="panel"><h2>The greatest surprise</h2><ul class="records"><li><span>Joined at '+overall+' overall, with a potential of '+potential+'</span><strong>'+x.f.peak+'</strong><b>'+link(x.f)+(x.f.status==='retired'?' <small>until '+F.left(x.f)+'</small>':' <small>still fighting</small>')+'</b><small>'+plural(x.by,'point')+' better than anybody expected.</small></li></ul></div>';
  }
  function courtyard(s,view){
    if(view.making)return making(s,view.making);
    const {statues}=s.fame,n=room(s),x=statues[view.open],who=F.candidates(s),shown=view.all?who:who.slice(0,LISTED);
    const spots=Array.from({length:n},(_,i)=>{const k=statues[i];return '<button class="spot" data-spot="'+i+'" aria-pressed="'+(i===view.open)+'"'+(Stone?' style="left:'+Stone.at(i)*U+'px"':'')+'>'+(k?esc(s.fighters[k.id].name):'Empty')+'</button>';}).join('');
    return '<div class="yard-scroll" tabindex="0" role="group" aria-label="The courtyard. Scroll sideways to see more."><div class="yard"><canvas aria-hidden="true"></canvas>'+(view.cloth&&Stone?'<i class="cloth" style="left:'+Stone.at(view.open)*U+'px"></i>':'')+spots+'</div></div>'+
      (x?'<div class="panel"><blockquote class="carved">'+esc(x.words)+'</blockquote><h2>'+link(s.fighters[x.id])+'</h2>'+about(s.fighters[x.id])+deeds(s,s.fighters[x.id])+'<p class="muted">'+F.STONES[x.stone].name+', put up in year '+x.year+'.</p></div>':'')+
      '<div class="panel"><div class="section-head"><h2>'+(statues.length?'Who is next?':'Who deserves a statue?')+'</h2><span>Treasury '+coin(Math.floor(s.school.treasury))+'</span></div>'+
      (who.length?'<p>The first statue of a year also pleases your supporters.</p>'+shown.map(f=>{const [t,c]=count(s,f);return '<button class="world-row" data-make="'+esc(f.id)+'">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+years(f)+'</small></span><span class="row-side"><strong>'+total(f.record)+'</strong><small>'+(t?plural(t,'title'):c?plural(c,'tournament'):'record')+'</small></span></button>';}).join('')+(who.length>shown.length?'<button data-all-makers>Show all '+who.length+'</button>':''):
        '<p class="muted">Nobody is waiting for one.</p>')+'<p class="earn">'+TAKES+'</p></div>'+surprise(s)+onTheWay(s);
  }
  const begin=(s,id)=>({id,stone:Object.keys(F.STONES).reverse().find(k=>!F.statueError(s,id,k))||'marble',pose:'guard',line:0});
  function making(s,m){
    const f=s.fighters[m.id],lines=F.words(s,m.id),error=F.statueError(s,m.id,m.stone),{cost}=F.STONES[m.stone],budget=M.nextBudget(s),after=M.nextBudget({...s,school:{...s.school,treasury:s.school.treasury-cost}});
    const pick=(key,k,on,html,off='')=>'<button data-'+key+'="'+k+'" aria-pressed="'+on+'"'+(off?' disabled':'')+'>'+html+'</button>';
    return '<div class="panel"><button data-unmake>← Courtyard</button><h2 class="making-name" tabindex="-1">'+esc(f.name)+'</h2><div class="making"><div class="making-view"><canvas role="img" aria-label="The statue as it will look"></canvas><blockquote class="carved">'+esc(lines[m.line])+'</blockquote></div><div>'+
      '<h3>Made of</h3><div class="choice three">'+Object.entries(F.STONES).map(([k,x])=>{const why=F.statueError(s,m.id,k),grand=why.startsWith('Gold');return pick('stone',k,k===m.stone,'<strong>'+x.name+'</strong><small>'+(grand?'Grand Champions only':coin(x.cost))+'</small>',why);}).join('')+'</div>'+
      '<h3>Pose</h3><div class="choice">'+Object.entries(F.POSES).map(([k,n])=>pick('pose',k,k===m.pose,n)).join('')+'</div>'+
      '<h3>Carved below</h3><div class="choice one">'+lines.map((t,i)=>pick('line',i,i===m.line,esc(t))).join('')+'</div>'+
      (error?'<p class="unmet">'+esc(error)+'</p>':'<p class="muted">The treasury holds '+coin(Math.floor(s.school.treasury))+'. '+(after<budget?'Next year’s budget drops from about '+coin(budget)+' to '+coin(after)+'.':'Next year’s budget stays the same.')+'</p>')+
      '<button class="primary" data-raise'+(error?' disabled':'')+'>Put it up for '+coin(cost)+'</button></div></div></div>';
  }
  function draw(box,s,view){
    const cv=box.querySelector('canvas');
    if(view.making){Stone.model(s.fighters[view.making.id],view.making.stone,view.making.pose).to(cv);return;}
    const n=room(s),w=Stone.width(n)*U,h=Stone.H*U;Stone.yard(n,s.fame.statues.map(x=>({...x,f:s.fighters[x.id]}))).to(cv);
    cv.style.width=w+'px';cv.style.height=h+'px';box.querySelector('.yard').style.width=w+'px';
  }
  // Brings a place into the middle of the screen.
  function look(box,i,smooth){const sc=box.querySelector('.yard-scroll');if(sc)sc.scrollTo({left:Stone.at(i)*U-sc.clientWidth/2,behavior:smooth&&!matchMedia('(prefers-reduced-motion:reduce)').matches?'smooth':'auto'});}

  /* ---- One last match, in the ceremony ---- */
  const WHY={rival:(s,f,x)=>'Old rival. '+esc(f.name.split(' ')[0])+' stands '+total({win:f.met[x.f.id][0],loss:f.met[x.f.id][1],draw:f.met[x.f.id][2]})+' against them.',champion:(s,f,x)=>B.champion(x.key)+'.',heir:()=>'One of your own, with the years still ahead.'};
  const RESULT={win:'Won',loss:'Lost',draw:'Drew'};
  // What a farewell shows below a career: the match that was, or the way to one. picking: id of whoever is being asked about.
  function lastMatch(s,f,picking){
    const done=s.fame?.last[f.id],statue=s.fame&&!F.statueError(s,f.id)?'<button data-statue="'+esc(f.id)+'">Put up a statue</button>':'';
    if(done){const g=s.fighters[done[0]];return '<p class="last-done"><strong class="'+done[1]+'">'+RESULT[done[1]]+' the last match</strong> against '+link(g)+(E.isEarly(done[2])?', round '+done[3]:'')+'. Tickets brought '+coin(done[5])+'.</p>'+statue;}
    if(!F.leaving(s).includes(f))return statue;
    if(picking!==f.id)return '<button class="'+(!picking&&F.leaving(s)[0]===f?'primary':'')+'" data-last="'+esc(f.id)+'">Arrange one last match</button> '+statue;
    const ballot=s.fame.ballot,votes=ballot&&!ballot.white&&ballot.ids.includes(f.id);
    return '<h3>Who should '+last(f)+' face?</h3><p class="muted">For the crowd only. It does not count in the records.</p><div class="last-foes">'+F.foes(s,f).map(x=>{const [won,lost]=F.SWAY[x.why];
      return '<button data-foe="'+esc(x.f.id)+'">'+face(x.f)+'<span><strong>'+esc(x.f.name)+'</strong><small>'+E.CLASSES[x.f.loadout].name+' · '+E.overall(x.f)+' overall</small><span>'+WHY[x.why](s,f,x)+'</span><em>Tickets '+coin(F.tickets(f,x))+(votes?'. A win sways '+plural(won,'school')+(lost?', a loss still '+lost:''):'')+'</em></span></button>';}).join('')+'</div>';
  }
  // The match in a few beats: [pose, pose of the other, how far apart, what is told].
  function beats(s,f,g,[,result,method,round]){
    const a=last(f),b=last(g),n=P.meetings(f,g.id),own=g.schoolId===s.school.id&&g.status==='active',early=E.isEarly(method);
    const tale=n>1?'They have met '+n+' times before. Both know what comes next, and it comes anyway.':own?b+' has watched '+a+' in the yard every morning. Today there is no yard.':'They have hardly met. Everybody wanted to see it once.';
    return [['idle','idle',46,'The gates open. The arena stands for '+esc(f.name)+', who has won '+f.record.win+(f.record.win===1?' match.':' matches.')],['guard','guard',34,tale],['hit','hurt',22,a+' strikes first, the way the old songs have it.'],['hurt','hit',22,b+' answers. '+a+' is slower than before, and everybody can see it.'],['dodge','hit',26,'One more rush, and '+a+' is somewhere else.'],
      result==='draw'?['guard','guard',30,'The last bell. The editor looks at both, and names nobody.']:result==='win'?[early?'win':'palm',early?'down':'rest',28,early?b+' is down in round '+round+'! The arena shakes.':'The last bell. The editor points at '+a+'.']:[early?'down':'rest',early?'win':'palm',28,early?a+' goes down in round '+round+'. '+b+' reaches out a hand.':'The last bell. The editor points at '+b+', who points at '+a+'.'],
      ['palm','rest',30,(result==='win'?'The palm goes to '+a:'The palm goes to '+a+' all the same')+'. Then the wooden sword, and freedom.']];
  }
  // Plays it in box, which is only a picture of what has already been decided. done runs when it is over.
  function play(box,s,f,done){
    const g=s.fighters[s.fame.last[f.id][0]],story=beats(s,f,g,s.fame.last[f.id]),still=matchMedia('(prefers-reduced-motion:reduce)').matches;let at=0,timer=0;
    box.innerHTML='<div class="last-match"><canvas role="img" aria-label="The two fighters in the arena"></canvas><p class="last-names"><span>'+esc(f.name)+'</span><span>'+esc(g.name)+'</span></p><p class="last-line" aria-live="polite"></p><div class="last-acts"><button class="primary" data-beat>Next</button><button data-end>Skip</button></div></div>';
    const cv=box.querySelector('canvas'),W=Math.floor(Math.min(box.clientWidth-6,740)/U),back=Art.arenaBack(W,124,'dusk'),next=box.querySelector('[data-beat]'),skip=box.querySelector('[data-end]');
    cv.style.width=W*U+'px';cv.style.height=124*U+'px';
    const frame=(p,q,t)=>{const gap=p[2]+(q[2]-p[2])*t,pose=i=>t===1?Art.POSE[q[i]]:Art.mix(Art.POSE[p[i]],Art.POSE[q[i]],t);Art.arenaFrame(back,[f,g],[{x:W/2-gap,joints:pose(0)},{x:W/2+gap,joints:pose(1)}]).to(cv);};
    function show(from){
      clearInterval(timer);box.querySelector('.last-line').innerHTML=story[at][3];const p=story[from],q=story[at];let n=0;
      if(still||from===at)frame(p,q,1);else timer=setInterval(()=>{if(!cv.isConnected)return clearInterval(timer);frame(p,q,++n/6);if(n>=6)clearInterval(timer);},60);
      if(at===story.length-1){next.textContent='Continue';skip.hidden=true;}
    }
    next.onclick=()=>{if(at<story.length-1){at++;show(at-1);}else{clearInterval(timer);done();}};
    skip.onclick=()=>{const from=at;at=story.length-1;show(from);next.focus();};
    show(0);next.focus({preventScroll:true});
  }

  /* ---- The vote, in the ceremony ---- */
  // fresh: whether the stones have only just been dropped, so they are seen falling.
  function vote(s,fresh){
    const b=s.fame.ballot,need=F.needed(s),homes=H.homes(s);
    if(!b.white)return '<p>Every school drops one stone for each name: white to let them into the <strong>Hall of Fame</strong>, black to refuse. It takes '+need+' white stones of '+homes.length+'.</p>'+b.ids.map(id=>{
      const f=s.fighters[id],mine=F.lastHome(f)===s.school.id,bonus=b.bonus[id],stone=(white,name)=>'<button data-stone-for="'+esc(id)+'" data-white="'+white+'" aria-pressed="'+(b.mine[id]===white)+'"><i class="pebble '+(white?'white':'black')+'"></i>'+name+'</button>';
      return '<article class="ballot'+(mine?' mine':'')+'">'+face(f)+'<div><h3>'+link(f)+'</h3><p class="muted">'+(mine?'<strong class="win">Yours.</strong> ':'')+E.CLASSES[f.loadout].name+' · '+years(f)+(s.fame.tries[id]?' · named before':'')+'</p>'+deeds(s,f)+(bonus?'<p class="win">The last match won over '+plural(bonus,'school')+'.</p>':'')+'</div><div class="pebbles" role="group" aria-label="Your stone for '+esc(f.name)+'">'+stone(true,'White')+stone(false,'Black')+'</div></article>';
    }).join('');
    let wait=0;
    return '<p>'+need+' white stones are needed.</p>'+b.ids.map(id=>{
      const f=s.fighters[id],white=new Set(b.white[id]),yes=!!F.inHall(s,id),from=wait;wait+=homes.length*.07+.7;
      // The order in which they fall is mixed, so the end stays open.
      const order=homes.map((h,i)=>[h,(i*7+3)%homes.length]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
      return '<article class="count'+(fresh?' falling':'')+'"><div class="count-who">'+face(f)+'<div><h3>'+link(f)+'</h3><p class="count-result" style="--wait:'+(from+homes.length*.07+.2).toFixed(2)+'s"><strong class="'+(yes?'win':'loss')+'">'+white.size+' white.</strong> '+(yes?'Enters the Hall of Fame!':need-white.size===1?'One stone short.':'Not this time.')+'</p></div></div><ul class="stones">'+order.map((h,i)=>'<li title="'+esc(h.name)+'">'+emblem(h)+'<i class="pebble '+(white.has(h.id)?'white':'black')+'" style="--wait:'+(from+i*.07).toFixed(2)+'s"></i><span class="sr-only">'+esc(h.name)+': '+(white.has(h.id)?'white':'black')+'</span></li>').join('')+'</ul></article>';
    }).join('')+(b.ids.some(id=>!F.inHall(s,id))?'<p class="muted">A name can come back until three years after the last match.</p>':'');
  }

  /* ---- The Hall of Fame, under World, then History ---- */
  function hall(s,open){
    const names=s.fame?.names||[],mine=names.filter(n=>F.lastHome(s.fighters[n[0]])===s.school.id).length;
    const n=names.find(x=>x[0]===open)||names[names.length-1],f=n&&s.fighters[n[0]],home=f&&F.lastHome(f),rival=f&&P.rivalries(f)[0];
    return '<p>The greatest of the empire, chosen by the schools as each year ends.'+(mine?' <strong class="win">'+plural(mine,'name')+' from your school.</strong>':'')+'</p>'+
      (names.length?'<div class="slab"><ul>'+names.map(x=>'<li><button data-name="'+esc(x[0])+'" aria-pressed="'+(x===n)+'"><span>'+esc(s.fighters[x[0]].name)+'</span><small>'+x[1]+'</small></button></li>').join('')+'</ul></div>'+
        '<div class="fame-who">'+face(f)+'<div><h3>'+link(f)+'</h3>'+about(f)+(home&&W.school(s,home)?'<p>Last fought for <button class="link" data-school="'+esc(home)+'">'+esc(W.school(s,home).name)+'</button>.</p>':'')+(rival?'<p>Greatest rival: '+link(s.fighters[rival[0]])+', '+total({win:rival[1][0],loss:rival[1][1],draw:rival[1][2]})+' against them.</p>':'')+'<p class="muted">'+n[2]+' of '+n[3]+' white stones.</p></div></div>'+deeds(s,f):
        '<p class="muted">No name has been carved yet.</p>')+
      '<h3>Records of the arena</h3><ul class="records">'+F.records(s).map(r=>'<li><span>'+r.name+'</span><strong>'+r.n+'</strong><b>'+link(s.fighters[r.id])+(r.year?' <small>until '+r.year+'</small>':' <small>still fighting</small>')+'</b>'+(r.chase?'<div class="chase" aria-hidden="true"><i style="width:'+Math.round(r.chase[1]/r.n*100)+'%"></i></div><small>Closest today: '+link(s.fighters[r.chase[0]])+', '+r.chase[1]+'</small>':'')+'</li>').join('')+'</ul>';
  }
  // For a fighter's page.
  function career(s,f){
    const n=s.fame&&F.inHall(s,f.id),x=s.fame?.statues.find(k=>k.id===f.id),done=s.fame?.last[f.id];
    return n||x||done?'<h3>Remembered</h3><ul class="reigns">'+(n?'<li><strong>Hall of Fame</strong><small>Since year '+n[1]+', with '+n[2]+' of '+n[3]+' white stones</small></li>':'')+(x?'<li><strong>A statue in your courtyard</strong><small>'+F.STONES[x.stone].name+', year '+x.year+'</small></li>':'')+(done?'<li><strong>One last match</strong><small>'+RESULT[done[1]]+' against '+esc(s.fighters[done[0]].name)+', year '+done[4]+'</small></li>':'')+'</ul>':'';
  }
  return {start,courtyard,begin,draw,look,lastMatch,beats,play,vote,hall,career};
});
