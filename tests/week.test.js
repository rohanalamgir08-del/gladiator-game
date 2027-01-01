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
const dice=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
test('a letter calls a counter a counter, not by the move it answered',()=>{
  const all=C.rivals(career()),random=dice(5);let counters=0;
  for(let i=0;i<120;i++){
    const a=i%all.length,c=(i*7+3)%all.length,m=E.run(E.createMatch(all[a],all[c===a?(c+1)%all.length:c],random)),story=M.tell(m,PLAIN).join(' ');
    // A knockdown of the opponent is always told, so the biggest one names what caused it.
    const best=E.moments(m,8).filter(x=>x.fighter===0).sort((x,y)=>y.down-x.down||y.amount-x.amount)[0];if(!best?.down)continue;
    if(best.counter){counters++;assert.match(story,/ counter\b/);}else assert(best.technique==='swing'||story.includes(E.techniqueName(m.sides[0].fighter,best.technique)),story);
  }
  assert(counters);
});
const PLAIN={chance:.5,big:false,grudge:0,slide:0,streak:0,temper:'dry'};
test('lines told lately wait until the others are used up, and the oldest comes back first',()=>{
  const s=career(),b=bookAll(s)[0],random=dice(3),used=new Set(),last=[];
  for(let i=0;last.length<40&&i<400;i++){const m=E.run(E.createMatch(...C.matchup(s,b.id),random));if(m.winner===0)last.push(M.tell(m,PLAIN,used).at(-1).replace(/[A-Z][a-z]+/g,''));}
  for(let i=8;i<last.length;i++)assert(!last.slice(i-7,i).includes(last[i]),last[i]);
  const said=Array.from({length:9},(_,i)=>M.said({near:true,outcome:'win',other:''},used,i));assert.equal(new Set(said).size,9);
  assert.equal(M.said({near:false,outcome:'win',big:false,other:'X'},used),'');assert.match(M.said({near:false,outcome:'loss',big:true,other:'Maro'},used),/Maro/);
  assert(used.size<=300);
});
test('everybody free gets a turn when there are not enough places, whoever is weaker too',()=>{
  const s=career(),n={},random=dice(9);
  for(let w=0;w<10;w++){
    const {made,over}=C.bookAll(s);assert.equal(C.due(s).length,made.length);for(const f of over)assert(!C.fairest(s,f.id),f.name);
    for(const b of C.due(s)){const m=E.createMatch(...C.matchup(s,b.id),random);E.run(m);C.complete(s,b.id,m);n[b.fighterId]=(n[b.fighterId]||0)+1;}
    C.advance(s);
  }
  const counts=C.roster(s).map(f=>n[f.id]||0);assert(Math.max(...counts)-Math.min(...counts)<=2,counts.join());
});
test('a messenger tells every kind of match, for every kind of fighter, in whole sentences',()=>{
  const s=career(),b=bookAll(s)[0],random=dice(1),ways=new Set(),real=M.about(s,b);
  const kinds=[{},{title:true},{qualifier:true},{cup:true},{tour:true},{first:true},{maiden:true},{slide:3},{slide:12},{streak:4},{streak:12},{grudge:2},{owed:true},{old:true},{ending:true},{sour:true},...Object.keys(require('../temper.js').TEMPERS).map(temper=>({temper}))];
  assert.equal(real.first,true);assert(real.chance>0&&real.temper);
  for(let i=0;i<360;i++){
    const m=E.createMatch(...C.matchup(s,b.id),random);E.run(m);ways.add(m.method);
    const story=M.tell(m,{...PLAIN,...kinds[i%kinds.length]});assert(story.length>1);
    for(const line of story){assert.match(line,/^[A-Z][^]*[.”]$/,line);assert.doesNotMatch(line,/undefined|null|NaN|[{}]|  /,line);}
  }
  assert(ways.size>=3,[...ways].join());
});
test('letters do not repeat themselves',()=>{
  const s=career(),b=bookAll(s)[0],random=dice(4),used=new Set(),ends=[];
  for(let i=0;i<60;i++){const m=E.createMatch(...C.matchup(s,b.id),random);E.run(m);if(m.winner===0)ends.push(M.tell(m,PLAIN,used).at(-1));}
  assert(ends.length>6);for(let i=1;i<ends.length;i++)assert.notEqual(ends[i],ends[i-1]);assert(new Set(ends).size>=3);
});
test('the last line of a letter knows the fighter',()=>{
  const s=career(),b=bookAll(s)[0],random=dice(2),ends={};
  while(!ends.win||!ends.loss){const m=E.createMatch(...C.matchup(s,b.id),random);E.run(m);if(m.winner!==null)ends[m.winner?'loss':'win']??=m;}
  assert.match(M.tell(ends.win,{...PLAIN,slide:3}).at(-1),/three/i);assert.match(M.tell(ends.loss,{...PLAIN,slide:2}).at(-1),/^(?!.*in a row)/);
  assert.match(M.tell(ends.loss,{...PLAIN,slide:3}).at(-1),/four/);assert.match(M.tell(ends.win,{...PLAIN,streak:4}).at(-1),/^Five|five/i);assert.match(M.tell(ends.loss,{...PLAIN,streak:4}).at(-1),/four/i);
});
test('word comes of a match only while it can still go either way, and more often when more hangs on it',()=>{
  const s=career(),b=bookAll(s)[0],calls=x=>{const random=dice(5);let n=0;
    for(let i=0;i<120;i++){const m=E.createMatch(...C.matchup(s,b.id),random);while(!m.done){E.step(m);const w=M.urgent(m,x);if(w){assert(!m.done);assert.match(w.text,/^[A-Z][^{}]*\.$/);assert(w.weight>0);n++;break;}}}
    return n;};
  const plain=calls(PLAIN),rival=calls({...PLAIN,grudge:2});assert(plain>0);assert(rival>plain,plain+' '+rival);assert(rival<120);
});
test('word does not come every week, unless something big is going on',()=>{
  const at=(id,weight)=>({id,call:weight?{weight,text:'.'}:null}),list=[at('a',0),at('b',2),at('c',4)];
  assert.equal(M.worth(list,2).id,'c');assert.equal(M.worth(list,1),undefined);assert.equal(M.worth([...list,at('d',5)],1).id,'d');assert.equal(M.worth([at('a',0)],9),undefined);
});
test('a break matters after a knockdown and in a big match, not in an even start',()=>{
  const s=career(),m=bookAll(s).map(b=>E.createMatch(...C.matchup(s,b.id),()=>.5)).find(m=>{while(!m.done&&m.rounds.length<1)E.step(m);return !m.done;});assert(m,'a match that goes on');
  for(const x of m.sides){x.condition=90;x.stamina=90;}m.rounds[0].stats.forEach(x=>x.knockdowns=0);
  assert.equal(Plan.calls(m,false),null);assert(Plan.calls(m,true));
  m.sides[0].condition=20;assert.match(Plan.calls(m,false).text,/hurt|condition/i);
});
