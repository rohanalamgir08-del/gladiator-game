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
    extra+=m.events.flatMap(e=>e.beats).filter(b=>b.type==='move'&&b.amount).length;
  }assert(extra>100);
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
  const master=(c,id)=>even(c,id,Object.fromEntries(moves(c).map(t=>[t.id,3])),85);
  for(const a of keys)for(const b of keys)if(a!==b)for(let i=1;i<=300;i++){
    const m=E.run(E.createMatch(master(a,'a'),master(b,'b'),rng(i*97)));
    if(m.winner===null)continue;const w=m.winner?b:a;wins[w]=(wins[w]||0)+1;for(const k of [a,b])total[k]=(total[k]||0)+1;
  }
  const shares=Object.fromEntries(keys.map(k=>[E.CLASSES[k].name,+(wins[k]/total[k]).toFixed(3)]));console.log('Fully trained:',shares);
  for(const [k,share] of Object.entries(shares))assert(share>.41&&share<.59,k+' '+share);
});
// Share of matches won, a draw counting half, against the same opponent with the same dice.
const share=(f,foe,n=1200)=>{let w=0;for(let i=1;i<=n;i++){const m=E.run(E.createMatch(f,foe,rng(i*97)));w+=m.winner===null?.5:m.winner===0?1:0;}return w/n;};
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
