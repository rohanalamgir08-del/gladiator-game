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
 const pick=async k=>{await page.locator('[data-pick='+k+']').click();},inside=()=>page.locator('[data-inside]').click(),back=()=>page.locator('[data-out]').click();
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // Nothing is stored yet: from the menu, the years go by, then the choice.
 await page.locator('[data-menu=fresh]').click();
 await page.locator('.chronicle li').nth(3).waitFor();await shot('n-years');assert.equal(await save(),null);
 await page.locator('.tile').first().waitFor();assert.equal(await page.locator('.tile').count(),25);await shot('n-select',true);await fits('on the select screen');
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert(await page.locator('.tile').evaluateAll(a=>a.every(e=>{const s=e.querySelector('.star-bar');return !s||s.offsetWidth<=e.clientWidth;})),width+': the stars of a school fit on its tile');}await page.setViewportSize({width:390,height:844});
 // Every school has an emblem of its own and stars, and the chosen one shows its notable fighters.
 const looks=await page.locator('.tile .emblem').evaluateAll(a=>a.map(e=>e.style.backgroundImage));assert(looks.every(x=>x.startsWith('url("data:image/png')));assert.equal(new Set(looks).size,25);
 const ids=await page.locator('.tile').evaluateAll(a=>a.map(e=>e.dataset.pick));assert.equal(ids.at(-1),'own');assert(!ids.includes('ember'));
 for(const id of ids.slice(0,-1)){
   await pick(id);assert.equal(await page.locator('.tile[aria-pressed=true]').count(),1);const n=await page.locator('.tile[aria-pressed=true] .star-bar').getAttribute('aria-label');assert.match(n,/^[\d.]+ out of 5 stars$/);assert.equal(await page.locator('#startStage .star-bar').getAttribute('aria-label'),n);assert(await page.locator('.chosen .notables .why').count()>=2);assert.match(await text('.chosen .career'),/^(Stay on top|Chase the top|Break out of the middle|Rebuild|Start from the bottom)$/);const bars=await page.locator('.chosen .parts dd').allTextContents();assert.equal(bars.length,8);assert.match(await text('.chosen .takeover'),/^To spend[\d,]+ dnWages\d+ \/ \d+Fighters\d+ of 10Average age\d+Contracts ending\d+Champions\d+$/);assert(bars.every(t=>/^\d{1,2}$/.test(t)),bars.join());
 }
 // Stars stay readable on the chosen tile, also under the pointer.
 await page.locator('.tile[aria-pressed=true]').hover();assert.notEqual(...await page.locator('.tile[aria-pressed=true]').evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e.querySelector('.now')).color]));
 for(const [n,id] of [ids[5],ids[16]].entries()){await pick(id);await inside();assert.match(await text('#startDetail'),/Best fighters[^]*Your first aim/i);await shot('n-inside-'+n,true);await fits('inside a school');await back();}
 // A school of your own needs a name, which may hold anything.
 await pick('own');assert.equal(await page.locator('.chosen [data-begin]').count(),0);await inside();await page.locator('[data-crest=anvil]').click();await page.locator('#startDetail [data-begin]').click();assert.match(await text('#ownError'),/name/);
 await page.locator('#ownRegion').selectOption('Vardania');await page.locator('#ownName').fill('Pit & <b>Sons');await shot('n-own',true);await fits('on the form');await page.locator('#startDetail [data-begin]').click();
 await page.locator('#hall').waitFor();assert.match(await page.locator('#yearLine').textContent(),/Pit & <b>Sons · Year 300/);const own=await save();assert.equal(own.school.region,'Vardania');assert.equal(own.school.emblem,'anvil');await shot('n-home');
 await openView(page,'rosterView');assert(await page.locator('.fighter-card').count()>=5);await shot('n-roster');await page.locator('.fighter-card').first().click();assert.match(await text('#career'),/Entered the arena at/);await shot('n-profile');
 await page.reload();assert.equal((await save()).school.id,'own');
 // Another career puts this one aside.
 await openView(page,'schoolView');assert.match(await text('#school .aim'),/Reputation 12 of 40/);await openView(page,'careersView');await page.locator('#newCareer').click();await page.locator('[data-cancel]').waitFor();await page.locator('[data-cancel]').click();assert.equal((await save()).school.id,'own');
 await openView(page,'careersView');await page.locator('#newCareer').click();await page.locator('.tile').first().waitFor();await page.locator('.tile').nth(9).click();const name=await text('.chosen h2'),spend=await text('.chosen .takeover strong');await page.locator('.chosen [data-begin]').click();
 await page.locator('#hall').waitFor();const second=await save();assert.equal(second.school.name,name);assert.equal(await page.evaluate(()=>SchoolView.coin(Math.round(Economy.spare(Career.load(localStorage))))),spend);assert.match(second.school.id,/^s-/);
 await openView(page,'careersView');await page.locator('.career-row:has([data-shelf-file])').waitFor();assert.match(await text('.career-row:has([data-shelf-file])'),/Pit & <b>Sons[^]*Year 300, week 1/);await page.locator('#careers').evaluate(e=>e.scrollIntoView());await shot('n-careers');await fits('with two careers');
 // Back to the first, exactly as it was, and the other waits in its place.
 await page.locator('[data-continue]').click();await page.waitForFunction(()=>document.querySelector('#yearLine').textContent.includes('Sons'));assert.deepEqual(await save(),own);
 await openView(page,'careersView');await page.locator('.career-row:has([data-shelf-file])').waitFor();assert.equal(await page.locator('.career-row:has([data-shelf-file])').count(),1);assert((await text('.career-row:has([data-shelf-file])')).includes(name));
 await page.locator('[data-delete]').click();await page.locator('[data-keep-career]').click();await page.locator('.career-row:has([data-shelf-file])').waitFor();assert.equal(await page.locator('.career-row:has([data-shelf-file])').count(),1);
 await page.locator('[data-delete][aria-label]').click();await page.locator('[data-delete].primary').click();await page.waitForFunction(()=>!document.querySelector('[data-delete]'));
 assert.deepEqual(errors,[]);
 console.log('Browser start passed: years before, select screen, emblems, stars, notable fighters, own school, takeover, reload, two careers, switching, deleting, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
