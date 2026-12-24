const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../guide-view.js'),Terms=require('../terms.js'),Info=require('../info-view.js'),E=require('../engine.js'),C=require('../career.js');

test('every page can be read before and during a career, without holes',()=>{
  const save=C.fresh(1);
  for(const id of Object.keys(G.PAGES))for(const s of [null,save]){
    const html=G.page(s,id);assert(html.length>400,id);assert.doesNotMatch(html,/undefined|NaN|\[object|null/,id);
  }
  assert.equal(G.page(null,'nonsense'),G.index());
});
test('every attribute, skill, class and trait is explained',()=>{
  assert.deepEqual(Object.keys(Terms.ATTRIBUTES).sort(),Object.keys(E.ATTRS).sort());
  assert.deepEqual(Object.keys(Terms.SKILLS).sort(),Object.keys(E.DISCIPLINES).sort());
  for(const [k,name] of Object.entries({...E.ATTRS,...E.DISCIPLINES}))assert.equal(Terms.ALL[k].name,name);
  for(const c of Object.values(E.CLASSES))assert(G.page(null,'classes').includes(c.name));
  for(const t of Object.keys(E.TRAITS))assert(Info.TRAITS[t],t);
});
test('every word leads to a page of the Guide',()=>{
  for(const k of Object.keys(Terms.ALL)){assert(Info.box('term:'+k).includes(Terms.ALL[k].name));assert(Object.hasOwn(G.PAGES,Info.guide('term:'+k)),k);}
  for(const key of ['class:bulwark','build:bulwark:wall','trait:steady','hidden:loyal','taste:force'])assert(Object.hasOwn(G.PAGES,Info.guide(key)),key);
});
test('what the Guide says about attributes is true in the engine',()=>{
  // The better fighter in one attribute wins more often, whichever it is.
  const f=(id,extra)=>({id,name:id,loadout:'thraex',attrs:{...Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,60])),...extra},skills:Object.fromEntries(E.UNIVERSAL.concat(E.CLASSES.thraex.skills).map(k=>[k,65])),techniques:Object.fromEntries(E.TECHNIQUES.thraex.map(t=>[t.id,1])),traits:[]});
  for(const k of Object.keys(E.ATTRS)){
    let n=0,seed=7;const rng=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
    for(let i=0;i<1500;i++){const m=E.createMatch(f('a',{[k]:90}),f('b',{}),rng);while(!m.done)E.step(m);n+=m.winner===0?1:m.winner===1?-1:0;}
    assert(n>45,k+' '+n);
  }
});
