// Optional fitting room. PNGs share the native face grid, plus 20 rows above and 30 below.
// Load only when requested. The regular game never waits on preview files.
const TideKit=(()=>{
  const names=['tunic','harness','shoulders','helmet'],layers={},w=112,h=180;
  const active=typeof location!=='undefined'&&new URLSearchParams(location.search).get('outfit')==='tide';
  async function load(){
    await Promise.all(names.map(async name=>{
      const img=new Image();img.src='./art/tide/'+name+'.png';
      await img.decode();
      if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Unexpected size for '+name);
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
      layers[name]=ctx.getImageData(0,0,w,h).data;
    }));
  }
  let ready=false;
  if(active)load().then(()=>{ready=true;}).catch(console.warn);
  // Preserve the renderer's own eyes, beard, mood and scars. Suppress hair only with helmet.
  function dress(base,parts=names){
    const d=new Uint8ClampedArray(w*h*4);
    d.set(base.d,20*w*4);
    for(const name of names){
      if(!parts.includes(name))continue;
      const src=layers[name],dy=name==='helmet'?2:1;
      for(let i=0;i<src.length;i+=4)if(src[i+3]){
        const j=i+dy*w*4;
        if(d[j+3]&&!src[j+3])for(let k=0;k<3;k++)d[j+k]*=.72;
        d.set(src.subarray(i,i+4),i);
      }
    }
    if(!parts.includes("tunic"))d.fill(0,150*w*4);
    return {w,h,d};
  }
  return {load,dress,names,enabled:()=>ready};
})();
