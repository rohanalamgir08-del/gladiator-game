const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const P=require('../portrait-art.js'),{build,OUT}=require('../tools/build-portraits.js');
const base={head:'man1',cloth:'tunic-high',beard:'full-short',hair:'curls-short',skin:'tan',dye:'black',wool:'red'};
const same=(a,b)=>Buffer.compare(Buffer.from(a.d.buffer),Buffer.from(b.d.buffer))===0;
const pixel=(m,x,y)=>[...m.d.slice((y*m.w+x)*4,(y*m.w+x)*4+4)];

test('the packed pieces are those in art/portraits',()=>assert.equal(fs.readFileSync(OUT,'utf8'),build(),'Run node tools/build-portraits.js'));

test('every piece fills its place and nothing else',()=>{
  for(const p of P.PIECES.filter(p=>['head','cloth','beard','hair'].includes(p.layer))){
    const m=P.make({[p.layer]:p.id}),[x0,y0,x1,y1]=p.box;let n=0;
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(pixel(m,x,y)[3]){n++;assert(x>=x0&&x<x1&&y>=y0&&y<y1,p.id+' at '+x+','+y);}
    assert(n>60,p.id);
  }
});

test('skin, hair and cloth take their colour, and the brooch keeps its own',()=>{
  const a=P.make(base);
  const changed=(r,x,y)=>String(pixel(P.make({...base,...r}),x,y))!==String(pixel(a,x,y));
  assert(changed({skin:'pale'},55,40)&&!changed({skin:'pale'},55,16)&&!changed({skin:'pale'},20,120));
  assert(changed({dye:'grey'},55,16)&&changed({dye:'grey'},55,95)&&!changed({dye:'grey'},55,40));
  assert(changed({wool:'blue'},20,120)&&!changed({wool:'blue'},97,116)&&!changed({wool:'blue'},55,40));
});

test('moods and builds move the face a little and leave the cloth alone',()=>{
  const a=P.make(base);
  for(const r of[{brow:-1.9},{brow:1.6},{smile:1.7},{smile:-1.6},{tall:3},{tall:-2},{jaw:2},{jaw:-2}]){
    const b=P.make({...base,...r});assert(!same(a,b),JSON.stringify(r));
    for(let y=118;y<130;y++)for(let x=0;x<112;x++)assert.deepEqual(pixel(b,x,y),pixel(a,x,y));
    for(let y=20;y<125;y++)assert.equal(pixel(b,55,y)[3],255,'a hole at '+y);
  }
  assert(same(a,P.make(base)));
});

test('brows, scars and a grey streak change a few pixels and leave no hole',()=>{
  const bare={...base,beard:'',who:'f3'},a=P.make(bare),count=b=>{let n=0;for(let i=0;i<a.d.length;i+=4){assert.equal(b.d[i+3],a.d[i+3]);if(a.d[i]!==b.d[i]||a.d[i+1]!==b.d[i+1]||a.d[i+2]!==b.d[i+2])n++;}return n;};
  for(const r of[{thick:1},{thick:-1},{lift:1},{faint:2},{streak:true},...P.SCARS.map((_,i)=>({scars:[i]}))]){const n=count(P.make({...bare,...r}));assert(n>5&&n<450,JSON.stringify(r)+' '+n);}
  assert(!same(P.make({...base,who:'f3',scars:[0]}),P.make({...base,who:'f4',scars:[0]})),'the same wound looks different on everybody');
});

test('somebody keeps their pieces, and a style asks for one that suits it',()=>{
  assert.equal(P.head('man','f12',false),P.head('man','f12',false));
  assert.equal(P.head('man','f12',true),P.PIECES.find(p=>p.id===P.head('man','f12',false)).older);
  assert.equal(P.piece('beard','man','f12','moustache',true),'moustache');
  assert.equal(P.piece('beard','man','f12','forked',true),'');
  assert(P.piece('hair','man','f12','topknot'),'any hair will do when none suits');
  assert(new Set(Array.from({length:40},(_,i)=>P.piece('cloth','man','f'+i))).size>1);
});

test('everybody has a face, hair and cloth of their own kind',()=>{
  for(const frame of['man','woman']){
    assert(P.ready(frame));
    for(let i=0;i<60;i++)for(const id of[P.head(frame,'f'+i,i%2),P.piece('cloth',frame,'f'+i),P.piece('hair',frame,'f'+i,'long')])assert(P.PIECES.find(p=>p.id===id).frame.includes(frame),id);
  }
  assert(!P.ready('horse'));
});

