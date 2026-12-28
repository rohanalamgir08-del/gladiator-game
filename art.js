/* Original pixel art, drawn by code: the school, everybody in the arena, and the portraits of those for whom there is no
   drawn face yet. The other portraits are put together from drawn pieces by portrait-art.js.
   Placeholder art to set the mood until final art exists. Needs a browser canvas. */
const Art=(()=>{
'use strict';
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const RAMP=Object.fromEntries(Object.entries({
  bronze:'#3a1d1e #6e3b25 #a5642c #d49a3f #f3cd6b #fff3b8',
  iron:'#232033 #45445c #6f7488 #9ea7b3 #cfd6d6 #ffffff',
  gold:'#5a2b1a #94521e #cf8a26 #f2bd3f #ffe27a #fff8cf',
  skin1:'#4a1f24 #85402f #b96a42 #dc9560 #f0bb86 #fbd9ab',
  skin2:'#2f1420 #57281f #844427 #ad673a #cf8f58 #e8b782',
  skin3:'#1f0f1a #3b1c1c #5d2f22 #81482d #a5673f #c88d5c',
  red:'#3c0d1d #6f1424 #a3202a #d13a30 #ee6a47 #ffa474',
  blue:'#161a3d #24346b #305b9a #4588c2 #7fbcdc #c4e8ee',
  teal:'#0f2c35 #17504f #25786a #46a383 #86cba0 #cdeec2',
  purple:'#25103a #45205c #6e337f #9c539d #c883b8 #ecbcd4',
  cream:'#5b3a3c #977058 #c9a67c #e8d1a2 #f8ebc8 #fffbea',
  palm:'#1d3a1c #2f6b2c #4c9a48 #7cc05a #b3dc7a #e4f5b0',
  leather:'#26121a #47231f #6e3a27 #965735 #bd7f4f #dcab78',
  hair1:'#160d17 #291a22 #432b2b #644238 #876049 #ac8462',
  hair2:'#44181a #7a3020 #ad5427 #d58239 #f0b35c #ffdc95',
  hair3:'#2b2932 #55525e #83808a #aeaab0 #d3cfcf #f3efe8',
  hair4:'#0b0a12 #15131f #221f2e #36334a #54516d #7d7b97',
  hair5:'#4a2a1c #85582c #b98a42 #dcb564 #f1d68e #fff0c0',
  wood:'#2b1620 #4f2a26 #7b4830 #a56c40 #c9965d #e6bf87'
}).map(([k,v])=>[k,v.split(' ').map(hex)]));
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16-.5);
const LX=-.56,LY=-.6,LZ=.57;
const hash=(x,y,s=0)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,2147483647)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296;};
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
function noise(x,y,s=0){const X=Math.floor(x),Y=Math.floor(y),f=x-X,g=y-Y,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hash(X,Y,s),hash(X+1,Y,s),u),lerp(hash(X,Y+1,s),hash(X+1,Y+1,s),u),v);}
const fbm=(x,y,s=0)=>noise(x,y,s)*.53+noise(x*2.1,y*2.1,s+1)*.28+noise(x*4.3,y*4.3,s+2)*.19;

class Px{
  constructor(w,h,s=1){this.w=w=Math.max(1,Math.round(w));this.h=h=Math.max(1,Math.round(h));this.s=s;this.ox=0;this.oy=0;this.flip=1;this.d=new Uint8ClampedArray(w*h*4);}
  set(x,y,c,a=1){if(x<0||y<0||x>=this.w||y>=this.h)return;const i=(y*this.w+x)*4,d=this.d;if(a>=1){d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}else{d[i]+=(c[0]-d[i])*a;d[i+1]+=(c[1]-d[i+1])*a;d[i+2]+=(c[2]-d[i+2])*a;d[i+3]=Math.max(d[i+3],a*255);}}
  // f(x,y) in drawing units returns a tone from 0 to 1, or -1 for outside.
  shape(x0,y0,x1,y1,f,ramp,o={}){
    const S=this.s,fl=this.flip,ox=this.ox,oy=this.oy;let a=fl>0?ox+x0:ox-x1,b=fl>0?ox+x1:ox-x0;
    const X0=Math.max(0,Math.floor(a*S)),X1=Math.min(this.w-1,Math.ceil(b*S)),Y0=Math.max(0,Math.floor((oy+y0)*S)),Y1=Math.min(this.h-1,Math.ceil((oy+y1)*S));
    const n=ramp.length-1,line=o.line!==0,lw=S>=3?2:1,W=X1-X0+1;if(W<1||Y1<Y0)return;
    const at=(px,py)=>f(((px+.5)/S-ox)*fl,(py+.5)/S-oy);
    const T=new Float32Array(W*(Y1-Y0+1));
    for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++)T[(y-Y0)*W+x-X0]=at(x,y);
    const g=(x,y)=>x<X0||x>X1||y<Y0||y>Y1?at(x,y):T[(y-Y0)*W+x-X0];
    for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const t=T[(y-Y0)*W+x-X0];if(t<0)continue;
      if(line&&(g(x-lw,y)<0||g(x+lw,y)<0||g(x,y-lw)<0||g(x,y+lw)<0)){this.set(x,y,ramp[o.soft?1:0],o.a);continue;}
      this.set(x,y,ramp[Math.round(clamp(t*n+BAYER[(y&3)*4+(x&3)]*(o.dither??.7),line?1:0,n))],o.a);}
  }
  ell(cx,cy,rx,ry,ramp,o={}){const c=Math.cos(o.rot||0),s=Math.sin(o.rot||0),r=Math.max(rx,ry),clip=o.clip;
    this.shape(cx-r,cy-r,cx+r,cy+r,(x,y)=>{const dx=x-cx,dy=y-cy,u=(dx*c+dy*s)/rx,v=(-dx*s+dy*c)/ry,q=u*u+v*v;if(q>1||clip&&!clip(x,y))return-1;
      const nx=u*c-v*s,ny=u*s+v*c;return tone((nx*this.flip)*LX+ny*LY+Math.sqrt(1-q)*LZ,o);},ramp,o);}
  cap(x1,y1,x2,y2,r1,r2,ramp,o={}){const dx=x2-x1,dy=y2-y1,L=dx*dx+dy*dy||1e-6,m=Math.max(r1,r2);
    this.shape(Math.min(x1,x2)-m,Math.min(y1,y2)-m,Math.max(x1,x2)+m,Math.max(y1,y2)+m,(x,y)=>{const t=clamp(((x-x1)*dx+(y-y1)*dy)/L),r=lerp(r1,r2,t),ex=(x-x1-dx*t)/r,ey=(y-y1-dy*t)/r,q=ex*ex+ey*ey;
      return q>1?-1:tone(ex*this.flip*LX+ey*LY+Math.sqrt(1-q)*LZ,o);},ramp,o);}
  poly(p,ramp,o={}){const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),t=o.t??.6;
    this.shape(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),(x,y)=>{let k=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])k=!k;}return k?(typeof t==='function'?t(x,y):t):-1;},ramp,o);}
  rect(x,y,w,h,ramp,o={}){const t=o.t??.6;this.shape(x,y,x+w,y+h,(u,v)=>u>=x&&u<x+w&&v>=y&&v<y+h?(typeof t==='function'?t(u,v):t):-1,ramp,o);}
  img(){return new ImageData(this.d,this.w,this.h);}
  to(cv){cv.width=this.w;cv.height=this.h;cv.getContext('2d').putImageData(this.img(),0,0);return cv;}
}
const tone=(l,o)=>{let t=(o.amb??.34)+l*(o.k??.62);if(o.spec&&l>.86)t+=(l-.86)*o.spec;return clamp(t+(o.add||0));};
const METAL={k:.72,amb:.26,spec:2.4};

/* ---- Portraits: 96 by 112 units ---- */

// The starting school's looks are chosen by hand; everyone else gets one from their id, so it never changes.
// Outside the arena nobody wears a helmet, so that a face can be known again.
const CHOSEN={
  cassian:{skin:'skin1',cloth:'red',metal:'bronze',plume:'red'},
  tavia:{skin:'skin2',cloth:'teal',metal:'bronze',hair:'hair1',wrap:1,style:'bun'},
  maro:{skin:'skin3',cloth:'purple',metal:'gold',plume:'purple'},
  lyra:{skin:'skin1',cloth:'blue',metal:'iron',hair:'hair2',wrap:1,style:'braids'},
  sila:{skin:'skin2',cloth:'teal',metal:'bronze',plume:'teal',wrap:1},
  oren:{skin:'skin1',cloth:'red',metal:'iron',plume:'red'},
  vira:{skin:'skin3',cloth:'gold',metal:'bronze',hair:'hair1',wrap:1,style:'crop'},
  renn:{skin:'skin2',cloth:'blue',metal:'gold',plume:'cream'}
};
const KIND={bulwark:'Murmillo',vanguard:'Retiarius',thraex:'Thraex',secutor:'Secutor',dimachaerus:'Dimachaerus',hoplomachus:'Hoplomachus'};
const BAREHEADED=['vanguard','dimachaerus'],GREY_FROM=36;
const smooth=f=>People.female(f);
const seedOf=id=>[...id].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,7);
// The colours of somebody's helmet.
const crest=id=>{const {metal,plume}=look({id});return {metal,plume};};
// How somebody looks in the arena: hair only where the class wears no helmet.
function look(f){
  const seed=seedOf(f.id),pick=(list,n,from=seed)=>list[Math.floor(hash(from,n,17)*list.length)];
  const own=CHOSEN[f.id]||{skin:CHOSEN[f.kin?.id]?.skin||pick(['skin1','skin2','skin3'],1,f.kin?seedOf(f.kin.id):seed),cloth:pick(['red','blue','teal','purple','gold','cream'],2),metal:pick(['bronze','iron','gold'],3),plume:pick(['red','blue','teal','purple','cream'],4),wrap:hash(seed,5,17)<.45,
    ...(BAREHEADED.includes(f.loadout)?{hair:pick(['hair1','hair1','hair2'],6),style:pick(['bun','braids','crop','beard'],7)}:{})};
  if(f.heirloom)Object.assign(own,crest(f.kin.id)); // The helmet of a parent keeps its colours.
  const F={...own,cls:KIND[f.loadout],physique:Body.of(f)};
  const school=house(f);
  if(school)F.cloth='school-'+Emblem.arms(school).one;
  if(F.style==='beard'){if(smooth(f))F.style='crop';else F.wrap=false;}
  if(F.hair&&f.age>=GREY_FROM)F.hair='hair3';
  return F;
}
let career=()=>null; // The save, for what is going on around somebody.
const house=f=>{
  const s=career();
  if(!s||!f.schoolId||typeof Emblem==='undefined')return null;
  return f.schoolId===s.school.id?s.school:s.schools?.[f.schoolId];
};
const during=get=>{
  career=get;
  if(typeof Emblem==='undefined')return;
  // The same colour steps dye both the tunic and the arena skirt.
  for(const [name,paint] of Object.entries(Emblem.PAINT)){
    const [shade,base,light]=paint.map(hex),darker=k=>shade.map(c=>Math.round(c*k));
    PortraitArt.WOOL['school-'+name]=RAMP['school-'+name]=[darker(.32),darker(.65),shade,base,light,light.map(c=>Math.round(c*.78+55))];
  }
};
// Stamp the two standards once on the venue backdrop, behind the moving figures.
function standards(back,fighters,time){
  const s=career();
  fighters.forEach((f,i)=>{
    const h=house(f);if(!h)return;
    const cv=document.createElement('canvas');cv.width=20;cv.height=28;
    const ctx=cv.getContext('2d');ctx.drawImage(Emblem.banner(s,h),0,0,20,28);
    const pixels=ctx.getImageData(0,0,20,28).data,left=i?back.w-24:4;
    const light=time==='day'?1:time==='dusk'?.86:.7;
    for(let j=0;j<pixels.length;j+=4)if(pixels[j+3])
      back.set(left+(j/4)%20,2+Math.floor(j/80),[pixels[j]*light,pixels[j+1]*light,pixels[j+2]*light],pixels[j+3]/255);
  });
}
/* The bare face of a portrait. Everything but the expression follows from the id, like the rest of the look, so nobody ever
   changes into somebody else. Family share skin, hair, eyes and the shape of the face. */
