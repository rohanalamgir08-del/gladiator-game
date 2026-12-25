const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine.js'),T=require('../development.js'),shape=require('./shape');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const attrs=Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,65]));
const balanced=(base,id,changes={})=>({...base,id,attrs:{...attrs},skills:Object.fromEntries(Object.keys(base.skills).map(k=>[k,65])),traits:[],...changes});
test('all roster/opponent combinations finish with valid meters and recorded pressure',()=>{
  for(const a of E.ROSTER)for(const b of E.OPPONENTS)for(let i=1;i<=30;i++){
    const m=E.run(E.createMatch(a,b,rng(i)));assert(m.done);assert(m.turn<=E.RULES.maxTurns);
    assert.equal(m.events.length,m.turn);assert([0,1,null].includes(m.winner));
    for(const e of m.events)for(const s of e.meters)for(const v of Object.values(s))assert(Number.isFinite(v)&&v>=0&&v<=100);
    for(const s of m.sides){assert(s.stats.landed<=s.stats.attempts);assert(s.stats.blocks>=0);}
    assert.equal(m.sides[0].stats.pressure,100-m.sides[1].condition);assert.equal(m.sides[1].stats.pressure,100-m.sides[0].condition);
    assert.equal(E.step(m),null);
    assert(m.events.every(e=>e.actions.every((id,j)=>['guard','rest','swing'].includes(id)||m.sides[j].fighter.techniques[id]>0)));
  }
});
test('all six classes have distinct equipment and scoring choices; comparable matchups vary',()=>{
  const bases=Object.keys(E.CLASSES).map(k=>E.ROSTER.find(f=>f.loadout===k));
  assert.equal(new Set(bases.map(f=>E.CLASSES[f.loadout].equipment)).size,6);
  const stats={};
  for(const a of bases)for(const b of bases){if(a===b)continue;let wins=0,loss=0;
    for(let i=1;i<=100;i++){const m=E.run(E.createMatch(balanced(a,'a',{techniques:Object.fromEntries(E.TECHNIQUES[a.loadout].map((t,j)=>[t.id,j===2?0:2]))}),balanced(b,'b',{techniques:Object.fromEntries(E.TECHNIQUES[b.loadout].map((t,j)=>[t.id,j===2?0:2]))}),rng(i)));if(m.winner===0)wins++;if(m.winner===1)loss++;}
    stats[a.loadout+' vs '+b.loadout]=[wins,loss];assert(wins>0&&loss>0);
  }console.log('Comparable class matchups:',stats);
});
test('attributes matter while overall field does not decide matches',()=>{
  const low=balanced(E.ROSTER[0],'low',{attrs:Object.fromEntries(Object.keys(attrs).map(k=>[k,35]))});
  const high=balanced(E.ROSTER[0],'high',{attrs:Object.fromEntries(Object.keys(attrs).map(k=>[k,85]))});
  let wins=0;for(let i=1;i<=200;i++)if(E.run(E.createMatch(high,low,rng(i))).winner===0)wins++;
  assert(wins>130);assert(E.overall(high)>E.overall(low));
  const a={...E.ROSTER[0],overall:1},b=E.OPPONENTS[0];
  assert.deepEqual(E.run(E.createMatch(a,b,rng(90))).events,E.run(E.createMatch({...a,overall:99},b,rng(90))).events);
});
test('technique mastery and discipline proficiency independently affect scoring',()=>{
  const a=balanced(E.ROSTER[0],'a',{techniques:{shortcut:1,shove:0}}),b=E.OPPONENTS[0];
  const sums=[0,0,0,0];
  for(let i=1;i<=250;i++){
    [a,{...a,techniques:{shortcut:3,shove:0}},{...a,skills:{...a.skills,sword:30}},{...a,skills:{...a.skills,sword:90}}].forEach((f,j)=>sums[j]+=E.run(E.createMatch(f,b,rng(i))).sides[0].stats.landed);
  }console.log('Mastery low/high; discipline low/high:',sums);assert(sums[1]>sums[0]);assert(sums[3]>sums[2]);
});
test('multiple traits change choices; prerequisites and mastery stay meaningful',()=>{
  const a=balanced(E.ROSTER[0],'a',{techniques:{shortcut:1,cleave:1}}),b=E.OPPONENTS[0],count=[0,0];
  for(let i=1;i<=200;i++)[['driven','steady'],['patient','steady']].forEach((traits,j)=>{const m=E.run(E.createMatch({...a,traits},b,rng(i)));count[j]+=m.sides[0].stats.techniques.cleave?.attempts||0;assert(!m.sides[0].stats.techniques.lowcut&&!m.sides[0].stats.techniques.ramming);});
  assert(count[0]>count[1]);const t=E.technique(a,'ramming');assert(!T.status(a,t).open);assert(T.status({...a,skills:{...a.skills,shield:70}},t).open);
  assert(!T.status({...a,skills:{...a.skills,shield:69}},t).open);
  assert(!T.status({...a,skills:{...a.skills,shield:70},techniques:{shove:0}},t).open);
  assert(T.cost({...a,traits:['quick']},'technique',t.id)<T.cost({...a,traits:[]},'technique',t.id));
});
test('each of seven attributes has an observable effect on intended match outcomes',()=>{
  for(const [key,metric] of Object.entries({power:'pressure',speed:'initiative',endurance:'stamina',resilience:'condition',strength:'pressure',dexterity:'landed',iq:'landed'})){
    const sums=[0,0];
    for(let j=0;j<2;j++)for(let i=1;i<=300;i++){
      const a=balanced(E.ROSTER[0],'a',{attrs:{...attrs,[key]:j?90:40}});
      const s=E.run(E.createMatch(a,E.OPPONENTS[0],rng(i))).sides[0];sums[j]+=metric in s?s[metric]:s.stats[metric];
    }console.log(key,metric,sums);assert(sums[1]>sums[0],key+' should influence '+metric);
  }
});
test('post-fight condition and pressure claims are independent, including ties',()=>{
  const m=E.run(E.createMatch(E.ROSTER[0],E.OPPONENTS[0],rng(4)));
  const [a,b]=m.sides;a.condition=70;b.condition=40;a.stats.pressure=10;b.stats.pressure=20;
  let report=E.factors(m).join(' ');assert(report.includes(a.fighter.name+' retained more condition'));assert(report.includes(b.fighter.name+' applied more pressure'));assert(!report.includes(a.fighter.name+' applied more pressure'));
  a.stats.pressure=b.stats.pressure;assert(!E.factors(m).join(' ').includes('applied more pressure'));
  a.condition=b.condition;assert(!E.factors(m).join(' ').includes('retained more condition'));
});


