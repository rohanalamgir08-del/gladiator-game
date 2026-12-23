/* The map of the four regions: one height field makes coast, borders, scenery and roads.
   Placeholder art like art.js, whose drawing tools it borrows. Redraw it freely: the rest of the
   game only uses draw() and the PLACES of the regions, as shares of width and height. */
const MapArt=(()=>{
'use strict';
const {Px,RAMP,C,BAYER,hex,hash,lerp,clamp,noise,fbm,box,veil,arch,hall,tower,bush,amphitheatre,darken}=Art.kit;
const REG={Vardania:[.36,.17],Aurelia:[.3,.5],Sareth:[.52,.84],Thessara:[.79,.45]};
function land(u,v,asp=1){
  const w=(fbm(u*5,v*5/asp,40)-.5)*.2,z=(fbm(u*5+9,v*5/asp,41)-.5)*.2;let best=9,name='',second=9;
  for(const[k,[x,y]]of Object.entries(REG)){const sx=k==='Vardania'?1.1:k==='Sareth'?1.18:k==='Thessara'?.78:1,sy=k==='Thessara'?1.05:.88,d=Math.hypot((u+w-x)/sx,(v+z-y)/sy);if(d<best){second=best;best=d;name=k;}else if(d<second)second=d;}
  const rough=(fbm(u*13,v*13/asp,44)-.5)*(name==='Thessara'?.2:.1);
  return {h:.235-best+rough,name,edge:second-best,m:fbm(u*9,v*9/asp,47)};
}
const BIOME={Aurelia:['#a9bd5d','#8fae52','#c8c56b','#7a9a4b'],Sareth:['#efcf86','#e4b968','#f7e0a4','#cf9a52'],Vardania:['#7fa38a','#5c8878','#dfe9e4','#43705f'],Thessara:['#b9c06a','#9bb56b','#ddd292','#7f9f5d']};
function terrain(W,H){
  const p=new Px(W,H),asp=W/H,B=Object.fromEntries(Object.entries(BIOME).map(([k,v])=>[k,v.map(hex)])),sea=['#2c6f9c','#3b87ad','#5aa6bb','#93cfca'].map(hex);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=land(x/W,y/H,asp),d=BAYER[(y&3)*4+(x&3)];
    if(q.h<0){const s=clamp(3+q.h*22+d*.8,0,3);let c=sea[Math.round(s)];if(q.h<-.05&&(x+Math.round(noise(x*.1,y*.2,9)*14))%23<3&&y%9===0)c=sea[2];p.set(x,y,c);}
    else if(q.h<.012)p.set(x,y,hex('#f6e2ac'));
    else{const b=B[q.name];p.set(x,y,q.edge<.008?hex('#7d5a45'):b[q.m+d*.08>.58?1:q.m+d*.08<.4?2:0]);}
  }
  // Cliffs, then trees, dunes and peaks, back to front
  for(let y=1;y<H;y++)for(let x=0;x<W;x++){const q=land(x/W,y/H,asp),a=land(x/W,(y-1)/H,asp);if(q.h<0&&a.h>=0){p.set(x,y,hex('#a97a4e'));p.set(x,y+1,hex('#7a5344'));p.set(x,y+2,sea[3]);}}
  for(let y=3;y<H-3;y+=5)for(let x=3;x<W-3;x+=6){const X=Math.round(x+hash(x,y,50)*5),Y=Math.round(y+hash(x,y,51)*4),q=land(X/W,Y/H,asp),r=hash(x,y,52);if(q.h<.03||q.edge<.02)continue;
    if(q.name==='Vardania'){if(q.m>.54&&r>.35){const h=6+Math.round(r*6);for(let j=0;j<h;j++)for(let i=-j;i<=j*.9;i++)p.set(X+i,Y-h+j,j<h*.36?hex(i<0?'#ffffff':'#c5d6dc'):hex(i<0?'#8f9c9a':'#5a6a76'));}else if(r>.4)for(let j=0;j<6;j++)for(let i=-(j>>1);i<=j>>1;i++)p.set(X+i,Y-6+j,hex(i>0?'#23483f':'#386554'));}
    else if(q.name==='Aurelia'){if(r>.74)bush(p,X,Y,2);else if(r<.16)for(let i=0;i<6;i++)for(let j=0;j<4;j++)p.set(X+i,Y+j,hex(j%2?'#d9b84d':'#b98f3a'));}
    else if(q.name==='Sareth'){if(q.m>.6&&r>.4){for(let i=0;i<9;i++)p.set(X+i,Y-Math.round(Math.sin(i/8*3.1)*2),hex('#c48a48'));}else if(r>.86){box(p,X,Y-5,1,5,C.dark2);for(const[i,j]of[[-2,-5],[-1,-6],[0,-6],[1,-6],[2,-5],[3,-4],[-3,-4]])p.set(X+i,Y+j,C.leaf1);}}
    else if(r>.72){for(let j=0;j<7;j++)for(let i=-1;i<=1;i++)if(Math.abs(i)<=j/3)p.set(X+i,Y-7+j,hex(i>0?'#23483f':'#4d7f4a'));}
  }
  // Roads from the capital
  const road=(a,b)=>{const n=90;for(let i=0;i<=n;i++){const t=i/n,x=Math.round((lerp(a[0],b[0],t)+Math.sin(t*7)*.014)*W),y=Math.round((lerp(a[1],b[1],t)+Math.sin(t*5)*.01)*H),q=land(x/W,y/H,asp);if(q.h>0?i%3!==2:i%5===0){p.set(x,y,q.h>0?hex('#fff0c4'):C.white);p.set(x,y+1,q.h>0?hex('#8f6547'):C.white);}}};
  road(REG.Aurelia,REG.Vardania);road(REG.Aurelia,REG.Sareth);road(REG.Aurelia,REG.Thessara);
  for(const k in REG){const X=Math.round(REG[k][0]*W),Y=Math.round(REG[k][1]*H);veil(p,X-9,Y,22,3,.3);
    if(k==='Aurelia'){amphitheatre(p,X-13,Y+2,20,13);hall(p,X+6,Y+2,14,12,{roof:5,cols:[.2,.6]});}
    else if(k==='Vardania'){box(p,X-10,Y-6,20,8,C.dark2);for(let i=-10;i<10;i+=2)box(p,X+i,Y-8,1,9,C.sand3);tower(p,X-3,Y+2,8,12);}
    else if(k==='Sareth'){box(p,X-10,Y-8,20,10,C.wall2);box(p,X+6,Y-8,4,10,C.wall0);p.ell(X,Y-8,6,6,RAMP.gold,{clip:(x,y)=>y<Y-7});arch(p,X-2,Y-5,5,7);box(p,X-13,Y-16,2,18,C.wall3);box(p,X+12,Y-16,2,18,C.wall1);}
    else{hall(p,X-11,Y+2,22,17,{roof:5,pediment:18,cols:[.08,.28,.5,.7,.88]});}
  }
  return p;
}
// time is 'day', 'dusk' or 'night', as at the school. Each region's chief town lights its lamps.
function draw(W,H,time){
  const p=terrain(W,H);
  if(time!=='day')darken(p,time,{lights:Object.values(REG).map(([x,y])=>[Math.round(x*W),Math.round(y*H)-4,46,1.1])});
  return p;
}
return {draw,PLACES:REG};
})();
