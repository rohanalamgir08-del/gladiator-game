const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),W=require('../world'),S=require('../supper'),Temper=require('../temper'),Mood=require('../morale'),D=require('../dilemmas');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),f=(s,id)=>s.fighters[id];
// Everybody has been here for years, and it is the night of a supper.
const old=()=>{const s=fresh();s.week=241;while(!S.isNight(s))s.week++;for(const x of C.roster(s))f(s,x.id).morale=50;s.table={ties:[],gone:[],cup:0};return s;};
const tie=(s,a,b,kind,why=kind===1?'nature':'clash',week=s.week)=>s.table.ties.push([a,b,kind,week,why]);
const KINDS=['fresh','gone','freed','title','last','talks','won','lost','quiet','friend','foe','miss','pal','row'];
test('every temper has a line for every topic, short and in no need of a pronoun for one person',()=>{
  assert.deepEqual(Object.keys(S.LINES).sort(),Object.keys(Temper.TEMPERS).sort());
  for(const l of Object.values(S.LINES)){assert.deepEqual(Object.keys(l).sort(),[...KINDS].sort());for(const x of Object.values(l).flat()){assert(x.length<=75,x);assert(!/\b(he|she|his|her|him|hers)\b/i.test(x),x);}}
  for(const k of Object.keys(S.SUITS))for(const t of k.split(' '))assert(Temper.TEMPERS[t],k);
});
test('strangers have no ties; after some years there are a few, each with a reason, and never too many',()=>{
  const s=fresh();s.week=6;assert.deepEqual(S.gather(s),[]);
  const o=old();for(let i=0;i<12;i++){S.gather(o);o.week+=S.RULES.every;}
  assert(o.table.ties.length>0);
  for(const x of C.roster(o)){assert(S.friends(o,x).length<=S.RULES.friends);assert(S.feuds(o,x).length<=S.RULES.feuds);}
  assert(o.table.ties.filter(t=>t[2]===-1).length<=S.RULES.atOdds);
  for(const t of o.table.ties)if(t[2])assert.match(S.reason(o,t),/^[A-Z].*\.$/);
});
test('one cup a night, only at a supper, and only for somebody of the school',()=>{
  const s=old(),was=f(s,'cassian').morale;assert(S.canShare(s));assert.throws(()=>C.shareCup(s,C.rivals(s)[0].id));
  C.shareCup(s,'cassian');assert(f(s,'cassian').morale>was);assert.throws(()=>C.shareCup(s,'tavia'));
  s.week++;assert.throws(()=>C.shareCup(s,'tavia'));
});
test('a cup can end a quarrel, and two who made peace may become friends later',()=>{
  const s=old();tie(s,'cassian','tavia',-1);assert.throws(()=>C.makePeace(s,'maro'));
  C.makePeace(s,'tavia');assert.equal(S.feuds(s,f(s,'cassian')).length,0);assert(!S.canShare(s));
  s.week+=S.RULES.mends;const news=S.gather(s);assert(S.friends(s,f(s,'cassian')).some(t=>t.why==='peace'));assert.match(news[0].text,/become friends/);
});
test('an open quarrel costs both morale at a supper, and wears off',()=>{
  const s=old();tie(s,'cassian','tavia',-1);const was=f(s,'tavia').morale;S.gather(s);assert(f(s,'tavia').morale<was);
  s.week+=S.RULES.fades;S.gather(s);assert(!S.feuds(s,f(s,'tavia')).some(t=>t.f.id==='cassian'));
});
test('letting somebody go hurts the friends and leaves a seat empty; an enemy is glad',()=>{
  const s=old();tie(s,'cassian','tavia',1);tie(s,'cassian','maro',-1);const near=S.cost(s,f(s,'cassian'));assert.equal(near[0].f.id,'tavia');
  C.release(s,'cassian');
  assert(f(s,'tavia').morale<50);assert(f(s,'maro').morale>50);assert.equal(f(s,'lyra').morale,50);assert.equal(s.table.ties.length,0);
  assert.equal(S.vacant(s)[0].f.id,'cassian');assert(S.seats(s).ids.includes('cassian'));assert(s.news.some(n=>/Tavia.* has lost a friend/.test(n.text)));
  const t=S.topic(s);assert.equal(t.kind,'gone');assert(S.LINES[Temper.of(f(s,'tavia'))].miss.map(l=>l.replaceAll('{x}','Cassian')).includes(S.voices(s,t).tavia));
  s.week+=S.RULES.empty+1;assert.equal(S.vacant(s).length,0);
});
test('a friend who retires is missed less than one who was let go',()=>{
  const a=old(),b=old();for(const s of [a,b])tie(s,'cassian','tavia',1);C.release(a,'cassian');C.retire(b,'cassian');
  assert(f(b,'tavia').morale<50);assert(f(b,'tavia').morale>f(a,'tavia').morale);
});
test('somebody with a friend here asks less to renew',()=>{
  const s=old();for(const x of C.roster(s))f(s,x.id).contract={wage:20,until:310};
  const before=C.terms(s,'cassian',1).wage;tie(s,'cassian','tavia',1);assert(C.terms(s,'cassian',1).wage<=before);assert.equal(S.wage(s,f(s,'cassian')),S.RULES.pay);assert.equal(S.wage(s,f(s,'maro')),1);
});
test('everybody has something to say, no two the same, and asking changes nothing',()=>{
  const s=old();tie(s,'cassian','tavia',1);tie(s,'maro','lyra',-1);const before=JSON.stringify(s),said=S.voices(s);
  assert.deepEqual(Object.keys(said).sort(),C.roster(s).map(x=>x.id).sort());assert.equal(new Set(Object.values(said)).size,C.roster(s).length);
  for(const x of Object.values(said))assert(!/[{}]|undefined/.test(x),x);
  const {ids,half}=S.seats(s);assert.equal(ids.length,half*2);assert.equal(new Set(ids.filter(Boolean)).size,C.roster(s).length);
  const at=id=>[ids.indexOf(id)%half,ids.indexOf(id)<half];assert(Math.abs(at('cassian')[0]-at('tavia')[0])<=1);assert.equal(JSON.stringify(s),before);
});
test('taking a side in the barracks starts a quarrel, but friends are never set against each other',()=>{
  const s=old();s.dilemmas.now={kind:'quarrel',fighterId:'cassian',otherId:'tavia'};D.answer(s,0,{});assert.equal(S.feuds(s,f(s,'tavia'))[0].why,'side');
  assert.match(S.reason(s,s.table.ties[0]),/Cassian’s side against Tavia/);
});
test('an older save gets its table on loading, and the table survives a save',()=>{
  const box={},store={getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v;}},s=old();delete s.table;C.persist(s,store);
  const a=C.load(store);assert(a.table.ties.length>0);assert(C.roster(a).every(x=>f(a,x.id).morale===50));C.persist(a,store);assert.deepEqual(C.load(store).table,a.table);
});
