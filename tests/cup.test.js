const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),B=require('../titles'),H=require('../history'),HV=require('../history-view'),V=require('../cup-view'),FV=require('../fights-view'),EV=require('../events-view'),HouseRules=require('../schools'),K=require('../cup'),C=require('../career');
const WORLD=C.fresh(3),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const bad=/undefined|NaN|null|\[object/;
const play=(s,b,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,b.id),()=>.4));m.winner=winner;return C.complete(s,b.id,m);};
const clear=s=>{for(let b;b=C.due(s)[0];)C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4)));};
const until=(s,week)=>{while(s.week<week){clear(s);C.advance(s);}};
const bout=s=>C.due(s).find(b=>b.cup);
const me=s=>K.side(s,C.cupTie(s).tie);
// The week of the regional final, with the player's school in it. Reputation decides who is the favourite.
function regional(reputation=95){
  const s=fresh();s.dilemmas.last=1e6;for(const f of C.roster(s))f.contract.until=320;
  // Below everybody but the third in line is still the second place.
  if(reputation<50)for(const h of K.standings(s,s.school.region).filter(h=>h!==s.school).slice(1))h.reputation=5;
  s.school.reputation=reputation;until(s,5);assert(C.cupTie(s));
  // The other school can fill all five places, whatever its luck in this world.
  const foe=HouseRules.find(s,K.foe(s,C.cupTie(s).tie)),free=C.market(s).filter(f=>f.retireWeek===null&&!f.bid);
  while(K.available(s,foe.id).length<K.RULES.team)W.sign(s,free.pop(),foe,3);
  return s;
}
const wins=(s,n)=>{for(let i=0;i<n;i++)play(s,bout(s),0);};