function features(f){
  const F=look(f),seed=seedOf(f.id),blood=f.kin?seedOf(f.kin.id):seed,pick=(list,n,from=seed)=>list[Math.floor(hash(from,n,17)*list.length)];
  // The brows and the mouth, and which painting of this face would show it best; see expression.js.
  const {looks,brow,smile}=Expression.of(f,career()),age=f.age||20;
  F.hair??=age>=GREY_FROM?'hair3':pick(['hair1','hair1','hair4','hair4','hair2','hair5'],8,blood);
  F.style??=pick(['bun','braids','crop','curls','curls','long','shaved','topknot'],9);
  if(F.style==='beard'){F.style='crop';F.chin='full';} // Beards once came with one kind of hair.
  F.chin??=smooth(f)?'':pick(['','','','full','short','moustache'],10);
  const out={...F,looks,brow,smile,jaw:pick([-1.6,-.6,.4,1.6],11,blood),nose:pick([-.7,0,.9],12,blood),eyes:pick(['hair1','hair1','leather','teal','blue'],13,blood),
    band:pick(['metal','cloth','','' ],14),paint:hash(seed,15,17)<.16,spots:hash(seed,16,17)<.18,ring:hash(seed,17,17)<.22,lines:age>=33?2:age>=29?1:0,...worn(f,seed)};
  const art=recipe(f,out);
  // A fixed moustache cannot follow a moving upper lip. Keep the brow expression.
  if(['moustache','full-short','full-long'].includes(art?.beard)){
    out.looks=looks.filter(k=>k!=='soft'&&k!=='grin');
    out.smile=Math.min(0,smile);
  }
  return art?{...out,art}:out;
}
/* The drawn pieces for a face, or null where there are none yet (portrait-art.js says how they are put together). The look
   stays what it was: the same kind of hair, beard, skin and cloth as far as there is a piece for it. Family share the head,
   how it is built and the colours. */
const TONES={skin1:['tan','fair','pale'],skin2:['olive','bronze','tan'],skin3:['dark','deep']},DYES={hair1:'brown',hair2:'red',hair3:'grey',hair4:'black',hair5:'blond'},WOOLS={gold:'ochre',teal:'green'};
// What somebody wears of all they have earned: the first two of these. Their page tells of the rest.
const SHOWN=['laurel','patch','torque','ribbon','paint','ink','tablet','streak'];
/* Features any face can have. Freckles and the colour of the eyes run in a family. In a hundred with each skin, so many have
   that colour; the first takes the rest. */
const IRISES={skin1:{brown:0,dark:28,hazel:9,blue:8,green:5,grey:5,amber:3},skin2:{dark:0,brown:36,hazel:6,amber:5,green:3},skin3:{dark:0,brown:18,amber:4,hazel:2}},FRECKLED={skin1:14,skin2:6,skin3:2};
function eyesOf(skin,roll){const [[rest],...others]=Object.entries(IRISES[skin]);for(const [k,n] of others)if((roll-=n)<0)return k;return rest;}
// The head that shows the expression: the first painting of it that this face has, or else the ordinary one.
function headOf(F){const faces=PortraitArt.trait(F.art.head,'faces')||{};return faces[(F.looks||[]).find(k=>faces[k])]||F.art.head;}
function recipe(f,F){
  const frame=smooth(f)?'woman':'man';if(!PortraitArt.ready(frame))return null;
  const blood=f.kin?.id||f.id,pick=(list,n,from=seedOf(blood))=>list[Math.floor(hash(from,n,17)*list.length)],{piece,head,trait}=PortraitArt,seed=seedOf(f.id),she=frame==='woman';
  // Reserve the new paintings for new arrivals. Use the same roll at every age.
  let face=head(frame,blood,F.lines>1);
  if(she&&f.gender==='female'){
    // Only the two heavy-armour classes draw from the heavyweight portrait pool.
    const heavyClass=f.loadout==='bulwark'||f.loadout==='secutor';
    const power=heavyClass?({massive:.66,stocky:.44,muscular:.31}[F.physique]??.09):0;
    const roll=hash(seedOf(blood),71,17);
    if(roll<power)face=pick(['titaness','brawler'],72);
    else if(roll<power+.08)face='regal';
    if(F.lines>1)face=trait(face,'older')||face;
  }
  const shown=SHOWN.filter(k=>F.worn?.split(' ').includes(k)).slice(0,2),own=(list,n)=>pick(list,n,seed);
  // Wounds: a place for each, none under a patch.
  const free=PortraitArt.SCARS.map((_,i)=>i).filter(i=>!shown.includes('patch')||![0,2,8].includes(i)),first=Math.floor(hash(seed,26,17)*free.length);
  const scars=(F.scars||[]).map((_,i)=>free[(first+i*(1+Math.floor(hash(seed,27,17)*(free.length-1))))%free.length]);
  const strong=['titaness','brawler','titaness-older'].includes(face);
  const jaw=strong||face==='regal'?0:pick(she?[-3,-2,-1,-1]:[-2,-1,0,1,2],22)+trait(face,'wide');
  return {head:face,cloth:strong?'tunic-high':piece('cloth',frame,f.id),hair:F.style==='shaved'&&!she?'':piece('hair',frame,f.id,F.style,false,f.age||20),beard:F.chin?piece('beard',frame,f.id,F.chin,true):'',
    skin:pick(TONES[F.skin],20),dye:DYES[F.hair],wool:WOOLS[F.cloth]||F.cloth,tall:pick([-2,-1,0,1,2,3],21),jaw,
    // A broad jaw sits on a strong neck, and a narrow one on a slim neck, more or less.
    neck:strong?2:Math.max(-3,Math.min(2,Math.round((jaw+(she?2:0))*.6)+trait(face,'neck')+pick([-1,0,1],28,seed))),
    iris:eyesOf(F.skin,hash(seedOf(blood),29,17)*100),freckles:hash(seedOf(blood),30,17)*100<FRECKLED[F.skin],
    ears:F.ears?piece('ears',frame,f.id):'',side:F.ears===1?(hash(seed,32,17)<.5?-1:1):0,
    // Brows are their own, whoever they are related to.
    thick:Math.min(1,own(she?[-1,0,0]:[-1,0,0,1],23)+trait(face,'thick')),lift:own([-1,0,0,1],24),faint:own([-1,0,1,2],25),shown,scars,who:f.id};
}
// F.helm: '' for the bare face, 'down' for the closed helmet of the arena, 'up' for its visor pushed over the brow. With
// one of the last two everything stands lower, so that the crest has room; classes without a helmet keep their face.
const ROOM=13;
function portrait(F,S=1){
  const p=new Px(96*S,112*S,S);p.oy=F.helm?ROOM:0;return body(p,F);
}
// Everything of a portrait, on a canvas that has its place and scale already.
function body(p,F){
  const S=p.s,sk=RAMP[F.art&&!F.helm?F.art.skin:F.skin],cl=RAMP[F.cloth],me=RAMP[F.metal],pl=RAMP[F.plume||'red'],le=RAMP.leather,ir=RAMP.iron,k=F.cls;
  // Behind the body
  if(k==='Retiarius'){p.cap(11,20,17,112,1.7,1.7,RAMP.wood);for(const x of[4,10.6,17]){p.cap(x,4,x+(x-10.6)*-.05,20,1.5,1.5,me,METAL);p.poly([[x-3,7],[x,-1],[x+3,7]],me,{t:.8});}p.cap(4,20,17.5,20,1.6,1.6,me,METAL);}
  if(k==='Hoplomachus'){p.cap(10,16,15,112,1.7,1.7,RAMP.wood);p.poly([[5,17],[9.5,0],[14.5,17],[10,21]],ir,{t:x=>x<9.8?.9:.5});}
  if(k==='Dimachaerus')for(const s of[-1,1]){const X=x=>48+s*x;p.poly([[X(27),74],[X(41),16],[X(46),10],[X(46.5),18],[X(33),76]],ir,{t:x=>(x-48)*s<37?.9:.5});p.cap(X(26),72,X(35),75,2,2,me,METAL);p.cap(X(29),75,X(27),84,1.8,1.8,le);}
  if(k==='Murmillo'||k==='Secutor')p.poly([[24,72],[10,112],[88,112],[72,72]],cl,{t:(x,y)=>.32+.22*Math.sin(x*.7+y*.05)});
  // Body
  p.poly([[34,66],[62,66],[76,74],[80,112],[16,112],[20,74]],sk,{t:(x,y)=>.62-(x-30)*.007});
  p.cap(48,56,48,70,9.5,10.5,sk,{amb:.22});
  for(const s of[-1,1]){const X=x=>48+s*x;
    p.poly([[X(7),65],[X(26),73],[X(8),77]],sk,{t:s<0?.72:.42,line:0});
    p.cap(X(31),88,X(35),114,10,9,sk);p.ell(X(29),82,13,12.5,sk);
    p.ell(X(12.5),88,14.5,10.5,sk,{soft:1,amb:.36});}
  p.cap(48,82,48,112,.7,.7,sk,{amb:0,k:.3,line:0});
  for(const y of[102,110])for(const s of[-1,1])p.ell(48+s*7,y,7,4.8,sk,{soft:1});
  if(F.wrap){p.poly([[24,82],[72,82],[74,98],[22,98]],cl,{t:(x,y)=>.62-(x-26)*.008+.13*Math.sin(y*1.7+x*.1)});p.cap(24,82,72,82,1.4,1.4,cl,{add:.2});}
  // Baldric
  const strap=(a,b)=>{p.poly([[a,72],[a+8,71],[b+8,112],[b,112]],le,{t:x=>.62});for(let i=0;i<5;i++)p.ell(lerp(a+4,b+4,(i*9+4)/40),76+i*9,1.7,1.7,me,{...METAL,line:0,add:.2});};
  if(!F.wrap&&k!=='Home')strap(26,60);
  // Segmented sword-arm guard, or the net fighter's tall shoulder plate
  if(k==='Retiarius'){
    p.poly([[70,58],[78,50],[92,54],[95,74],[91,94],[73,90],[69,74]],me,{t:(x,y)=>.95-Math.abs(x-79)*.035-(y-52)*.007});
    p.cap(71,60,78,52,1.2,1.2,me,{add:.3});p.cap(78,52,91,55,1.2,1.2,me,{add:.3});p.ell(82,72,6.5,6.5,me,METAL);p.ell(82,72,3,3,cl);
    const N=RAMP.cream;for(let i=0;i<7;i++){p.cap(8+i*5.2,76+i*1.2,3+i*5.4,112,.65,.65,N,{line:0,amb:.4});p.cap(5+i*1.3,80+i*5.2,40-i*.6,82+i*5.6,.65,.65,N,{line:0,amb:.3});}
    for(let i=0;i<5;i++)p.ell(9+i*7.5,77+i*1.6,1.7,1.7,ir,{line:0});
  }else if(k!=='Home'){
    for(let i=0;i<5;i++)p.cap(66+i*1.1,76+i*7.6,90+i*.3,80+i*7.4,5.4,5.6,me,METAL);
    p.ell(78,75,14,8.5,me,METAL);p.ell(78,74,4.4,3.6,cl);
  }
  // Tower or round shield rising into frame
  if(k==='Murmillo'||k==='Secutor'){p.poly([[-2,84],[12,79],[28,84],[29,114],[-2,114]],cl,{t:(x,y)=>.8-Math.abs(x-9)*.024});p.cap(-1,84,12,79.5,1.5,1.5,me,{...METAL,add:.1});p.cap(12,79.5,28,84,1.5,1.5,me,{...METAL,add:.1});p.cap(28,84,29,114,1.4,1.4,me,METAL);p.ell(12,102,8,8,me,METAL);p.poly([[12,84],[15,91],[12,94],[9,91]],RAMP.gold,{t:.8});}
  if(k==='Thraex'||k==='Hoplomachus'){p.ell(12,106,19,19,cl,{amb:.42});p.ell(12,106,14,14,me,METAL);p.ell(12,106,5,5,cl);}
  if(k==='Thraex')p.poly([[86,112],[88,76],[80,58],[71,50],[84,52],[93,66],[94,112]],ir,{t:x=>x>88?.92:.55});
  if(F.helm&&!BARE.includes(k)){if(F.helm==='up')visorUp(p,F);else helmet(p,F);return p;}
  if(F.art&&S===2)bare(p,F);else{head(p,F);wear(p,F);}
  if(!F.helm&&!BARE.includes(k)&&!p.ox){p.s=S*.5;p.ox=104;p.oy=142;helmet(p,F);p.s=S;p.ox=p.oy=0;} // The helmet waits under the arm.
  return p;
}
/* ---- Portraits from drawn pieces ----
   A piece is 112 by 130 pixels. At two pixels to a unit its face is exactly as large as a drawn one, so FRAME, the units
   at the top left of a piece, lets a face of pieces stand on a drawn body, and shows faces drawn by code in the same frame. */
