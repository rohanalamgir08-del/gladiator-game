// Who wants a match, who would rather not, and calling them out.
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),K=require('../consent'),E=require('../engine'),P=require('../people'),Temper=require('../temper'),Fights=require('../fights-view'),R=require('../reasons');
const store=()=>{const box={};return {getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v;}};};
const career=C.fresh(1,12345),people=Object.values(career.fighters).filter(f=>f.status==='active'&&f.schoolId&&f.schoolId!==career.school.id);
const clone=(f,x={})=>({...structuredClone(f),popularity:0,recent:[],met:{},streak:0,record:{win:5,loss:5,draw:0},age:26,...x});
const of=t=>people.find(f=>Temper.of(f)===t),strong=people.reduce((a,b)=>E.overall(b)>E.overall(a)?b:a),gap=(a,b)=>E.overall(a)-E.overall(b);
const wary=people.filter(f=>Temper.of(f)==='wary').sort((a,b)=>E.overall(a)-E.overall(b))[0],week=1;

test('the wary keep away from somebody much better, the bold ask for it',()=>{
  assert(gap(strong,wary)>=15);
  assert.equal(K.answer(clone(strong),clone(wary),{week}).no,'fear');
  const bold=people.filter(f=>['eager','fiery'].includes(Temper.of(f))&&gap(strong,f)>=10&&gap(strong,f)<=20)[0],a=K.answer(clone(strong),clone(bold),{week});
  assert.equal(a.no,null);assert.equal(a.keen,'test');
});
test('nobody refuses an equal without a record to protect',()=>{
  for(const x of people){const f=clone(x,{id:'me',name:'Me Myself'});assert.equal(K.answer(f,clone(x),{place:50,foePlace:50,week}).no,null,x.name);}
});
test('the proud look down on somebody unknown, but not in return',()=>{
  const x=clone(of('proud')),f=clone(x,{id:'me',name:'Me Myself'});
  assert.equal(K.answer(f,x,{place:0,foePlace:3,week}).no,'scorn');assert.equal(K.answer(f,x,{place:3,foePlace:0,week}).no,null);
});
test('a grudge, a fall and a big name make somebody come',()=>{
  const f=clone(strong),lost=i=>[i,'n'+i,'loss'];
  assert.equal(K.answer(f,clone(wary,{met:{[f.id]:[1,2,0]}}),{week}).keen,'grudge');
  assert.equal(K.answer(f,clone(wary,{age:33,recent:[lost(3),lost(2),lost(1)]}),{week}).keen,'fallen');
  assert.equal(K.answer(f,clone(wary,{age:19}),{place:4,foePlace:90,week}).keen,'name');
});
test('the way both fight does not count, so a refusal gives no matchup away',()=>{
  const src=require('node:fs').readFileSync(require.resolve('../consent.js'),'utf8');
  assert(!/suits|chance|likely|loadout|\.ways/.test(src));
});
test('every temper has something to say, without a pronoun for one person',()=>{
  for(const no of ['fear','scorn'])for(const k of Temper.KEYS)for(const l of K.LINES[no][k])assert(l&&!/\b(he|she|him|her|his)\b/i.test(l),l);
});

