const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),M=require('../economy'),W=require('../world'),B=require('../titles'),Tour=require('../tournament-view'),Ring=require('../circuits'),T=require('../tournaments'),C=require('../career');
const WORLD=C.fresh(2),fresh=()=>structuredClone(WORLD);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const play=(s,b,winner)=>{const m=E.run(E.createMatch(...C.matchup(s,b.id),()=>.4));m.winner=winner;return C.complete(s,b.id,m);};
const clear=(s,winner)=>{for(const b of C.due(s))winner===undefined?C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4))):play(s,b,winner);};
const until=(s,week,winner)=>{while(s.week<week){clear(s,winner);C.advance(s);}};
// One of the player's fighters who leads every ranking on a circuit.
function star(s,id,circuit,rating=3500){const f=s.fighters[id];f.record.win=5;f.seasons=[[299,5,0,0,70]];f.rating=rating;f.recent=[[s.week,C.rivals(s)[0].id,'win']];f.circuit=circuit;f.contract.until=320;return f;}
const booking=(s,id)=>s.bookings.find(b=>b.tour&&b.status==='booked'&&[b.fighterId,b.opponentId].includes(id));
// The week of the draw, with a leading fighter on the Grand circuit.
function drawn(circuit=2,id='cassian'){const s=fresh();s.dilemmas.last=1e6;star(s,id,circuit);until(s,T.RULES.draw);return s;}

