const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),T=require('../development');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,72]));
const base=c=>E.ROSTER.find(f=>f.loadout===c);
// An even fighter with no foundations known unless a technique is passed in.
const even=(c,id,techniques={},value=64)=>({...base(c),id,name:id,attrs,traits:[],skills:Object.fromEntries(E.treesFor(base(c)).map(k=>[k,value])),techniques:{...Object.fromEntries(E.TECHNIQUES[c].map((t,i)=>[t.id,t.real?[2,2,0][i]:[2,2,1][i]])),...techniques}});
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
test('fighters who have learned everything their class trains stay within 41% and 59%',()=>{
  const keys=Object.keys(E.CLASSES),wins={},total={};
  const master=(c,id)=>even(c,id,Object.fromEntries([...E.TECHNIQUES[c],...E.trainedBy(base(c)).flatMap(k=>E.treeOf(base(c),k)).filter(t=>t.path)].map(t=>[t.id,3])),85);
  for(const a of keys)for(const b of keys)if(a!==b)for(let i=1;i<=300;i++){
    const m=E.run(E.createMatch(master(a,'a'),master(b,'b'),rng(i*97)));
    if(m.winner===null)continue;const w=m.winner?b:a;wins[w]=(wins[w]||0)+1;for(const k of [a,b])total[k]=(total[k]||0)+1;
  }
  const shares=Object.fromEntries(keys.map(k=>[E.CLASSES[k].name,+(wins[k]/total[k]).toFixed(3)]));console.log('Fully trained:',shares);
  for(const [k,share] of Object.entries(shares))assert(share>.41&&share<.59,k+' '+share);
});
// Share of matches won, a draw counting half, against the same opponent with the same dice.
const share=(f,foe,n=1200)=>{let w=0;for(let i=1;i<=n;i++){const m=E.run(E.createMatch(f,foe,rng(i*97)));w+=m.winner===null?.5:m.winner===0?1:0;}return w/n;};
test('Deep Reserves works from 70 stamina down, and wins matches',()=>{
  const deep=E.technique(base('bulwark'),'reserves');let uses=0;
  for(let i=1;i<=60;i++){
    const m=E.run(E.createMatch(even('bulwark','a',{reserves:3}),even('thraex','b'),rng(i)));
    uses+=m.sides[0].stats.triggers.reserves||0;
    m.events.forEach((e,n)=>{if(n&&!e.gains&&e.beats.some(b=>b.type==='edge'&&b.technique==='reserves'))assert(m.events[n-1].meters[0].stamina<75);});
  }
  assert.equal(deep.when,'winded');assert(uses/60>2,'uses per match '+uses/60);
  const gain=share(even('bulwark','a',{reserves:3}),even('thraex','b'))-share(even('bulwark','a'),even('thraex','b'));
  assert(gain>.015,'gain '+gain.toFixed(3));
});
test('a Patient fighter strikes better after waiting, and the match says so',()=>{
  const calm={...even('secutor','a'),traits:['patient']},foe=even('thraex','b');let uses=0;
  for(let i=1;i<=60;i++){
    const m=E.run(E.createMatch(calm,foe,rng(i))),n=m.sides[0].stats.triggers.patient||0;uses+=n;
    // Only an attack that follows a turn on guard or at rest can use it.
    const c=m.sides[0].stats.choices;assert(n<=c.defend+c.regroup);
    assert.equal(m.events.flatMap(e=>e.beats).filter(b=>b.type==='edge'&&b.technique==='patient').length,n?1:0);assert(E.factors(m).length);
  }
  assert(uses/60>2,'uses per match '+uses/60);
  const gain=share(calm,foe)-share(even('secutor','a'),foe);assert(gain>.015,'gain '+gain.toFixed(3));
});
