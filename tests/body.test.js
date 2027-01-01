const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),B=require('../body'),T=require('../development'),I=require('../info-view');
const f={...E.ROSTER[0],traits:[],hiddenTraits:[],attrs:Object.fromEntries(Object.keys(E.ATTRS).map(k=>[k,80]))};
test('the old body API has one neutral artwork frame and costs ignore old physique fields',()=>{
  for(const body of ['athletic','lean','muscular','stocky','massive']){
    const old={...f,body,physique:body};
    assert.equal(B.of(old),'muscular');
    for(const a of Object.keys(E.ATTRS)){
      assert.equal(T.cost(old,'attribute',a),T.cost(f,'attribute',a));
      assert(T.strengths(old,'attribute',a).every(x=>!/body/i.test(x.label)));
    }
  }
  assert(!/Body type/.test(I.nature(f,false)));
});