test('a new piece changes only those who get it',()=>{
  const who=Array.from({length:300},(_,i)=>'f'+i),before=who.map(f=>P.piece('cloth','man',f));
  P.PIECES.push({id:'new-cloak',layer:'cloth',frame:['man']});
  const after=who.map(f=>P.piece('cloth','man',f));P.PIECES.pop();
  assert(after.every((id,i)=>id==='new-cloak'||id===before[i]));
  const share=after.filter(id=>id==='new-cloak').length/300;assert(share>.2&&share<.47,String(share));
});

test('every face is as common as any other, and a rare piece changes only those who get it',()=>{
  const who=Array.from({length:4000},(_,i)=>'f'+i),count=()=>{const n={};for(const f of who){const id=P.head('man',f);n[id]=(n[id]||0)+1;}return n;},n=count();
  const heads=P.PIECES.filter(p=>p.layer==='head'&&p.frame.includes('man')&&!p.only),all=heads.reduce((s,p)=>s+(p.often||1),0);
  for(const p of heads){const due=4000*(p.often||1)/all;assert(!p.often&&Math.abs(n[p.id]-due)<due*.35,p.id+' '+n[p.id]+' instead of '+Math.round(due));}
  const before=who.map(f=>P.piece('cloth','man',f));P.PIECES.push({id:'rare-cloak',layer:'cloth',frame:['man'],often:.2});
  const after=who.map(f=>P.piece('cloth','man',f));P.PIECES.pop();
  assert(after.every((id,i)=>id==='rare-cloak'||id===before[i]));
  const share=after.filter(id=>id==='rare-cloak').length/4000;assert(share>.06&&share<.13,String(share));
});

test('any face can have freckles, coloured eyes, battered ears and another neck',()=>{
  for(const h of P.PIECES.filter(p=>p.layer==='head')){
    const plain={head:h.id,who:'f3',skin:'fair'},a=P.make(plain),count=r=>{const b=P.make({...plain,...r});let n=0;for(let i=0;i<a.d.length;i+=4)if(a.d[i]!==b.d[i]||a.d[i+1]!==b.d[i+1]||a.d[i+2]!==b.d[i+2]||a.d[i+3]!==b.d[i+3])n++;return n;};
    for(const [r,low,high] of[[{freckles:true},10,40],[{iris:'blue'},2,20],[{ears:'ears-battered',side:-1},90,320],[{ears:'ears-battered',side:0},200,640],[{neck:2},60,1600],[{neck:-3},60,1600]]){const n=count(r);assert(n>=low&&n<=high,h.id+' '+JSON.stringify(r)+' '+n);}
  }
});

test('the white of the eyes is much lighter than the skin around it, on every face and every skin',()=>{
  const light=p=>p[0]*.3+p[1]*.59+p[2]*.11;
  for(const h of P.PIECES.filter(p=>p.layer==='head'))for(const skin of Object.keys(P.SKIN)){
    const m=P.make({head:h.id,skin}),eye=[];for(let y=51;y<58;y++)for(let x=36;x<50;x++)eye.push(light(pixel(m,x,y)));eye.sort((a,b)=>b-a);
    assert(eye[1]-eye[Math.floor(eye.length*.6)]>24,h.id+' '+skin+' '+Math.round(eye[1]-eye[Math.floor(eye.length*.6)]));
  }
});

test('some hair comes with age, a high bun is never cut off, and hair covers every head',()=>{
  const who=Array.from({length:80},(_,i)=>'f'+i),bald=age=>who.filter(f=>P.piece('hair','man',f,'crop',false,age)==='receding').length;
  assert.equal(bald(22),0);assert(bald(34)>8);
  const top=m=>{for(let y=0;;y++)for(let x=0;x<m.w;x++)if(pixel(m,x,y)[3])return y;};
  assert(top(P.make({head:'woman1',hair:'woman-high-bun',tall:3}))>=1);
  for(const h of P.PIECES.filter(p=>p.layer==='head'&&p.frame.includes('woman'))){
    const m=P.make({head:h.id,cloth:'woman-tunic',hair:'woman-high-bun'}),only=P.make({hair:'woman-high-bun'});
    for(let x=25;x<87;x++)for(let y=0;y<18;y++)assert.equal(pixel(m,x,y)[3],pixel(only,x,y)[3],h.id+' shows beside the hair at '+x+','+y);
  }
});