const FRAME={w:56,h:65,x:20.25,y:14.45};
for(const [k,v] of Object.entries(PortraitArt.SKIN))RAMP[k]=[0,.2,.42,.62,.82,1].map(t=>v[Math.round(t*(v.length-1))]); // For bodies and closed eyes.
/* What is worn with a face made of pieces, in the pixels of a piece, in the few muted tones and the dark outline they have. */
const GILT='#2e130c #5e2a14 #96511f #c98635 #e8b75c #f8dd96'.split(' ').map(hex),HIDE='#170c0c #2c1814 #48291d #67402b #84583a #a37a52'.split(' ').map(hex),SASH='#24060a #4a0c12 #741820 #9c2a2c #be4a40 #d87860'.split(' ').map(hex);
const FLAT={dither:0};
const ADORN={
  // On the cloth, under beard and hair.
  torque(p){for(let i=0;i<=20;i++){const q=i/20*2-1,x=55.5+q*21,y=100+(1-q*q)*10;p.ell(x,y,2.7,2.7,GILT,{...FLAT,amb:i%2?.2:.42,rot:q});}for(const k of[-1,1])p.ell(55.5+k*21.5,99,3.4,3.4,GILT,{...FLAT,spec:1.4});},
  tablet(p){for(const k of[-1,1])p.cap(55.5+k*17,99,55.5+k*2,115,.7,.7,HIDE,{...FLAT,line:0,amb:.3});p.poly([[50,114],[61,114],[61,124],[55.5,128],[50,124]],GILT,{...FLAT,t:(x,y)=>x<52.5?.75:y>122?.35:.52});for(const y of[117.5,120.5])p.cap(53,y,58,y,.4,.4,GILT,{line:0,amb:.1,k:0,dither:0});},
  // The tattoo lets the skin through.
  ink(p){const c=RAMP.blue,o={...FLAT,line:0,a:.55,t:.2};for(const [a,b] of[[[36,102],[42,100]],[[42,100],[48,102]],[[48,102],[47,110]],[[47,110],[42,114]],[[42,114],[37,110]],[[37,110],[36,102]]])p.cap(...a,...b,.6,.6,c,{...FLAT,line:0,a:.55,amb:.2,k:0});p.poly([[42,103],[45,108],[42,111],[39,108]],c,o);}
};
const ON_TOP={
  laurel(p){for(const k of[-1,1])for(let i=0;i<6;i++){const a=.22+i*.225,x=55.5+k*Math.cos(a)*33,y=50-Math.sin(a)*27,dir=Math.atan2(-Math.cos(a)*27,-k*Math.sin(a)*33);for(const side of[-1,1]){const t=dir+side*.62,u=Math.cos(t),v=Math.sin(t);p.poly([[x,y],[x+u*4-v*2.9,y+v*4+u*2.9],[x+u*11,y+v*11],[x+u*4+v*2.9,y+v*4-u*2.9]],GILT,{...FLAT,t:side*k<0?.82:.58});}}p.ell(55.5,23,3,3,GILT,{...FLAT,spec:1.4});},
  patch(p){p.cap(29,33,62,49,.9,.9,HIDE,{...FLAT,amb:.25});p.cap(77,54,84,59,.9,.9,HIDE,{...FLAT,amb:.2});p.poly([[60,47],[78,47.5],[79,54],[75,61],[69,63],[63,60],[60,54]],HIDE,{...FLAT,t:(x,y)=>.62-(x-60)*.012-(y-47)*.014});for(let i=0;i<5;i++)p.cap(63+i*3,49.6,63.6+i*3,49.6,.4,.4,HIDE,{line:0,amb:.8,k:0,dither:0});},
  ribbon(p){p.poly([[84,38],[87,40],[90,50],[88,60],[85.5,56],[85,48]],SASH,{...FLAT,t:(x,y)=>y<48?.62:.42});p.poly([[82,39],[85,41],[84,52],[86,64],[82.5,62],[81,51]],SASH,{...FLAT,t:(x,y)=>x<83?.66:.45});p.ell(84,37,4,3.2,SASH,{...FLAT,rot:.5});}
};
// A face with everything on it.
function made(F){
  const {shown}=F.art;
  const m=PortraitArt.make({...F.art,head:headOf(F),brow:F.brow,smile:F.smile,paint:shown.includes('paint'),streak:shown.includes('streak')},d=>{const p=new Px(PortraitArt.W,PortraitArt.H);p.d=d;for(const k of shown)ADORN[k]?.(p);});
  const p=new Px(m.w,m.h);p.d.set(m.d);for(const k of shown)ON_TOP[k]?.(p);return p;
}
// The portrait itself, face and shoulders.
function framed(F){
  if(F.art)return made(F);
  const p=new Px(FRAME.w*2,FRAME.h*2,2);p.ox=-FRAME.x;p.oy=-FRAME.y;return body(p,{...F,framed:true});
}
// Only the head and the neck of the pieces, on the body of a whole portrait at two pixels to a unit.
function bare(p,F){
  const {w,h,d}=made({...F,art:{...F.art,cloth:''}}),X=Math.round(FRAME.x*2),Y=Math.round((FRAME.y+p.oy)*2);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(d[i+3]&&y<104)p.set(X+x,Y+y,[d[i],d[i+1],d[i+2]]);}
}
const BARE=['Retiarius','Dimachaerus','Home']; // 'Home' wears and carries nothing: gate-art.js dresses them.
function head(p,F){
  const hair=RAMP[F.hair],sk=RAMP[F.skin],cl=RAMP[F.cloth],me=RAMP[F.metal],st=F.style,w=14.6+F.jaw*.35;
  // Behind the face
  if(st==='bun'){p.ell(48,14,10,8,hair);p.ell(48,33,18.5,20,hair);}
  else if(st==='topknot'){p.cap(48,16,48,6,3.6,5.4,hair);p.cap(45,16,51,16,1.6,1.6,cl);p.ell(48,31,16.6,17.5,hair);}
  else if(st==='braids'){p.ell(48,33,20,21,hair);for(const s of[-1,1])for(let i=0;i<7;i++)p.ell(48+s*(18+Math.sin(i*.6)*2.5),42+i*5.6,4.4,3.8,hair);}
  else if(st==='long'){p.poly([[29,30],[36,14],[60,14],[67,30],[70,70],[60,74],[36,74],[26,70]],hair,{t:(x,y)=>.5+.16*Math.sin(x*1.5+y*.08)});p.ell(48,31,19.5,19,hair);p.cap(48,58,48,70,9.5,10.5,sk,{amb:.22});}
  else if(st==='curls')for(let i=0;i<13;i++){const q=i/12;p.ell(48+Math.cos(Math.PI*(1+q)+(q-.5)*.5)*17.5,33+Math.sin(Math.PI*(1+q))*16+Math.abs(q-.5)*9,5.6,5.4,hair);}
  else if(st==='shaved')p.ell(48,32,15.4,17.4,hair);
  else p.ell(48,31,17,18.5,hair);
  for(const s of[-1,1])p.ell(48+s*(w+.6),42,3.2,5,sk);
  if(F.ring)p.ell(48+w+1.6,47.6,1.7,1.9,RAMP.gold,{amb:.55});
  p.ell(48,41,w,20.5,sk,{amb:.36});
  if(F.jaw>0)p.ell(48,53,w-3+F.jaw,9,sk,{amb:.34,line:0,clip:(x,y)=>y>50});
  p.poly([[36.5,48],[48,63],[48,49]],sk,{t:.66,line:0});p.poly([[59.5,48],[48,63],[53,48]],sk,{t:.36,line:0});
  // Hair on the brow
  if(st==='crop'){p.ell(48,27,16.5,12.5,hair,{clip:(x,y)=>y<31-Math.abs(x-48)*.02});for(let i=0;i<6;i++)p.poly([[34+i*5,27],[36.5+i*5,35],[39+i*5,27]],hair,{t:.35,line:0});}
  else if(st==='curls'){p.ell(48,25,16.5,10,hair,{clip:(x,y)=>y<27,line:0});for(let i=0;i<6;i++)p.ell(35.5+i*5,27.5-(2.5-Math.abs(i-2.5))*1.1,3.7,3.6,hair,{amb:.4});}
  else if(st==='shaved')p.ell(48,25,15.2,12,hair,{line:0,k:.25,amb:.3,clip:(x,y)=>y<27+Math.abs(x-48)*.22&&(BAYER[((y*2&3)*4)+(x*2&3)]<.28)});
  else if(st==='topknot')p.ell(48,26,16,12,hair,{clip:(x,y)=>y<26+Math.abs(x-48)*.3});
  else{p.ell(48,27,17,13,hair,{clip:(x,y)=>y<24+Math.abs(x-48)*.75});p.cap(48,16,48,24,.6,.6,hair,{amb:0,k:.1,line:0});}
  if(F.band){const [b,stone]=F.band==='metal'?[me,cl]:[cl,me];p.cap(33.6,29,62.4,29,2.1,2.1,b,METAL);p.ell(48,29,3.2,3.2,stone);}
  // Beards, under the mouth
  const beard=F.hair==='hair3'?RAMP.hair3:hair;
  if(F.chin==='full'){p.ell(48,54,12.5,11,beard,{clip:(x,y)=>y>51-Math.abs(x-48)*.75});}
  if(F.chin==='short')p.ell(48,55.5,9.5,7.6,beard,{line:0,clip:(x,y)=>y>56-Math.abs(x-48)*.5});
  // Face
  const dot={line:0,amb:0,k:.1};
  for(const s of[-1,1]){const x=48+s*6.6;p.cap(x-4,36.4-s*F.brow,x+4,36.4+s*F.brow,1.15,1.15,hair,{amb:.1,k:.2,line:0});
    p.ell(x,41.2,3.8,2.3,RAMP.cream,{line:0,add:.25});p.ell(x+.6,41.2,1.75,2.2,RAMP[F.eyes],{line:0,amb:F.eyes==='hair1'?0:.22,k:.1});p.cap(x-3.6,39.6,x+3.6,39.6,.7,.7,sk,dot);
    if(F.lines)p.cap(x+s*4.8,42.6,x+s*7,43.8,.45,.45,sk,{line:0,amb:.22,k:.1});
    if(F.lines>1)p.cap(48+s*5.4,49.6,48+s*7.6,53.4,.45,.45,sk,{line:0,amb:.26,k:.1});
    if(F.paint)for(const y of[45.4,48.2])p.cap(48+s*7.6,y+1,48+s*12.4,y-.3,.95,.95,cl,{line:0,add:.1});}
  if(F.spots)for(const [x,y] of[[39.4,46.4],[41.8,48],[43.4,45.8],[53.4,46],[55.4,48],[57.4,46]])p.ell(x,y,.65,.65,sk,{line:0,amb:.2,k:.1});
  const n=F.nose;p.poly([[47,38],[49.6,38],[51.6+n,48.6],[45-n,48.6]],sk,{t:x=>x<48.6?.86:.42,line:0});p.cap(45.4-n,49.2,51.4+n,49.2,.8,.8,sk,{line:0,amb:.1,k:.1});
  if(F.chin==='moustache'||F.chin==='full')for(const s of[-1,1])p.cap(48+s*1,51.9,48+s*6,53.3,1.5,.8,beard,{line:0,amb:.3});
  for(const s of[-1,1])p.cap(48,54.7,48+s*5,54.7-F.smile*1.5,.95,.95,sk,dot);p.cap(45.2,57,50.8,57,.75,.75,F.chin==='full'?beard:sk,{line:0,amb:.5});
}
function helmet(p,F){
  const me=RAMP[F.metal],pl=RAMP[F.plume||'red'],k=F.cls;
  const plume=(cx,cy,a0,a1,n,len,r)=>{for(let j=0;j<2;j++)for(let i=0;i<n;i++){const q=i/(n-1),a=lerp(a0,a1,q)+(hash(i,j,3)-.5)*.12,L=len*(j?.72:1)*(.86+hash(i,j,9)*.24);let x=cx,y=cy;for(let m=1;m<=4;m++){const g=a+(q-.5)*m*.16,X=cx+Math.cos(g)*L*m/4,Y=cy+Math.sin(g)*L*m/4;p.cap(x,y,X,Y,r*(1.05-m*.12),r*(1-m*.13),pl,{soft:1,amb:.28+j*.16});x=X;y=Y;}}};
  if(k==='Murmillo'){plume(48,24,-2.95,-.19,13,24,3.3);p.poly([[43,26],[44,12],[48,8],[52,12],[53,26]],me,{t:x=>x<48?.85:.45});}
  if(k==='Secutor'){p.poly([[45,28],[43.5,6],[48,1],[52.5,6],[51,28]],me,{t:x=>x<47.6?.92:.45});}
  if(k==='Thraex'){for(const s of[-1,1])for(let i=0;i<3;i++)p.cap(48+s*(17-i*2),28,48+s*(27+i*3-i*i),5+i*5,1.6,4,pl,{soft:1,amb:.4});
    p.cap(48,30,48,12,6,5,me,METAL);p.ell(48,10,7.5,7.5,me,METAL);p.poly([[44,11],[52,11],[48,21]],RAMP.gold,{t:x=>x<48?.95:.55});for(const s of[-1,1]){p.poly([[48+s*3,6],[48+s*9,-1],[48+s*7.5,9]],me,{t:.7});p.ell(48+s*3.4,9.4,1.5,1.5,RAMP.red,{line:0});}}
  if(k==='Hoplomachus'){for(const s of[-1,1])for(let i=0;i<4;i++)p.cap(48+s*18,32,48+s*(19+i*4.4),3+i*5.4,1.4,3.2,pl,{soft:1,amb:.4});for(let i=0;i<7;i++)p.cap(48,26,48+Math.sin((i-3)*.3)*15,6+Math.abs(i-3)*1.6,2.4,3,RAMP.blue,{soft:1,amb:.34});}
  if(k==='Secutor'){
    p.ell(48,62,26,7,me,METAL);p.ell(48,40,21,27,me,METAL);p.cap(48,15,48,62,1.5,1.5,me,{add:.12});
    for(const s of[-1,1]){p.ell(48+s*8.6,39.5,5,4,me,{...METAL,add:-.12,line:0});p.poly([[48+s*4.6,41],[48+s*6,37.4],[48+s*12.6,36.6],[48+s*12,41.2],[48+s*8,42.4]],RAMP.hair1,{t:.04});}
    for(let i=0;i<4;i++)for(const s of[-1,1])p.ell(48+s*(4.4+i*1.6),52+i*3,.95,.95,RAMP.hair1,{line:0,amb:0,k:0});
    p.cap(28.6,33,67.4,33,1.3,1.3,RAMP.gold,{...METAL,line:0});
  }else{
    p.ell(48,60,24,8,me,METAL);p.ell(48,35,20.5,20,me,METAL);p.ell(48,50,18.5,18,me,{...METAL,clip:(x,y)=>y>38});
    // Eye grilles
    for(const s of[-1,1]){const x=48+s*8.6;p.ell(x,45.4,7.4,6.6,RAMP.hair1,{amb:.02,k:.1});p.ell(x,45.2,1.9,1.4,RAMP.cream,{line:0,add:.1});for(let i=-1;i<2;i++){p.cap(x+i*3.8,39.5,x+i*3.8,51.5,.62,.62,me,{line:0,add:.2,clip:0});p.cap(x-6.4,45.4+i*3.6,x+6.4,45.4+i*3.6,.62,.62,me,{line:0,add:.1});}}
    p.cap(48,40,48,66,1.6,1.4,me,{...METAL,add:.1});for(let i=0;i<3;i++)for(const s of[-1,1])p.cap(48+s*4.5,57+i*3,48+s*(11-i*1.5),55.6+i*3,.6,.6,RAMP.hair1,{line:0,amb:0,k:0});
    p.ell(48,36,k==='Thraex'?27:31,6.4,me,{...METAL,add:.03});p.ell(48,33.4,20,6,me,{...METAL,clip:(x,y)=>y<35});
    p.poly([[41,34],[48,23],[55,34]],RAMP.gold,{t:x=>x<48?.95:.6});
  }
}
// The helmet with its face plate pushed up, and the face under it.
function visorUp(p,F){
  const me=RAMP[F.metal],dark=RAMP.hair1,smooth=F.cls==='Secutor',lift=smooth?9:8;
  p.oy-=lift;helmet(p,F);p.oy+=lift; // The crest and the back of the dome. The rest is drawn over.
  p.ell(48,62,smooth?25:23,7,me,{...METAL,add:-.1});p.ell(48,43,20.5,21,me,{...METAL,add:-.22});p.cap(48,55,48,61,9,9.4,RAMP[F.skin],{amb:.2});
  head(p,F);wear(p,F);
  for(const s of[-1,1]){p.poly([[48+s*22,30],[48+s*14.6,30],[48+s*15.4,44],[48+s*13,54],[48+s*17,62],[48+s*21.4,56]],me,{t:x=>.8-(x-26)*.011});p.ell(48+s*18.2,36,2.6,2.6,RAMP.gold,METAL);}
  if(smooth){
    p.ell(48,23,21,18,me,{...METAL,clip:(x,y)=>y<32});p.cap(28,31.4,68,31.4,1.6,1.6,RAMP.gold,METAL);p.poly([[45,10],[43.5,-6],[48,-11],[52.5,-6],[51,10]],me,{t:x=>x<47.6?.92:.45});
    p.ell(48,17,17.5,11.5,me,{...METAL,add:.08});p.cap(48,6,48,28,1.3,1.3,me,{add:.14});
    for(const s of[-1,1]){p.ell(48+s*7.6,18,3.9,2.5,dark,{amb:0,k:0});for(let i=0;i<3;i++)p.ell(48+s*(4+i*1.6),11.4-i*1.6,.8,.7,dark,{line:0,amb:0,k:0});}
  }else{
    p.ell(48,26,20.5,18,me,{...METAL,clip:(x,y)=>y<31});p.ell(48,29,F.cls==='Thraex'?27:31,5.6,me,{...METAL,add:.03});p.ell(48,20.5,18.4,9.4,me,{...METAL,add:.06});
    for(const s of[-1,1]){const x=48+s*8.4;p.ell(x,21,7,5.4,dark,{amb:.02,k:.1});for(let i=-1;i<2;i++){p.cap(x+i*3.6,16.4,x+i*3.6,25.6,.6,.6,me,{line:0,add:.2});p.cap(x-6,21+i*3,x+6,21+i*3,.6,.6,me,{line:0,add:.1});}}
    p.cap(48,12,48,29,1.4,1.4,me,{...METAL,add:.1});
  }
}

