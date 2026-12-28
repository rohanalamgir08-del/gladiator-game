/* The pictures of a visit at the gate: people in clothes, the gate from the front in layers, and the street, the gate and
   the yard from the side. Drawn with the tools of art.js; gate-view.js moves them. Placeholder art, like the rest. */
const GateArt=(()=>{
'use strict';
const {Px,RAMP,C,hash,lerp,fbm,box,veil,arch,darken,figure,backdrop,cypress,amphora}=Art.kit;
const url=p=>p.to(document.createElement('canvas')).toDataURL();
const kept=new Map(),once=(key,draw)=>{if(!kept.has(key))kept.set(key,draw());return kept.get(key);};
const forget=()=>{for(const k of kept.keys())if(k.startsWith('face'))kept.delete(k);}; // Faces of the last visit.

/* ---- Faces ---- */
const fold=(from,by)=>(x,y)=>from-(x-16)*.006+by*Math.sin(x*.55+y*.06);
const DRESS={
  rags(p,F){p.poly([[28,68],[38,70],[70,96],[78,112],[14,112],[18,78]],RAMP.leather,{t:fold(.5,.1)});},
  cloak(p,F){
    p.poly([[30,72],[48,80],[66,72],[76,80],[78,112],[18,112],[20,80]],RAMP.cream,{t:fold(.6,.05)});
    for(const s of[-1,1])p.poly([[48+s*8,68],[48+s*20,64],[48+s*34,76],[48+s*42,112],[48+s*16,112],[48+s*15,84]],RAMP[F.cloth],{t:fold(s<0?.62:.42,.12)});
    p.cap(40,72,56,72,1.2,1.2,RAMP.gold);p.ell(39,72,4,4,RAMP.gold,{spec:2});p.ell(57,72,4,4,RAMP.gold,{spec:2});
    if(F.tag){p.poly([[70,97],[84,100],[83,108],[69,105]],RAMP.cream,{t:.9});p.cap(68,92,72,99,.5,.5,RAMP.hair1,{line:0});} // Somebody forgot the price.
  },
  tunic(p,F){p.poly([[28,68],[40,69],[48,78],[56,69],[68,68],[80,80],[82,112],[14,112],[16,80]],RAMP[F.cloth],{t:fold(.62,.07)});for(const s of[-1,1])p.cap(48+s*8,69.5,48,79,1.3,1.3,RAMP.gold,{line:0,add:.2});p.cap(48,79,48,112,1.3,1.3,RAMP.gold,{line:0,add:.2});},
  toga(p){p.poly([[28,68],[41,70],[48,76],[55,70],[68,68],[82,80],[86,112],[10,112],[14,80]],RAMP.cream,{t:fold(.62,.08)});p.poly([[56,68],[70,69],[80,78],[46,112],[14,112]],RAMP.cream,{t:fold(.82,.1)});p.cap(56,69,14,111,1.8,1.8,RAMP.purple,{line:0,add:.1});}
};
DRESS.dark=(p,F)=>DRESS.cloak(p,{...F,cloth:'iron'});
const MOOD={plain:{},hard:{looks:['fierce'],brow:-1.8,smile:-1.2},sad:{looks:['low'],brow:1.5,smile:-1.1},glad:{looks:['grin','soft'],brow:.6,smile:1.6},wary:{looks:['guarded'],brow:-.6,smile:-.2}};
const bare={jaw:0,nose:0,eyes:'hair1',band:'',brow:0,smile:0,chin:'',scars:[],worn:''};
// People who are not fighters, and so are nowhere in the save.
const EXTRAS={
  officer:{dress:'',F:{...bare,cls:'Hoplomachus',skin:'skin2',cloth:'red',metal:'iron',plume:'red',helm:'up',hair:'hair1',style:'crop',brow:-.4,smile:-.8,lines:1}},
  senator:{dress:'toga',F:{...bare,cls:'Home',skin:'skin1',cloth:'cream',metal:'gold',hair:'hair3',style:'crop',lines:2,jaw:.8,nose:.9,brow:-1,smile:.4}},
  bato:{dress:'rags',F:{...bare,cls:'Home',skin:'skin3',cloth:'palm',metal:'bronze',hair:'hair3',style:'shaved',chin:'full',lines:2,brow:.5,smile:.2}}
};
// Somebody as they are drawn here: {key, F, dress, and what they carry}. A fighter keeps their own face.
const fighter=(f,dress='',more={})=>({key:f.id,F:{...Art.features(f),cls:'Home',...more},dress,cls:Art.features(f).cls,...more}); // cls: the class whose helmet they have. c.helm: how they wear it, see portrait in art.js.
const extra=sort=>({key:sort,...EXTRAS[sort]});
const face=(c,mood='plain',shut=false)=>once('face'+c.key+c.dress+mood+shut+(c.helm||''),()=>{
  const F={...c.F,...MOOD[mood]};if(c.helm)F.helm=c.helm;
  const p=Art.portrait(F,2);
  if(c.dress)DRESS[c.dress](p,F);
  if(c.helm)Art.kit[c.helm==='up'?'visorUp':'helmet'](p,{...F,cls:c.cls});
  if(shut&&!F.helm&&!F.worn?.includes('patch'))for(const s of[-1,1]){const x=48+s*6.6;p.ell(x,41,4.6,2.8,RAMP[F.skin],{line:0,amb:.5,k:.1});p.cap(x-3.6,42,x+3.6,42,.7,.7,RAMP[F.skin],{line:0,amb:0,k:.1});}
  return url(p);
});

/* ---- The gate from the front, in layers: street, visitor, door, wall ---- */
const GATE={w:200,h:240,x:38,y:36,wide:124,hatch:[76,142,48,18]};
const wallLit=time=>({fires:[[19,104],[181,104]],lights:[[19,108,78,1],[181,108,78,1],[100,240,70,.5]]});
const street=v=>once('street'+v.time+!!v.coach+!!v.trunks,()=>{
  const p=new Px(GATE.w,GATE.h),hz=150;backdrop(p,GATE.w,GATE.h,hz);
  for(const [x,h] of[[48,46],[62,34],[150,52],[138,30]])cypress(p,x,hz+8,h);
  for(let y=hz;y<GATE.h;y++)for(let x=0;x<GATE.w;x++){const n=fbm(x*.05,y*.12,14),half=16+(y-hz)*.9;p.set(x,y,Math.abs(x-100)>half?(hash(x,y,3)>.85?C.near2:C.near):n>.62?C.sand2:n<.33?C.pale:C.sand);}
  if(v.coach)coach(p,66,176,0,1);if(v.trunks){trunks(p,42,196);trunks(p,150,190);}
  if(v.time!=='day')darken(p,v.time,{horizon:hz-8,lights:[[100,235,90,.9]]});
  return url(p);
});
const gateWall=v=>once('wall'+v.time,()=>{
  const {w,h,x,y,wide}=GATE,p=new Px(w,h),cx=x+wide/2,r=wide/2,stone=[C.stone1,C.stone2,C.wall1];
  const inside=(i,j)=>j>=y+r?Math.abs(i+.5-cx)<r:Math.hypot(i+.5-cx,j+.5-y-r)<r;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(inside(i,j))continue;
    const row=Math.floor(j/14),col=Math.floor((i+(row%2)*13)/26),edge=j%14===13||(i+(row%2)*13)%26===25;
    const q=Math.hypot(i+.5-cx,j+.5-y-r),ring=j<y+r?q<r+12:Math.abs(i+.5-cx)<r+10;
    if(ring){const cut=j<y+r?Math.floor((Math.atan2(j-y-r,i-cx)+Math.PI)*r/16):Math.floor(j/16),lip=j<y+r?q<r+2:Math.abs(i+.5-cx)<r+2;p.set(i,j,lip?C.wall0:cut%2?C.wall2:C.wall1);}
    else p.set(i,j,edge?C.stone0:stone[Math.floor(hash(col,row,5)*3)]);
    if(hash(i,j,6)>.95)p.set(i,j,C.stone0,.5);}
  box(p,0,0,w,6,C.roof2);for(let i=0;i<w;i+=5)box(p,i,0,1,6,C.roof0);box(p,0,6,w,2,C.dark);
  for(const s of[19,181]){box(p,s-2,106,5,20,C.dark2);box(p,s-4,104,9,4,C.sand3);}
  if(v.time==='day')return url(p);
  return url(darken(p,v.time,wallLit(v.time)));
});
const door=v=>once('door'+v.time,()=>{
  const {h,x,y,wide,hatch:[hx,hy,hw,hh]}=GATE,p=new Px(wide,h-y),r=wide/2,wood=RAMP.wood;
  for(let j=0;j<p.h;j++)for(let i=0;i<wide;i++){if(j<r&&Math.hypot(i+.5-r,j+.5-r)>r)continue;
    if(i>=hx-x&&i<hx-x+hw&&j>=hy-y&&j<hy-y+hh)continue;
    const plank=Math.floor(i/14),k=i%14;p.set(i,j,wood[k===0?0:k===1?4:fbm(i*.3+plank*9,j*.03,plank)>.55?2:3]);}
  const iron=RAMP.iron,bar=(a,b,c,d)=>{for(let j=b;j<b+d;j++)for(let i=a;i<a+c;i++)if(p.d[(j*wide+i)*4+3])p.set(i,j,iron[j===b?3:j===b+d-1?0:1]);};
  for(const b of[52,150])bar(0,b,wide,9);for(const b of[56,154])for(let i=7;i<wide;i+=14)p.ell(i,b,2,2,iron,{spec:2});
  const a=hx-x,b=hy-y;bar(a-4,b-4,hw+8,4);bar(a-4,b+hh,hw+8,4);bar(a-4,b,4,hh);bar(a+hw,b,4,hh);
  p.ell(104,128,7,7,iron);p.ell(104,128,4,4,wood);
  if(v.time!=='day')darken(p,v.time,{lights:[[-10,78,90,.7],[wide+10,78,90,.7],[r,p.h,80,.7]]});
  return url(p);
});
const shutter=v=>once('shutter'+v.time,()=>{const [, ,w,h]=GATE.hatch,p=new Px(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)p.set(i,j,RAMP.wood[j%6===0?1:j%6===1?4:3]);p.ell(w/2,h/2,2.5,2.5,RAMP.iron);if(v.time!=='day')darken(p,v.time,{lights:[[w/2,h/2,60,.6]]});return url(p);});

/* ---- Whole people ---- */
const P=Art.POSE,off=(a,x,y)=>[a[0]+x,a[1]+y];
const HOLD={...P.idle,ew:[3,-34],hw:[12,-31],es:[4,-33],hs:[12,-30]}; // Hands tied in front.
const RISE={...P.idle,ew:[-3,-36],hw:[6,-42],es:[9,-37],hs:[14,-43]}; // Rubbing both wrists.
const ARMS={...P.idle,ew:[-8,-45],hw:[-14,-56],es:[9,-45],hs:[16,-56]}; // Arms wide for the crowd.
function walking(base,t){
  const a=t*.9,s=Math.sin(a),c=Math.cos(a),bob=Math.abs(c)*1.4,up=k=>off(base[k],1,-bob);
  const leg=(q,l)=>[[lerp(2,6,q>0)+q*6,-13],[q*12,-Math.max(0,l)*4]];
  const [kf,ff]=leg(s,c),[kb,fb]=leg(-s,-c),tied=base===HOLD,sw=tied?0:s*6;
  return {...base,hd:up('hd'),ch:up('ch'),hp:[base.hp[0],base.hp[1]-bob],kf,ff,kb,fb,ew:off(base.ew,-sw*.5,-bob),hw:off(base.hw,-sw,-bob),es:off(base.es,sw*.5,-bob),hs:off(base.hs,sw,-bob)};
}
// a: {who, x, dir, moving, pose}. y is the ground.
function someone(p,a,y,t){
  const c=a.c,F={...c.F},x=Math.round(a.x),dir=a.dir||1;delete F.helm;if(c.key==='officer')delete F.hair;
  const base={tied:HOLD,free:RISE,arms:ARMS}[a.pose]||P.idle,J=a.moving?walking(base,t+c.key.length):Art.shift(base,Math.sin(t*.35+c.key.length)>.3?1:0);
  veil(p,x-12,y-1,24,3,.3);
  const put=f=>{p.ox=x;p.oy=y;p.flip=dir;f();p.ox=p.oy=0;p.flip=1;},cl=RAMP[c.dress==='rags'&&c.key!=='bato'?'leather':c.dress==='dark'?'iron':F.cloth],[nx,ny]=J.ch,[hx]=J.hp,sway=a.moving?Math.sin(t*.9)*2:0;
  if((c.dress==='cloak'||c.dress==='dark'))put(()=>p.poly([[nx+3,ny-5],[nx-7,ny-3],[hx-17-sway*1.5,-5],[hx-1,-4],[hx+4,-20]],cl,{t:u=>.55+.15*Math.sin(u)}));
  figure(p,F,x,y,dir,J);
  if(c.dress==='toga'||c.dress==='tunic'||c.dress==='rags')put(()=>{
    const long=c.dress==='toga'?-4:-14,r=c.dress==='toga'?RAMP.cream:cl;
    p.poly([[nx-7,ny-2],[nx+6,ny-2],[hx+8,-20],[hx+9+sway,long],[hx-9-sway,long],[hx-7,-22]],r,{t:u=>.66-(u-hx)*.025+.07*Math.sin(u*1.3)});
    if(c.dress==='toga')p.cap(nx+5,ny-2,hx-6,-16,1.4,1.4,RAMP.purple,{line:0});else p.cap(hx-6,-24,hx+6,-24,1.5,1.5,c.dress==='tunic'?RAMP.gold:RAMP.wood,{line:0,add:.1});
    p.cap(nx-1,ny+1,...J.ew,3,2.6,c.dress==='rags'?RAMP[F.skin]:r);p.cap(...J.ew,...J.hw,2.6,2.1,RAMP[F.skin]);p.ell(...J.hw,2.3,2.3,RAMP[F.skin]);
  });
  if((c.dress==='cloak'||c.dress==='dark'))put(()=>{p.poly([[nx-7,ny-5],[nx+4,ny-5],[nx+1,ny+4],[nx-8,ny+7]],cl,{t:.7});p.ell(nx+3,ny-3,1.6,1.6,RAMP.gold,{add:.3});});
  // A helmet under the arm.
  if(c.carries)put(()=>{const [u,v]=J.hw,me=RAMP[F.metal],pl=RAMP[F.plume||'red'];for(let i=0;i<5;i++)p.cap(u-1,v-4,u-7+i*3,v-12+Math.abs(i-2),1,1.7,pl,{soft:1,amb:.4});p.ell(u,v+1,5.4,5.8,me,{spec:2});p.cap(u-6,v+1,u+6,v+1,1.2,1.2,me,{add:.2});p.ell(u+2.4,v+3.4,1.6,1.3,RAMP.hair1,{line:0,amb:0});});
  if(c.key==='bato')put(()=>p.cap(J.hs[0]+3,J.hs[1]-10,J.hs[0]+4,-1,1.1,1.1,RAMP.wood));
  if(c.sword)put(()=>{const [u,v]=J.hs;p.cap(u-2,v+3,u+12,v-9,1.5,1,RAMP.gold,{amb:.6});p.cap(u-1,v-2,u+3,v+3,1.2,1.2,RAMP.gold);});
  if(a.pose==='tied')put(()=>{for(let i=0;i<2;i++)p.cap(J.hw[0]-3+i*2.2,J.hw[1]-3,J.hw[0]-3+i*2.2,J.hw[1]+4,.9,.9,RAMP.cream);});
}
// The senator's carriage and its horse, seen from the side. dir 1 looks right.
function coach(p,x,y,t,dir=1){
  p.ox=Math.round(x);p.oy=Math.round(y);p.flip=dir;const red=RAMP.red,gold=RAMP.gold,hide=RAMP.hair2,s=Math.sin(t*.9)*5;
  for(const [u,q] of[[22,s],[25,-s],[41,-s],[44,s]])p.cap(u,-16,u+q,-1,2.4,1.6,hide);
  p.cap(17,-24,12,-10,1.6,1,RAMP.hair1);p.cap(23,-22,42,-22,8,8.4,hide);p.cap(44,-26,51,-40,5.4,3.8,hide);p.cap(51,-40,59,-36,4,2.8,hide);p.cap(43,-34,49,-45,2.2,1.8,RAMP.hair1);p.ell(52.6,-41,.9,.9,RAMP.hair1,{line:0,amb:0});
  p.cap(-4,-16,40,-20,1.1,1.1,RAMP.wood);
  p.poly([[-46,-44],[-6,-44],[-2,-12],[-42,-12]],red,{t:(u,v)=>.66+.1*Math.sin(v*.5)});p.poly([[-50,-48],[-2,-48],[-6,-54],[-44,-54]],gold,{t:.7});p.rect(-34,-38,16,14,RAMP.hair1,{t:.1});p.poly([[-34,-38],[-27,-38],[-34,-26]],RAMP.cream,{t:.7});
  p.cap(-44,-14,-4,-14,1.4,1.4,gold);
  for(const u of[-36,-10]){p.ell(u,-9,9,9,RAMP.wood);p.ell(u,-9,6.4,6.4,RAMP.wood,{amb:0,k:.15});for(let i=0;i<3;i++){const a=t*.3+i*Math.PI/3;p.cap(u-Math.cos(a)*7,-9-Math.sin(a)*7,u+Math.cos(a)*7,-9+Math.sin(a)*7,.9,.9,RAMP.wood,{line:0,amb:.6});}p.ell(u,-9,2,2,gold);}
  p.ox=p.oy=0;p.flip=1;
}

// Three of somebody's many trunks.
function trunks(p,x,y){for(const [u,v,w] of[[-12,0,24],[13,1,20],[-6,-13,20]]){p.rect(x+u,y+v-12,w,12,RAMP.leather,{t:.5});p.cap(x+u+1,y+v-9,x+u+w-1,y+v-9,1,1,RAMP.gold,{line:0});p.rect(x+u+w/2-1,y+v-10,3,4,RAMP.gold);}}
function goat(p,x,y){
  p.ox=x;p.oy=y;const c=RAMP.cream,d=RAMP.hair1;for(const u of[-7,-4,5,8])p.cap(u,-8,u,-1,1.3,1,c);p.cap(-7,-12,7,-12,4.6,4.8,c);p.cap(9,-14,13,-20,2.6,2.2,c);p.cap(13,-20,18,-18,2.6,1.6,c);p.cap(12,-22,8,-26,1,.7,d);p.cap(16,-15,16,-12,.9,.5,d);p.ell(14,-20.5,.8,.8,d,{line:0,amb:0});p.cap(-11,-14,-13,-17,1.2,.8,c);p.ox=p.oy=0;
}

/* ---- Street, gate and yard from the side ---- */
const LAND={w:540,h:230,y:212,gate:226,deep:62};
const nightly=(time,x)=>({fires:[],lights:[[LAND.gate-10,150,80,1],[LAND.gate+LAND.deep+12,150,90,1],[400,190,110,1],[490,190,80,.9],[90,215,60,time==='dusk'?.5:.25]].map(([a,b,r,k])=>[a-x,b,r,k])});
const land=v=>once('land'+v.time+!!v.goat+!!v.trunks,()=>{
  const {w,h,y,gate,deep}=LAND,p=new Px(w,h),hz=156;backdrop(p,w,h,hz);
  for(const [x,t] of[[18,50],[36,36],[112,58],[190,44]])cypress(p,x,hz+12,t);
  for(let j=hz;j<h;j++)for(let i=0;i<w;i++){const n=fbm(i*.04,j*.13,14);p.set(i,j,j<hz+10+fbm(i*.06,2,2)*10?(hash(i,j,3)>.85?C.near2:C.near):n>.62?C.sand2:n<.33?C.pale:C.sand);}
  if(v.goat)goat(p,58,LAND.y-14);if(v.trunks){trunks(p,150,LAND.y-8);trunks(p,122,LAND.y-10);}
  // Inside: the back wall of the yard, and the house behind it.
  const a=gate+deep;box(p,a,112,w-a,76,C.wall1);for(let j=112;j<188;j++)for(let i=a;i<w;i++)if(hash(i,j,4)>.94)p.set(i,j,C.wall2);box(p,a,108,w-a,5,C.roof2);for(let i=a;i<w;i+=5)box(p,i,108,1,5,C.roof0);
  box(p,a,176,w-a,12,C.dado1);box(p,a,175,w-a,1,C.gold);
  for(const x of[348,436])arch(p,x,134,24,54,C.dark2,C.gold);for(const x of[392,480]){box(p,x,128,8,18,C.red);box(p,x,128,8,2,C.gold);}
  for(let x=378;x<430;x+=1)for(let j=0;j<3;j++)p.set(x+86,190+j,C.sand3);amphora(p,330,190);amphora(p,338,191);amphora(p,524,190);
  if(v.time!=='day'){const o=nightly(v.time,0);darken(p,v.time,{horizon:hz-8,...o,fires:[[420,150],[506,150]]});}
  return p;
});
// The gatehouse stands in front of whoever walks through it.
const front=(v,open)=>once('front'+v.time+open,()=>{
  const {w,h,gate,deep}=LAND,p=new Px(w,h);
  for(let j=70;j<h;j++)for(let i=0;i<deep;i++){const row=Math.floor(j/9),k=(i+(row%2)*8)%16;p.set(gate+i,j,j%9===8||k===15?C.stone0:i<4?C.wall3:i>deep-6?C.stone0:hash(Math.floor((i+(row%2)*8)/16),row,8)>.5?C.stone1:C.stone2);}
  Art.kit.roof(p,gate-4,54,deep+8,16,4);box(p,gate+deep/2-7,96,14,22,C.red);box(p,gate+deep/2-7,96,14,2,C.gold);box(p,gate+deep/2-1,102,2,10,C.gold);
  for(const x of[gate-6,gate+deep+3]){box(p,x,152,4,12,C.dark2);}
  if(!open){for(let j=146;j<LAND.y+2;j++)for(let i=0;i<7;i++)p.set(gate-7+i,j,RAMP.wood[i===0?4:i===6?1:3]);for(const j of[158,196])box(p,gate-8,j,8,3,RAMP.iron[2]);}
  if(v.time!=='day')darken(p,v.time,nightly(v.time,0));
  for(const x of[gate-4,gate+deep+5])for(const [a,b,c] of[[0,0,C.white],[-1,0,C.gold],[1,0,C.gold],[0,-1,C.gold],[0,-2,C.roof3],[-1,1,C.gold],[1,1,C.gold],[0,1,C.gold]])p.set(x+a,149+b,c);
  return p;
});
const lay=(p,q,x)=>{for(let j=0;j<p.h;j++){const r=(j*q.w+x)*4;for(let i=0;i<p.w;i++){const k=r+i*4;if(i+x<q.w&&q.d[k+3]>0){const o=(j*p.w+i)*4;p.d[o]=q.d[k];p.d[o+1]=q.d[k+1];p.d[o+2]=q.d[k+2];p.d[o+3]=255;}}}};
// One picture from the side. w: how much of it, x: its left edge. set: {open, coach: x or null, going}
function side(v,x,w,people,t,set={}){
  x=Math.round(x);const p=new Px(w,LAND.h),q=new Px(w,LAND.h);lay(p,land(v),x);
  if(set.coach!=null)coach(q,set.coach-x,LAND.y-4,set.moving?t:0,set.going||1);
  // The rope from the officer's hand.
  const k=people.find(a=>a.pose==='tied'),o=people.find(a=>a.c.key==='officer');
  if(k&&o)for(let i=0;i<=20;i++){const n=i/20;box(q,lerp(k.x+12*(k.dir||1),o.x-(o.dir||1)*4,n)-x,lerp(LAND.y-31,LAND.y-28,n)+Math.sin(n*Math.PI)*6,2,1,C.wall2);}
  for(const a of people)someone(q,{...a,x:a.x-x},LAND.y,t);
  if(v.time!=='day')darken(q,v.time,nightly(v.time,x));
  lay(p,q,0);lay(p,front(v,set.open),x);
  if(v.rain)rain(p,t);
  return p;
}
function rain(p,t){for(let i=0;i<p.w*.45;i++){const x=Math.floor(hash(i,1,7)*(p.w+40))-t*2%7,y=Math.floor((hash(i,2,7)*p.h+t*(17+hash(i,3,7)*6))%p.h);for(let j=0;j<6;j++)p.set(Math.round(x-j*.3),y+j,[176,190,224],.38);}}
return {GATE,LAND,fighter,extra,face,street,gateWall,door,shutter,side,forget};
})();
