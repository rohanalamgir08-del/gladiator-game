const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const many=(n,fn)=>{for(let i=1;i<=n;i++)fn(E.run(E.createMatch(E.ROSTER[i%8],E.OPPONENTS[(i*3)%20],rng(i*13))));};
const blank={attempts:0,landed:0,blocks:0,pressure:0,initiative:0,knockdowns:0};
// A match about to finish its last exchange, with the cards so far given as rounds of [a, b] for all three judges.
function atTheBell(cards,round){
  const m=E.createMatch(E.ROSTER[0],E.OPPONENTS[0],rng(1));
  while(m.turn<round*E.RULES.roundTurns-1&&!m.done){m.sides.forEach(s=>{s.condition=100;s.unanswered=0;});E.step(m);}
  m.sides.forEach(s=>{s.condition=100;s.unanswered=0;});
  m.rounds=cards.map((c,i)=>({round:i+1,stats:[blank,blank],cards:c,condition:[100,100]}));return m;
}
test('three rounds of ten exchanges; full rounds are scored by three judges and add up to the match',()=>{
  assert.equal(E.RULES.rounds*E.RULES.roundTurns,E.RULES.maxTurns);assert.equal(E.JUDGES.length,3);
  many(500,m=>{
    assert.equal(m.rounds.length,m.round);assert.equal(m.round,Math.ceil(m.turn/E.RULES.roundTurns));
    m.rounds.forEach((r,i)=>{
      const full=m.turn>=(i+1)*E.RULES.roundTurns&&!(i===m.rounds.length-1&&['knockout','spent','umpire'].includes(m.method));
      assert.equal(!!r.cards,full);
      if(r.cards)for(const c of r.cards){assert.equal(Math.max(...c),10);assert(Math.min(...c)>=8);}
    });
    for(const k of ['landed','pressure','blocks','initiative','knockdowns','attempts'])for(const i of [0,1])assert.equal(m.rounds.reduce((n,r)=>n+r.stats[i][k],0),m.sides[i].stats[k],k);
    m.events.forEach((e,i)=>{assert.equal(e.round,Math.floor(i/10)+1);assert.equal(e.left,180-(i%10+1)*18);assert.equal(!!e.gains,i>0&&i%10===0);});
  });
});
test('the winner on the cards is the one two judges chose; otherwise it is a draw',()=>{
  const seen=new Set();
  many(1500,m=>{
    const votes=E.totals(m).map(([a,b])=>Math.sign(a-b)),count=v=>votes.filter(x=>x===v).length;seen.add(m.method);
    if(E.isEarly(m.method)){assert.notEqual(m.winner,null);return;}
    assert.equal(m.turn,E.RULES.maxTurns);assert.equal(m.winner,count(1)>=2?0:count(-1)>=2?1:null);
    assert.equal(m.method==='unanimous',count(1)===3||count(-1)===3);if(m.method==='split'){assert.equal(count(1)*count(-1),2);}
  });
  for(const k of ['knockout','spent','umpire','yield','unanimous','majority','split'])assert(seen.has(k),k);
});
test('early finishes: a knockout, no condition left, the umpire, or a yield at a break',()=>{
  many(1500,m=>{
    if(!E.isEarly(m.method))return;const l=m.sides[1-m.winner];
    if(m.method==='spent')assert.equal(l.condition,0);
    if(m.method==='umpire')assert(l.condition>0&&l.condition<=15&&l.unanswered>=3);
    if(m.method==='knockout')assert(l.condition>0&&m.events.at(-1).beats.some(b=>b.type==='knockdown'&&b.fighter===m.winner));
    if(m.method==='yield'){assert.equal(m.turn%E.RULES.roundTurns,0);assert(m.turn<E.RULES.maxTurns&&l.condition<=25);}
  });
});
test('a break gives back stamina but never condition, more of it with endurance',()=>{
  const gain=endurance=>{
    const a={...E.ROSTER[0],attrs:{...E.ROSTER[0].attrs,endurance}},m=E.createMatch(a,E.OPPONENTS[0],rng(3));
    for(let i=0;i<10;i++){m.sides.forEach(s=>{s.condition=100;s.unanswered=0;});E.step(m);}
    m.sides[0].stamina=20;const before=m.sides.map(s=>s.condition),e=E.step(m);
    e.meters.forEach((x,i)=>assert(x.condition<=before[i]));return e.gains[0];
  };
  assert(gain(90)>gain(40));assert(gain(40)>0);
});
test('a fighter behind on the cards takes more risks in the last round than one in front',()=>{
  const lost=[[9,10],[9,10],[9,10]],won=[[10,9],[10,9],[10,9]],bold=E.TECHNIQUES[E.ROSTER[0].loadout][1].id;
  const share=card=>{let n=0;for(let i=1;i<=400;i++){const m=atTheBell([card,card],2);m.rng=rng(i);E.step(m);m.rounds=[card,card].map((cards,j)=>({round:j+1,stats:[blank,blank],cards}));m.done=false;m.method='';m.sides.forEach(s=>{s.condition=100;s.stamina=80;});if(E.step(m).actions[0]===bold)n++;}return n;};
  const chasing=share(lost),leading=share(won);console.log('Bold choices of 400, behind / ahead:',chasing,leading);assert(chasing>leading*1.3);
});
test('matches can end either way: many reach the judges, many do not, and draws stay rare',()=>{
  let decisions=0,draws=0,n=0;
  for(const a of E.ROSTER)for(const b of E.OPPONENTS){if(Math.abs(E.overall(a)-E.overall(b))>5)continue;for(let i=1;i<=20;i++){const m=E.run(E.createMatch(a,b,rng(i*7)));n++;if(!E.isEarly(m.method))decisions++;if(m.winner===null)draws++;}}
  console.log('Judges’ decisions:',(decisions/n).toFixed(2),'draws:',(draws/n).toFixed(3));assert(decisions/n>.35&&decisions/n<.88);assert(draws/n<.08);
});
test('the report explains each kind of ending, and older results still read',()=>{
  many(300,m=>{
    const text=E.factors(m).join(' '),line=E.ending(E.summary(m));assert(!/undefined|NaN/.test(text+line));
    if(m.method==='umpire')assert(text.includes('umpire')&&/^Umpire stoppage, round [123] \([0-3]:\d\d\)$/.test(line));
    if(m.method==='yield')assert(/^Yielded after round [12]$/.test(line));
    if(m.method==='unanimous')assert.equal(line,'Unanimous decision');
  });
  assert.equal(E.ending({reason:'Stoppage'}),'Stoppage');assert.equal(E.ending({reason:'Time limit decision'}),'Time limit decision');
});
