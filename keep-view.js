/* The room of one of the player's fighters, with the shelf that holds what they remember. The memories are in
   keepsakes.js. Draws the room from the tools in art.js and builds HTML; wire connects the things on the shelf. */
const KeepView=(function(K,P,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {Px,C,RAMP,box,veil,fbm,hash,hex,figure,BAYER}=A.kit,L=RAMP.leather,M=RAMP;
  const WIDE=210,HIGH=112,BOARD=38,SLOT=i=>74+i*24; // The shelf hangs at BOARD, and thing i stands around SLOT(i).
  const SIT={hd:[0,-47],ch:[-2,-34],hp:[-4,-18],kf:[8,-18],ff:[9,0],kb:[6,-17],fb:[4,0],ew:[2,-26],hw:[10,-22],wa:0,es:[3,-27],hs:[11,-24]};
  const LOW={...SIT,hd:[6,-41],ch:[1,-31],ew:[5,-23],hw:[13,-19],es:[6,-24],hs:[14,-20]};

  /* ---- The things. x is the middle and y the top of the board; some hang below it. ---- */
  const dots=(p,c,...at)=>{for(const [x,y] of at)p.set(x,y,c);};
  const cord=(p,x,y)=>{for(let i=0;i<24;i++)box(p,x+Math.round(Math.sin(i*.5)*1.4),y+3+i,2,1,M.cream[i%5?4:2]);};
  const THING={
    token(p,x,y){p.ell(x,y-6,6,6,M.bronze,{});box(p,x-1,y-9,2,6,L[1]);box(p,x-3,y-7,6,2,L[1]);},
    lamp(p,x,y){p.ell(x,y-4,7,3.6,M.leather,{});p.cap(x+6,y-6,x+9,y-8,1.4,1,M.leather);box(p,x-1,y-9,3,2,L[1]);dots(p,C.dark,[x+9,y-10],[x+10,y-12],[x+9,y-14]);},
    leaf(p,x,y){p.cap(x-6,y-1,x+6,y-11,.8,.6,M.leather);for(let i=0;i<4;i++){const u=x-4+i*3,v=y-3-i*2.5;p.ell(u-2,v-2.5,2.6,1.5,M.gold,{rot:-1});p.ell(u+2.4,v+1,2.6,1.5,M.gold,{rot:.2});}},
    laurel(p,x,y){box(p,x-8,y-13,16,13,M.cream[3]);box(p,x-8,y-13,16,1,M.cream[5]);box(p,x+6,y-12,2,12,M.cream[2]);box(p,x-1,y-13,3,13,M.red[3]);box(p,x-8,y-8,16,2,M.red[3]);p.cap(x-3,y-15,x+4,y-14,.8,.6,M.gold);},
    bandage(p,x,y){p.ell(x-1,y-5,7,5,M.cream,{});p.ell(x,y-5,2.4,2,M.leather,{});box(p,x+4,y-3,7,3,M.cream[4]);dots(p,M.red[3],[x-5,y-6],[x-4,y-6],[x-5,y-5]);},
    cushion(p,x,y){p.ell(x,y-5,9,5,M.red,{});for(const d of [-8,8])p.ell(x+d,y-4,1.6,1.6,M.gold,{});p.ell(x,y-6,1.4,1,M.gold,{line:0});},
    string(p,x,y){cord(p,x,y);},
    knots(p,x,y){cord(p,x,y);for(let i=0;i<6;i++)p.ell(x+1+Math.sin((i*4+1)*.5)*1.4,y+6+i*4,2.4,1.9,M.leather,{});},
    buckle(p,x,y){p.ell(x,y-6,7,6,M.iron,{});p.ell(x,y-6,4,3,M.leather,{});p.cap(x-5,y-7,x+4,y-4,1,1,M.gold);},
    shell(p,x,y){p.poly([[x-8,y-6],[x-5,y-12],[x,y-14],[x+5,y-12],[x+8,y-6],[x+2,y],[x-2,y]],M.cream,{t:u=>.75-Math.abs(u-x)*.03});for(const d of [-5,-2,2,5])p.cap(x,y-2,x+d,y-11,.4,.4,M.red,{line:0});},
    ribbon(p,x,y){p.poly([[x-7,y+2],[x+7,y+2],[x+5,y+26],[x,y+20],[x-6,y+27]],M.blue,{t:u=>u<x?.75:.5});box(p,x-6,y+8,12,2,M.gold[4]);},
    flower(p,x,y){p.cap(x+1,y-1,x-1,y-11,.7,.7,M.leather);p.ell(x+4,y-5,2.6,1.3,M.leather,{rot:-.5});for(let i=0;i<5;i++)p.ell(x-1+Math.cos(i*1.26)*3.4,y-13+Math.sin(i*1.26)*3,2.2,2,M.purple,{amb:.2});p.ell(x-1,y-13,1.6,1.6,M.gold,{});},
    blade(p,x,y){p.poly([[x-3,y],[x-3,y-14],[x,y-19],[x+3,y-15],[x+3,y]],M.iron,{t:u=>u<x?.85:.5});dots(p,C.dark,[x-1,y-1],[x+1,y-2],[x,y-1]);},
    hilt(p,x,y){p.cap(x-7,y-3,x+2,y-3,1.8,1.8,M.leather);p.ell(x-8,y-3,2.6,2.6,M.gold,{});box(p,x+3,y-8,3,8,M.gold[3]);p.poly([[x+6,y-5],[x+10,y-4],[x+8,y-2],[x+6,y-1]],M.iron,{t:.7});},
    sword(p,x,y){p.cap(x,y+4,x,y+25,2,1.4,M.wood);box(p,x-5,y+8,11,2,L[4]);p.ell(x,y+3,2,2,M.wood,{});},
    helmet(p,x,y){p.ell(x,y-7,7,7,M.bronze,{});p.ell(x,y-4,9,2.2,M.bronze,{});p.cap(x-5,y-14,x+5,y-14,2.2,2.2,M.red);box(p,x-4,y-6,3,2,M.hair1[0]);box(p,x+2,y-6,3,2,M.hair1[0]);},
    rudis(p,x,y){p.cap(x,y+4,x,y+25,2,1.4,M.wood);box(p,x-6,y+8,13,2,M.gold[4]);box(p,x-1,y+16,3,2,M.red[3]);box(p,x-1,y+19,3,1,M.gold[4]);p.ell(x,y+3,2.4,2.4,M.gold,{});},
    cup(p,x,y){p.poly([[x-5,y-11],[x+5,y-11],[x+3,y],[x-3,y]],M.bronze,{t:u=>u<x?.8:.45});box(p,x-4,y-11,8,2,L[0]);},
    cane(p,x,y){p.cap(x+3,y+5,x+1,y+27,1.4,1.2,M.wood);p.cap(x+3,y+4,x-4,y+3,1.4,1.4,M.wood);p.cap(x-4,y+3,x-5,y+7,1.3,1,M.wood);},
    pot(p,x,y){p.ell(x,y-5,7,5.4,M.teal,{});box(p,x-4,y-12,9,3,M.cream[4]);box(p,x-3,y-13,7,1,L[2]);},
    coin(p,x,y){p.ell(x,y-6,6,6,M.gold,{});box(p,x-1,y-9,3,6,M.gold[1]);},
    purse(p,x,y){p.ell(x,y-3,8,3.4,M.leather,{});p.poly([[x-3,y-5],[x+3,y-5],[x+6,y-11],[x-5,y-10]],M.leather,{t:.6});box(p,x-3,y-7,7,2,M.red[3]);},
    tablet(p,x,y){box(p,x-8,y-16,16,16,L[1]);box(p,x-7,y-15,14,14,M.bronze[3]);for(const [j,w] of [[3,10],[6,8],[9,10]])box(p,x-5,y-15+j,w,1,L[0]);},
    shards(p,x,y){THING.tablet(p,x,y);for(let i=0;i<16;i++)box(p,x+Math.round(Math.sin(i*1.3)*2),y-16+i,2,1,C.dark);box(p,x+2,y-16,6,5,[96,54,40]);},
    scroll(p,x,y){p.poly([[x-7,y],[x-7,y-15],[x+7,y-15],[x+7,y-4],[x+3,y-7],[x+1,y-2],[x-3,y-5]],M.cream,{t:.75});box(p,x-8,y-16,16,2,L[3]);for(const j of [5,8])box(p,x-4,y-16+j,8,1,L[2]);}
  };
  const HANGS=['string','knots','ribbon','sword','rudis','cane'];

  /* ---- The room at night ---- */
  function room(s,f,list){
    const p=new Px(WIDE,HIGH),wall=['#8a5c36','#9a6a3f','#ab7a4b'].map(hex),floor=HIGH-5;
    for(let y=0;y<HIGH;y++)for(let x=0;x<WIDE;x++)p.set(x,y,wall[Math.min(2,Math.floor(fbm(x*.05,y*.05,3)*3.2))]);
    box(p,0,HIGH-24,WIDE,1,C.gold);veil(p,0,HIGH-23,WIDE,17,.35,C.dark);veil(p,0,0,WIDE,4,.4,C.dark);
    for(let i=0;i<WIDE;i++)for(let j=0;j<6;j++)p.set(i,HIGH-6+j,j===0?L[4]:i%23===0?L[0]:L[2+(hash(Math.floor(i/23),j,5)>.6?1:0)]);
    box(p,14,12,24,28,L[1]);box(p,16,14,20,24,hex('#1b2148'));for(let i=0;i<6;i++)p.set(17+Math.floor(hash(i,2,2)*18),15+Math.floor(hash(i,1,5)*22),C.cloud2);box(p,25,14,1,24,L[2]);box(p,12,40,28,2,L[4]);
    const end=SLOT(K.RULES.most-1)+14;box(p,60,BOARD,end-60,3,L[4]);box(p,60,BOARD+3,end-60,1,L[0]);box(p,64,BOARD+4,2,4,L[1]);box(p,end-6,BOARD+4,2,4,L[1]);
    list.forEach((m,i)=>THING[m.thing](p,SLOT(i),BOARD));
    const cloth=M[A.features(f).cloth],low=K.sum(s,f)<0;
    box(p,7,floor-7,3,7,L[1]);box(p,54,floor-7,3,7,L[1]);box(p,4,floor-10,56,4,L[3]);box(p,5,floor-16,54,6,M.cream[4]);box(p,20,floor-16,39,7,cloth[2]);box(p,20,floor-16,39,1,cloth[4]);box(p,4,floor-25,4,25,L[2]);box(p,4,floor-25,4,2,L[4]);
    if(f.schoolId===s.school.id&&f.status==='active')figure(p,{...A.features(f),cls:'Home'},36,floor,1,low?LOW:SIT);
    const lamp=[96,82];box(p,86,floor-14,20,14,L[2]);box(p,84,floor-16,24,2,L[4]);box(p,lamp[0]-2,floor-20,5,4,M.bronze[3]);box(p,lamp[0]-1,floor-23,3,3,C.gold);p.set(lamp[0],floor-22,C.white);
    const am=[.4,.4,.68],warm=[1.06,.92,.7];
    for(let y=0;y<HIGH;y++)for(let x=0;x<WIDE;x++){
      const i=(y*WIDE+x)*4,q=Math.hypot(x-lamp[0]-10,(y-lamp[1]+22)*1.2)/170,l=Math.max(0,Math.min(1,Math.round(((1-q)*1.5+BAYER[(y&3)*4+(x&3)]*.14)*6)/6));
      for(let c=0;c<3;c++)p.d[i+c]*=am[c]+(warm[c]-am[c])*l;
    }
    return p;
  }
  const drawn=new Map();
  function url(s,f,list){
    const key=[f.id,f.schoolId===s.school.id&&f.status==='active',K.sum(s,f)<0,f.marks.length,f.age,...list.map(m=>m.thing)].join();
    if(!drawn.has(key)){if(drawn.size>20)drawn.clear();drawn.set(key,room(s,f,list).to(document.createElement('canvas')).toDataURL());}
    return drawn.get(key);
  }
  // One thing alone, for the report of a match.
  function small(m){
    const key='one '+m.thing;
    if(!drawn.has(key)){const p=new Px(32,32);THING[m.thing](p,16,HANGS.includes(m.thing)?1:26);drawn.set(key,p.to(document.createElement('canvas')).toDataURL());}
    return '<span class="keep-icon" style="background-image:url('+drawn.get(key)+')" aria-hidden="true"></span>';
  }

  /* ---- In words ---- */
  const year=m=>'year '+P.yearOf(m.week);
  const line=(f,m)=>'<strong>'+m.name+'</strong><small>'+esc(m.because)+' '+year(m)[0].toUpperCase()+year(m).slice(1)+'.</small><q>'+esc(m.says)+'</q>'+(m.turned?'<small class="win">They saw it differently at first.</small>':'');
  const percent=(s,f)=>Math.round((K.wage(s,f)-1)*100);
  // What the shelf comes to when the contract ends.
  function sway(s,f){
    const n=percent(s,f);
    return n<0?'<span class="win">They like it here, and ask '+-n+'% less to stay.</span>':n>0?'<span class="loss">They have not forgotten, and ask '+n+'% more to stay.</span>':'It balances out, and does not change what they ask for.';
  }
  // The shelf on a fighter's page: the player's own, and whoever once lived here.
  function shelf(s,f){
    const own=f.schoolId===s.school.id&&f.status==='active',list=K.shelf(s,f);
    if(!own&&!list.length)return '';
    const say=list.length?K.speaks(s,f):null,at=say?list.findIndex(m=>m.kind===say.kind):-1;
    return '<section class="sheet keeps"><h2>What they remember</h2><div class="keep-room" style="background-image:url('+url(s,f,list)+')">'+
      list.map((m,i)=>'<button data-keep="'+i+'" aria-pressed="'+(i===at)+'" aria-label="'+esc(m.name)+'" style="left:'+SLOT(i)/WIDE*100+'%;top:'+(BOARD+(HANGS.includes(m.thing)?15:-8))/HIGH*100+'%"></button>').join('')+'</div>'+
      (list.length?'<div class="keep-line" aria-live="polite">'+line(f,list[at])+'</div><p class="muted">'+(own?sway(s,f):f.status==='retired'?'':'If they ever come back, they will remember this.')+'</p>'
        :'<p class="muted">The shelf is still empty. Being there for the big days, keeping promises and how you answer them all leave something here.</p>')+'</section>';
  }
  function wire(box,s,f){
    const all=[...box.querySelectorAll('[data-keep]')],list=K.shelf(s,f);
    for(const b of all)b.onclick=()=>{for(const x of all)x.setAttribute('aria-pressed',x===b);box.querySelector('.keep-line').innerHTML=line(f,list[b.dataset.keep]);};
  }
  // After a match: what is new on the shelf.
  const fresh=(s,f,keeps)=>keeps.map(k=>K.read(s,k)).map(m=>'<div class="keep-new">'+small(m)+'<div>'+line(f,m)+'</div></div>').join('');
  // When the contract ends: the memory that speaks loudest, and what it comes to.
  function talk(s,f){
    const m=K.speaks(s,f);
    return m?'<div class="keep-new">'+small(m)+'<div><q>'+esc(m.says)+'</q><small>'+sway(s,f)+'</small></div></div>':'';
  }
  return {shelf,wire,fresh,talk,room};
})(Keepsakes,People,Art);
