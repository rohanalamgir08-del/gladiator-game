// Fitting-room experiment only. Keep the native face and robe rows untouched.
const PortraitHeight=(()=>{
  const W=112,H=180,rows=[150,165,180];
  function lengthen(base,height){
    const h=height-20,d=new Uint8ClampedArray(W*h*4);
    d.set(base.d.subarray(0,d.length));
    for(let y=base.h;y<h;y++){
      const depth=y-base.h+1;
      for(let x=0;x<W;x++){
        // Continue the folds of the existing school robe into the added chest area.
        // The brooch gathers the cloth to the right, and the folds fan away from it.
        const drift=x<31?.1:x<73?.34:x<96?-.24:.16;
        const source=Math.max(0,Math.min(W-1,Math.round(x-drift*depth)));
        const i=(y*W+x)*4,j=((base.h-1)*W+source)*4;
        d.set(base.d.subarray(j,j+4),i);
        const light=1-depth*.0025;
        for(let k=0;k<3;k++)d[i+k]=Math.round(d[i+k]*light);
      }
    }
    return {w:W,h,d};
  }
  function extendHarness(src){
    const d=new Uint8ClampedArray(src);
    // Continue the existing Murmillo leather band beyond its old cropped end.
    const referenceX=66,referenceTop=123+Math.round((referenceX-23)*.65);
    for(let x=68;x<W;x++){
      const top=123+Math.round((x-23)*.65);
      for(let i=0;i<14;i++){
        const y=top+i;if(y>=H)continue;
        const at=((referenceTop+i)*W+referenceX)*4;
        if(d[at+3])d.set(d.subarray(at,at+4),(y*W+x)*4);
      }
    }
    return d;
  }
  function render(base,palette,height,parts=TideKit.names){
    if(!rows.includes(height))throw Error('Unsupported portrait height');
    const full=lengthen(base,height);
    const overrides=height>150?{harness:extendHarness(TideKit.piece(base,'harness',0,palette,'bulwark'))}:{};
    return TideKit.dress(full,parts,0,palette,'bulwark',overrides);
  }
  return {rows,render};
})();
