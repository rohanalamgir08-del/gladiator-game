const test=require('node:test'),assert=require('node:assert');
const C=require('../career.js'),G=require('../gamble.js'),R=require('../renown.js'),E=require('../engine.js'),W=require('../world.js'),M=require('../economy.js'),Mood=require('../morale.js');
const world=C.pack(C.fresh(5));
const fresh=()=>C.open(world);
// A world in which somebody of this kind has just knocked.
function knocked(kind,{truth=0}={}){
  const s=fresh();s.week+=12;s.gamble=G.start();G.knock(s,cal(),kind);
  assert.equal(s.gamble.now?.kind,kind);s.gamble.now.truth=truth;s.dilemmas.now={kind:'gamble',week:s.week};return s;
}
const cal=()=>({full:()=>false,playing:()=>false,join:C.join,tidy(){},eligibility:C.eligibility,book:C.book});
const star=s=>s.fighters[s.gamble.now.id];
const pick=(s,label)=>{const d=C.dilemma(s),i=d.options.findIndex(o=>o.label.startsWith(label));assert.ok(i>=0,label+' in '+d.options.map(o=>o.label));return C.decide(s,i);};
const later=(s,weeks)=>{s.week+=weeks;s.dilemmas.now={kind:'gamble',week:s.week};};
const read=s=>{s.gamble.now.step='ledger';later(s,0);};
function accused(truth,open='Open the gate'){
  const s=knocked('secret',{truth});pick(s,open);later(s,2);return s;
}
test('A disgraced fighter is really from the world, comes cheap and arrives in a slump',()=>{
  const s=knocked('secret'),f=star(s),foe=s.gamble.now.foe,usual=M.wage(f);
  assert.ok(f.recent.some(r=>r[1]===foe&&r[2]==='loss'));assert.equal(f.schoolId,null);assert.equal(R.of(f),'hated');
  pick(s,'Open the gate');
  assert.equal(f.schoolId,s.school.id);assert.equal(f.turn[0],'slump');assert.ok(f.contract.wage<=Math.ceil(usual*.5));
});
test('Turned away, they do not stay on the market for the player to pick up',()=>{
  const s=knocked('secret'),f=star(s);pick(s,'Leave it shut');
  assert.notEqual(f.schoolId,s.school.id);assert.equal(s.gamble.now,null);assert.equal(s.gamble.last,s.week);
});
test('The truth is hidden until the ledger is read, and decides what follows',()=>{
  for(const truth of [0,1]){
    const s=accused(truth),f=star(s);assert.doesNotMatch(JSON.stringify(C.dilemma(s)),/truth/);
    pick(s,'Ask alone');read(s);pick(s,'Buy it and read');
    assert.equal(f.tale,truth?'villain':'beloved');assert.equal(f.schoolId,s.school.id);
  }
});
test('Reading out a guilty name drives away somebody who never trusted you',()=>{
  const s=accused(1,'Open it, on trial'),f=star(s);pick(s,'Ask in front');read(s);pick(s,'Buy it and read');
  assert.equal(f.schoolId,null);assert.equal(s.gamble.now.end,'left');s.dilemmas.now={kind:'gamble',week:s.week};
  pick(s,'Close');assert.equal(s.gamble.now,null);assert.equal(C.dilemma(s),null);
});
test('Burning the ledger keeps the secret for good',()=>{
  const s=accused(1),f=star(s);pick(s,'Do not ask');read(s);pick(s,'Buy it and burn');
  assert.equal(f.tale,'mystery');assert.equal(f.life.at(-1)[1],'burned');
});
test('A small school gains more than a great one, and only from a win',()=>{
  const gains=place=>{const s=accused(0),f=star(s),x=s.gamble.now;Object.assign(x,{step:'bout',bout:'b'});
    for(const g of C.roster(s))g.rating=place==='top'?3000:200;s.school.reputation=40;
    G.afterMatch(s,{id:'b'},f,s.fighters[x.foe],'win',false);return [s.school.reputation-40,x.up.ids.length,s];};
  const [much,two,s]=gains('last'),[little,none]=gains('top');
  assert.ok(much>little+5);assert.equal(two,2);assert.equal(none,0);
  assert.match(C.dilemma({...s,dilemmas:{now:{kind:'gamble'}}}).text,/young, gifted/);
  const l=accused(0),x=l.gamble.now;Object.assign(x,{step:'bout',bout:'b'});const before=l.school.reputation;
  G.afterMatch(l,{id:'b'},star(l),l.fighters[x.foe],'loss',false);assert.equal(x.end,'lost');assert.equal(l.school.reputation,before);
});
test('Every demand of a diva can be answered, and says what it does',()=>{
  for(const ask of [...Object.keys(G.ASKS),'choose']){
    const s=knocked('diva');pick(s,'Sign them for 1');
    for(let i=0;i<2;i++){
      const t=C.open(C.pack(s)),x=t.gamble.now,g=C.roster(t).find(f=>f.id!==x.id);Object.assign(x,{ask,mate:g.id,day:1});t.dilemmas.now={kind:'gamble',week:t.week};
      const d=C.dilemma(t);assert.ok(d.options.every(o=>o.effect.length>5));C.decide(t,i);
      if(!x.end){assert.ok(x.asked.includes(ask));assert.ok(x.next>t.week);}
    }
  }
});
test('A bitter diva walks out',()=>{
  const s=knocked('diva'),f=star(s);pick(s,'Sign them for 1');assert.equal(R.of(f),'villain');f.morale=5;G.week(s,cal());
  assert.equal(f.schoolId,null);assert.equal(s.gamble.now.end,'walked');
});
test('A story survives saving',()=>{
  const t=knocked('diva');assert.deepEqual(C.open(C.pack(t)).gamble,t.gamble);
});
test('A diva is always one of the best, and a fallen fighter can be a legend past their best or an ordinary one',()=>{
  const sorts=new Set(),base=fresh();
  for(let i=1;i<=30;i++){const s=structuredClone(base);s.seed=i*7919;s.gamble=G.start();
    if(G.knock(s,cal(),i%3?'secret':'diva')){const f=star(s);if(i%3)sorts.add(G.sort(f));else assert.ok(E.overall(f)>=G.RULES.overall.diva[0]);}}
  assert.ok(sorts.size>=2,[...sorts].join());
});
test('Kinds of fame follow from a career',()=>{
  const f=C.fighter(fresh(),'tavia');f.popularity=5;assert.equal(R.of(f),'unknown');
  f.popularity=60;f.record={win:20,loss:2,draw:0};f.ends=[15,0,0,0,5,0,0,0,0,2];assert.equal(R.of(f),'feared');
  f.tale='cult';assert.equal(R.of(f),'cult');
  for(const k of R.TALES)assert.ok(R.KINDS[k]);
  for(const x of Object.values(R.KINDS))assert.ok(x.name&&x.text&&x.shouts.length&&x.seats>=1&&x.seats<=1.2);
});
test('A diva nobody threw out, asking for the best, does not stop the career',()=>{
  const s=knocked('diva'),x=s.gamble.now;pick(s,'Sign them for 1');Object.assign(x,{from:null,step:'ask',ask:null,asked:Object.keys(G.ASKS),next:s.week});
  s.week+=1;G.week(s,{...cal(),full:()=>true});if(G.due)G.due(s,cal());
  // Careers that stopped here before have somebody without a school as the opponent.
  for(const foe of [null,Object.values(s.fighters).find(f=>f.status==='active'&&!f.schoolId&&f.id!==x.id).id]){
    Object.assign(x,{step:'rematch',foe,late:s.week+20});s.dilemmas.now={kind:'gamble',week:s.week};
    const d=C.dilemma(s);assert.ok(d);assert.ok(!d.text.includes('threw them out'));
  }
});
test('Nobody makes money by signing a diva and selling them',()=>{
  const s=knocked('diva'),x=s.gamble.now;pick(s,'Sign them for 1');const f=star(s),wage=f.contract.wage,at=s.week;
  for(const weeks of [3,9,20]){
    s.week=at+weeks;Object.assign(x,{step:'ask',ask:'rich',day:1});s.dilemmas.now={kind:'gamble',week:s.week};
    const sell=C.dilemma(s).options.find(o=>o.label.startsWith('Sell them for')),price=Number(sell.label.match(/\d+/)[0]);
    assert.ok(price>0&&price<=wage*(weeks+G.RULES.weeks)*.75+5,weeks+' weeks: '+price);
  }
});
