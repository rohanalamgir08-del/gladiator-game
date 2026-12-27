/* The pictures of the race for the Schools Cup: the five members of the council, selection day in the Colosseum and the
   seal on an invitation. Drawn with the tools of art.js. Placeholder art, like the rest. */
const RaceArt=(()=>{
'use strict';
const {Px,RAMP,C,hash,lerp,box,veil}=Art.kit;
const kept=new Map(),once=(key,draw)=>{if(!kept.has(key))kept.set(key,draw());return kept.get(key);};
const url=p=>p.to(document.createElement('canvas')).toDataURL();
const bare={cls:'Home',metal:'gold',jaw:0,nose:0,eyes:'hair1',band:'',brow:0,smile:0,chin:'',scars:[],worn:'',lines:1};
const fold=(from,by)=>(x,y)=>from-(x-16)*.006+by*Math.sin(x*.55+y*.06);

/* ---- The council: senators and magistrates, dressed for the occasion ---- */
const leaves=(p,ramp=RAMP.gold)=>{for(const s of[-1,1])for(let i=0;i<7;i++){const a=.32+i*.21,x=48+s*Math.cos(a)*18.4,y=36-Math.sin(a)*19;p.ell(x,y,3.7,1.7,ramp,{rot:s*(-1.2+i*.2),add:.08});}p.ell(48,16.6,2,2,ramp,{add:.2});};
const drape=(p,main,edge,o={})=>{
  p.poly([[26,68],[41,70],[48,77],[55,70],[70,68],[85,80],[90,112],[6,112],[11,80]],RAMP[o.under||main],{t:fold(.6,.08)});
  p.poly([[57,68],[72,69],[84,80],[52,112],[10,112]],RAMP[main],{t:fold(.8,.1)});
  p.cap(57,69,11,111,2.1,2.1,RAMP[edge],{line:0,add:.12});p.cap(60,69,16,112,.6,.6,RAMP.gold,{line:0,add:.1});
};
const beads=(p,ramp,n=9,r=1.9,drop=9)=>{for(let i=0;i<n;i++){const q=i/(n-1)*2-1;p.ell(48+q*11,69+(1-q*q)*drop,r,r,ramp,{spec:2,add:.1});}};
const PEOPLE={
  varro:{F:{skin:'skin1',cloth:'cream',hair:'hair3',style:'bun',lines:2,nose:.4,brow:-.4,smile:.2,jaw:-.8},dress(p){drape(p,'cream','purple');beads(p,RAMP.gold);p.ell(48,80,3.6,4.2,RAMP.purple,{spec:2});for(const s of[-1,1]){p.cap(48+s*15.6,47,48+s*15.8,52,.9,1.6,RAMP.gold,{spec:2});}leaves(p);}},
  ferrox:{F:{skin:'skin2',cloth:'red',hair:'hair3',style:'shaved',chin:'short',lines:2,jaw:1.6,nose:.9,brow:-1.4,smile:-.5},dress(p){
    drape(p,'red','gold',{under:'cream'});
    for(const [x,y] of[[27,88],[39,95],[25,102]]){p.ell(x,y,5,5,RAMP.gold,{spec:2});p.ell(x,y,2.5,2.5,RAMP.bronze,{spec:2});} // Medals of an old champion.
    p.cap(35.5,31,40,46.5,.8,.8,RAMP.skin1,{line:0,amb:.8});p.cap(57,51,62,57,.7,.7,RAMP.skin1,{line:0,amb:.8});p.cap(53,45,58.5,47.5,.55,.55,RAMP.skin1,{line:0,amb:.8});leaves(p,RAMP.palm);}},
  drusa:{F:{skin:'skin2',cloth:'teal',hair:'hair1',style:'long',lines:0,jaw:-1.4,nose:-.5,brow:.5,smile:1.3,eyes:'teal'},dress(p){
    p.poly([[22,72],[38,69],[48,82],[58,69],[74,72],[86,82],[90,112],[6,112],[10,82]],RAMP.teal,{t:fold(.62,.1)});p.poly([[60,70],[76,72],[88,84],[88,112],[62,112]],RAMP.gold,{t:fold(1,.12)});
    beads(p,RAMP.gold,11,2.1,11);beads(p,RAMP.red,7,1.5,5);p.ell(48,84,3.4,4.4,RAMP.red,{spec:2});p.cap(33.6,27.5,62.4,27.5,1.6,1.6,RAMP.gold,{spec:2});p.poly([[43,27],[48,17],[53,27]],RAMP.gold,{t:x=>x<48?.95:.6});p.ell(48,24.5,1.7,2,RAMP.red,{spec:2});for(const s of[-1,1])p.ell(48+s*15.4,50.5,1.8,3.4,RAMP.gold,{spec:2});p.cap(28,83,23,83,2.2,2.2,RAMP.gold);}},
  stonmark:{F:{skin:'skin1',cloth:'blue',hair:'hair2',style:'braids',lines:1,jaw:.6,nose:.2,brow:-.5,smile:.4,eyes:'blue'},dress(p){
    p.poly([[22,70],[74,70],[88,82],[92,112],[4,112],[8,82]],RAMP.blue,{t:fold(.55,.1)});
    for(let i=0;i<15;i++){const q=i/14*2-1;p.ell(48+q*36,79-(1-q*q)*9+hash(i,2,5)*2,6.4,7,RAMP.leather,{soft:1,amb:.3+hash(i,1,4)*.2});}
    for(let i=0;i<13;i++){const q=i/12*2-1;p.ell(48+q*28,76-(1-q*q)*3,4,4.6,RAMP.cream,{soft:1,amb:.32+hash(i,1,9)*.2});}
    p.cap(38,69,48,74,1.9,1.9,RAMP.iron,{spec:2});p.cap(58,69,48,74,1.9,1.9,RAMP.iron,{spec:2});p.ell(37.5,69,3,3,RAMP.gold,{spec:2});p.ell(58.5,69,3,3,RAMP.gold,{spec:2});
    for(const x of[26,70]){p.ell(x,92,5,5,RAMP.iron,{spec:2});p.ell(x,92,2,2,RAMP.blue,{spec:2});}p.cap(26,95,48,102,.8,.8,RAMP.iron);p.cap(70,95,48,102,.8,.8,RAMP.iron);
    p.cap(33.6,28.5,62.4,28.5,1.9,1.9,RAMP.iron,{spec:2});p.ell(48,28.5,2.6,2.6,RAMP.blue,{spec:2});}},
  serran:{F:{skin:'skin3',cloth:'purple',hair:'hair1',style:'crop',chin:'full',lines:1,jaw:.2,nose:.3,brow:-1,smile:-.2},dress(p){
    drape(p,'cream','blue',{under:'blue'});p.cap(32,70,48,92,1.5,1.5,RAMP.gold,{spec:2});p.cap(64,70,48,92,1.5,1.5,RAMP.gold,{spec:2});p.ell(48,95,6.5,6.5,RAMP.gold,{spec:2});p.poly([[44,96],[48,90],[52,96],[48,100]],RAMP.purple,{t:.8});
    p.cap(72,112,84,90,3.6,3.6,RAMP.cream);p.ell(84,89,3.8,2.6,RAMP.leather);p.cap(76,105,80,107,1.2,1.2,RAMP.red,{line:0});leaves(p,RAMP.bronze);}}
};
const face=id=>once('face'+id,()=>{const x=PEOPLE[id],F={...bare,...x.F},p=Art.portrait(F,2);x.dress(p,F);return url(p);});

/* ---- Selection day ----
   Night in the Colosseum: the crowd, the banners, torches, the council in its box and an official with the scroll. colours:
   the main colour of each of up to eight schools, as [r,g,b]. */
const crowd=(p,x0,y0,x1,y1,skip)=>{
  for(let row=0,y=y0;y<y1;row++,y+=5){box(p,x0,y+4,x1-x0,1,C.stone0);for(let x=x0+(row%2)*2;x<x1-2;x+=4){if(skip(x,y))continue;const n=hash(x,row,31);if(n<.07)continue;
    const cloth=[C.wall1,RAMP.red[2],RAMP.blue[2],RAMP.teal[2],RAMP.cream[2],RAMP.gold[2],RAMP.purple[2]][Math.floor(hash(x,row,7)*7)],skin=[RAMP.skin1,RAMP.skin2,RAMP.skin3][Math.floor(hash(x,row,8)*3)][3];
    box(p,x,y+2,3,2,cloth);box(p,x+(n>.6?1:0),y,2,2,skin);if(n>.86){p.set(x,y-1,skin);p.set(x+2,y-2,skin);}}}
};
const flame=(p,x,y)=>{p.cap(x,y,x,y-4,2.6,1,RAMP.gold,{line:0,add:.25});p.cap(x,y,x+.4,y-2,1.3,.7,RAMP.cream,{line:0,add:.4});};
function day(w=195,colours=[]){
  const h=150,p=new Px(w,h),mid=w/2;
  for(let y=0;y<34;y++)for(let x=0;x<w;x++)p.set(x,y,C.sky1);
  // The rim of the Colosseum, its arches and the crowd.
  box(p,0,14,w,22,C.wall1);box(p,0,13,w,2,C.wall3);box(p,0,34,w,2,C.wall0);
  for(let x=mid-Math.ceil(mid/13)*13+2;x<w;x+=13){for(let j=0;j<12;j++)for(let i=0;i<8;i++)if(j>3||Math.hypot(i-3.5,j-4)<4.3)p.set(Math.round(x+i),20+j,C.dark);box(p,x+9.5,16,2,18,C.wall2);}
  box(p,0,36,w,62,C.stone1);const inBox=(x,y)=>Math.abs(x+1.5-mid)<49&&y>44;crowd(p,0,38,w,96,inBox);
  // The council's box: awning, columns, five seats.
  const L=mid-47,R=mid+47;box(p,L,52,94,46,RAMP.red[1]);box(p,L,52,94,3,C.dark);
  for(let x=0;x<98;x++){const k=Math.floor(x/7)%2,dip=x%7===3?3:x%7===0?0:2;for(let j=0;j<8+dip;j++)p.set(Math.round(L-2+x),44+j,k?RAMP.purple[j<2?4:3]:RAMP.cream[j<2?4:3]);}box(p,L-3,43,100,2,RAMP.gold[3]);
  for(const x of[L-3,R-1]){box(p,x,46,5,54,C.wall2);box(p,x+3,46,2,54,C.wall0);box(p,x-1,45,7,3,RAMP.gold[3]);}
  Object.keys(PEOPLE).forEach((id,i)=>{
    const {F}=PEOPLE[id],x=mid+(i-2)*18,up=i===2?3:0,y=99-up,robe={varro:RAMP.cream,ferrox:RAMP.red,drusa:RAMP.teal,stonmark:RAMP.blue,serran:RAMP.cream}[id],sash={varro:RAMP.purple,ferrox:RAMP.gold,drusa:RAMP.gold,stonmark:RAMP.iron,serran:RAMP.blue}[id],hair=RAMP[F.hair],skin=RAMP[F.skin];
    p.rect(x-8,y-29,16,29,RAMP.purple,{t:u=>.35-(u-x)*.02});p.cap(x-8,y-29,x+8,y-29,1.2,1.2,RAMP.gold);for(const k of[-1,1])p.ell(x+k*8,y-30,1.8,1.8,RAMP.gold);
    p.poly([[x-5,y-19],[x+5,y-19],[x+8,y-4],[x+8,y+2],[x-8,y+2],[x-8,y-4]],robe,{t:u=>.72-(u-x)*.03});p.cap(x+4,y-18,x-5,y-3,1,1,sash,{line:0,add:.2});
    if(id==='stonmark')for(let k=-2;k<3;k++)p.ell(x+k*2.6,y-18.5,1.9,1.7,RAMP.cream,{line:0});
    if(F.style!=='shaved'&&F.style!=='crop')p.ell(x,y-24,5.2,F.style==='bun'?5.6:6.6,hair);
    p.ell(x,y-24,4.1,4.9,skin,{amb:.42});if(F.chin)p.ell(x,y-21.4,3.2,2.6,hair,{line:0});p.ell(x,y-27.6,4.3,2.4,hair,{line:0});p.set(Math.round(x-2),Math.round(y-25),C.dark);p.set(Math.round(x+1),Math.round(y-25),C.dark);
    p.cap(x-4,y-27.4,x+4,y-27.4,.7,.7,id==='stonmark'?RAMP.iron:RAMP.gold,{line:0,add:.2});
  });
  // The parapet, with two wreaths, and the wall of the arena.
  box(p,L-6,99,106,11,C.wall2);box(p,L-6,99,106,2,C.wall3);box(p,L-6,108,106,2,C.wall0);for(const s of[-1,1])for(let i=0;i<5;i++)for(const k of[-1,1])p.ell(mid+s*34+k*(2+i*1.3),106-i*1.3,1.6,.9,RAMP.gold,{rot:k*-.6,line:0});
  box(p,0,98,L-6,14,C.dado1);box(p,R+6,98,w-R,14,C.dado1);box(p,0,98,L-6,2,C.wall2);box(p,R+6,98,w-R,2,C.wall2);box(p,L-6,110,106,2,C.dado0);
  for(let y=112;y<h;y++)for(let x=0;x<w;x++)p.set(x,y,hash(x,y,3)>.86?C.sand2:y<115?C.sand3:hash(x>>2,y>>1,5)>.8?C.pale:C.sand);
  // Banners of the schools, hanging from the rim.
  const n=8,at=i=>i<4?6+i*(L-18)/4:R+12+(i-4)*(w-R-16)/4;
  for(let i=0;i<n;i++){const c=colours[i%Math.max(1,colours.length)]||RAMP.red[2],x=Math.round(at(i)),dark=c.map(v=>v*.7),wide=Math.max(6,Math.min(10,Math.floor((L-18)/4)-2));
    box(p,x-1,37,wide+2,2,RAMP.gold[3]);for(let j=0;j<34;j++)for(let k=0;k<wide;k++){if(j>29&&Math.abs(k-(wide-1)/2)>(j-29)*-1+4)continue;p.set(x+k,39+j,(k+Math.round(Math.sin(j*.35)))%5===4?dark:c);}p.ell(x+wide/2-.5,52,2.4,2.8,RAMP.gold,{line:0,add:.1});box(p,x,63,wide,1,RAMP.gold[3]);}
  // The official on the sand reads from a long scroll.
  const ox=mid,oy=145;veil(p,ox-13,oy-1,27,3,.35);
  p.poly([[ox-6,oy-29],[ox+6,oy-29],[ox+9,oy],[ox-9,oy]],RAMP.cream,{t:u=>.7-(u-ox)*.03+.08*Math.sin(u*1.4)});p.cap(ox+5,oy-28,ox-7,oy-8,1.3,1.3,RAMP.purple,{line:0,add:.1});p.ell(ox,oy-35,4.6,5.4,RAMP.skin2,{amb:.4});p.ell(ox,oy-39,4.8,2.8,RAMP.hair3,{line:0});p.cap(ox-4.4,oy-38,ox+4.4,oy-38,.8,.8,RAMP.gold,{line:0,add:.2});
  for(const s of[-1,1]){p.cap(ox+s*6,oy-26,ox+s*13,oy-23,2.5,2,RAMP.cream);p.ell(ox+s*13.5,oy-23,1.8,1.8,RAMP.skin2);}
  p.rect(ox-10,oy-25,20,17,RAMP.cream,{t:.92});for(let i=0;i<5;i++)box(p,ox-7,oy-22+i*3,i===4?7:14,1,RAMP.leather[2]);p.cap(ox-11,oy-25,ox+11,oy-25,1.5,1.5,RAMP.gold);p.cap(ox-11,oy-8,ox+11,oy-8,1.5,1.5,RAMP.gold);p.ell(ox+6,oy-11,2.2,2.2,RAMP.red);
  // Guards with torches.
  const fires=[];for(const [x,y] of[[L-12,118],[R+12,118],[mid-58,142],[mid+58,142],[mid-28,144],[mid+28,144]]){if(x<3||x>w-3)continue;p.cap(x,y,x,y-14,1.1,1.1,RAMP.wood);p.ell(x,y-15,2.4,1.4,RAMP.iron);fires.push([x,y-18]);}
  Art.kit.darken(p,'night',{horizon:14,fires,lights:[...fires.map(([x,y])=>[x,y,46,.95]),[mid,76,62,.95],[mid,130,46,.9],[L-30,60,40,.45],[R+30,60,40,.45]]});
  for(const [x,y] of fires)flame(p,x,y);
  return p;
}

/* ---- The seal: red wax with crossed swords. Broken along a crack from step 1 on ---- */
function seal(step=0){
  const n=44,p=new Px(n,n),m=n/2-.5,R=['#4d0f16','#74202a','#a3271c','#d2493a','#ee8068'].map(Art.kit.hex);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const crack=m+Math.sin(y*.9)*2.2+((y>>2)%2?1.4:-1.4),half=x<crack?-1:1,gap=step*2.2;if(step&&Math.abs(x-crack)<gap)continue;
    const dx=x-m-half*gap*.6,dy=y-m+(step?half*step*1.2:0),a=Math.atan2(dy,dx),r=Math.hypot(dx,dy)*1.02,out=20+Math.sin(a*5+1)*1.2+Math.sin(a*3)*.8;if(r>out)continue;
    let k=r>out-1.5?0:r>15?(dx+dy<-4?3:dx+dy>9?1:2):r>13.4?(dx+dy<0?1:3):2;const u=(dx+dy)/1.414,v=(dx-dy)/1.414;
    if(r<13)for(const [q,s] of[[u,v],[-v,u]]){const blade=Math.abs(s)<1.3&&q>-11&&q<6,guard=Math.abs(q-5)<1.1&&Math.abs(s)<4,grip=Math.abs(s)<1&&q>=6&&q<10.5;if(blade||guard||grip)k=s<0?4:3;}
    p.set(x,y,R[k]);
  }
  return p;
}
const sealURL=step=>once('seal'+step,()=>url(seal(step)));
return {face,day,sealURL};
})();
