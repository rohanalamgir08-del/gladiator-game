const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../engine.js'),C=require('../career.js'),P=require('../people.js'),D=require('../dilemmas.js'),Manner=require('../manner.js'),Life=require('../life.js'),Scouting=require('../scouting.js'),Commentary=require('../commentary.js'),Temper=require('../temper.js');
const S=E.Styles,world=C.fresh(3),people=C.rivals(world).filter(f=>E.overall(f)>=60);
const copy=f=>structuredClone(f),bouts=f=>f.record.win+f.record.loss+f.record.draw;
const own=s=>C.roster(s)[0];

test('everybody has a style with a name and a description',()=>{
  const names=new Set();
  for(const f of people){const name=Manner.name(f);assert.match(name,/^[A-Z][a-z-]+ [a-z ]+$/);assert.ok(Manner.described(f).length>30);names.add(name);}
  assert.ok(names.size>30,'only '+names.size+' names');
});
test('a small change does not cost anybody their name',()=>{
  for(const f of people){const p=E.prepared(f),was=S.called(p);assert.equal(S.called({...p,lead:p.lead+.03,heavy:p.heavy-.1},was),was);}
});
test('takedowns are for more than one class',()=>{
  const of=new Set(Object.entries(E.MOVES).flatMap(([c,l])=>[...l.base,...Object.values(l.trees).flat()].filter(t=>S.ATTACKS[t.id]?.type==='control').map(()=>c)));
  assert.ok(of.size>=4,[...of].join());assert.equal(S.TYPES.control,'Takedowns');
});
test('styles have changed in the past of a new world, within bounds',()=>{
  const all=C.rivals(world),changed=all.filter(f=>f.life.some(x=>x[1]==='style'));
  assert.ok(changed.length>all.length*.25&&changed.length<all.length*.9,changed.length+' of '+all.length);
  for(const f of all.filter(f=>f.ways)){
    f.ways.by.forEach((n,k)=>assert.ok(Math.abs(n)<=Manner.RULES.most[k]));
    for(const n of Object.values(f.ways.do||{}))assert.ok(n&&Math.abs(n)<=2);
    assert.equal(f.ways.open,undefined,'a rival does not wait for an answer');
  }
  for(const f of Object.values(world.fighters))for(const x of f.life.filter(x=>x[1]==='style'))assert.ok(!Life.WORDS.style(null,x[3])[0].includes('undefined'));
});
test('old legs lead less, in the long run',()=>{
  let young=0,old=0;
  for(const f of people.slice(0,40))for(const age of [24,35]){
    const g={...copy(f),age,ways:null};
    for(let i=0;i<20;i++){const o=people[(i*13+7)%people.length],m=E.run(E.createMatch({...g,start:null},{...o,id:'x'+o.id},E.seeded(i*77+1)));Manner.afterMatch(g,m,0,m.winner===0?'win':'loss',i);}
    if(age===24)young+=g.ways.by[0];else old+=g.ways.by[0];
  }
  assert.ok(old<young-400,old+' against '+young);
});
test('losing the same way again and again brings a crossroads, and both roads cost something',()=>{
  const f=copy(people[0]);f.ways={by:[0,0,0,0,0,0,0],sore:{'no-control':3},open:'hurt'};
  const {deepen,mend,top,low}=Manner.roads(f);
  assert.equal(low,'no-control');assert.equal(deepen.lessons[top],1);assert.equal(deepen.lessons[low],-1);assert.equal(mend.lessons[top],-1);assert.equal(mend.lessons[low],1);
  const a=copy(f),b=copy(f);Manner.take(a,'deepen',5);Manner.take(b,'mend',5);
  assert.equal(a.ways.open,undefined);assert.equal(b.ways.sore,undefined);
  const nets=people.filter(o=>o.loadout==='vanguard').map(E.prepared),hit=x=>nets.reduce((n,foe)=>n+S.leading(foe,{...E.prepared(f),wary:E.prepared(x).wary},foe.near)[2],0);
  assert.ok(hit(b)<hit(f)&&hit(f)<hit(a),'dealing with takedowns helps against a net');
});
test('the player is asked, whoever is asked says what they would do, and no answer leaves it to them',()=>{
  const start=()=>{const s=structuredClone(world),f=own(s);s.week=10;f.streak=7;f.ways={by:[0,0,0,0,0,0,0],open:'run'};s.dilemmas={now:{kind:'style',week:s.week,fighterId:f.id},last:0,recent:[]};return [s,f];};
  const [s,f]=start(),d=C.dilemma(s);assert.equal(d.options.length,3);
  for(const o of d.options)assert.ok(o.effect&&!/undefined|NaN/.test(o.label+o.effect),o.label);assert.ok(!/undefined/.test(d.title+d.text));
  const would=Manner.own(f)==='deepen'?0:1;assert.ok(d.options[2].effect.includes(d.options[would].label));
  const mood=f.morale;C.decide(s,1-would);assert.ok(f.morale<mood);assert.ok(f.ways.do);assert.equal(C.dilemma(s),null);
  const [t,g]=start();C.decide(t,2);const [u,h]=start();C.decide(u,would);assert.deepEqual(g.ways,h.ways);
});
test('every kind of crossroads has words',()=>{
  for(const open of ['hurt','age','run'])for(const low of ['no-cut','no-thrust','no-smash','no-control','careful','feet']){
    const s=structuredClone(world),f=own(s);f.age=33;f.ways={by:[0,0,0,0,0,0,0],open,sore:{[low]:3}};
    s.dilemmas={now:{kind:'style',week:s.week,fighterId:f.id},last:0,recent:[]};
    for(let i=0;i<3;i++){const t=structuredClone(s),d=C.dilemma(t);assert.ok(!/undefined|NaN/.test(JSON.stringify(d)));assert.ok(!/undefined/.test(C.decide(t,i)));}
  }
});
test('tempers take over at most once a match, are told of, and are remembered',()=>{
  const seen={};
  for(let i=0;i<700;i++){
    const a=people[i%people.length],b=people[(i*7+3)%people.length];if(a===b)continue;
    const m=E.run(E.createMatch(a,b,E.seeded(i)));
    m.sides.forEach((x,k)=>{
      const beats=m.events.flatMap(e=>e.beats).filter(z=>z.type==='character'&&z.fighter===k);assert.equal(beats.length,x.shown?1:0);
      if(x.shown){seen[x.shown]=(seen[x.shown]||0)+1;const f=copy([a,b][k]);Manner.afterMatch(f,m,k,'draw',1);assert.equal(f.ways.seen,1);}
    });
  }
  assert.equal(Object.keys(seen).length,Object.keys(Temper.TEMPERS).length,JSON.stringify(seen));
});
test('whoever wants revenge hears no orders',()=>{
  const f=people.find(f=>Temper.of(f)==='proud'),g=people.find(x=>x!==f),n=shame=>{const m=E.createMatch(f,g,E.seeded(1));E.setPlan(m,0,{tempo:'wait'});let leads=0;for(let i=0;i<600;i++){const t=E.createMatch(f,g,E.seeded(i));E.setPlan(t,0,{tempo:'wait'});t.sides[0].shame=shame;E.run(t);leads+=t.sides[0].stats.attempts;}return leads;};
  assert.ok(n(40)>n(0)*1.05);
});
test('a career keeps its styles when it is saved, and ends with a short record of them',()=>{
  const s=structuredClone(world),f=own(s);f.ways={by:[5,0,0,0,0,0,0],is:'2211',since:3,do:{cut:1},sore:{feet:1}};
  const box={};C.persist(s,{setItem:(k,v)=>box[k]=v});const back=C.load({getItem:k=>box[k]??null});assert.deepEqual(back.fighters[f.id].ways,f.ways);
  Manner.retire(f);assert.deepEqual(f.ways,{by:[5,0,0,0,0,0,0],is:'2211',do:{cut:1}});
});
