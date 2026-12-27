/* Puts portraits together from drawn pieces: a head, cloth, a beard and hair, each in any colour. The pieces come from
   portrait-pieces.js, which tools/build-portraits.js writes from art/portraits. art.js decides who gets what they need
   and draws what there is no piece for yet. Nothing here draws or stores anything, and no piece is named: a new one in
   the list is used at once. No browser.
   A recipe is {head, cloth, beard, hair, mouth, lids, ears: ids or '', skin, dye, wool: names of colours, brow, smile: the mood,
   tall, jaw, neck: how the face is built, iris: a colour of IRIS or '', freckles, creased: whether the skin folds when they smile, side: the battered ear, -1, 1 or 0 for both, thick, lift, faint: the brows, scars: places in SCARS, streak, paint}. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./portrait-pieces.js'));
  else root.PortraitArt=factory(root.PortraitPieces);
})(typeof globalThis!=='undefined'?globalThis:this,function(BOX){
  'use strict';
  const rgb=h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)],ramps=list=>Object.fromEntries(Object.entries(list).map(([k,v])=>[k,v.split(' ').map(rgb)]));
  // Every ramp goes from dark to light. The first of each kind is the colour the pieces were painted in.
  const SKIN=ramps({
    tan:'2f1413 52251f 77392c 95503b b0694c c78560 d89c76 e6b38c f2caa4',
    fair:'2c1518 562b2a 87493d ac6b56 c98c72 e0aa8c f2cbab',
    pale:'2a1420 5a2c34 8f5348 b9755f d79a7d eebb98 fcdcb8',
    olive:'20130f 4a2a22 784a35 9c6a4e c0906c d9ad8a ebcaab',
    bronze:'1e1012 40201d 68382c 8a5140 a86d54 c38a6c dba98a',
    dark:'180c10 351a1a 562e27 754435 925d48 ae785d c99679',
    deep:'10070a 29140f 452518 633a27 7f4f36 9a684a b98a68'
  });
  const DYE=ramps({
    black:'1a0d0b 271512 38201c 462a25 56342d',
    brown:'1e0f10 41241c 6b3e28 92603a b98652',
    red:'260c10 5a2018 963a1e c8622a ea9444',
    blond:'3a1e1a 7a4826 b87a3a e0ac5a f8dc98',
    grey:'2a2422 57504b 8a827b b8b0a6 e0d9cc'
  });
  const WOOL=ramps({
    red:'280508 3b060b 58050c 69080e 830b11 a01418',
    blue:'0a1020 14284a 24507a 3f7f9c 78b4b8',
    cream:'2e1c20 6e5040 aa8a66 d8c094 f6ead0',
    ochre:'2a1210 663214 a8621e d8983a f4cc74',
    green:'0a1614 173a30 2c6248 568e5c 94ba7c',
    purple:'140a1e 34174a 5c2e72 8c5096 bc86ba',
    black:'0c0a10 1e1a22 38323a 5a5056 847a7a'
  });
  // Eyes that are not brown. Brown ones take their colour from the skin.
  const IRIS=ramps({blue:'141c28 2f536c 5f8fae 9cc4d6',green:'161c14 3f5a34 74915a aebf8c',grey:'1a1c20 4c565c 86949a bcc6c8',amber:'24120a 74431a b9782c e2b062'});
  const IVORY=rgb('efe2cf');
  const [W,H]=BOX.size,PIECES=BOX.pieces,byId=new Map(PIECES.map(p=>[p.id,p]));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const at=(ramp,t)=>{const q=t*(ramp.length-1),i=Math.min(ramp.length-2,Math.floor(q));return mix(ramp[i],ramp[i+1],q-i);};

  /* ---- Choosing ----
     The piece somebody has must not change when others join the list, except for those who get a new one. So everybody
     ranks all pieces by a number of their own and takes the highest. A rare piece has often below 1: with .3 it is worn by
     three where an ordinary one is worn by ten. The power does that, and keeps everybody else as they were. */
  const rank=(who,id)=>{let n=2166136261;for(const c of who+' '+id)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return (n^n>>>16)>>>0;};
  const chance=(who,p)=>(rank(who,p.id)/4294967296)**(1/(p.often||1));
  const best=(list,who)=>list.reduce((a,p)=>!a||chance(who,p)>chance(who,a)?p:a,null)?.id||'';
  const of=(layer,frame)=>PIECES.filter(p=>p.layer===layer&&p.frame.includes(frame)&&!p.only);
  // Whether there are enough pieces for this frame ('man' or 'woman') to dress somebody.
  const ready=frame=>['head','hair','cloth'].every(layer=>of(layer,frame).length>0);
  const head=(frame,who,older)=>{const id=best(of('head',frame),who);return older&&byId.get(id).older||id;};
  // A piece that suits a style. Without one: any piece, or none when strict.
  // Some come with age.
  function piece(layer,frame,who,style='',strict=false,age=99){
    const all=of(layer,frame).filter(p=>!(p.from>age)),fit=all.filter(p=>p.suits?.includes(style));
    return best(fit.length||strict?fit:all,who);
  }

  /* ---- Putting together ---- */
  const opened=new Map();
  // The pixels of a piece: a number for each, 0 where it is empty, else one more than its place in inks.
  function open(id){
    if(!opened.has(id)){
      const p=byId.get(id),[x0,y0,x1]=p.box,w=x1-x0,cells=new Uint8Array(W*H);let i=0;
      for(const [,sign,n] of p.data.matchAll(/(\D)(\d*)/g)){const v=BOX.signs.indexOf(sign);for(let k=n?+n:1;k--;i++)cells[(y0+Math.floor(i/w))*W+x0+i%w]=v;}
      opened.set(id,{cells,inks:p.inks.map(s=>s[0]==='k'?['k',rgb(s.slice(1))]:[s[0],s.slice(1)/100])});
    }
    return opened.get(id);
  }
  const MID=55.5; // The middle of every face.
  /* Brows of somebody's own: thick is -1, 0 or 1 rows, lift moves them by a pixel. brows says which pixels they are made of. */
  function groom(cells,brows,thick,lift,at){
    if(!thick&&!lift)return cells;
    const out=cells.slice();
    for(let x=28;x<84;x++){
      if(lift)for(let y=42+at;y<52+at;y++)out[y*W+x]=cells[(y-lift)*W+x];
      let top=42+at;while(top<54+at&&!brows.has(out[top*W+x]))top++;
      if(top===54+at||!thick)continue;
      if(thick>0)out[(top-1)*W+x]=out[top*W+x];else if(brows.has(out[(top+1)*W+x]))out[top*W+x]=out[(top-1)*W+x];
    }
    return out;
  }
  /* Where a wound can be: points it runs through. The first two miss the eye. Each wanders a little, fades towards its ends
     and has gaps of its own, so that none is a straight line. */
  const SCARS=[[[74,38],[71,44],[70,49]],[[41,41],[39,46],[40,50]],[[80,61],[74,66],[69,68]],[[33,63],[36,70],[41,75]],[[49,61],[55,62],[61,65]],[[36,33],[42,35],[47,34]],[[62,84],[64,88],[63,92]],[[46,71],[44,76],[45,82]],[[76,72],[75,79],[72,84]]];
  // Numbers for the pixels of the wounds: how deep, from 1 to 9, and 10 more for the lit edge below it.
  function wounds(places,who){
    const out=new Uint8Array(W*H);
    for(const place of places){
      const line=SCARS[place%SCARS.length],steep=Math.abs(line[2][1]-line[0][1])>Math.abs(line[2][0]-line[0][0]);let wander=0;
      for(let i=0;i<=24;i++){
        const q=i/24,[a,b]=q<.5?[line[0],line[1]]:[line[1],line[2]],t=q<.5?q*2:q*2-1,n=rank(who,place+'/'+(i>>2))/4294967296;
        if(i%4===0)wander=n<.3?-1:n>.7?1:0;
        const x=Math.round(a[0]+(b[0]-a[0])*t)+(steep?wander:0),y=Math.round(a[1]+(b[1]-a[1])*t)+(steep?0:wander),deep=Math.round(9*Math.min(1,.45+Math.sin(Math.PI*q)*.7)*(n>.85?.45:1));
        out[y*W+x]=deep;const j=steep?y*W+x+1:(y+1)*W+x;if(!out[j]||out[j]>10)out[j]=10+deep;
      }
    }
    return out;
  }
  // A mood moves the brows and the corners of the mouth by a pixel or two. brow below zero: down towards the nose.
  function express(cells,brow,smile,mouth,at){
    const out=cells.slice(),column=(x,from,to,by)=>{for(let y=from;y<to;y++)out[y*W+x]=cells[Math.max(from-2,Math.min(to,y-by))*W+x];};
    for(let x=31;x<81;x++){const q=(Math.abs(x-MID)-3)/21,by=Math.round(-brow*(q<0?.6:.95-q*1.5));if(by)column(x,43+at,52+at,by);}
    for(let x=42;x<70;x++){const q=Math.abs(x-MID),by=q<5?0:Math.round(-smile*(q<8?.45:.85));if(by)column(x,75+mouth,83+mouth,by);}
    return out;
  }
  /* ---- Features ----
     Any face can have them. They work on numbers for the pixels and a list of what those numbers mean, which they extend. */
  // The number of a material and a tone, new at the end of the list where there is none yet.
  function ink(inks,m,t){const v=Math.round(Math.max(0,Math.min(1,t))*17)/17;let i=inks.findIndex(k=>k[0]===m&&k[1]===v);if(i<0)i=inks.push([m,v])-1;return i+1;}
  /* Part of another face, dy rows lower, without its outer folds unless creased. It takes over the light beside it: the difference at its left and at its
     right end, and everything between them in between. */
  function lay(cells,inks,id,dy,creased){
    const part=open(id),out=cells.slice(),tone=(list,c)=>c&&list[c-1][0]==='s'?list[c-1][1]:null;
    for(let y=0;y<H;y++){
      const row=part.cells.slice(y*W,y*W+W);if(!creased)for(let x=0;x<W;x++)if(Math.abs(x-MID)>17)row[x]=0;
      for(let from=0,to;from<W;from=to+1){
      to=from;if(!row[from])continue;while(row[to+1])to++; // One stretch of the row at a time: below the eyes there are two.
      const gap=(x,step)=>{const all=[];for(let j=-2;j<3;j++)for(let i=0;i<3;i++){const a=tone(inks,cells[(y+dy+j)*W+x-step*(i+1)]),b=tone(part.inks,part.cells[(y+j)*W+x+step*i]);if(a>.22&&b>.22)all.push(a-b);}return all.length?all.reduce((s,v)=>s+v,0)/all.length:0;},l=gap(from,1),r=gap(to,-1);
      for(let x=from;x<=to;x++){
        const v=row[x];if(!v||!cells[(y+dy)*W+x])continue;
        const [m,t]=part.inks[v-1];out[(y+dy)*W+x]=m==='k'?ink(inks,'w',(t[0]*.3+t[1]*.59+t[2]*.11)/215):ink(inks,m,t+(l+(r-l)*(x-from)/(to-from))*(t>.22?1:.3));
      }
      }
    }
    return out;
  }
  // Battered ears instead of the drawn ones. side: -1 or 1 for one of them, 0 for both. apart: how much further out they sit.
  function batter(cells,inks,id,side,apart){
    const part=open(id),out=cells.slice(),[x0,y0,x1,y1]=byId.get(id).box;
    for(let y=y0;y<y1;y++)for(let x=x0-2-apart;x<x1+2+apart;x++){
      const d=x-MID;if(Math.abs(d)<27+apart||side&&d*side<0)continue;
      const v=part.cells[y*W+x-Math.sign(d)*apart];out[y*W+x]=v?y===y1-1?ink(inks,'s',0):ink(inks,...part.inks[v-1]):0; // The last row is the edge of the lobe.
    }
    // The cheek gets an edge where the old lobe is gone.
    for(let y=y0;y<y1;y++)for(const s of[-1,1]){if(side&&s*side<0)continue;const near=MID+s*(26.5+apart),x=[0,1,2,3].map(i=>near-s*i).find(x=>out[y*W+x]);if(!out[y*W+near+s]&&x!==undefined)out[y*W+x]=ink(inks,'s',0);}
    return out;
  }
  const FRECKLES=[[36,59],[34,60],[37,60],[36,62],[39,64],[40,62],[42,61],[43,63],[41,66],[47,59],[52,58],[55,55],[53,56],[55,58],[54,61],[56,60],[58,59],[62,59],[64,59],[65,62],[67,61],[67,64],[69,62],[71,61],[74,60],[72,62],[76,59],[71,65]];
  function freckle(cells,inks,who){
    const out=cells.slice();
    FRECKLES.forEach(([x,y],i)=>{
      const n=rank(who,'freckle'+i);if(n%5===0)return; // Nobody has them all, and they are never in quite the same place.
      const at=(y+(n>>4)%2)*W+x+(n>>6)%3-1,k=cells[at]&&inks[cells[at]-1];if(k&&k[0]==='s'&&k[1]>.4)out[at]=ink(inks,'s',k[1]-.24);
    });
    return out;
  }
  // On dark skin the lids and the shadows below them are lifted, so that the eyes stay clear.
  function clear(cells,inks){
    const out=cells.slice();
    for(let y=47;y<61;y++)for(let x=32;x<80;x++){const c=cells[y*W+x],k=c&&inks[c-1],off=Math.abs(x-MID);if(k&&k[0]==='s'&&off>4&&k[1]>.2&&k[1]<.62)out[y*W+x]=ink(inks,'s',k[1]+.12*Math.min(1,(off-4)/3));}
    return out;
  }
  // A neck that is wider or narrower by so many pixels on either side. The jaw and the shoulders stay.
  function thicken(cells,by){
    if(!by)return cells;
    const out=cells.slice();
    const top=by>0?84:80;
    for(let y=top;y<118;y++){
      const most=by*Math.min(1,(y-top+1)/6,(118-y)/14);
      for(let x=0;x<W;x++){
        const d=x-MID,a=Math.abs(d);if(a<15||a>50)continue;
        // Where the pixel comes from: nothing moves at 15 and at 50, most at the edge of the neck.
        const move=most*(a<21?(a-15)/6:a<27?1:(50-a)/23);out[y*W+x]=cells[y*W+Math.round(MID+Math.sign(d)*(a-move))];
      }
    }
    return out;
  }
  // How a face is built: tall adds rows between the eyes and the chin, jaw makes the lower half wider. Beard and hair follow.
  function shape(cells,tall,jaw){
    if(!tall&&!jaw)return cells;
    const out=new Uint8Array(W*H),step=[60,71,90]; // Where a row can be added or left out without anybody noticing.
    for(let y=0;y<H;y++){
      let from=y;for(let i=0;i<Math.abs(tall);i++)if(y<step[i])from+=Math.sign(tall);
      if(from<0||from>=H)continue;
      const wide=jaw*Math.max(0,Math.min(1,(from-56)/16,(103-from)/9));
      for(let x=0;x<W;x++){const d=x-MID,u=Math.round(MID+d*(1-wide/30));out[y*W+x]=cells[from*W+u];}
    }
    return out;
  }
  // Hair that goes around the head hides a skull that is a little larger than the one it was drawn on.
  function tuck(d,hair){
    const clear=(x,y)=>{if(x>=0&&x<W)d[(y*W+x)*4+3]=0;},round=[];let wide=false;
    for(let y=0;y<42&&!wide;y++){const row=hair.subarray(y*W,y*W+W);wide=row.findLastIndex(v=>v)-row.findIndex(v=>v)>45;}
    if(!wide)return; // A topknot, or hardly any hair.
    for(let y=0;y<42;y++){
      const row=hair.subarray(y*W,y*W+W),from=row.findIndex(v=>v),to=row.findLastIndex(v=>v);if(from<0)continue;
      if(to-from>45)round.push(y);
      // Up to three pixels at the sides, and all of them above the widest part.
      for(let k=1;k<(round.length?4:20);k++){clear(from-k,y);clear(to+k,y);}
    }
    if(round.length)for(let x=0;x<W;x++){let y=0;while(y<34&&!hair[y*W+x])y++;if(y<34)for(let k=1;k<9&&k<=y;k++)clear(x,y-k);}
  }
  // Hair and beard for a head much broader than the others.
  function widen(cells,by){
    const out=new Uint8Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)out[y*W+x]=cells[y*W+Math.round(MID+(x-MID)/by)];
    return out;
  }
  /* The finished portrait: {w, h, d}, with four numbers for each pixel, like a canvas has them. under(d) may draw what lies on
     the cloth, below beard and hair. */
  function make(r,under){
    const d=new Uint8ClampedArray(W*H*4),skin=SKIN[r.skin]||SKIN.tan,dye=DYE[r.dye]||DYE.black,wool=WOOL[r.wool]||WOOL.red,tall=Math.min(r.tall||0,r.hair?byId.get(r.hair).box[1]-1:9),jaw=r.jaw||0;
    const dim=r.skin==='dark'||r.skin==='deep',iris=IRIS[r.iris];
    // The white of an eye takes a little of the skin, and an iris is only as dark as it was painted.
    const colour=([m,t])=>m==='k'?t:m==='w'?mix(at(skin,.75),IVORY,.72).map(v=>v*(.45+t*.55)):m==='e'?(iris?at(iris,Math.min(.72,.12+t*1.5)):at(skin,t)):m==='s'?at(skin,t):m==='l'?mix(at(skin,t),[158,44,44],.3):m==='c'?at(wool,t):m==='h'?at(dye,t):mix(at(dye,t*.5),at(skin,.12+t*.2),.3+(r.faint||0)*.12); // Brows let some skin through.
    const put=(i,c)=>{d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;};
    for(const layer of['head','cloth','beard','hair']){
      if(layer==='beard')under?.(d);
      const id=r[layer];
      if(id){
        const piece=open(id),inks=piece.inks.slice(),through=trait(id,'through');let q=piece.cells;
        if(layer==='head'){
          q=groom(q,new Set(inks.flatMap(([m],i)=>m==='b'?[i+1]:[])),r.thick||0,trait(id,'still')?0:r.lift||0,trait(id,'brow'));
          if(dim)q=clear(q,inks);
          if((r.brow||r.smile||r.mouth)&&!trait(id,'still'))q=express(q,r.mouth?Math.max(1.5,r.brow||0):r.brow||0,r.mouth?0:r.smile||0,trait(id,'mouth'),trait(id,'brow'));
          if(r.mouth)q=lay(q,inks,r.mouth,trait(id,'mouth')-trait(r.mouth,'mouth'),r.creased);
          if(r.mouth&&r.lids)q=lay(q,inks,r.lids,Math.min(0,trait(id,'low')-byId.get(r.lids).box[1]),r.creased); // Cheeks and lower lids rise when somebody smiles.
          if(r.freckles)q=freckle(q,inks,r.who||'');
          if(r.ears)q=batter(q,inks,r.ears,r.side||0,trait(id,'broad')?4:0);
          q=thicken(q,r.neck||0);
        }
        const paints=inks.map(colour),broad=trait(r.head,'broad');if(broad&&(layer==='hair'||layer==='beard'))q=widen(q,broad[layer==='hair'?0:1]);
        if(layer!=='cloth')q=shape(q,tall,jaw);
        if(layer==='hair')tuck(d,q);
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
          const v=q[y*W+x];if(!v)continue;
          const [m,t]=inks[v-1],side=Math.abs(x-MID);let c=paints[v-1];
          if(r.paint&&m==='s'&&side>9&&side<25&&[0,1,2,6,7].includes(Math.round(y-61+side*.12)))c=mix(c,[138,24,34],.62); // Two strokes of red under each eye.
          if(r.streak&&layer==='hair'&&y<38&&t>.06){const off=Math.abs(x-MID-7-(y-12)*.45)/(2.3+rank(r.who||'','grey'+(y>>1))/2147483648);if(off<1)c=mix(c,at(r.dye==='grey'?DYE.black:DYE.grey,.2+t*.8),.8-off*.4);} // Grey strands; the dark gaps between them stay.
          const i=(y*W+x)*4;if(through&&d[i+3])c=mix(c,[d[i],d[i+1],d[i+2]],through); // Skin shows through short hair.
          put(i,c);
        }
      }
      // Old wounds go over a beard, where no hair grows on them.
      if(layer==='beard'&&r.scars?.length){
        const q=shape(wounds(r.scars,r.who||''),tall,jaw);
        for(let i=0;i<q.length;i++)if(q[i]&&d[i*4+3]){const lit=q[i]>10,deep=(lit?q[i]-10:q[i])/9,c=[d[i*4],d[i*4+1],d[i*4+2]],l=(c[0]*.3+c[1]*.59+c[2]*.11)/255;
          put(i*4,lit?mix(c,at(skin,Math.min(1,l+.42)),deep*.4):mix(c,mix(at(skin,Math.max(.12,l*.6)),[122,44,40],.35),deep*.62));}
      }
    }
    return {w:W,h:H,d};
  }
  const trait=(id,key)=>byId.get(id)?.[key]||0; // What a piece brings along: wide, thick, mouth, brow, still, broad, through, neck.
  return {W,H,SKIN,DYE,WOOL,IRIS,SCARS,PIECES,trait,ready,head,piece,make};
});
