/* Puts portraits together from drawn pieces: a head, cloth, a beard and hair, each in any colour. The pieces come from
   portrait-pieces.js, which tools/build-portraits.js writes from art/portraits. art.js decides who gets what they need
   and draws what there is no piece for yet. Nothing here draws or stores anything, and no piece is named: a new one in
   the list is used at once. No browser.
   A recipe is {head, cloth, beard, hair: ids or '', skin, dye, wool: names of colours, brow, smile, tall, jaw, streak, paint}. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./portrait-pieces.js'));
  else root.PortraitArt=factory(root.PortraitPieces);
})(typeof globalThis!=='undefined'?globalThis:this,function(BOX){
  'use strict';
  const rgb=h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)],ramps=list=>Object.fromEntries(Object.entries(list).map(([k,v])=>[k,v.split(' ').map(rgb)]));
  // Every ramp goes from dark to light. The first of each kind is the colour the pieces were painted in.
  const SKIN=ramps({
    tan:'320f0e 581b18 792f25 923e2b a84c31 c7663d d87b4b e48c56 f2a161',
    pale:'2a1420 5a2c34 8f5348 b9755f d79a7d eebb98 fcdcb8',
    olive:'20121a 4a2828 78483a 9c6a48 bd8a5c d8ab78 f0cd9a',
    dark:'1a0c12 3a1a1a 5e2f26 804530 a0603c bf7e50 dca06c',
    deep:'10070c 2a1316 44221e 60332a 7c4632 98603f bc8456'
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
  const [W,H]=BOX.size,PIECES=BOX.pieces,byId=new Map(PIECES.map(p=>[p.id,p]));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const at=(ramp,t)=>{const q=t*(ramp.length-1),i=Math.min(ramp.length-2,Math.floor(q));return mix(ramp[i],ramp[i+1],q-i);};

  /* ---- Choosing ----
     The piece somebody has must not change when others join the list, except for those who get a new one. So everybody
     ranks all pieces by a number of their own and takes the highest. */
  const rank=(who,id)=>{let n=2166136261;for(const c of who+' '+id)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return (n^n>>>16)>>>0;};
  const best=(list,who)=>list.reduce((a,p)=>!a||rank(who,p.id)>rank(who,a.id)?p:a,null)?.id||'';
  const of=(layer,frame)=>PIECES.filter(p=>p.layer===layer&&p.frame.includes(frame)&&!p.only);
  // Whether there are enough pieces for this frame ('man' or 'woman') to dress somebody.
  const ready=frame=>['head','hair','cloth'].every(layer=>of(layer,frame).length>0);
  const head=(frame,who,older)=>{const id=best(of('head',frame),who);return older&&byId.get(id).older||id;};
  // A piece that suits a style. Without one: any piece, or none when strict.
  function piece(layer,frame,who,style='',strict=false){
    const all=of(layer,frame),fit=all.filter(p=>p.suits?.includes(style));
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
  // A mood moves the brows and the corners of the mouth by a pixel or two. brow below zero: down towards the nose.
  function express(cells,brow,smile){
    const out=cells.slice(),column=(x,from,to,by)=>{for(let y=from;y<to;y++)out[y*W+x]=cells[Math.max(from-2,Math.min(to,y-by))*W+x];};
    for(let x=31;x<81;x++){const q=(Math.abs(x-MID)-3)/21,by=Math.round(-brow*(q<0?.6:.95-q*1.5));if(by)column(x,43,52,by);}
    for(let x=42;x<70;x++){const q=Math.abs(x-MID),by=q<5?0:Math.round(-smile*(q<8?.45:.85));if(by)column(x,75,83,by);}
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
  // The finished portrait: {w, h, d}, with four numbers for each pixel, like a canvas has them.
  function make(r){
    const d=new Uint8ClampedArray(W*H*4),skin=SKIN[r.skin]||SKIN.tan,dye=DYE[r.dye]||DYE.black,wool=WOOL[r.wool]||WOOL.red;
    const colour=([m,t])=>m==='k'?t:m==='s'?at(skin,t):m==='l'?mix(at(skin,t),[158,44,44],.3):m==='c'?at(wool,t):m==='h'?at(dye,t):mix(at(dye,t*.5),at(skin,.12+t*.2),.3); // Brows let some skin through.
    for(const layer of['head','cloth','beard','hair']){
      const id=r[layer];if(!id)continue;
      const {cells,inks}=open(id),paints=inks.map(colour);
      const lay=layer==='head'&&(r.brow||r.smile)?express(cells,r.brow||0,r.smile||0):cells,q=layer==='cloth'?lay:shape(lay,r.tall||0,r.jaw||0);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const v=q[y*W+x];if(!v)continue;
        const m=inks[v-1][0];let c=paints[v-1];
        if(r.paint&&layer==='head'&&m!=='k'&&y>=50&&y<60+Math.abs(x-MID)*.12&&Math.abs(x-MID)<27)c=mix(c,[163,32,42],.55); // Red paint over the eyes.
        if(r.streak&&layer==='hair'&&y<34&&Math.abs(x-MID-7-(y-12)*.45)<3.2)c=at(r.dye==='grey'?DYE.black:DYE.grey,.35+inks[v-1][1]*.65);
        const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;
      }
    }
    return {w:W,h:H,d};
  }
  return {W,H,SKIN,DYE,WOOL,PIECES,ready,head,piece,make};
});
