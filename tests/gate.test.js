const test=require('node:test'),assert=require('node:assert');
const C=require('../career.js'),G=require('../gate.js'),E=require('../engine.js'),P=require('../people.js'),M=require('../economy.js');
const world=C.pack(C.fresh(5)),fresh=()=>C.open(world);
const cal=()=>({full:()=>false,playing:()=>false,join:C.join,tidy(){},eligibility:C.eligibility,book:C.book});
// A world in which somebody of this kind stands at the gate. more: what is known about them.
function knocked(kind,more={}){
  const s=fresh();s.school.money=3000;s.gate=G.start();if(kind==='child')theirs(s);G.bring(s,cal(),kind);Object.assign(s.gate.now,more);s.dilemmas.now={kind:'gate',week:s.week};return s;
}
// Everybody who has retired was in the player's school.
function theirs(s){s.week=60;for(const f of Object.values(s.fighters))if(f.status==='retired')Object.assign(f.moves.at(-1),{week:1,schoolId:s.school.id});}
const who=s=>s.fighters[s.gate.now.id];
const pick=(s,label)=>{const d=C.dilemma(s),i=d.options.findIndex(o=>o.label.startsWith(label));assert.ok(i>=0,label+' in '+d.options.map(o=>o.label));return C.decide(s,i);};
const income=()=>({prize:20,crowd:10});
function serving(kind,label){const s=knocked(kind),f=who(s);pick(s,label);assert.equal(f.schoolId,s.school.id);return [s,f];}
// The question that is due about somebody on the way.
const next=s=>{assert.ok(G.due(s,cal()));s.dilemmas.now={kind:'gate',week:s.week};return C.dilemma(s);};

