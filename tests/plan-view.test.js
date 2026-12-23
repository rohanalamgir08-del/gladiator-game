const {test}=require('node:test'),assert=require('node:assert/strict'),P=require('../plan-view.js');
const total=x=>Object.values(x).reduce((a,b)=>a+b,0);
test('fight plan shares always add up to 100',()=>{
  const start={quick:50,heavy:20,defend:20,regroup:10};
  assert.deepEqual(P.balance(start),start);
  assert.deepEqual(P.balance(start,'quick',0),{quick:0,heavy:40,defend:40,regroup:20});
  for(const key of Object.keys(start))for(let v=0;v<=100;v++){
    const out=P.balance(start,key,v);
    assert.equal(out[key],v);assert.equal(total(out),100);assert(Object.values(out).every(x=>Number.isInteger(x)&&x>=0));
  }
});
test('lowering a share that held everything splits the rest evenly',()=>{
  assert.deepEqual(P.balance({quick:100,heavy:0,defend:0,regroup:0},'quick',40),{quick:40,heavy:20,defend:20,regroup:20});
});
test('shares from older saves keep their proportions',()=>{
  assert.deepEqual(P.balance({quick:100,heavy:100,defend:0,regroup:0}),{quick:50,heavy:50,defend:0,regroup:0});
  assert.equal(total(P.balance({quick:50,heavy:20,defend:20,regroup:80})),100);
});
