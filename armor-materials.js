// Experimental Murmillo material ramps. Native 112x180 equipment layers only.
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
 // Explicit material regions for the initial Murmillo; no global image tint.
 // Protect the horsehair using its own silhouette boundary.
 function classify(name,src){
  const mask=new Uint8Array(src.length/4);
  const top=Array(112).fill(180),bottom=Array(112).fill(-1),right=Array(180).fill(-1);
  for(let y=0;y<180;y++)for(let x=0;x<112;x++)if(src[(y*112+x)*4+3]){top[x]=Math.min(top[x],y);bottom[x]=Math.max(bottom[x],y);right[y]=Math.max(right[y],x);}
  for(let p=0;p<mask.length;p++){
   const i=p*4,x=p%112,y=Math.floor(p/112),r=src[i],g=src[i+1],b=src[i+2];
   if(!src[i+3])continue;
   if(name==='helmet'){
    if(TideKit.murPlume(x,y))continue;
    const front=line(x,[[2,79],[5,78],[10,71],[15,67],[20,64],[25,62],[30,59],[35,58],[40,55],[45,54],[50,53],[56,53],[63,54],[70,55],[75,57],[80,59],[85,61],[90,63],[95,66],[100,70],[105,76],[109,79]]);
    const ridge=y>=29&&y<=105&&x>=53+(y>99?Math.floor((y-99)/3):0)&&x<=58-(y>99?Math.floor((y-99)/3):0);
    const socket=(x>=51&&x<=61&&y>=25&&y<=30);
    // The rear lip is the continuous lower edge of each flared wing.
    // Select two metal rows immediately inside the silhouette, not the
    // outline shadow or neighboring cheek guard.
    const rear=(x<=25||x>=86)&&y>=79&&y<=93&&y>=bottom[x]-2&&y<=bottom[x]-1;
    const rim=Math.abs(y-front)<=1.3&&y>=50&&y<=81;
    mask[p]=ridge||socket||rim||rear?2:1;
   }else if(name==='shoulders'){
    // Exact pixel tracks of the two overlapping plate lips. Highlights
    // elsewhere (including raised rivets) belong to the primary metal.
    const seam1=[-1,-1,-1,130,130,131,131,132,132,133,133,134,134,135,135,136,136,137,137,138,138,139,139,140,140,141,142,143,144];
    const seam2=[138,139,139,140,140,141,141,142,142,143,143,144,144,145,145,146,146,147,147,148,148,149,149,150,150,150,148];
    const lip1=x<seam1.length&&seam1[x]>0&&y>=seam1[x]-1&&y<=seam1[x];
    const lip2=x<seam2.length&&y>=seam2[x]-1&&y<=seam2[x];
    const topEdge=x>=4&&y>=top[x]+1&&y<=top[x]+2;
    const bottomEdge=y>=bottom[x]-3&&y<=bottom[x]-2;
    const rightEdge=x>=right[y]-2&&x<=right[y]-1;
    mask[p]=lip1||lip2||topEdge||bottomEdge||rightEdge?2:1;
   }else if(name==='harness'){
    // Only the metal buckle, not its leather center or leather strap.
    if(x>=37&&x<=52&&y>=134&&y<=148&&r>=120&&g>=78&&g>=r*.59)mask[p]=2;
   }
  }
  return mask;
 }
 function recolor(src,mask,primary='bronze',secondary=primary,metalSource=src){
  if(!byId[primary]||!byId[secondary])throw Error('Unknown armor material');
  const out=src.slice();
  if(primary==='bronze'&&secondary==='bronze')return out;
  for(let p=0;p<mask.length;p++)if(mask[p]){
   const i=p*4,id=mask[p]===2?secondary:primary;
   if(id!=='bronze')out.set(color([metalSource[i],metalSource[i+1],metalSource[i+2]],id),i);
  }
  return out;
 }
 function prepare(base,palette){
  return Object.fromEntries(TideKit.names.map(name=>{
   const src=TideKit.piece(base,name,0,palette,'bulwark');
   const metalSource=name==='helmet'?TideKit.piece(base,name,0,null,'bulwark'):src;
   return [name,{src,metalSource,mask:classify(name,src)}];
  }));
 }
 function dress(base,palette,prepared,primary,secondary=primary){
  const overrides=Object.fromEntries(Object.entries(prepared).map(([name,{src,mask,metalSource}])=>[name,recolor(src,mask,primary,secondary,metalSource)]));
  return TideKit.dress(base,TideKit.names,0,palette,'bulwark',overrides);
 }
 return {metals,prepare,dress,classify,recolor};
})();
if(typeof module!=='undefined')module.exports=ArmorMaterials;
