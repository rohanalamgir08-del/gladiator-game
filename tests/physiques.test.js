const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../engine'),T=require('../development'),V=require('../training-view'),Info=require('../info-view');
const costs={
  athletic:{},lean:{speed:-10,endurance:-10,strength:15},
  muscular:{power:-10,speed:-10,endurance:15},stocky:{strength:-10,power:-10,speed:15},
  massive:{strength:-15,resilience:-10,speed:15,endurance:10}
};
const samples=new Map();
for(let i=0;i<200;i++){
  const f={...E.ROSTER[0],id:'recruit-'+i,xp:500,potential:99,traits:['driven']};
  samples.set(T.physique(f),f);
}
test('physiques persist across saves, aging and all six classes',()=>{
  assert.equal(samples.size,5);
  for(const [id,f] of samples)for(const loadout of Object.keys(E.CLASSES)){
    const copy=JSON.parse(JSON.stringify({...f,loadout,age:40,traits:[],build:null}));
    assert.equal(T.physique(copy),id);
    assert.equal(Info.about('physique:'+id).lines.length,Object.keys(costs[id]).length);
    assert(Info.physique(copy).includes('data-info="physique:'+id+'"'));
  }
});
test('body prices include physique, talent, traits and class, with the existing cap',()=>{
  for(const [id,f] of samples){
    const html=V.render([f],{...V.start(),fighter:f.id,branch:'body'});
    assert(html.includes(T.PHYSIQUES[id].name+' physique'));
    for(const key of Object.keys(E.ATTRS)){
      const next=structuredClone(f);next.attrs[key]=70;
      const change=costs[id][key]||0;
      const net=change-(E.CLASSES[f.loadout].lean.includes(key)?15:0)-(key==='power'?15:0)-(T.talent(f).attribute===key?25:0);
      const price=Math.round(12*(1+Math.max(-50,net)/100));
      assert.equal(T.quote(next,'attribute',key).cost,price,id+' '+key);
      T.train(next,'attribute',key);
      assert.equal(next.xp,500-price);
      assert.equal(next.attrs[key],71);
      assert.equal(next.potential,99);
      if(change)assert(html.includes(E.ATTRS[key]+' '+(change<0?'−':'+')+Math.abs(change)+'%'));
    }
    for(const key of E.trainedBy(f))assert(!T.strengths(f,'skill',key).some(s=>s.label.includes('physique')));
  }
});
test('every class draws five distinct silhouettes without moving joints',()=>{
  const Art=require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../art.js'),'utf8')+';Art',{Development:T,PortraitArt:require('../portrait-art')});
  const {figure,Px}=Art.kit,original=JSON.stringify(Art.POSE);
  for(const loadout of Object.keys(E.CLASSES)){
    const masks=new Set();
    for(const [id,f] of samples){
      assert.equal(Art.look({...f,loadout}).physique,id);
      const kit={...Art.look({...E.ROSTER[0],loadout}),physique:id,wrap:true};
      for(const pose of Object.values(Art.POSE)){
        const p=new Px(160,110);
        figure(p,kit,80,100,1,pose);
        if(pose===Art.POSE.idle)masks.add(p.d.filter((_,i)=>i%4===3).join(''));
      }
    }
    assert.equal(masks.size,5,loadout);
  }
  assert.equal(JSON.stringify(Art.POSE),original);
});
