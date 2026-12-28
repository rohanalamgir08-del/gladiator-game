const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),B=require('../body'),T=require('../development'),C=require('../career'),I=require('../info-view'),V=require('../training-view');
const PEOPLE=Array.from({length:6000},(_,i)=>({id:'f-'+i,birthWeek:i%24+1,loadout:Object.keys(E.CLASSES)[i%6]}));
// Somebody of a class with a certain body.
const born=body=>{const base={...E.ROSTER[0],traits:[],attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,80]))};for(let i=0;;i++){const f={...base,id:'t-'+i};if(B.of(f)===body&&T.talent(f).attribute==='iq')return f;}};
test('every class has every body, and the expected one is only a little more common',()=>{
  for(const k of Object.keys(E.CLASSES)){
    const all=PEOPLE.filter(f=>f.loadout===k),share=b=>all.filter(f=>B.of(f)===b).length/all.length;
    for(const b of Object.keys(B.TYPES))if(b!=='massive')assert(share(b)>.14&&share(b)<.37,k+' '+b+' '+share(b));
    assert(k==='bulwark'?share('massive')>.17&&share('massive')<.27:share('massive')>.07&&share('massive')<.15,k+' massive '+share('massive'));
    if(k!=='bulwark')assert(Object.keys(B.TYPES).every(b=>share(b)<=share(B.USUAL[k])),k);
  }
});
test('a body changes prices by what it says, and never Combat IQ, Dexterity, skills or limits',()=>{
  const plain=born('athletic');
  for(const [k,b] of Object.entries(B.TYPES)){
    const f=born(k);assert(!('iq' in b.price)&&!('dexterity' in b.price));
    for(const a of Object.keys(E.ATTRS))assert.equal(T.percent(f,'attribute',a)-T.percent(plain,'attribute',a),b.price[a]||0,k+' '+a);
    assert(T.strengths(f,'skill','footwork').every(x=>!/body/.test(x.label)));
    assert.deepEqual([T.bodyCap(f),T.skillCap(f),E.overall(f)],[T.bodyCap(plain),T.skillCap(plain),E.overall(plain)]);
  }
  const lean=born('lean');assert(T.cost(lean,'attribute','strength')>T.cost(plain,'attribute','strength'));assert(T.cost(lean,'attribute','speed')<T.cost(plain,'attribute','speed'));
});
test('a body stays the same through a save, and older careers have one',()=>{
  const s=C.fresh(1),was=Object.values(s.fighters).map(f=>[f.id,B.of(f)]),back=C.load({getItem:k=>k===C.SAVE?C.pack(s):null});
  for(const [id,b] of was)assert.equal(B.of(back.fighters[id]),b);
  assert(!('body' in back.fighters.cassian));
});
test('the player can read what a body does',()=>{
  const f=born('massive');
  assert.match(I.nature(f,false),/Body type<\/small>.*Massive/);assert.match(I.box('body:massive'),/Strength costs 15% less XP/);assert.match(I.box('body:massive'),/Endurance costs 10% more XP/);
  assert.match(I.box('body:athletic'),/usual XP/);
  const html=V.render([{...f,xp:500}],{...V.start(),fighter:f.id,tab:'body',node:'attribute:speed'});assert.match(html,/Dearer for/);assert.match(html,/Dearer: Massive body/);
});
test('every class shows five different bodies in the arena, and nobody stands or swings differently',()=>{
  const Art=require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../art.js'),'utf8')+';Art',{Body:B,PortraitArt:require('../portrait-art')});
  const {figure,Px}=Art.kit,poses=JSON.stringify(Art.POSE),people=Object.keys(B.TYPES).map(b=>born(b));
  for(const loadout of Object.keys(E.CLASSES)){
    const seen=new Set();
    for(const f of people){
      assert.equal(Art.look(f).body,B.of(f));
      for(const pose of Object.values(Art.POSE)){
        const p=new Px(160,110);figure(p,{...Art.look({...E.ROSTER[0],loadout}),body:B.of(f),wrap:true},80,100,1,pose);
        if(pose===Art.POSE.idle)seen.add(p.d.filter((_,i)=>i%4===3).join(''));
      }
    }
    assert.equal(seen.size,5,loadout);
  }
  assert.equal(JSON.stringify(Art.POSE),poses);
});
