// Optional browser test for starting a career and keeping several. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,fullPage=false)=>{if(process.env.SHOTS){await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png'),fullPage});}};
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5'))),text=sel=>page.locator(sel).first().textContent();
 const fits=async where=>{for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 const way=async k=>{await page.locator('.ways [data-way='+k+']').click();};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // Nothing is stored yet: the years go by, then the choice.
 await page.locator('.chronicle li').nth(3).waitFor();await shot('n-years');assert.equal(await save(),null);
 await page.locator('.way').first().waitFor();assert.equal(await page.locator('.way').count(),7);await shot('n-ways',true);await fits('on the choice');
 // Every way shows a school; the list shows all sixteen.
 for(const k of ['fallen','powerhouse','underdog','other','ember']){await way(k);assert.match(await text('#startDetail'),/Best fighters[^]*Your first aim/i);await shot('n-'+k,true);await page.locator('.start-back').click();}
 await way('any');assert.equal(await page.locator('[data-other]').count(),16);await shot('n-any',true);await page.locator('[data-other]').nth(5).click();assert.match(await text('#startDetail'),/What you take over/);await fits('on a school');
 await page.locator('.start-back').click();
 // A school of your own needs a name, which may hold anything.
 await way('own');await page.locator('[data-begin]').click();assert.match(await text('#ownError'),/name/);
 await page.locator('#ownRegion').selectOption('Vardania');await page.locator('#ownName').fill('Pit & <b>Sons');await shot('n-own',true);await fits('on the form');await page.locator('[data-begin]').click();
 await page.locator('#hall').waitFor();assert.match(await page.locator('#yearLine').textContent(),/Pit & <b>Sons · Year 300/);const own=await save();assert.equal(own.school.region,'Vardania');await shot('n-home');
 await openView(page,'rosterView');assert(await page.locator('.fighter-card').count()>=5);await shot('n-roster');await page.locator('.fighter-card').first().click();assert.match(await text('#profile'),/Entered the arena at/);await shot('n-profile');
 await page.reload();assert.equal((await save()).school.id,'own');
 // Another career puts this one aside.
 await openView(page,'schoolView');assert.match(await text('#school .aim'),/Reputation 12 of 40/);await page.locator('#newCareer').click();await page.locator('[data-cancel]').waitFor();await page.locator('[data-cancel]').click();assert.equal((await save()).school.id,'own');
 await openView(page,'schoolView');await page.locator('#newCareer').click();await page.locator('.way').first().waitFor();await way('fallen');const name=await text('#startDetail h2');await page.locator('[data-begin]').click();
 await page.locator('#hall').waitFor();const second=await save();assert.equal(second.school.name,name);assert.match(second.school.id,/^s-/);
 await openView(page,'schoolView');await page.locator('.career-row').waitFor();assert.match(await text('.career-row'),/Pit & <b>Sons[^]*Year 300, week 1/);await page.locator('#careers').evaluate(e=>e.scrollIntoView());await shot('n-careers');await fits('with two careers');
 // Back to the first, exactly as it was, and the other waits in its place.
 await page.locator('[data-continue]').click();await page.waitForFunction(()=>document.querySelector('#yearLine').textContent.includes('Sons'));assert.deepEqual(await save(),own);
 await openView(page,'schoolView');await page.locator('.career-row').waitFor();assert.equal(await page.locator('.career-row').count(),1);assert((await text('.career-row')).includes(name));
 await page.locator('[data-delete]').click();await page.locator('[data-keep-career]').click();assert.equal(await page.locator('.career-row').count(),1);
 await page.locator('[data-delete][aria-label]').click();await page.locator('[data-delete].primary').click();await page.waitForFunction(()=>!document.querySelector('.career-row'));
 assert.deepEqual(errors,[]);
 console.log('Browser start passed: years before, six ways, own school, takeover, reload, two careers, switching, deleting, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