test('Whoever waits at the gate is in nobody’s way, and a career with them can be saved',()=>{
  for(const kind of Object.keys(G.TRADES)){
    const s=knocked(kind),f=who(s);assert.equal(f.status,'gate');assert.ok(!C.market(s).includes(f)&&!C.rivals(s).includes(f));
    const t=C.open(C.pack(s));assert.deepEqual(t.gate,s.gate);assert.equal(C.dilemma(t).title,C.dilemma(s).title);
    const [low,high]=G.RULES[kind].overall||[G.RULES.stranger.fake[0],G.RULES.stranger.real[1]];assert.ok(E.overall(f)>=low-1&&E.overall(f)<=high+1,kind+' '+E.overall(f));
  }
});
test('Turned away, everybody finds another place, and the senator drives home',()=>{
  for(const [kind,label] of [['captive','Send them on'],['debtor','Wish them'],['stranger','Wish them'],['heir','Say that'],['child','Tell them']]){
    const s=knocked(kind),f=who(s);pick(s,label);assert.equal(s.gate.now,null);
    if(kind==='heir')assert.equal(s.fighters[f.id],undefined);else{assert.equal(f.status,'active');assert.notEqual(f.schoolId,s.school.id);}
    if(kind==='captive')assert.ok(f.schoolId);
  }
});
test('A knock nobody answers is over by next week',()=>{const s=knocked('captive'),f=who(s);C.advance(s);assert.equal(f.status,'active');assert.notEqual(f.schoolId,s.school.id);});
test('A prisoner serves the sentence, gets the wooden sword and decides alone',()=>{
  for(const [heart,step] of [[60,'stays'],[-60,'goes']]){
    const [s,f]=serving('captive','Take the rope');assert.match(C.releaseError(s,f.id),/wooden sword/);
    f.path.heart=heart;f.path.asked=['letter','offer'];const {need}=f.path;
    for(let i=0;i<need;i++){assert.equal(s.gate.now,null);G.afterMatch(s,f,'loss',income(),false);}
    assert.equal(C.dilemma(s).step,'sword');pick(s,'Hand it over at supper');
    assert.deepEqual(f.sword,[s.week,s.school.id,need]);assert.equal(C.dilemma(s).step,step);
    if(step==='stays'){pick(s,'Sign them for 2');assert.equal(f.path,null);assert.equal(f.schoolId,s.school.id);assert.ok(f.contract.wage<M.wage(f)||M.wage(f)<5);assert.ok(f.keeps.some(k=>k[1]==='rudis'));}
    else{pick(s,'Open the gate');assert.notEqual(f.schoolId,s.school.id);assert.equal(f.path,null);}
    assert.ok(C.open(C.pack(s)));
  }
});
test('A title frees a prisoner at once, and so does time',()=>{
  const [s,f]=serving('captive','Take the rope');assert.match(G.afterMatch(s,f,'win',income(),true),/pardon/);assert.match(C.dilemma(s).text,/emperor/);
  const [t,g]=serving('captive','Take the rope');g.path.asked=['letter','offer'];t.week=g.path.by;assert.match(next(t).text,/years of the sentence/);
});
test('A pardon that comes while another question is open is not lost',()=>{
  const [s,f]=serving('captive','Take the rope');s.dilemmas.now={kind:'openDay',fee:40};G.afterMatch(s,f,'win',income(),true);
  assert.equal(s.gate.now,null);s.dilemmas.now=null;assert.equal(next(s).step,'sword');
});
test('The sword handed over early makes staying likelier, the more so the earlier it comes',()=>{
  const [s,f]=serving('captive','Take the rope');C.setFree(s,f.id);const soon=s.gate.now.soon;assert.equal(C.dilemma(s).step,'sword');
  const [t,g]=serving('captive','Take the rope');g.path.done=g.path.need-1;C.setFree(t,g.id);assert.ok(soon>t.gate.now.soon+10);
});
test('A debtor pays with the prize money and no more, and a bet moves the debt',()=>{
  const [s,f]=serving('debtor','Give them');f.path.asked=['lenders','wager'];f.path.need=50;const before=s.school.money;
  G.afterMatch(s,f,'win',income(),false);assert.equal(f.path.done,20);assert.equal(s.school.money,before-20);
  f.path.wager=1;G.afterMatch(s,f,'loss',{prize:4},false);assert.equal(f.path.need,63);
  G.afterMatch(s,f,'win',{prize:200},false);assert.equal(s.school.money,before-20-4-39);assert.equal(C.dilemma(s).step,'paid');
  const [t,g]=serving('debtor','Give them'),owes=G.left(g),had=t.school.money;C.setFree(t,g.id);assert.equal(t.school.money,had-owes);
});
test('The question at the gate does not give a stranger away, and the trial does',()=>{
  const texts=[0,1].map(real=>{const s=knocked('stranger',{real,claims:88,wins:30});s.fighters[s.gate.now.id].name='X Y';const d=C.dilemma(s);assert.ok(!JSON.stringify(d.facts).includes('"'+E.overall(who(s))+'"'));return d.text;});assert.equal(...texts);
  for(const real of [0,1]){const s=knocked('stranger',{real}),f=who(s);pick(s,'Ask for a trial');const d=C.dilemma(s);assert.equal(d.step,'trial');assert.equal(d.facts[0][1],E.overall(f));C.decide(s,0);assert.equal(f.schoolId,s.school.id);}
  const s=knocked('stranger',{real:0}),f=who(s);pick(s,'Take their word');assert.equal(C.dilemma(s).step,'morning');pick(s,'Throw them out');assert.notEqual(f.schoolId,s.school.id);
});
test('The price for a stranger follows the claim, not the truth',()=>{
  const wages=[0,1].map(()=>{const s=knocked('stranger',{claims:88});return Number(C.dilemma(s).options[0].effect.match(/, (\d+) dn a week/)[1]);});assert.ok(wages.every(n=>n>=14&&n<=24),wages.join());
});
test('Honest work shows a gift, and silver hides it',()=>{
  const start=gift=>{const [s,f]=serving('heir','Take the child');f.path.gift=gift;s.week+=8;next(s);return [s,f];};
  const [s,f]=start(88);pick(s,'Train the child');assert.equal(f.potential,88);
  const [t,g]=start(88);pick(t,'Pay the next');assert.ok(g.potential<80);assert.deepEqual(G.paidOff(g),G.RULES.bribe.start);G.afterMatch(t,g,'win',income(),false);assert.equal(G.paidOff(g),null);
});
test('A senator’s child can stay, go home or decide',()=>{
  for(const [label,here] of [['Tell',true],['Put them',false]]){const [s,f]=serving('heir','Take the child');f.path.asked=['guests'];f.path.last=0;s.week+=40;next(s);pick(s,label);assert.equal(f.path,null);assert.equal(f.schoolId===s.school.id,here);assert.equal(f.status,here?'active':'retired');}
});
test('Only somebody who was here, won and has been gone for years has a child at the gate, once',()=>{
  const s=fresh();s.week=30;s.gate=G.start();assert.equal(G.parents(s).length,0);assert.equal(G.bring(s,cal(),'child'),false);
  theirs(s);const all=G.parents(s);assert.ok(all.length>5);
  for(const f of all){assert.equal(f.status,'retired');assert.ok(f.record.win>=G.RULES.child.wins&&s.week-f.moves.at(-1).week>=G.RULES.child.after&&!G.RULES.bareheaded.includes(f.loadout));}
  assert.ok(G.bring(s,cal(),'child'));const f=who(s),g=s.fighters[f.kin.id];
  assert.ok(all.includes(g));assert.equal(f.loadout,g.loadout);assert.equal(f.region,g.region);assert.equal(f.name.split(' ')[1],g.name.split(' ')[1]);assert.ok(f.heirloom&&f.popularity>=G.RULES.child.name[0]);
  assert.equal(G.parents(s).length,0);s.week+=G.RULES.child.apart;assert.ok(G.parents(s).length&&!G.parents(s).includes(g));
});
const dressed=()=>{const [s,f]=serving('child','Let them in');for(let i=0;i<3;i++){assert.equal(G.due(s,cal()),false);f.record.win++;}assert.equal(next(s).step,'helmet');return [s,f];};
test('The helmet stays on until the name is earned, or taken back',()=>{
  const [s,f]=dressed();pick(s,'Keep it on');const famous=f.popularity,{need,most}=G.RULES.child;
  for(let i=1;i<need;i++)assert.match(G.afterMatch(s,f,'win',income(),false),new RegExp(i+' of '+need));
  assert.match(G.afterMatch(s,f,'win',income(),false),/earned/);assert.equal(f.path,null);assert.ok(f.heirloom&&f.popularity>famous);assert.ok(C.open(C.pack(s)).fighters[f.id].heirloom);
  const [t,g]=dressed();pick(t,'Keep it on');const had=g.popularity;for(let i=0;i<most;i++)G.afterMatch(t,g,'loss',income(),false);
  assert.equal(g.path,null);assert.equal(g.heirloom,false);assert.ok(g.popularity<had&&g.popularity>=0);assert.ok(g.keeps.some(k=>k[1]==='helmet'));
  const [u,h]=dressed();pick(u,'Keep it on');G.afterMatch(u,h,'win',income(),true);assert.equal(h.path,null);
});
test('Without the helmet they are half as famous, and themselves',()=>{
  const [s,f]=dressed(),famous=f.popularity,mood=f.morale;pick(s,'Hang it up');
  assert.equal(f.popularity,famous-Math.round(famous/2));assert.ok(f.morale>mood);assert.equal(f.path,null);assert.equal(f.heirloom,false);assert.ok(C.open(C.pack(s)));
  for(const [heart,on] of [[9,true],[-9,false]]){const [t,g]=dressed();g.path.heart=heart;pick(t,'Say that');assert.equal(g.heirloom,on);assert.equal(!!g.path,on);}
});
test('A week without a knock uses none of the randomness of the save',()=>{const s=fresh(),seed=s.seed;s.week=2;G.week(s,cal());assert.equal(s.seed,seed);});
test('The first knock of a career can come in any week of its time',()=>{
  const weeks=new Set(),[from]=G.RULES.first,base=fresh();
  for(let i=1;i<=30;i++){
    const s=structuredClone(base);s.seed=i*7919;s.gate=G.start();s.gamble=null;const open=()=>s.gate.now||s.gamble?.now;
    for(s.week=1;!open()&&s.week<40;s.week++)G.week(s,cal());
    assert.ok(open(),'seed '+i);assert.ok(s.gate.last>=from);weeks.add(s.gate.last);
  }
  assert.ok(weeks.size>=6,'spread over '+weeks.size+' weeks');
});
test('No two of the latest kinds come again at once, and never more than two are on the way to freedom',()=>{
  const [s]=serving('captive','Take the rope');const f=C.roster(s).find(x=>!x.path);f.path={kind:'debtor',need:100,done:0,by:999,heart:0,bond:0,asked:['lenders','wager'],since:1};
  for(let i=0;i<25;i++){const t=structuredClone(s);t.gate={...G.start(),count:1,recent:['secret']};t.gamble=null;t.week=8;t.seed=i*104729;G.week(t,cal());const kind=t.gate.recent[0];assert.ok(['secret','stranger','diva'].includes(kind),kind);if(kind!=='secret')assert.equal(t.gate.now?.kind||t.gamble.now.kind,kind);}
});
test('Careers from before the gate open, and keep their count of knocks',()=>{
  const s=fresh();s.gamble={last:7,count:2,now:null};delete s.gate;const t=C.open(C.pack(s));G.week(t,{...cal(),full:()=>true});assert.equal(t.gate.count,2);assert.equal(t.gate.last,7);
});
