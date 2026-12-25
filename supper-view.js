/* The school's table, seen from above: everybody in their seat, a line across the wood for each friendship and quarrel,
   what they say tonight, and the cup the player can share. The rules and the words are in supper.js.
   Builds HTML and draws the table; game.js wires the buttons. */
const SupperView=(function(E,P,S,Temper,Mood,Info,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const first=f=>esc(f.name.split(' ')[0]),signed=n=>(n>0?'+':'−')+Math.abs(n);
  const face=f=>'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f,2)+')" aria-hidden="true"></span>';
  const U=2; // Screen dots for one drawn dot.

  /* ---- The panel beside it ---- */
  const feeling=(f,n,reason)=>signed(Mood.effect(f,n*Temper.feels(f,reason)));
  function side(s,pick){
    const about=S.topic(s),lines=S.voices(s,about),f=s.fighters[pick],text=lines[pick],row=S.feuds(s,f)[0],near=S.friends(s,f),night=S.isNight(s),wait=S.nextNight(s)-s.week;
    const link=x=>'<button class="link" data-seat="'+esc(x.id)+'">'+esc(x.name)+'</button>';
    const tie=(t,word)=>'<li class="'+(word==='Friend'?'friends':'feud')+'"><small>'+word+'</small>'+link(t.f)+'<small>'+esc(S.reason(s,S.tie(s,f,t.f)))+'</small></li>';
    return '<h2>'+esc(about.text)+'</h2><figure class="said"><blockquote>'+esc(text)+'</blockquote><figcaption><button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button> '+Info.about('temper:'+Temper.of(f)).name+'</figcaption></figure>'+
      (near.length||row?'<ul class="table-ties">'+near.map(t=>tie(t,'Friend')).join('')+(row?tie(row,'Quarrel'):'')+'</ul>':'')+
      (S.canShare(s)?'<button class="primary" data-cup="'+esc(f.id)+'">Share a cup with '+first(f)+'<small>Morale '+feeling(f,S.RULES.cup,'cup')+'</small></button>'+
        (row?'<button data-peace="'+esc(f.id)+'">Make '+first(f)+' and '+first(row.f)+' drink together<small>Ends the quarrel. Morale '+feeling(f,S.RULES.peace,'peace')+' and '+feeling(row.f,S.RULES.peace,'peace')+'</small></button>':'')+
        '<p class="muted">One cup tonight. Tap a face to hear them first.</p>'
       :'<p class="muted">'+(night?'You have shared tonight’s cup. ':'')+'The next supper is '+(night?'in '+S.RULES.every+' weeks':wait===1?'next week':'in '+wait+' weeks')+'.</p>');
  }

  /* ---- The table ---- */
  function wood(w,h,half,top,tall,at){
    const {Px,C,RAMP,box,veil,fbm,hash}=A.kit,L=RAMP.leather,p=new Px(w,h);
    // A floor of worn tiles, darker towards the walls.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const r=Math.floor(y/14),e=y%14===0||(x+(r%2)*14)%28===0;p.set(x,y,e?C.dark:C.dark2);if(!e&&hash(Math.floor((x+(r%2)*14)/28),r,3)<.4)p.set(x,y,C.dark,.35);}
    // Lamplight on it.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=Math.hypot((x-w/2)/(w*.55),(y-h/2)/(h*.6));if(d<1)p.set(x,y,RAMP.gold[2],(1-d)*.16);}
    const x0=6,x1=w-6;veil(p,x0+2,top+tall,x1-x0-2,6,.5,C.dark);
    // Four long planks with their grain.
    for(let y=0;y<tall;y++)for(let x=x0;x<x1;x++){const plank=Math.floor(y/(tall/4)),edge=y===0||Math.floor((y-1)/(tall/4))!==plank,n=fbm(x*.02+plank*9,y*.35,4);p.set(x,top+y,edge?L[1]:n>.62?L[2]:n<.36?L[4]:L[3]);}
    box(p,x0,top,x1-x0,2,L[4]);box(p,x0,top+tall-5,x1-x0,5,L[2]);box(p,x0,top+tall-1,x1-x0,1,L[0]);
    for(const x of [x0+4,x1-6])for(let i=0;i<4;i++)box(p,x,top+4+i*(tall/4),2,2,L[0]);
    const disc=(x,y,r,c)=>{for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r+1)p.set(Math.round(x+i),Math.round(y+j),c);};
    const plate=(x,y,seed)=>{disc(x+1,y+1,6,L[1]);disc(x,y,6,C.stone1);disc(x,y,5,C.stone2);disc(x,y,3,RAMP.red[1]);for(let i=0;i<5;i++)p.set(Math.round(x-2+hash(seed,i,1)*4),Math.round(y-2+hash(seed,i,2)*4),RAMP.gold[3]);};
    const cup=(x,y)=>{disc(x+1,y+1,3,L[1]);disc(x,y,3,RAMP.bronze[3]);disc(x,y,2,RAMP.red[1]);p.set(Math.round(x)-1,Math.round(y)-1,RAMP.red[3]);};
    for(const {x,far,gone} of at){const y=far?top+12:top+tall-16;if(gone)continue;plate(x,y,x);cup(x+12,y+(far?2:-2));}
    // Bread, a jug and the lamps run down the middle.
    const mid=top+tall/2-1,loaf=x=>{for(let j=-4;j<=4;j++)for(let i=-8;i<=8;i++)if((i/8)**2+(j/4)**2<=1)p.set(Math.round(x+i),Math.round(mid+j),j<-1?RAMP.gold[3]:j>2?RAMP.gold[1]:RAMP.gold[2]);for(const i of [-4,0,4])box(p,x+i,mid-2,1,3,RAMP.gold[1]);};
    const lamp=x=>{for(let j=-16;j<=16;j++)for(let i=-16;i<=16;i++){const d=Math.hypot(i,j)/16;if(d<1)p.set(Math.round(x+i),Math.round(mid+j),RAMP.gold[4],(1-d)*.34);}disc(x,mid,3,RAMP.bronze[2]);box(p,x-1,mid-1,2,2,C.white);box(p,x,mid-3,1,2,C.gold);};
    for(let i=0;i<half;i++){const x=(i+.5)*w/half;if(i%2)loaf(x-w/half*.28);if(i<half-1)(i%2?loaf:lamp)(x+w/half/2);}
    return p;
  }
  // The lines: friends in gold, quarrels in broken red. They run over the wood, also between two on the same side.
  function ropes(s,spots,w,h,top,tall){
    const line=[];
    const draw=(a,b,cls)=>{const p=spots[a],q=spots[b];if(!p||!q)return;const y=x=>x.far?top:top+tall,m=(p.x+q.x)/2,dip=p.far===q.far?(p.far?1:-1)*tall*(Math.abs(p.i-q.i)>1?.95:.62):0;line.push('<path class="'+cls+'" d="M'+p.x+' '+y(p)+'Q'+m+' '+((y(p)+y(q))/2+dip)+' '+q.x+' '+y(q)+'"/>');};
    for(const id of Object.keys(spots)){const f=s.fighters[id];for(const t of S.friends(s,f))if(id<t.f.id)draw(id,t.f.id,'friends');for(const t of S.feuds(s,f))if(id<t.f.id)draw(id,t.f.id,'feud');}
    for(const x of S.vacant(s))for(const id of x.friends)draw(x.f.id,id,'lost');
    return '<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+line.join('')+'</svg>';
  }
  /* view: {pick} is whose face was tapped. */
  function mount(box,s,view){
    const {ids,half}=S.seats(s),gone=new Set(S.vacant(s).map(x=>x.f.id)),lines=S.voices(s);
    if(!lines[view.pick])view.pick=S.opener(s)?.id;
    if(!view.pick){box.innerHTML='<p>Nobody eats here yet.</p>';return;}
    box.innerHTML='<div class="table-board"></div><div class="table-side panel">'+side(s,view.pick)+'</div>';
    const board=box.firstChild,w=board.clientWidth;if(!w)return;
    const pw=Math.min(144,Math.floor(w/half*.86/8)*8),ph=pw*7/6,name=26,tall=Math.max(92,Math.min(150,w*.2)),top=ph+name+16,h=2*top+tall;
    const spots={};ids.forEach((id,i)=>{if(id)spots[id]={x:(i%half+.5)*w/half,far:i<half,i:i%half};});
    const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
    wood(Math.ceil(w/U),Math.ceil(h/U),half,Math.round(top/U),Math.round(tall/U),ids.map((id,i)=>({x:(i%half+.5)*w/half/U,far:i<half,gone:!id||gone.has(id)}))).to(canvas);
    board.style.height=h+'px';board.style.setProperty('--pw',pw+'px');board.style.setProperty('--ph',ph+'px');
    board.innerHTML=ropes(s,spots,w,h,top,tall)+ids.map((id,i)=>{
      if(!id)return '';
      const f=s.fighters[id],at='style="left:'+spots[id].x+'px;top:'+(i<half?8:top+tall+8)+'px"';
      if(gone.has(id))return '<span class="seat empty" '+at+'><i></i><span>'+first(f)+'</span></span>';
      return '<button class="seat" data-seat="'+esc(id)+'" aria-pressed="'+(id===view.pick)+'" '+at+'>'+face(f)+'<span>'+first(f)+'</span></button>';
    }).join('');
    board.prepend(canvas);
  }

  /* ---- Elsewhere ---- */
  // On somebody's page: whom they sit with.
  function ties(s,f){
    if(f.schoolId!==s.school.id||f.status!=='active')return '';
    const list=[...S.friends(s,f).map(t=>[t,'Friend']),...S.feuds(s,f).map(t=>[t,'Quarrel'])];if(!list.length)return '';
    return '<section class="table-line"><h3>At the table</h3>'+list.map(([t,word])=>'<button class="voice" data-profile="'+esc(t.f.id)+'">'+face(t.f)+'<span><strong class="'+(word==='Friend'?'friends':'feud')+'">'+word+'</strong> '+esc(t.f.name)+'<small>'+esc(S.reason(s,S.tie(s,f,t.f)))+'</small></span></button>').join('')+'</section>';
  }
  // Before the player lets somebody go.
  function warning(s,f){
    const near=S.cost(s,f);
    return near.length?' <strong class="loss">'+near.map(x=>first(x.f)).join(' and ')+' would lose a friend.</strong> Morale '+near.map(x=>signed(x.morale)).join(' and ')+'.':'';
  }
  // The night of a supper, on the school's page.
  const invite=s=>S.canShare(s)?'<button class="supper-call" data-to="tableView"><strong>The school eats together tonight</strong><small>'+esc(S.topic(s).text)+'</small></button>':'';
  return {mount,ties,warning,invite};
})(Arena,People,Supper,Temper,Morale,InfoView,Art);
