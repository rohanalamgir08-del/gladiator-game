const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),M=require('../economy'),C=require('../career'),H=require('../history'),HV=require('../history-view'),V=require('../world-view'),S=require('../school-view'),Starts=require('../starts'),Ring=require('../circuits'),D=require('../world-data'),shape=require('./shape');
const BASE=W.generate(C.blank(1,4)),world=()=>structuredClone(BASE),all=s=>Object.values(s.fighters),FIRST=P.FIRST_YEAR-W.RULES.pastYears;
const clean=html=>{assert(html.length>40);assert(!/undefined|NaN|null|\[object/.test(html),html.match(/.{40}(undefined|NaN|null|\[object).{40}/)?.[0]);return html;};
const store=()=>{const m={};return {getItem:k=>m[k]??null,setItem:(k,v)=>{m[k]=v;}};};
// Moves on a week, leaving out any title or tournament match that is due.
const next=s=>{while(C.due(s).length)C.cancel(s,C.due(s)[0].id);C.advance(s);};
const schools=s=>Object.values(s.schools).map(h=>H.school(s,h)),take=(s,x)=>C.begin(s,{kind:'take',id:x.h.id});

test('the past can be watched year by year and gives the same world',()=>{
  const s=C.blank(1,4),years=[...W.past(s)];
  assert.deepEqual(years,Array.from({length:W.RULES.pastYears},(_,i)=>FIRST+i));assert.deepEqual(s,BASE);
});
test('the established schools and their stories hold together',()=>{
  const ids=D.SCHOOLS.map(h=>h.id);assert.equal(new Set(ids).size,24);assert.equal(new Set(D.SCHOOLS.map(h=>h.name)).size,24);
  for(const h of D.SCHOOLS){
    const region=D.REGIONS.find(r=>r.id===h.region);assert(region.towns.includes(h.town),h.name);assert(ids.includes(h.foe)&&h.foe!==h.id,h.name);assert(E.CLASSES[h.favours],h.name);assert(h.founded<FIRST&&h.story.length>40,h.name);
  }
  for(const h of Object.values(BASE.schools))assert.equal(H.lore(h).name,h.name);
  assert.notDeepEqual(Object.values(W.generate(C.blank(1,5)).schools).map(h=>Math.round(h.reputation)),Object.values(BASE.schools).map(h=>Math.round(h.reputation)));
});
test('newcomers differ in age, background and build, and builds change how they fight',()=>{
  const everybody=all(BASE).filter(f=>f.background),people=everybody.filter(f=>f.background!=='abroad');assert(people.length>300);
  for(const f of everybody)assert.equal(f.background==='abroad',f.gender==='female',f.name);
  assert.deepEqual([...new Set(people.map(f=>f.background))].sort(),Object.keys(D.BACKGROUNDS).filter(k=>D.BACKGROUNDS[k].share!==0).sort());assert(people.some(f=>f.debut>=25)&&people.every(f=>f.debut>=18&&f.debut<=27));
  for(const f of people){assert(E.BUILDS[f.loadout][f.build],f.name);assert(D.REGIONS.find(r=>r.id===f.region).towns.includes(f.from));}
  for(const [k,builds] of Object.entries(E.BUILDS)){assert(Object.keys(builds).length>=3,k);for(const b of Object.values(builds))for(const a of [...b.up,...b.down])assert(E.ATTRS[a],a);}
});
test('legacy fighters are rare, belong to a real former fighter and are not promised greatness',()=>{
  let kin=[],others=[];
  for(const s of [BASE,W.generate(C.blank(1,2)),W.generate(C.blank(1,3))]){
    const mine=all(s).filter(f=>f.kin);kin.push(...mine);others.push(...all(s).filter(f=>!f.kin));
    assert(mine.length>=5&&mine.length<=35,String(mine.length));
    for(const f of mine){
      const old=s.fighters[f.kin.id],from=f.seasons[0]?.[0]??300;
      assert.equal(old.status,'retired');assert(P.yearOf(old.moves.at(-1).week)<=from,f.name);assert(W.RELATION[f.kin.relation]);assert.equal(f.name.split(' ')[1],old.name.split(' ')[1]);
      assert(all(s).filter(x=>x.kin?.id===old.id).length<=W.RULES.legacy.each);clean(HV.origins(s,f));clean(HV.origins(s,old));
    }
  }
  const mean=list=>list.reduce((a,f)=>a+f.potential,0)/list.length;assert(Math.abs(mean(kin)-mean(others))<5);assert(kin.some(f=>f.potential<72));
});
test('history names only what the records show',()=>{
  const s=world(),known=H.legends(s);assert(known.length>=10);
  for(const x of known)assert(x.f.record.win>0&&(x.reigns.length||x.cups.length||x.f.record.win>40));
  const ages=H.ages(s);assert.equal(ages.length,3);for(const a of ages)assert(s.schools[a.id]&&(a.led||a.reigns||a.cups));
  for(const y of s.years){assert(H.headline(s,y.year,known).length>10);const x=H.year(s,y.year,known);for(const k of x.farewells)assert.equal(P.yearOf(k.f.moves.at(-1).week),y.year);}
  for(const h of Object.values(s.schools)){const x=H.school(s,h);assert(H.KINDS[H.kind(x)]);clean(H.situation(x)+H.facts(s,x).join(' ')+HV.school(s,h));assert.equal(h.years.length,W.RULES.pastYears);}
  for(const past of Object.keys(HV.PAGES))clean(V.render(s,{...V.start(),tab:'past',past}));
  const mean=Object.values(s.schools).reduce((a,h)=>a+h.reputation,0)/24;assert(mean>35&&mean<58,'reputation is a place among the schools: '+mean);
});
test('the stars of schools make a ladder with one school on top and choices down to the bottom',()=>{
  assert.equal(Object.values(H.PARTS).reduce((a,[,n])=>a+n,0).toFixed(6),'1.000000');
  for(const s of [world(),W.generate(C.blank(1,5))]){
    const all=Object.values(H.ratings(s)),stars=all.map(x=>x.stars).sort((a,b)=>b-a);assert.equal(all.length,24);
    assert.equal(stars.filter(n=>n===5).length,1);assert.equal(stars.at(-1),1);assert(stars.filter(n=>n<=2).length>=5&&stars.filter(n=>n>=4).length<=6,stars.join());
    for(const {stars,parts,numbers} of all){
      assert(H.LADDER.includes(stars));for(const x of [parts,numbers])assert.deepEqual(Object.keys(x).sort(),Object.keys(H.PARTS).sort());
      for(const n of Object.values(parts))assert(n>=0&&n<=1);for(const n of Object.values(numbers))assert(Number.isInteger(n)&&n>=0&&n<=99);
    }
  }
});
test('one great fighter lifts a school but does not make it a leading one, and a thin roster holds it back',()=>{
  const s=world(),id=Object.entries(H.ratings(s)).sort((a,b)=>a[1].score-b[1].score)[1][0],was=H.ratings(s)[id],x=H.school(s,s.schools[id]),star=x.people.at(-1);shape(star,95);
  const now=H.ratings(s)[id],top=H.notables(s,H.school(s,s.schools[id]))[0];assert(now.stars>was.stars&&now.stars<=4,now.stars);assert.equal(now.numbers.star,95);assert.equal(top.f,star);assert.equal(top.why,'Carries the school');
  const t=world(),big=schools(t).find(x=>x.people.length>=6),full=H.ratings(t)[big.h.id].numbers.fighters;for(const f of big.people.slice(2))f.schoolId=null;assert(H.ratings(t)[big.h.id].numbers.fighters<full);
});
test('the stars on the select screen are the stars the player gets',()=>{
  const all=H.ratings(BASE);for(const x of schools(BASE)){const t=world();take(t,x);assert.deepEqual(H.ratings(t)[x.h.id],all[x.h.id],x.h.name);}
  const own=C.begin(world(),{kind:'own',name:'A',region:'Sareth',town:C.freeTowns(BASE,'Sareth')[0],emblem:'key'});assert.equal(own.school.emblem,'key');assert(H.ratings(own).own.stars<=1);
});
test('every school has notable fighters, each for a reason that is true',()=>{
  for(const x of schools(world())){
    const list=H.notables(BASE,x);assert.equal(list.length,Math.min(3,x.people.length),x.h.name);assert.equal(new Set(list.map(n=>n.f.id)).size,list.length);assert(list.some(n=>n.f.id===x.people[0].id)||x.champions.length>2);
    for(const {f,why} of list){assert.equal(f.schoolId,x.h.id);assert.equal(/ Champion$/.test(why)&&why!=='Former champion',x.champions.some(c=>c.id===f.id),f.name+' '+why);if(why==='Great future')assert(f.age<=23&&f.potential>=80);}
  }
});
test('every way to begin leads to a sound career that saves and moves on',()=>{
  const byPurse=schools(BASE).sort((a,b)=>a.h.wealth-b.h.wealth);
  const made={ember:C.begin(world(),{kind:'ember'}),own:C.begin(world(),{kind:'own',name:' House of <b> ',region:'Sareth',town:C.freeTowns(BASE,'Sareth')[0]})};
  made.poor=take(world(),byPurse[0]);made.rich=take(world(),byPurse.at(-1));
  for(const h of Object.values(BASE.schools).slice(0,8))made[h.id]=C.begin(world(),{kind:'take',id:h.id});
  for(const [name,s] of Object.entries(made)){
    const {school}=s;assert(C.roster(s).length>=4,name);assert.equal(Object.keys(s.schools).length,['ember','own'].includes(name)?24:23);assert(!s.schools[school.id]);
    assert(C.roster(s).every(f=>f.scouted&&f.contract&&f.morale!==null),name);assert(M.wages(s,school.id)<=M.RULES.wageLimit+5,'a trainee may come on top, to have enough fighters');assert(M.spare(s)>=200,name+' '+M.spare(s));
    assert(s.offers.length>=20&&s.offers.every(o=>!C.inSchool(s,o.opponentId)));const st=store();C.persist(s,st);assert(C.saved(st));assert.deepEqual(C.load(st),s,name);
    assert(Starts.aim(s)&&!Starts.aim(s).done,name);clean(S.school(s));clean(V.render(s,{...V.start(),tab:'schools',school:school.id}));
    for(let i=0;i<26;i++)next(s);assert(C.roster(s).length>=4,name);assert.equal(s.years.length,W.RULES.pastYears+1);
  }
  assert.equal(made.own.school.name,'House of <b>');assert(!V.render(made.own,{...V.start(),tab:'schools'}).includes('<b>'));
  assert(made.rich.school.treasury>made.poor.school.treasury);
});
test('taking over a school keeps its people, its record and its champions’ titles',()=>{
  const s=world(),h=Object.values(s.schools).find(h=>W.members(s,h.id).some(f=>Object.values(s.titles).some(t=>t.holder===f.id))),before=structuredClone(h),people=W.members(s,h.id).map(f=>f.id).sort();
  C.begin(s,{kind:'take',id:h.id});assert.deepEqual(C.roster(s).map(f=>f.id).sort(),people);assert.deepEqual(s.school.record,before.record);
  for(const id of people)assert.deepEqual([s.fighters[id].record,s.fighters[id].contract],[BASE.fighters[id].record,BASE.fighters[id].contract]);
  assert.deepEqual(Object.values(s.titles).map(t=>t.holder),Object.values(BASE.titles).map(t=>t.holder));
});
test('a new school needs a name of its own and a free town',()=>{
  const s=world(),town=C.freeTowns(s,'Thessara')[0],taken=Object.values(s.schools)[0],own=x=>({kind:'own',name:'New Hope',region:'Thessara',town,...x});
  for(const [x,error] of [[{name:'  '},/name/],[{name:'x'.repeat(33)},/32/],[{name:taken.name.toUpperCase()},/already/],[{town:'Atlantis'},/town/],[{town:Object.values(s.schools).find(h=>h.region==='Thessara').town},/town/]])assert.throws(()=>C.begin(s,own(x)),error);
  assert.throws(()=>C.begin(s,{kind:'take',id:'nobody'}),/Unknown/);assert.deepEqual(s,BASE);
  C.begin(s,own({}));assert(C.roster(s).length>=5&&C.roster(s).length<=7);assert(s.school.reputation<20);assert(C.roster(s).filter(f=>f.age<=23).length>=5);
});
test('aims are noticed once, and a powerhouse is held to its standard',()=>{
  const s=C.begin(world(),{kind:'own',name:'A',region:'Vardania',town:C.freeTowns(BASE,'Vardania')[0]});
  s.school.reputation=60;C.advance(s);assert(Starts.aim(s).done);assert.equal(s.news.filter(n=>n.text.includes('set out to do')).length,1);C.advance(s);assert.equal(s.news.filter(n=>n.text.includes('set out to do')).length,1);
  const p=world();take(p,schools(p).find(x=>H.kind(x)==='powerhouse'));p.start.twist=null;while(p.week<24)next(p);p.school.reputation=5;const fans=p.school.fans=50; // A known mood, so that its floor of 5 cannot hide the drop.
  next(p);
  assert.equal(p.start.kept,0);assert(p.school.fans<fans-10);assert(p.news.some(n=>n.text.includes('expected better')));
  const old=C.fresh(1);delete old.start;assert.equal(Starts.aim(old),null);C.advance(old);assert.equal(S.aim(old),'');
});
test('a career in a world of sixteen or twenty schools keeps the places it was made with, and a bigger world the same shares',()=>{
  const {schoolsPerRegion}=W.RULES,of=n=>{try{W.RULES.schoolsPerRegion=n;return W.generate(C.blank(1,4));}finally{W.RULES.schoolsPerRegion=schoolsPerRegion;}},old=of(4);
  { // Twenty schools, as worlds had before 24.
    const s=take(of(5),schools(of(5))[0]),st=store();assert.equal(M.size(s),1.25);assert.deepEqual([1,2,3].map(n=>Ring.top(s,n)),[100,50,30]);C.persist(s,st);const v=C.load(st);assert.deepEqual(v,s);for(let i=0;i<26;i++)next(v);assert.equal(H.homes(v).length,20);assert.equal(M.size(v),1.25);
  }
  for(const s of [old,C.begin(structuredClone(old),{kind:'ember'}),take(structuredClone(old),schools(old)[0])]){
    assert.equal(M.size(s),1);assert.deepEqual([1,2,3].map(n=>Ring.top(s,n)),[80,40,24]);const stars=Object.values(H.ratings(s)).map(x=>x.stars).sort((a,b)=>b-a);assert.deepEqual(stars,H.LADDER.slice(0,stars.length));
    if(s.start){const st=store();C.persist(s,st);const v=C.load(st);assert.deepEqual(v,s);for(let i=0;i<26;i++)next(v);assert.equal(H.homes(v).length,H.homes(s).length);}
  }
  for(const s of [BASE,take(world(),schools(BASE)[0]),C.begin(world(),{kind:'ember'})]){assert.equal(M.size(s),1.5);assert.deepEqual([1,2,3].map(n=>Ring.top(s,n)),[120,60,36]);}
  const kinds=schools(BASE).map(H.kind);assert.equal(kinds.filter(k=>k==='powerhouse').length,4);assert.equal(schools(BASE).filter(H.nearTop).length,9);
  for(const r of D.REGIONS)assert.equal(Object.values(BASE.schools).filter(h=>h.region===r.id&&BASE.schools[H.lore(h).foe]).length,6,'three pairs of old enemies');
  for(const r of D.REGIONS){assert(C.freeTowns(BASE,r.id).length>=3,'room for a new school and two great arenas');const towns=Ring.arenas(BASE,r.id).filter(a=>a.town).map(a=>a.town);assert.equal(new Set(towns).size,towns.length,r.id);}
});
test('careers from before builds, backgrounds and lore still load, show and carry on',()=>{
  const s=C.fresh(1);delete s.start;delete s.cup;for(const f of all(s))for(const k of ['build','background','from','debut','kin'])delete f[k];
  s.schools=Object.fromEntries(Object.values(s.schools).map((h,i)=>{const id='school-'+(i+1);for(const f of all(s)){if(f.schoolId===h.id)f.schoolId=id;for(const m of f.moves)if(m.schoolId===h.id)m.schoolId=id;}for(const y of s.years)if(y.school[0]===h.id)y.school[0]=id;for(const t of Object.values(s.titles))for(const r of t.reigns)if(r.school===h.id)r.school=id;for(const p of s.tours.past)if(p.school===h.id)p.school=id;delete h.years;delete h.favours;return [id,{...h,id}];}));
  const st=store();st.setItem(C.SAVE,JSON.stringify(s));const old=C.load(st);
  for(const past of Object.keys(HV.PAGES))clean(V.render(old,{...V.start(),tab:'past',past}));for(const h of H.homes(old))clean(V.render(old,{...V.start(),tab:'schools',school:h.id}));
  for(let i=0;i<26;i++)next(old);assert(C.roster(old).some(f=>f.build===null));assert.equal(HV.origins(old,old.fighters.cassian),'');
});
