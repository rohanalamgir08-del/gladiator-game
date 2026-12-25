const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const many=(n,fn,taste)=>{for(let i=1;i<=n;i++)fn(E.run(E.createMatch(E.ROSTER[i%8],E.OPPONENTS[(i*3)%20],rng(i*13),taste)));};
const blank={attempts:0,landed:0,blocks:0,pressure:0,initiative:0,knockdowns:0};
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
    for(const k of ['landed','pressure','blocks','initiative','knockdowns','attempts'])for(const i of [0,1])assert.equal(m.rounds.reduce((n,r)=>n+r.stats[i][k],0),m.sides[i].stats[k],k);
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
test('a fighter behind with the editor takes more risks in the last round than one in front',()=>{
  const lost=[[9,10],[9,10],[9,10]],won=[[10,9],[10,9],[10,9]],heavy=id=>id==='swing'||E.technique(E.ROSTER[0],id)?.cost>=10;
  const share=card=>{let n=0;for(let i=1;i<=400;i++){const m=atTheBell([card,card],2);m.rng=rng(i);E.step(m);m.rounds=[card,card].map((cards,j)=>({round:j+1,stats:[blank,blank],cards}));m.done=false;m.method='';m.sides.forEach(s=>{s.condition=100;s.stamina=80;});if(heavy(E.step(m).actions[0]))n++;}return n;};
  const chasing=share(lost),leading=share(won);console.log('Bold choices of 400, behind / ahead:',chasing,leading);assert(chasing>leading*1.3);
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
const mix=plan=>{const t={quick:0,heavy:0,defend:0,regroup:0};for(let i=1;i<=150;i++)for(const [k,v] of Object.entries(withPlan(plan,i*7).sides[0].stats.choices))t[k]+=v;const sum=Object.values(t).reduce((a,b)=>a+b,0);for(const k in t)t[k]/=sum;return t;};
test('pace changes what a fighter does; no plan means nothing changes',()=>{
  const [own,guarded,pressing,allout]=['own','guarded','pressing','allout'].map(pace=>mix({pace}));
  assert(guarded.defend>own.defend&&own.defend>pressing.defend&&pressing.defend>allout.defend);assert(allout.heavy>pressing.heavy&&pressing.heavy>guarded.heavy);
  for(let i=1;i<=20;i++){const a=withPlan(null,i),b=withPlan({pace:'own',custom:{}},i);assert.deepEqual(a.events,b.events);assert.equal(a.sides[0].stats.planned,0);}
});
test('orders apply in their situation only, and clever fighters keep to them more often',()=>{
  const m=withPlan({custom:{usual:{quick:0,heavy:0,defend:100,regroup:0}}},5);
  const {choices,followed,planned}=m.sides[0].stats;assert(planned>0&&followed<=planned);assert(choices.defend>=followed);
  const tired={custom:{tired:{quick:0,heavy:0,defend:0,regroup:100}}};let seen=0;
  for(let i=1;i<=60;i++){const m=E.createMatch(E.ROSTER[0],peer,rng(i)),s=m.sides[0];E.setPlan(m,0,tired);while(!m.done){const applies=s.condition>35&&s.stamina<40&&m.turn%10!==0,on=m.turn%10!==0,was=s.stats.planned;E.step(m);if(on)assert.equal(s.stats.planned>was,applies);if(applies)seen++;}}
  assert(seen>0);
  const f=E.ROSTER[0],iq=n=>E.discipline({...f,attrs:{...f.attrs,iq:n}});assert(iq(90)>iq(40));assert(E.discipline({...f,traits:['impulsive']})<E.discipline({...f,traits:[]}));
});
test('a plan can change in a break, and each round remembers the one it was fought with',()=>{
  for(let i=1;i<40;i++){
    const m=E.createMatch(E.ROSTER[0],peer,rng(i));E.setPlan(m,0,{pace:'guarded'});while(!m.done&&m.turn<10)E.step(m);
    if(m.done)continue;E.setPlan(m,0,{pace:'allout'});E.run(m);assert.equal(m.rounds[0].plans[0].pace,'guarded');assert.equal(m.rounds[1].plans[0].pace,'allout');assert.equal(m.rounds[1].plans[1],null);
    assert(E.factors(m).some(x=>x.includes('kept to the plan in '+m.sides[0].stats.followed+' of '+m.turn)));return;
  }assert.fail('no match reached a break');
});
test('stored plans are cleaned: unknown paces, bad numbers and empty orders are dropped',()=>{
  assert.deepEqual(E.cleanPlan({pace:'constructor',custom:{tired:{quick:0,heavy:0},hurt:{quick:'9',defend:400,heavy:-5},nope:{quick:5}}}),{pace:'own',custom:{hurt:{quick:0,heavy:0,defend:100,regroup:0}}});
  for(const x of [null,undefined,{},{pace:null,custom:null}])assert(!E.hasPlan(E.cleanPlan(x)));
});
test('no pace, and no single move repeated, is clearly best for equal fighters',()=>{
  const only=q=>({custom:Object.fromEntries(Object.keys(E.SITUATIONS).map(k=>[k,{quick:0,heavy:0,defend:0,regroup:0,[q]:100}]))}),classes=Object.keys(E.CLASSES),share={};
  const f=(c,id)=>({...E.ROSTER.find(x=>x.loadout===c),id,attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,68])),skills:Object.fromEntries(E.treesFor({loadout:c}).map(k=>[k,68])),traits:[]});
  for(const [name,plan] of Object.entries({guarded:{pace:'guarded'},pressing:{pace:'pressing'},allout:{pace:'allout'},quickOnly:only('quick'),heavyOnly:only('heavy')})){
    let won=0,n=0;for(const a of classes)for(const b of classes)for(let i=1;i<=40;i++){const m=withPlan(plan,i*31+n,f(a,'a'),f(b,'b'));n++;won+=m.winner===0?1:m.winner===null?.5:0;}
    share[name]=+(won/n).toFixed(3);
  }console.log('Wins against a fighter on own judgement:',share);
  for(const v of Object.values(share))assert(v<.56);for(const k of ['guarded','pressing','allout'])assert(share[k]>.38,k);
});
