// Native 112 x 165 fitting-room crop. The 20 rows above the head are added by TideKit.
const PortraitHeight=(()=>{
  const W=112;
  // Each fold runs from the last drawn robe row toward a new hem position.
  // Broad folds sweep across the chest. The tighter pleats radiate from the pin.
  const folds=[
    [0,-3],[4,4],[8,11],[13,20],[16,22],[23,31],[26,33],
    [36,35],[45,37],[54,42],[57,46],[61,48],[64,49],[69,53],
    [73,57],[79,64],[83,70],[86,76],[90,81],[94,90],[96,96],
    [99,101],[103,108],[107,117],[112,124]
  ];
  function lengthen(base){
    const h=145,d=new Uint8ClampedArray(W*h*4);
    d.set(base.d);
    for(let y=130;y<h;y++){
      const t=(y-129)/15;
      const edges=folds.map(([a,b],i)=>Math.round(a+(b-a)*t+(i>=6&&i<=13?-1.1:0)*t*(1-t)*4));
      let segment=0;
      for(let x=0;x<W;x++){
        while(segment<edges.length-2&&x>=edges[segment+1])segment++;
        const a=folds[segment][0],b=folds[segment+1][0];
        const fraction=(x-edges[segment])/Math.max(1,edges[segment+1]-edges[segment]);
        const sx=Math.min(b-1,a+Math.floor((b-a)*fraction));
        const from=(129*W+sx)*4,to=(y*W+x)*4;
        const fade=segment===8?.34:segment===4?.30:segment===15?.20:.12;
        const shade=1-Math.round(t*fade*12)/12;
        for(let k=0;k<3;k++)d[to+k]=Math.round(base.d[from+k]*shade);
        d[to+3]=255;
      }
    }
    return {w:W,h,d};
  }
  return {lengthen};
})();
