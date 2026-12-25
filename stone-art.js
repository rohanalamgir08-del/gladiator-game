/* The courtyard and its statues, drawn from the same figures as the arena, but in one material.
   Borrows the drawing tools of art.js and needs a browser canvas. */
const StoneArt=(()=>{
'use strict';
const {Px,RAMP,C,hex,hash,fbm,box,veil,arch,figure,backdrop,column,roof,cypress,amphora}=Art.kit;
const STUFF=Object.fromEntries(Object.entries({
  marble:'#4d4654 #837c8a #b1aaae #d6d0ca #efeae0 #fffdf4',
  bronze:'#1d2623 #3d4a3b #7c5a2b #ab7b39 #d6a957 #f7dd92',
  gold:'#6b2f14 #a85f1c #e09a26 #ffc93f #ffe67d #fffbd6'
}).map(([k,v])=>[k,v.split(' ').map(hex)]));
// GAP between two statues, EDGE from the first to the wall, H the height and TOP the upper side of a plinth.
const GAP=96,EDGE=58,H=196,TOP=142,SIZE=84;
const statues=new Map();
// Everything on the figure takes the colours of the stone while it is drawn.
function statue(f,stone,pose){
  const key=[f.id,stone,pose].join();if(statues.has(key))return statues.get(key);
  const p=new Px(SIZE,SIZE),kept={...RAMP};
  for(const k in RAMP)RAMP[k]=STUFF[stone];
  try{figure(p,Art.look(f),SIZE/2,SIZE-6,1,Art.POSE[pose]);}finally{Object.assign(RAMP,kept);}
  statues.set(key,p);return p;
}
// Lays a drawing over another, leaving out what is empty.
function lay(p,q,x,y){for(let j=0;j<q.h;j++)for(let i=0;i<q.w;i++){const k=(j*q.w+i)*4;if(q.d[k+3]>200)p.set(x+i,y+j,[q.d[k],q.d[k+1],q.d[k+2]]);}}
function plinth(p,x,y,carved){
  const S=STUFF.marble;veil(p,x-20,y+25,46,5,.35);
  box(p,x-18,y,36,4,S[4]);box(p,x-18,y+3,36,1,S[1]);box(p,x-15,y+4,30,20,S[3]);box(p,x+9,y+4,6,20,S[2]);box(p,x-15,y+4,30,1,S[1]);box(p,x-18,y+24,36,5,S[4]);box(p,x-18,y+28,36,1,S[1]);
  if(carved)for(const [j,w] of [[9,18],[13,22],[17,12]])box(p,x-w/2-1,y+j,w,1,S[0]);
}
const at=i=>EDGE+i*GAP,width=n=>EDGE*2+GAP*(n-1);
// The courtyard with room for n statues. list: {f, stone, pose} for those that stand.
function yard(n,list){
  const W=width(n),p=new Px(W,H);
  backdrop(p,W,H,62);for(let x=14;x<W;x+=48)cypress(p,x,66,26+Math.round(hash(x,2,3)*10));
  // A covered walk with a dark red wall, so that pale stone stands out.
  box(p,0,60,W,64,C.dado0);for(let y=60;y<124;y++)for(let x=0;x<W;x++)if(hash(x,y,4)>.95)p.set(x,y,C.dado1);
  box(p,0,106,W,18,C.dark2);box(p,0,105,W,1,C.gold);veil(p,0,60,W,14,.45);
  for(let i=0;i<n;i++)arch(p,at(i)-24,66,48,58,C.dark2,C.gold);
  roof(p,-4,48,W+8,11);
  for(let i=0;i<=n;i++)for(const o of [-5,3])column(p,EDGE-GAP/2+i*GAP+o,60,66);
  for(let y=124;y<H;y++)for(let x=0;x<W;x++){const r=Math.floor((y-124)/9),line=(y-124)%9===0||(x+(r%2)*13)%26===0,q=fbm(x*.05,y*.09,8);p.set(x,y,line?C.sand3:q>.6?C.stone2:q<.36?C.wall2:C.wall1);}
  veil(p,0,124,W,4,.3);
  for(let i=0;i<n;i++){if(i){amphora(p,at(i)-GAP/2,150);veil(p,at(i)-GAP/2-2,150,8,1,.3);}plinth(p,at(i),TOP,list[i]);if(list[i])lay(p,statue(list[i].f,list[i].stone,list[i].pose),at(i)-SIZE/2,TOP-SIZE+6);}
  return p;
}
// One statue in its arch, to look at while it is made.
function model(f,stone,pose){
  const p=new Px(110,122);
  for(let y=0;y<122;y++)for(let x=0;x<110;x++)p.set(x,y,y>104?C.wall1:hash(x,y,4)>.95?C.dado1:C.dado0);
  arch(p,20,6,70,98,C.dark2,C.gold);plinth(p,55,86,true);lay(p,statue(f,stone,pose),13,8);return p;
}
return {H,at,width,yard,model};
})();
