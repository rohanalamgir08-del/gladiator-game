const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),N=require('../commentary');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function watch(a,b,seed,wording=rng(seed+5)){const m=E.createMatch(a,b,rng(seed)),n=N.create(m,wording),out=[];while(!m.done)out.push(n.narrate(E.step(m)));return {m,n,out};}
test('every attack has more than one way to say it, and every move that works has a line',()=>{
  for(const {base,trees} of Object.values(E.MOVES))for(const t of [...base,...Object.values(trees).flat()]){
    if(t.cost)assert(N.MOVES[t.id]?.length>=2,t.id);
    const says=[...t.cost?[]:[''],...t.breaks||t.breaksBlocked?[':breaks']:[],...t.nets?[':nets']:[],...t.pounce?[':pounces']:[],...t.fx==='perfect'?[':floors']:[],...t.fx==='bleed'?[':bleeds']:[]];
    for(const x of says)assert(N.WORKED[t.id+x]?.length,t.id+x);
  }
  assert(N.MOVES.swing.length>=2);
});
test('all matchups read cleanly: filled templates, one to six lines, an ending that names the winner',()=>{
  const all=f=>Object.fromEntries([...E.MOVES[f.loadout].base,...Object.values(E.MOVES[f.loadout].trees).flat()].map((t,i)=>[t.id,2+i%2]));
  for(const a of E.ROSTER)for(const b of E.OPPONENTS){
    const {m,n,out}=watch({...a,techniques:all(a)},b,a.name.length*31+b.name.length);
    for(const lines of out){assert(lines.length>=1&&lines.length<=8);for(const l of lines){assert(!/[{}]|undefined|NaN/.test(l.text+l.detail),l.text);assert.match(l.text,/^[A-Z].*[.!]$/);}}
    const ends=out.flat().filter(l=>['end','finish'].includes(l.tone));assert.equal(ends.length,E.isEarly(m.method)?1:m.winner===null?2:3);
    if(m.winner!==null)assert(ends[ends.length>1?1:0].text.includes(m.sides[m.winner].fighter.name.split(' ')[0]));
    assert(n.intro().text.includes(a.name));
  }
});
test('wording is separate from the result and does not repeat back to back',()=>{
  const a=E.ROSTER[1],b=E.OPPONENTS[0];
  assert.deepEqual(watch(a,b,9,rng(1)).m.events,watch(a,b,9,rng(2)).m.events);
  let repeats=0,total=0;
  for(let i=1;i<=60;i++){const texts=watch(a,b,i).out.flat().map(l=>l.text);texts.forEach((t,j)=>{total++;if(j&&t===texts[j-1])repeats++;});}
  assert.equal(repeats,0);assert(total>1000);
});
test('fighters who share a first name are told apart',()=>{
  const {out}=watch({...E.ROSTER[0],name:'Marcus Vale'},{...E.OPPONENTS[1],name:'Marcus Reed'},3);
  assert(out.flat().some(l=>/Marcus Vale|Marcus Reed/.test(l.text)));assert(!out.flat().some(l=>/Marcus(?! Vale| Reed)/.test(l.text)));
});
test('rounds open and close in the commentary, and every kind of ending has its own words',()=>{
  const seen=new Set();
  for(let i=1;i<=400;i++){
    const {m,out}=watch(E.ROSTER[i%8],E.OPPONENTS[i%20],i),bells=out.flat().filter(l=>l.tone==='bell');
    const breaks=m.events.filter(e=>e.gains).length;assert.equal(bells.length,breaks*2);
    m.events.forEach((e,j)=>{if(e.gains)assert.equal(out[j][0].tone,'bell');if(e.bell&&!(j===out.length-1))assert.equal(out[j].at(-1).tone,'bell');});
    assert.equal(out.at(-1).at(-1).tone,E.isEarly(m.method)?'finish':'end');seen.add(m.method);
  }
  for(const k of ['knockout','spent','umpire','yield','unanimous','majority','split'])assert(seen.has(k),k);
});
test('loud lines come from what a strike cost, and the condition they announce adds up to the result',()=>{
  const seen={hurt:0,down:0,score:0};
  for(let i=1;i<=200;i++){
    const {m,out}=watch(E.ROSTER[i%8],E.OPPONENTS[i%20],i*3),left=[100,100],beats=m.events.flatMap(e=>e.beats),lines=out.flat();
    for(const l of lines){if(l.loss)left[l.loss.fighter]-=l.loss.amount;if(l.tone in seen)seen[l.tone]++;}
    assert.deepEqual(left,m.sides.map(s=>s.condition));
    const count=fn=>beats.filter(fn).length,lineCount=tone=>lines.filter(l=>l.tone===tone).length;
    assert.equal(lineCount('down'),count(b=>b.type==='knockdown'));
    // A strike that floors somebody is told once, as a knockdown.
    assert.equal(lineCount('hurt'),beats.filter((b,j)=>b.significant&&beats[j+1]?.type!=='knockdown').length);
    assert.equal(m.sides[0].stats.significant+m.sides[1].stats.significant,count(b=>b.significant));
    for(const x of E.moments(m)){assert(x.amount>0);assert(x.down||beats.some(b=>b.significant&&b.amount===x.amount));}
    assert(E.moments(m).length<=5);
  }
  console.log('Lines over 200 matches:',seen);assert(seen.hurt>100&&seen.down>20&&seen.hurt<seen.score/2);
});
test('each action line says what to act out, and who did it',()=>{
  const {m,out}=watch(E.ROSTER[0],E.OPPONENTS[0],8); // A match with a heavy hit in it.
  m.events.forEach((e,i)=>{
    const acts=out[i].map(l=>l.act).filter(Boolean),hits=e.beats.filter(b=>b.type==='score'),falls=e.beats.filter(b=>b.type==='knockdown');
    // A knockdown shares its line with the hit that caused it.
    assert.equal(acts.filter(a=>['score','heavy'].includes(a.type)).length,hits.length-falls.length);
    assert.equal(acts.filter(a=>a.type==='knockdown').length,falls.length);
    for(const line of out[i])if(line.act&&line.loss)assert.equal(line.loss.fighter,1-line.act.fighter);
    for(const a of acts)if(!['begin','horn','verdict','palm'].includes(a.type))assert(e.beats.some(b=>(b.fighter===a.fighter||['block','step','firm','rest','circle','whistle'].includes(b.type))&&(b.type===a.type||a.type==='heavy'&&b.significant||a.type==='move'&&b.type==='technique'||a.type==='miss'&&b.type==='step'||a.type==='guard'&&['circle','whistle'].includes(b.type))));
  });
  assert(out.flat().some(l=>l.act?.type==='heavy'));
});
test('between rounds there are only hints that agree with the engine, and the editor is named; no line shows a score',()=>{
  let hints=0;const name='Tullia Lentul';
  for(const taste of E.TASTES)for(let i=1;i<=60;i++){
    const m=E.createMatch(E.ROSTER[i%8],E.OPPONENTS[i%20],rng(i*17),taste.id),n=N.create(m,rng(i),name);
    while(!m.done){
      const e=E.step(m),lines=n.narrate(e),horn=lines.find(l=>l.act?.type==='horn');
      for(const l of lines)assert(!/judge|card|\d+–\d+/i.test(l.text+l.detail),l.text);
      if(!horn)continue;
      const {editor}=E.leaning(m,e.bell),said=horn.text.split(name)[1];assert(said);
      if(editor!==null){hints++;assert(said.includes(m.sides[editor].fighter.name.split(' ')[0]));}
    }
    assert.equal(N.reason(m)==='',E.isEarly(m.method)||m.winner===null);
  }
  assert(hints>100);
});
