const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../engine.js');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
test('all matchups finish, meters remain valid, and events match outcomes',()=>{
  for(const a of E.ROSTER)for(const b of E.OPPONENTS)for(let i=1;i<=100;i++){
    const m=E.createMatch(a,b,rng(i));
    E.run(m);assert(m.done);assert(m.turn<=E.RULES.maxTurns);
    assert.equal(m.events.length,m.turn);assert([0,1,null].includes(m.winner));
    for(const e of m.events)for(const s of e.meters)for(const v of Object.values(s))assert(v>=0&&v<=100);
    for(const s of m.sides){assert(s.stats.landed<=s.stats.attempts);assert(s.stats.blocks>=0);}
    assert.equal(m.sides[0].stats.pressure,100-m.sides[1].condition);
    assert.equal(m.sides[1].stats.pressure,100-m.sides[0].condition);
    assert.equal(E.step(m),null);
  }
});
test('equipment matters with identical attributes over 500 trials',()=>{
  const template={...E.ROSTER[0],attrs:{power:70,skill:70,agility:70,guard:70,endurance:70}};
  const a={...template,id:'a',loadout:'bulwark'}, b={...template,id:'b',loadout:'vanguard'};
  const sum=[{blocks:0,stamina:0,landed:0},{blocks:0,stamina:0,landed:0}];let wins=[0,0],draws=0;
  for(let i=1;i<=500;i++){
    const m=E.run(E.createMatch(a,b,rng(i)));
    m.sides.forEach((s,j)=>{sum[j].blocks+=s.stats.blocks;sum[j].stamina+=s.stamina;sum[j].landed+=s.stats.landed;});
    if(m.winner===null)draws++;else wins[m.winner]++;
  }
  console.log('Same attributes, 500 trials:',{sum,wins,draws});
  assert(sum[0].blocks>sum[1].blocks);assert(sum[1].stamina>sum[0].stamina);
  assert(wins[0]>0&&wins[1]>0);
});
test('attributes matter but overall is not a direct result',()=>{
  const low={...E.ROSTER[0],id:'low',attrs:{power:35,skill:35,agility:35,guard:35,endurance:35}};
  const high={...low,id:'high',attrs:{power:85,skill:85,agility:85,guard:85,endurance:85}};
  let highWins=0;
  for(let i=1;i<=200;i++)if(E.run(E.createMatch(high,low,rng(i))).winner===0)highWins++;
  assert(highWins>150);assert.equal(E.overall(high),85);
  const a={...E.ROSTER[0],overall:1},b=E.OPPONENTS[0];
  const baseline=E.run(E.createMatch(a,b,rng(90)));
  const changed=E.run(E.createMatch({...a,overall:99},b,rng(90)));
  assert.deepEqual(baseline.events,changed.events);
});
