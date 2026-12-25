const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../career.js'),E=require('../engine.js'),V=require('../card-view.js'),M=require('../messenger.js'),Mood=require('../morale.js'),Plan=require('../plan-view.js');
const FIRST=C.pack(C.fresh(3)),career=()=>C.open(FIRST);
const bookAll=s=>{for(const f of C.roster(s))try{C.bookFairest(s,f.id);}catch{}return C.due(s);};
const finish=(s,b)=>{const m=E.createMatch(...C.matchup(s,b.id),()=>.5);E.run(m);return C.complete(s,b.id,m);};
const board=(s,x={})=>V.board(s,{due:C.due(s),free:0,full:()=>'',seen:()=>false,viewing:{speed:1,feed:'play',corner:'matters'},settings:{speeds:[1,2],feeds:[['play','Play by play']]},plans:{},...x});

test('there is time for two matches a week, and it comes back with the next one',()=>{
  const s=career(),[a,b,c]=bookAll(s);assert(c,'three matches to choose from');assert.equal(C.tripsLeft(s),2);
  C.travel(s,a);C.travel(s,a);assert.equal(C.tripsLeft(s),1,'the same match is one journey');C.travel(s,b);
  assert.equal(C.tripsLeft(s),0);assert(C.canGo(s,a));assert(!C.canGo(s,c));assert.throws(()=>C.travel(s,c),/two|2/);
  assert.equal(C.tripsLeft(C.open(C.pack(s))),0,'it survives a save');
  for(const x of C.due(s))finish(s,x);C.advance(s);assert.equal(C.tripsLeft(s),2);
});
test('every match of a Cup tie is one journey',()=>{
  const s=career();C.travel(s,{id:'k1',cup:true});C.travel(s,{id:'k2',cup:true});assert.equal(C.tripsLeft(s),1);assert(C.wasThere(s,{id:'k3',cup:true}));
});
test('a fighter is glad of a visit',()=>{
  const after=go=>{const s=career(),b=bookAll(s)[0];if(go)C.travel(s,b);finish(s,b);return s.fighters[b.fighterId];};
  const near=after(true),far=after(false);assert(near.morale>far.morale);
  assert(near.moraleLog.some(x=>x[1]==='there'));assert(!far.moraleLog.some(x=>x[1]==='there'));assert(Mood.REASONS.there);
});
test('the week lists every match, and offers no third journey',()=>{
  const s=career(),due=bookAll(s);
  let html=board(s);for(const b of due)assert(html.includes('data-go-to="'+b.id+'"'));assert.match(html,/time for two matches/);assert.match(html,/Stay home/);
  C.travel(s,due[0]);assert.match(board(s),/one more match/);
  C.travel(s,due[1]);html=board(s);assert(!html.includes('data-go-to'));assert.match(html,/been at two matches/);
  assert.match(board(s,{due:[],free:3}),/Add a fair match for all 3/);
});
test('a messenger tells every kind of match in whole sentences, and never the wrong winner',()=>{
  const s=career(),b=bookAll(s)[0];let seed=1;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},ways=new Set();
  for(let i=0;i<150;i++){
    const m=E.createMatch(...C.matchup(s,b.id),random);E.run(m);ways.add(m.method);
    const story=M.tell(m);assert(story.length>0);
    for(const line of story){assert.match(line,/^[“A-Z0-9][^]*[.!?”]$/,line);assert.doesNotMatch(line,/undefined|null|NaN|\{|\}|  /,line);}
  }
  assert(ways.size>=3,[...ways].join());
});
test('word comes of a match only while it can still go either way',()=>{
  const s=career(),b=bookAll(s)[0];let seed=5,called=0;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<120;i++){const m=E.createMatch(...C.matchup(s,b.id),random);while(!m.done){E.step(m);const x=M.urgent(m,.5,false);if(x){assert(!m.done);assert(x.text);assert(x.weight>0);called++;break;}}}
  assert(called>0&&called<120,called+' of 120');
});
test('a break matters after a knockdown and in a big match, not in an even start',()=>{
  const s=career(),m=E.createMatch(...C.matchup(s,bookAll(s)[0].id),()=>.5);
  while(!m.done&&m.rounds.length<1)E.step(m);assert(!m.done);
  for(const x of m.sides){x.condition=90;x.stamina=90;}m.rounds[0].stats.forEach(x=>x.knockdowns=0);
  assert.equal(Plan.calls(m,false),null);assert(Plan.calls(m,true));
  m.sides[0].condition=20;assert.match(Plan.calls(m,false).text,/hurt|condition/i);
});
