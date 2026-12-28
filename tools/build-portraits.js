/* Packs the portrait pieces into portrait-pieces.js, so that the game can read them at once and without a server.
   node tools/build-portraits.js          writes the file
   art/portraits/pieces.json lists the pieces; art/portraits/README.md says what each entry means.
   A pixel is stored as what it is made of and how light it is, never as a colour (only what is kept, such as eyes and
   brooches, has one), so the game can give any skin, hair and cloth to any piece. */
'use strict';
const fs=require('fs'),path=require('path'),zlib=require('zlib'),{LOOKS}=require('../expression.js');
const HOME=path.join(__dirname,'..','art','portraits'),OUT=path.join(__dirname,'..','portrait-pieces.js');
const LAYERS=['head','cloth','beard','hair','ears'],LEVELS={s:30,b:8,l:8,h:20,c:20,e:8,w:5,p:2,t:6}; // How many steps from dark to light.
// Any character but digits, quotes, the backslash and < can stand for a colour of a piece.
const SIGNS=Array.from({length:94},(_,i)=>String.fromCharCode(33+i)).filter(c=>!/[0-9"'\\<`]/.test(c));

// Reads a PNG with 8 bits per channel, RGB or RGBA, not interlaced. Returns RGBA.
function readPNG(buffer,name){
  if(buffer.readUInt32BE(0)!==0x89504e47)throw new Error(name+': not a PNG');
  let at=8,w,h,type;const parts=[];
  while(at<buffer.length){
    const size=buffer.readUInt32BE(at),kind=buffer.toString('latin1',at+4,at+8),body=buffer.subarray(at+8,at+8+size);at+=size+12;
    if(kind==='IHDR'){w=body.readUInt32BE(0);h=body.readUInt32BE(4);type=body[9];if(body[8]!==8||![2,6].includes(type)||body[12])throw new Error(name+': save it as a plain RGBA PNG');}
    if(kind==='IDAT')parts.push(body);
  }
  const n=type===6?4:3,row=w*n,raw=zlib.inflateSync(Buffer.concat(parts)),out=new Uint8Array(w*h*4),line=new Uint8Array(row),above=new Uint8Array(row);
  for(let y=0;y<h;y++){
    const filter=raw[y*(row+1)];
    for(let i=0;i<row;i++){
      const a=i>=n?line[i-n]:0,b=above[i],c=i>=n?above[i-n]:0,p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
      line[i]=raw[y*(row+1)+1+i]+[0,a,b,(a+b)>>1,pa<=pb&&pa<=pc?a:pb<=pc?b:c][filter];
    }
    for(let x=0;x<w;x++){for(let k=0;k<3;k++)out[(y*w+x)*4+k]=line[x*n+k];out[(y*w+x)*4+3]=n===4?line[x*n+3]:255;}
    above.set(line);
  }
  return {w,h,d:out};
}
const light=(r,g,b)=>r*.3+g*.59+b*.11;
const part=(sorted,q)=>sorted[Math.min(sorted.length-1,Math.floor(q*(sorted.length-1)))];
const inside=(box,x,y)=>box&&x>=box[0]&&x<box[2]&&y>=box[1]&&y<box[3];

// Where the eyes are, from iris: [middle of the left one, middle of the right one, first row, row after the last, how far it reaches on either side of its middle (1)].
// Returns p for the pupil, e for the iris, w for the white, which is what is clearly lighter than the iris on either side of it.
function eye(piece,image,x,y){
  if(!piece.iris)return '';
  const [left,right,top,end,far=1]=piece.iris,mid=x<56?left:right,off=Math.abs(x-mid),at=(u,v)=>{const i=(v*image.w+u)*4;return light(...image.d.subarray(i,i+3));};
  if(y<top||y>=end||off>5)return '';
  if(off<2||off<=far&&at(x,y)<115)return at(x,y)>=150||at(x,y)<38&&y<end-1&&off?'':off<1&&(y<end-1||end-top<2||far>1)?'p':'e'; // Above the last row, black is the shadow of the lid.
  let most=0;for(let v=top;v<end;v++)for(const u of[-4,-3,-2,2,3,4])most=Math.max(most,at(mid+u,v));
  const i=(y*image.w+x)*4;return at(x,y)>most*.74&&image.d[i+1]>image.d[i]*.6?'w':''; // Skin is redder.
}
/* The mouth, {place: 'l' for the lips or 't' for teeth}. Lips are redder than skin that is just as light, whatever the skin is;
   how red skin of a certain lightness is, the rest of the face tells. The shine on a lip is not red, but has lips around it. */
const mouths=new Map();
function lips(piece,image){
  if(mouths.has(image))return mouths.get(image);
  const out={},box=piece.lips,W=image.w,tone=(x,y)=>{const [r,g,b]=image.d.subarray((y*W+x)*4,(y*W+x)*4+3);return {l:light(r,g,b),q:g/Math.max(r,1)};};mouths.set(image,out);
  if(!box)return out;
  const near=[box[0]-2,box[1]-2,box[2]+2,box[3]+2],skin=[];
  for(let y=61;y<100;y++)for(let x=31;x<81;x++)if(image.d[(y*W+x)*4+3]>127&&!inside(near,x,y))skin.push(tone(x,y));
  for(let y=31;y<43;y++)for(let x=31;x<81;x++)skin.push(tone(x,y));
  skin.sort((a,b)=>a.l-b.l);
  for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++){
    const {l,q}=tone(x,y);let i=skin.findIndex(s=>s.l>=l);if(i<0)i=skin.length;
    const from=Math.max(0,Math.min(skin.length-60,i-30)),usual=part(skin.slice(from,from+60).map(s=>s.q).sort((a,b)=>a-b),.5);
    if(l>40&&usual-q>.028&&((x*2+1-box[0]-box[2])/(box[2]-box[0]))**2+((y*2+1-box[1]-box[3])/(box[3]-box[1]))**2<1.35)out[y*W+x]='l';else if(piece.teeth&&l>95&&q-usual>.05)out[y*W+x]='t';
  }
  for(let y=box[1]+1;y<box[3]-1;y++)for(let x=box[0]+1;x<box[2]-1;x++){
    const at=y*W+x,lip=i=>out[i]==='l';if(!out[at]&&tone(x,y).l>60&&(lip(at-1)||lip(at-2))&&(lip(at+1)||lip(at+2))&&lip(at+W)&&(lip(at-W)||lip(at-2*W)))out[at]='l';
  }
  return out;
}
// What each pixel is made of: s skin, b brow, l lips, p pupil, e iris, w white of the eye, t tooth, h hair, c cloth, k kept as it is.
function material(piece,x,y,r,g,b,image){
  if(piece.layer==='hair'||piece.layer==='beard')return 'h';
  if(piece.layer==='cloth')return (piece.keep||[]).some(([u,v,q])=>(x-u)**2+(y-v)**2<=q*q)?'k':'c';
  const seen=eye(piece,image,x,y);if(seen)return seen;
  const l=light(r,g,b),grey=Math.max(r,g,b)-Math.min(r,g,b);
  if(inside(piece.eyes,x,y)&&(l>150&&grey<110))return 'k';
  const mouth=lips(piece,image)[y*image.w+x];if(mouth)return mouth;
  if(inside(piece.brows,x,y)&&l<(piece.dark||75))return 'b';
  if(piece.grey&&inside(piece.brows,x,y)&&grey<62&&l>60)return 'b';
  return 's';
}
// Brows and lips are whole strokes. Spots beside them, such as the shadow of a temple, are skin.
function strokes(pixels,W,m,share){
  const left=new Map(pixels.filter(p=>p.m===m).map(p=>[p.y*W+p.x,p])),groups=[];
  while(left.size){
    const [first]=left.keys(),group=[],open=[first];
    while(open.length){const at=open.pop(),p=left.get(at);if(!p)continue;left.delete(at);group.push(p);for(const v of[-1,0,1])for(const u of[-1,0,1])open.push(at+v*W+u);}
    groups.push(group);
  }
  const most=Math.max(0,...groups.map(g=>g.length));for(const g of groups)if(g.length<most*share)for(const p of g)p.m='s';
}
// Single dots on the cheeks, the chin and the forehead are left over from freckles and from putting parts together.
function specks(pixels,W){
  const l=new Map(pixels.map(p=>[p.y*W+p.x,p.l])),flat=({x,y,m})=>m==='s'&&x>31&&x<80&&(y<43&&y>18||y>55&&y<90)&&!(x>45&&x<66&&y>43&&y<75);
  for(const p of pixels.filter(flat)){
    const near=[];let like=0;
    for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const o=l.get((p.y+v)*W+p.x+u);if(o===undefined||!u&&!v)continue;near.push(o);if(Math.abs(u)<2&&Math.abs(v)<2&&Math.abs(o-p.l)<12)like++;}
    const usual=part(near.sort((a,b)=>a-b),.5);const off=Math.abs(usual-p.l);if(like<2&&off>7&&off<45)p.l=usual; // A line has two neighbours like itself, and the edge of the jaw is far darker.
  }
}
/* Skin is painted in clear patches of light and shade. What is left inside them, a grain or the seam of a part from another
   face, only shows once the skin gets a colour of its own, so pixels that hardly differ from those around them move together. */
