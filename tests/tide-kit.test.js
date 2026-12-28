const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const P=require('../portrait-art.js');
test('Tide preview keeps the original face and uses aligned assets',()=>{
 const ctx={PortraitArt:P};vm.runInNewContext(read('tide-kit.js')+';this.kit=TideKit;',ctx);
 assert.equal(ctx.kit.enabled(),false);
 const base=P.make({head:'man1',skin:'tan'});
 const bare=ctx.kit.dress(base,[]);
 assert.deepEqual([...bare.d.slice(20*112*4,150*112*4)],[...base.d]);
 for(const name of ctx.kit.names){
  const file=fs.readFileSync(path.join(__dirname,'../art/tide',name+'.png'));
  assert.equal(file.readUInt32BE(16),112);assert.equal(file.readUInt32BE(20),180);
 }
});
