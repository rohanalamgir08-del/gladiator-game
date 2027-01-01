const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const People=require('../people'),World=require('../world'),Body=require('../body'),PortraitArt=require('../portrait-art'),data=require('../world-data');
const Art=vm.runInNewContext(fs.readFileSync(require.resolve('../art'),'utf8')+'\nArt',{People,Body,PortraitArt,Expression:{of:()=>({looks:['grin','soft'],smile:1.4,brow:1})}});
const world=()=>({seed:17,fighters:{},nextId:1,week:1,news:[],school:{id:'own'},titles:require('../titles').start(),regions:data.REGIONS.map(({id})=>({id,classes:Object.keys(require('../engine').CLASSES)}))});
test('beginners, trainees and people at the gate are never women, and keep names of their region',()=>{
  const s=world();
  for(let i=0;i<1000;i++){
    const f=World.newcomer(s,{region:s.regions[i%4].id},22,null,'arenaborn'),first=f.name.split(' ')[0];
    assert.equal(f.gender,'male');assert(!People.femaleName(f.name)&&!data.REGIONS[i%4].extraFemale.includes(first),f.name);
    assert(!People.female({...f,name:'Hilda'}));
  }
});
test('women are rare on the market, older, varied in overall and close to their ceiling',()=>{
  const E=require('../engine'),M=require('../economy'),s=world(),n=6000,women=[];
  for(let i=0;i<n;i++){
    const f=World.marketArrival(s,{region:s.regions[i%4].id});
    if(f.gender==='female')women.push(f);
    if(i%100===99)s.fighters={};
  }
  const share=women.length/n,part=test=>women.filter(test).length/women.length;
  assert(share>.035&&share<.055,share);
  for(const f of women){
    const now=E.overall(f);
    assert(f.age>=24&&f.age<=30);assert(now>=57&&now<=89,now);assert(f.potential>=now&&f.potential<=now+(f.age<=26?6:3));
    assert.equal(f.born,f.potential);assert.equal(f.peak,now);assert(f.popularity>=15);assert(!f.kin);
    assert.equal(f.marketOrigin,'foreign');assert.equal(f.background,'abroad');assert(data.OVERSEAS.female.includes(f.name.split(' ')[0]),f.name);
    assert(People.female({...f,name:'Marcus'}));assert.equal(require('../scout-view').marketStory(s,f).label,'New to these arenas');assert.equal(M.wage(f),M.wage({...f,gender:'male'}));
  }
  assert(part(f=>E.overall(f)<75)>.15&&part(f=>E.overall(f)<75)<.35);
  assert(part(f=>E.overall(f)>=85)>.04&&part(f=>E.overall(f)>=85)<.18);
});
test('legacy faces stay in the old pool, new faces can age and moustaches cover no grins',()=>{
  const heads=new Set(),beards=new Set();
  for(let i=1;i<400;i++){
    const f={name:'Hilda',id:'f-'+i,age:36,debut:19,loadout:'bulwark'};
    assert.match(Art.features(f).art.head,/^woman/);
    const a=Art.features({...f,gender:'female'});
    assert(!a.art.beard);heads.add(a.art.head);
    if(['titaness-older','brawler'].includes(a.art.head)){
      assert.equal(a.art.cloth,'tunic-high');assert.equal(a.art.neck,2);assert.equal(a.art.jaw,0);
    }
    if(a.art.head==='titaness-older')assert.equal(Art.features({...f,age:32,gender:'female'}).art.head,'titaness');
    const b=Art.features({...f,gender:'male'});beards.add(b.art.beard);
    if(['full-long','full-short','moustache'].includes(b.art.beard)){
      assert.equal(b.looks.length,0);assert.equal(b.smile,0);assert.equal(b.brow,1);
    }else assert.equal(b.smile,1.4);
  }
  assert(!PortraitArt.PIECES.some(p=>['sentinel','veteran','amazon'].includes(p.id)));
  for(const id of ['titaness-older','brawler'])assert(heads.has(id),id);
  for(const id of ['full-long','full-short','moustache','stubble'])assert(beards.has(id),id);
});

test('heavy portraits keep the reference neck silhouette and a continuous collar',()=>{
  for(const skin of ['fair','pale','tan','olive','bronze','dark','deep']){
    const base={neck:2,cloth:'tunic-high',skin,wool:'ochre'};
    const ref=PortraitArt.make({...base,head:'man21'});
    for(const head of ['titaness','titaness-older','brawler']){
      const {d,w,h}=PortraitArt.make({...base,head});
      for(let y=85;y<h;y++)for(let x=0;x<w;x++){
        const i=4*(w*y+x);
        assert.equal(d[i+3],ref.d[i+3],head+' contour');
        if(y>=100&&Math.abs(x-55)<26)assert.equal(d[i+3],255,head+' collar');
        if(y>=100&&x>=35&&x<=75)assert(Math.abs(d[i]-ref.d[i])<32,head+' neck shading');
      }
    }
  }
});

test('rare women in every class use the arena portrait pool, with a stable birthday transition',()=>{
  const heavy=['titaness','brawler','titaness-older'];
  for(const loadout of Object.keys(require('../engine').CLASSES)){
    const seen=new Set();
    for(let i=1;i<=160;i++){
      const f={id:'f-'+i,gender:'female',name:'Cassia',birthWeek:i%24+1,loadout,age:32};
      const before=Art.features(f).art;
      assert(['titaness','brawler'].includes(before.head));
      f.age++;
      const after=Art.features(f).art;
      for(const face of [before.head,after.head])if(heavy.includes(face))seen.add(face);
      assert.notEqual(before.head,'titaness-older');
      assert.notEqual(after.head,'titaness');
      assert.equal(before.head==='titaness',after.head==='titaness-older');
      if(before.head==='brawler')assert.equal(after.head,'brawler');
      if(after.head==='titaness-older'){
        const later=Art.features({...JSON.parse(JSON.stringify(f)),age:38}).art;
        assert.equal(later.head,'titaness-older');
        for(const key of ['skin','iris','jaw','cloth','neck'])assert.equal(later[key],before[key]);
      }
      for(const age of [32,33])assert(!heavy.includes(Art.features({...f,age,gender:'male'}).art.head));
    }
    assert.deepEqual(seen,new Set(heavy),loadout);
  }
});
