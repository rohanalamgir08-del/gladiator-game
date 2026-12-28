const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),W=require('../world'),R=require('../race'),RV=require('../race-view'),V=require('../cup-view'),EV=require('../events-view'),FV=require('../fights-view'),House=require('../schools'),K=require('../cup'),C=require('../career');
const WORLDS=[7,5].map(n=>C.fresh(n)),fresh=()=>structuredClone(WORLDS[0]);
const bad=/undefined|NaN|\bnull\b|\[object/;
const clear=s=>{for(let b;b=C.due(s)[0];)C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),()=>.4)));};
const until=(s,week)=>{s.dilemmas.last=1e6;while(s.week<week){clear(s);if(C.cupTie(s))C.finishTie(s);C.advance(s);}};
const own=s=>C.roster(s).map(f=>f.id);
// One season written by hand: [who, foe, result for who, strength of the foe].
const log=(s,list)=>{s.race.log=list.map(([a,b,result,at],i)=>[1+i%9,a,b,s.fighters[a].schoolId||'ember',s.fighters[b].schoolId||'',result===1?0:result===0?1:2,500,at]);for(const [,b,,at] of list)s.fighters[b].rating=R.RULES.average-R.RULES.scale*Math.log10(1000/at-1);};
const merit=s=>R.table(s).find(x=>x.id==='ember');

