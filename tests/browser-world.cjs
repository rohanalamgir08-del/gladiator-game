// Optional browser test for the World screen. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});};
 await openView.later(page);await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // A career saved by the previous version, with a fighter about to turn 40.
 await page.evaluate(()=>{
  const career=Arena,empty=()=>({win:0,loss:0,draw:0}),s={version:3,week:23,nextId:1,school:{id:'ember',name:'School of the Ember',record:{win:9,loss:4,draw:0}},fighters:{},offers:[],offerCursor:0,bookings:[],history:[],legacyImported:false};
  for(const [list,schoolId] of [[career.ROSTER,'ember'],[career.OPPONENTS,null]])for(const f of list)s.fighters[f.id]={...f,schoolId,status:'active',record:empty(),points:2,readyWeek:1,moves:[]};
  s.fighters.cassian.record={win:9,loss:4,draw:0};s.fighters.oren.age=39;
  localStorage.clear();localStorage.setItem('bronze-banner-career-v3',JSON.stringify(s));
 });
 await page.reload();assert.equal(await page.locator('#weekTitle').textContent(),'Week 23');
 assert.match(await page.locator('#yearLine').textContent(),/Year 300 · 1 week left/);
 assert.equal(await page.evaluate(()=>Object.values(Career.record(Career.load(localStorage),'cassian')).slice(0,3).join()),'9,4,0');
 let retired=false;
 for(let i=0;i<60&&!retired;i++){
   await page.locator('#advance').click();await openView.closeYear(page);const text=await page.locator('#digest').textContent();
   if(text.includes('Oren Ash')&&text.includes('will retire'))await shot('notice');
   retired=await page.evaluate(()=>Career.load(localStorage).fighters.oren.status==='retired');
 }
 assert(retired);await openView(page,'rosterView');await shot('roster');
 await openView(page,'calendarView');await shot('calendar');
 await openView(page,'worldView');await page.locator('[data-all-news]').click();assert(await page.locator('.news li').count()>10);await shot('news');
 await page.locator('[data-world-tab=schools]').click();assert.equal(await page.locator('#world .world-row').count(),25);await shot('schools');
 await page.locator('#world .world-row:not([data-school="ember"])').first().click();assert(await page.locator('#world [data-profile]').count()>3);await shot('school');
 assert.match(await page.locator('#world .character').first().textContent(),/Looks for[^]*Wants[^]*Purse[^]*Public/);await shot('character',true);
 await page.locator('[data-school=""]').click();await page.locator('[data-world-tab=fighters]').click();
 await page.locator('[data-filter=region]').selectOption('Sareth');await page.locator('[data-filter=sort]').selectOption('wins');await shot('fighters');
 await page.locator('#world .world-row').first().click();assert((await page.locator('#career').textContent()).includes('Season by season'));await shot('profile');
 await page.locator('#career').scrollIntoViewIfNeeded();await page.locator('#career').evaluate(e=>e.scrollIntoView());await shot('career');
 await openView(page,'worldView');await page.locator('[data-world-tab=past]').click();assert(await page.locator('.slab li').count()>3);await page.locator('[data-past=ages]').click();assert.equal(await page.locator('#world .age').count(),3);await shot('past');
 for(const past of ['legends','years','before']){await page.locator('[data-past='+past+']').click();await shot('past-'+past);if(past==='legends')assert(await page.locator('#world .world-row').count()>=10);if(past==='years'){assert(await page.locator('.year').count()>=30);await page.locator('.year summary').first().click();assert.match(await page.locator('.year[open]').textContent(),/School of the Year/);}if(past==='before')assert.match(await page.locator('#world').textContent(),/Great Register/);}
 const stored=await page.evaluate(()=>localStorage.getItem('bronze-banner-career-v5'));
 await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('bronze-banner-career-v5')),stored);
 assert.deepEqual(errors,[]);
 console.log('Browser world passed: version 3 save, year line, retirement, news, schools, filters, career page, history pages, reload.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
