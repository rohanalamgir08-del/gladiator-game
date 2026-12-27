const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../career.js'),W=require('../world.js'),P=require('../people.js'),E=require('../engine.js'),M=require('../economy.js'),L=require('../laurels.js'),Interest=require('../interest.js'),V=require('../feast-view.js'),FV=require('../fighter-view.js'),HV=require('../history-view.js');
// The last week of the first year, with nothing left to fight.
const quiet=s=>{for(const b of C.due(s))b.status='missed';if(C.cupTie(s))C.declineCup(s);};
const LAST=C.fresh(1);while(!C.yearEnds(LAST)){quiet(LAST);C.advance(LAST);}quiet(LAST);
const last=()=>structuredClone(LAST),bad=/undefined|NaN|null|\[object/;

test('closing a year and then opening the next is the same as doing both at once',()=>{
  const a=last(),b=last();C.advance(a);C.closeYear(b);assert(b.feast);assert.equal(b.week,24);C.advance(b);assert.equal(b.feast,undefined);assert.deepEqual(a,b);
  assert.throws(()=>C.closeYear(b),/not over/);
});
test('while a year is closed its wages are paid, its matches are over, and contracts can still be renewed',()=>{
  const s=last();C.closeYear(s);assert.throws(()=>C.closeYear(s),/not over/);assert.equal(M.spare(s),Math.round(s.school.money));
  for(const o of C.offers(s).filter(o=>o.week===s.week))for(const f of C.roster(s))assert(C.eligibility(s,f.id,o));
  const f=C.talks(s).find(f=>!C.terms(s,f.id,1).error);assert(f);C.sign(s,f.id,1);const leaving=C.talks(s).map(x=>x.id);
  // It can be put away in the middle.
  const again=C.open(C.pack(s));assert.deepEqual(again.feast,s.feast);C.advance(again);
  assert(C.inSchool(again,f.id));assert(leaving.length&&leaving.every(id=>!C.inSchool(again,id)));
});
test('every year has its laurels, they go to those who earned them, and profiles and history keep them',()=>{
  const s=last(),year=P.yearOf(s.week);C.closeYear(s);const given=structuredClone(s.term.laurels);
  const [id]=given.gladiator,points=Object.keys(s.fighters).filter(x=>L.line(s.fighters[x],year)).map(x=>L.score(s,x,year));
  assert.equal(L.score(s,id,year),Math.max(...points));
  if(given.newcomer)assert.equal(s.fighters[given.newcomer[0]].seasons.length,1);
  assert(given.rise[3]>given.rise[2]);assert(given.upset[4]>given.upset[3]);
  C.advance(s);assert.deepEqual(s.years.at(-1).laurels,given);assert.equal(s.years.at(-1).best[0],id);assert(L.won(s,id).some(x=>x.year===year&&x.key==='gladiator'));
  assert.match(FV.career(s,C.fighter(s,id)),/Gladiator of the Year/);const page=HV.page(s,{past:'years'});assert.match(page,/Upset of the Year/);assert(!bad.test(page));
  assert(s.years.slice(1).every(y=>y.laurels.gladiator&&y.laurels.people));
});
test('careers end with a year, after enough notice, and title holders leave in the year they held it',()=>{
  for(const [week,day] of [[1,25],[13,25],[19,25],[20,49],[24,49],[25,49]])assert.equal(P.lastDay(week),day,'week '+week);
  const s=last();for(const f of Object.values(s.fighters))for(const m of f.moves)if(m.type==='retired')assert.equal(P.weekOfYear(m.week),P.YEAR_WEEKS);
  const f=C.roster(s)[0];Object.assign(f,{retireWeek:25});s.titles.grand={...s.titles.grand,holder:f.id,since:20,defenses:1,bout:null};
  C.closeYear(s);assert.equal(f.status,'retired');assert.deepEqual(s.term.farewells,[f.id]);assert.equal(s.titles.grand.holder,null);assert.equal(s.titles.grand.reigns[0][3],24);
  assert(V.steps(s).includes('farewell'));assert.match(V.page(s,{step:'farewell',steps:V.steps(s)}),/wooden sword/);
});
test('an older career gets a year so far and last seasons that end with a year',()=>{
  const s=last(),f=C.roster(s)[0];delete s.term;for(const y of s.years)delete y.laurels;f.retireWeek=30;
  const now=C.open(C.pack(s));assert.equal(now.fighters[f.id].retireWeek,49);assert(now.term);C.closeYear(now);
  assert(now.term.laurels.gladiator);assert(!bad.test(V.page(now,{step:'year',steps:V.steps(now)})));C.advance(now);assert(!bad.test(HV.page(now,{past:'years'})));
});
test('free agency goes round by round: offers are open, the player comes first, and the rest sign when a round ends',()=>{
  const s=last(),all=last();C.closeYear(s);C.openYear(s);assert.equal(s.fair.round,1);assert.equal(P.weekOfYear(s.week),1);assert.throws(()=>C.advance(s),/free agency/);
  const start=C.market(s).length;let taken=null,rivals=0;
  for(let round=1;round<=C.FAIR.rounds;round++){
    const open=C.market(s).filter(f=>Interest.bid(s,f)?.week===s.week);assert(new Set(open.map(f=>f.bid.schoolId)).size===open.length,'one offer from each school');
    if(!taken){taken=open.find(f=>C.terms(s,f.id,1,{extra:true}).error==='');if(taken)C.sign(s,taken.id,1,{extra:true});}
    const saved=C.open(C.pack(s));assert.deepEqual(saved.fair,s.fair);
    C.nextRound(s);const signed=s.fair?.signed||[];rivals+=signed.length;for(const [id,home] of signed)assert.equal(s.fighters[id].schoolId,home);
    for(const f of open)assert(f===taken||f.schoolId||f.bid?.week!==s.week||s.fair,'no offer outlives its round');
  }
  assert(taken&&C.inSchool(s,taken.id));assert(rivals>0);assert(!s.fair);assert(C.market(s).length<start&&C.market(s).length>5);assert(C.roster(s).length>=W.RULES.playerFloor);assert.throws(()=>C.nextRound(s),/over/);
  for(const h of Object.values(s.schools))assert(M.wages(s,h.id)<=M.RULES.starLimits[5]+2,h.name+' '+M.wages(s,h.id)); // Now and then a school is one or two over.
  C.closeYear(all);C.openYear(all);while(all.fair)C.nextRound(all);const once=last();C.advance(once);assert.deepEqual(all,once);
});
test('every step reads well for several schools and years',()=>{
  const s=last();
  for(let y=0;y<2;y++){
    C.closeYear(s);const steps=V.steps(s);assert.equal(steps[0],'year');assert.equal(steps.at(-1),'ahead');
    for(const step of steps.slice(0,-2)){const html=V.page(s,{step,steps});assert(!bad.test(html),step+': '+html.match(bad)?.input.slice(html.search(bad)-80,html.search(bad)+40));assert.equal(/data-feast="skip"/.test(html),step!=='contracts'||!C.talks(s).length);}
    const before=C.roster(s).map(f=>f.id);C.openYear(s);while(s.fair){assert(!bad.test(V.page(s,{step:'market',steps})));C.nextRound(s);}assert(!bad.test(V.page(s,{step:'ahead',steps,gone:before.filter(id=>!C.inSchool(s,id))})));
    while(!C.yearEnds(s)){quiet(s);C.advance(s);}quiet(s);
  }
});
