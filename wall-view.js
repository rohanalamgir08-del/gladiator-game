/* The street wall as a page: a drawn street whose marks are buttons, the newest next to the gate and the older ones
   further along. What it says comes from wall.js. mount(box,...) draws it; meetings(...) is every match two have had. */
const WallView=(function(E,P,W,Ring,Titles,Marks,A,Icon,Follow){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const named=(f,text=f.name)=>'<span data-name="'+esc(f.id)+'">'+esc(text)+'</span>',first=f=>named(f,f.name.split(' ')[0]),many=(n,word)=>n+' '+word+(n===1?'':'s');
  const face=f=>'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const score=m=>m[0]+'–'+m[1]+(m[2]?'–'+m[2]:'');
  const strokes=n=>'<span class="strokes" aria-hidden="true">'+Array.from({length:Math.ceil(n/5)},(_,i)=>{const k=Math.min(5,n-i*5);return '<span class="'+(k===5?'five':'')+'">'+'<i></i>'.repeat(Math.min(4,k))+'</span>';}).join('')+'</span>';
  // One mark: [html, classes, id of the page it opens or null, width in units].
  const SAYS={
    bill:(s,x,f,g)=>['<span>'+(x.over?'':x.week===s.week?'This week':'Week '+P.weekOfYear(x.week))+(x.once&&!x.over?' · Once yours':'')+(x.title?(x.over?'':' · ')+esc(Titles.name(x.title)):'')+'</span>'+(x.number>1?'<span class="big">Meeting '+W.roman(x.number)+'</span>':'')+'<span class="vs">'+A.helmed(f)+A.helmed(g)+'</span>'+named(f)+'<br>against<br>'+named(g)+(x.number>1?'<span class="big">'+score(x.score)+'</span>':'')+(x.over?'<span class="over">'+esc(x.over)+'!</span>':''),'painted bill',118],
    scrawl:(s,x,f,g)=>[esc(x.text)+'<small>'+named(g)+(Marks.nick(g)?' '+esc(Marks.nick(g)):'')+'</small>'+(x.struck?'<b class="answer">no.</b>':''),x.struck?'struck':'',118],
    run:(s,x,f,g)=>[first(f)+' <small>won in a row</small>'+strokes(x.n)+(g?x.broken?'<s>'+named(g)+' '+x.most+'</s><small>nobody ever won more</small>':'<small>'+named(g)+' '+x.most+(x.close?'. '+(x.most-x.n+1)+' more!':'. beat that!')+'</small>':''),'',116],
    wins:(s,x,f,g)=>[x.n+' wins<small>'+(x.broken?'nobody ever won more than '+named(f):named(g)+' won '+x.most+(x.n===x.most?'. one more, '+first(f)+'!':'. '+many(x.most-x.n+1,'more win')+', '+first(f)+'!'))+'</small>',x.broken?'painted':'',112],
    champion:(s,x,f)=>[named(f)+'<br>'+esc(Titles.champion(x.title))+'<span class="crowns">'+Icon.html('crown',25).repeat(Math.min(8,x.n))+'</span><small>'+(x.n>1&&x.n>x.most?x.n+' times. nobody else has more than '+Math.max(1,x.most):x.defenses?'defended '+many(x.defenses,'time'):'come and take it')+'</small>','painted',122],
    vow:(s,x,f,g)=>['I will beat '+first(g)+'.<small>'+named(f)+' swore it</small>','',104],
    hunt:(s,x,f,g)=>[first(f)+', I am coming.<small>'+named(g)+' has sworn it</small>','',104],
    farewell:(s,x,f)=>[face(f)+named(f)+(Marks.nick(f)?'<br>'+esc(Marks.nick(f)):'')+'<br>free, after '+many(f.record.win,'win'),'painted free',104],
    away:(s,x,f)=>[named(f)+'<br>'+esc(x.text)+(x.once?'<small>and once lived behind this gate</small>':''),'painted',122],
    child:(s,x,f,g)=>['that '+named(g)+' raised me. watch.<small>'+named(f)+'</small>','',112],
    idle:(s,x)=>[esc(x.text),'',110]
  };
  const turn=key=>[...key].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,7);
  const U=2,GATE=112,ROOF=24,GAP=16; // Screen dots for a unit, and where the free plaster begins.

  function street(w,h){
    const {Px,C,box,veil,arch,fbm,hash}=A.kit,p=new Px(w,h),floor=h-26,dado=floor-34;
    for(let y=0;y<dado;y++)for(let x=0;x<w;x++){const n=fbm(x*.03,y*.04,7);p.set(x,y,hash(x,y,3)>.965?C.wall1:n>.66?C.wall3:n<.3?C.wall1:C.wall2);}
    // Where the plaster has come off, the bricks show.
    for(let k=0;k*210<w;k++){const a=k*210+92+hash(k,1,5)*90,b=dado-8,r=12+hash(k,2,5)*7;for(let y=-Math.ceil(r);y<=r;y++)for(let x=-Math.ceil(r*1.6);x<=r*1.6;x++){const X=Math.round(a+x),Y=Math.round(b+y);if(Y>=dado||X>=w||Math.hypot(x/1.6,y)+fbm(X*.16,Y*.16,5)*13>r+3)continue;p.set(X,Y,Y%5===0||(X+(Math.floor(Y/5)%2)*5)%10===0?C.wall0:hash(X>>3,Y>>2,8)>.5?C.roof2:C.roof1);}}
    // Roof tiles along the top, and their shadow.
    for(let y=0;y<13;y++)for(let x=0;x<w;x++)p.set(x,y,y>10?C.roof0:x%9<2?C.roof0:x%9<5?C.roof3:C.roof2);
    veil(p,0,13,w,7,.3);
    box(p,0,dado,w,floor-dado,C.dado1);box(p,0,dado,w,2,C.gold);box(p,0,dado+4,w,1,C.dado0);box(p,0,floor-6,w,6,C.dado0);
    for(let y=dado+6;y<floor-6;y++)for(let x=0;x<w;x++)if(fbm(x*.05,y*.08,9)>.68)p.set(x,y,C.dado0);
    // The gate of the school.
    arch(p,26,floor-112,58,112,C.dark2,C.gold);for(let x=30;x<82;x+=8)box(p,x,floor-100+Math.abs(x-55)*.5,2,100,C.dark);
    for(const x of[14,90]){box(p,x-3,floor-120,8,120,C.wall1);box(p,x-3,floor-120,2,120,C.wall3);box(p,x-5,floor-124,12,5,C.wall3);box(p,x-5,floor-4,12,4,C.stone1);}
    // The street itself, in worn paving.
    for(let y=floor;y<h;y++)for(let x=0;x<w;x++){const row=Math.floor((y-floor)/9),e=(y-floor)%9===0||(x+row*13)%29===0;p.set(x,y,e?C.stone0:hash(Math.floor((x+row*13)/29),row,2)>.5?C.stone1:C.stone2);}
    veil(p,0,floor,w,4,.35);
    return {p,dado};
  }
  /* on: {profile(id), meetings(fighterId, otherId)}. Marks fill columns from the gate on, the newest first. */
  function mount(box,s,on){
    const list=W.news(s),host=W.gate(s);
    box.innerHTML='<div class="street" tabindex="0" role="group" aria-label="The street wall. Scroll sideways for older news."><div class="street-in"><canvas aria-hidden="true"></canvas></div></div>';
    const view=box.firstChild,inner=view.firstChild,h=Math.ceil(view.clientHeight/U);if(!h)return;
    const dado=h-60,room=(dado-ROOF)*U;let x=GATE*U,y=0,wide=0;
    const put=(html,cls,act,w)=>{const b=document.createElement(act?'button':'div');b.className='mark '+cls;b.innerHTML=html;b.style.width=w*U+'px';if(act)b.onclick=act;inner.append(b);return b;};
    if(host){const b=put('Home of '+first(host)+'<br>'+esc(Marks.nick(host)),'painted gate-name',()=>on.profile(host.id),84);b.style.left=13*U+'px';b.style.top=Math.max(ROOF*U-8,(h-26-128)*U-b.offsetHeight)+'px';}
    for(const m of list){
      const f=s.fighters[m.fighterId],g=s.fighters[m.otherId||m.holder],[html,cls,w]=SAYS[m.kind](s,m,f,g),age=s.week-m.week;
      const b=put(html,cls+(age>P.YEAR_WEEKS/2?' old':age<=0&&m.kind!=='idle'?' fresh':''),f&&(m.kind==='bill'||m.kind==='scrawl'?()=>on.meetings(f.id,g.id):()=>on.profile(f.id)),w),seed=turn(m.key);
      if(m.kind!=='bill'&&m.kind!=='farewell')b.style.setProperty('--r',(Math.abs(seed)%7-3)*.7+'deg');
      const tall=b.offsetHeight;if(y&&y+tall>room){x+=wide+GAP;y=wide=0;}
      b.style.left=x+'px';b.style.top=ROOF*U+y+'px';y+=tall+GAP;wide=Math.max(wide,w*U);
    }
    const all=Math.max(Math.ceil(view.clientWidth/U),Math.ceil((x+wide+24)/U)),cv=inner.firstChild;
    street(all,h).p.to(cv);cv.style.width=all*U+'px';cv.style.height=h*U+'px';inner.style.width=all*U+'px';
    // On a phone the gate would fill the page, so the news comes first.
    if(view.clientWidth<700)view.scrollLeft=(GATE-14)*U;
  }
  // Every match two fighters have had, newest first.
  function meetings(s,f,g){
    const all=W.meetings(s,f,g).reverse(),next=s.bookings.find(b=>b.status==='booked'&&b.fighterId===f.id&&b.opponentId===g.id),n=P.meetings(f,g.id),who=x=>'<button class="link" data-profile="'+esc(x.id)+'">'+face(x)+esc(x.name)+'</button>'+(Marks.nick(x)?'<small>'+esc(Marks.nick(x))+'</small>':'');
    const level=m=>m.circuit!==null&&Ring.LEVELS[m.circuit]?' · '+Ring.LEVELS[m.circuit].name:'';
    return '<button type="button" class="panel-close" aria-label="Close">X</button><h2>'+(n?many(n,'meeting'):'Their first meeting')+'</h2><div class="sides"><div>'+who(f)+'</div><strong class="duel">'+score(f.met[g.id]||[0,0,0])+'</strong><div>'+who(g)+'</div></div>'+(P.grudge(f,g.id)?'<p class="heat">'+P.GRUDGES[P.grudge(f,g.id)]+'</p>':'')+
      (next?next.week===s.week?'<button class="primary" data-match="'+next.id+'">Go to the match</button>':'<p>They meet '+(next.week===s.week+1?'next week':'in week '+next.week)+'.</p>':'')+
      (all.length?'<ol class="encounters">'+all.map(m=>'<li class="'+(m.won===null?'':m.won?'win':'loss')+'"><b>'+W.roman(m.number)+'</b><span>'+(m.won===null?'A draw':first(m.won?f:g)+' won')+'<small>Year '+P.yearOf(m.week)+', week '+P.weekOfYear(m.week)+level(m)+(m.method&&m.won!==null?' · '+E.METHODS[m.method]+(E.isEarly(m.method)&&m.round?', round '+m.round:''):'')+'</small></span></li>').join('')+'</ol>'+(all.length<n?'<p class="muted">Nobody wrote down the ones before that.</p>':''):n?'<p class="muted">Nobody wrote down how these ended.</p>':'');
  }
  // The news of the week in one line, for the school's page.
  function teaser(s){
    const x=W.headline(s);if(!x)return '';
    const f=s.fighters[x.fighterId],g=s.fighters[x.otherId||x.holder];
    const text=x.kind==='bill'?(x.number>1?'Meeting '+W.roman(x.number)+': ':'')+first(f)+' against '+first(g)+(x.week===s.week?', this week':', week '+P.weekOfYear(x.week)):x.kind==='scrawl'?esc(x.text)+'<small>'+esc(g.name)+'</small>':x.broken?first(f)+': '+x.n+(x.kind==='run'?' in a row. Nobody ever won more.':' wins. Nobody ever won more.'):first(f)+': '+x.n+(x.kind==='run'?' in a row. The record is ':' wins. The record is ')+x.most+'.';
    return '<h3>On the street wall</h3><button class="on-wall" data-to="wallView">'+text+'</button>';
  }
  // What a rival makes of a match that has just ended, or ''.
  function reply(s,f,g,outcome){
    return outcome!=='draw'&&(P.grudge(f,g.id)>=W.RULES.heat||Follow.former(s,g))?'<p class="on-wall">'+esc(W.word(s,g,outcome==='win'?'lost':'won',f))+'<small>'+esc(g.name)+', on the wall outside your school</small></p>':'';
  }
  return {mount,meetings,teaser,reply};
})(Arena,People,Wall,Circuits,Titles,Marks,Art,IconArt,Follow);