function calm(pixels,W,H,passes=3){
  let l=new Float32Array(W*H);const skin=pixels.filter(p=>p.m==='s');for(const p of skin)l[p.y*W+p.x]=p.l;
  for(let turn=0;turn<passes;turn++){
    const next=l.slice();
    for(const {x,y} of skin){
      let sum=0,all=0;const own=l[y*W+x];
      for(let v=Math.max(0,y-2);v<=Math.min(H-1,y+2);v++)for(let u=Math.max(0,x-2);u<=Math.min(W-1,x+2);u++){const other=l[v*W+u];if(!other)continue;const w=Math.exp(-((other-own)**2)/98);sum+=w*other;all+=w;}
      if(all)next[y*W+x]=sum/all;
    }
    l=next;
  }
  for(const p of skin)p.l=l[p.y*W+p.x];
}
const LIKE={l:'s',e:'s',w:'s',p:'s',t:'s'}; // How light these are is told next to the skin.
function pack(piece,image,[W,H]){
  if(image.w!==W||image.h!==H)throw new Error(piece.file+' is '+image.w+' x '+image.h+', but every piece has to be '+W+' x '+H);
  const pixels=[],lights={};
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=(y*W+x)*4;if(image.d[i+3]<128)continue;
    const [r,g,b]=image.d.subarray(i,i+3),m=material(piece,x,y,r,g,b,image);let l=light(r,g,b);
    if(m==='e'&&piece.iris[4]>1&&Math.abs(x-piece.iris[x<56?0:1])>1)l*=.6; // A wide iris has a dark rim.
    pixels.push({x,y,r,g,b,m,l});(lights[LIKE[m]||m]??=[]).push(l);
  }
  if(!pixels.length)throw new Error(piece.file+' is empty');
  strokes(pixels,W,'b',.3);strokes(pixels,W,'l',.15);if(piece.dots)specks(pixels,W);calm(pixels,W,H,piece.smoothing);
  for(const k in lights)lights[k].sort((a,b)=>a-b);
  const range=m=>{const all=lights[LIKE[m]||m];return [part(all,.02),Math.max(part(all,.99),part(all,.02)+1)];};
  // Taper the broad lower socket shadow into the cheek, keeping the lid edge.
  if(piece.layer==='head'&&piece.frame.includes('woman')&&piece.iris){
    const [left,right,,end]=piece.iris,[lo,hi]=range('s');
    for(const p of pixels){
      const dy=p.y-end,dx=Math.min(Math.abs(p.x-left),Math.abs(p.x-right));
      if(p.m!=='s'||dy<0||dy>4||dx>8)continue;
      const t=(p.l-lo)/(hi-lo);
      if(t<=.2||t>=.72)continue;
      const weight=[.06,.21,.39,.48,.32][dy]*Math.min(1,(9-dx)/3);
      p.l+=(hi-lo)*(.72-t)*weight;
    }
  }
  // A feature is one part of a whole face, and as light as it is there.
  if(piece.zone)pixels.splice(0,Infinity,...pixels.filter(p=>piece.zone.some(z=>inside(z,p.x,p.y))));
  // A few narrow eyes and teeth are smaller than the colour classifier can
  // distinguish. Anchor each short row to the iris, or give an absolute x.
  const detail=new Map();
  for(const [y,x,row] of piece.details||[]){
    for(const mid of x===null?piece.iris.slice(0,2):[x]){
      row.split(' ').forEach((ink,i,all)=>{
        if(ink!=='.')detail.set(y*W+mid+i-(x===null?(all.length-1)/2:0),ink);
      });
    }
  }
  // At roster resolution a vertical stack of pupil pixels reads as a slit.
  // Place one dark pixel just under the upper lid and keep the glint on the lit side.
  if(piece.layer==='head'&&piece.iris){
    const [left,right,top,end]=piece.iris,depth=end-top;
    for(const x of [left,right]){
      for(let y=top;y<end;y++){
        detail.set(y*W+x,y===top?'p0':'e43');
      }
      detail.set(top*W+x-1,depth===1?'g48':'g72');
    }
  }
  for(let step=12;;step+=6){ // Fewer kept colours, until there is a sign for each.
    const names=pixels.map(p=>{
      if(p.m==='k')return 'k'+[p.r,p.g,p.b].map(v=>Math.min(255,Math.round(v/step)*step).toString(16).padStart(2,'0')).join('');
      const [lo,hi]=range(p.m),n=LEVELS[p.m]-1;return p.m+Math.round(Math.max(0,Math.min(1,(p.l-lo)/(hi-lo)))**(piece.darker||1)*n)/n;
    }).map((s,i)=>detail.get(pixels[i].y*W+pixels[i].x)||(/^k/.test(s)?s:s[0]+String(Math.round(s.slice(1)*100))));
    const inks=[...new Set(names)].sort();if(inks.length>=SIGNS.length)continue;
    const box=[Math.min(...pixels.map(p=>p.x)),Math.min(...pixels.map(p=>p.y)),Math.max(...pixels.map(p=>p.x))+1,Math.max(...pixels.map(p=>p.y))+1];
    const w=box[2]-box[0],cells=Array(w*(box[3]-box[1])).fill(SIGNS[0]); // The first sign is an empty pixel.
    pixels.forEach((p,i)=>{cells[(p.y-box[1])*w+p.x-box[0]]=SIGNS[inks.indexOf(names[i])+1];});
    return {box,inks,data:cells.join('').replace(/(.)\1+/g,(run,c)=>run.length>2?c+run.length:run)};
  }
}
function build(home=HOME){
  const list=JSON.parse(fs.readFileSync(path.join(home,'pieces.json'),'utf8')),ids=new Set(),out=[];
  for(const p of list.pieces){
    if(ids.has(p.id))throw new Error('Two pieces are called '+p.id);ids.add(p.id);
    if(!LAYERS.includes(p.layer))throw new Error(p.id+': the layer has to be one of '+LAYERS.join(', '));
    if(p.often!==undefined&&!(p.often>0&&p.often<=1))throw new Error(p.id+': often has to be above 0 and at most 1');
    const frames=[p.frame].flat();for(const f of frames)if(!list.frames[f])throw new Error(p.id+': there is no frame called '+f);
    const piece={...list.frames[frames[0]],...p,frame:frames},{id,layer,frame,suits,older,only,wide,thick,mouth,brow,still,broad,through,from,often,neck,faces}=piece;
    out.push({id,layer,frame,suits,older,only,wide,thick,mouth,brow,still,broad,through,from,often,neck,faces,...pack(piece,readPNG(fs.readFileSync(path.join(home,p.file)),p.file),list.size)});
  }
  for(const p of out)for(const id of[p.older,...Object.values(p.faces||{})])if(id&&!out.some(q=>q.id===id&&q.layer==='head'))throw new Error(p.id+': there is no head called '+id);
  for(const p of out)for(const look in p.faces||{})if(!Object.hasOwn(LOOKS,look))throw new Error(p.id+': '+look+' is not one of '+Object.keys(LOOKS).join(', '));
  return '/* Written by tools/build-portraits.js from art/portraits. Do not change it by hand. */\n(function(root,data){if(typeof module===\'object\'&&module.exports)module.exports=data;else root.PortraitPieces=data;})(typeof globalThis!==\'undefined\'?globalThis:this,{"size":'+
    JSON.stringify(list.size)+',"signs":'+JSON.stringify(SIGNS.join(''))+',"pieces":[\n'+out.map(p=>JSON.stringify(p)).join(',\n')+'\n]});\n';
}
module.exports={build,readPNG,OUT};
if(require.main===module){const text=build();fs.writeFileSync(OUT,text);console.log('portrait-pieces.js: '+(text.length/1024).toFixed(0)+' KB, '+(zlib.gzipSync(text).length/1024).toFixed(0)+' KB on the way to a phone');}
