const test=require('node:test'),assert=require('node:assert/strict'),P=require('../people'),M=require('../economy'),C=require('../career'),T=require('../tournaments'),E=require('../engine'),R=require('../reasons'),V=require('../tournament-view'),F=require('../fights-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),bad=/undefined|NaN|\bnull\b|\[object|Infinity/;
const scene=()=>{const s=fresh(),f=s.fighters.cassian,o=C.offers(s).find(o=>!C.eligibility(s,f.id,o)),x=s.fighters[o.opponentId];Object.assign(x,{streak:0,recent:[],moves:[],from:'Nowhere',retireWeek:null,kin:null,age:f.age});f.met={};f.recent=[];return {s,f,o,x,keys:()=>R.reasons(s,f,o).map(r=>r.key),get:k=>R.reasons(s,f,o).find(r=>r.key===k)};};
test('old meetings: a lost one, a run of losses, and a tie to break',()=>{
  const a=scene();assert(!a.keys().some(k=>['revenge','decider','avenge'].includes(k)));
  a.f.met[a.x.id]=[0,1,0];a.f.recent=[[0,a.x.id,'loss']];assert.equal(a.get('revenge').tag,'Lost last time');
  a.f.met[a.x.id]=[0,2,0];assert.equal(a.get('revenge').tag,'Never beaten');a.f.met[a.x.id]=[0,2,1];assert.equal(a.get('revenge').tag,'Lost last time');
  a.f.met[a.x.id]=[2,2,0];assert.equal(a.get('decider').tag,'2–2 so far');assert(!a.get('revenge'));
  const b=scene();b.s.fighters.tavia.recent=[[0,b.x.id,'loss']];assert.equal(b.get('avenge').tag,'Beat your Tavia');
});
test('teammates count only when they were in one school at the same time',()=>{
  const {f,x,get}=scene();f.moves=[{week:-90,type:'joined',schoolId:'q'},{week:-40,type:'left',schoolId:'q'},{week:-39,type:'joined',schoolId:f.schoolId}];
  x.moves=[{week:-39,type:'joined',schoolId:'q'}];assert(!get('mate'));x.moves=[{week:-60,type:'joined',schoolId:'q'}];assert.equal(get('mate').tag,'Old stablemate');
});
test('who they are: champions, runs and last seasons',()=>{
  const {s,x,o,f,get}=scene();x.streak=6;assert.equal(get('form').tag,'Won 6 in a row');x.retireWeek=25;assert.match(get('last').text,/end of year 300/);
  s.titles.thraex.holder=x.id;assert.match(get('champion').text,/not at stake/);assert(!R.reasons(s,f,{...o,title:'thraex'}).some(r=>r.key==='champion'||r.tone==='climb'));
});
test('the places after a match agree with the match itself',()=>{
  const {s,f,x}=scene();f.record.win=20;x.record.win=20;f.rating=1700;x.rating=1750;f.recent=[[1,x.id,'win']];x.recent=[[1,f.id,'loss']];
  const m=R.moves(s,f,x);assert(m.win<=m.now&&m.loss>=m.now);
  for(const [winner,want] of [[0,m.win],[1,m.loss]]){const t=structuredClone(s),a=t.fighters[f.id],b=t.fighters[x.id];const r=['win','loss'];a.record[r[winner]]++;b.record[r[1-winner]]++;M.rate(a,b,winner);assert.equal(M.rank(t,a),want);}
});
test('how close to a tournament follows the draw, the time left and the wins missing',()=>{
  const s=fresh();s.week=4;const line=R.line(s);assert.equal(line.weeks,4);
  for(const {ids} of line.places)if(ids.length===8){const f=s.fighters[ids[0]];assert.equal(R.chance(s,f,line).state,'in');}
  const {key,ids}=line.places.find(p=>p.key==='grand'),cut=s.fighters[ids[7]],f=s.fighters.tavia;assert(!line.places.some(p=>p.key===f.loadout));
  Object.assign(f,{circuit:2,readyWeek:4,recent:[[3,cut.id,'win']]});f.record.win=30;const at=n=>{f.rating=cut.rating-n;return R.chance(s,f,R.line(s));};
  assert.equal(at(5).state,'near');assert.equal(at(5).key,key);assert.equal(at(500).state,'no');
  const order=['near','long','no'],seen=[5,60,120,200,500].map(n=>order.indexOf(at(n).state));assert.deepEqual(seen,[...seen].sort());
  at(5);f.readyWeek=8;assert.equal(R.chance(s,f,R.line(s)).state,'no');f.readyWeek=4;f.retireWeek=8;assert.equal(R.chance(s,f,R.line(s)).state,'no');
});
test('what nearly every opponent would bring is told once',()=>{
  const {s,f}=scene(),list=F.choices(s,f.id,s.week),b=R.board(s,f,list);assert.equal(b.lists.length,list.length);
  for(const c of b.shared)for(const l of b.lists)assert(!l.some(r=>r.key===c.key&&r.tag===c.tag));
});
test('the pages read well through more than a year',()=>{
  const s=fresh();let ladders=0;
  for(let i=0;i<30;i++){
    for(const f of C.roster(s)){const w=F.firstWeek(s,f.id);if(w){const html=F.picker(s,f.id,w);assert(!bad.test(html),html.match(bad)?.[0]);assert.equal(html.match(/ easiest/g).length,1);if(w===s.week&&i%2)C.book(s,f.id,F.choices(s,f.id,w)[0].id);}}
    assert(!bad.test(F.page(s,F.start())));const page=V.page(s);assert(!bad.test(page));
    if(page.includes('class="rungs"')){ladders++;const n=[...page.matchAll(/class="n">#(\d+)|end at #(\d+)/g)].map(m=>+(m[1]||m[2]));assert.deepEqual(n,[...n].sort((a,b)=>a-b));}
    for(const b of C.due(s))if(s.bookings.includes(b)&&b.status==='booked')C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id))));
    C.advance(s);
    if(s.feast){C.openYear(s);while(s.fair)C.nextRound(s);}
  }
  assert(ladders>5);
});
