// Experimental class-specific material ramps. Native 112x180 equipment layers only.
// The bronze baseline retains its metal pixels; plume cleanup is shared.
const ArmorMaterials=(()=>{
 const metals=[
  ['bronze','Bronze','4d2c19 935326 cf9148 f5ce86'],
  ['iron','Forged iron','111316 292c30 45484c 676c71 898e92 a9adb1 c0c4c6'],
  ['steel','Steel','151b23 333943 505c68 76838f a1acb7 c5cdd4 e0e5e9'],
  ['brass','Brass','302712 50401e 77602c a18a49 c9ac50 e1c875 f4e3a8'],
  ['copper','Copper','341912 51291e 844333 a85b3e ce8058 eba17b ffd3ae'],
  ['silver','Polished silver','171d29 414955 69798a 9aaabb c2cdd8 e3eaf1 fffdf8'],
  ['gold','Gilded bronze','3f2510 65401a 98601e c29532 e7bb46 f5d579 ffeeb4'],
  ['burnished','Burnished bronze','24110b 452418 774327 9a5c2c b47b40 d8a35a efc47c'],
  ['blackened','Blackened iron','0e1013 1b1d22 303137 44464c 5e6068 777b82 a0a3a6'],
  ['blue','Blue steel','101720 18232f 344b61 486a80 65829b 90acbf bfd9e4'],
  ['white','Imperial white steel','29303b 626a79 929eae b6bfcc d5dce5 f1f1f1 fffdf5'],
  ['obsidian','Obsidian steel','08090c 101014 1b1c24 282b35 414550 5b626f 8b909d'],
 ].map(([id,label,hex])=>({id,label,ramp:hex.split(' ').map(v=>[0,2,4].map(k=>parseInt(v.slice(k,k+2),16)))}));
 const byId=Object.fromEntries(metals.map(m=>[m.id,m]));
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function color(rgb,id){
  if(id==='bronze')return rgb;
  const [r,g,b]=rgb;
  // Bronze red channel is not a reliable brightness proxy. Use the original
  // visible light and retain the darkest cavities, regardless of material.
  const l=.25*r+.60*g+.15*b;
  if(l<14){const neutral=byId[id].ramp[0];return neutral.map(v=>Math.round(v*l/20));}
  const t=clamp((l-10)/218,0,1);
  const ramp=byId[id].ramp,p=t*(ramp.length-1),lo=Math.min(ramp.length-2,Math.floor(p));
  return ramp[lo].map((v,k)=>Math.round(v+(ramp[lo+1][k]-v)*(p-lo)));
 }
 function line(x,points){
  for(let i=1;i<points.length;i++)if(x<=points[i][0]){
   const [a,b]=points[i-1],[c,d]=points[i];return b+(d-b)*(x-a)/(c-a);
  }
  return points.at(-1)[1];
 }
 // Class-specific paths follow the raised lips in the native 112x180 sprites.
 const seams={
  secutor:[[[2,127],[11,131],[19,135],[25,139],[33,143]],[[0,137],[6,139],[15,144],[22,148],[29,150]]],
  thraex:[[[0,135],[6,137],[15,134],[22,136],[27,139],[34,132]],[[0,143],[8,144],[14,145],[21,148],[29,141]]],
  hoplomachus:[[[78,143],[86,143],[93,140],[104,133],[111,131]]],
  vanguard:[[[80,140],[83,140.5],[87,140],[90,138.5],[93,135.5],[96,132.5],[99,129.5],[102,128],[104,126.5],[108,126],[111,126]],[[85,146],[88,148],[91,148],[94,146],[97,145],[99,143],[102,140.5],[104,140],[107,138],[111,138]]],
  dimachaerus:[[[2,127],[5,128],[9,130],[13,132],[17,134],[21,136],[25,138],[29,140]],[[0,135],[4,137],[8,139],[12,141],[16,143],[20,145],[24,147],[27,147]],[[0,145],[4,146],[8,148],[12,150],[16,152],[19,153],[22,154]]]
 };
 function near(x,y,path,width){
  return x>=path[0][0]&&x<=path.at(-1)[0]&&Math.abs(y-line(x,path))<=width;
 }
 function hair(key,x,y){
  if(key==='bulwark')return TideKit.murPlume(x,y);
  if(key==='thraex')return y<line(x,[[39,21],[46,18],[51,15],[59,15],[66,18],[73,22]]);
  if(key==='hoplomachus')return y<line(x,[[10,57],[21,54],[26,46],[32,40],[43,35],[51,31],[61,31],[69,35],[79,40],[86,47],[91,55],[101,57]]);
  if(key==='dimachaerus')return y<34||(y<=43&&Math.abs(x-55.5)<=11-(y-34)*.43);
  return false;
 }
 function trim(key,x,y){
  switch(key){
   case 'bulwark':
    return (y<=30&&x>=50&&x<=61)||(y<=54&&x>=52&&x<=60)||
     (y>=54&&y<=104&&Math.abs(x-55.5)<=Math.max(.5,3.5-Math.max(0,y-98)/2))||
     near(x,y,[[2,79],[10,71],[20,64],[30,59],[40,55],[50,53],[60,53],[70,55],[80,59],[90,63],[100,70],[109,79]],1.8);
   case 'secutor':return (x>=51&&x<=59)||near(x,y,[[16,65],[24,63],[44,62],[70,62],[89,63],[96,65]],1.7);
   case 'thraex':return (y>=37&&x>=51&&x<=60)||(y>=21&&y<=28&&x>=52&&x<=57)||
    (y>=34&&y<=36&&x>=43&&x<=68)||near(x,y,[[5,72],[15,70],[27,66],[40,63],[55,61],[70,63],[84,67],[96,71],[107,72]],1.8);
   case 'hoplomachus':return (x>=52&&x<=59)||(y<=39&&x>=48&&x<=63)||
    near(x,y,[[11,79],[22,71],[36,66],[55,62],[74,66],[90,71],[100,79]],1.7)||
    // Inlay on the inner cheek seams and the central chin plates only.
    near(y,x,[[91,36],[95,38],[99,39],[104,40],[109,42]],1.05)||
    near(y,x,[[91,74],[95,73],[99,72],[104,71],[109,69]],1.05)||
    near(x,y,[[42,109],[46,111],[50,112],[55,114],[60,112.5],[65,111],[69,109]],1.15);
   case 'dimachaerus':return (y<=46&&x>=49&&x<=62)||near(x,y,[[23,54],[26,54.5],[28,52.5],[30,52.5],[32,50.5],[36,48.5],[40,47.5],[44,46.5],[48,46.5],[55,46],[63,46],[68,47],[73,48.5],[78,50],[82,52.5],[86,53],[88,56]],1.85)||near(x,y,[[21,65],[25,63],[30,61],[35,59],[40,58],[48,57.5],[56,57.5],[66,57.5],[73,59],[78,59],[82,61.5],[86,63.5],[91,65]],1.85);
   default:return false;
  }
 }
 function classify(name,src,key='bulwark'){
  const mask=new Uint8Array(src.length/4);
  const buckle=key==='bulwark'?[0xffe9aa,0xd38535,0x90461e]:[0xffe3a4,0xf6bc69,0xdf9846,0xc57a35,0x8a4625];
  for(let p=0;p<mask.length;p++){
   const i=p*4,x=p%112,y=Math.floor(p/112);
   if(!src[i+3])continue;
   if(name==='harness'){
    if((key!=='bulwark'||(x>=38&&x<=48&&y>=136&&y<=146))&&buckle.includes(src[i]*65536+src[i+1]*256+src[i+2]))mask[p]=2;
   }else if(name!=='helmet'||!hair(key,x,y))mask[p]=1;
  }
  if(name==='harness')return mask;
  // Inset bands follow the whole contour, including concave edges. Keep
  // the outer ink pixel and don't draw a border on the portrait crop.
  const distance=mask.slice();
  for(let d=1;d<=3;d++){
   const prev=distance.slice();
   for(let p=0;p<mask.length;p++)if(prev[p]===d){
    const x=p%112;
    if(prev[p-112]===d&&prev[p+112]===d&&(!x||prev[p-1]===d)&&(x===111||prev[p+1]===d))distance[p]++;
   }
  }
  const top=Array(112).fill(180),left=Array(180).fill(112);
  if(name==='shoulders'&&key==='vanguard')for(let p=0;p<mask.length;p++)if(mask[p]){
   const x=p%112,y=Math.floor(p/112);
   top[x]=Math.min(top[x],y);left[y]=Math.min(left[y],x);
  }
  for(let p=0;p<mask.length;p++)if(mask[p]){
   const x=p%112,y=Math.floor(p/112);
   let accent=distance[p]===2||distance[p]===3;
   if(name==='helmet'){
    // Keep the swept brim's two lips, leaving the jaw guard in the primary metal.
    if(key==='bulwark'){
     const rear=(x<26||x>85)&&y>=77;
     accent=accent&&rear;
    }
    if(key==='thraex'&&y>=65&&y<=79){
     // The face plate rises behind the brim. Trace its own vertical rim
     // instead of letting the exterior silhouette turn into the face.
     const faceSide=near(y,x,[[67,22],[71,22],[75,21.5],[79,22]],1.15)||
                    near(y,x,[[67,91],[71,91],[75,90],[79,89.5]],1.15);
     const wing=(x<=20||x>=92)&&y>=70;
     accent=(accent&&wing)||faceSide;
    }
    // Hoplomachus uses the central pillar, crosswise brim and inner cheek inlays.
    if(key==='hoplomachus')accent=false;
    accent ||= trim(key,x,y);
   }
   else if(key==='bulwark'){
    accent ||= near(x,y,[[3,129],[23,139],[28,144]],1)||near(x,y,[[0,138],[24,150],[26,148]],1);
   }else{
    const col=key==='dimachaerus'?Math.min(x,111-x):x;
    if(key==='dimachaerus')accent=distance[p]===2||(distance[p]===3&&y>=148);
    if(key==='vanguard'){
     // Explicit bands around the tall guard, both overlapping plate lips,
     // and the flat bottom edge. Avoid outlining the cropped right border.
     accent=(y<=141&&x>=left[y]+1&&x<=left[y]+2)||(x>=84&&y>=top[x]+1&&y<=top[x]+2)||
            (y>=142&&x<=90&&x>=left[y]+1&&x<=left[y]+2)||(x>=89&&y>=148);
    }
    accent ||= seams[key]?.some(path=>near(col,y,path,key==='vanguard'?1.1:1.15));
   }
   if(distance[p]===1)mask[p]=3;else if(accent)mask[p]=2;
   // The recessed lower-left shoulder rim needs its own continuous light band.
   if(name==='shoulders'&&key==='vanguard'&&y>=142&&y<=148&&
      x>=left[y]+1&&x<=left[y]+2&&distance[p]>1)mask[p]=4;
  }
  return mask;
 }
 function recolor(src,mask,primary='bronze',secondary=primary,metalSource=src){
  if(!byId[primary]||!byId[secondary])throw Error('Unknown armor material');
  const out=src.slice();
  if(primary==='bronze'&&secondary==='bronze')return out;
  for(let p=0;p<mask.length;p++)if(mask[p]){
   const i=p*4,id=mask[p]===2||mask[p]===4?secondary:primary;
   if(mask[p]===3&&primary!==secondary){
    const l=Math.round(10+metalSource[i+1]*.18);
    out.set(color([l,l,l],primary==='bronze'?'burnished':primary),i);
   }else if((mask[p]===2||mask[p]===4)&&primary!==secondary){
    const l=.25*metalSource[i]+.60*metalSource[i+1]+.15*metalSource[i+2];
    const t=Math.round(Math.min(205,Math.max(mask[p]===4?142:0,65+.68*l)));
    out.set(color([t,t,t],id==='bronze'?'burnished':id),i);
   }else if(id!=='bronze')out.set(color([metalSource[i],metalSource[i+1],metalSource[i+2]],id),i);
  }
  return out;
 }
 function prepare(base,palette,key='bulwark'){
  return Object.fromEntries(TideKit.names.map(name=>{
   const src=TideKit.piece(base,name,0,palette,key);
   const metalSource=name==='helmet'?TideKit.piece(base,name,0,null,key):src;
   return [name,{src,metalSource,mask:classify(name,src,key)}];
  }));
 }
 function dress(base,palette,prepared,primary,secondary=primary,key='bulwark'){
  const overrides=Object.fromEntries(Object.entries(prepared).map(([name,{src,mask,metalSource}])=>[name,recolor(src,mask,primary,secondary,metalSource)]));
  return TideKit.dress(base,TideKit.names,0,palette,key,overrides);
 }
 return {metals,prepare,dress,classify,recolor};
})();
if(typeof module!=='undefined')module.exports=ArmorMaterials;