/* ---- Full figures for the arena. Joints are [x,y] with x pointing at the opponent. ---- */
const POSE={
  idle: {hd:[2,-55],ch:[1,-42],hp:[-1,-25],kf:[7,-13],ff:[8,0],kb:[-6,-12],fb:[-11,0],ew:[-5,-35],hw:[4,-30],wa:-.55,es:[7,-37],hs:[13,-35]},
  guard:{hd:[-1,-51],ch:[-1,-39],hp:[-4,-23],kf:[6,-13],ff:[8,0],kb:[-9,-11],fb:[-14,0],ew:[-9,-34],hw:[-5,-27],wa:-1,es:[6,-36],hs:[14,-38]},
  hit:  {hd:[14,-49],ch:[9,-38],hp:[1,-23],kf:[14,-14],ff:[18,0],kb:[-7,-11],fb:[-17,0],ew:[15,-39],hw:[25,-38],wa:-.05,es:[4,-34],hs:[8,-29]},
  hurt: {hd:[-9,-50],ch:[-6,-39],hp:[-3,-24],kf:[6,-14],ff:[10,0],kb:[-10,-12],fb:[-15,0],ew:[-13,-33],hw:[-10,-23],wa:.7,es:[0,-31],hs:[5,-26]},
  dodge:{hd:[-12,-46],ch:[-9,-35],hp:[-7,-21],kf:[4,-14],ff:[6,0],kb:[-14,-9],fb:[-20,0],ew:[-16,-29],hw:[-11,-24],wa:-.4,es:[-1,-33],hs:[5,-34]},
  rest: {hd:[4,-50],ch:[1,-39],hp:[-2,-24],kf:[5,-12],ff:[6,0],kb:[-6,-12],fb:[-9,0],ew:[-5,-32],hw:[0,-24],wa:1.1,es:[5,-32],hs:[9,-24]},
  down: {hd:[-24,-8],ch:[-14,-7],hp:[1,-5],kf:[10,-13],ff:[17,-1],kb:[13,-5],fb:[22,0],ew:[-13,-3],hw:[-4,-2],wa:.05,es:[-22,-3],hs:[-29,-3]},
  win:  {hd:[1,-56],ch:[0,-42],hp:[-1,-25],kf:[4,-13],ff:[5,0],kb:[-4,-13],fb:[-6,0],ew:[5,-51],hw:[6,-62],wa:-1.45,es:[8,-36],hs:[11,-29]},
  // Real moves: a blade held high, a stab from below, a shield thrust forward and a parry.
  high: {hd:[-1,-51],ch:[-1,-39],hp:[-4,-23],kf:[6,-13],ff:[8,0],kb:[-9,-11],fb:[-14,0],ew:[-4,-48],hw:[-6,-60],wa:-1.3,es:[6,-36],hs:[14,-38]},
  low:  {hd:[7,-37],ch:[3,-28],hp:[-4,-17],kf:[10,-13],ff:[11,0],kb:[-12,-4],fb:[-21,0],ew:[11,-20],hw:[17,-9],wa:.1,es:[-4,-23],hs:[-9,-17]},
  bash: {hd:[14,-49],ch:[9,-38],hp:[1,-23],kf:[14,-14],ff:[18,0],kb:[-7,-11],fb:[-17,0],ew:[-3,-32],hw:[-6,-25],wa:-.9,es:[15,-38],hs:[21,-36]},
  up:   {hd:[-1,-51],ch:[-1,-39],hp:[-4,-23],kf:[6,-13],ff:[8,0],kb:[-9,-11],fb:[-14,0],ew:[5,-42],hw:[13,-50],wa:-.4,es:[6,-36],hs:[14,-38]},
  // The winner of a verdict lifts a palm branch instead of the weapon.
  palm: {hd:[1,-55],ch:[0,-42],hp:[-1,-25],kf:[4,-13],ff:[5,0],kb:[-4,-13],fb:[-6,0],ew:[9,-46],hw:[14,-53],wa:-1.2,es:[-7,-35],hs:[-6,-27]}
};
const mix=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,k==='wa'?lerp(a.wa,b.wa,t):[lerp(a[k][0],b[k][0],t),lerp(a[k][1],b[k][1],t)]]));
// A palm branch held by its stem at x, y, bending forward.
function branch(p,x,y){
  const at=t=>[x+t*t*9-2,y+5-t*21],leaf={line:0,amb:.5};
  for(let i=1;i<=7;i++){const [u,v]=at(.25+i*.11),n=7.5-Math.abs(i-3)*1.1;p.cap(u,v,u-n,v+n*.25,1,.5,RAMP.palm,leaf);p.cap(u,v,u+n,v-n*.1,1,.5,RAMP.palm,leaf);}
  for(let i=0;i<8;i++)p.cap(...at(i/8),...at((i+1)/8),.8,.8,RAMP.wood,{line:0});
}
// A throwing net, gathered in the hand at x, y and hanging open below it. The cloth between the cords is dark and has an
// outline, so it stays one shape in front of sand, shields and people.
function net(p,x,y){
  const hem=[[-7,14.5],[-2.5,18],[2,16.5],[7.5,18],[10,13.5]].map(a=>[x+a[0],y+a[1]]),every=n=>((Math.floor(n)%5)+5)%5===0;
  p.poly([[x-1.8,y-1],[x+1.8,y-1],[x+7,y+6],...[...hem].reverse(),[x-5.4,y+6]],RAMP.cream,{dither:0,t:(u,v)=>{const a=u-x,b=v-y;return every(a+b)||every(a-b)?.8:0;}});
  for(const h of hem)p.ell(...h,1.4,1.4,RAMP.iron);
}
// Radii in sprite units. Keep joints fixed so weapons, poses and hit timing line up.
const FRAMES={
  lean:    {chest:5.8,waist:4.7,arm:.83,leg:.88,neck:2.3},
  athletic:{chest:7,waist:5.6,arm:1,leg:1,neck:2.8},
  muscular:{chest:8.7,waist:5.5,arm:1.26,leg:1.1,neck:3.3},
  stocky:  {chest:8,waist:7.4,arm:1.08,leg:1.21,neck:3.4},
  massive: {chest:10,waist:8.4,arm:1.36,leg:1.32,neck:4}
};
function figure(p,F,x,y,dir,P){
  const {chest,waist,arm,leg,neck}=FRAMES[F.physique]||FRAMES.athletic;
  const k=F.cls,sk=RAMP[F.skin],cl=RAMP[F.cloth],me=RAMP[F.metal],pl=RAMP[F.plume||'red'],le=RAMP.leather,ir=RAMP.iron;
  p.ox=x;p.oy=y;p.flip=dir;
  const limb=(a,b,r,s,c,o,scale=arm)=>p.cap(a[0],a[1],b[0],b[1],r*scale,s*scale,c,o),{hd,ch,hp}=P,sh=[ch[0],ch[1]+1];
  const blade=(h,a,L,w,c)=>p.cap(h[0],h[1],h[0]+Math.cos(a)*L,h[1]+Math.sin(a)*L,w,w*.6,c,{amb:.6});
  // Far side: back leg, shield arm
  limb(hp,P.kb,4.4,3.4,sk,{add:-.12},leg);limb(P.kb,P.fb,3.2,2.2,sk,{add:-.12},leg);p.cap(P.fb[0]-1,P.fb[1]-1,P.fb[0]+4,P.fb[1]-1,1.7,1.4,le);
  limb(sh,P.es,3.2,2.8,sk,{add:-.1});limb(P.es,P.hs,2.7,2.2,sk,{add:-.1});
  const S=P.hs;
  if(k==='Murmillo'||k==='Secutor'){const b=P===POSE.down;p.poly(b?[[S[0]-10,-3],[S[0]+8,-5],[S[0]+8,-1],[S[0]-10,0]]:[[S[0],S[1]-15],[S[0]+5,S[1]-14],[S[0]+7,S[1]+2],[S[0]+5,S[1]+17],[S[0],S[1]+18]],cl,{t:u=>u<S[0]+3?.75:.5});if(!b){p.ell(S[0]+5,S[1]+2,3,3.6,me,METAL);}}
  else if(k==='Thraex')p.poly([[S[0],S[1]-9],[S[0]+5,S[1]-8],[S[0]+6,S[1]+8],[S[0],S[1]+9]],cl,{t:.65});
  else if(k==='Hoplomachus'){p.ell(S[0]+2,S[1],4.6,8.5,me,METAL);}
  else if(k==='Dimachaerus')blade(S,-.5,15,1.4,ir);
  else if(k!=='Home'){// net
net(p,...S);
  }
  // Torso, kilt, near leg
  p.cap(ch[0],ch[1]+2,hp[0],hp[1]-3,chest,waist,sk);if(F.wrap)p.cap(ch[0]-2,ch[1]+4,ch[0]+3,ch[1]+4,chest-2.4,chest-2.6,cl);
  limb(hp,P.kf,4.8,3.6,sk,{},leg);limb(P.kf,P.ff,3.4,2.4,sk,{},leg);p.cap(P.ff[0]-1,P.ff[1]-1,P.ff[0]+4,P.ff[1]-1,1.8,1.5,le);
  if(!F.hair)limb([lerp(P.kf[0],P.ff[0],.1),lerp(P.kf[1],P.ff[1],.1)],[lerp(P.kf[0],P.ff[0],.75),lerp(P.kf[1],P.ff[1],.75)],3.4,2.7,me,METAL,leg);
  const d=P===POSE.down||hp[1]>-12,belt=waist+.4;
  if(d)p.cap(hp[0]-4,hp[1],hp[0]+7,hp[1]-2,belt-1,belt-.6,cl);else p.poly([[hp[0]-belt,hp[1]-4],[hp[0]+belt,hp[1]-4],[hp[0]+belt+2,hp[1]+8],[hp[0],hp[1]+10],[hp[0]-belt-2,hp[1]+7]],cl,{t:u=>.6-(u-hp[0])*.03});
  p.cap(hp[0]-belt+.6,hp[1]-4,hp[0]+belt-.6,hp[1]-4,2.1,2.1,me,METAL);
  // Head
  const [hx,hy]=hd;
  p.cap(ch[0]+.5,ch[1]-3,hx,hy+3,neck,neck,sk);
  if(F.hair){const ha=RAMP[F.hair];p.ell(hx-1,hy-1,6,6.4,ha);if(F.style==='bun')p.ell(hx-5,hy-5,3,3,ha);if(F.style==='braids')p.cap(hx-4,hy,hx-7,hy+11,2,1.4,ha);p.ell(hx+1.2,hy+.6,4.7,5.6,sk);p.ell(hx,hy-4,5.4,3.2,ha,{line:0});if(F.style==='beard')p.ell(hx+2.4,hy+4,3.6,2.8,ha);p.ell(hx+3.6,hy,.9,.9,ha,{line:0,amb:0,k:0});p.cap(hx-5,hy-2.6,hx+5,hy-2.4,.9,.9,cl,{line:0,add:.1});}
  else{
    if(k==='Murmillo'||k==='Hoplomachus'||k==='Thraex')for(let i=0;i<6;i++)p.cap(hx,hy-4,hx+Math.cos(-2.9+i*.42)*13,hy-4+Math.sin(-2.9+i*.42)*11,2,2.3,pl,{soft:1,amb:.36});
    else p.poly([[hx-5,hy-3],[hx-3,hy-12],[hx+4,hy-10],[hx+4,hy-4]],me,{t:.7});
    p.ell(hx,hy,6.6,7,me,METAL);if(k!=='Secutor')p.cap(hx-8,hy-1.6,hx+9,hy-1.6,1.5,1.5,me,{...METAL,add:.12});
    p.ell(hx+3.6,hy+(k==='Secutor'?-.6:1.4),1.9,1.7,RAMP.hair1,{line:0,amb:0,k:0});p.cap(hx-6,hy+6,hx+3,hy+6.4,1.6,1.6,me,METAL);
  }
  // Weapon arm, nearest to us
  const H=P.hw,a=P.wa;
  if(P===POSE.palm)branch(p,...H);
  else if(k==='Retiarius'||k==='Hoplomachus'){const c=Math.cos(a*.6),s=Math.sin(a*.6);p.cap(H[0]-c*17,H[1]-s*17,H[0]+c*21,H[1]+s*21,1.15,1.15,RAMP.wood);
    if(k==='Retiarius')for(const o of[-3.6,0,3.6])p.cap(H[0]+c*20-s*o,H[1]+s*20+c*o,H[0]+c*28-s*o,H[1]+s*28+c*o,1.1,.7,ir,{amb:.6});else p.cap(H[0]+c*21,H[1]+s*21,H[0]+c*29,H[1]+s*29,2,.5,ir,{amb:.6});if(k==='Retiarius')p.cap(H[0]+c*20+s*4,H[1]+s*20-c*4,H[0]+c*20-s*4,H[1]+s*20+c*4,1.1,1.1,ir,{amb:.5});}
  else if(k==='Thraex'){const m=[H[0]+Math.cos(a)*9,H[1]+Math.sin(a)*9];blade(H,a,9,1.5,ir);blade(m,a-.7,9,1.5,ir);}
  else if(k!=='Home')blade(H,a,k==='Secutor'?14:16,1.7,ir); // At home nobody carries anything.
  limb(sh,P.ew,3.8,3.2,F.hair&&k!=='Dimachaerus'?sk:me,F.hair?{}:METAL);limb(P.ew,H,3.1,2.5,F.hair?sk:me,F.hair?{}:METAL);p.ell(H[0],H[1],2.3,2.3,sk);
  if(k==='Retiarius')p.poly([[sh[0]-6,sh[1]-9],[sh[0]+3,sh[1]-8],[sh[0]+4,sh[1]+3],[sh[0]-6,sh[1]+3]],me,{t:u=>u<sh[0]?.9:.55});
  p.ox=p.oy=0;p.flip=1;
}

