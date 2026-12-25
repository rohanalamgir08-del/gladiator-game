const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),I=require('../info-view'),C=require('../career'),K=require('../cup');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const KEYS=Object.keys(E.CLASSES),ATTRS=Object.keys(E.ATTRS);
// A plain fighter: everything at 72, every class move practiced, no traits.
const plain=(id,loadout,change={})=>({id,name:id,loadout,attrs:Object.fromEntries(ATTRS.map(k=>[k,72+(change[k]||0)])),skills:Object.fromEntries(E.treesFor({loadout}).map(k=>[k,72])),traits:change.traits||[],techniques:Object.fromEntries(E.TECHNIQUES[loadout].map(t=>[t.id,2]))});
// Share of matches a wins, with the corners swapped every other time.
function share(a,b,n,from=0){let won=0;for(let i=0;i<n;i++){const m=E.run(E.createMatch(...(i%2?[b,a]:[a,b]),rng((from+i)*7919+1)));won+=m.winner===null?.5:m.winner===i%2?1:0;}return won/n;}
test('every class beats two, struggles with two and is even with one',()=>{
  for(const k of KEYS){
    const beats=Object.keys(E.BEATS[k]),loses=KEYS.filter(x=>E.BEATS[x][k]);
    assert.equal(beats.length,2,k);assert.equal(loses.length,2,k);assert.equal(new Set([k,...beats,...loses]).size,5,k);
  }
});
test('a good matchup wins clearly more often between equals, without settling it',()=>{
  let sum=0,n=0;
  for(const k of KEYS)for(const x of Object.keys(E.BEATS[k])){const p=share(plain('a',k),plain('b',x),250);assert(p>.48&&p<.75,k+' '+x+' '+p);sum+=p;n++;}
  assert(sum/n>.56&&sum/n<.64,String(sum/n));
});
test('weapon skill sharpens a matchup and awareness dulls it',()=>{
  const a=plain('a','vanguard'),b=plain('b','bulwark'),base=E.matchup(a,b);assert(base>0);assert.equal(E.matchup(b,a),-base);assert.equal(E.matchup(a,plain('b','hoplomachus')),0);
  assert(E.matchup({...a,skills:{...a.skills,polearm:90}},b)>base);assert(E.matchup(a,{...b,skills:{...b.skills,awareness:90}})<base);
});
test('every attribute helps, and the ones a class lives on make a better fighter at the same overall',()=>{
  for(const k of ATTRS){let p=0;for(const c of KEYS)p+=share(plain('a',c,{[k]:16}),plain('b',c),200)/KEYS.length;assert(p>.52,k+' '+p);}
  for(const c of KEYS){
    const lean=E.CLASSES[c].lean,shaped=plain('a',c,Object.fromEntries(ATTRS.map(k=>[k,lean.includes(k)?10:-4])));
    assert.equal(Math.round(E.average(shaped)),72);assert(E.rating(shaped)>E.rating(plain('b',c)));assert(E.fit(shaped)>.03);assert.equal(E.fit(plain('b',c)),0);
  }
});
test('the estimate shown before a match comes true about as often as it says',()=>{
  const s=C.fresh(1),people=C.rivals(s).sort((a,b)=>a.id<b.id?-1:1),groups={};let r=rng(5),error=0,pairs=0,lopsided=0,even=0;for(let i=0;i<9;i++)r();
  while(pairs<900){
    const a=people[Math.floor(r()*people.length)],b=people[Math.floor(r()*people.length)];if(a===b||Math.abs(E.rating(a)-E.rating(b))>12)continue;
    const p=K.chance({...s,week:1e6},a,b),real=share({...a,id:'a'},{...b,id:'b'},16,pairs*16),g=groups[Math.min(4,Math.floor(p*5))]??=[0,0,0];pairs++;g[0]+=p;g[1]+=real;g[2]++;
    if(p>.44&&p<.56){even++;if(real>=.75||real<=.25)lopsided++;}
  }
  for(const [k,[p,real,n]] of Object.entries(groups))assert(Math.abs(p-real)/n<.05,k+': said '+(p/n).toFixed(2)+', was '+(real/n).toFixed(2));
  console.log('Called even but one-sided:',lopsided,'of',even);assert(lopsided/even<.28);
});
test('no trait is a burden in a fight',()=>{
  for(const t of Object.keys(E.TRAITS)){let p=0;for(const c of KEYS)p+=share(plain('a',c,{traits:[t]}),plain('b',c),250)/KEYS.length;assert(p>.47,t+' '+p);}
});
test('the class box names its matchups and why',()=>{
  const text=I.about('class:thraex').lines.map(x=>x[1]).join('. ');
  assert.match(text,/Strong against Murmillo: the curved blade.*Strong against Secutor/);assert.match(text,/Weak against Retiarius and Hoplomachus/);
});
