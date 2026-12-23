const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),B=require('../backup');
const WORLD=C.fresh(1);
test('a backup file holds the whole career and gives it back unchanged',()=>{
  const s=structuredClone(WORLD);s.uid='abc';s.school.name='Pit & <b>"Sons"';C.advance(s);
  const file=B.wrap(s.school.name,C.pack(s),1234),{text,saved}=B.unwrap(file);
  assert.equal(saved,1234);assert.equal(JSON.parse(file).name,s.school.name);assert.deepEqual(C.open(text),s);
  assert.deepEqual(C.open(B.unwrap(C.pack(s)).text),s); // The career alone is fine too.
});
test('files that are damaged, foreign or from a newer game are refused with a reason',()=>{
  const file=B.wrap('X',C.pack(WORLD));
  for(const bad of ['','hello','null','[]','{}','{"game":"Other","career":{}}',file.slice(0,-500)])assert.throws(()=>B.unwrap(bad),/damaged/);
  assert.throws(()=>B.unwrap(file.replace('"format":1','"format":2')),/newer version/);
  assert.throws(()=>C.open('{"version":99}'),/newer version/);
  for(const bad of ['{"version":5}','{"version":0}','{"version":"5"}','{}'])assert.throws(()=>C.open(bad));
});
test('careers from older versions open from their text',()=>{
  const s=C.open(JSON.stringify({version:1,records:{cassian:{win:3,loss:2,draw:0}},training:{},upgrades:{},techniques:{},history:[]}));
  assert.equal(s.version,5);assert.equal(C.record(s,'cassian').win,3);
});
test('file names say which career and when',()=>{
  assert.equal(B.fileName('École of the Dawn!',302,5),'bronze-banner-ecole-of-the-dawn-year-302-week-5.json');
  assert.equal(B.fileName('剣',300,1),'bronze-banner-career-year-300-week-1.json');
});
test('automatic copies keep two weeks, two years and one update for each career, and drop careers long unplayed',()=>{
  let saved=0;const x=(uid,kind,week)=>({key:uid+':'+kind+':'+week,uid,kind,week,saved:++saved});
  const list=[x('a','year',1),x('a','update',2),x('a','week',2),x('a','week',3),x('a','year',25),x('b','week',2),x('a','update',30),x('a','week',30),x('a','year',49)];
  assert.deepEqual(B.spare(list).sort(),['a:update:2','a:week:2','a:year:1']);
  const many=Array.from({length:10},(_,i)=>x('c'+i,'week',1));assert.deepEqual(B.spare(many).sort(),['c0:week:1','c1:week:1']);
});
test('the reminder comes after a year without a backup file',()=>{
  const s=structuredClone(WORLD);assert.equal(C.backupDue(s),false);
  s.backup={from:s.week,file:null};assert.equal(C.backupDue(s),false);s.week+=24;assert.equal(C.backupDue(s),true);
});
