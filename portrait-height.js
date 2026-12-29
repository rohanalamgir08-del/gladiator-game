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
    // Follow the pull of the right shoulder pin across the chest. Each row
    // gives the leading edge, highlight, half-tone and trailing crease.
    const sweep=[
      [45,46,53,55],[42,44,51,54],[39,41,49,53],[36,39,47,52],
      [33,36,45,51],[30,33,43,50],[27,31,41,49],[24,29,39,48],
      [22,27,37,47],[21,26,35,46],[20,25,33,45],[19,24,31,44],
      [19,24,29,43],[19,24,27,42],[18,23,25,41],[17,22,22,40],
      [16,21,21,39]
    ];
    const tones=[32,54,45,47].map(x=>base.d.slice((129*W+x)*4,(129*W+x)*4+3));
    sweep.forEach(([edge,lit,end,crease],i)=>{
      const y=128+i;
      for(let x=23+Math.floor(i*.45);x<edge-1;x++){
        const at=(y*W+x)*4;
        const shade=i===0?0.55:i===1?0.8:1;
        for(let k=0;k<3;k++)d[at+k]=Math.round(tones[1][k]*shade);
      }
      for(let x=edge-1;x<crease;x++){
        const at=(y*W+x)*4;
        const level=x<lit-2?1:x<lit?2:x<end?3:x<end+4?2:x<crease-2?1:0;
        const fade=Math.max(0,Math.min(4,Math.floor((i-2)/3)));
        for(let k=0;k<3;k++)d[at+k]=Math.round(tones[level][k]*(1-fade*.065));
      }
    });
    return {w:W,h,d};
  }
  return {lengthen};
})();
