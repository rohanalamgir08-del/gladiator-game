const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),D=require('../techniques');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,72]));
const base=c=>E.ROSTER.find(f=>f.loadout===c);
const even=(c,id,techniques={},value=64)=>({...base(c),id,name:id,attrs,traits:[],skills:Object.fromEntries(E.treesFor(base(c)).map(k=>[k,value])),techniques:{...Object.fromEntries(E.TECHNIQUES[c].map((t,i)=>[t.id,[2,2,0][i]])),...techniques}});
const moves=c=>[...E.MOVES[c].base,...Object.values(E.MOVES[c].trees).flat()];
test('every class trains all its skills with moves of its own, and nothing shares an id with an old technique',()=>{
  const ids=[];
  for(const c of Object.keys(E.CLASSES)){
    assert.deepEqual(Object.keys(E.MOVES[c].trees).sort(),E.treesFor(base(c)).sort(),c);assert.equal(E.MOVES[c].base.length,3);
    assert(moves(c).filter(t=>t.cost>=10).length>=2,c+' has heavy attacks');ids.push(...moves(c).map(t=>t.id));
    // Attacks aside, a fighter can only do one thing of a kind.
    const fx=moves(c).filter(t=>t.fx).map(t=>t.fx);assert.equal(new Set(fx).size,fx.length,c);
  }
  assert.equal(new Set([...ids,...Object.keys(D.FORMER)]).size,ids.length+Object.keys(D.FORMER).length);
});
test('pressure still equals lost condition when answers, storms and wounds land',()=>{
  let extra=0;
  const all=(c,id,without)=>even(c,id,Object.fromEntries(moves(c).filter(t=>t.fx!==without).map(t=>[t.id,3])));
  for(let i=1;i<=100;i++){
    const m=E.run(E.createMatch(all('dimachaerus','a'),all('thraex','b'),rng(i)));
    m.sides.forEach((s,j)=>{assert.equal(s.stats.pressure,100-m.sides[1-j].condition);assert(s.stats.landed<=s.stats.attempts);});
    extra+=m.events.flatMap(e=>e.beats).filter(b=>b.type==='technique'&&b.amount).length;
  }assert(extra>100);
});
test('equal fighters: every class wins between 38% and 62% of decided matches',()=>{
  const keys=Object.keys(E.CLASSES),wins={},total={};
  for(const a of keys)for(const b of keys)if(a!==b)for(let i=1;i<=150;i++){
    const m=E.run(E.createMatch(even(a,'a'+i,{},65),even(b,'b'+i,{},65),rng(i*97)));
    if(m.winner===null)continue;const w=m.winner?b:a;wins[w]=(wins[w]||0)+1;for(const k of [a,b])total[k]=(total[k]||0)+1;
  }
  for(const k of keys){const share=wins[k]/total[k];assert(share>.38&&share<.62,E.CLASSES[k].name+' '+share.toFixed(3));}
});
test('fighters who have learned everything their class trains stay within 38% and 62%',()=>{
  const keys=Object.keys(E.CLASSES),wins={},total={};
  const master=(c,id)=>even(c,id,Object.fromEntries(moves(c).map(t=>[t.id,3])),85);
  for(const a of keys)for(const b of keys)if(a!==b)for(let i=1;i<=300;i++){
    const m=E.run(E.createMatch(master(a,'a'+i),master(b,'b'+i),rng(i*97)));
    if(m.winner===null)continue;const w=m.winner?b:a;wins[w]=(wins[w]||0)+1;for(const k of [a,b])total[k]=(total[k]||0)+1;
  }
  const shares=Object.fromEntries(keys.map(k=>[E.CLASSES[k].name,+(wins[k]/total[k]).toFixed(3)]));console.log('Fully trained:',shares);
  for(const [k,share] of Object.entries(shares))assert(share>.38&&share<.62,k+' '+share);
});
test('a Patient fighter strikes better after waiting',()=>{
  const calm=i=>({...even('secutor','a'+i),traits:['patient']});let landed=[0,0],tried=[0,0];
  for(let i=1;i<=600;i++){const m=E.createMatch(calm(i),even('thraex','b'+i),rng(i));while(!m.done){const was=m.sides[0].waited?1:0,had=m.sides[0].stats.attempts,hit=m.sides[0].stats.landed;E.step(m);tried[was]+=m.sides[0].stats.attempts-had;landed[was]+=m.sides[0].stats.landed-hit;}}
  assert(tried[1]>500);assert(landed[1]/tried[1]>landed[0]/tried[0],landed+' '+tried);
});