/* ---- Buildings and places ---- */
const C=Object.fromEntries(Object.entries({sky0:'#4fa7d8',sky1:'#8accdf',sky2:'#c9e8d8',sky3:'#fbe6b4',cloud:'#fffaf0',cloud2:'#e3e6ea',far:'#8fb7bd',mid:'#7ea37e',near:'#5f8a55',near2:'#4a7349',sand:'#e6bf82',sand2:'#d9aa6b',sand3:'#c99055',pale:'#f3d9a3',shade:'#4b2745',roof0:'#6b2527',roof1:'#a33c2c',roof2:'#cd5b36',roof3:'#ea8a4c',wall0:'#b9906c',wall1:'#e3c593',wall2:'#f7e5bd',wall3:'#fff6dc',dado0:'#7e2329',dado1:'#ab3330',dark:'#2c1522',dark2:'#46222c',stone0:'#8d7a72',stone1:'#b8a690',stone2:'#dbcdb0',leaf0:'#234a3e',leaf1:'#37693f',leaf2:'#5f9148',gold:'#f4bf45',white:'#fffbea',water:'#3f94b8',water2:'#8ad0d8',red:'#c22f2f'}).map(([k,v])=>[k,hex(v)]));
const box=(p,x,y,w,h,c)=>{x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)p.set(x+i,y+j,c);};
const veil=(p,x,y,w,h,a=.28,c=C.shade)=>{x=Math.round(x);y=Math.round(y);for(let j=0;j<Math.round(h);j++)for(let i=0;i<Math.round(w);i++)p.set(x+i,y+j,c,a);};
function roof(p,x,y,w,h,over=3){x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);
  for(let j=0;j<h;j++){const t=j/(h-1||1),L=Math.round(lerp(4,-over,t)),R=w-L;for(let i=L;i<R;i++){const c=((i%4)+4)%4;let q=c===0?C.roof0:c===1?C.roof3:c===2?C.roof2:C.roof1;if((j+((i>>2)&1))%4===3)q=c===0?C.roof0:C.roof1;if(j===0)q=C.roof3;p.set(x+i,y+j,q);}}
  box(p,x-over,y+h,w+over*2,1,C.dark);for(let i=-over;i<w+over;i+=4)p.set(x+i+1,y+h,C.roof2);}
