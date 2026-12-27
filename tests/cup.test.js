const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),B=require('../titles'),H=require('../history'),HV=require('../history-view'),V=require('../cup-view'),FV=require('../fights-view'),EV=require('../events-view'),HouseRules=require('../schools'),K=require('../cup'),C=require('../career');
const WORLD=C.fresh(3),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const bad=/undefined|NaN|null|\[object/;
const play=(s,b,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,b.id),()=>.4));m.winner=winner;return C.complete(s,b.id,m);};
const clear=s=>{for(let b;b=C.due(s)[0];)C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4)));};
const until=(s,week)=>{while(s.week<week){clear(s);C.advance(s);}};
const bout=s=>C.due(s).find(b=>b.cup);
const me=s=>K.side(s,C.cupTie(s).tie);
// Gives the player's school a season: n fighters who each beat three strong opponents, or lose to three weak ones.
function season(s,n=8,result=0){
  const foes=C.rivals(s).slice(0,3);
  C.roster(s).slice(0,n).forEach(f=>foes.forEach((o,i)=>s.race.log.push([s.week-1-i,f.id,o.id,'ember',o.schoolId,result,500,result?300:900])));
}
// The week of the quarterfinal with the player's school in it, as the seed asked for.
function quarter(seed=1){
  const s=fresh();s.dilemmas.last=1e6;for(const f of C.roster(s))f.contract.until=320;
  while(C.roster(s).length<9)W.sign(s,C.market(s).filter(f=>f.retireWeek===null&&!f.bid).sort((a,b)=>E.overall(a)-E.overall(b)).pop(),s.school,3);
  until(s,17);season(s);until(s,18);const c=s.cup.now,i=c.seeds.indexOf('ember'),other=c.seeds[seed-1];assert(i>=0);
  // Trade places with whoever has that seed.
  c.seeds[i]=other;c.seeds[seed-1]='ember';for(const t of c.rounds[0])for(const k of 'ab')t[k]=t[k]==='ember'?other:t[k]===other?'ember':t[k];
  s.race.pick.field=[...c.seeds];s.race.past[0][1]=[...c.seeds];
  // The other school can fill every place, whatever its luck in this world.
  const foe=HouseRules.find(s,K.foe(s,K.own(s).tie)),free=C.market(s).filter(f=>f.retireWeek===null&&!f.bid);while(K.available(s,foe.id).length<7)W.sign(s,free.pop(),foe,3);
  until(s,19);assert(C.cupTie(s));return s;
}
// Lets the player's side choose what looks best until two people meet.
const name=s=>{for(let a;a=C.cupTie(s)&&K.asked(s);)C.cupChoose(s,K.choices(s,a.x.tie,a.me)[0]);return bout(s);};
const wins=(s,n,winner=0)=>{let r;for(let i=0;i<n&&C.cupTie(s);i++){name(s);if(bout(s))r=play(s,bout(s),winner);}return r;};

