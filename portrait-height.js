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
    // The neckline shadow ends in a shallow hanging fold between the two diagonals.
    // Sample this fighter's wool so the new ridge follows the school palette.
    const wool=i=>d.slice((129*W+i)*4,(129*W+i)*4+3);
    const dark=wool(32),mid=wool(54),light=wool(47);
    const left= [20,21,22,23,23,23,23,23,24,24,25,25,26,26,27,28,28,28,29,29,30,30,31];
    const right=[35,38,40,43,46,47,44,44,43,42,42,41,40,40,39,38,38,37,37,37,36,36,36];
    const ridge=[145,146,147,148,149,150,151,151,152,152,153,153,153,153,153,153,152,152,151,151,150,149,148,147];
    for(let i=0;i<ridge.length;i++){
      const x=22+i;
      for(let y=ridge[i]-23;y<h;y++){
        const at=(y*W+x)*4,depth=y+20-ridge[i];
        const row=y-122;
        if(x<left[row]||x>right[row])continue;
        const strength=depth<0?.42:depth<2?.88:depth<4?.68:depth<6?.25:depth<8?.08:depth<10?.31:.5;
        for(let k=0;k<3;k++){
          const high=mid[k]+(light[k]-mid[k])*.4;
          d[at+k]=Math.round(dark[k]+strength*(high-dark[k]));
        }
      }
    }
    return {w:W,h,d};
  }
  return {lengthen};
})();
