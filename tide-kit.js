// Optional fitting room. PNGs share the native face grid, plus 20 rows above and 30 below.
// Load only when requested. The regular game never waits on preview files.
const TideKit=(()=>{
  const names=['harness','shoulders','helmet'],layers={},w=112,h=180;
  const active=typeof location!=='undefined'&&new URLSearchParams(location.search).get('outfit')==='tide';
  const classes=['bulwark','secutor','thraex','hoplomachus','vanguard'];
  function hasSet(key){return key==='dimachaerus'||classes.includes(key);}
  const individual=['hoplomachus','vanguard','dimachaerus'].flatMap(key=>['harness','shoulders'].map(name=>key+'-'+name));
  async function load(){
    await Promise.all([...names,'classes','murmillo','secutor-kit','thraex-kit',...individual].map(async name=>{
      const img=new Image();img.src='./art/tide/'+name+(['classes','secutor-kit','dimachaerus-shoulders','vanguard-shoulders'].includes(name)?'-v4':['thraex-kit','hoplomachus-shoulders'].includes(name)?'-v3':['murmillo','vanguard-harness'].includes(name)?'-v2':'')+'.png';
      await img.decode();
      const canvasHeight=name==='classes'?classes.length*h:h;
      if(img.naturalWidth!==w||img.naturalHeight!==canvasHeight)throw Error('Unexpected size for '+name);
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=canvasHeight;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(0,0,w,canvasHeight).data;
      // The Murmillo sprite stores the strap 64 rows above its final position.
      if(name==='murmillo'||name.endsWith('-kit')){
        const cut=112*w*4;
        const harness=new Uint8ClampedArray(w*h*4);
        harness.set(pixels.subarray(0,cut),64*w*4);
        const shoulders=new Uint8ClampedArray(pixels);
        shoulders.fill(0,0,cut);
        layers[name]={harness,shoulders};
        return;
      }
      if(name==='classes'){
        classes.forEach((key,index)=>{
          const size=w*h*4,split=key==='vanguard'?0:118*w*4;
          const sheet=new Uint8ClampedArray(pixels.subarray(index*size,(index+1)*size));
          const helmet=sheet.slice();helmet.fill(0,split);
          sheet.fill(0,0,split);
          layers[key]={helmet,shoulders:finishMetal(sheet,false)};
        });
        return;
      }
      layers[name]=name==='helmet'?uprightCrest(pixels):pixels;
    }));
  }
  let ready=false;
  if(active)load().then(()=>{ready=true;}).catch(console.warn);
  // Keep the center horsehair bundle and the curved bronze crown beneath it.
  // The source crest starts on row 11 and meets the socket on row 42.
  function uprightCrest(src){
    const out=new Uint8ClampedArray(src);
    const crown=[6,6,6,8,12,13,16,18,21];
    for(let y=0;y<=38;y++){
      const row=11+Math.round((y-5)*31/37);
      const half=y<7?5:y<10?9:y<17?10:y<22?9:y<27?8:y<32?7:6;
      for(let x=24;x<88;x++){
        const side=Math.abs(x-55.5),i=(w*y+x)*4;
        if(y>=30&&side<crown[y-30])continue;
        out.fill(0,i,i+4);
        if(y<5||side>=half)continue;
        const from=(w*row+x)*4;
        out.set(src.subarray(from,from+4),i);
      }
    }
    return out;
  }
  // Keep the brow and ear cups aligned. Move the lower guards smoothly with each jaw.
  function fitHelmet(face,tall){
    const src=layers.helmet,out=new Uint8ClampedArray(src.length);
    const edge=side=>{
      let sum=0;
      for(let y=74;y<=78;y++){
        let x=18;while(x<35&&!face[(y*w+(side?111-x:x))*4+3])x++;
        sum+=x;
      }
      return Math.max(-2,Math.min(2,Math.round(sum/5)-30));
    };
    const shifts=[edge(0),edge(1)];
    for(let y=0;y<99;y++){
      const row=y+Math.round(tall*Math.min(1,Math.max(0,(100-y)/22)))+(y>=84?Math.round((y-84)*2/14):0);
      if(row<0||row>=101)continue;
      const weight=Math.min(1,Math.max(0,(y-82)/15));
      for(let side=0;side<2;side++){
        const shift=Math.round(weight*shifts[side]);
        for(let x=10;x<56;x++){
          const sx=x-shift;
          if(sx<0||sx>55)continue;
          const i=(row*w+(side?111-sx:sx))*4;
          if(src[i+3])out.set(src.subarray(i,i+4),(y*w+(side?111-x:x))*4);
        }
      }
    }
    const cleaned=out.slice();
    // Remove detached pixels and spurs. Keep the dark outline of each guard continuous.
    for(let y=1;y<99;y++)for(let x=1;x<w-1;x++){
      const i=(y*w+x)*4;if(!out[i+3])continue;
      const n=[-w,w,-1,1].filter(d=>out[i+d*4+3]).length;
      if(n===0||(n===1&&y>=65))cleaned.fill(0,i,i+4);
    }
    return cleaned;
  }
  // Offsets are in portrait pixels. Darken only the material beneath a raised edge.
  // Use the strongest overlapping shadow once to keep corners from going black.
  const offsets={
    helmet:[[0,1,40],[1,3,26],[2,6,13]],
    shoulders:[[0,1,48],[1,3,33],[2,5,17]],
    harness:[[0,1,42],[1,2,24],[2,3,10]],
  };
  function wear(d,src,name){
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      if(src[i+3]){
        d.set(src.subarray(i,i+4),i);
        continue;
      }
      if(!d[i+3])continue;
      let shade=0;
      for(const [dx,dy,amount] of offsets[name]){
        if(x>=dx&&src[i-4*(dy*w+dx)+3]){shade=amount;break;}
      }
      if(name==='helmet'&&y>=65&&y<104){
        const side=x<56?-4:4;
        if(src[i+side+3])shade=Math.max(shade,36);
        else if(src[i+side*3+3])shade=Math.max(shade,17);
      }
      if(shade)for(let k=0;k<3;k++)d[i+k]*=1-shade/100;
    }
  }
  function finishMetal(src,shoulders){
    // The raised lip covers the sliver of mantle above the right plate.
    if(shoulders)for(let x=83;x<112;x++){
      let y=116;
      while(y<146&&!src[4*(w*y+x)+3])y++;
      if(y>=146)continue;
      const i=(w*y+x)*4;
      src.set(src.subarray(i,i+4),i-w*4);
    }
    for(let i=0;i<src.length;i+=4)if(src[i+3]){
      const x=(i/4)%w;
      const edge=(!src[i-4*w+3]||!src[i+4*w+3]||(x>0&&!src[i-1])||(x<w-1&&!src[i+7]));
      const light=src[i],factor=edge ? .66 : 1;
      // Bring the deepest metal tones into the same warm shadows as the face.
      for(let k=0;k<3;k++){
        const v=src[i+k]*.90+light*.05+[5,3,8][k];
        src[i+k]=Math.round(v*factor/12)*12;
      }
    }
    return src;
  }
  // Use the red channel of the original horsehair as a shading map. The bronze
  // socket overlaps the bottom of the fan, so exclude metal before tinting.
  function dyePlume(src,palette){
    if(!palette)return;
    for(let y=0;y<=44;y++)for(let x=28;x<84;x++){
      const i=4*(y*w+x),red=src[i];
      if(!src[i+3]||src[i+1]>.34*red||src[i+2]<.60*src[i+1])continue;
      if(y>37&&(x<50||x>61))continue;
      const tone=Math.min(4.95,Math.max(.2,(red-20)/43))*(palette.length-1)/5,lo=Math.floor(tone);
      for(let k=0;k<3;k++){
        src[i+k]=Math.round(palette[lo][k]+(palette[lo+1][k]-palette[lo][k])*(tone-lo));
      }
    }
  }
  // Exact right-hand contour of the Murmillo's swept horsehair, in native
  // sprite pixels. Rows where it meets the crown stop before the metal.
  const murPlumeEnd=[-1,-1,-1,-1,52,56,60,63,63,63,63,63,63,64,64,64,64,64,64,63,63,63,62,62,62,61,49,47,45,44,42,41,39,37,36,34,33,33,32,31,31,30,29,29,28,27,27,26,25,25,24,23,23,22,22,21,20,19,18,16,14,13,11,10,8,6,5];
  function murPlume(x,y){return y>=0&&y<murPlumeEnd.length&&x<=murPlumeEnd[y];}
  function colorMurmilloPlume(src,palette){
    const original=src.slice();
    const stops=palette||[[18,9,17],[52,13,22],[92,20,26],[137,29,36],[184,43,44],[236,76,69]];
    for(let y=0;y<murPlumeEnd.length;y++)for(let x=0;x<=murPlumeEnd[y];x++){
      const i=(y*w+x)*4;if(!original[i+3])continue;
      let red=original[i];
      // Isolated reddish-orange glints are not separate material. Use the
      // neighboring strand brightness instead of preserving their hue.
      if(original[i+1]>.34*red&&red>90){
        const neighbors=[-1,1,-w,w].filter(d=>original[i+d*4+3]&&original[i+d*4+1]<.36*original[i+d*4]);
        if(neighbors.length)red=Math.round(neighbors.reduce((sum,d)=>sum+original[i+d*4],0)/neighbors.length);
      }
      // Keep the contour dark, but lift the compressed shadow in the end
      // of the crest so that individual horsehair strands remain readable.
      if(y>=13&&y<=25&&x>=54&&x<murPlumeEnd[y]){
        const lift=Math.round(22*Math.min(1,(x-53)/4)*Math.min(1,(26-y)/3));
        red+=lift;
      }
      const t=Math.min(.999,Math.max(0,(red-14)/235))*(stops.length-1),lo=Math.floor(t);
      for(let k=0;k<3;k++)src[i+k]=Math.round(stops[lo][k]+(stops[lo+1][k]-stops[lo][k])*(t-lo));
    }
  }
  function classHelmet(key,palette){
    const src=layers[key].helmet.slice();
    if(key==='bulwark')colorMurmilloPlume(src,palette);
    else if(palette&&key!=='secutor'){
      const limit={bulwark:69,thraex:22,hoplomachus:58}[key];
      for(let i=0;i<limit*w*4;i+=4){
        const r=src[i],g=src[i+1],b=src[i+2];
        if(!src[i+3])continue;
        const blue=key==='hoplomachus'&&b>r;
        if(!blue&&(r<2.9*g||b<.48*g))continue;
        const t=Math.min(.999,blue?b/160:r/245)*(palette.length-1),lo=Math.floor(t);
        for(let k=0;k<3;k++)src[i+k]=palette[lo][k]+(palette[lo+1][k]-palette[lo][k])*(t-lo);
      }
    }
    return finishMetal(src,false);
  }
  // Return the fully aligned transparent sprite used for this portrait.
  // Export/import uses these same coordinates, with no packed rows or extra scaling.
  function fullStrap(src,key){
    const out=new Uint8ClampedArray(src);
    // Continue the straight section beyond the original end, preserving the clasp.
    const [start,slope,reverse]={
      bulwark:[67,.65],secutor:[64,.50],thraex:[65,.58],
      hoplomachus:[67,.55,true],vanguard:[81,.48,true],dimachaerus:[53,.65]
    }[key];
    function extend(flip){
      const col=x=>flip?111-x:x;
      for(let x=start+1;x<105;x++){
        const rise=Math.round((x-start)*slope);
        for(let y=150;y<165;y++){
          const from=((y-rise)*w+col(start))*4,to=(y*w+col(x))*4;
          if(src[from+3])out.set(src.subarray(from,from+4),to);
        }
      }
    }
    extend(reverse);
    if(key==='dimachaerus')extend(true);
    return out;
  }
  function piece(base,name,tall=0,palette,key='dimachaerus'){
    const src=nativePiece(base,name,tall,palette,key);
    return name==='harness'&&base.h===145?fullStrap(src,key):src;
  }
  function nativePiece(base,name,tall=0,palette,key='dimachaerus'){
    const kit=layers[key],custom=layers[key==='bulwark'?'murmillo':key+'-kit'];
    if(name==='helmet'&&key==='vanguard')return new Uint8ClampedArray(w*h*4);
    if(layers[key+'-'+name])return new Uint8ClampedArray(layers[key+'-'+name]);
    if(custom&&name!=='helmet')return new Uint8ClampedArray(custom[name]);
    if(kit&&name!=='harness')return name==='helmet'?classHelmet(key,palette):kit.shoulders.slice();
    let src=layers[name];
    if(name==='helmet'){
      src=finishMetal(fitHelmet(base.d,tall),false);
      dyePlume(src,palette);
    }
    if(name==='shoulders')src=finishMetal(new Uint8ClampedArray(src),true);
    return new Uint8ClampedArray(src);
  }
  function dress(base,parts=names,tall=0,palette,key='dimachaerus',overrides={}){
    const kit=layers[key];
    const d=new Uint8ClampedArray(w*h*4);
    d.set(base.d,20*w*4);
    if(kit&&key!=='vanguard'&&parts.includes('helmet'))d.fill(0,0,109*w*4);
    for(const name of names){
      if(!parts.includes(name)||name==='helmet'&&key==='vanguard')continue;
      const sprite=overrides[name]||piece(base,name,tall,palette,key);
      // The open helmet covers the ears. Hide tiny slivers of the original ear
      // outside the cheek guards, without touching the uncovered face.
      if(key==='dimachaerus'&&name==='helmet'){
        for(let y=81;y<=94;y++)for(let side=0;side<2;side++){
          const col=x=>side?111-x:x;
          let x=12;
          while(x<35&&!sprite[(y*w+col(x))*4+3])x++;
          if(x===35)continue;
          for(let k=12;k<x;k++)d.fill(0,(y*w+col(k))*4,(y*w+col(k)+1)*4);
        }
      }
      wear(d,sprite,name);
    }
    // Keep the full crest. Clip everything below the last native robe row.
    const bottom=20+base.h;
    return {w,h:bottom,d:d.slice(0,bottom*w*4)};
  }
  return {hasSet,load,dress,piece,names,murPlume,enabled:()=>ready};
})();
