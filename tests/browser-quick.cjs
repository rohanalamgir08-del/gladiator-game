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
 const menu=k=>page.locator('[data-menu='+k+']').click(),mode=k=>page.locator('[data-mode='+k+']').click(),sides=()=>page.locator('.faceoff-side strong').allTextContents();
 await page.goto(url);
 // Somebody new: no career to continue, and a fight is two taps away.
 assert.deepEqual(await page.locator('.menu-list button>span').allTextContents(),['Fight now','New career','Load career','Settings','How to play']);await shot('q-menu');await fits('on the menu');
 await page.locator('.menu-list [data-guide]').click();assert.match(await text('#guideTitle'),/Guide/);await page.locator('[data-guide-close]').click();
 await menu('settings');await page.locator('[data-setting=speed][data-value="2"]').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-match-view')).speed),2);await page.locator('[data-menu-back]').click();
 await menu('load');await page.locator('[data-choose-file]').waitFor();await fits('on Load career');await page.locator('[data-menu-back]').click();
 await menu('fight');const pair=await sides();assert.equal(new Set(pair).size,2);assert.equal(await page.locator('.versus-stats>div').count(),7);assert.equal(await page.locator('.known-for li').count(),6);await fits('before an exhibition');
 await page.locator('[data-again]').click();const next=await sides();assert.equal(next[0],pair[0]);assert.notEqual(next[1],pair[1]);await page.locator('[data-any]').click();assert.notEqual((await sides())[0],pair[0]);
 await mode('legends');assert.match(await text('.quick'),/Start a career, and its great fighters/);
 await mode('custom');await page.locator('[data-side="1"]').click();await page.locator('#quickClass').selectOption('secutor');const pick=page.locator('[data-take]').last(),name=await pick.locator('strong').textContent();await pick.click();assert.equal((await sides())[1],name);
 // A fighter of one's own, whose name may hold anything.
 await mode('create');await page.locator('[data-new]').click();await page.locator('[data-save]').click();assert.match(await text('#quickError'),/name/);
 await page.locator('#quickName').fill('Rex & <b>Co');await page.locator('[data-set=loadout][data-value=vanguard]').click();assert.equal(await page.locator('#quickName').inputValue(),'Rex & <b>Co');
 const before=await page.locator('.bench-top .portrait').getAttribute('style');await page.locator('[data-look=style][data-value=braids]').click();assert.notEqual(await page.locator('.bench-top .portrait').getAttribute('style'),before);
 await page.locator('[data-part=techniques] summary').click();assert(await page.locator('[data-value=drawcord]').isDisabled());await page.locator('[data-value=tangle]').click();await page.locator('[data-value=drawcord]').click();
 await page.locator('[data-part=attributes] summary').click();const was=Number(await text('[data-overall]'));await page.locator('[data-attr=speed]').fill('99');assert(Number(await text('[data-overall]'))>was);await shot('q-create');await fits('on the bench');
 await page.locator('[data-save]').click();assert.equal((await sides())[0],'Rex & <b>Co');await shot('q-versus');
 // The match, a rematch and the way back. Nothing of it becomes a career.
 await page.locator('[data-fight]').click();await page.locator('[data-go]').click();await page.locator('#skip').click();await page.locator('#rematch').waitFor();assert(await page.locator('.takings').count()===0);await shot('q-result');await fits('after an exhibition');
 await page.locator('#rematch').click();await page.locator('#corner [data-back]').click();assert.equal((await sides())[0],'Rex & <b>Co');assert.equal(await stored(),null);
 await page.reload();await menu('fight');await mode('create');assert.equal(await text('.free-row strong'),'Rex & <b>Co');
 await page.locator('[data-edit]').click();await page.locator('[data-delete]').click();await page.locator('[data-delete]').click();assert.equal(await page.locator('.free-row').count(),0);
 // With a career: legends, and an exhibition that leaves the career alone, tutorial included.
 await openView.begin(page,3);await page.evaluate(()=>{const s=Career.load(localStorage);LessonView.begin(s);localStorage.setItem(Career.SAVE,Career.pack(s));});await page.reload();await page.locator('#hall').waitFor();
 await openView(page,'careersView');await page.locator('[data-to-menu]').click();assert.match(await text('[data-menu=resume]'),/School of the Ember/);await shot('q-menu-career');const kept=await stored();
 await menu('fight');await mode('legends');assert(Number(await text('.faceoff-side .ovr'))>=80);await shot('q-legends');await page.locator('[data-fight]').click();assert(await page.locator('#lesson').isHidden());await page.locator('[data-go]').click();await page.locator('#skip').click();await page.locator('#toMenu').click();assert.equal(await stored(),kept);
 // Loading the page anew opens the menu; reloading it goes on in the career.
 await page.goto('about:blank');await page.goto(url);await menu('resume');await page.locator('#hall').waitFor();await page.reload();await page.locator('#hall').waitFor();
 // Fight now inside the career: straight to a fair match, and turning back leaves nothing booked.
 await openView(page,'calendarView');await fits('with Fight now on the list');await shot('q-matches');
 await page.locator('#calendar [data-quick]').first().click();assert.match(await text('#corner h2'),/fair match/i);await shot('q-fair');
 await page.locator('#corner [data-back]').click();assert.equal(await page.locator('.fight-card').count(),0);
 await openView(page,'rosterView');await page.locator('.fighter-card').first().click();await page.locator('#fighterCard [data-quick]').click();await page.locator('[data-go]').click();await page.locator('#skip').click();await page.locator('.takings').waitFor();
 const after=JSON.parse(await stored());assert.equal(after.history.length,1);assert.equal(after.bookings.filter(b=>b.status==='completed').length,1);await page.locator('#back').click();
 // Load career opens one that was put aside, and the one being played takes its place.
 await page.evaluate(async()=>{const s=Career.fresh(9);s.school.name='The Other School';s.uid='other';await Shelf.put(s.school.name,'Year 300',Career.pack(s));});
 await openView(page,'careersView');await page.locator('[data-to-menu]').click();await menu('load');await page.locator('#menu [data-continue]').click();await page.locator('#hall').waitFor();assert.match(await text('#yearLine'),/The Other School/);
 assert.deepEqual(await page.evaluate(async()=>(await Shelf.list()).map(x=>x.name)),['School of the Ember']);
 // A career that cannot be read stays safe, and the menu still works.
 await page.evaluate(()=>localStorage.setItem('bronze-banner-career-v5','{"half'));await page.goto('about:blank');await page.goto(url);await page.locator('[data-broken-file]').waitFor();await page.locator('[data-cancel]').click({timeout:60000});
 assert.match(await text('#menu [role=alert]'),/could not be read/);assert.equal(await page.locator('[data-menu=resume]').count(),0);await menu('fight');await page.locator('[data-fight]').click();await page.locator('[data-go]').click();await page.locator('#skip').click();await page.locator('#toCareer').waitFor();assert.equal(await stored(),'{"half');
 assert.deepEqual(errors,[]);
 console.log('Browser quick passed: menu, settings, load, exhibition, create, legends, career untouched, fair match in a career, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
