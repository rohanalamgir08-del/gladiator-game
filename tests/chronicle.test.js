const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../history'),B=require('../titles'),Temper=require('../temper');
const fighter=id=>({id,name:id,status:'active',record:{win:0,loss:0},moves:[],seasons:[],recent:[],met:{},life:[],traits:[],loadout:'thraex'});
const world=()=>({week:30,school:{id:'a',name:'Laurel'},schools:{b:{id:'b',name:'Tide'}},titles:B.start(),fighters:{one:fighter('one'),two:fighter('two')},cup:{past:[]},tours:{past:[]},years:[]});
const join=week=>({week,type:'joined',schoolId:'a'});
test('shared school requires overlapping years and distinguishes family',()=>{
 const s=world(),{one,two}=s.fighters;one.moves=[join(1),{week:5,type:'left'}];two.moves=[join(5)];
 assert.equal(H.connection(s,one,two),'');two.moves=[join(4)];
 assert.equal(H.connection(s,one,two),'Former teammates at Laurel');two.kin={id:'one'};
 assert.equal(H.connection(s,one,two),'Family rivals');
});
test('five different recorded upset victims required',()=>{
 const s=world(),f=s.fighters.one;f.life=Array.from({length:6},()=>[1,'upset','two',10]);
 assert.equal(H.careerStory(s,f),null);f.life.forEach((x,i)=>x[2]='r'+i);
 assert.equal(H.careerStory(s,f)[0],'Giant slayer');
});
test('comeback is dated, expires, and leaves the save untouched',()=>{
 const s=world(),t=s.titles[B.GRAND];Object.assign(t,{holder:'one',since:29,reigns:[['one','a',1,5,1,'lost']]});
 const before=JSON.stringify(s);assert.match(H.feature(s).text,/24 weeks/);
 assert.equal(H.careerStory(s,s.fighters.one)[0],'The return');assert.equal(JSON.stringify(s),before);
 s.week=33;assert.equal(H.feature(s),undefined);
});
test('school stories count finals only within the time window and honour one fighter per class',()=>{
 const s=world();s.cup.past=[[300,'a','b'],[299,'b','a'],[280,'b','a']];
 const x={h:s.school,people:[],schoolsCups:[],reigns:[],cups:[{id:'one'},{id:'two'},{id:'two'}],place:1};
 assert.match(H.tradition(s,x)[0][1],/1–1/);assert.deepEqual(H.honourRoll(s,x).map(x=>x.id),['two']);
});
test('background shifts only the matching morale response',()=>{
 const f=fighter('one'),g={...f,background:'performer'};
 assert.equal(Temper.of(f),Temper.of(g));assert.equal(Temper.feels(g,'loss'),Temper.feels(f,'loss'));
 assert.equal(Temper.feels(g,'win'),1.2*Temper.feels(f,'win'));
});
test('recorded era counts actual winners',()=>{
 const s=world();s.years=[296,297,298,299].map(year=>({year,best:['one']}));s.school.region='Aurelia';s.cup.past=s.years.map(y=>[y.year,'a','b']);
 assert.match(H.decade(s,{from:296,to:299}),/Aurelia took 4 of 4/);
});
