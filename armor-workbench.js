// Local-only pixel editing. Nothing is uploaded, written to saves, or sent to GitHub.
function armorWorkbench({kit,school,sample,draw,overrides}){
 const $=id=>document.getElementById(id), W=112,H=180;
 const canvas=$('work-canvas'),ctx=canvas.getContext('2d'),piece=$('work-piece'),color=$('work-color'),mode=$('work-mode'),status=$('work-status');
 const layerCanvas=document.createElement('canvas');layerCanvas.width=W;layerCanvas.height=H;
 const layerCtx=layerCanvas.getContext('2d');
 let pixels=null,guide=null,history=[],last=null,loadedKey='',loadedPart='';
 const cacheKey=()=>kit.value+':'+piece.value;
 const current=()=>overrides[kit.value]||(overrides[kit.value]={});
 function refresh(){
  const selected=sample(),part=piece.value;
  if(kit.value==='vanguard'&&part==='helmet')piece.value='shoulders';
  const key=cacheKey();
  loadedKey=kit.value;loadedPart=piece.value;history=[];
  pixels=new Uint8ClampedArray(current()[piece.value]||TideKit.piece(selected.base,piece.value,0,selected.palette,kit.value));
  guide=new Uint8ClampedArray(W*H*4);guide.set(selected.base.d,20*W*4);
  $('work-helmet').disabled=kit.value==='vanguard';
  $('work-undo').disabled=true;
  status.textContent=current()[piece.value]?'Local edit loaded.':'Original piece loaded.';
  paint();
 }
 function paint(){
  ctx.clearRect(0,0,W,H);
  if($('work-guide').checked)ctx.putImageData(new ImageData(guide,W,H),0,0);
  layerCtx.putImageData(new ImageData(pixels,W,H),0,0);
  ctx.drawImage(layerCanvas,0,0);
 }
 function remember(){
  history.push(pixels.slice());if(history.length>40)history.shift();
  $('work-undo').disabled=false;
 }
 function apply(){
  current()[piece.value]=pixels.slice();draw();
  status.textContent='Local preview updated. Download the PNG to keep your edit.';
 }
 function pos(ev){
  const r=canvas.getBoundingClientRect();
  return [Math.max(0,Math.min(W-1,Math.floor((ev.clientX-r.left)*W/r.width))),Math.max(0,Math.min(H-1,Math.floor((ev.clientY-r.top)*H/r.height)))];
 }
 function dab(x,y){
  const i=(y*W+x)*4;
  if(mode.value==='erase')pixels.fill(0,i,i+4);
  else if(mode.value==='sample'){
   if(pixels[i+3])color.value='#'+Array.from(pixels.slice(i,i+3),v=>v.toString(16).padStart(2,'0')).join('');
  }else{
   const s=color.value.slice(1);pixels.set([parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16),255],i);
  }
 }
 canvas.addEventListener('pointerdown',ev=>{
  if(ev.button!==0||!pixels)return;
  ev.preventDefault();const p=pos(ev);
  if(mode.value==='sample'){dab(...p);mode.value='paint';return;}
  remember();canvas.setPointerCapture(ev.pointerId);last=p;dab(...p);paint();
 });
 canvas.addEventListener('pointermove',ev=>{
  if(!last)return;
  const p=pos(ev),count=Math.max(Math.abs(p[0]-last[0]),Math.abs(p[1]-last[1]),1);
  for(let i=1;i<=count;i++)dab(Math.round(last[0]+(p[0]-last[0])*i/count),Math.round(last[1]+(p[1]-last[1])*i/count));
  last=p;paint();
 });
 function end(){if(last){last=null;apply();}}
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
 $('work-undo').onclick=()=>{if(history.length){pixels=history.pop();paint();apply();$('work-undo').disabled=!history.length;}};
 $('work-reset').onclick=()=>{delete current()[piece.value];refresh();draw();};
 $('work-guide').onchange=paint;piece.onchange=refresh;
 $('work-download').onclick=()=>{
  layerCtx.putImageData(new ImageData(pixels,W,H),0,0);
  layerCanvas.toBlob(blob=>{
   if(!blob)return;
   const a=document.createElement('a'),url=URL.createObjectURL(blob);
   a.href=url;a.download=loadedKey+'-'+loadedPart+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  },'image/png');
 };
 $('work-import').onchange=async ev=>{
  const input=ev.target,file=input.files[0];if(!file)return;
  const key=cacheKey(),url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   if(img.naturalWidth!==W||img.naturalHeight!==H)throw Error('Use a transparent 112 × 180 PNG without resizing or cropping.');
   if(key!==cacheKey())throw Error('Class or piece changed during import. Please select the file again.');
   remember();layerCtx.clearRect(0,0,W,H);layerCtx.drawImage(img,0,0);
   pixels=new Uint8ClampedArray(layerCtx.getImageData(0,0,W,H).data);paint();apply();
  }catch(e){status.textContent=e.message;}finally{URL.revokeObjectURL(url);input.value='';}
 };
 refresh();return {refresh};
}
