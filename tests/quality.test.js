const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../engine.js'),P=require('../people.js'),M=require('../economy.js'),Ring=require('../circuits.js'),C=require('../career.js'),V=require('../fights-view.js'),R=require('../race.js'),shape=require('./shape.js');
const FIRST=C.pack(C.fresh(3)),pit={circuit:0},end=(method,round=3)=>({method,round});
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' is not '+b);

test('stronger opponents teach more, and a good matchup changes nothing',()=>{
  let last=0;for(let gap=-25;gap<=25;gap++){const n=Ring.lesson(pit,gap);assert(n>=last&&n>=.4&&n<=1.25);last=n;}
  near(Ring.lesson(pit,0),1);near(Ring.lesson(pit,-10),.65);near(Ring.lesson(pit,-7.5),.775);near(Ring.lesson(pit,-40),.4);near(Ring.lesson(pit,40),1.25);
  assert.equal(Ring.xp(pit,'win'),Math.round(P.XP.win*Ring.LEVELS[0].xp));assert(Ring.xp(pit,'win',-12)<Ring.xp(pit,'win')*.6);
});
test('a defeat against somebody better teaches by how it went',()=>{
  const at=(m,gap=8)=>Ring.lesson(pit,gap,'loss',m);
  assert(at(end('unanimous'))>Ring.lesson(pit,8));near(at(end('knockout')),.9);near(at(end('knockout',1)),.7);
  near(at(end('knockout',1),0),1);near(at(end('knockout',1),-10),.65);
  // Losing on purpose to the best never teaches as much as winning.
  for(let gap=0;gap<30;gap++)assert(Ring.xp(pit,'loss',gap,end('split'))<Ring.xp(pit,'win',gap));
});
test('matches nobody chose never teach less than usual',()=>{
  for(const e of [{circuit:'title',title:'grand'},{circuit:'cup-grand',tour:'grand'},{circuit:'schools',cup:true}]){near(Ring.lesson(e,-14),1);near(Ring.lesson(e,8,'loss',end('knockout',1)),1);assert(Ring.lesson(e,10)>1);}
});
test('reputation comes from whom you beat',()=>{
  const s=C.open(FIRST),[f,x]=Object.values(s.fighters).filter(f=>f.status==='active');
  const moves=(mine,theirs,winner)=>{shape(f,mine);shape(x,theirs);f.rating=x.rating=1700;const a={reputation:50},b={reputation:50};M.shiftReputation(a,b,winner,[f,x]);near(a.reputation+b.reputation,100);return a.reputation-50;};
  const easy=moves(80,66,0),even=moves(80,80,0),upset=moves(70,84,0);
  assert(easy>0&&easy<even*.65,'an easy win: '+easy);assert(upset>even*1.3,'an upset: '+upset);assert(moves(80,66,1)<-even*1.3,'losing to somebody weak hurts');
});
test('what a match pays into is what the report says',()=>{
  const s=C.open(FIRST),f=C.roster(s)[0],b=C.bookFairest(s,f.id),x=s.fighters[b.opponentId],gap=E.overall(x)-E.overall(f),had=[f.xp,x.xp];
  const m=E.run(E.createMatch(...C.matchup(s,b.id),E.seeded(5))),r=C.complete(s,b.id,m);
  assert.equal(r.lesson.gap,gap);assert.equal(f.xp-had[0],r.earned);assert.equal(r.earned,Ring.xp(b,r.outcome,gap,m));
  assert.equal(x.xp-had[1],Ring.xp(b,P.inverse(r.outcome),-gap,m),'rivals learn by the same rule');
});
test('the report says why a match taught more or less',()=>{
  const foe={name:'Titus Vale'},say=(gap,outcome,m)=>V.taught({part:Ring.lesson(pit,gap,outcome,m),gap},outcome,foe);
  assert.equal(say(0,'win'),'');assert.match(say(-10,'win'),/not much of a test.*−35% XP/);assert.match(say(8,'win'),/more to learn.*\+16% XP/);
  assert.match(say(8,'loss',end('split')),/Holding out.*\+36% XP/);assert.match(say(8,'loss',end('knockout',1)),/too soon.*−30% XP/);
});
test('the strength of an opponent counts for most of Season Merit',()=>{
  assert.equal(R.RULES.result,.25);const worth=(won,at)=>R.RULES.result*won+(1-R.RULES.result)*at;
  assert(worth(0,.85)>worth(1,.4),'a defeat against the best is worth more than beating somebody weak');
});