test('every past year had a Cup with one winner, and it is in the history',()=>{
  const s=fresh(),won=K.wins(s);assert(won.length>=W.RULES.pastYears);assert(new Set(won.map(w=>w.school)).size>=5,'no school owns the Cup');assert(won.every(w=>w.school!==w.beat&&HouseRules.find(s,w.school)));
  assert.equal(new Set(won.map(w=>w.year)).size,won.length);assert(!won.some(w=>w.school==='ember'));
  const last=won[0],h=s.schools[last.school];assert.deepEqual(H.year(s,last.year).schoolsCup,last);assert(H.school(s,h).schoolsCups.length>0);assert.match(V.honours(s,h.id),/Schools Cups won/);
  assert.match(HV.page(s,{past:'years'}),/Schools Cup: /);assert(!bad.test(HV.page(s,{past:'ages'})));
});
test('the eight chosen on selection day are drawn by seed',()=>{
  const s=fresh();until(s,17);season(s);assert.equal(s.cup.now?.winner??'x',s.cup.past[0][1]);until(s,18);
  const {seeds,rounds}=s.cup.now;assert.deepEqual(seeds,s.race.pick.field);assert.equal(new Set(seeds).size,8);assert(seeds.includes('ember'));
  assert.deepEqual(rounds[0].map(t=>[K.seed(s,t.a),K.seed(s,t.b)]),[[1,8],[4,5],[2,7],[3,6]]);for(const r of s.regions)assert(seeds.some(id=>HouseRules.find(s,id).region===r.id));
  assert.equal(K.own(s).week,19);
});
test('a school that does not qualify has nothing to do, and the Cup is over in three weeks',()=>{
  const s=fresh();s.dilemmas.last=1e6;until(s,17);season(s,8,1);until(s,22);assert(!s.cup.now.seeds.includes('ember'));assert(s.cup.now.winner);assert.equal(s.cup.past[0][0],300);assert.equal(s.cup.now.rounds.length,3);
});
test('the schools take turns, the lower seed first, and the seals are named before anything else',()=>{
  const high=quarter(1);assert.equal(me(high),0);let a=K.asked(high);assert.equal(a.kind,'seal');const {tie:t}=C.cupTie(high);
  // The other school has written its name down already, and nothing on the page says which.
  assert(t.seal[1]);const secret=high.fighters[t.seal[1]].name;assert(!V.page(high,V.start()).includes(secret)||/Who .* could send/.test(V.page(high,V.start())));
  const mine=K.choices(high,t,0);C.cupChoose(high,mine[0]);assert.equal(t.seal[0],mine[0]);assert.throws(()=>C.cupChoose(high,mine[0]),/cannot take a place/);
  a=K.asked(high);assert.equal(a.kind,'answer');assert.equal(a.against,t.teams[1][0]);C.cupChoose(high,mine[1]);assert.deepEqual([bout(high).fighterId,bout(high).opponentId],[mine[1],t.teams[1][0]]);
  play(high,bout(high),0);if(!C.cupTie(high))return;a=K.asked(high);assert.equal(a.kind,'present');
  const low=quarter(8);assert.equal(me(low),1);C.cupChoose(low,K.choices(low,C.cupTie(low).tie,1)[0]);assert.equal(K.asked(low).kind,'present');
  assert.deepEqual([0,1,2,3].map(K.opener),[1,0,1,0]);
});
test('three wins end a tie, whoever was sealed stays fresh, and the purse is paid once',()=>{
  const s=quarter(),money=s.school.money,rep=s.school.reputation;name(s);const {tie:t}=C.cupTie(s),sealed=t.seal[0];
  assert.throws(()=>C.cancel(s,bout(s).id),/cannot be called off/);assert.throws(()=>C.advance(s),/Complete/);
  let paid=0,r;while(!t.winner){name(s);r=play(s,bout(s),0);paid+=r.income.prize;}
  assert(r.cup.over&&r.cup.won);assert.equal(r.cup.purse,80);assert.equal(s.school.money,money+paid+80);assert(s.school.reputation>rep||rep>=95);assert.equal(t.winner,'ember');assert(t.bouts.length>=3);assert.equal(bout(s),undefined);
  assert(!s.fighters[sealed].recent.some(x=>x[0]===19));assert.equal(s.history[0].cup,true);
  C.advance(s);assert.equal(s.cup.now.rounds[1].length,2);assert.equal(K.own(s).week,20);
});
test('at two wins each the seals are broken, and level wins send the higher seed through',()=>{
  const s=quarter();for(const w of [0,1,0,1]){name(s);play(s,bout(s),w);}
  const {tie:t}=C.cupTie(s);assert.deepEqual([bout(s).fighterId,bout(s).opponentId],t.seal);assert.match(V.page(s,V.start()),/seals are broken/i);play(s,bout(s),1);assert.notEqual(t.winner,'ember');assert(s.news.some(n=>n.own&&/knocks it out/.test(n.text)));
  for(const [seed,through] of [[1,true],[8,false]]){const d=quarter(seed);const {tie:t}=C.cupTie(d);while(!t.winner){name(d);play(d,bout(d),null);}assert(t.level||t.teams.flat().includes(null));if(t.level)assert.equal(t.winner==='ember',through);}
});
test('somebody already used or sealed cannot be chosen, nor can a stranger',()=>{
  const s=quarter();name(s);const {tie:t}=C.cupTie(s),[first]=t.teams[0];play(s,bout(s),0);if(!K.asked(s))return;
  for(const id of [first,t.seal[0],'nobody',C.rivals(s)[0].id])assert.throws(()=>C.cupChoose(s,id),/cannot take a place/);
  const u=quarter();for(const f of C.roster(u))f.recent.unshift([19,C.rivals(u)[0].id,'win']);assert.deepEqual(K.available(u,'ember'),[]);C.advance(u);assert(!K.alive(u,'ember'));
});
test('tired fighters may be chosen, and those with a title match may not',()=>{
  const s=quarter(),a=K.asked(s),[one,two]=K.choices(s,a.x.tie,a.me);C.cupChoose(s,one);s.fighters[two].readyWeek=21;assert(K.available(s,'ember').some(f=>f.id===two));
  C.cupChoose(s,two);assert.equal(C.matchup(s,bout(s).id)[0].start.condition,W.RULES.tired.condition);
  const t=quarter(),f=C.roster(t)[0];t.titles.bulwark.bout={week:19,a:f.id,b:C.rivals(t)[0].id,vacant:false,answer:'later',moved:0,at:{}};assert.match(K.barred(t,f),/title match/);assert(!K.available(t,'ember').includes(f));
});
test('somebody who leaves during a tie leaves an empty place, and nothing gets stuck',()=>{
  const s=quarter();name(s);const {tie:t}=C.cupTie(s);s.school.treasury=9000;C.retire(s,t.teams[0][0]);assert.equal(t.bouts[0].winner,1);
  if(C.cupTie(s)){const sealed=t.seal[0];C.retire(s,sealed);assert.equal(t.seal[0],'');C.finishTie(s);}assert(t.winner);C.advance(s);
});
test('a tie nobody looked at is fought when the week ends',()=>{
  const s=quarter();C.advance(s);const t=s.cup.now.rounds[0].find(t=>[t.a,t.b].includes('ember'));assert(t.winner);assert.equal(s.week,20);assert(s.history.some(h=>h.cup));assert.equal(s.cup.owed,undefined);
});
test('the place can be given up until the first tie begins',()=>{
  const s=fresh();until(s,17);season(s);until(s,18);const x=K.own(s).tie,other=K.foe(s,x);assert.match(C.declineCup(s),/takes your place/);assert.equal(K.own(s),null);const t=s.cup.now.rounds[0].find(t=>[t.a,t.b].includes(other));assert.notEqual(t.a,t.b);assert(!s.cup.now.seeds.includes('ember'));assert.throws(()=>C.declineCup(s),/no longer/);
  const u=quarter();assert(!K.mayDecline(u));
});
test('winning the Cup pays 400 in all, and a lost final starts a grudge',()=>{
  const s=quarter();let purse=0,r;
  for(const week of [19,20,21]){until(s,week);assert(C.cupTie(s),'tie in week '+week);const {tie:t}=C.cupTie(s),first=t.a==='ember'?0:1;while(!t.winner){name(s);if(!bout(s))break;r=play(s,bout(s),0);purse+=r.cup.purse;}assert.equal(first,me0(t));}
  assert.equal(purse,400);assert.equal(s.cup.now.winner,'ember');assert.deepEqual(s.cup.past[0].slice(0,2),[300,'ember']);assert(HouseRules.heat(s,s.school,s.schools[s.cup.past[0][2]])>=1);assert.equal(H.school(s,s.school).schoolsCups.length,1);assert.match(V.page(s,V.start()),/Your school won the Schools Cup/);assert.match(V.result(s,r.cup),/wins the Schools Cup/);
  const st=storage();C.persist(s,st);assert.deepEqual(C.load(st).cup,s.cup);
});
const me0=t=>t.a==='ember'?0:1;
test('rivals choose well but not always the same, and seal more than their best',()=>{
  const s=quarter(),t=s.cup.now.rounds[0].find(t=>![t.a,t.b].includes('ember'));let seed=1;const rng=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  t.seal=[null,null];const seals=new Set(Array.from({length:30},()=>K.choices(s,t,0,rng)[0]));assert(seals.size>1&&seals.size<=6);
  // Advice is the same every time and never names somebody who cannot fight.
  assert.deepEqual(K.choices(s,t,0),K.choices(s,t,0));const can=new Set(K.available(s,t.a).map(f=>f.id));assert(K.choices(s,t,0).every(id=>can.has(id)));
  t.seal=['',''];const strongest=K.available(s,t.a)[0].id;t.teams=[[],[K.available(s,t.b).at(-1).id]];assert.notEqual(K.choices(s,t,0)[0],strongest,'the best is not spent on the weakest');
});
test('rivals in a tie are kept for it, and never fight twice in a week',()=>{
  const s=quarter();for(const o of C.offers(s))if(!o.booking)assert(!K.kept(s,o.week).has(o.opponentId));
  while(s.week<46){const before=s.week;C.advance(s);for(const f of Object.values(s.fighters))assert(f.recent.filter(r=>r[0]===before).length<=1,f.name);clear(s);}
});
test('careers under the old rules join the race, and damaged saves are refused',()=>{
  const s=fresh();until(s,9);const fought=s.race.log.length;delete s.race;s.cup.now={year:300,rounds:[[{a:'ember',b:s.cup.past[0][1],teams:[null,null],bouts:[],winner:null,level:false}]],winner:null};
  const st=storage();C.persist(s,st);const n=C.load(st);assert.equal(n.cup.now,null);assert.equal(K.nextNaming(n),18);assert(n.race.log.length>fought*.8&&n.race.log.length<=fought*1.05,n.race.log.length+' of '+fought);assert(!bad.test(V.page(n,V.start())));until(n,20);assert(n.cup.now.seeds);
  const u=quarter();wins(u,1);C.persist(u,st);const v=C.load(st);assert.deepEqual(v.cup,u.cup);assert.deepEqual(v.race,u.race);u.cup.now.rounds[0][0].a='nobody';C.persist(u,st);assert.throws(()=>C.load(st),/not recognized/);
});
test('the page asks for a sealed name, then for one fighter at a time',()=>{
  const s=quarter(),page=x=>{const html=V.page(s,{...V.start(),...x});assert(!bad.test(html));return html;};
  assert.match(page(),/Whom do you keep for the end/);const [first]=K.choices(s,C.cupTie(s).tie,0);assert.match(page({pick:first}),new RegExp('data-cup-choose="'+first+'"'));
  C.cupChoose(s,first);assert(!page().includes('data-race="pick:'+first+'"'),'a sealed fighter is not offered');assert(/You present a fighter|You answer|Your answer|Who answers/i.test(page()),page().slice(0,900));
  name(s);assert.match(page(),/match 1 of 5/);assert.match(V.note(s),/Schools Cup this week/);
  // Nobody learns what the other school sealed.
  const t=C.cupTie(s).tie,hidden=t.seal[1];if(hidden)assert(!page().split('The tie so far')[1].split('</ol>')[0].includes(hidden));
});
test('names from a save are escaped on the Cup page',()=>{
  const s=quarter();for(const f of Object.values(s.fighters))f.name='<b>&';for(const h of Object.values(s.schools))h.name='<i>&';wins(s,2);for(const tab of ['rank','mine','line','cup'])assert(!/<b>&|<i>&/.test(V.page(s,{...V.start(),tab})));
});
