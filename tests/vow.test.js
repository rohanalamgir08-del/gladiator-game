const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),E=require('../engine'),W=require('../world'),D=require('../dilemmas'),Vow=require('../vow'),Life=require('../life'),V=require('../fighter-view'),S=require('../school-view');
const WORLD=C.fresh(2),fresh=()=>structuredClone(WORLD),all=s=>Object.values(s.fighters),store=()=>{const x={};return {getItem:k=>x[k]??null,setItem:(k,v)=>{x[k]=v;}};};
const bout=(s,a,b,winner,method='split')=>W.settle(s,{winner,method,round:3,sides:[a,b].map(f=>({fighter:f,condition:80,stamina:80,stats:{landed:3}}))});
const swore=(s,kind,more={})=>{const f=s.fighters.cassian;f.vow={kind,week:s.week,home:s.school.id,...more};return f;};
const foeOf=s=>C.rivals(s).find(g=>g.schoolId&&g.retireWeek===null&&g.readyWeek<=s.week);
test('the simulated past swears, keeps and breaks vows of every common kind',()=>{
  const kinds=new Set(),ends=new Set();
  for(const f of all(WORLD)){
    if(!f.vow)continue;
    kinds.add(f.vow.kind);ends.add(f.vow.how);assert(P.bouts(f)>=Vow.RULES.matches[0]);if(f.vow.id)assert(WORLD.fighters[f.vow.id]);
    for(const text of [Vow.says(WORLD,f),Vow.short(WORLD,f),Vow.near(WORLD,f),Vow.risk(WORLD,f)])assert(text&&!/undefined|NaN|null/.test(text),text);
  }
  for(const k of ['foe','home','title','wins','imperial','unbowed'])assert(kinds.has(k),k);
  for(const e of ['kept','broken','open'])assert(ends.has(e),e);
});
test('beating the one they swore to beat keeps the vow, and the school cheers',()=>{
  const s=fresh(),g=foeOf(s),f=swore(s,'foe',{id:g.id,n:0}),fans=s.school.fans,morale=f.morale;
  bout(s,f,g,1);assert.equal(W.vow(s,f),'');bout(s,f,g,0);assert.equal(W.vow(s,f),'kept');
  assert(f.morale>morale);assert.equal(s.school.fans>fans,true);assert.equal(f.vow.how,'kept');assert.equal(W.vow(s,f),'');
  const story=Life.story(s,f,()=>'x').map(x=>x.parts.join(''));assert(story.some(x=>x.startsWith('Swears: “I will beat '+g.name)));assert(story.includes('Keeps the vow.'));
  assert(C.terms({...s,week:P.YEAR_WEEKS*f.contract.until},f.id,1).wage<=Math.ceil(C.terms(s,f.id,1).usual));
});
test('a foe who retires frees them to swear again',()=>{
  const s=fresh(),g=foeOf(s),f=swore(s,'foe',{id:g.id,n:0});W.retire(s,g);assert.equal(W.vow(s,f),'lost');assert.equal(f.vow,null);
  assert(Life.story(s,f,()=>'x').some(x=>x.parts.includes('Had sworn to beat ')));
});
test('calling out books the sworn match once, and not again too soon',()=>{
  const s=fresh(),f=swore(s,'foe',{});f.contract.until+=3;
  // Somebody with a date that suits them both.
  const g=C.rivals(s).find(g=>{if(!g.schoolId||g.retireWeek!==null)return false;Object.assign(f.vow,{id:g.id,n:0});f.circuit=g.circuit;return !C.duel(s,f.id).error;});const before=JSON.stringify(s.offers);
  const b=C.callOut(s,f.id);assert.equal(b.fighterId,f.id);assert.equal(b.opponentId,g.id);assert.match(C.duel(s,f.id).error,/They meet in week/);assert.throws(()=>C.callOut(s,f.id));
  assert.equal(s.offers.filter(o=>o.week===b.week&&o.opponentId===g.id).length,1);
  C.cancel(s,b.id);assert.equal(JSON.stringify(s.offers),before,'the event goes back to whoever it had asked');f.recent.unshift([s.week,g.id,'loss','split',3,0]);assert.match(C.duel(s,f.id).error,/before week/);
  assert(C.duel(s,'tavia').error);
});
test('who swore to stay is not tempted, and letting them go hurts everybody',()=>{
  const s=fresh(),f=swore(s,'home'),mate=s.fighters.tavia,morale=mate.morale,fans=s.school.fans;
  C.release(s,f.id);assert(mate.morale<morale);assert.equal(s.school.fans,Math.max(5,fans+Vow.RULES.leftFans));assert.equal(W.vow(s,f),'broken');
  const t=fresh(),g=swore(t,'home');W.retire(t,g);assert.equal(g.vow.how,'kept');
});
test('the vow in the contract: less pay, and more to lose',()=>{
  const s=fresh(),f=swore(s,'wins',{n:200}),year=P.yearOf(s.week);f.contract.until=year;s.week=P.lastDay(s.week)-1;
  const plain=C.terms(s,f.id,1),less=C.terms(s,f.id,1,{vow:true});assert(less.wage<plain.wage);
  C.sign(s,f.id,1,{vow:true});assert.equal(f.contract.vow,true);const wage=f.contract.wage,fans=s.school.fans,morale=f.morale;
  W.hurtVow(s,f);assert(f.contract.wage>wage);assert.equal(f.contract.vow,undefined);assert.equal(s.school.fans,fans+Vow.RULES.booed);
  const again=f.morale;assert(again<morale);W.hurtVow(s,f);assert(morale-again>again-f.morale);
});
test('a whole year without a chance hurts, but not the year it was sworn',()=>{
  const s=fresh(),f=swore(s,'wins',{n:200});f.moves[0].week=1;s.week=P.lastDay(s.week)-1;f.vow.week=s.week-3;f.recent=[];assert.equal(Vow.idle(s,f),false);
  f.vow.week=-5;f.moves=[{week:-30,type:'joined',schoolId:s.school.id}];assert.equal(Vow.idle(s,f),true);
  f.recent=Array.from({length:6},(_,i)=>[s.week-i,'tavia','win','split',3,0]);assert.equal(Vow.idle(s,f),false);
});
test('the altar asks once, ahead of other choices, and silence keeps it in the school',()=>{
  const s=fresh(),f=swore(s,'imperial'),cal={eligibility:C.eligibility,book:C.book,backDown(){}};s.week=10;s.dilemmas=D.start();
  D.pose(s,cal);assert.equal(s.dilemmas.now.kind,'vow');const d=D.current(s,cal);assert.equal(d.kind,'vow');assert.match(d.text,/Cassian Vale has carved/);
  const quiet=structuredClone(s);D.lapse(quiet,cal);assert.equal(quiet.fighters.cassian.vow.asked,true);assert(!quiet.fighters.cassian.vow.backed);
  D.answer(s,0,cal);assert(f.vow.backed);s.week=20;s.dilemmas.last=0;for(let i=0;i<20;i++){s.dilemmas.now=null;s.dilemmas.last=0;D.pose(s,cal);assert.notEqual(s.dilemmas.now?.kind,'vow');}
});
test('older saves open without vows and swear them later; vows survive saving',()=>{
  const s=fresh(),box=store();for(const f of all(s))delete f.vow;C.persist(s,box);const old=C.load(box);assert(all(old).every(f=>f.vow===null));
  C.advance(old);assert(all(old).some(f=>f.vow));C.persist(old,box);assert.deepEqual(C.load(box),old);
});
test('the page shows every kind of vow and escapes names',()=>{
  const s=fresh();for(const f of all(s))f.name='<b>&'+f.id;
  for(const f of all(s)){const html=V.vow(s,f);assert(!/<b>&|undefined|NaN|null/.test(html),html);}
  const g=foeOf(s);for(const [kind,more] of [['foe',{id:g.id,n:0}],['home'],['title'],['crown',{n:0}],['wins',{n:50}],['imperial'],['unbowed']]){swore(s,kind,more);s.week=P.lastDay(s.week)-1;s.fighters.cassian.contract.until=P.yearOf(s.week);const html=V.vow(s,s.fighters.cassian)+S.contract(s,C.fighter(s,'cassian'),{vow:true});assert(html.includes('What hurts it'));assert(html.includes('data-bargain="vow"'));assert(!/<b>&|undefined|NaN/.test(html),html);}
});
