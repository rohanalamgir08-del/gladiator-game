const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const many=(n,fn,taste)=>{for(let i=1;i<=n;i++)fn(E.run(E.createMatch(E.ROSTER[i%8],E.OPPONENTS[(i*3)%20],rng(i*13),taste)));};
const blank={attempts:0,landed:0,significant:0,blocks:0,steps:0,stands:0,counters:0,pressure:0,knockdowns:0};
// A match about to finish its last exchange, with the cards so far given as rounds of [a, b] for all three tastes.
function atTheBell(cards,round){
  const m=E.createMatch(E.ROSTER[0],E.OPPONENTS[0],rng(1));
  while(m.turn<round*E.RULES.roundTurns-1&&!m.done){m.sides.forEach(s=>{s.condition=100;s.unanswered=0;});E.step(m);}
  m.sides.forEach(s=>{s.condition=100;s.unanswered=0;});
  m.rounds=cards.map((c,i)=>({round:i+1,stats:[blank,blank],cards:c,condition:[100,100]}));return m;
}
test('three rounds of ten exchanges; full rounds are scored by three tastes and add up to the match',()=>{
  assert.equal(E.RULES.rounds*E.RULES.roundTurns,E.RULES.maxTurns);assert.equal(E.TASTES.length,3);
  many(500,m=>{
    assert.equal(m.rounds.length,m.round);assert.equal(m.round,Math.ceil(m.turn/E.RULES.roundTurns));
    m.rounds.forEach((r,i)=>{
      const full=m.turn>=(i+1)*E.RULES.roundTurns&&!(i===m.rounds.length-1&&['knockout','spent','umpire'].includes(m.method));
      assert.equal(!!r.cards,full);
      if(r.cards)for(const c of r.cards){assert.equal(Math.max(...c),10);assert(Math.min(...c)>=8);}
    });
    for(const k of ['landed','pressure','blocks','steps','stands','counters','knockdowns','attempts'])for(const i of [0,1])assert.equal(m.rounds.reduce((n,r)=>n+r.stats[i][k],0),m.sides[i].stats[k],k);
    m.events.forEach((e,i)=>{assert.equal(e.round,Math.floor(i/10)+1);assert.equal(e.left,180-(i%10+1)*18);assert.equal(!!e.gains,i>0&&i%10===0);});
  });
});
test('the editor decides alone, asks the crowd when level, and otherwise it is a draw',()=>{
  const seen=new Set();
  E.TASTES.forEach((taste,own)=>many(700,m=>{
    const votes=E.totals(m).map(([a,b])=>Math.sign(a-b)),count=v=>votes.filter(x=>x===v).length;seen.add(m.method);
    if(E.isEarly(m.method)){assert.notEqual(m.winner,null);return;}
    const choice=votes[own]||(count(1)===2?1:count(-1)===2?-1:0),v=E.verdict(m),w=m.winner;
    assert.equal(m.turn,E.RULES.maxTurns);assert.equal(w,choice?choice>0?0:1:null);assert.equal(!!v,w!==null);
    // The reason given is true: in the rounds the winner took, they did more of it.
    if(v)assert.equal(v.why===null,votes[own]===0);
    if(v?.why)assert(m.rounds.filter(r=>r.cards[own][w]>r.cards[own][1-w]).reduce((n,r)=>n+r.stats[w][v.why]-r.stats[1-w][v.why],0)>0);
    assert.equal(m.method==='unanimous',count(1)===3||count(-1)===3);assert.equal(m.method==='split',!!choice&&count(-choice)===2);
  },taste.id));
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
test('a fighter behind with the editor leads more often in the last round than one in front',()=>{
  const lost=[[9,10],[9,10],[9,10]],won=[[10,9],[10,9],[10,9]];
  const strong={attempts:12,landed:9,significant:3,blocks:4,steps:2,stands:1,counters:1,pressure:60,knockdowns:1};
  const share=card=>{let n=0;for(let i=1;i<=500;i++){const m=atTheBell([card],2);m.rng=rng(i);E.step(m);if(m.done||m.round!==2)continue;m.rounds=[card,card].map((cards,j)=>({round:j+1,stats:card[0][0]<card[0][1]?[blank,strong]:[strong,blank],cards}));m.done=false;m.method='';m.sides.forEach(s=>{s.condition=100;s.stamina=80;});const e=E.step(m);assert.equal(e.round,3);if(e.beats.some(b=>b.type==='score'?b.fighter===0:['block','step','firm','counter'].includes(b.type)&&b.fighter===1))n++;}return n;};
  const chasing=share(lost),leading=share(won);console.log('Leads of 500, behind / ahead:',chasing,leading);assert(chasing>leading*1.08);
});
test('matches can end either way: many go to a verdict, many do not, and draws stay rare',()=>{
  let decisions=0,draws=0,n=0;
  for(const a of E.ROSTER)for(const b of E.OPPONENTS){if(Math.abs(E.overall(a)-E.overall(b))>5)continue;for(let i=1;i<=20;i++){const m=E.run(E.createMatch(a,b,rng(i*7)));n++;if(!E.isEarly(m.method))decisions++;if(m.winner===null)draws++;}}
  console.log('Verdicts:',(decisions/n).toFixed(2),'draws:',(draws/n).toFixed(3));assert(decisions/n>.35&&decisions/n<.88);assert(draws/n<.08);
});
test('the report explains each kind of ending, and older results still read',()=>{
  many(300,m=>{
    const text=E.factors(m).join(' '),line=E.ending(E.summary(m));assert(!/undefined|NaN/.test(text+line));
    if(m.method==='umpire')assert(text.includes('umpire')&&/^Stopped by the umpire, round [123] \([0-3]:\d\d\)$/.test(line));
    if(m.method==='yield')assert(/^Yielded after round [12]$/.test(line));
    if(m.method==='unanimous'){assert.equal(line,'Clear verdict');assert.equal(E.ending({method:'unanimous',reason:'Unanimous decision'}),line);}
  });
  assert.equal(E.ending({reason:'Stoppage'}),'Stoppage');assert.equal(E.ending({reason:'Time limit decision'}),'Time limit decision');
});

/* ---- Fight plans ---- */
const peer=E.OPPONENTS.find(o=>Math.abs(E.overall(o)-E.overall(E.ROSTER[0]))<=3);
const withPlan=(plan,seed,a=E.ROSTER[0],b=peer)=>{const m=E.createMatch(a,b,rng(seed));E.setPlan(m,0,plan);return E.run(m);};
// Over many matches: how often somebody led, how close it was fought on average, and how many of their attacks were of a kind.
const look=(plan,a=E.ROSTER[0],b=peer)=>{const o={lead:0,led:0,near:0,n:0,cuts:0,hits:0,all:0};
  for(let i=1;i<=150;i++){const m=withPlan(plan,i*7,a,b),[x,y]=m.sides;o.lead+=x.stats.attempts;o.led+=x.stats.attempts+y.stats.attempts;for(const e of m.events){o.near+=e.dist;o.n++;}
    for(const [id,u] of Object.entries(x.stats.techniques)){const k=E.Styles.ATTACKS[id];if(k){o.all+=u.attempts;if(k.type==='smash')o.hits+=u.attempts;}}}
  return {lead:o.lead/o.led,near:o.near/o.n,smash:o.hits/o.all};};
test('orders change what a fighter does; no plan means nothing changes',()=>{
  const own=look({}),press=look({tempo:'press'}),wait=look({tempo:'wait'}),far=look({distance:'far'}),close=look({distance:'close'}),smash=look({aim:'smash'});
  assert(press.lead>own.lead+.04&&own.lead>wait.lead+.04,JSON.stringify([press,own,wait]));assert(close.near>far.near+.25);assert(smash.smash>own.smash+.1);
  for(let i=1;i<=20;i++)assert.deepEqual(withPlan(null,i).events,withPlan({tempo:'own',distance:'own',aim:'own'},i).events);
});
test('clever fighters keep closer to an order',()=>{
  const f=E.ROSTER[0],iq=n=>E.prepared({...f,id:'q'+n,attrs:{...f.attrs,iq:n}}).heeds;assert(iq(90)>iq(40));assert(E.prepared({...f,id:'x',traits:['impulsive']}).heeds<E.prepared({...f,id:'x',traits:[]}).heeds);
});
test('a plan can change in a break, and each round remembers the one it was fought with',()=>{
  for(let i=1;i<40;i++){
    const m=E.createMatch(E.ROSTER[0],peer,rng(i));E.setPlan(m,0,{tempo:'wait'});while(!m.done&&m.turn<10)E.step(m);
    if(m.done)continue;E.setPlan(m,0,{tempo:'press'});E.run(m);assert.equal(m.rounds[0].plans[0].tempo,'wait');assert.equal(m.rounds[1].plans[0].tempo,'press');assert.equal(m.rounds[1].plans[1],null);return;
  }assert.fail('no match reached a break');
});
test('stored plans are cleaned: unknown orders are dropped, and the old paces become orders',()=>{
  assert.deepEqual(E.cleanPlan({tempo:'constructor',distance:'far',aim:7,nope:1}),{tempo:'own',distance:'far',aim:'own'});
  assert.equal(E.cleanPlan({pace:'pressing',custom:{}}).tempo,'press');assert.equal(E.cleanPlan({pace:'guarded'}).tempo,'wait');
  for(const x of [null,undefined,{},{pace:null,custom:null},{pace:'own'}])assert(!E.hasPlan(E.cleanPlan(x)));
});
test('no order is best for everybody',()=>{
  const classes=Object.keys(E.CLASSES),share={},f=(c,id)=>({...E.ROSTER.find(x=>x.loadout===c),id,attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,68])),skills:Object.fromEntries(E.treesFor({loadout:c}).map(k=>[k,68])),traits:[]});
  for(const [k,o] of Object.entries(E.ORDERS))for(const v of Object.keys(o.choices)){if(v==='own')continue;
    let won=0,n=0;for(const a of classes)for(const b of classes)for(let i=1;i<=30;i++){const m=withPlan({[k]:v},i*31+n,f(a,'a'+i),f(b,'b'+i));n++;won+=m.winner===0?1:m.winner===null?.5:0;}
    share[k+' '+v]=+(won/n).toFixed(3);
  }console.log('Wins with one order for everybody:',share);
  for(const v of Object.values(share))assert(v>.3&&v<.56);for(const k of ['press','wait'])assert(share['tempo '+k]>.42,k);
});