function column(p,x,y,h,c=2){box(p,x-1,y,c+3,1,C.wall3);box(p,x,y+1,c+1,h-2,C.wall2);box(p,x,y+1,1,h-2,C.wall3);box(p,x+c,y+1,1,h-2,C.wall0);box(p,x-1,y+h-1,c+3,1,C.stone1);}
function arch(p,x,y,w,h,c=C.dark,rim=C.wall0){x=Math.round(x);y=Math.round(y);const r=w/2;for(let j=0;j<h;j++)for(let i=-1;i<=w;i++){const dx=i+.5-r,dy=j<r?r-j-.5:0,q=Math.hypot(dx,dy);if(q<=r&&i>=0&&i<w)p.set(x+i,y+j,j<r*.5?C.dark:c);else if(q<=r+1.1)p.set(x+i,y+j,rim);}}
function hall(p,x,y,w,h,o={}){ // y is the ground line
  x=Math.round(x);y=Math.round(y);const rh=o.roof??Math.round(h*.42),wy=y-h+rh;veil(p,x+w,wy+4,6,h-rh-3,.25);
  box(p,x,wy,w,h-rh,C.wall1);for(let i=0;i<w;i++)for(let j=0;j<h-rh;j++)if(hash(x+i,wy+j,4)>.93)p.set(x+i,wy+j,C.wall2);
  box(p,x,wy,2,h-rh,C.wall2);box(p,x+w-3,wy,3,h-rh,C.wall0);veil(p,x,wy,w,3,.34);
  box(p,x,y-6,w,6,C.dado1);box(p,x,y-7,w,1,C.gold);box(p,x+w-3,y-6,3,6,C.dado0);
  if(o.pediment){const pw=o.pediment,cx=x+w/2,ph=Math.round(pw*.26);for(let j=0;j<ph;j++){const q=(j+1)/ph*pw/2;for(let i=-Math.ceil(q);i<q;i++)p.set(Math.round(cx+i),wy-ph+j,j===0||i<-q+2||i>q-2?C.roof2:i<0?C.wall3:C.wall2);}}
  roof(p,x,y-h,w,rh);
  if(o.pediment){const pw=o.pediment,cx=Math.round(x+w/2),ph=Math.round(pw*.3),b=y-h+rh+1;for(let j=0;j<ph;j++){const q=(j+1)/ph*pw/2;for(let i=-Math.ceil(q);i<=q;i++)p.set(cx+i,b-ph+j,Math.abs(i)>q-2?(i<0?C.roof3:C.roof1):C.wall2);}box(p,cx-pw/2-1,b,pw+3,2,C.wall3);if(o.mark)o.mark(cx,b-Math.round(ph*.4));}
  for(const d of o.doors||[])arch(p,x+d[0]*w-d[1]/2,y-d[2],d[1],d[2]);
  for(const c of o.cols||[])column(p,Math.round(x+c*w),wy+2,h-rh-2);
  for(const c of o.wins||[]){box(p,x+c*w-2,wy+6,5,6,C.dark2);box(p,x+c*w-2,wy+12,5,1,C.wall3);p.set(Math.round(x+c*w),wy+8,C.gold);}
  for(const c of o.flags||[]){const fx=Math.round(x+c*w);box(p,fx-3,wy+4,7,11,C.red);box(p,fx-3,wy+4,7,1,C.gold);p.set(fx-3,wy+14,C.wall1);p.set(fx+3,wy+14,C.wall1);flame(p,fx,wy+9);}
}
function flame(p,x,y){for(const[a,b,c]of[[0,-2,'gold'],[-1,-1,'gold'],[0,-1,'white'],[1,0,'gold'],[-1,0,'gold'],[0,0,'white'],[0,1,'gold'],[-1,1,'gold'],[1,1,'gold']])p.set(x+a,y+b,C[c]);}
function cypress(p,x,y,h){for(let j=0;j<h;j++){const r=Math.sin(Math.min(1,(j+1)/h*1.05)*Math.PI*.82)*h*.15+.6;for(let i=-Math.round(r);i<=r;i++)p.set(Math.round(x+i),Math.round(y-h+j),i>r*.35?C.leaf0:i<-r*.2&&hash(i,j,1)>.4?C.leaf2:C.leaf1);}box(p,x,y,1,2,C.dark2);}
function bush(p,x,y,r){for(let j=-r;j<=r*.7;j++)for(let i=-r*1.4;i<=r*1.4;i++){const q=i*i/(r*r*2)+j*j/(r*r)+(hash(i,j,x)-.5)*.35;if(q<1)p.set(Math.round(x+i),Math.round(y+j),j>r*.2||i>r*.8?C.leaf0:hash(i,j,x+5)>.6&&j<0?C.leaf2:C.leaf1);}}
function amphora(p,x,y){box(p,x-1,y-7,3,1,C.roof3);box(p,x,y-6,1,1,C.roof1);box(p,x-2,y-5,5,3,C.roof2);box(p,x-1,y-2,3,2,C.roof1);p.set(x-2,y-6,C.roof1);p.set(x+2,y-6,C.roof1);p.set(x-1,y-5,C.roof3);}
function backdrop(p,W,H,hz,t=0){
  const K=[C.sky0,C.sky1,C.sky2,C.sky3];
  for(let y=0;y<hz;y++)for(let x=0;x<W;x++){const v=clamp(y/hz*3+BAYER[(y&3)*4+(x&3)]*.55,0,3);p.set(x,y,K[Math.round(v)]);}
  const cloud=(cx,cy,s)=>{for(let j=-7*s;j<=0;j++)for(let i=-20*s;i<=20*s;i++){const m=Math.max(1-((i+8*s)**2)/(90*s*s)-(j*j)/(20*s*s),1-((i-3*s)**2)/(120*s*s)-(j*j)/(46*s*s),1-((i-12*s)**2)/(60*s*s)-(j*j)/(14*s*s));if(m>0)p.set(Math.round(cx+i),Math.round(cy+j),j>-2*s?C.cloud2:C.cloud);}};
  const drift=x=>x;cloud(drift(W*.22),hz*.3,.9);cloud(drift(W*.78),hz*.46,.7);cloud(drift(W*.5),hz*.18,.5);
  for(let x=0;x<W;x++){const a=hz-12-fbm(x*.022,1,5)*26,b=hz-3-fbm(x*.03,4,6)*18;for(let y=Math.round(a);y<hz;y++)p.set(x,y,C.far);for(let y=Math.round(b);y<hz+2;y++)p.set(x,y,(y-b<2)?C.mid:hash(x,y,2)>.86?C.near2:C.near);}
}
function aqueduct(p,x,y,w){for(let i=0;i<w;i+=9){box(p,x+i,y-15,9,4,C.stone2);box(p,x+i,y-12,9,1,C.stone0);box(p,x+i,y-11,3,11,C.stone1);p.set(Math.round(x+i+3),y-11,C.stone1);p.set(Math.round(x+i+8),y-11,C.stone1);}}
function amphitheatre(p,x,y,w,h){x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);const cx=x+w/2,rows=3;veil(p,x+w-2,y-h*.7,8,h*.7,.22);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=(i+.5-w/2)/(w/2),top=h*(.16*(1-Math.sqrt(1-u*u*.98))),curve=(1-Math.sqrt(1-u*u*.98))*h*.1;if(j<h*.02+top)continue;if(j>h-curve)continue;
    const rj=(j-h*.05-top)/(h*.95-top-curve),row=Math.floor(rj*rows),fr=rj*rows-row,ang=Math.asin(clamp(u,-1,1)),ca=(ang/Math.PI+.5)*13,fc=ca-Math.floor(ca),sh=u>.55?0:u<-.35?2:1;
    let c=[C.wall0,C.wall1,C.wall2][sh];if(fr<.12)c=C.wall3;else if(fr>.32&&fc>.24&&fc<.8&&!(fr<.45&&(fc<.36||fc>.68)))c=sh?C.dark2:C.dark;else if(fc<.1)c=sh?C.wall3:C.wall1;
    p.set(x+i,y-h+j,c);}
  for(let i=0;i<5;i++){const u=(i-2)*.38,fx=Math.round(cx+u*w/2),fy=Math.round(y-h+h*.16*(1-Math.sqrt(1-u*u)));box(p,fx,fy-9,1,10,C.dark2);box(p,fx+1,fy-9,5,4,i%2?C.gold:C.red);}
  arch(p,cx-6,y-h*.36,12,h*.36,C.dark,C.gold);
}
function tower(p,x,y,w,h){x=Math.round(x);y=Math.round(y);h=Math.round(h);veil(p,x+w,y-h*.75,5,h*.75,.25);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const br=(j%5===4)||((i+(Math.floor(j/5)%2)*4)%8===7);p.set(x+i,y-h+j,i<2?C.stone2:i>w-5?C.stone0:br?C.stone0:C.stone1);}
  box(p,x-2,y-h-3,w+4,4,C.stone2);box(p,x-2,y-h+1,w+4,1,C.stone0);for(let i=-2;i<w+2;i+=5)box(p,x+i,y-h-6,3,3,C.stone2);
  box(p,x+2,y-h-20,2,15,C.wood||C.dark2);box(p,x+w-4,y-h-20,2,15,C.dark2);roof(p,x-1,y-h-29,w+2,9,2);
  arch(p,x+w/2-4,y-13,8,13);box(p,x+w/2-2,y-h+12,4,7,C.dark);box(p,x+w/2-2,y-h+30,4,7,C.dark);}