test('every past year had tournaments, and each has one winner',()=>{
  const s=fresh(),won=T.wins(s,()=>true);assert(won.length>30);assert(won.every(x=>s.fighters[x.id]&&s.fighters[x.beat]&&x.id!==x.beat));
  assert.equal(new Set(won.map(x=>x.year+x.key)).size,won.length);assert(!won.some(x=>x.id==='cassian'));
  assert.equal(new Set(Array.from({length:6},(_,i)=>T.keys(300+i)[1])).size,6,'each class has its turn');
});
test('the draw gives eight places by ranking, one per fighter, and separates teammates',()=>{
  const s=drawn();assert.equal(s.tours.now.length,4);const all=s.tours.now.flatMap(t=>t.field);assert.equal(new Set(all).size,32);
  for(const t of s.tours.now){assert.equal(t.field.length,8);assert.equal(t.year,300);assert.deepEqual(Object.values(t.seeds).sort(),[1,2,3,4,5,6,7,8]);if(!T.isClass(t.key))assert(t.field.every(id=>s.fighters[id].circuit<=T.kind(t.key).circuit||t.key==='imperial'));else assert(t.field.every(id=>s.fighters[id].loadout===t.key));}
  // A field with two and with three from one school.
  const ids=s.tours.now[2].field.slice(),x=structuredClone(s);ids.forEach((id,i)=>{x.fighters[id].schoolId='s-'+(i+1);});
  const half=(slots,id)=>slots.indexOf(id)>>2,plain=T.bracket(x,ids);assert.deepEqual(plain,[0,7,3,4,1,6,2,5].map(i=>ids[i]));assert.notEqual(half(plain,ids[0]),half(plain,ids[1]));
  x.fighters[ids[7]].schoolId='s-1';const two=T.bracket(x,ids);assert.notEqual(half(two,ids[0]),half(two,ids[7]));
  x.fighters[ids[3]].schoolId='s-1';const three=T.bracket(x,ids),slot=i=>three.indexOf(ids[i])>>1;assert.equal(new Set([slot(0),slot(3),slot(7)]).size,3,'never in the first round');
});
test('a place becomes a booking that keeps its week free',()=>{
  const s=drawn(),b=booking(s,'cassian');assert.equal(b.week,11);assert.equal(s.week,8);const t=T.find(s,'cassian');
  const o=C.offers(s).find(o=>o.week===11&&o.circuit===2&&!o.booking);assert.match(C.eligibility(s,'cassian',o),/match that week|recovering/);
  assert(!C.offers(s).some(o=>!o.booking&&T.entrants(s).has(o.opponentId)));assert(s.news.some(n=>n.own&&/Tournament/.test(n.text)));assert(T.playing(s,'cassian',13));assert(!T.playing(s,'cassian',12));
  assert.equal(b.tour,t.key);
});
test('a winner goes through three rounds, takes the purse and earns a title match',()=>{
  const s=drawn(3),f=s.fighters.cassian;assert.equal(T.find(s,'cassian').key,'imperial');let last;
  for(const week of [11,13,15]){until(s,week);const b=booking(s,'cassian');assert(b,'round in week '+week);assert.equal(b.week,week);const money=s.school.money;last=play(s,b,b.fighterId==='cassian'?0:1);if(week===15)assert.equal(s.school.money,money+last.income.prize+250);clear(s);}
  assert(last.tour.won);assert.equal(last.income.purse,250);assert.equal(T.wins(s,x=>x.id==='cassian').length,1);assert.equal(s.titles.grand.shot,'cassian');assert.equal(s.history.find(h=>h.fighterId==='cassian').through,'cassian');
  f.rating=1100;f.circuit=2;f.titleWait=2;assert.equal(B.contenders(s,'grand')[0].id,'cassian');assert.equal(B.contenders(s,'grand')[0].error,'');
  s.titles.grand.bout=null;for(const k of B.KEYS)if(k!=='grand')s.titles[k].bout=null;B.arrange(s,'grand',s.week+3);assert([s.titles.grand.bout.a,s.titles.grand.bout.b].includes('cassian'));assert.equal(s.titles.grand.shot,null);
});
test('a loser is out and free to fight again, and a draw sends the higher seed through',()=>{
  const s=drawn();until(s,11);const b=booking(s,'cassian'),other=b.opponentId;play(s,b,1);assert.equal(T.find(s,'cassian'),undefined);assert(!T.playing(s,'cassian',13));assert(T.alive(s.tours.now.find(t=>t.key===b.tour),other));
  const d=drawn();until(d,11);const c=booking(d,'cassian'),t=T.find(d,'cassian'),r=play(d,c,null);assert.equal(r.outcome,'draw');assert.equal(r.tour.how,'draw');assert.equal(t.seeds[r.tour.winner],Math.min(t.seeds[c.fighterId],t.seeds[c.opponentId]));
});
test('withdrawing passes the place on before the start, and gives a walkover later',()=>{
  const s=drawn(),t=T.find(s,'cassian'),seed=t.seeds.cassian;assert.match(C.cancel(s,booking(s,'cassian').id),/withdraws .* takes the free place/);assert(!t.field.includes('cassian'));assert.equal(t.field.length,8);assert(Object.values(t.seeds).includes(seed));assert.equal(booking(s,'cassian'),undefined);
  const u=drawn(),v=T.find(u,'cassian');until(u,11);const b=booking(u,'cassian');assert.match(C.cancel(u,b.id),/walk|goes through|withdraws/);assert.equal(v.rounds[0].find(x=>[x.a,x.b].includes('cassian')).how,'walkover');clear(u);C.advance(u);
});
test('somebody who has not recovered begins a round tired, and it still goes ahead',()=>{
  const s=drawn();until(s,11);const b=booking(s,'cassian');s.fighters.cassian.readyWeek=12;assert(C.tired(s,b,'cassian'));assert.equal(C.matchup(s,b.id)[0].start.condition,W.RULES.tired.condition);
  play(s,b,0);assert(s.fighters.cassian.readyWeek>11);
});
test('releasing or retiring an entrant never leaves a match nobody can finish',()=>{
  const s=drawn();C.retire(s,'cassian');assert.equal(booking(s,'cassian'),undefined);assert(s.tours.now.every(t=>!t.field.includes('cassian')||!T.alive(t,'cassian')));until(s,17);assert(s.tours.now.every(t=>t.winner));
  const u=drawn();u.school.treasury=9000;C.release(u,'cassian');assert.equal(booking(u,'cassian'),undefined);until(u,17);assert(u.tours.now.every(t=>t.winner));
});
test('teammates can meet, and one of them goes through',()=>{
  const s=drawn();const t=T.find(s,'cassian'),b=t.rounds[0].find(b=>[b.a,b.b].includes('cassian')),other=b.a==='cassian'?b.b:b.a;
  s.fighters[other].schoolId=null;s.fighters[other].contract=null;s.fighters[other].retireWeek=null;C.join(s,other,3);const k=s.bookings.filter(k=>k.tour===t.key&&k.week===11&&[k.fighterId,k.opponentId].includes('cassian'));assert.equal(k.length,1);
  until(s,11);play(s,k[0],1);assert.equal(b.winner,k[0].opponentId);
});
test('a title match waits for a tournament round',()=>{
  const s=drawn(),k='bulwark';s.titles[k].bout=null;s.fighters.cassian.titleWait=0;
  // Somebody has to hold the title for Cassian to challenge.
  if(!s.titles[k].holder)Object.assign(s.titles[k],{holder:C.rivals(s).find(f=>f.loadout===k&&!T.entrants(s).has(f.id)).id,since:1});
  s.fighters[s.titles[k].holder].retireWeek=null;B.arrange(s,k,11);const t=s.titles[k].bout;
  if([t.a,t.b].includes('cassian')){B.open(s,(id,week)=>T.playing(s,id,week));assert.equal(t.week,12);assert.equal(t.moved,0);}else assert.fail('cassian should challenge');
});
test('a career from before tournaments waits for the next draw, and saves keep brackets',()=>{
  const s=fresh();delete s.tours;for(const k of B.KEYS)delete s.titles[k].shot;s.week=9;const st=storage();C.persist(s,st);const n=C.load(st);assert.deepEqual(n.tours,{now:[],past:[]});assert.equal(n.titles.grand.shot,null);assert.equal(T.nextDraw(n),32);
  const u=drawn(),su=storage();C.persist(u,su);const v=C.load(su);assert.deepEqual(v.tours,u.tours);until(v,17);assert(v.tours.now.every(t=>t.winner));
  u.tours.now[0].field[0]='nobody';C.persist(u,su);assert.throws(()=>C.load(su),/not recognized/);
});
test('matches higher up the ladder have better opponents and teach more',()=>{
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,s=fresh(),level=[0,1,2,3].map(c=>mean(C.offers(s).filter(o=>o.circuit===c).map(o=>E.overall(s.fighters[o.opponentId]))));
  assert(level[0]+4<level[1]&&level[1]+3<level[2]&&level[2]<level[3],level.join(' '));
  assert.deepEqual([0,1,2,3].map(circuit=>Ring.xp({circuit},'win')),[25,40,63,91]);assert.equal(Ring.xp({circuit:Ring.EXHIBITION},'win'),38);
  s.fighters.cassian.circuit=2;const o=C.offers(s).find(o=>o.circuit===2),b=C.book(s,'cassian',o.id),xp=s.fighters.cassian.xp;s.week=o.week;s.fighters[o.opponentId].readyWeek=1;const gap=E.overall(s.fighters[o.opponentId])-E.overall(s.fighters.cassian),earned=Ring.xp(o,'win',gap);assert.equal(play(s,b,0).earned,earned);assert(earned>63,'somebody better teaches more');assert.equal(s.fighters.cassian.xp,xp+earned);
});
test('the tournament page always says where you stand and what to do next',()=>{
  const s=fresh(),seen=new Set(),view={},bad=/undefined|NaN|null|\[object/;
  const look=()=>{const html=Tour.page(s,view),scene=Tour.stage(s);assert(!bad.test(html),'week '+s.week+' '+html.match(/.{40}(undefined|NaN|null|\[object).{40}/)?.[0]);
    seen.add(html.match(/class="tour-lead".*?class="eyebrow">(.*?)<\/p><h2>(.*?)<\/h2>/).slice(1).join(' ').replace(/\d+/g,'#').replace(/[A-Z][a-z]+ (?=[A-Z][a-z]+ (is|goes|won|fights))/,''));
    assert.match(html,/class="tour-lead".*?class="primary"/);assert.equal(html.match(/aria-current="step"/g).length,1);assert.equal(html.match(/data-tour="[a-z]+" aria-pressed="true"/g).length,1);
    assert(scene.sign&&scene.fighters.every(f=>f.name)&&scene.fighters.length<=scene.poses.length);};
  s.dilemmas.last=1e6;['cassian','tavia','maro'].forEach((id,i)=>star(s,id,2,2500-i));
  // Cassian wins everything in the first year, and everybody loses in the second.
  while(s.week<44){look();for(const b of C.due(s)){const own=C.inSchool(s,b.fighterId)?0:1,first=s.week<24&&[b.fighterId,b.opponentId].includes('cassian');play(s,b,first?(b.fighterId==='cassian'?0:1):1-own);look();}C.advance(s);}
  const all=[...seen].join('\n');for(const x of [/The draw/,/fights now/,/up next/,/in the final/,/time for the final/,/goes on/,/all four are decided/,/won the/,/are out|Nobody of yours/])assert.match(all,x);
});
