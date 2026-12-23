// Optional browser test for the World screen. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // A career saved by the previous version, with a fighter about to turn 40.
 await page.evaluate(()=>{
  const career=Arena,empty=()=>({win:0,loss:0,draw:0}),s={version:3,week:23,nextId:1,school:{id:'ember',name:'School of the Ember',record:{win:9,loss:4,draw:0}},fighters:{},offers:[],offerCursor:0,bookings:[],history:[],legacyImported:false};
  for(const [list,schoolId] of [[career.ROSTER,'ember'],[career.OPPONENTS,null]])for(const f of list)s.fighters[f.id]={...f,schoolId,status:'active',record:empty(),points:2,readyWeek:1,moves:[]};
  s.fighters.cassian.record={win:9,loss:4,draw:0};s.fighters.oren.age=39;
  localStorage.clear();localStorage.setItem('bronze-banner-career-v3',JSON.stringify(s));
 });
 await page.reload();assert.equal(await page.locator('#weekTitle').innerText(),'Week 23');
 assert.match(await page.locator('#yearLine').innerText(),/YEAR 300, WEEK 23 OF 24/);
 assert((await page.locator('#roster [data-profile=cassian]').innerText()).includes('9W · 4L · 0D'));
 let retired=false;
 for(let i=0;i<40&&!retired;i++){
   await page.locator('#advance').click();const text=await page.locator('#notice').innerText();
   if(text.includes('Oren Ash')&&text.includes('will retire')){await page.locator('[data-view=rosterView]').click();await shot('notice');}
   retired=text.includes('Oren Ash retires');
 }
 assert(retired);await page.locator('[data-view=rosterView]').click();assert.equal(await page.locator('#roster .fighter-card').count(),8);await shot('roster');
 await page.locator('[data-view=calendarView]').click();await shot('calendar');
 await page.locator('[data-view=worldView]').click();assert(await page.locator('.news li').count()>10);await shot('news');
 await page.locator('[data-world-tab=schools]').click();assert.equal(await page.locator('#world .world-row').count(),17);await shot('schools');
 await page.locator('#world .world-row').first().click();assert(await page.locator('#world [data-profile]').count()>3);await shot('school');
 await page.locator('[data-school=""]').click();await page.locator('[data-world-tab=fighters]').click();
 await page.locator('[data-filter=region]').selectOption('Sareth');await page.locator('[data-filter=sort]').selectOption('wins');await shot('fighters');
 await page.locator('#world .world-row').first().click();assert((await page.locator('#career').innerText()).includes('Season by season'));await shot('profile');
 await page.locator('#career').scrollIntoViewIfNeeded();await page.locator('#career').evaluate(e=>e.scrollIntoView());await shot('career');
 await page.locator('[data-view=worldView]').click();await page.locator('[data-world-tab=past]').click();assert(await page.locator('.year').count()>=12);await shot('past');
 const stored=await page.evaluate(()=>localStorage.getItem('bronze-banner-career-v4'));
 await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('bronze-banner-career-v4')),stored);
 assert.deepEqual(errors,[]);
 console.log('Browser world passed: version 3 save, year line, retirement and trainee, news, schools, filters, career page, past years, reload.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
