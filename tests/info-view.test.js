const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),P=require('../people'),I=require('../info-view');
test('every class, build and trait explains itself',()=>{
  assert.deepEqual(Object.keys(I.TRAITS).sort(),Object.keys(E.TRAITS).sort());
  const keys=[...Object.keys(E.CLASSES).map(k=>'class:'+k),...Object.entries(E.BUILDS).flatMap(([c,b])=>Object.keys(b).map(k=>'build:'+c+':'+k)),...Object.keys(E.TRAITS).map(k=>'trait:'+k),...Object.keys(P.HIDDEN).map(k=>'hidden:'+k)];
  for(const k of keys){const x=I.about(k);assert(x.name&&(x.lines.length||x.desc),k);assert(!/undefined|NaN/.test(I.box(k)),k);}
});
test('explanations use the numbers of the engine',()=>{
  const text=k=>I.about(k).lines.map(x=>x[1]).join('. ');
  assert.match(text('class:bulwark'),/6% better chance to block.*high Resilience and Endurance, which cost 15% less XP/);
  assert.match(text('class:secutor'),/heavy attacks \(\+18%\)/);assert.match(text('trait:prodigy'),/40% less XP/);
  assert.match(text('build:bulwark:breaker'),/Power and Resilience start higher.*Speed and Combat IQ start lower/);
});
test('inside a card that is a button, nothing else is a button, and hidden traits show only when known',()=>{
  const f={...E.ROSTER[0],build:'wall',hiddenTraits:['loyal']};
  assert(!I.role(f,true).includes('<button'));assert.equal(I.role(f).match(/<button/g).length,2);
  assert(!I.traits(f,false).includes('Loyal'));assert(I.traits(f,true).includes('Loyal'));
});
test('a page says which tag is the personality and which are fighting traits',()=>{
  const f={...E.ROSTER[0],traits:['patient','quick'],hiddenTraits:['loyal']},html=I.nature(f,true);
  assert.match(html,/Personality<\/small><div><button[^>]*data-info="temper:/);assert.match(html,/Fighting traits<\/small><div><button[^>]*data-info="trait:patient"/);
  assert.match(html,/Hidden trait<\/small>/);assert(!I.nature(f,false).includes('Hidden trait'));
});