test('every past year had a Cup with one winner, and it is in the history',()=>{
  const s=fresh(),won=K.wins(s);assert(won.length>=W.RULES.pastYears);assert(new Set(won.map(w=>w.school)).size>=5,'no school owns the Cup');assert(won.every(w=>w.school!==w.beat&&HouseRules.find(s,w.school)));
  assert.equal(new Set(won.map(w=>w.year)).size,won.length);assert(!won.some(w=>w.school==='ember'));
  const last=won[0],h=s.schools[last.school];assert.deepEqual(H.year(s,last.year).schoolsCup,last);assert(H.school(s,h).schoolsCups.length>0);assert.match(V.honours(s,h.id),/Schools Cups won/);
  assert.match(HV.page(s,{past:'years'}),/Schools Cup: /);assert(!bad.test(HV.page(s,{past:'ages'})));
});
test('the two best known schools of each region are named in week 2',()=>{
  const s=fresh();s.school.reputation=95;assert(!K.own(s));until(s,2);const {rounds}=s.cup.now;assert.equal(rounds[0].length,4);
  const ids=rounds[0].flatMap(t=>[t.a,t.b]);assert.equal(new Set(ids).size,8);for(const r of s.regions)assert.deepEqual(ids.filter(id=>HouseRules.find(s,id).region===r.id).sort(),K.standings(s,r.id).slice(0,2).map(h=>h.id).sort());
  for(const t of rounds[0])assert(HouseRules.find(s,t.a).reputation>=HouseRules.find(s,t.b).reputation);
  assert.equal(K.own(s).week,5);assert(s.news.some(n=>n.own&&/place in the Schools Cup/.test(n.text)));
});
test('a school that does not qualify has nothing to do',()=>{
  const s=fresh();s.school.reputation=0;s.dilemmas.last=1e6;until(s,23);assert(!s.cup.now.rounds.flat().some(t=>[t.a,t.b].includes('ember')));assert(s.cup.now.winner);assert.equal(s.cup.past[0][0],300);
});
test('the underdog sees the order first, and the favourite does not',()=>{
  const f=regional(95),t=C.cupTie(f).tie;assert.equal(me(f),0);assert.deepEqual(t.teams,[null,null]);assert.match(V.page(f,V.start()),/Named after yours/);
  C.sendTeam(f,K.suggest(f,'ember'));assert(t.teams[1].filter(Boolean).length>=3);assert(bout(f));
  const u=regional(30),x=C.cupTie(u).tie;assert.equal(me(u),1);assert.equal(x.teams[0].length,5);assert.equal(x.teams[1],null);const order=[...x.teams[0]];assert(!/Named after yours/.test(V.page(u,V.start())));
  C.sendTeam(u,K.suggest(u,'ember'));assert.deepEqual(x.teams[0],order);
});
test('three wins end a tie, fighters not needed stay fresh, and the purse is paid once',()=>{
  const s=regional(),team=K.suggest(s,'ember');C.sendTeam(s,team);const {tie:t}=C.cupTie(s),money=s.school.money,name=s.school.reputation;
  assert.match(C.eligibility(s,team[4],C.offers(s).find(o=>o.week===5&&!o.booking)),/team for the Schools Cup|recovering|Opponent/);assert.throws(()=>C.cancel(s,bout(s).id),/cannot be called off/);assert.throws(()=>C.advance(s),/Complete/);
  let paid=0,r;for(let i=0;i<3;i++){r=play(s,bout(s),0);paid+=r.income.prize;}
  assert(r.cup.over&&r.cup.won);assert.equal(r.cup.purse,80);assert.equal(s.school.money,money+paid+80);assert(s.school.reputation>name||name>=95);assert.equal(t.winner,'ember');assert.equal(t.bouts.length,3);assert.equal(bout(s),undefined);
  for(const id of team.slice(3))if(id)assert(s.fighters[id].readyWeek<=5);assert.equal(s.history[0].cup,true);
  C.advance(s);assert.equal(s.cup.now.rounds[1].length,2);assert.equal(K.own(s).week,18);
});
test('a loss ends it, and level wins send the favourite through',()=>{
  const s=regional();C.sendTeam(s,K.suggest(s,'ember'));for(let i=0;i<3;i++)play(s,bout(s),1);assert(!K.alive(s,'ember'));assert(s.news.some(n=>n.own&&/knocks it out/.test(n.text)));C.advance(s);assert(!K.own(s));
  for(const [rep,through] of [[95,true],[30,false]]){const d=regional(rep);C.sendTeam(d,K.suggest(d,'ember'));const {tie:t}=C.cupTie(d);while(!t.winner){const b=bout(d);assert(b);play(d,b,null);}assert(t.level||t.teams.flat().includes(null));if(t.level)assert.equal(t.winner==='ember',through);}
});
test('empty places are lost, and nobody at all gives the tie up',()=>{
  const s=regional(),[a,b,c]=K.suggest(s,'ember');C.sendTeam(s,[null,a,null,b,c]);const {tie:t}=C.cupTie(s);if(t.teams[1][0])assert.deepEqual(t.bouts[0],{winner:1,how:'empty'});assert.equal(bout(s).fighterId,a);play(s,bout(s),0);assert.equal(bout(s).fighterId,b);wins(s,2);assert.equal(t.winner,'ember');
  const u=regional();assert.throws(()=>C.sendTeam(u,[null,null,null,null,null]),/at least one/);assert.throws(()=>C.sendTeam(u,[a,a,b,c,null]),/once/);assert.throws(()=>C.sendTeam(u,['nobody',a,b,c,null]),/cannot fight/);
  for(const f of C.roster(u))f.recent.unshift([5,C.rivals(u)[0].id,'win']);const {tie:x}=C.cupTie(u);C.sendTeam(u,[null,null,null,null,null]);assert.notEqual(x.winner,'ember');assert.equal(C.cupTie(u),null);
});
test('tired fighters may be picked, and those with a title match may not',()=>{
  const s=regional();s.fighters.cassian.readyWeek=7;assert(K.available(s,'ember').some(f=>f.id==='cassian'));C.sendTeam(s,['cassian',...K.suggest(s,'ember').filter(id=>id!=='cassian').slice(0,4)]);assert.equal(C.matchup(s,bout(s).id)[0].start.condition,W.RULES.tired.condition);wins(s,1);
  const t=regional();t.titles.bulwark.bout={week:5,a:'cassian',b:C.rivals(t)[0].id,vacant:false,answer:'later',moved:0,at:{}};assert.match(K.barred(t,t.fighters.cassian),/title match/);assert(!K.suggest(t,'ember').includes('cassian'));
});
test('somebody who leaves during a tie leaves an empty place, and nothing gets stuck',()=>{
  const s=regional(),team=K.suggest(s,'ember');C.sendTeam(s,team);const {tie:t}=C.cupTie(s);s.school.treasury=9000;C.release(s,team[0]);assert.equal(t.bouts[0].winner,1);assert.equal(bout(s).fighterId,team[1]);C.retire(s,team[1]);assert.equal(t.bouts.length,2);clear(s);assert(t.winner);C.advance(s);
});
test('a tie nobody looked at is fought by the five strongest when the week ends',()=>{
  const s=regional();C.advance(s);const t=s.cup.now.rounds[0].find(t=>[t.a,t.b].includes('ember'));assert(t.winner);assert.equal(s.week,6);assert(s.history.some(h=>h.cup));assert.equal(s.cup.owed,undefined);
});
test('the place can be given up until the first tie begins',()=>{
  const s=fresh();s.school.reputation=95;until(s,2);const other=K.foe(s,K.own(s).tie);assert.match(C.declineCup(s),/takes your place/);assert.equal(K.own(s),null);const t=s.cup.now.rounds[0].find(t=>[t.a,t.b].includes(other));assert.notEqual(t.a,t.b);assert.throws(()=>C.declineCup(s),/no longer/);
  const u=regional();assert(!K.mayDecline(u));
});
test('winning the Cup pays 400 in all, and a lost final starts a grudge',()=>{
  const s=regional();let purse=0,r;
  for(const week of [5,18,21]){until(s,week);s.school.reputation=95;assert(C.cupTie(s),'tie in week '+week);C.sendTeam(s,K.suggest(s,'ember'));for(let b;b=bout(s);){r=play(s,b,0);purse+=r.cup.purse;}}
  assert.equal(purse,400);assert.equal(s.cup.now.winner,'ember');assert.deepEqual(s.cup.past[0].slice(0,2),[300,'ember']);assert(HouseRules.heat(s,s.school,s.schools[s.cup.past[0][2]])>=1);assert.equal(H.school(s,s.school).schoolsCups.length,1);assert.match(V.page(s,V.start()),/Your school won the Schools Cup/);assert.match(V.result(s,r.cup),/wins the Schools Cup/);
  assert(W.RULES);const st=storage();C.persist(s,st);assert.deepEqual(C.load(st).cup,s.cup);
});
test('a good answer beats a careless one, and rivals answer well but not perfectly',()=>{
  const s=fresh();let blind=0,smart=0,n=0,seed=1;const rng=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},hs=Object.values(s.schools).filter(h=>K.available(s,h.id).length>=5);
  const value=(a,b)=>K.odds(a.map((id,i)=>K.chance(s,s.fighters[id],s.fighters[b[i]])));
  for(const x of hs)for(const y of hs)if(x!==y){const a=K.suggest(s,x.id),b=K.answer(s,y.id,a,rng);assert.equal(new Set(b).size,5);blind+=value(K.suggest(s,y.id),a);smart+=value(b,a);n++;}
  assert(smart/n>blind/n+.03,blind/n+' '+smart/n);assert(smart/n<.72,'still beatable');assert(Math.abs(K.odds([.5,.5,.5,.5,.5])-.5)<1e-9);
});
test('rivals in a tie are kept for it, and never fight twice in a week',()=>{
  const s=regional(95);for(const o of C.offers(s))if(!o.booking)assert(!K.kept(s,o.week).has(o.opponentId));
  while(s.week<46){const before=s.week;C.advance(s);for(const f of Object.values(s.fighters))assert(f.recent.filter(r=>r[0]===before).length<=1,f.name);clear(s);}
});
test('careers from before the Cup join at the next week 2, and damaged saves are refused',()=>{
  const s=fresh();delete s.cup;s.week=9;const st=storage();C.persist(s,st);const n=C.load(st);assert.deepEqual(n.cup,{now:null,past:[]});assert.equal(K.nextNaming(n),26);assert(!bad.test(V.page(n,V.start())));
  const u=regional();C.sendTeam(u,K.suggest(u,'ember'));wins(u,1);C.persist(u,st);const v=C.load(st);assert.deepEqual(v.cup,u.cup);assert(bout(v));u.cup.now.rounds[0][0].a='nobody';C.persist(u,st);assert.throws(()=>C.load(st),/not recognized/);
});
test('the page always says where you stand and what to do next',()=>{
  const seen=new Set(),view=V.start();
  for(const rep of [95,30,0]){
    const s=rep?regional(rep):fresh();if(!rep)s.school.reputation=0;
    const look=()=>{const html=V.page(s,view)+V.note(s)+FV.page(s,FV.start())+EV.short(s)+EV.page(s),scene=V.stage(s);assert(!bad.test(html),'week '+s.week+' '+html.match(/.{60}(undefined|NaN|null|\[object).{40}/)?.[0]);assert.match(html,/class="tour-lead".*?class="primary"/);assert(html.match(/aria-current="step"/g)?.length===1||s.cup.now?.winner);assert(scene.fighters.length<=scene.poses.length);seen.add(html.match(/<h2>(.*?)<\/h2>/)[1]);};
    while(s.week<28){look();if(C.cupTie(s)){C.sendTeam(s,V.ready(s,view));look();while(bout(s)){play(s,bout(s),rep===95?0:1);look();}}clear(s);C.advance(s);}
  }
  const all=[...seen].join('\n');for(const x of [/Name your team/,/Your school meets/,/You lead 2–0/,/You are behind/,/Level at 0–0/,/Your school goes on/,/Your school won/,/school is out/,/no place this year/,/Climb into|in line for/])assert.match(all,x);
});
test('putting a fighter in a place swaps with whoever is there',()=>{
  assert.deepEqual(V.put(['a','b','c',null,null],0,'c'),['c','b','a',null,null]);assert.deepEqual(V.put(['a','b','c',null,null],1,'z'),['a','z','c',null,null]);assert.deepEqual(V.put(['a','b','c',null,null],3,'a'),[null,'b','c','a',null]);
});