// The first pair on the calendar, with the opponent made to refuse.
const world=C.fresh(1,777);
function refusing(){
  const s=structuredClone(world);let week=1,shy=[],f;
  for(let i=0;i<40&&!shy.length;i++){for(week=s.week;week<s.week+3&&!shy.length;week++)for(f of C.roster(s)){f.readyWeek=1;shy=C.field(s,f.id,week).shy.filter(e=>!e.star);if(shy.length)break;}if(!shy.length){for(const g of C.roster(s))for(const k in g.attrs)g.attrs[k]=Math.min(99,g.attrs[k]+3);}}
  assert(shy.length,'somebody refuses');return {s,f,e:shy[0]};
}
test('somebody always says yes, and the picker keeps the others apart',()=>{
  const {s,f,e}=refusing();
  for(const g of C.roster(s))for(let w=s.week;w<s.week+3;w++){const x=C.field(s,g.id,w);assert(x.willing.length||!x.shy.length);assert.equal(x.willing.length+x.shy.filter(e=>!e.star).length,Fights.choices(s,g.id,w).length);}
  const html=Fights.picker(s,f.id,e.offer.week);assert(html.includes('data-call="'+e.offer.id+'"'));assert(!html.includes('data-book="'+e.offer.id+'"'));assert(!html.includes('undefined'));
});
test('a call out makes them come, once in six weeks, and lasts through a save',()=>{
  const {s,f,e}=refusing(),b=C.challenge(s,f.id,e.offer.id,e.offer.opponentId);
  assert(b.challenge&&b.called===e.no);assert(C.grudge(s,b)>=1);assert.equal(C.callFrom(s),s.week+C.CALL.weeks);
  assert.throws(()=>C.challenge(s,f.id,e.offer.id,e.offer.opponentId));
  const at=store();C.persist(s,at);const t=C.load(at);assert.equal(C.callFrom(t),C.callFrom(s));assert.equal(t.bookings.find(x=>x.id===b.id).called,e.no);
  const other=C.field(s,f.id,e.offer.week+1).shy.filter(e=>!e.star)[0];if(other)assert.throws(()=>C.challenge(s,f.id,other.offer.id),/again in week/);
});
test('a call out moves fame and reputation by how it ends, and calling it off costs supporters',()=>{
  for(const winner of [0,1]){
    const {s,f,e}=refusing(),b=C.challenge(s,f.id,e.offer.id,e.offer.opponentId);f.popularity=50;while(s.week<b.week){for(const x of C.due(s))if(x!==b)C.cancel(s,x.id);C.advance(s);}
    f.readyWeek=1;s.fighters[b.opponentId].readyWeek=1;
    let m;for(let i=0;i<400;i++){m=E.run(E.createMatch(...C.matchup(s,b.id),E.seeded(i)));if(m.winner===winner)break;}
    if(m.winner!==winner)continue;
    const r=C.complete(s,b.id,m);assert(r.called);assert.equal(Math.sign(r.called.fame),winner?-1:1);assert(Fights.named(r.called,!winner,s.fighters[b.opponentId]).includes('popularity'));
  }
  const {s,f,e}=refusing(),b=C.challenge(s,f.id,e.offer.id,e.offer.opponentId),fans=s.school.fans;C.cancel(s,b.id);assert(s.school.fans<fans);
});
test('a bigger name comes only when called out, and gives the place back when it is called off',()=>{
  const s=structuredClone(world);for(const x of Object.values(s.fighters))if(x.status==='active'){x.record.win=Math.max(x.record.win,5);if(!x.recent.length)x.recent=[[1,x.id,'win']];}
  let e,f;for(f of C.roster(s)){f.readyWeek=1;e=C.field(s,f.id,s.week+1).shy.find(e=>e.star);if(e)break;}
  assert(e);const place=C.placesNow(s),x=s.fighters[e.offer.opponentId],had=s.offers.find(o=>o.id===e.offer.id).opponentId;
  assert(place(x.id)<(place(f.id)||999)&&E.overall(x)>=E.overall(f)&&E.overall(x)-E.overall(f)<=C.CALL.above);
  assert(!s.offers.some(o=>o.week===e.offer.week&&o.opponentId===x.id));
  const b=C.challenge(s,f.id,e.offer.id,x.id);assert.equal(b.opponentId,x.id);assert.equal(b.called,'scorn');
  C.cancel(s,b.id);assert.equal(s.offers.find(o=>o.id===e.offer.id).opponentId,had);
});
test('a fair match is booked with somebody who wants it',()=>{
  const {s}=refusing();const place=C.placesNow(s);
  for(const b of C.bookAll(s).made){const f=s.fighters[b.fighterId],x=s.fighters[b.opponentId];if(C.answer(s,f,x,b,place).no)assert(!C.field(s,f.id,s.week).willing.some(o=>Math.abs(C.likely(s,f,s.fighters[o.opponentId],o)-.5)<.15));}
});
test('titles, tournaments and sworn matches are never refused in words',()=>{
  const {s,f,e}=refusing();assert(!R.reasons(s,f,{...e.offer,title:'crown'}).some(r=>r.key==='keen'));
});