function person(p,x,y,c,s=C.wall0,t=0){x=Math.round(x);y=Math.round(y);veil(p,x-2,y,6,1,.35);box(p,x,y-9,2,2,s);p.set(x,y-10,C.dark2);p.set(x+1,y-10,C.dark2);box(p,x-1,y-7,4,4,c);p.set(x-1,y-6,s);box(p,x-(t%2),y-3,1,3,s);box(p,x+1+(t%2),y-3,1,3,s);}
function rack(p,x,y){x=Math.round(x);y=Math.round(y);veil(p,x,y,14,1,.3);box(p,x,y-4,13,1,C.dark2);box(p,x,y-4,1,5,C.dark2);box(p,x+12,y-4,1,5,C.dark2);for(let i=2;i<12;i+=3){box(p,x+i,y-9,1,9,C.sand3);p.set(x+i,y-10,C.stone2);}}
function pennant(p,x,y,s){x=Math.round(x);y=Math.round(y);box(p,x,y-16,1,17,C.dark2);for(let j=0;j<6;j++)box(p,s>0?x+1:x-7+j,y-16+j,7-j,1,j===0?C.gold:C.red);}
/* The whole school. Returns where each place is, as fractions, so labels can sit on it. */
// On a phone the buildings stand in three rows, one behind the other.
const isTall=(W,H)=>W/H<(W<260?1.3:1.1);
function ludus(W,H,t=0,lv={}){
  const p=new Px(W,H),tall=isTall(W,H),hz=Math.round(tall?H*.19:H*.34),spots={};
  backdrop(p,W,H,hz,t);aqueduct(p,tall?W*.34:W*.2,hz+1,tall?W*.3:W*.24);
  for(let y=hz;y<H;y++)for(let x=0;x<W;x++){const n=fbm(x*.05,y*.09,8);p.set(x,y,n>.62?C.sand2:n<.35?C.pale:hash(x,y,7)>.965?C.sand3:C.sand);}
  for(let x=0;x<W;x++){const g=2+Math.round(noise(x*.2,3,3)*4);for(let y=0;y<g;y++)p.set(x,hz+y,y>g-2?C.near2:C.near);}
  const spot=(k,x,y)=>spots[k]=[x/W,y/H];
  const L=tall?{tower:[9,H*.36,26,48],road:[W*.36,H*.345,W*.6,H*.21],yard:[W*.5,H*.52,W*.46,H*.098],bar:[5,H*.8,W*.45,52],inf:[W*.545,H*.8,W*.42,52]}
    :{tower:[W*.045,H*.62,30,62],road:[W*.655,H*.53,W*.3,H*.36],yard:[W*.47,H*.585,W*.155,H*.115],bar:[W*.03,H*.93,W*.25,62],inf:[W*.71,H*.93,W*.255,62]};
  // The road climbs a hill behind the school, and the Colosseum stands at its end.
  {const [x,y,w,h]=L.road,cx=x+w/2,top=u=>y-h*.62*Math.cos(clamp(u,-1,1)*Math.PI/2)**1.2;
    for(let X=Math.max(0,Math.round(x-w*.12));X<Math.min(W,x+w*1.12);X++){const u=(X-cx)/(w*.62),t=Math.round(top(u)+noise(X*.2,2,6)*2);for(let j=t;j<=y;j++)p.set(X,j,j<t+2?C.near2:hash(X,j,13)>.88?C.near2:C.near);}
    for(let i=0;i<=500;i++){const q=i/500,X=cx+Math.sin(q*Math.PI*2.5)*w*.3*(1-q*.75),Y=lerp(y+2,y-h*.6,q),r=lerp(4,1.5,q);for(let a=-r*1.5;a<=r*1.5;a++)for(let b=-r*.45;b<=r*.45;b++)p.set(Math.round(X+a),Math.round(Y+b),hash(Math.round(X+a),Math.round(Y),5)>.8?C.sand3:C.sand2);}
    for(const [u,k] of [[-.8,18],[-.62,15],[.66,15],[.84,19]])cypress(p,Math.round(cx+u*w*.55),Math.round(top(u*.9)+6),k);
    amphitheatre(p,cx-w*.27,y-h*.55,w*.54,h*.46);spot('road',tall?x+w*.7:cx,y);} // On a phone the sign stands clear of the two in the yard.
  tower(p,...L.tower);spot('scouts',L.tower[0]+L.tower[2]/2,L.tower[1]);
  for(const [x,h] of tall?[[W*.3,26],[W*.335,20],[W-5,24]]:[[W*.15,34],[W*.175,26],[W*.55,24],[W*.965,32],[W*.4,22]])cypress(p,Math.round(x),Math.round(tall?H*.35:H*.52),h);
  // Training yard
  const [yx,yy,rx,ry]=L.yard;
  for(let j=-ry-3;j<=ry+4;j++)for(let i=-rx-3;i<=rx+3;i++){const q=(i/rx)**2+(j/ry)**2,q2=(i/(rx+3))**2+(j/(ry+3))**2;if(q<1)p.set(Math.round(yx+i),Math.round(yy+j),hash(i,j,31)>.92?C.sand:q>.86&&j<0?C.sand2:C.pale);else if(q2<1)p.set(Math.round(yx+i),Math.round(yy+j),j>0?((Math.round(i)%6)===0?C.roof0:C.dado1):((Math.round(i)%6)===0?C.wall0:C.wall3));}
  const post=(x,y)=>{veil(p,x,y-1,8,2,.3);box(p,x,y-17,3,17,C.dark2);box(p,x,y-17,1,17,C.sand3);box(p,x-1,y-13,5,2,C.stone2);};
  post(Math.round(yx-rx*.72),Math.round(yy+ry*.3));post(Math.round(yx+rx*.7),Math.round(yy+ry*.25));
  const beat=t%8,A=beat<2?POSE.hit:beat<4?POSE.guard:POSE.idle,B=beat<2?POSE.guard:beat>5?POSE.hit:POSE.idle,fs=tall?.62:.72;
  // Far enough apart that a blade reaches the other's shield and no further.
  const APART=19;veil(p,yx-APART-9,yy+ry*.45,18,2,.3);veil(p,yx+APART-7,yy+ry*.45,18,2,.3);
  p.s=fs;figure(p,look({id:'cassian',loadout:'bulwark'}),(yx-APART)/fs,(yy+ry*.5)/fs,1,A);figure(p,look({id:'sila',loadout:'thraex'}),(yx+APART)/fs,(yy+ry*.5)/fs,-1,B);p.s=1;
  person(p,yx-rx*.72+7,yy+ry*.35,C.dado1,C.wall0,t>>1);person(p,yx+rx*.7-7,yy+ry*.4,C.water,C.sand3,t>>1);
  if(lv.training>1)rack(p,yx-6,yy-ry+7);
  if(lv.training>2)for(const s of[-1,1])person(p,yx+s*rx*.38,yy-ry*.45,s<0?C.leaf1:C.roof1,s<0?C.sand3:C.wall0,(t>>1)+1);
  if(lv.training>3)for(const s of[-1,1])pennant(p,yx+s*rx*.62,yy-ry*.6,s);
  if(lv.training>4)rack(p,yx-22,yy-ry+8),rack(p,yx+10,yy-ry+8);
  spot('training',yx,yy+ry);
  hall(p,...L.bar,{doors:[[.18,9,17],[.5,11,20],[.82,9,17]],wins:[],flags:[.34,.66],cols:[.04,.93]});spot('barracks',L.bar[0]+L.bar[2]/2,L.bar[1]);
  hall(p,...L.inf,{pediment:Math.round(L.inf[2]*.5),cols:[.28,.42,.56,.70],doors:[[.505,8,18]],wins:[.13,.87],mark:(x,y)=>{box(p,x,y-3,1,6,C.leaf0);p.set(x-1,y-2,C.leaf2);p.set(x+1,y,C.leaf2);p.set(x-1,y+1,C.leaf2);}});spot('medical',L.inf[0]+L.inf[2]/2,L.inf[1]);
  if(lv.medical>1)bush(p,L.inf[0]+4,L.inf[1]+1,4);
  if(lv.medical>2)bush(p,L.inf[0]+L.inf[2]-5,L.inf[1]+1,4);
  if(lv.medical>3)for(let i=0;i<5;i++)p.set(Math.round(L.inf[0]+L.inf[2]*.3+i*3),Math.round(L.inf[1]+2+(i%2)),i%2?C.gold:C.red);
  if(lv.medical>4)for(const s of[.36,.64])amphora(p,Math.round(L.inf[0]+L.inf[2]*s),Math.round(L.inf[1]+2));
  // Front wall and gate
  const gw=tall?46:62,gx=Math.round(W/2-gw/2),wt=Math.round(H-(tall?H*.068:H*.075));
  box(p,0,wt,W,H-wt,C.wall1);box(p,0,wt-3,W,4,C.roof2);for(let i=0;i<W;i+=4)box(p,i,wt-3,1,4,C.roof0);box(p,0,wt+1,W,2,C.wall0);box(p,0,H-6,W,6,C.dado1);for(let i=10;i<W;i+=18)box(p,i,wt+2,2,H-wt,C.wall2);
  const gh=tall?44:50;box(p,gx,H-gh,gw,gh,C.wall2);box(p,gx+gw-3,H-gh,3,gh,C.wall0);box(p,gx-2,H-gh-3,gw+4,4,C.wall3);roof(p,gx+2,H-gh-13,gw-4,10,4);
  arch(p,gx+gw/2-(tall?10:13),H-gh+11,tall?20:26,gh-11,C.sand2,C.dado1);box(p,gx+6,H-gh+4,gw-12,4,C.dado1);for(let i=0;i<gw-18;i+=4)box(p,gx+9+i,H-gh+5,2,2,C.gold);
  for(const s of[-1,1]){const x=Math.round(W/2+s*(gw/2-6));box(p,x,H-gh+18,1,8,C.dark2);p.set(x,H-gh+17,C.gold);p.set(x,H-gh+16-(t%2),C.white);p.set(x+(t%2?1:-1),H-gh+17,C.roof3);}
  person(p,W/2-3,H-2,C.water,C.wall0,t>>1);person(p,W/2+4,H-3,C.leaf1,C.sand3,(t>>1)+1);spot('gate',W/2,H-2);
  amphora(p,gx-8,wt-3);amphora(p,gx-14,wt-3);bush(p,gx+gw+10,wt-5,4);
  for(let i=0;i<3;i++){const bx=Math.round(W*.2+i*13+Math.sin(t*Math.PI/4)*1.5),by=Math.round(hz*.35+i*4+Math.sin(t*Math.PI/4+i)*2),f=(t+i)%2;p.set(bx,by,C.dark2);p.set(bx-1,by-f,C.dark2);p.set(bx+1,by-f,C.dark2);p.set(bx-2,by-f*2+1,C.dark2);p.set(bx+2,by-f*2+1,C.dark2);}
  return {p,spots};
}
/* The arena stage: crowd, wall and sand, without the fighters. */
function stage(W,H){
  const p=new Px(W,H),sy=Math.round(H*.56),crowd=[C.red,C.gold,C.white,C.water,C.leaf2,C.dado1,C.wall1,C.roof2];
  for(let y=0;y<H*.1;y++)for(let x=0;x<W;x++)p.set(x,y,(x>>4)%2?C.dado1:C.wall2);
  for(let x=0;x<W;x++){const sag=Math.round(Math.abs(Math.sin(x*Math.PI/32))*4);for(let y=0;y<sag;y++)p.set(x,Math.round(H*.1)+y,(x>>4)%2?C.dado0:C.wall0);}
  const y0=Math.round(H*.1)+4,rows=5,rh=(sy-10-y0)/rows;
  for(let y=y0;y<sy;y++)for(let x=0;x<W;x++)if(p.d[(y*W+x)*4+3]===0||y>y0)p.set(x,y,C.dark2);
  for(let r=0;r<rows;r++){const y=Math.round(y0+r*rh+3);box(p,0,y+rh-3,W,2,r%2?C.stone0:C.wall0);for(let x=(r%2)*3;x<W;x+=6){const q=hash(x,r,12);if(q<.12)continue;const c=crowd[Math.floor(q*8)],s=[C.wall0,C.sand3,C.dark2][Math.floor(hash(x,r,5)*3)],b=Math.round(hash(x,r,8)*2);box(p,x+1,y+b,2,2,s===C.dark2?C.roof1:s);box(p,x,y+2+b,4,rh-4,c);veil(p,x+3,y+2+b,1,rh-4,.35);}veil(p,0,y-2,W,rh,.26-(r*.05));}
  box(p,0,sy-11,W,11,C.dado1);box(p,0,sy-12,W,2,C.gold);box(p,0,sy-3,W,3,C.dado0);for(let x=8;x<W;x+=26){box(p,x,sy-8,12,1,C.gold);box(p,x,sy-6,12,1,C.gold);box(p,x,sy-8,1,3,C.gold);box(p,x+11,sy-8,1,3,C.gold);}
  for(let y=sy;y<H;y++)for(let x=0;x<W;x++){const n=fbm(x*.04,y*.13,14);p.set(x,y,y<sy+5?C.sand3:n>.62?C.sand2:n<.33?C.pale:C.sand);}
  veil(p,0,sy,W,3,.3);return p;
}
/* ---- Time of day ----
   Recolours a finished daylight drawing, then lets torches light it in stepped pools. */
const HOURS={
  dusk:{ambient:[.86,.6,.62],sky:[[70,52,108],[246,152,92]],stars:.998},
  night:{ambient:[.36,.34,.6],sky:[[22,20,48],[86,48,92]],stars:.992}
};
const TORCH=[1.02,.86,.62]; // How torchlight tints what it falls on.
function darken(p,time,o){
  const {w:W,h:H,d}=p,{ambient:am,sky,stars}=HOURS[time],{horizon=0,lights=[],windows=[],fires=[],flicker=0}=o;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;
    if(y<horizon&&d[i+2]>d[i]*1.02&&d[i+2]>120){const t=y/horizon;for(let k=0;k<3;k++)d[i+k]=lerp(sky[0][k],sky[1][k],k<2?t*t:t);if(t<.75&&hash(x,y,91)>stars){d[i]=d[i+1]=235;d[i+2]=210;}continue;}
    // Dark windows and arches are lit from inside.
    if(d[i]===C.dark2[0]&&d[i+1]===C.dark2[1]&&windows.some(g=>x>=g[0]&&x<g[0]+g[2]&&y>=g[1]&&y<g[1]+g[3])){const q=hash(x>>3,y>>4,90);if(q>.3){[d[i],d[i+1],d[i+2]]=q>.7?[255,196,92]:[232,138,56];continue;}}
    let l=0;for(const[a,c,r,k]of lights){const dx=x-a,dy=(y-c)*1.35,q=(dx*dx+dy*dy)/(r*r);if(q<1)l+=(1-Math.sqrt(q))**2*1.7*k;}
    l=clamp(Math.round((l+BAYER[(y&3)*4+(x&3)]*.16)*5)/5);
    for(let k=0;k<3;k++)d[i+k]*=am[k]+(TORCH[k]-am[k])*l;}
  for(const[x,y]of fires){box(p,x-1,y+1,3,2,C.dark);p.set(x,y,C.white);p.set(x-1,y,C.gold);p.set(x+1,y,C.gold);p.set(x,y-1,C.gold);p.set(x+(flicker%2?1:-1),y-1,C.roof3);p.set(x,y-2-(flicker%2),C.roof3);}
  return p;
}
// The school at a time of day: 'day', 'dusk' or 'night'.
function school(W,H,t,levels,time){
  const scene=ludus(W,H,t,levels);if(time==='day')return scene;
  const at=k=>[scene.spots[k][0]*W,scene.spots[k][1]*H],tall=isTall(W,H),[yx,yb]=at('training'),[gx]=at('gate'),[sx,ay]=at('road'),ax=tall?W*.66:sx,[bx,by]=at('barracks'),[ix,iy]=at('medical'),[tx,ty]=at('scouts');
  const rx=tall?W*.46:W*.155,ry=tall?H*.098:H*.115,cy=yb-ry,flare=t%2?1:.94,fires=[[yx-rx*.9,cy-ry*.75],[yx+rx*.9,cy-ry*.75],[yx-rx*.55,yb+1],[yx+rx*.55,yb+1]].map(a=>a.map(Math.round));
  darken(scene.p,time,{flicker:t,horizon:Math.round(tall?H*.19:H*.34),windows:[[ax-W*.32,ay-H*.45,W*.64,H*.45],[ix-W*.22,iy-60,W*.44,60]],fires,
    lights:[...fires.map(f=>[f[0],f[1]+4,46*flare,.8]),[yx,cy,rx*1.1,.75],[gx,H-14,52*flare,1],[bx,by-6,44,.8],[ix,iy-6,44,.8],[ax,ay+2,tall?46:70,.7],[tx,ty,24,.7]]});
  if(time==='night'){const mx=Math.round(W*(tall?.5:.36)),my=Math.round(H*(tall?.055:.1));for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++)if(i*i+j*j<38)scene.p.set(mx+i,my+j,(i-3)**2+(j+2)**2<24?[42,34,66]:[250,236,196]);}
  return scene;
}
// A grand arena, empty. Drawn once for each size and time of day.
function arenaBack(W,H,time){
  const p=stage(W,H),wall=H*.56,n=Math.max(2,Math.round(W/75)),fires=Array.from({length:n},(_,i)=>[Math.round((i+.5)*W/n),Math.round(wall-14)]);
  if(time!=='day')darken(p,time,{fires,lights:[...fires.map(f=>[f[0],f[1],34,.75]),[W/2,H*.86,Math.max(W*.42,90),1.15]]});
  return p;
}
// Outside the main gate, where free agents wait to be seen: the wall of the school, its gate and the scouts' tower.
function gate(W,H,time){
  const p=new Px(W,H),hz=Math.round(H*.5),sy=Math.round(H*.72);
  backdrop(p,W,H,hz);
  for(let x=20;x<W;x+=61+Math.round(hash(x,1,3)*30))cypress(p,x,hz+6,24+Math.round(hash(x,2,3)*10));
  const top=Math.round(H*.4),doors=[],fires=[];
  box(p,0,top,W,sy-top,C.wall1);for(let y=top;y<sy;y++)for(let x=0;x<W;x++)if(hash(x,y,4)>.94)p.set(x,y,C.wall2);
  box(p,0,top,W,2,C.roof2);box(p,0,top+2,W,1,C.dark);veil(p,0,top+3,W,3,.3);box(p,0,sy-9,W,9,C.dado1);box(p,0,sy-10,W,1,C.gold);
  for(let x=0;x<W;x+=4)p.set(x,top,C.roof0);
  for(let x=46,i=0;x<W-20;x+=92,i++){
    if(i%3===0){arch(p,x-11,sy-31,22,31,C.dark2,C.gold);doors.push([x-11,sy-31,22,31]);for(const s of[-17,16]){box(p,x+s-2,top+7,6,13,C.red);box(p,x+s-2,top+7,6,1,C.gold);}}
    else if(i%3===1)tower(p,x-12,sy,24,Math.round(H*.44));
    else{for(const s of[-14,-1,12])column(p,x+s,top+4,sy-top-14);amphora(p,x+7,sy);}
    fires.push([x+46,top+14]);
  }
  for(let y=sy;y<H;y++)for(let x=0;x<W;x++){const n=fbm(x*.04,y*.13,14);p.set(x,y,n>.62?C.sand2:n<.33?C.pale:C.sand);}
  veil(p,0,sy,W,3,.3);
  if(time!=='day')darken(p,time,{horizon:hz-14,windows:doors,fires,lights:fires.flatMap(f=>[[f[0],f[1],44,.9],[f[0],H-6,60,.9]])});
  return p;
}
// The same arena with everybody in it. places: {x, joints, dir} for each; without dir the first faces the others.
function arenaFrame(back,fighters,places){
  const p=new Px(back.w,back.h),ground=back.h-6;p.d.set(back.d);
  places.forEach(({x})=>veil(p,x-15,ground-1,30,3,.3));
  // Whoever is on the ground is drawn first, so the other stands in front.
  places.map((_,i)=>i).sort((a,b)=>(places[b].joints===POSE.down)-(places[a].joints===POSE.down)).forEach(i=>figure(p,look(fighters[i]),Math.round(places[i].x),ground,places[i].dir||(i?-1:1),places[i].joints));
  return p;
}
// A still picture of one or two fighters. poses: one name from POSE for each. One fighter alone stands in the middle.
function arena(W,H,time,fighters,poses){
  const gap=fighters.length>1?(poses.includes('down')?26:19):0;
  return arenaFrame(arenaBack(W,H,time),fighters,fighters.map((_,i)=>({x:W/2+(i?1:-1)*gap,joints:POSE[poses[i]]})));
}
// Two poses are near enough to snap together.
const near=(a,b)=>['hd','hw','ff'].every(k=>Math.abs(a[k][0]-b[k][0])+Math.abs(a[k][1]-b[k][1])<2);
// Shifts the upper body, leaving the feet where they are.
const shift=(P,n)=>({...P,hd:[P.hd[0],P.hd[1]+n],ch:[P.ch[0],P.ch[1]+n*.8],ew:[P.ew[0],P.ew[1]+n],hw:[P.hw[0]+n*.6,P.hw[1]+n],es:[P.es[0],P.es[1]+n*.8],hs:[P.hs[0],P.hs[1]+n*.8]});

