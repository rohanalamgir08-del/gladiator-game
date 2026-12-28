const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),C=require('../career'),B=require('../titles'),T=require('../tournaments'),F=require('../fights-view'),V=require('../events-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),bad=/undefined|NaN|\bnull\b|\[object/;
test('a week lists its matches, who is free and who is resting, each fighter once',()=>{
  const s=fresh();s.fighters.vira.readyWeek=3;C.book(s,'cassian','1-0');
  const html=F.page(s,F.start());assert(!bad.test(html));
  assert.equal(html.match(/class="fight-card"/g).length,1);assert(html.includes('data-play="1-0"'));
  assert(!html.includes('data-pick="cassian"'));assert(html.includes('data-pick="tavia"'));
  assert(!html.includes('data-pick="vira"'));assert(html.includes('Resting. Can fight again in week 3.'));
  assert(F.page(s,{...F.start(),week:3}).includes('data-pick="vira"'));
});
test('the opponents offered are exactly the ones that can be booked',()=>{
  const s=fresh();C.book(s,'cassian','1-0');
  for(const f of C.roster(s))for(let w=1;w<=4;w++){
    const ids=[...F.picker(s,f.id,w).matchAll(/data-book="([^"]+)"/g)].map(m=>m[1]).concat(C.field(s,f.id,w).shy.filter(e=>!e.star).map(e=>e.offer.id)).sort();
    assert.deepEqual(ids,C.offers(s).filter(o=>o.week===w&&!C.eligibility(s,f.id,o)).map(o=>o.id).sort());
  }
  assert.match(F.picker(s,'cassian',2),/also has a match in week 1/);
  s.fighters[s.offers[1].opponentId].name='<b>&';assert(!F.picker(s,'tavia',1).includes('<b>&'));
});
test('coming events are in order and name title offers, tournaments, the Cup, contracts and farewells',()=>{
  const s=fresh();s.week=14;s.fighters.maro.retireWeek=25;
  for(const f of C.roster(s))f.contract.until=f.id==='lyra'?P.yearOf(14):P.yearOf(14)+3;
  s.titles.bulwark.bout={week:17,a:s.titles.bulwark.holder||C.rivals(s)[0].id,b:'cassian',vacant:false,answer:'asked',moved:0,at:B.place(s,'bulwark',17)};
  const list=V.ahead(s),html=V.page(s);assert(!bad.test(html));
  const by=list.map(x=>x.due??x.week);assert.deepEqual(by,[...by].sort((a,b)=>a-b));
  const of=title=>list.find(x=>x.title.startsWith(title));
  assert.equal(of('Title match offered').week,17);assert.equal(list[0].due,14);assert.match(list[0].text,/Answer this week. The match is in 3 weeks/);assert.match(html,/Your answer<\/dt><dd>This week[^]*In 3 weeks/);assert.equal(of('1 contract ending').week,25);assert.equal(of('Last matches').week,24);
  assert.equal(of('Tournament places').week,T.nextDraw(s));
  assert(V.short(s).match(/class="coming-row"/g).length<=3);
});
test('everyone who is not available has a reason: rest, or the end of a career',()=>{
  const s=fresh(),reason=id=>{const html=F.page(s,F.start()),at=html.indexOf('data-profile="'+id+'"',html.indexOf('Not available'));return html.slice(at).match(/class="reason">([^<]*)</)[1];};
  const foe=C.rivals(s)[0];
  s.fighters.vira.readyWeek=3;s.fighters.vira.recent=[[1,foe.id,1]];s.fighters.maro.retireWeek=1;
  const html=F.page(s,F.start());assert(!bad.test(html));
  assert.equal(reason('vira'),'Resting after the match with '+foe.name+'. Can fight again in week 3.');
  assert.equal(reason('maro'),'Retires before then.');
  assert.equal((html.match(/class="reason">/g)||[]).length,html.split('Not available')[1].match(/class="ovr">/g).length);
});