test('overall counts craft: skills and techniques, and most those of the class',()=>{
  for(const c of Object.keys(E.CLASSES)){
    const f=shape({id:'a',loadout:c},70),raise=(kind,key,by)=>E.rating({...f,[kind]:{...f[kind],[key]:(f[kind][key]||0)+by}})-E.rating(f),rest=E.UNIVERSAL.find(k=>!E.FOCUS[c].includes(k));
    assert.equal(E.overall(f),70,c);
    for(const k of [...E.CLASSES[c].skills,...E.FOCUS[c]])assert(raise('skills',k,10)>raise('skills',rest,10)&&raise('skills',rest,10)>0,c+' '+k);
    assert(raise('attrs',E.CLASSES[c].lean[0],10)>raise('attrs',Object.keys(E.ATTRS).find(k=>!E.CLASSES[c].lean.includes(k)),10));
    for(const t of E.trainedBy(f).flatMap(k=>E.treeOf(f,k)).filter(t=>t.path))assert(raise('techniques',t.id,1)>0,t.name);
    assert.equal(E.overall({...f,attrs:Object.fromEntries(Object.keys(f.attrs).map(k=>[k,99])),skills:Object.fromEntries(Object.keys(f.skills).map(k=>[k,99]))}),99,'never above 99');
  }
});
test('provisional star bands handle every threshold',()=>{
  // The scale is a table that is meant to be changed, so only its shape is checked.
  assert.equal(E.starRating(0),1);assert.equal(E.starRating(100),5);
  E.STARS.forEach(([least,stars],i)=>{
    assert.equal(E.starRating(least),stars);assert.equal(E.starRating(least-1),E.STARS[i+1]?.[1]??1);
    if(i)assert(least<E.STARS[i-1][0]&&stars<E.STARS[i-1][1]);
  });
});
