const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),P=require('../people'),W=require('../world'),F=require('../follow'),Wall=require('../wall'),Temper=require('../temper'),K=require('../keepsakes'),Messenger=require('../messenger');
const WORLD=C.fresh(1),fresh=()=>{const s=structuredClone(WORLD);s.bookings=[];return s;},rival=s=>C.rivals(s).find(g=>g.schoolId),lines=(s,f)=>F.events(s,f).map(x=>x.line);
const gone=s=>{C.release(s,'cassian');return s.fighters.cassian;};
test('every temper has something to say to its old school, without a pronoun for one person',()=>{
  assert.deepEqual(Object.keys(F.VOICES).sort(),Object.keys(Temper.TEMPERS).sort());
  for(const l of Object.values(F.VOICES)){assert.equal(l.length,3);for(const t of l){assert(t.length<=80,t);assert(!/\b(he|she|his|her|him|hers)\b/i.test(t),t);}}
});
test('whoever leaves is followed, and no longer once they are back',()=>{
  const s=fresh(),f=gone(s);assert(F.has(s,f.id));assert.deepEqual(F.list(s),[f]);assert.deepEqual(lines(s,f),[]);
  W.sign(s,f,s.school,1);assert(!F.has(s,f.id));assert(!F.former(s,f));
});
test('anybody else can be followed and dropped again, but not the player’s own',()=>{
  const s=fresh(),g=rival(s);assert.equal(C.follow(s,g.id),true);assert(F.has(s,g.id));assert.equal(C.follow(s,g.id),false);assert(!F.has(s,g.id));
  assert.throws(()=>C.follow(s,'cassian'),/outside your school/);
});
test('news starts with the day they are followed: a new school, a title, a higher arena, the end',()=>{
  const s=fresh(),f=gone(s),h=Object.values(s.schools)[0];s.week+=2;W.sign(s,f,h,1);
  assert.deepEqual(F.heard(s).map(x=>x.line),['Now fights for '+h.name+'.']);
  s.titles.grand={...s.titles.grand,holder:f.id,since:s.week,defenses:0};assert.equal(F.heard(s).length,1,'a result is heard of a week later');
  s.week++;f.circuit=3;F.week(s);
  assert.deepEqual(F.heard(s).map(x=>x.weight),[4,5]);assert.match(lines(s,f)[0],/^Has reached the Colosseum/);
  const wall=Wall.news(s).filter(x=>x.kind==='away');assert.equal(wall.length,2);assert(wall.every(x=>x.once));
  W.retire(s,f);assert(lines(s,f).some(x=>/^Has retired, after/.test(x)));
  s.week+=P.YEAR_WEEKS;F.week(s);assert(F.has(s,f.id));s.week++;F.week(s);assert(!F.has(s,f.id));
});
test('a match against somebody who once was yours gets a bill and a word, from memory where there is one',()=>{
  const s=fresh(),f=gone(s),me=C.roster(s)[0],h=Object.values(s.schools)[0];W.sign(s,f,h,1);f.keeps=[];
  const b={id:'x',status:'booked',week:s.week,fighterId:me.id,opponentId:f.id};s.bookings.push(b);
  const on=kind=>Wall.news(s).filter(x=>x.kind===kind&&x.otherId===f.id);
  assert.equal(on('bill').length,1);assert(on('bill')[0].once);assert.equal(on('scrawl')[0].text,F.voice(s,f,'before',me));assert.equal(F.next(s,f),b);assert(Messenger.about(s,b).once);
  f.keeps=[[1,'broken',null]];assert.equal(on('scrawl')[0].text,K.KINDS.broken.says);
  s.bookings=[];W.settle(s,{winner:0,method:'split',round:3,sides:[me,f].map(x=>({fighter:x,condition:80,stamina:80,stats:{landed:3}}))});
  assert.equal(on('scrawl')[0].text,F.voice(s,f,'lost',me));
});
test('older careers follow whoever has left and still fights, and the list survives a save',()=>{
  const s=fresh(),f=gone(s);delete s.follow;F.settle(s);assert.deepEqual(Object.keys(s.follow),[f.id]);
  const t=C.open(C.pack(s));assert.deepEqual(t.follow,s.follow);
  t.follow.nobody=[1,0,null];assert(!F.sound(t));
});
