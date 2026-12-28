const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),C=require('../career'),K=require('../cup');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const KEYS=Object.keys(E.CLASSES),ATTRS=Object.keys(E.ATTRS);
// A plain fighter: everything at 72, every class move practiced, no traits.
const plain=(id,loadout,change={})=>({id,name:id,loadout,attrs:Object.fromEntries(ATTRS.map(k=>[k,72+(change[k]||0)])),skills:Object.fromEntries(E.treesFor({loadout}).map(k=>[k,72])),traits:change.traits||[],techniques:Object.fromEntries(E.TECHNIQUES[loadout].map(t=>[t.id,2]))});
// Share of matches a wins, with the corners swapped every other time. Made-up fighters are somebody else each time, since everybody fights a little differently.
function share(a,b,n,from=0){let won=0;for(let i=0;i<n;i++){const [x,y]=a.id==='a'?[{...a,id:'a'+(i>>1)},{...b,id:'b'+(i>>1)}]:[a,b],m=E.run(E.createMatch(...(i%2?[y,x]:[x,y]),rng((from+i)*7919+1)));won+=m.winner===null?.5:m.winner===i%2?1:0;}return won/n;}
test('no class beats everybody, and which class somebody meets still matters',()=>{
  let widest=0;
  for(const k of KEYS){let sum=0;for(const x of KEYS)if(x!==k){const p=share(plain('a',k),plain('b',x),240);sum+=p/5;widest=Math.max(widest,Math.abs(p-.5));}assert(sum>.36&&sum<.64,k+' '+sum.toFixed(2));}
  assert(widest>.05&&widest<.35,String(widest));
});
test('every attribute helps, and overall says how much',()=>{
  for(const k of ATTRS){let p=0;for(const c of KEYS)p+=share(plain('a',c,{[k]:16}),plain('b',c),300)/KEYS.length;assert(p>.515,k+' '+p);}
  for(const c of KEYS)assert(E.rating(plain('a',c,{power:16}))>E.rating(plain('b',c)));
});
test('some fighters beat better ones again and again, and the estimate knows which',()=>{
  const s=C.fresh(1),people=C.rivals(s).filter(f=>E.overall(f)>60).sort((a,b)=>a.id<b.id?-1:1);let good=[0,0],bad=[0,0],upset=0,pairs=0;
  for(let i=0;i<people.length;i++)for(let j=0;j<people.length;j++){
    const a=people[i],b=people[j],down=E.rating(b)-E.rating(a);if(down<4||down>6)continue;pairs++;const n=E.suits(a,b);
    if(n>7){upset++;if(good[1]<40){good[0]+=share(a,b,20,j);good[1]++;}}else if(n<-4&&bad[1]<160){bad[0]+=share(a,b,20,j);bad[1]++;}
  }
  const [g,w]=[good,bad].map(([x,n])=>x/n);console.log('4 to 6 down: a very good matchup wins',g.toFixed(2),'a bad one',w.toFixed(2),'very good ones:',(upset/pairs).toFixed(3));
  assert(g>.45,'good '+g);assert(w<.3,'bad '+w);assert(upset/pairs>.02&&upset/pairs<.25,'rare '+upset/pairs);
});
test('the estimate shown before a match comes true about as often as it says',()=>{
  const s=C.fresh(1),people=C.rivals(s).sort((a,b)=>a.id<b.id?-1:1),groups={};let r=rng(5),error=0,pairs=0,lopsided=0,even=0;for(let i=0;i<9;i++)r();
  while(pairs<900){
    const a=people[Math.floor(r()*people.length)],b=people[Math.floor(r()*people.length)];if(a===b||Math.abs(E.rating(a)-E.rating(b))>12)continue;
    const p=K.chance({...s,week:1e6},a,b,E.suits(a,b)),real=share(a,b,16,pairs*16),g=groups[Math.min(4,Math.floor(p*5))]??=[0,0,0];pairs++;g[0]+=p;g[1]+=real;g[2]++;
    if(p>.44&&p<.56){even++;if(real>=.75||real<=.25)lopsided++;}
  }
  for(const [k,[p,real,n]] of Object.entries(groups))assert(Math.abs(p-real)/n<.05,k+': said '+(p/n).toFixed(2)+', was '+(real/n).toFixed(2));
  console.log('Called even but one-sided:',lopsided,'of',even);assert(lopsided/even<.28);
});
test('no trait is a burden in a fight',()=>{
  for(const t of Object.keys(E.TRAITS)){let p=0;for(const c of KEYS)p+=share(plain('a',c,{traits:[t]}),plain('b',c),250)/KEYS.length;assert(p>.45,t+' '+p);}
});