/* ---- What a career has left on them ----
   marks.js says who wears what. */
const STREAK={bun:1,braids:1,long:1,topknot:1,crop:1,curls:1};
// Where a wound can be, in portrait units: both ends, how far the middle bends aside, and how wide it is there.
// The first goes through the brow, but spares the eye.
const WOUNDS=[[[57.8,31.6],[52.2,52],.8,1.05],[[61.4,43.4],[51.2,50.4],.6,.95],[[42,44.6],[55.8,47.4],.5,.85],[[36.6,47],[41.8,57],-.5,.95]];
function worn(f,seed){
  const marks=f.marks||[],has=k=>marks.some(m=>m[0]===k);if(!marks.length)return {};
  const at=Math.floor(hash(seed,18,17)*4),scars=marks.filter(m=>m[0]==='scar').map((m,i)=>(at+i*(1+Math.floor(hash(seed,19,17)*3)))%4);
  const out={worn:[...new Set(marks.map(m=>m[0]))].filter(k=>k!=='scar'&&k!=='ears').sort().join(' '),scars};
  out.ears=marks.filter(m=>m[0]==='ears').length;
  if(has('laurel'))out.band='';if(has('ink'))out.wrap=0;if(has('paint'))out.paint=false;
  return out;
}
// A clean cut: a deep groove with one lit edge, pointed at both ends.
function scar(p,F,place){
  const [[x1,y1],[x2,y2],bend,wide]=WOUNDS[place],sk=RAMP[F.skin],long=Math.hypot(x2-x1,y2-y1),nx=-(y2-y1)/long,ny=(x2-x1)/long;
  // from, to: how far the two sides of the shape lie from the middle of the cut.
  const slash=(from,to,t)=>{const side=(by,q)=>{const d=bend*Math.sin(Math.PI*q)+by*Math.sin(Math.PI*(.06+q*.88))**.6;return [lerp(x1,x2,q)+nx*d,lerp(y1,y2,q)+ny*d];},steps=[0,.1,.25,.4,.5,.6,.75,.9,1];
    p.poly([...steps.map(q=>side(from,q)),...steps.map(q=>side(to,1-q))],sk,{line:0,dither:0,t});};
  slash(-wide*1.1,wide*1.25,.62); // Whole skin around it: no hair grows on a scar.
  slash(-wide*1.25,-wide*.3,1);slash(-wide*.5,wide*.75,.16);
  if(!place)eye(p,F,1);
}
function eye(p,F,s){
  const x=48+s*6.6;p.ell(x,41.2,3.8,2.3,RAMP.cream,{line:0,add:.25});p.ell(x+.6,41.2,1.75,2.2,RAMP[F.eyes],{line:0,amb:F.eyes==='hair1'?0:.22,k:.1});p.cap(x-3.6,39.6,x+3.6,39.6,.7,.7,RAMP[F.skin],{line:0,amb:0,k:.1});
}
const WEAR={
  paint(p,F){p.poly([[35.4,37.6],[60.8,37.6],[61.4,45.2],[52,44.6],[48,43],[44,44.6],[34.8,45.2]],RAMP.red,{t:()=>.5,line:0,a:.62});eye(p,F,-1);eye(p,F,1);},
  streak(p,F){if(STREAK[F.style])p.poly([[50,14],[54,13],[58.6,19.6],[60.8,26.9],[57.2,26.9],[54.6,20.6]],F.hair==='hair3'?RAMP.hair1:RAMP.hair3,{t:x=>x<57?.95:.7,line:0});},
  ink(p){const c=RAMP.blue,at=(...l)=>l.map(([x,y])=>[x-4.5,y]);p.poly(at([33,75.5],[39,73],[45,75.5],[43.6,84],[39,88],[34.4,84]),c,{t:.22,line:0});p.poly(at([35,77],[39,75.2],[43,77],[42,83.2],[39,86],[36,83.2]),RAMP.skin2,{t:.62,line:0});p.poly(at([39,76.6],[41.2,81],[39,84.6],[36.8,81]),c,{t:.22,line:0});},
  torque(p){const gold=RAMP.gold;for(let i=0;i<=14;i++){const q=i/14;p.ell(36.5+q*23,64+Math.sin(q*Math.PI)*8.5,2.4,2.2,gold,{amb:i%2?.28:.5});}for(const x of[36.5,59.5])p.ell(x,63.8,3.2,3.2,gold,{amb:.5});},
  tablet(p){for(const x of[39,57])p.cap(x,64,48,75,.8,.8,RAMP.leather,{line:0});p.poly([[43,74],[53,74],[53,85],[48,88],[43,85]],RAMP.bronze,{t:(x,y)=>.9-(y-74)*.03});for(const y of[77,79.5,82])p.cap(45.4,y,50.6,y,.45,.45,RAMP.hair1,{line:0,amb:0,k:.1});},
  laurel(p){for(const s of[-1,1])for(let i=0;i<6;i++){const x=48+s*(2+i*2.9),y=27.5+i*i*.12-i*.2;p.ell(x+s*1.4,y-2.4,3.1,1.5,RAMP.gold,{rot:s*-.8,amb:.5});p.ell(x+s*1.7,y+1.5,2.9,1.4,RAMP.gold,{rot:s*.55,amb:.36});}p.ell(48,28,2.2,2.2,RAMP.red,{amb:.5});},
  patch(p){p.cap(37,30.5,62.5,46.5,.95,.95,RAMP.hair1,{line:0});p.ell(54.8,41.2,6.2,5.6,RAMP.leather,{amb:.2});p.ell(54.8,41.2,1.1,1.1,RAMP.gold,{line:0,amb:.6});},
  ribbon(p){const c=RAMP.red;p.cap(60,20,70,27,2.2,1.2,c,{amb:.5});p.cap(60,20,69.5,17,2.2,1.2,c,{amb:.5});p.cap(60.5,21,65,36,1.7,.9,c,{amb:.42});p.ell(60,20,3,3,c,{add:.15});}
};
function wear(p,F){
  if(!F.scars)return;
  if(F.worn.includes('paint'))WEAR.paint(p,F);
  for(const x of F.scars)scar(p,F,x);
  for(const k of Object.keys(WEAR))if(k!=='paint'&&F.worn.includes(k)){
    // In the frame the chest is cut off, so what is worn there is drawn smaller: the ink on the neck, the tablet higher up.
    const kept=[p.s,p.ox,p.oy],place=F.framed&&{ink:[1,7.5,23.5],tablet:[1.4,-8.4,6.7]}[k];
    if(place)[p.s,p.ox,p.oy]=place;WEAR[k](p,F);[p.s,p.ox,p.oy]=kept;
  }
}

/* ---- What the rest of the game uses ---- */
const portraits=new Map();
// A portrait as an image address. Each one is made once. helm: see portrait; with a helmet it is a whole portrait at this
// many dots to a unit, without one it is only face and shoulders. A face made of pieces waits for a drawn helmet with the
// visor up, and stays bare until then, and so does everybody whose class wears none.
function portraitURL(f,scale=1,helm=''){
  const F=features(f);helm=helmOf(f,F,helm);if(helm)F.helm=helm;const tide=typeof TideKit!=='undefined'&&TideKit.enabled()&&F.art&&TideKit.hasSet(f.loadout)&&!smooth(f);
  const key=(tide?'tide:':'')+scale+JSON.stringify(F);
  if(tide&&!portraits.has(key)){
    const base=made({...F,art:{...F.art,cloth:'tunic-high',hair:f.loadout==='vanguard'?F.art.hair:'',shown:F.art.shown.filter(k=>k!=='laurel'&&k!=='ribbon')}});
    const m=TideKit.dress(base,TideKit.names,F.art.tall,PortraitArt.WOOL[F.art.wool],f.loadout),p=new Px(m.w,m.h);
    p.d.set(m.d);
    portraits.set(key,p.to(document.createElement('canvas')).toDataURL());
  }
  if(!portraits.has(key))portraits.set(key,(helm?portrait(F,scale):framed(F)).to(document.createElement('canvas')).toDataURL());
  return portraits.get(key);
}
// Whether this class wears a helmet, and the picture of somebody dressed for a match.
const hasHelmet=f=>!BAREHEADED.includes(f.loadout);
const helmOf=(f,F,helm)=>!hasHelmet(f)||F.art&&(helm==='up'||typeof TideKit!=='undefined'&&TideKit.enabled()&&TideKit.hasSet(f.loadout)&&!smooth(f))?'':helm;
const helmed=(f,helm='down')=>'<span class="portrait'+(helmOf(f,features(f),helm)?' helmed':'')+'" data-who="'+String(f.id).replace(/[&<"]/g,'')+'" style="background-image:url('+portraitURL(f,2,helm)+')" aria-hidden="true"></span>';
// kit: the drawing tools, for map-art.js and stone-art.js.
return {during,standards,portrait,portraitURL,hasHelmet,helmed,school,arena,arenaBack,gate,arenaFrame,POSE,mix,near,shift,look,features,kit:{helmet,visorUp,Px,RAMP,C,BAYER,hex,hash,lerp,clamp,noise,fbm,box,veil,arch,hall,tower,bush,amphitheatre,darken,figure,backdrop,column,roof,cypress,amphora}};
})();
