/* The four levels of the road, inside and from outside. Draws with the tools of art.js and knows no rules. */
const Venues=(()=>{
'use strict';
const {Px,C,hash,lerp,clamp,fbm,noise,box,veil,arch,hall,bush,amphitheatre,darken,backdrop,column,roof,cypress,amphora,hex}=Art.kit;
const MUD=['#8a5a3c','#774a31','#9c6a48','#5f3826'].map(hex),WOOD=['#2b1620','#4f2a26','#7b4830','#a56c40','#c9965d'].map(hex),VIOLET=['#45205c','#6e337f','#9c539d'].map(hex);
const COATS=[C.red,C.gold,C.white,C.water,C.leaf2,C.dado1,C.wall1,C.roof2],DULL=[C.roof1,C.wall0,C.sand3,C.stone0,C.leaf1,C.dado0,C.stone1,C.near2],SKIN=[C.wall0,C.sand3,C.roof1];
const at=(l,q)=>l[Math.min(l.length-1,Math.floor(q*l.length))];
// One person in the stands: a head, a body and now and then a raised arm.
function fan(p,x,y,n,coats,tall=6){
  const s=at(SKIN,hash(n,1,5)),c=at(coats,hash(n,2,12)),b=Math.round(hash(n,3,8)*2);
  box(p,x+1,y+b,2,2,s);box(p,x,y+2+b,4,tall,c);veil(p,x+3,y+2+b,1,tall,.35);
  if(hash(n,4,3)>.82){const side=hash(n,5,3)>.5?4:-1;box(p,x+side,y+b-1,1,4,s);}
}
function ground(p,y,tones,edge){for(let j=y;j<p.h;j++)for(let i=0;i<p.w;i++){const n=fbm(i*.04,j*.13,14);p.set(i,j,j<y+4?edge:n>.62?tones[1]:n<.33?tones[2]:tones[0]);}veil(p,0,y,p.w,3,.3);}
function banner(p,x,y,w,h,c,trim=C.gold){box(p,x,y,w,h,c);box(p,x,y,w,1,trim);for(let i=0;i<w;i++)if(Math.abs(i-w/2+.5)<w/4)p.set(x+i,y+h,c);box(p,x+w/2-1,y+3,2,3,trim);}
function pits(W,H){
  const p=new Px(W,H),hz=Math.round(H*.34),sy=Math.round(H*.6);backdrop(p,W,H,hz);
  for(let y=hz;y<sy;y++)for(let x=0;x<W;x++)p.set(x,y,hash(x,y,3)>.85?C.near2:C.near);
  // A few low huts, and a crowd that stands where it can.
  for(let x=10,i=0;x<W;x+=88,i++){const w=30+Math.round(hash(i,1,2)*10),h=17;box(p,x,hz-6,w,h,WOOD[2]);for(let k=3;k<w;k+=5)box(p,x+k,hz-6,1,h,WOOD[1]);for(let k=0;k<8;k++)box(p,x-3+k,hz-7-k,w+6-k*2,1,k%2?C.sand3:C.sand2);box(p,x+w/2-3,hz+1,7,10,C.dark2);}
  for(let r=0;r<2;r++)for(let x=2+r*4;x<W;x+=8){if(hash(x,r,31)<(r?.34:.5))continue;fan(p,x+Math.round(hash(x,r,6)*3),sy-23+r*6,x*3+r,DULL,8);}
  // The fence: rough posts of different lengths and two rails that do not quite meet.
  for(let x=0,i=0;x<W;x+=9,i++){const h=12+Math.round(hash(i,2,9)*5);box(p,x+3,sy-h,3,h+1,WOOD[2]);box(p,x+3,sy-h,1,h+1,WOOD[3]);p.set(x+4,sy-h-1,WOOD[3]);}
  for(let x=0;x<W;x++){const k=Math.floor(x/36),d=Math.round(hash(k,4,4)*2);box(p,x,sy-9+d,1,2,x%36===0?WOOD[0]:WOOD[3]);box(p,x,sy-4+(d?0:1),1,2,x%36===35?WOOD[0]:WOOD[2]);}
  ground(p,sy,[MUD[0],MUD[2],MUD[1]],MUD[3]);
  for(const q of [.12,.82])for(let i=0;i<26;i++)for(let j=0;j<4;j++)if((i-13)**2/160+(j-2)**2/4<1)p.set(Math.round(W*q)+i,sy+14+j,j<2?MUD[3]:C.far); // Puddles.
  for(const x of [6,W-15]){box(p,x,sy-3,10,13,WOOD[2]);box(p,x,sy,10,1,C.stone0);box(p,x,sy+6,10,1,C.stone0);box(p,x+1,sy-4,8,1,WOOD[4]);}
  return {p,hz,fires:[[W*.27,sy-19],[W*.73,sy-19]].map(a=>a.map(Math.round)),post:WOOD[1]};
}
function provincial(W,H){
  const p=new Px(W,H),hz=Math.round(H*.3),sy=Math.round(H*.57);backdrop(p,W,H,hz);
  for(let x=8;x<W;x+=43)cypress(p,x,hz+2,17+Math.round(hash(x,2,3)*7));
  const y0=hz-2,rows=2,rh=Math.floor((sy-8-y0)/rows);box(p,0,y0-2,W,sy-y0,C.stone1);
  for(let r=0;r<rows;r++){const y=y0+r*rh;box(p,0,y+rh-2,W,2,C.stone0);box(p,0,y+rh-2,W,1,C.stone2);for(let x=(r%2)*3;x<W;x+=6)if(hash(x,r,41)>.22)fan(p,x,y-2,x*5+r,COATS,rh-3);}
  for(let x=0;x<W;x++)for(let y=sy-8;y<sy;y++)p.set(x,y,y===sy-8?C.wall3:(y-sy+8)%4===3||(x+((y-sy+8)>>2)%2*6)%12===0?C.stone0:C.stone2);
  // Posts with the colours of the region.
  for(let x=Math.round(W%64/2)+10,i=0;x<W;x+=64,i++){box(p,x,y0-14,2,sy-y0+10,WOOD[1]);banner(p,x+2,y0-13,11,17,i%2?C.water:C.leaf1);}
  ground(p,sy,[C.sand2,C.sand,C.sand3],C.sand3);
  return {p,hz,fires:[[W*.32,sy-14],[W*.68,sy-14]].map(a=>a.map(Math.round)),post:WOOD[1]};
}
// The arena every match has today.
const grand=(W,H,time)=>({p:Art.arenaBack(W,H,time),done:true});
function imperial(W,H){
  const p=new Px(W,H),sy=Math.round(H*.6),top=Math.round(H*.27),cx=Math.round(W/2);
  // Far wall: an arcade with a statue in every other arch, under an awning of the emperor's purple.
  for(let y=0;y<top;y++)for(let x=0;x<W;x++)p.set(x,y,hash(x,y,4)>.93?C.wall3:C.wall2);
  const wins=[];
  for(let x=cx%20-20,i=0;x<W;x+=20,i++){arch(p,x+3,6,13,top-7,C.dark2,C.gold);wins.push([x+3,6,13,top-7]);if(i%2){box(p,x+8,11,3,3,C.stone2);box(p,x+7,14,5,6,C.stone2);box(p,x+10,14,2,6,C.stone1);}column(p,x-1,5,top-5);}
  for(let x=0;x<W;x++){const sag=Math.round(Math.abs(Math.sin((x-cx)*Math.PI/40))*4);for(let y=0;y<4+sag;y++)p.set(x,y,Math.floor((x-cx+800)/20)%2?VIOLET[1]:C.wall3);p.set(x,4+sag,C.gold);}
  const y0=top,rows=4,rh=(sy-9-y0)/rows;box(p,0,y0,W,sy-y0,C.dark2);
  for(let r=0;r<rows;r++){const y=Math.round(y0+r*rh);for(let x=(r%2)*2;x<W;x+=5)if(hash(x,r,12)>.05)fan(p,x,y-1,x*7+r,COATS,Math.round(rh)-3);box(p,0,Math.round(y+rh)-1,W,1,C.gold);veil(p,0,y-1,W,rh,.2-r*.05);}
  // Marble wall with gold eagles' wings, and the box of the emperor above it.
  box(p,0,sy-9,W,9,C.wall3);box(p,0,sy-10,W,2,C.gold);box(p,0,sy-2,W,2,C.stone1);
  for(let x=cx%28;x<W;x+=28)for(let i=-6;i<=6;i++)p.set(x+i,sy-6+Math.round(Math.abs(i)<2?1:-Math.abs(i)/4),C.gold);
  const bw=30,by=sy-9;box(p,cx-bw,by-24,bw*2,26,VIOLET[0]);veil(p,cx-bw,by-24,bw*2,8,.35,C.dark);box(p,cx-bw-1,by-2,bw*2+2,3,C.wall3);box(p,cx-bw-1,by+1,bw*2+2,1,C.gold);
  for(let i=0;i<11;i++)box(p,cx-bw-3+i*1.4,by-25-i,bw*2+6-i*2.8,1,i%3===0?C.gold:VIOLET[i%3===1?1:2]);
  for(const x of [-bw,-bw+13,bw-16,bw-4])column(p,cx+x,by-24,24);
  // The emperor, a guard on each side.
  box(p,cx-5,by-14,10,12,C.gold);box(p,cx-3,by-10,6,9,VIOLET[2]);box(p,cx-2,by-14,4,4,C.wall0);box(p,cx-2,by-15,4,1,C.gold);
  for(const s of[-1,1]){box(p,cx+s*13-2,by-9,4,8,C.red);box(p,cx+s*13-1,by-13,3,4,C.gold);box(p,cx+s*17,by-19,1,18,C.stone2);}
  for(const s of[-1,1]){banner(p,Math.round(cx+s*(bw+16))-6,sy-30,12,21,C.red);if(W>230)banner(p,Math.round(cx+s*(bw+70))-6,sy-30,12,21,C.red);}
  ground(p,sy,[C.pale,C.wall3,C.sand],C.sand2);
  for(let i=0;i<W/4;i++){const x=Math.round(hash(i,1,77)*W),y=Math.round(H*.12+hash(i,2,77)*H*.86);p.set(x,y,i%3?C.red:C.white);if(i%2)p.set(x+1,y,C.roof3);} // Petals.
  return {p,hz:0,wins,fires:[[cx-bw-8,by-13],[cx+bw+8,by-13],[W*.1,by-13],[W*.9,by-13]].map(a=>a.map(Math.round))};
}
const INSIDE=[pits,provincial,grand,imperial];
// The arena of a level, 0 to 3, empty of fighters.
function inside(n,W,H,time){
  const v=INSIDE[n](W,H,time);if(v.done)return v.p;
  const {p}=v;for(const [x,y] of v.fires)box(p,x,y+2,2,n===3?14:19,v.post||C.gold);
  if(time!=='day')darken(p,time,{horizon:v.hz,windows:v.wins||[],fires:v.fires,lights:[...v.fires.map(f=>[f[0],f[1],36,.8]),[W/2,H*.86,Math.max(W*.42,90),[.75,.95,1.1,1.3][n]]]});
  return p;
}
/* ---- The road: from the ditch outside a village to the Colosseum on its hill ----
   spots: where each venue stands, as a part of the picture. */
function road(W,H){
  const p=new Px(W,H),hz=Math.round(H*.2);backdrop(p,W,H,hz);
  const spots=[[.27,.9],[.72,.7],[.27,.5],[.63,.25]].map(([x,y])=>[x*W,y*H]);
  // Hills, one in front of the other, darker green the nearer.
  const hills=[[.17,C.mid,C.far],[.36,C.near,C.mid],[.56,C.near2,C.near],[.77,C.leaf0,C.near2]];
  hills.forEach(([y,c,edge],k)=>{for(let x=0;x<W;x++){const top=Math.round(H*y+Math.sin(x/W*5+k*2.1)*H*.018+noise(x*.05,k,4)*7);for(let j=top;j<H;j++)p.set(x,j,j<top+2?edge:hash(x,j,k)>.9?edge:c);}});
  // The way up, wide and trodden below, paved near the top.
  const way=[[.02,.985],[.27,.925],[.62,.83],[.72,.725],[.5,.61],[.24,.525],[.3,.42],[.55,.36],[.63,.27]],P=t=>{const u=t*(way.length-1),i=Math.min(way.length-2,Math.floor(u)),f=u-i,g=n=>way[clamp(n,0,way.length-1)],h=k=>{const [a,b,c,d]=[g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k]];return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f);};return [h(0)*W,h(1)*H];};
  for(let i=0;i<=1400;i++){const t=i/1400,[x,y]=P(t),r=lerp(7,3,t);for(let a=-r;a<=r;a++)for(let b=-r*.45;b<=r*.45;b++)if(a*a/(r*r)+b*b/(r*r*.2)<1){const X=Math.round(x+a),Y=Math.round(y+b);p.set(X,Y,t>.72?hash(X>>1,Y,5)>.5?C.stone2:C.wall1:t>.4?hash(X,Y,5)>.8?C.sand3:C.sand2:hash(X,Y,5)>.7?MUD[2]:MUD[0]);}}
  for(let i=0;i<70;i++){const x=hash(i,1,60)*W,y=H*(.4+hash(i,2,60)*.58);if(spots.some(s=>Math.abs(x-s[0])<W*.23&&y>s[1]-H*.13&&y<s[1]+H*.04)||Array.from({length:60},(_,k)=>P(k/59)).some(q=>Math.hypot(q[0]-x,(q[1]-y)*1.6)<13))continue;const k=.6+y/H*.7;i%3?cypress(p,x,y,Math.round(17*k)):bush(p,Math.round(x),Math.round(y),Math.round(4*k));}
  // The Pits: a hole in the ground, a fence round it and two huts.
  {const [x,y]=spots[0],a=W*.15,b=H*.03;for(let j=-b*1.5;j<=b*1.5;j++)for(let i=-a*1.2;i<=a*1.2;i++){const q=i*i/(a*a)+j*j/(b*b);if(q<1.35)p.set(Math.round(x+i),Math.round(y+j),q<.8?(j<-b*.45?MUD[3]:MUD[0]):MUD[1]);}
   for(const back of [1,0]){for(let k=0;k<30;k++){const t=k/30*Math.PI*2,s=Math.sin(t);if((s<0)!==!!back)continue;const X=x+Math.cos(t)*a*1.06,Y=y+s*b*1.1;box(p,X,Y-7,2,8,WOOD[3]);box(p,X-4,Y-5,9,1,WOOD[2]);if(back&&k%2)fan(p,Math.round(X)-2,Math.round(Y)-13,k*9,DULL,6);}
     if(back)for(const s of[-1,1]){box(p,x+s*5-1,y-7,3,6,s>0?C.red:C.water);box(p,x+s*5-1,y-9,2,2,C.wall0);}}
   for(const [X,w] of [[x-a*1.35,22],[x+a*1.05,18]]){const Y=y-b*1.2;box(p,X,Y-9,w,11,WOOD[2]);for(let k=0;k<7;k++)box(p,X-3+k,Y-10-k,w+6-k*2,1,k%2?C.sand3:C.sand2);box(p,X+w/2-2,Y-4,5,6,C.dark2);}}
  // A provincial arena: a bowl of timber and stone.
  {const [x,y]=spots[1],w=W*.4,h=H*.06;const X=x-w/2;veil(p,X+w-2,y-h*.7,6,h*.7,.25);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=(i+.5-w/2)/(w/2),s=1-Math.sqrt(1-u*u*.98);if(j<h*.2*s||j>h-h*.14*s)continue;const lit=u>.5?0:u<-.3?2:1,post=Math.floor((Math.asin(clamp(u,-1,1))/Math.PI+.5)*17*4)%4===0,low=j>h*.55;let c=low?[C.stone0,C.stone1,C.stone2][lit]:post?WOOD[4]:[WOOD[1],WOOD[2],WOOD[3]][lit];if(j<h*.2*s+2)c=C.sand2;if(low&&j<h*.55+1.5)c=C.stone2;p.set(Math.round(X+i),Math.round(y-h+j),c);}
   arch(p,x-5,y-14,10,14,C.dark2,C.stone2);for(let i=0;i<4;i++){const u=(i-1.5)*.5,X2=Math.round(x+u*w/2);box(p,X2,y-h-7,1,9,C.dark2);box(p,X2+1,y-h-7,5,4,i%2?C.water:C.leaf2);}}
  // A grand arena, then the Colosseum with the city at its feet.
  {const [x,y]=spots[2];amphitheatre(p,x-W*.215,y,W*.43,H*.095);}
  {const [x,y]=spots[3];for(let i=0;i<15;i++){const X=x-W*.44+i*W*.057,h=8+hash(i,3,8)*9;hall(p,X,y+3-Math.abs(i-7)*.4,W*.06,h+6);}
   for(const s of[-1,1])for(let k=0;k<2;k++)cypress(p,x+s*(W*.29+k*9),y+3,19);
   amphitheatre(p,x-W*.27,y,W*.54,H*.155);const top=y-H*.155;for(let i=-3;i<=3;i++){const X=Math.round(x+i*W*.07);box(p,X,top-13+Math.abs(i),1,14,C.gold);box(p,X+1,top-13+Math.abs(i),7,5,VIOLET[1]);box(p,X+1,top-13+Math.abs(i),7,1,C.gold);}}
  return {p,spots:spots.map(([x,y])=>[x/W,y/H])};
}
return {inside,road};
})();