test('a painted expression is a whole face in the place of the neutral one',()=>{
  const painted=P.PIECES.flatMap(p=>Object.values(p.faces||{}).map(id=>[p,id]));assert(painted.length>=6);
  for(const [p,id] of painted){
    const q=P.PIECES.find(o=>o.id===id),a=P.make({head:p.id,skin:'tan'}),b=P.make({head:q.id,skin:'tan'});assert.equal(q.only,'face');assert.deepEqual(q.frame,p.frame);
    let off=0;for(let i=3;i<a.d.length;i+=4)if(a.d[i]!==b.d[i])off++;assert(off<160,p.id+': the outline moves by '+off); // Hair and cloth have to fit both.
  }
});

test('narrow smiling eyes keep a pupil and two shaded whites across skin tones',()=>{
  for(const [head,left,right,y] of [['man20-soft',43,67,54],['woman21-grin',43,68,53],['man23',43,67,54]]){
    for(const skin of Object.keys(P.SKIN)){
      const face=P.make({head,skin,iris:'blue'});
      for(const x of [left,right]){
        assert.deepEqual(pixel(face,x,y-1).slice(0,3),[22,14,14],head+' pupil');
        for(const side of [-1,1]){
          const [r,g,b]=pixel(face,x+side*2,y);
          assert(g>145&&r-g<35&&g>b,head+' white on '+skin);
          const iris=pixel(face,x+side,y);
          assert(iris[2]>iris[0],head+' iris');
        }
      }
    }
  }
});

test('skin palettes keep the nose bridge distinct from the cheek',()=>{
  for(const skin of Object.keys(P.SKIN)){
    const m=P.make({head:'woman11',skin});
    assert(pixel(m,54,61)[1]>pixel(m,52,61)[1],skin);
    assert(pixel(m,52,61)[1]>pixel(m,57,61)[1],skin);
  }
});

test('each eye has one compact pupil and a lit catchlight even in a squint',()=>{
  const heads=require('../art/portraits/pieces.json').pieces.filter(p=>p.layer==='head');
  for(const {id,iris:[left,right,top,end]} of heads){
    for(const iris of ['dark','blue']){
      const face=P.make({head:id,skin:'pale',iris});
      for(const x of [left,right]){
        const col=Array.from({length:end-top},(_,i)=>pixel(face,x,top+i));
        assert.deepEqual(col[0].slice(0,3),[22,14,14],id+' pupil under upper lid');
        assert.equal(col.filter(([r,g,b])=>r===22&&g===14&&b===14).length,1,id+' pupil');
        const [r,g,b]=pixel(face,x-1,top);
        assert((r+g+b)/3>110,id+' glint');
      }
    }
  }
});

test('cheek light follows the cheekbone across skin palettes',()=>{
  for(const skin of Object.keys(P.SKIN)){
    for(const head of ['man20-soft','woman21-grin','man23']){
      const face=P.make({head,skin});
      const green=(x,y)=>pixel(face,x,y)[1];
      assert(green(70,60)>green(65,60),head+' upper cheek '+skin);
      assert(green(67,62)>green(71,63),head+' lower cheek '+skin);
      assert(green(70,60)<green(37,60),head+' shadow side '+skin);
    }
  }
});

test('lower eyelid shadows taper and the lip seam stays darker than the lower lip',()=>{
  for(const skin of Object.keys(P.SKIN)){
    for(const head of ['woman11','woman13']){
      const m=P.make({head,skin});
      for(const x of [40,70]){
        assert(pixel(m,x,57)[1]<pixel(m,x,59)[1],head+' '+skin);
      }
    }
    for(const [head,y] of [['man20',79],['man20-soft',77],['man23',76]]){
      const m=P.make({head,skin});
      for(let x=51;x<=59;x++){
        assert(pixel(m,x,y)[1]<pixel(m,x,y+1)[1],head+' '+skin+' '+x);
      }
    }
  }
});

test('brow and expression changes do not duplicate or move eye highlights',()=>{
  const heads=require('../art/portraits/pieces.json').pieces.filter(p=>p.layer==='head');
  for(const {id,iris:[left,right,top,end]} of heads){
    const base={head:id,skin:'deep',iris:'dark'},before=P.make(base);
    for(const lift of [-1,1])for(const brow of [-2,2]){
      const after=P.make({...base,lift,brow,thick:1});
      for(const x of [left,right]){
        for(let y=top;y<end;y++)assert.deepEqual(pixel(after,x,y),pixel(before,x,y),id+' pupil/iris');
        assert.deepEqual(pixel(after,x-1,top),pixel(before,x-1,top),id+' highlight');
      }
    }
  }
});
