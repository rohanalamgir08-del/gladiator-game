const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),M=require('../economy'),W=require('../world'),B=require('../titles'),Ring=require('../circuits'),C=require('../career'),TV=require('../title-view'),MV=require('../map-view'),FV=require('../fights-view'),shape=require('./shape');
// Any seed whose Murmillo champion and challengers are free for the first weeks will do.
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const play=(s,b,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,b.id),()=>.4));m.winner=winner;return C.complete(s,b.id,m);};
const clear=s=>{for(const b of C.due(s))C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4)));};
// One of the player's fighters who leads every ranking and may challenge for anything.
function star(s,id='cassian'){
  const f=s.fighters[id];f.record.win=40;f.seasons=[[299,40,0,0,E.overall(f)]];f.rating=3500;f.recent=[[s.week,C.rivals(s)[0].id,'win']];f.circuit=3;f.contract.until=320;f.readyWeek=s.week;return f;
}
// A title match for the player's fighter, asked now and fought in week+3.
function shot(s,k='bulwark',id='cassian'){star(s,id);s.titles[k].bout=null;const lines=B.arrange(s,k,s.week+3);assert.equal(lines.length,1);assert.equal(s.titles[k].bout.answer,'asked');return s.titles[k];}
function consistent(s){
  for(const k of B.KEYS){
    const t=s.titles[k];let at=Infinity;
    if(t.holder){assert.equal(s.fighters[t.holder].status,'active');at=t.since;if(k!==B.GRAND)assert.equal(s.fighters[t.holder].loadout,k);}
    for(const [id,school,from,to,defenses,how] of t.reigns){assert(s.fighters[id]);assert(from<=to&&to<=at,k);at=from;assert(B.ENDS[how]);assert(defenses>=0);assert(school===null||W.school(s,school));}
    if(t.bout){assert.notEqual(t.bout.a,t.bout.b);if(t.holder)assert.equal(t.bout.a,t.holder);assert(t.bout.week>=s.week);}
  }
}
test('a new world has a title history that fits its fighters',()=>{
  const s=fresh();consistent(s);assert(B.KEYS.filter(k=>s.titles[k].holder).length>=5);
  assert(B.reigns(s,()=>true).length>20);assert(!C.roster(s).some(f=>B.held(s,f.id).length));
  assert(new Set(B.KEYS.slice(1).flatMap(B.dates)).size===12,'one class a week');
});
test('challengers need a top place and the right level, and wait after a loss',()=>{
  const s=fresh();star(s);assert.equal(B.contenders(s,'bulwark')[0].id,'cassian');assert.equal(B.contenders(s,'bulwark')[0].error,'');assert(!B.contenders(s,'thraex').some(c=>c.id==='cassian'));
  s.fighters.cassian.circuit=1;assert.match(B.contenders(s,'bulwark')[0].error,/grand arenas/);s.fighters.cassian.circuit=2;assert.match(B.contenders(s,'grand').find(c=>c.id==='cassian').error,/Colosseum/);
  s.fighters.cassian.titleWait=2;assert.match(B.contenders(s,'bulwark')[0].error,/2 more wins/);
  assert(B.contenders(s,'bulwark').length<=B.RULES.contenders);for(const k of B.KEYS)assert(!B.contenders(s,k).some(c=>c.id===s.titles[k].holder));
  for(const k of B.KEYS.slice(1))if(s.titles[k].holder)assert(B.contenders(s,'grand').some(c=>c.id===s.titles[k].holder)||s.titles.grand.holder===s.titles[k].holder,'class champions may challenge');
});
test('winning takes the title, records the old reign and pays more than usual',()=>{
  const s=fresh(),t=shot(s),old=t.holder,since=t.since,b=C.acceptTitle(s,'bulwark');assert.equal(b.fighterId,'cassian');assert.equal(b.opponentId,old);
  assert.match(C.eligibility(s,'cassian',C.offers(s).find(o=>o.week===4&&o.circuit===3)),/match that week/);
  for(const k of B.KEYS)if(k!=='bulwark')s.titles[k].bout=null; // The weeks between are skipped, and with them any other title match.
  s.week=b.week;s.fighters[old].readyWeek=1;s.fighters.cassian.readyWeek=1;s.fighters.cassian.traits=[];
  const usual=M.prize(s.fighters[old]),r=play(s,b,0);
  assert.equal(r.income.prize,Math.round(usual*4.2));assert.deepEqual([r.title.champion,r.title.changed],['cassian',true]);assert.equal(t.holder,'cassian');assert.equal(t.since,b.week);
  assert.deepEqual(t.reigns[0].slice(0,1).concat(t.reigns[0].slice(2,4)),[old,since,b.week]);assert.equal(s.fighters[old].titleWait,2);assert.equal(s.history[0].title,'bulwark');assert(s.news.some(n=>n.own&&/new Murmillo Champion/.test(n.text)));consistent(s);
  assert.match(TV.career(s,s.fighters.cassian),/Murmillo Champion/);assert.match(TV.career(s,s.fighters[old]),/Lost in the arena/);assert.match(TV.school(s,'ember'),/Cassian Vale/);assert.match(TV.tag(s,s.fighters.cassian),/Murmillo Champion/);
});
test('a draw keeps the champion and leaves a vacant title vacant',()=>{
  const s=fresh(),t=shot(s),old=t.holder,n=t.defenses,b=C.acceptTitle(s,'bulwark');s.week=b.week;s.fighters[old].readyWeek=1;play(s,b,null);assert.equal(t.holder,old);assert.equal(t.defenses,n+1);assert.equal(s.fighters.cassian.titleWait,2);
  const v=fresh(),u=v.titles.bulwark;u.holder=null;shot(v);assert(u.bout.vacant);const c=C.acceptTitle(v,'bulwark');v.week=c.week;for(const id of [u.bout.a,u.bout.b])v.fighters[id].readyWeek=1;const r=play(v,c,null);assert.equal(r.title.champion,null);assert.equal(u.holder,null);
});
test('two wins end the wait after a lost title match',()=>{
  const s=fresh(),f=s.fighters.cassian;f.titleWait=2;for(const [w,left] of [[1,2],[0,1],[0,0],[0,0]]){f.readyWeek=s.week;const o=C.offers(s).find(o=>o.week===s.week&&!C.eligibility(s,'cassian',o));play(s,C.book(s,'cassian',o.id),w);assert.equal(f.titleWait,left);s.dilemmas.now=null;while(f.readyWeek>s.week||s.bookings.some(b=>b.week===s.week&&b.fighterId==='cassian'))C.advance(s);}
});
test('turning a match down: a challenger is replaced, a champion may wait once and then gives the title up',()=>{
  const s=fresh(),t=shot(s),old=t.holder;assert.match(C.refuseTitle(s,'bulwark'),/turns down/);assert.equal(t.holder,old);assert.notEqual(t.bout?.b,'cassian');assert.equal(s.fighters.cassian.titleWait,1);
  const c=fresh(),u=c.titles.bulwark;star(c);Object.assign(u,{holder:'cassian',since:-3,defenses:1,bout:null});B.arrange(c,'bulwark',4);assert.equal(u.bout.a,'cassian');
  const b=C.acceptTitle(c,'bulwark');assert.match(C.cancel(c,b.id),/puts off .* week 8/);assert.equal(c.bookings.length,0);assert.equal(u.holder,'cassian');assert.deepEqual(B.asked(c),[]);
  while(c.week<5){C.advance(c);clear(c);}assert(B.asked(c).includes('bulwark'));assert.match(C.refuseTitle(c,'bulwark'),/gives up/);assert.equal(u.holder,null);assert.equal(u.reigns[0][5],'refused');consistent(c);
});
test('no answer means yes, and the match waits for a recovering fighter',()=>{
  const s=fresh(),t=shot(s);s.dilemmas.last=1e6;C.advance(s);const b=s.bookings.find(b=>b.title);assert(b);assert.equal(t.bout.answer,'yes');
  s.fighters.cassian.readyWeek=6;while(s.week<4)C.advance(s);assert.equal(C.due(s).filter(b=>b.title).length,0);assert.equal(s.bookings.find(b=>b.title).week,6);
  C.advance(s);C.advance(s);assert.equal(C.due(s)[0].title,'bulwark');assert.throws(()=>C.advance(s),/Complete/);
  // Longer than the limit: a champion loses the title, a challenger only the chance.
  const u=fresh();shot(u);const old=u.titles.bulwark.holder;C.acceptTitle(u,'bulwark');u.fighters.cassian.readyWeek=30;while(u.week<4)C.advance(u);assert.equal(u.titles.bulwark.holder,old);assert(!u.bookings.some(b=>b.title));
  const v=fresh();star(v);Object.assign(v.titles.bulwark,{holder:'cassian',since:-3,defenses:0,bout:null});B.arrange(v,'bulwark',4);v.fighters.cassian.readyWeek=30;while(v.week<4)C.advance(v);assert.equal(v.titles.bulwark.holder,null);
});
test('titles follow the fighter to another school, and end with a career',()=>{
  const s=fresh(),t=s.titles.bulwark;star(s);Object.assign(t,{holder:'cassian',since:-3,defenses:0,bout:null});B.arrange(s,'bulwark',4);C.acceptTitle(s,'bulwark');
  s.school.treasury=9000;C.release(s,'cassian');assert.equal(t.holder,'cassian');assert.equal(t.bout.answer,'');assert(!s.bookings.some(b=>b.title));
  C.join(s,'cassian');assert.equal(t.bout.answer,'asked');C.retire(s,'cassian');assert.equal(t.holder,null);assert.equal(t.bout,null);assert.equal(t.reigns[0][5],'retired');consistent(s);
});
test('two fighters of the same school can meet for a title, and only there',()=>{
  const s=fresh();star(s);const g=star(s,'tavia');Object.assign(g,{loadout:'bulwark',rating:3400,techniques:{bronze:1}});const t=s.titles.bulwark;t.holder=null;t.bout=null;B.arrange(s,'bulwark',4);
  assert.deepEqual([t.bout.a,t.bout.b],['cassian','tavia']);assert.match(TV.offers(s),/Your own two fighters/);const b=C.acceptTitle(s,'bulwark');s.week=4;const morale=[s.fighters.cassian,g].map(f=>f.morale);const r=play(s,b,1);
  assert.equal(r.title.champion,'tavia');assert(g.morale>morale[1]&&s.fighters.cassian.morale<morale[0]);assert.deepEqual([s.school.record.win,s.school.record.loss],[1,1]);assert(C.offers(s).every(o=>!C.inSchool(s,o.opponentId)));
});
test('a title match outranks an ordinary one, and nobody prepares for both',()=>{
  const s=fresh();shot(s);const o=C.offers(s).find(o=>o.week===4&&o.circuit===0);s.bookings.push({...o,booking:undefined,fighterId:'cassian',status:'booked'});C.acceptTitle(s,'bulwark');assert.equal(s.bookings.filter(b=>b.week===4).length,1);assert(s.news.some(n=>/called off/.test(n.text)));
  C.advance(s);assert(!C.offers(s).filter(x=>!x.booking).some(x=>B.reserved(s).has(x.opponentId)));
});
test('careers from before titles start vacant with no invented champions, and fill them in the arena',()=>{
  const old=fresh();delete old.titles;for(const f of Object.values(old.fighters))delete f.titleWait;const store=storage();store.setItem(C.SAVE,JSON.stringify(old));const s=C.load(store);
  assert(B.KEYS.every(k=>s.titles[k].holder===null&&!s.titles[k].reigns.length&&!s.titles[k].bout));for(const k of Object.keys(old))assert.deepEqual(k==='fighters'?Object.keys(s[k]):s[k],k==='fighters'?Object.keys(old[k]):old[k],k);
  for(const [id,f] of Object.entries(old.fighters))for(const k of Object.keys(f))assert.deepEqual(s.fighters[id][k],f[k]);
  C.persist(s,store);assert.deepEqual(C.load(store),s);while(s.week<25){C.advance(s);clear(s);}assert(B.KEYS.filter(k=>s.titles[k].holder).length>=5);consistent(s);C.persist(s,store);assert.deepEqual(C.load(store),s);
});
test('fifteen years with title matches accepted stay consistent, and pages always render',()=>{
  const s=fresh();let mine=0;const bad=h=>/undefined|NaN|null/.test(h);
  // Dice of their own: the fixed ones would let luck decide who becomes a champion.
  let n=1;const rng=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;},fight=()=>{for(const b of C.due(s))C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),rng)));};
  for(const f of C.roster(s)){shape(f,96);f.contract.until=400;f.age=20;}
  while(P.yearOf(s.week)<315){
    for(const o of C.offers(s).filter(o=>o.week===s.week&&!o.booking).reverse()){const f=C.roster(s).find(f=>!C.eligibility(s,f.id,o));if(f)C.book(s,f.id,o.id);}
    for(const f of C.called(s))if(C.qualifier(s,f.id))C.answerSummons(s,f.id);
    if(s.week%7===0&&B.asked(s)[0])C.refuseTitle(s,B.asked(s)[0]);
    fight();if(s.week%10===0){assert(!bad(TV.page(s)));assert(!bad(FV.page(s,FV.start())));assert(!bad(MV.page(s,MV.start(s))));}
    C.advance(s);consistent(s);
  }
  mine=B.reigns(s,r=>r.school==='ember').length;assert(mine>3,'own reigns '+mine);assert(JSON.stringify(s.titles).length<60000);
});
test('before a title match a teammate can play the opponent, and gives their week for it',()=>{
  const s=C.fresh(4),own=C.roster(s),[a,p,q]=own,foe=C.rivals(s).find(f=>f.schoolId&&f.readyWeek<=s.week+1),week=s.week+1;
  const b={id:'t-x',week,region:foe.region,venue:'x',circuit:'title',title:'grand',fighterId:a.id,opponentId:foe.id,status:'booked'};s.bookings=[b];
  assert.equal(C.sparring(s,b).length,own.length-1);assert.equal(C.helpers(s,b).mine,null);assert(C.helpers(s,b).theirs[1]>=0);
  const free=C.sparring(s,b).find(x=>!x[2])[0];C.spar(s,b.id,free.id);assert.equal(C.partner(s,b),free);
  const o=C.offers(s).find(o=>o.week===week&&C.eligibility(s,free.id,{...o})==='Is a sparring partner that week.');assert(o||!C.offers(s).some(o=>o.week===week));
  C.spar(s,b.id,'');assert.equal(C.partner(s,b),null);
  s.bookings.push({id:'z',week,fighterId:free.id,opponentId:foe.id,status:'booked',circuit:0});assert.throws(()=>C.spar(s,b.id,free.id),/their own/);
  delete b.title;assert.throws(()=>C.spar(s,b.id,free.id));
});