test('a match counts for its result and for the strength of the opponent, and never for overall',()=>{
  const s=fresh(),[a]=own(s),[x,y]=C.rivals(s).map(f=>f.id);
  log(s,[[a,x,0,900]]);const strong=merit(s).merit;log(s,[[a,x,1,200]]);const weak=merit(s).merit;log(s,[[a,x,1,900]]);const great=merit(s).merit;
  assert(great>strong&&strong>weak,'a loss to somebody great is worth more than a win over somebody weak');
  const before=merit(s).merit;for(const k in s.fighters[a].attrs)s.fighters[a].attrs[k]=99;for(const k in s.fighters[x].attrs)s.fighters[x].attrs[k]=1;assert.equal(merit(s).merit,before);
  log(s,[[a,x,1,600],[a,x,1,600],[a,x,1,600],[a,x,1,600]]);const farmed=merit(s).merit;log(s,[[a,x,1,600]]);assert.equal(farmed,merit(s).merit,'the same opponent counts once');
  log(s,[[a,x,1,600],[a,y,1,600]]);assert(merit(s).merit>farmed);
});
test('a win can age well, and one that ages badly is not punished',()=>{
  const s=fresh(),[a]=own(s),x=C.rivals(s)[0].id;log(s,[[a,x,1,500]]);const then=merit(s).merit;
  s.fighters[x].rating+=300;assert(merit(s).merit>then);s.fighters[x].rating-=700;assert.equal(merit(s).merit,then);
});
test('six fighters make a season, and two more add a little',()=>{
  const s=fresh(),foes=C.rivals(s),make=n=>{const list=[];own(s).slice(0,n).forEach((id,i)=>{for(let k=0;k<4;k++)list.push([id,foes[i*4+k].id,1,600]);});log(s,list);return merit(s).merit;};
  const [three,six,eight]=[3,6,8].map(make);assert(six>three+.05);assert(eight>six&&eight-six<.08);
});
test('the best of every region is in, and the line follows the last open place',()=>{
  const s=fresh(),homes=[s.school,...Object.values(s.schools)],ids=[...homes].sort((a,b)=>(a.region===s.school.region)-(b.region===s.school.region)||a.region.localeCompare(b.region)).map(h=>h.id),f=R.field(s,ids);
  assert.equal(f.in.length,8);assert.equal(f.leaders.size,4);assert(f.leaders.has(ids.find(id=>homes.find(h=>h.id===id).region===s.school.region)),'also when it stands far down');
  assert.equal(f.in.filter(id=>!f.leaders.has(id)).at(-1),f.last);assert.equal(f.next[0],f.out);assert(!f.in.includes(f.out));
});
test('rankings come in weeks 10 to 16 and the eight are named in week 18',()=>{
  const s=fresh();until(s,19);assert.deepEqual(s.race.lists.map(l=>l.week),[10,12,14,16,18]);assert.equal(s.race.pick.field.length,8);assert.equal(new Set(s.race.pick.field).size,8);
  const f=R.field(s,R.order(R.latest(s)));for(const id of f.leaders)assert(s.race.pick.field.includes(id));assert(f.in.filter(id=>!s.race.pick.field.includes(id)).length<=1,'the council moves nobody but the last');
  assert.deepEqual(s.cup.now.seeds,s.race.pick.field);const n=s.race.log.length;until(s,24);assert.equal(s.race.log.length,n,'matches after the day do not count');until(s,26);assert.equal(s.race.lists.length,0);assert(s.race.log.every(m=>m[0]>=25));
});
test('every past year has a selection, and the council had to vote in some of them',()=>{
  for(const s of WORLDS){
    assert.equal(s.race.past.length,30);const votes=R.disputes(s);assert(votes.length>=5&&votes.length<=25,String(votes.length));
    for(const d of votes){assert.match(d.votes,/^[01]{5}$/);assert(d.votes.replaceAll('0','').length>=3);assert.equal(d.why.length,5);d.why.split('').forEach((c,i)=>assert(RV.WHY[R.reason(R.COUNCIL[i],c)]));}
    assert(new Set(s.race.past.flatMap(x=>x[1])).size>=15,'many schools get in over the years');
  }
});
test('members of the council have tastes and say so before the vote',()=>{
  const s=fresh();until(s,16);const f=R.standing(s),list=R.opinions(s,f.last,f.out);assert.equal(list.length,5);assert(list.every(o=>RV.WHY[o.why]&&[f.last,f.out,null].includes(o.to)));assert.deepEqual(list,R.opinions(s,f.last,f.out),'the same answer all week');
  assert.deepEqual(R.opinions(s,f.out,f.last).map(o=>o.to),list.map(o=>o.to),'whichever is named first');
  const html=V.page(s,{...V.start(),tab:'line',member:'varro'});assert.match(html,/What the council says/);assert.match(html,/Cornelia Varro/);assert(!bad.test(html));
});
test('a school that was refused does not forget it',()=>{
  const s=fresh(),[a,b]=Object.values(s.schools);House.wound(a,b,300);assert(House.heat(s,a,b)>=2);
  s.race.past.unshift([300,[...s.race.past[0][1].slice(0,7),b.id],b.id,a.id,'11100','11111']);assert.equal(R.wound(s,a.id,b.id).to,b.id);
  assert.equal(R.record(s,R.COUNCIL[0],a.id)[1]>=1,true);
});
test('a vote about your school: the scroll, the votes and the unfinished business a year later',()=>{
  const s=fresh();until(s,18);
  assert(RV.secret(s));for(const html of [V.page(s,V.start()),EV.page(s)])assert(!/Seal a name|See whom you meet|How they voted/.test(html),'nothing gives it away');
  assert(!s.news.some(n=>n.week===s.week&&/last place/.test(n.text)));
  // Both ends of a vote can be read.
  const others=s.race.pick.field.filter(id=>id!=='ember').slice(0,7),near=Object.keys(s.schools).find(id=>!others.includes(id));
  for(const [kind,to,out] of [['saved','ember',near],['refused',near,'ember']]){
    const x=structuredClone(s),field=[...others,to];x.race.lists.at(-1).rows=[...others,to,out].map((id,i)=>[id,600-i]);Object.assign(x.race.pick,{field,last:to,out,votes:'11010',why:['titles','opposition','crowd','poor','depth'],seen:true});
    if(others.every(id=>x.schools[id].region!==x.school.region))continue;assert.equal(RV.fate(x),kind);const html=V.page(x,{...V.start(),day:'done'});assert.match(html,/How they voted/);assert.match(html,kind==='saved'?/The last place is yours/:/3 votes to 2/);assert(!bad.test(html));
  }
  // The year after, somebody of that school asks for a match.
  const rival=Object.values(s.schools).filter(h=>W.members(s,h.id).length>4)[0].id;s.race.past[0]=[300,s.race.pick.field.filter(id=>id!=='ember').slice(0,7).concat(rival),rival,'ember','11100','11111'];House.wound(s.school,s.schools[rival],300);
  until(s,28);const o=s.offers.find(o=>o.seat);assert(o,'unfinished business');assert.equal(s.fighters[o.opponentId].schoolId,rival);
  const f=C.roster(s).find(f=>!C.eligibility(s,f.id,o)&&!C.answer(s,f,s.fighters[o.opponentId],o).no);assert(f,'somebody they would meet');assert.match(FV.picker(s,f.id,o.week),/Unfinished business/);
});
test('marks tell champions, regions, streaks and first times',()=>{
  const s=fresh(),x=s.race.past[0],holder=s.cup.past[0][1];assert(R.marks(s,holder,true).holder);assert.equal(Object.values(s.schools).filter(h=>R.marks(s,h.id).region).length,4);
  assert(R.marks(s,'ember',true).first);assert(!R.marks(s,'ember',false).first);
  s.race.past[1][1]=[...x[1]];assert(R.marks(s,x[1][0],true).streak>=3);assert.equal(R.marks(s,x[1][0],false).streak,0);
});
test('there is more than one way up, and every one helps',()=>{
  const s=fresh();until(s,12);for(const f of C.roster(s))try{C.bookFairest(s,f.id);}catch{}
  const ways=R.routes(s,'ember');assert(ways.length>=2,JSON.stringify(ways));assert(ways.every(w=>w.gain>0));assert(new Set(ways.map(w=>w.kind)).size>=2);
  until(s,20);assert.deepEqual(R.routes(s,'ember'),[]);
});
test('every page reads well in every part of the year, and names are escaped',()=>{
  const s=fresh();const look=()=>{for(const view of [{},{tab:'rank',all:'1',explain:'1'},{tab:'rank',at:0},{tab:'mine'},{tab:'line',meet:'1'},{tab:'line',pair:Object.keys(s.schools)[4]},{tab:'cup'},{school:'ember'},{school:Object.keys(s.schools)[2]}]){if(view.at===0&&!s.race.lists.length)continue;const html=V.page(s,{...V.start(),...view});assert(html.length>200);assert(!bad.test(html),'week '+s.week+' '+JSON.stringify(view)+' '+(html.match(bad)||{}).index);assert(!html.includes('<b>&'));}assert(!bad.test(V.note(s)||'')&&!bad.test(EV.page(s)));};
  s.school.name='<b>&';Object.values(s.schools)[2].name='<b>&';Object.values(s.fighters).slice(0,200).forEach(f=>f.name='<b>&'+f.id);
  for(const w of [1,6,10,15,18]){until(s,w);look();}
  s.race.pick.seen=true;for(const w of [18,19,21,23,30]){until(s,w);look();}
  s.race.pick&&assert(!RV.secret(s));
});
test('the race is saved, takes little room, and damaged ones are refused',()=>{
  const s=fresh();until(s,14);const o=C.open(C.pack(s));assert.deepEqual(o.race,s.race);assert(JSON.stringify(s.race).length<40000);
  const x=JSON.parse(C.pack(s));x.race.log[0][1]='nobody';assert.throws(()=>C.open(JSON.stringify(x)));
});
test('title and tournament matches ahead are ways to climb that the page can tell',()=>{
  for(const kind of ['title','tour']){
    const s=fresh();until(s,6);const [f,g]=C.roster(s),[o,x]=C.rivals(s).sort((a,b)=>b.rating-a.rating);s.race.log.push([3,g.id,x.id,'ember',x.schoolId||'',0,500,600]);
    if(kind==='title'){s.titles.grand.bout={a:o.id,b:f.id,week:s.week+2,answer:'yes'};s.bookings=[];}
    else s.bookings=[{id:'x',week:s.week+2,fighterId:f.id,opponentId:o.id,status:'booked',tour:'any',round:0}];
    assert(R.ahead(s,'ember').some(m=>m.id===f.id&&m.kind===kind),kind);
    const way=R.routes(s,'ember').find(w=>w.id===f.id);assert.equal(way?.kind,'match',kind);
    const html=RV.season(s,RV.start());assert(html.includes('in 2 weeks. A win would lift the school'));assert(!bad.test(html));
  }
});
test('a whole season with every match booked draws on every page',()=>{
  const s=fresh();s.dilemmas.last=1e6;
  while(s.week<18){
    for(const f of C.roster(s))try{C.bookFairest(s,f.id);}catch{}
    for(const tab of ['rank','mine','line','cup'])assert(!bad.test(V.page(s,{...V.start(),tab})),'week '+s.week);
    clear(s);C.advance(s);
  }
});
