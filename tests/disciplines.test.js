const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),T=require('../development');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,72]));
const base=c=>E.ROSTER.find(f=>f.loadout===c);
// An even fighter with no foundations known unless a technique is passed in.
const even=(c,id,techniques={},value=64)=>({...base(c),id,name:id,attrs,traits:[],skills:Object.fromEntries(E.treesFor(base(c)).map(k=>[k,value])),techniques:{...Object.fromEntries(E.TECHNIQUES[c].map((t,i)=>[t.id,[2,2,1][i]])),...techniques}});
const all=Object.values(E.DISCIPLINE_TREES).flat();
test('every discipline has a free foundation, two techniques and a deeper one, with unique ids',()=>{
  assert.deepEqual(Object.keys(E.DISCIPLINE_TREES).sort(),Object.keys(E.DISCIPLINES).sort());
  const ids=[...all,...Object.values(E.TECHNIQUES).flat()].map(t=>t.id);assert.equal(new Set(ids).size,ids.length);
  for(const [root,left,right,deep,...more] of Object.values(E.DISCIPLINE_TREES)){assert(root.foundation);assert(left.path&&right.path);assert.equal(left.excludes,right.id);assert.equal(right.excludes,left.id);
    assert(deep.deep&&deep.path&&!deep.excludes&&!more.length);assert(deep.after.length&&deep.after.every(id=>[left.id,right.id].includes(id)));}
});
test('foundations grow with the skill and never cost XP; stages from older saves stay',()=>{
  const [root]=E.DISCIPLINE_TREES.sword,at=(sword,techniques={})=>E.level({...even('bulwark','a',techniques),skills:{sword}},root);
  assert.deepEqual([64,65,74,75,84,85].map(n=>at(n)),[0,1,1,2,2,3]);assert.equal(at(66,{cleanline:3}),3);
  assert(T.quote(even('bulwark','a',{},80),'technique',root.id).error);
});
test('every discipline technique comes into play for a class that can learn it',()=>{
  for(const t of all){
    const c=Object.keys(E.CLASSES).find(k=>E.treesFor(base(k)).includes(t.skill)),e=Object.keys(t.effects);
    let changed=false,used=0;
    for(let i=1;i<=40;i++){
      const [a,b]=[{},{[t.id]:3}].map(k=>({...(t.deep?{[t.after[0]]:3}:{}),...k})).map(k=>E.run(E.createMatch(even(c,'a',k),even('bulwark','b'),rng(i))));
      if(JSON.stringify(a.events)!==JSON.stringify(b.events))changed=true;used+=b.sides[0].stats.triggers[t.id]||0;
    }
    assert(changed,t.id+' has no effect');if(t.when||e.some(k=>['counter','riposte','followup','snare','blockdrain','missdrain','batter'].includes(k)))assert(used>0,t.id+' is never reported');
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
test('fighters who have learned everything their class trains stay within 38% and 62%',()=>{
  const keys=Object.keys(E.CLASSES),wins={},total={};
  const master=(c,id)=>even(c,id,Object.fromEntries([...E.TECHNIQUES[c],...E.trainedBy(base(c)).flatMap(k=>E.DISCIPLINE_TREES[k]).filter(t=>t.path)].map(t=>[t.id,3])),85);
  for(const a of keys)for(const b of keys)if(a!==b)for(let i=1;i<=100;i++){
    const m=E.run(E.createMatch(master(a,'a'),master(b,'b'),rng(i*97)));
    if(m.winner===null)continue;const w=m.winner?b:a;wins[w]=(wins[w]||0)+1;for(const k of [a,b])total[k]=(total[k]||0)+1;
  }
  const shares=Object.fromEntries(keys.map(k=>[E.CLASSES[k].name,+(wins[k]/total[k]).toFixed(3)]));console.log('Fully trained:',shares);
  for(const [k,share] of Object.entries(shares))assert(share>.38&&share<.62,k+' '+share);
});
