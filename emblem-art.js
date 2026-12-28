/* The emblem of every school: a shield whose outline tells the region, its colours, and one sign taken from
   the story of the school. Drawn by code from simple shapes, then turned into pixels with a lit and a shaded
   edge like the rest of the art. Needs a browser canvas. */
const Emblem=(()=>{
  'use strict';
  const W=48,H=54,FINE=4; // Size in pixels, and how much finer the shapes are drawn first.
  // Shaded, plain and lit.
  const PAINT={red:['#6d1322','#a92330','#d9493a'],wine:['#38101f','#5b1b30','#842d42'],blue:['#1c2b5c','#2e5597','#5089c4'],night:['#14162f','#262b52','#444c7e'],teal:['#12424a','#23716d','#45a08a'],green:['#1d3a2a','#33603a','#5f8d49'],purple:['#35164c','#5c2d75','#8b4c9c'],gold:['#9a571c','#dd9c31','#ffd768'],cream:['#a98a66','#ecd9ae','#fff8dd'],white:['#8d93a3','#dfe4e6','#ffffff'],iron:['#4b4e62','#8b93a1','#c9d0d2'],black:['#0d0a14','#221c2b','#443a50'],brown:['#3b1d18','#6b3a27','#9c6238'],orange:['#8c3415','#dc6a22','#ffa544'],clay:['#6b2a1c','#a64a2c','#d47848'],ice:['#4c82a6','#93cbe3','#e0f7ff']};
  const OUTLINE='#160a12';
  /* Outlines, inside a box of 48 by 54. */
  const SHIELD={
    Aurelia:'M5 3H43Q45 27 43 51H5Q3 27 5 3Z',
    Sareth:'M24 4A22 23 0 1 1 23.9 4Z',
    Vardania:'M4 4Q14 7 24 3Q34 7 44 4Q46 34 24 52Q2 34 4 4Z',
    Thessara:'M14 3H34L45 16V38L34 51H14L3 38V16Z'
  };
  // How a second colour divides the field.
  const FIELD={plain:'',half:'M24 0H48V54H24Z',low:'M0 33H48V54H0Z',high:'M0 0H48V15H0Z',slant:'M48 0V54H0Z',chevron:'M0 54V44L24 24L48 44V54Z',quarters:'M24 0H48V27H0V54H24Z',stripe:'M15 0H33V54H15Z',band:'M0 17H48V38H0Z'};

  /* ---- Signs, around the point 0 0, about 17 to each side ----
     f fills a path and l draws a line along it, mirrored if asked; each call lies over the last. c is the colour of the sign. */
  const circle=(x,y,r)=>'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+-2*r+' 0Z';
  const turn=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
  const around=(n,draw,from=0)=>{for(let i=0;i<n;i++)draw(from+i*2*Math.PI/n);};
  const poly=pts=>'M'+pts.map(p=>p.map(v=>v.toFixed(2)).join(' ')).join('L')+'Z';
  const leaf=(x,y,a,long,wide)=>{const p=(u,v)=>{const [i,j]=turn(u,v,a);return (x+i).toFixed(2)+' '+(y+j).toFixed(2);};return 'M'+p(0,0)+'Q'+p(long/2,-wide)+' '+p(long,0)+'Q'+p(long/2,wide)+' '+p(0,0)+'Z';};
  const star=(n,out,inn,from=-Math.PI/2)=>poly(Array.from({length:n*2},(_,i)=>turn(i%2?inn:out,0,from+i*Math.PI/n)));
  const both=(draw,c,path,width)=>{for(const mirror of [false,true])draw(c,path,mirror,width);}; // The same on the left, mirrored.
  const SIGNS={
    laurel(f,l,c){both(l,c,'M2 16Q17 12 14 -9');for(const [x,y,a] of [[5,15,-.1],[11,10,-.6],[14,3,-1],[14.5,-4,-1.4]])both(f,c,leaf(x,y,a,8,4));for(const [x,y,a] of [[6,14,-1.9],[11,8,-2.3],[13,1,-2.5],[13.5,-6,-2.2]])both(f,c,leaf(x,y,a,7.5,3.6));f('red',circle(0,16,2.6));f('cream',star(8,6,2.6));},
    lion(f,l,c){around(12,a=>f('orange',leaf(...turn(7,0,a),a,11,5.5)));f(c,'M-9 -9Q0 -13 9 -9Q12 0 7 8L0 13L-7 8Q-12 0 -9 -9Z');both(f,'black','M3 -4L8 -5L7 -1.6L3 -1.6Z');f('brown','M-3.6 3H3.6L0 7Z');l('brown','M0 6V9.5M-4.5 10Q0 8 4.5 10',false,1.6);},
    bronzegate(f,l,c){f(c,'M-15 17V-4Q-15 -17 0 -17Q15 -17 15 -4V17Z');f('black','M-10 17V-3Q-10 -12 0 -12Q10 -12 10 -3V17Z');for(const x of [-5,0,5])l(c,'M'+x+' -12V14',false,2);for(const y of [-4,3,10])l(c,'M-10 '+y+'H10',false,2);},
    barracks(f,l,c){for(const m of [false,true]){l(c,'M-13 -14L7 8',m,4.6);l('gold','M3 13L12 4',m,3.4);l('brown','M8 9L14 15',m,4);}},
    dawn(f,l,c){around(9,a=>{if(Math.sin(a)<.1)f(c,leaf(...turn(10,0,a),a,9,3.2));},Math.PI);f(c,'M-9 7A9 9 0 0 1 9 7Z');f('cream','M-5 7A5 5 0 0 1 5 7Z');for(const [y,w] of [[10,15],[14.5,9]])l(c,'M-'+w+' '+y+'H'+w,false,2.4);},
    ironoath(f,l,c){l(c,circle(0,2,11),false,6);l('white','M-8 -5A11 11 0 0 1 3 -9',false,2);f('gold','M-6 -17H6L4 -6H-4Z');f('red',circle(0,-11.5,2.6));},
    blacksail(f,l,c){l('brown','M0 -17V10',false,2.6);f('black','M2 -16Q17 -8 14 6H2Z');f('black','M-2 -12Q-12 -4 -12 6H-2Z');f(c,'M-16 9H16L10 16H-10Z');f('red','M0 -18H-8L-5 -15.5L-8 -13H0Z');},
    tide(f,l,c){for(const y of [-9,1,11])l(c,'M-17 '+y+'Q-12.5 '+(y-9)+' -8 '+y+'T1 '+y+'T10 '+y+'T19 '+y,false,4);},
    twomoons(f,l,c){f(c,'M-1 -15A13 13 0 1 0 -1 11A15.5 15.5 0 0 1 -1 -15Z');f('gold','M1 -9A13 13 0 1 1 1 16A15 15 0 0 0 1 -9Z');f('white',star(4,4,1.3));},
    scorpion(f,l,c){for(const [y,x] of [[2,-1],[6,2],[10,5]])both(l,c,'M4 '+y+'L11 '+(y+x-2)+'L15 '+(y+x+2),1.8);both(l,c,'M4 -2Q12 -1 12 -8',2.6);both(f,c,'M13 -5Q6 -9 9 -16L12 -11L16 -15Q19 -8 13 -5Z');f(c,'M-5 -3Q0 -7 5 -3L4 11Q0 14 -4 11Z');l('red','M-3 2H3M-3 6H3',false,1.4);l(c,'M0 -4Q-1 -10 3 -12',false,2.8);f('red','M2 -10L1 -15L7 -13Z');},
    salt(f,l,c){const cube=(x,y)=>{f('white','M'+x+' '+(y-8)+'l8 4l-8 4l-8 -4z');f('iron','M'+(x-8)+' '+(y-4)+'l8 4v9l-8 -4z');f(c,'M'+(x+8)+' '+(y-4)+'l-8 4v9l8 -4z');};cube(-8,8);cube(8,8);cube(0,-6);},
    lantern(f,l,c){l(c,circle(0,-13,3.6),false,2);f(c,'M-8 -8H8L10 -4H-10Z');f('gold','M-8 -4H8L6 11H-6Z');f('orange','M0 -3Q6 4 3 8H-3Q-6 4 0 -3Z');f('white','M0 2Q3 5 1.5 8H-1.500Q-3 5 0 2Z');both(l,c,'M8 -4L6 11',2);f(c,'M-9 11H9V15H-9Z');},
    redyard(f,l,c){for(const [x,y,x2,y2] of [[-7,0,-9,-11],[-2.5,-1,-3,-15],[2.5,-1,3,-14.5],[7,1,9,-10]])l(c,'M'+x+' '+y+'L'+x2+' '+y2,false,4.4);l(c,'M7 9L15 1',false,4.6);f(c,'M-9 -2H9V8Q8 16 0 16Q-8 16 -9 7Z');},
    wolf(f,l,c){both(f,c,'M1 -8L12 -17L14 -3L9 8L0 17L-1 0Z');both(f,'black','M8 -9.500L11 -13L11.5 -6Z');both(f,'gold','M3 -1L10 -4L8 1Z');f('white','M-4 6H4L2.5 13L0 16L-2.5 13Z');f('black','M-3 11H3L0 15.500Z');},
    boar(f,l,c){both(f,c,'M7 -8L15 -15L14 -3Z');f(c,'M-10 -9Q0 -15 10 -9Q14 2 8 12Q0 18 -8 12Q-14 2 -10 -9Z');f('clay','M-6.5 5Q0 1 6.5 5V11Q0 15 -6.5 11Z');both(f,'black',circle(3,8,1.5));both(f,'black','M4 -4L9 -5L8 -1Z');both(l,'white','M8 10Q15 9 14 1',3);f('black','M-3 -16L0 -10L3 -16L2 -7H-2Z');},
    quarry(f,l,c){f('white','M-15 -9H9V15H-15Z');f('iron','M9 -9L15 -15V9L9 15Z');f('cream','M-15 -9H-10V15H-15Z');f('white','M-15 -9L-8 -15H15L9 -9Z');l('iron','M9 -9V-3L15 -9',false,1.4);},
    frost(f,l,c){around(6,a=>{l(c,'M0 0L'+turn(16,0,a).join(' '),false,2.8);for(const m of [-1,1])l(c,'M'+turn(8.5,0,a).join(' ')+'L'+turn(13,m*5,a).join(' '),false,2.2);},-Math.PI/2);f('white',star(6,5,3));},
    spear(f,l,c){l('brown','M-15 15L-4 4',false,4.8);l(c,'M-15 15L-5 5',false,2.7);f(c,'M-7 6L-3 0L-3 4L0 4L-5 9Z');l(c,'M2 -3L8 -9',false,4.1);f(c,'M-1 -2L2 -7L2 -3L6 -3L3 1Z');f('iron','M5 -10L17 -18L12 -4Z');f('white','M6 -10L17 -18L9 -8Z');},
    marble(f,l,c){f(c,'M-11 -8H11V-4H-11Z');f(c,'M-8 -4H8V11H-8Z');for(const x of [-4,0,4])l('iron','M'+x+' -3V11',false,1.3);f(c,'M-12 11H12V16H-12Z');both(l,c,circle(9,-11,3.2),2.6);f(c,'M-10 -16H10V-12H-10Z');},
    serpent(f,l,c){l('brown','M0 -15V17',false,3);l(c,'M-6 16Q10 15 7 8Q4 4 -3 3Q-10 1 -8 -4Q-5 -9 3 -8Q10 -8 8 -13',false,4.4);f(c,leaf(11,-9,-2.6,13,5));f('red',circle(4,-13,1.3));f('gold',circle(0,-16,3));},
    falcon(f,l,c){both(f,c,'M0 -4Q6 -14 18 -14L16 -8L17 -6L13 -3L13.5 0L9 2L8 5L3 6Z');f(c,'M-4 -7Q0 -13 4 -7L4 7L7 16L0 13L-7 16L-4 7Z');f('gold','M-2 -7H2L0 -2.500Z');both(f,'black',circle(2.2,-8.5,1));},
    thorn(f,l,c){l('green','M0 17Q-5 9 0 3',false,3.2);f('green',leaf(-2,11,-.5,13,5));f('green',leaf(-2,13,3.6,12,4.5));both(f,c,'M0 -14Q10 -18 12 -8Q13 2 0 5Z');f('wine','M-6 -8Q0 -15 6 -8Q5 -1 0 -1Q-5 -1 -6 -8Z');f(c,'M-3.5 -7Q0 -11 3.5 -7Q2 -3 0 -3Q-2 -3 -3.5 -7Z');l('iron','M-1 6L-7 3M0 13L6 15',false,2.2);},
    longhall(f,l,c){f(c,'M-17 -4L0 -15L17 -4L14 -2L0 -11L-14 -2Z');l(c,'M-14 -2H14M-14 8H14',false,1.7);for(const x of [-12,-4,4,12])l(c,'M'+x+' -1V8',false,2);l(c,'M0 -15V-18',false,1.5);for(const x of [-10,0,10]){f(c,circle(x,13,3.8));f('green',circle(x,13,1.3));}},
    bull(f,l,c){both(f,'cream','M6 -8Q14 -7 13 -17Q21 -5 9 0Z');both(f,c,'M7 -5L16 -2L9 3Z');f(c,'M-9 -10Q0 -13 9 -10L6 7Q5 15 0 15Q-5 15 -6 7Z');both(f,'black','M3 -3L7.5 -4L6.5 0Z');l('gold',circle(0,14,3.3),false,2);both(f,'black',circle(2.5,9,1.2));},
    ember(f,l,c){f(c,'M1 -17Q3 -9 9 -4Q15 3 10 11Q6 17 0 17Q-7 17 -11 10Q-14 3 -7 -4Q-6 0 -4 1Q-5 -9 1 -17Z');f('gold','M1 -4Q8 4 6 10Q4 15 0 15Q-6 15 -6 9Q-6 5 -3 4Q-1 2 1 -4Z');f('cream','M0 6Q4 10 2 14H-2Q-4 10 0 6Z');},
    // For schools the player founds.
    star(f,l,c){f(c,star(5,17,7));f('cream',star(5,7,3));},
    anvil(f,l,c){f(c,'M-17 -6H-8V-9H15V-3Q8 -2 6 4L10 10H-9L-5 4Q-7 -1 -10 -1Q-15 -1 -17 -6Z');f(c,'M-12 10H13V15H-12Z');f('orange',star(4,5,2));},
    tower(f,l,c){f(c,'M-11 -15H-6V-11H-2.500V-15H2.500V-11H6V-15H11V-5H8V16H-8V-5H-11Z');f('black','M-3 16V8Q0 4 3 8V16Z');f('black','M-1.5 -3H1.500V3H-1.500Z');},
    key(f,l,c){l(c,circle(0,-9,5.5),false,4);l(c,'M0 -4V16',false,4);l(c,'M0 14H8M0 8H6',false,3.6);},
    oak(f,l,c){f('brown','M-2.5 4H2.500L5 17H-5Z');for(const [x,y,r] of [[0,-8,8],[-8,-2,7],[8,-2,7],[0,1,7]])f(c,circle(x,y,r));},
    hammer(f,l,c){l('brown','M0 -6V17',false,4);f(c,'M-13 -15H9L14 -10L9 -5H-13Z');},
    crown(f,l,c){f(c,'M-15 -9L-8 -1L0 -13L8 -1L15 -9L12 11H-12Z');f(c,circle(0,-13,3));both(f,c,circle(14.5,-9,2.6));for(const x of [-7,0,7])f(x?'blue':'red',circle(x,6,2.3));},
    eye(f,l,c){f(c,'M-17 0Q0 -17 17 0Q0 17 -17 0Z');f('blue',circle(0,0,6.5));f('black',circle(0,0,3));f('white',circle(-2,-2.5,1.3));}
  };
  // [colour, second colour, division, colour of the sign, sign (its own name unless given)]
  const LOOK={
    laurel:['purple','purple','plain','gold'],lion:['red','wine','half','gold'],bronzegate:['wine','gold','high','gold'],barracks:['green','red','slant','white'],dawn:['blue','orange','low','gold'],ironoath:['wine','red','quarters','iron'],
    blacksail:['cream','teal','low','clay'],tide:['night','teal','low','ice'],twomoons:['night','purple','half','white'],scorpion:['gold','orange','slant','black'],salt:['teal','teal','plain','ice'],lantern:['night','night','plain','iron'],
    redyard:['cream','cream','plain','red'],wolf:['night','blue','slant','iron'],boar:['green','green','plain','brown'],quarry:['red','wine','plain','white'],frost:['blue','night','stripe','ice'],spear:['gold','cream','plain','red'],
    marble:['blue','night','band','white'],serpent:['cream','gold','low','green'],falcon:['orange','red','chevron','cream'],thorn:['cream','iron','half','red'],longhall:['green','brown','plain','gold'],bull:['red','gold','high','brown'],
    ember:['wine','black','low','orange']
  };
  const OWN={star:['blue','night','half','gold'],anvil:['red','wine','low','iron'],tower:['green','green','plain','cream'],key:['purple','night','slant','gold'],oak:['cream','gold','low','green'],hammer:['orange','red','quarters','white'],crown:['teal','night','chevron','gold'],eye:['black','wine','band','cream']};

  /* ---- From shapes to pixels ---- */
  function raster(paint){
    const c=document.createElement('canvas');c.width=W*FINE;c.height=H*FINE;const g=c.getContext('2d',{willReadFrequently:true});g.scale(FINE,FINE);g.lineCap='round';g.lineJoin='round';paint(g);
    const d=g.getImageData(0,0,W*FINE,H*FINE).data,out=new Uint8Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){let n=0;for(let j=0;j<FINE;j++)for(let i=0;i<FINE;i++)n+=d[((y*FINE+j)*W*FINE+x*FINE+i)*4+3];out[y*W+x]=n>255*FINE*FINE*.45?1:0;}
    return out;
  }
  function draw(region,[one,two,division,colour,trim="gold"],sign){
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const g=canvas.getContext('2d'),dot=(x,y,c)=>{g.fillStyle=c;g.fillRect(x,y,1,1);};
    const shield=raster(g=>g.fill(new Path2D(SHIELD[region]||SHIELD.Aurelia))),second=raster(g=>g.fill(new Path2D(FIELD[division])));
    const in_=(m,x,y)=>x>=0&&y>=0&&x<W&&y<H&&m[y*W+x]===1,edge=(m,x,y,n)=>{for(let i=1;i<=n;i++)if(!in_(m,x-i,y)||!in_(m,x+i,y)||!in_(m,x,y-i)||!in_(m,x,y+i))return true;return false;};
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(in_(shield,x,y)){
      const p=PAINT[in_(second,x,y)?two:one];
      if(edge(shield,x,y,1))dot(x,y,OUTLINE);
      else if(edge(shield,x,y,3))dot(x,y,PAINT[trim][x+y<34?2:x+y>62?0:1]);
      else dot(x,y,edge(shield,x,y,4)?p[0]:p[1]);
    }
    // Each part of the sign has an outline, so it stands out from any field.
    const place=paint=>(name,path,...rest)=>{
      const mask=raster(g=>{g.translate(24,region==='Vardania'?25:27.5);g.scale(.92,.92);paint(g,new Path2D(path),...rest);}),p=PAINT[name];
      for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!in_(mask,x,y)&&!edge(shield,x,y,3)&&(in_(mask,x-1,y)||in_(mask,x+1,y)||in_(mask,x,y-1)||in_(mask,x,y+1)))dot(x,y,OUTLINE);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(in_(mask,x,y)&&!edge(shield,x,y,3))dot(x,y,p[!in_(mask,x,y-1)||!in_(mask,x-1,y)?2:!in_(mask,x,y+1)||!in_(mask,x+1,y)?0:1]);
    };
    const fill=place((g,path,mirror)=>{if(mirror)g.scale(-1,1);g.fill(path);}),line=place((g,path,mirror,width=2.4)=>{if(mirror)g.scale(-1,1);g.lineWidth=width;g.stroke(path);});
    SIGNS[sign](fill,line,colour);
    return canvas;
  }
  // Only store choices. Old saves and unchanged schools inherit their historic arms.
  const trims=['gold','iron','cream','clay'];
  function arms(h){
    const own=h.id==='own',id=String(h.id).replace(/^s-/,''),base=own?(Object.hasOwn(OWN,h.emblem)?h.emblem:'star'):Object.hasOwn(LOOK,id)?id:'ember';
    const [a,b,division,ink]=(own?OWN:LOOK)[base],d=h.heraldry||{};
    const sign=Object.hasOwn(OWN,d.sign)?d.sign:base;
    const one=Object.hasOwn(PAINT,d.one)?d.one:a,two=Object.hasOwn(PAINT,d.two)?d.two:b;
    const field=Object.hasOwn(FIELD,d.field)?d.field:division,trim=trims.includes(d.trim)?d.trim:(!own&&['quarry','spear'].includes(base)?'iron':'gold');
    let mark=sign===base?ink:OWN[sign][3];
    if((sign!==base||one!==a||two!==b||field!==division)&&(mark===one||field!=="plain"&&mark===two))mark=['cream','gold','white','ice'].includes(one)?'black':'cream';
    return {base,sign,one,two,field,trim,mark};
  }
  const known=new Map();
  function shield(h){
    const {one,two,field,mark,trim,sign}=arms(h),look=[one,two,field,mark,trim],key=[h.region,sign,...look].join('|');
    if(!known.has(key)){
      if(known.size>=100)known.clear();
      const canvas=draw(h.region,look,sign);
      known.set(key,{canvas,url:canvas.toDataURL()});
    }
    return known.get(key);
  }
  const url=h=>shield(h).url;
  const html=(h,size='')=>'<span class="emblem'+(size?' '+size:'')+'" style="background-image:url('+url(h)+')" aria-hidden="true"></span>';
  const colour=h=>{const c=PAINT[arms(h).one][1];return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16));};
  // A woven standard with a bronze rail, folded cloth and up to five victory stars.
  function standard(h,wins){
    const {one,two,trim}=arms(h),a=PAINT[one],b=PAINT[two],t=PAINT[trim];
    const canvas=document.createElement('canvas');canvas.width=60;canvas.height=84;
    const g=canvas.getContext('2d'),rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    for(let x=5;x<55;x++){
      const edge=Math.min(x-5,54-x),end=72+Math.floor(edge/2),fold=[3,4,42,43].includes(x-5);
      rect(x,5, 1,end-5,OUTLINE);
      if(!edge)continue;
      rect(x,5,1,end-6,edge===1?t[1]:edge<6?b[fold?0:1]:a[edge<9?0:1]);
      rect(x,end-5,1,2,t[1]);
    }
    rect(1,3,58,4,OUTLINE);rect(2,4,56,2,t[0]);rect(2,4,56,1,t[2]);
    for(const x of [1,55,9,45,27]){
      rect(x,1,5,7,OUTLINE);rect(x+1,2,3,5,x===1||x===55?t[1]:b[1]);rect(x+1,2,3,1,t[2]);
    }
    g.drawImage(shield(h).canvas,6,10);
    const count=Math.min(5,wins);
    for(let i=0;i<count;i++){
      const x=Math.round(30+(i-(count-1)/2)*8);
      rect(x-3,66,7,3,OUTLINE);rect(x-1,64,3,7,OUTLINE);
      rect(x-2,67,5,1,'#ffd263');rect(x,65,1,5,'#ffd263');rect(x,66,1,2,'#fff6bf');
    }
    return canvas;
  }
  const banner=(s,h)=>standard(h,s.cup?.past.filter(row=>row[1]===h.id).length||0);
  return {url,html,colour,LOOK,OWN,arms,banner,PAINT,trims,fields:Object.keys(FIELD)};
})();
