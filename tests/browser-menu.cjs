// Optional browser test for the main menu and Fight Now. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[],url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async name=>{if(process.env.SHOTS){await page.waitForTimeout(200);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png'),fullPage:true});}};
 const text=sel=>page.locator(sel).first().textContent(),stored=()=>page.evaluate(()=>localStorage.getItem('bronze-banner-career-v5'));
 const fits=async where=>{for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 const menu=k=>page.locator('[data-menu='+k+']').click();
 await page.goto(url);
 // Somebody new: no career to continue.
 assert.deepEqual(await page.locator('.menu-list button>span').allTextContents(),['New career','Load career','Settings','How to play']);await shot('q-menu');await fits('on the menu');
 await page.locator('.menu-list [data-guide]').click();assert.match(await text('#guideTitle'),/Guide/);await page.locator('[data-guide-close]').click();
 await menu('settings');await page.locator('[data-setting=speed][data-value="2"]').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-viewing')).speed),2);await page.locator('[data-menu-back]').click();
 await menu('load');await page.locator('[data-choose-file]').waitFor();await fits('on Load career');await page.locator('[data-menu-back]').click();
 // With a career.
 await openView.begin(page,3);await page.evaluate(()=>{const s=Career.load(localStorage);LessonView.begin(s);localStorage.setItem(Career.SAVE,Career.pack(s));});await page.reload();await page.locator('#hall').waitFor();
 await openView(page,'careersView');await page.locator('[data-to-menu]').click();assert.match(await text('[data-menu=resume]'),/School of the Ember/);await shot('q-menu-career'); assert.deepEqual(await page.locator('.menu-list button>span').allTextContents(),['Continue career','New career','Load career','Settings','How to play']);
 // Loading the page anew opens the menu; reloading it goes on in the career.
 await page.goto('about:blank');await page.goto(url);await menu('resume');await page.locator('#hall').waitFor();await page.reload();await page.locator('#hall').waitFor();
 // Fight now inside the career: straight to a fair match, and turning back leaves nothing booked.
 await openView(page,'calendarView');await fits('with the week’s matches');await shot('q-matches');
 const profile=async()=>{await openView(page,'rosterView');await page.locator('.fighter-card').first().click();};await profile();
 await page.locator('#fighterCard [data-quick]').click();assert.match(await text('#search h1'),/Finding a fight/);
 // Rivals go by, then the opponent stands there, and the match follows by itself.
 const first=await page.locator('.seeking .portrait').getAttribute('style');await page.waitForTimeout(500);assert.notEqual(await page.locator('.seeking .portrait').getAttribute('style'),first);await shot('q-search');await page.locator('.found').waitFor();assert.equal(await text('#search h1'),'Opponent found');const foe=await page.locator('.faceoff-side strong').last().textContent();await shot('q-found');
 await page.locator('#corner').waitFor();assert.match(await text('#matchTitle'),new RegExp(foe+'$'));assert(await page.locator('#search').isHidden());assert.equal(JSON.parse(await stored()).bookings.length,0);assert.match(await text('#corner h2'),/fair match/i);await shot('q-fair');
 await page.locator('#corner [data-back]').click();assert.equal(await page.locator('.fight-card').count(),0);await profile();
 // Skip and Continue shorten it, and it fits every size.
 await page.locator('#fighterCard [data-quick]').click();await fits('while searching');await page.locator('#search button').click();await fits('with an opponent found');await page.locator('#search button').click();await page.locator('#corner [data-back]').click();await profile();
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#fighterCard [data-quick]').click();assert.equal(await page.locator('.seeking .portrait').getAttribute('style'),null);await page.locator('.found').waitFor();await page.locator('#corner [data-back]').click();await page.emulateMedia({reducedMotion:'no-preference'});
 await openView(page,'rosterView');await page.locator('.fighter-card').first().click();await page.locator('#fighterCard [data-quick]').click();await page.locator('#search button').click();await page.locator('#search button').click();await page.locator('[data-go]').click();await page.locator('#skip').click();await page.locator('.takings').waitFor();
 const after=JSON.parse(await stored());assert.equal(after.history.length,1);assert.equal(after.bookings.filter(b=>b.status==='completed').length,1);await page.locator('#back').click();
 // Load career opens one that was put aside, and the one being played takes its place.
 await page.evaluate(async()=>{const s=Career.fresh(9);s.school.name='The Other School';s.uid='other';await Shelf.put(s.school.name,'Year 300',Career.pack(s));});
 await openView(page,'careersView');await page.locator('[data-to-menu]').click();await menu('load');await page.locator('#menu [data-continue]').click();await page.locator('#hall').waitFor();assert.match(await text('#yearLine'),/The Other School/);
 assert.deepEqual(await page.evaluate(async()=>(await Shelf.list()).map(x=>x.name)),['School of the Ember']);
 // A career that cannot be read stays safe, and the menu still works.
 await page.evaluate(()=>localStorage.setItem('bronze-banner-career-v5','{"half'));await page.goto('about:blank');await page.goto(url);await page.locator('[data-broken-file]').waitFor();await page.locator('[data-cancel]').click({timeout:60000});
 assert.match(await text('#menu [role=alert]'),/could not be read/);assert.equal(await page.locator('[data-menu=resume]').count(),0);assert.equal(await stored(),'{"half');
 assert.deepEqual(errors,[]);
 console.log('Browser menu passed: menu, settings, load, the search for an opponent, a fair match, an unreadable career, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
