const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),Mood=require('../morale'),T=require('../temper'),Info=require('../info-view');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD);
test('everybody has one temper for life, and all of them are common',()=>{
  const count={};
  for(const f of Object.values(WORLD.fighters)){const k=T.of(f);assert.equal(T.of({...f,age:f.age+9,record:{},schoolId:null}),k);count[k]=(count[k]||0)+1;}
  const all=Object.keys(WORLD.fighters).length;for(const k of T.KEYS)assert(count[k]>all*.05&&count[k]<all*.25,k+' '+count[k]);
});
test('every temper has a line for every event, short and with the rival named',()=>{
  for(const k of T.KEYS){assert.deepEqual(Object.keys(T.LINES[k]),T.EVENTS);for(const list of Object.values(T.LINES[k])){assert(list.length);for(const x of list)assert(x.length<=60,x);}}
  const f=WORLD.fighters.cassian;
  for(const e of T.EVENTS)for(let w=0;w<6;w++){const x=T.line(f,e,w,WORLD.fighters.tavia);assert(!/[{}]|undefined/.test(x));assert.equal(x,T.line(f,e,w,WORLD.fighters.tavia));}
});
test('a temper moves morale a little, and waiting never goes below the floor',()=>{
  const s=fresh(),f=s.fighters.cassian,names={};f.hiddenTraits=[];f.traits=[];
  for(let i=0;Object.keys(names).length<8;i++){f.name='Name'+i;names[T.of(f)]??=f.name;}
  const after=(k,reason,n)=>{f.name=names[k];f.morale=60;return Mood.shift(s,f,reason,n);};
  assert(after('proud','loss',-10)<after('humble','loss',-10));assert(after('fiery','grudgeWin',10)>after('gentle','grudgeWin',10));assert.equal(after('proud','feast',5),5);
  for(const k of T.KEYS){f.name=names[k];f.morale=26;for(let i=0;i<9;i++)Mood.shift(s,f,'bench',-2);assert(f.morale>=25&&f.morale<=26);f.morale=10;assert.equal(Mood.shift(s,f,'bench',-2),0);
    const x=Info.about('temper:'+k);assert.equal(x.name,T.TEMPERS[k].name);assert(x.lines.length);}
});
test('what they say follows what happened to them',()=>{
  const s=fresh(),f=s.fighters.cassian,g=Object.values(s.fighters).find(x=>x.schoolId!==s.school.id&&x.status==='active'),is=(e,foe)=>assert.equal(Mood.says(s,f),T.line(f,e,s.week,foe));
  is('fresh');P.applyResult(f,g.id,'win',s.week,s.week+2,['knockout',1]);is('win',g);
  P.applyResult(f,g.id,'loss',s.week,s.week+2,['knockout',1]);P.applyResult(f,g.id,'loss',s.week,s.week+2,['knockout',1]);is('grudgeLoss',g);
  s.week+=2;f.readyWeek=s.week+1;is('resting');f.readyWeek=s.week;f.retireWeek=s.week+20;is('last');f.retireWeek=null;assert.equal(Mood.says(s,f,true),T.line(f,'talks',s.week));
  f.morale=10;is('unhappy');f.status='retired';assert.equal(Mood.says(s,f),null);
});
