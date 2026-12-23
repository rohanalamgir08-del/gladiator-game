// Optional browser smoke test: requires Playwright and Chromium installed locally.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
 await page.goto(url);
 assert.equal(await page.locator('#roster .fighter-card').count(),8);
 await page.locator('[data-view=calendarView]').click();assert.equal(await page.locator('.opportunity').count(),12);
 await page.locator('[data-book="1-0"]').click();
 assert(await page.locator('#advance').isDisabled());
 assert(!(await page.locator('#choose-1-1 option').allTextContents()).some(x=>x.includes('Cassian')));
 await page.locator('[data-book="3-0"]').click();
 await page.reload();await page.locator('[data-view=calendarView]').click();
 assert.equal(await page.locator('[data-play="1-0"]').count(),1);
 await page.locator('[data-play="1-0"]').click();
 await page.locator('#skip').click();await page.locator('#result').waitFor({state:'visible'});
 assert((await page.locator('#result').innerText()).includes('Next available'));
 await page.locator('#back').click();
 await page.locator('#advance').click();assert.equal(await page.locator('#weekTitle').innerText(),'Week 2');
 await page.locator('[data-view=rosterView]').click();await page.locator('[data-profile=cassian]').click();
 assert.equal(await page.locator('#history .history-row').count(),1);
 await page.locator('[data-kind=attribute][data-key=power]').click();
 await page.reload();
 await page.locator('[data-profile=cassian]').click();
 assert((await page.locator('#profile').innerText()).includes('78'));
 await page.locator('#profileSelect').selectOption('daro');assert.equal(await page.locator('#history .history-row').count(),1);assert(await page.locator('#development').isHidden());
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:850});
   for(const view of ['rosterView','calendarView','profileView','rivalsView']){
     await page.locator('[data-view='+view+']').click();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);
   }
 }
 assert.deepEqual(errors,[]);
 // Separate browser context: verify actual browser localStorage migration.
 const legacy=await browser.newPage();await legacy.goto(url);
 await legacy.evaluate(()=>{localStorage.removeItem('bronze-banner-career-v2');localStorage.setItem('bronze-banner-phase1-v1',JSON.stringify({version:1,records:{cassian:{win:3,loss:2,draw:0}},training:{cassian:8},upgrades:{cassian:{power:2}},techniques:{cassian:{bronze:3}},history:[]}));});
 await legacy.reload();await legacy.locator('[data-profile=cassian]').click();
 assert((await legacy.locator('#profile').innerText()).includes('3W · 2L · 0D'));
 assert((await legacy.locator('#profile').innerText()).includes('Bronze Rhythm · Mastered'));
 assert.equal(await legacy.locator('#trainingBalance').innerText(),'8 points');
 console.log('Browser smoke passed: booking, double-book prevention, reload, live match/finish, records, training, legacy migration, 320/390/768/1440px layouts.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
