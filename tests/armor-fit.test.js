const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),F=require('../armor-fit'),B=require('../body');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('there is a fit for every body in the game',()=>{
  assert.deepEqual(Object.keys(F.BUILDS).sort(),Object.keys(B.TYPES).sort());
});
test('armor is stretched by the same numbers as the bodies in both fitting rooms',()=>{
  for(const page of ['body-lab.html','murmillo-lab.html'])for(const [k,v] of Object.entries(F.BUILDS)){
    const row=read(page).match(new RegExp('^ '+k+':\\[([^\\]]+)\\]','m'))[1].split(',').map(Number);
    assert.deepEqual(row.slice(0,13),v,page+' '+k);
  }
});
test('on the Athletic body every piece stays exactly as drawn',()=>{
  const d=new Uint8ClampedArray(F.W*F.H*4);
  for(let y=130;y<600;y++)for(let x=75;x<308;x++)d.set([x%256,y%256,7,255],4*(F.W*y+x));
  for(const r of F.REGIONS)assert(Buffer.from(F.fit(d,'athletic',r)).equals(Buffer.from(d)),r);
  assert.throws(()=>F.fit(d,'athletic','tail'));
});
test('every piece of every armor set has artwork and a material mask on the right canvas',()=>{
  const size=f=>{const b=fs.readFileSync(path.join(__dirname,'..',f));return [b.readUInt32BE(16),b.readUInt32BE(20)].join('x');};
  const torso={murmillo:['chest','waist'],hoplomachus:['chest','waist'],thraex:['chest','waist'],imperial:['cuirass']};
  for(const [set,parts] of Object.entries(torso))for(const k of [...parts,'arm-left','arm-right','leg-left','leg-right',...(set==='murmillo'?[]:['helmet'])])for(const m of ['','-mask'])
    assert.equal(size(`art/armor/${set}/${k}${m}.png`),k==='helmet'?'384x680':'384x648',set+' '+k+m);
});
