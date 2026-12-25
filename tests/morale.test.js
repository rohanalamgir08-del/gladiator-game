const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),Mood=require('../morale'),D=require('../dilemmas'),Ring=require('../circuits'),C=require('../career'),S=require('../school-view'),V=require('../world-view'),shape=require('./shape');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const plain=f=>{f.traits=[];f.hiddenTraits=[];return f;};
const play=(s,id,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,id),()=>.4));m.winner=winner;return C.complete(s,id,m);};
const cal={eligibility:C.eligibility,book:C.book,backDown:()=>{}};
// Puts one dilemma of a kind on the table, as pose does.
function table(s,kind){const found=D.KINDS[kind].find(s,cal);assert(found,kind+' fits');s.dilemmas.now={kind,...found};return C.dilemma(s);}
const met=(s,a,b,m)=>{s.fighters[a].met[b]=m;s.fighters[b].met[a]=[m[1],m[0],m[2]];};

test('only the player’s fighters have morale, and it goes when they leave',()=>{
  const s=fresh();for(const f of Object.values(s.fighters))assert.equal(f.morale,C.inSchool(s,f.id)?Mood.START:null,f.name);
  C.release(s,'maro');assert.equal(s.fighters.maro.morale,null);C.join(s,'maro');assert.equal(s.fighters.maro.morale,Mood.START);
});
test('results move morale, grudges move it more, and traits change how much',()=>{
  const s=fresh(),f=plain(s.fighters.cassian),after=(outcome,heat=0)=>{f.morale=60;Mood.afterMatch(s,f,outcome,heat);return f.morale-60;};
  assert(after('win')>0&&after('loss')<0);assert.equal(after('draw'),0);assert(after('win',2)>after('win'));assert(after('loss',2)<after('loss'));
  const loss=after('loss');f.hiddenTraits=['loyal'];assert(after('loss')>loss);f.hiddenTraits=[];f.traits=['steady'];assert(after('loss')>loss);
  assert(f.moraleLog.length<=Mood.RULES.log);
});
test('waiting hurts only after a while, never while booked, and has a floor',()=>{
  const s=fresh(),f=plain(s.fighters.cassian),g=plain(s.fighters.tavia);g.traits=['patient'];s.dilemmas.last=1e6;
  for(const x of C.roster(s))x.contract.until=310;
  while(s.week<6)C.advance(s);assert.equal(f.morale,60);while(s.week<9)C.advance(s);assert(f.morale<60&&g.morale===60);
  const h=fresh();plain(h.fighters.cassian);h.dilemmas.last=1e6;for(let i=0;i<30;i++){Mood.week(h,h.fighters.cassian);h.week++;}
  assert(h.fighters.cassian.morale>=24&&h.fighters.cassian.morale<45);assert.equal(Mood.renewal(h.fighters.cassian).error,'','neglect alone never blocks a renewal');
  const b=fresh(),x=plain(b.fighters.cassian);b.week=20;b.bookings.push({id:'22-0',week:22,fighterId:'cassian',opponentId:'aelia',status:'booked'});Mood.week(b,x);assert.equal(x.morale,60);
});
test('a promise is kept by a match and broken by time',()=>{
  const s=fresh(),f=plain(s.fighters.cassian);Mood.promise(s,f);const by=f.promise;C.book(s,'cassian','1-0');play(s,'1-0',null);assert.equal(f.promise,null);assert(f.morale>60);
  const t=fresh(),g=plain(t.fighters.cassian);Mood.promise(t,g);t.week=by;Mood.week(t,g);assert.equal(g.promise,by);t.week++;const lines=Mood.week(t,g);assert.equal(g.promise,null);assert(g.morale<45);assert.match(lines[0],/promised/);
});
test('morale changes renewals: cheaper, dearer, or no deal',()=>{
  const s=fresh(),f=plain(s.fighters.maro);while(s.week<13)C.advance(s);s.school.money=3000;shape(f,75);
  const terms=n=>{f.morale=n;return C.terms(s,'maro',1);};
  assert(terms(90).wage<terms(60).wage&&terms(60).wage<terms(30).wage);assert.equal(terms(30).error,'');assert.match(terms(10).error,/bitter/);assert.throws(()=>C.sign(s,'maro',1),/bitter/);
});
test('morale is a nudge in a fight, not a decider',()=>{
  let n=3;const rng=()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
  const rate=morale=>{let w=0,l=0;for(let i=0;i<2400;i++){const f=E.ROSTER[i%8],m=E.run(E.createMatch({...f,morale},{...f,id:'twin'},rng));if(m.winner===0)w++;if(m.winner===1)l++;}return w/(w+l);};
  const high=rate(100),low=rate(0);assert(high>low);assert(high<.58&&low>.42,high+' '+low);
  const same=m=>E.run(E.createMatch({...E.ROSTER[0],...m},E.ROSTER[1],()=>.4)).events;assert.deepEqual(same({}),same({morale:null}));
});
test('repeat meetings build grudges, which draw bigger crowds',()=>{
  const s=fresh(),id=C.offers(s)[0].opponentId,f=s.fighters.cassian,level=m=>{met(s,'cassian',id,m);return P.grudge(f,id);};
  assert.deepEqual([[1,0,0],[2,0,0],[2,1,0],[5,0,0],[3,2,0]].map(level),[0,1,2,1,3]);
  const crowd=n=>M.crowd(s,f,s.fighters[id],n);assert(crowd(1)>crowd(0)&&crowd(3)>crowd(1));
  met(s,'cassian',id,[1,1,0]);C.book(s,'cassian','1-0');const expected=M.crowd(s,f,s.fighters[id],1,Ring.LEVELS[0].crowd*Ring.worth({},s.fighters[id],f)),r=play(s,'1-0',0);assert.equal(r.heat,1);assert.equal(r.grew,2);assert(Math.abs(r.income.crowd-expected)<=1,'the winner is a little more popular by then');
  assert(s.news.some(n=>n.own&&/bitter rivals/.test(n.text)));assert(require('../fighter-view').career(s,C.fighter(s,'cassian')).includes('Bitter rivals'));
});
test('old opponents come back to the calendar more often than chance',()=>{
  let again=0,all=0;const s=fresh();for(const f of C.roster(s))f.contract.until=320;
  while(s.week<96){
    for(const o of C.offers(s).filter(o=>o.week===s.week)){const f=C.roster(s).filter(f=>!C.eligibility(s,f.id,o)).sort((a,b)=>(a.recent[0]?.[0]||0)-(b.recent[0]?.[0]||0))[0];if(!f)continue;C.book(s,f.id,o.id);if(play(s,o.id,s.week%2).heat)again++;all++;}
    for(const b of C.due(s))play(s,b.id,0);
    C.advance(s);
  }
  assert(again/all>.04&&again/all<.5,again+' of '+all);
});
test('every dilemma can be answered each way, and does what it says',()=>{
  for(const kind of Object.keys(D.KINDS))for(let i=0;i<D.KINDS[kind].title.length&&i<3;i++){
    const s=fresh(),f=s.fighters.cassian;s.week=3;for(const x of C.roster(s))x.popularity=30;
    if(kind==='star'){for(const x of C.roster(s))x.popularity=5;f.popularity=60;f.readyWeek=s.week+1;s.offers.forEach(o=>{o.week+=2;o.id=o.week+'-'+o.id.split('-')[1];});}
    if(kind==='bonus')plain(f);
    if(kind==='challenge'){s.week=1;const g=C.rivals(s).find(g=>g.readyWeek<=2&&Math.abs(E.overall(g)-E.overall(f))<8&&g.circuit===f.circuit&&!s.offers.some(o=>o.opponentId===g.id)&&!Object.values(s.titles).some(t=>t.bout&&[t.bout.a,t.bout.b].includes(g.id)));met(s,'cassian',g.id,[1,1,0]);}
    const d=table(s,kind),o=d.options[i];if(!o)continue;
    assert(!/undefined|NaN|null/.test(JSON.stringify([d.title,d.text,o.label,o.effect])),JSON.stringify(d));assert(!o.error,kind+' '+o.error);
    const before=structuredClone(s),message=C.decide(s,i);assert(message&&!/undefined|NaN/.test(message));assert.equal(s.dilemmas.now,null);
    const id=before.dilemmas.now.fighterId;if(id){const x=/morale ([+−])(\d+)/.exec(o.effect);if(x&&kind!=='quarrel'){const now=s.fighters[id].morale-before.fighters[id].morale;assert.equal(now,(x[1]==='+'?1:-1)*x[2],kind);}}
    assert.throws(()=>C.decide(s,0),/nothing to decide/);
  }
});
test('fielding a recovering star: a weaker start, a fee, a longer rest, and a way back',()=>{
  const s=fresh(),f=s.fighters.cassian;f.popularity=60;f.readyWeek=2;table(s,'star');const b=s.dilemmas.now;C.decide(s,0);
  const [a]=C.matchup(s,b.offerId);assert.deepEqual(a.start,D.UNFIT);assert.equal(E.createMatch(a,s.fighters[b.otherId]).sides[0].condition,D.UNFIT.condition);
  const t=structuredClone(s);C.cancel(t,b.offerId);assert.equal(t.fighters.cassian.readyWeek,2);
  const money=s.school.money,r=play(s,b.offerId,0);assert.equal(r.income.patron,b.fee);assert.equal(s.school.money,money+r.income.prize+b.fee);assert(f.readyWeek>=3);
});
test('an accepted challenge is booked as a grudge match; calling it off costs the same as refusing',()=>{
  const s=fresh(),f=plain(s.fighters.cassian),g=C.rivals(s).find(g=>g.readyWeek<=2&&Math.abs(E.overall(g)-E.overall(f))<8&&g.circuit===f.circuit&&!s.offers.some(o=>o.opponentId===g.id)&&!Object.values(s.titles).some(t=>t.bout&&[t.bout.a,t.bout.b].includes(g.id)));met(s,'cassian',g.id,[1,0,0]);
  table(s,'challenge');const {offerId}=s.dilemmas.now;C.decide(s,0);const b=s.bookings.find(b=>b.id===offerId);assert.equal(b.opponentId,g.id);assert.equal(C.grudge(s,b),1);
  const fans=s.school.fans;C.cancel(s,offerId);assert(f.morale<60&&s.school.fans<fans);
});
test('dilemmas are occasional, single and varied; ignoring one takes the last answer',()=>{
  const s=fresh(),seen=[];for(const f of C.roster(s))f.contract.until=320;
  while(s.week<=24*8){const d=C.dilemma(s);if(d&&s.dilemmas.last===s.week)seen.push([s.week,d.kind,d.title]);C.advance(s);if(d)assert(s.news.some(n=>n.own&&n.text.startsWith(d.title)));}
  const perYear=seen.length/8;assert(perYear>=2&&perYear<=6,String(perYear));assert(seen[0][0]>=D.RULES.first);
  seen.forEach((x,i)=>{if(i){assert(x[0]-seen[i-1][0]>=D.RULES.gap);assert.notEqual(x[1],seen[i-1][1]);}});
});
test('a dilemma about somebody who has left goes away',()=>{
  const s=fresh();s.week=3;for(const x of C.roster(s))x.popularity=30;table(s,'leave');C.release(s,s.dilemmas.now.fighterId);assert.equal(C.dilemma(s),null);assert.throws(()=>C.decide(s,0),/nothing/);C.advance(s);
});
test('saves from before morale load, start neutral and keep everything else',()=>{
  const old=fresh();C.book(old,'cassian','1-0');play(old,'1-0',0);C.advance(old);C.book(old,'tavia','3-0');
  delete old.dilemmas;for(const f of Object.values(old.fighters))for(const k of ['morale','moraleLog','promise'])delete f[k];
  const store=storage();store.setItem(C.SAVE,JSON.stringify(old));const s=C.load(store);
  for(const [id,f] of Object.entries(old.fighters))for(const k of Object.keys(f))assert.deepEqual(s.fighters[id][k],f[k],k);
  for(const k of ['bookings','history','offers','school','books','week','seed'])assert.deepEqual(s[k],old[k],k);
  assert(C.roster(s).every(f=>f.morale===Mood.START));C.persist(s,store);assert.deepEqual(C.load(store),s);C.advance(s);
  s.dilemmas.now={kind:'gone',fighterId:'cassian'};C.cancel(s,'3-0');C.persist(s,store);const t=C.load(store);assert.equal(C.dilemma(t),null);C.advance(t);
});
test('morale panels render at every level',()=>{
  const s=fresh();for(const n of [0,30,60,70,100]){const f=s.fighters.cassian;f.morale=n;f.promise=5;for(const why of Object.keys(Mood.REASONS)){f.moraleLog=[[1,why,-3]];const html=S.moralePanel(s,C.fighter(s,'cassian'))+S.morale(f);assert(!/undefined|NaN|null/.test(html));assert(html.includes(Mood.band(f).name));}}
});
