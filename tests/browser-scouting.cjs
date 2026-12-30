// Optional browser check. Set CHROMIUM_PATH for a system Chromium.
// Supply a generated world JSON as argv[2] for a quicker repeatable run.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),C=require('../career'),open=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 if(process.argv[2]){
  const s=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),h=Object.values(s.schools).sort((a,b)=>b.reputation-a.reputation)[10];C.begin(s,{kind:'take',id:h.id});
  await page.evaluate(json=>localStorage.setItem(Career.SAVE,json),C.pack(s));await page.reload();
  const go=page.locator('[data-menu=resume]');if(await go.count())await go.click();
 }else await open.begin(page);
 await open(page,'marketView');await page.locator('[data-group=all]').click();
 const region=page.locator('[data-market=region]'),regions=await region.locator('option').evaluateAll(a=>a.map(o=>o.value).filter(Boolean));
 assert.ok(regions.length>=1);await region.selectOption(regions[0]);await page.locator('[data-market=report]').selectOption('unknown');
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Career.SAVE)));
 const rows=page.locator('.scout-row'),ids=await rows.evaluateAll(a=>a.map(o=>o.dataset.pickRow));const before=await save();
 assert.ok(ids.length);for(const id of ids)assert.equal(before.fighters[id].region,regions[0]);
 await page.locator('[data-market=sort]').selectOption('reports');
 const selected=await page.locator('.scout-stand[aria-pressed=true]').getAttribute('data-stand');
 await page.locator('[data-scout]').click();
 const after=await save();assert.equal(after.school.reports,before.school.reports-1);assert.equal(after.fighters[selected].scouted,true);
 await page.locator('[data-market=report]').selectOption('known');
 assert.ok((await rows.evaluateAll(a=>a.map(o=>o.dataset.pickRow))).includes(selected));
 assert.equal(await page.locator('[data-market=region]').count(),1);
 assert.equal(await page.locator('[data-scout]').count(),0);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
 assert.equal(overflow,false);assert.deepEqual(errors,[]);
 console.log('Mobile market passed: region, scouting status, priority sort, report use, confirmed recruit and page width.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
