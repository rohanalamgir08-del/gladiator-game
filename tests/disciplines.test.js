const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),C=require('../career'),T=require('../skill-tree');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,72]));
const base=c=>E.ROSTER.find(f=>f.loadout===c);
// An even fighter with no foundations known unless a technique is passed in.
const even=(c,id,techniques={},value=64)=>({...base(c),id,name:id,attrs,traits:[],skills:Object.fromEntries(E.treesFor(base(c)).map(k=>[k,value])),techniques:{...Object.fromEntries(E.TECHNIQUES[c].map((t,i)=>[t.id,[2,2,1][i]])),...techniques}});
const all=Object.values(E.DISCIPLINE_TREES).flat();
test('every discipline has a foundation and two exclusive paths, with unique ids',()=>{
  assert.deepEqual(Object.keys(E.DISCIPLINE_TREES).sort(),Object.keys(E.DISCIPLINES).sort());
  const ids=[...all,...Object.values(E.TECHNIQUES).flat()].map(t=>t.id);assert.equal(new Set(ids).size,ids.length);
  for(const [root,left,right] of Object.values(E.DISCIPLINE_TREES)){
    assert(root.foundation);assert.equal(left.excludes,right.id);assert.equal(right.excludes,left.id);assert.equal(left.requires,root.id);assert.equal(right.requires,root.id);
  }
});
test('foundations come free with proficiency; paths need practice, proficiency and close each other',()=>{
  const s=C.fresh(),id='cassian',[root,left,right]=E.DISCIPLINE_TREES.sword,f=()=>C.fighter(s,id);
  const give=n=>{if(s.fighters?.[id])s.fighters[id].points=n;else s.training[id]=n;};give(60);
  assert.equal(E.level({...f(),skills:{...f().skills,sword:64}},root),0);assert.equal(E.level({...f(),skills:{...f().skills,sword:65}},root),1);
  assert(!E.nextTechnique(f(),left).allowed);C.train(s,id,'technique',root.id);assert.equal(E.level(f(),root),2);
  while(f().skills.sword<70){assert(!E.nextTechnique(f(),left).allowed);C.train(s,id,'skill','sword');}
  C.train(s,id,'technique',left.id);assert.equal(E.level(f(),left),1);
  assert(E.nextTechnique(f(),right).closed);assert.throws(()=>C.train(s,id,'technique',right.id),/locked/);
  assert.throws(()=>C.train(s,id,'technique','tangle'),/locked/);// another class's discipline
  C.train(s,id,'technique',left.id);C.train(s,id,'technique',left.id);assert.equal(E.level(f(),left),3);assert(!E.nextTechnique(f(),left).allowed);
});
test('every discipline technique comes into play for a class that can learn it',()=>{
  for(const t of all){
    const c=Object.keys(E.CLASSES).find(k=>E.treesFor(base(k)).includes(t.skill)),e=Object.keys(t.effects);
    let changed=false,used=0;
    for(let i=1;i<=40;i++){
      const [a,b]=[{},{[t.id]:3}].map(k=>E.run(E.createMatch(even(c,'a',k),even('bulwark','b'),rng(i))));
      if(JSON.stringify(a.events)!==JSON.stringify(b.events))changed=true;used+=b.sides[0].stats.triggers[t.id]||0;
    }
    assert(changed,t.id+' has no effect');if(t.when||e.some(k=>['counter','followup','snare','blockdrain'].includes(k)))assert(used>0,t.id+' is never reported');
  }
});
test('pressure still equals lost condition when counters and follow-ups land',()=>{
  let extra=0;
  for(let i=1;i<=150;i++){
    const m=E.run(E.createMatch(even('dimachaerus','a',{pairedrhythm:3,crossed:3,answering:3}),even('thraex','b',{rolling:3,answering:3}),rng(i)));
    m.sides.forEach((s,j)=>{assert.equal(s.stats.pressure,100-m.sides[1-j].condition);assert(s.stats.landed<=s.stats.attempts);});
    extra+=m.events.flatMap(e=>e.beats).filter(b=>['counter','followup'].includes(b.type)).length;
  }assert(extra>50);
});
test('equal fighters: every class wins between 42% and 58% of decided matches',()=>{
  const keys=Object.keys(E.CLASSES),wins={},total={};
  for(const a of keys)for(const b of keys)if(a!==b)for(let i=1;i<=150;i++){
    const m=E.run(E.createMatch(even(a,'a',{},65),even(b,'b',{},65),rng(i*97)));
    if(m.winner===null)continue;const w=m.winner?b:a;wins[w]=(wins[w]||0)+1;for(const k of [a,b])total[k]=(total[k]||0)+1;
  }
  for(const k of keys){const share=wins[k]/total[k];assert(share>.42&&share<.58,E.CLASSES[k].name+' '+share.toFixed(3));}
});
test('each tree tab shows its techniques, its choice and a confirmation before closing a path',()=>{
  const f={...even('vanguard','a',{casting:2},75)};
  for(const k of E.treesFor(f)){const html=T.render(f,20,{tab:k});for(const t of E.DISCIPLINE_TREES[k]){assert.equal(html.split('data-key="'+t.id+'"').length,2);assert(html.includes(t.name));}}
  const button=(html,id)=>html.match(new RegExp('<button[^>]*data-key="'+id+'"[^>]*>[^<]*'))[0];
  assert.match(button(T.render(f,20,{tab:'net'}),'tangle'),/data-choose >Choose path · 2 pts/);
  const sure=T.render(f,20,{tab:'net',confirming:'tangle'});assert.match(button(sure,'tangle'),/Confirm · 2 pts/);assert(!button(sure,'tangle').includes('data-choose'));assert(sure.includes('closes Haul In for good'));
  assert.match(button(T.render({...f,techniques:{...f.techniques,tangle:1}},20,{tab:'net'}),'haulin'),/disabled>Path closed/);
  assert(T.render(f,20,{tab:'armor'}).includes('signature techniques'));// not this class's discipline
});
