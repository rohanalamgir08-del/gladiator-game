const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../lesson-view.js'),C=require('../career.js'),E=require('../engine.js'),G=require('../guide-view.js');
const ui=x=>({view:'homeView',picker:false,match:null,corner:false,before:false,result:false,...x});
const FIRST=C.pack(C.fresh(3)),career=()=>{const s=C.open(FIRST);L.begin(s);return s;}; // One world for all of them.
const book=s=>{const o=C.offers(s).find(o=>o.week===s.week&&!C.eligibility(s,'tavia',o));C.book(s,'tavia',o.id);return s.bookings.at(-1);};

test('the tutorial follows what the player does, from the first booking to the next week',()=>{
  const s=career(),at=x=>L.look(s,ui(x));
  assert.equal(at().key,'1book');assert.equal(at({view:'calendarView'}).key,'1who');assert.equal(at({picker:true}).key,'1foe');
  const b=book(s);assert.equal(at().key,'2go');
  const m=E.createMatch(...C.matchup(s,b.id),()=>.5);assert.equal(at({match:m,corner:true,before:true}).key,'2pace');
  assert.equal(at({match:m}).key,'3condition');m.turn=6;assert.equal(at({match:m}).key,'3stamina');m.turn=11;assert.equal(at({match:m}).key,'3momentum');m.turn=20;assert.equal(at({match:m}),null);m.turn=0;
  E.run(m);C.complete(s,b.id,m);assert.equal(at({match:m,result:true}).key,'4result');
  s.fighters.tavia.xp+=500;assert.equal(at().step,5);assert.equal(at({view:'trainingView',fighter:'tavia'}).key,'5buy');
  C.train(s,'tavia','attribute','speed');assert.equal(at().key,'6week');
  C.advance(s);assert.equal(at().key,'6end');assert.equal(at().last,true);L.over(s);assert.equal(at(),null);
});
test('Next always has something to do',()=>{
  const s=career(),at=x=>L.look(s,ui(x)),pressed=x=>assert(x.press?.length,x.key);
  pressed(at());pressed(at({view:'calendarView'}));pressed(at({picker:true}));const b=book(s);pressed(at());
  const m=E.createMatch(...C.matchup(s,b.id),()=>.5);pressed(at({match:m,corner:true,before:true}));
  for(const key of ['3condition','3stamina','3momentum']){const x=at({match:m});assert.equal(x.key,key);assert.equal(x.press,null);L.pass(s,x);}
  assert.equal(at({match:m}),null);E.run(m);C.complete(s,b.id,m);assert.deepEqual(at({match:m,result:true}).press,['#back']);
  s.fighters.tavia.xp+=500;pressed(at());pressed(at({view:'rosterView'}));pressed(at({view:'profileView'}));
  const xp=s.fighters.tavia.xp;L.pass(s,at({view:'trainingView',fighter:'tavia'}));assert.equal(at().key,'6week');assert.equal(s.fighters.tavia.xp,xp);
});
test('a cancelled match goes back a step, and a week without a match does not end the tutorial',()=>{
  const s=career(),b=book(s);assert.equal(L.look(s,ui()).step,2);C.cancel(s,b.id);assert.equal(L.look(s,ui()).step,1);
  C.advance(s);assert.equal(L.look(s,ui()).step,1);
});
test('careers without a tutorial get neither steps nor tips, and it survives a save',()=>{
  const old=C.open(FIRST);assert.equal(L.look(old,ui()),null);assert.equal(L.tip(old),null);
  const s=career();assert.deepEqual(C.open(C.pack(s)).lesson,s.lesson);
});
test('a tip comes once, after the tutorial, and leads to a page of the Guide',()=>{
  const s=career();C.roster(s)[0].morale=20;assert.equal(L.tip(s),null);L.over(s);s.lesson.week=s.week-2;
  assert.equal(L.tip(s).key,'unhappy');L.seen(s,'unhappy');assert.notEqual(L.tip(s)?.key,'unhappy');
  for(const [key,when,,page] of L.TIPS){assert(Object.hasOwn(G.PAGES,page),key);assert.doesNotThrow(()=>when(s),key);}
});
