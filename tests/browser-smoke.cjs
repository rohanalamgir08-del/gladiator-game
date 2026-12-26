// Optional browser smoke test: requires Playwright and Chromium installed locally.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // The same matches every run, so the result and the XP it brings are known.
 await page.addInitScript(seed=>{Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},1);
 const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
 await page.goto(url);await openView.begin(page);
 assert.equal(await page.locator('#roster .fighter-card').count(),8);
 // The school grounds: look into every building, upgrade one, close with Escape.
 for(const place of ['scouts','gate','barracks','medical','road','training']){await page.locator('#signs [data-place='+place+']').click();await page.locator('#homeInfo h2').waitFor({state:'visible'});await page.locator('#homeClose').click();}
 await page.locator('#signs [data-place=training]').click();await page.locator('#homeInfo [data-upgrade=training]').click();
 assert.match(await page.locator('#notice').textContent(),/level 2/);assert((await page.locator('#signs [data-place=training]').textContent()).includes('2'));
 await page.keyboard.press('Escape');await page.locator('#homePanel').waitFor({state:'hidden'});
 assert(await page.evaluate(()=>document.getElementById('scene').toDataURL().length>5000));
 await openView(page,'mapView');await openView.enter(page,'1-0','cassian');
 assert(await page.locator('#advance').isDisabled());
 await openView.event(page,'1-1');assert.equal(await page.locator('[data-book="1-1"][data-with=cassian]').count(),0);assert.equal(await page.locator('[data-book="1-1"][data-with=tavia]').count(),1);
 await openView.enter(page,'3-0','tavia');
 await page.reload();await openView(page,'calendarView');
 assert.equal(await page.locator('#calendar [data-play="1-0"]').count(),1);
 await page.locator('#calendar [data-play="1-0"]').click();
 await page.locator('[data-go]').click();await page.locator('#skip').click();await page.locator('#result').waitFor({state:'visible'});
 assert((await page.locator('#result').textContent()).includes('of rest'));
 await page.locator('#back').click();
 await page.locator('#advance').click();assert.equal(await page.locator('#weekTitle').textContent(),'Week 2');
 await openView(page,'rosterView');await page.locator('#roster [data-profile=cassian]').click();
 // The picture opens large, and a click puts it away.
 await page.locator('#fighterCard [data-zoom]').click();assert(await page.locator('#zoom img').isVisible());assert.match(await page.locator('#zoom').textContent(),/Cassian Vale/);
 // The picture puts the helmet on and off. Anywhere else closes it.
 const bare=await page.locator('#zoom img').getAttribute('src');await page.locator('#zoom img').click();assert.match(await page.locator('#zoom').textContent(),/take the helmet off/);assert.notEqual(await page.locator('#zoom img').getAttribute('src'),bare);
 await page.locator('#zoom img').click();assert.equal(await page.locator('#zoom img').getAttribute('src'),bare);await page.locator('#zoom h2').click();assert(await page.locator('#zoom').isHidden());assert.match(await page.locator('#profile .vow').textContent(),/Has not sworn a vow yet/);
 assert.equal(await page.locator('#career .fight').count(),1);
 const before=(await page.locator('#career').textContent()).match(/Speed\s*(\d+)/)[1];
 await page.locator('[data-tab=upgrades]').click();await page.locator('[data-branch=body]').click();await page.locator('[data-node="attribute:speed"]').click();
 await page.locator('[data-train="attribute:speed"]').click();
 await page.reload();await openView(page,'rosterView');
 await page.locator('#roster [data-profile=cassian]').click();
 assert(new RegExp('Speed\\s*'+(Number(before)+1)).test(await page.locator('#career').textContent()));
 await page.locator('#career [data-fold="Fight history"] summary').first().click();await page.locator('#career .fight [data-profile]').first().click();assert.match(await page.locator('#career .fights').first().textContent(),/Cassian Vale/);assert(await page.locator('#fighterTabs').isHidden());
 // Release with a second look, then sign back.
 await page.locator('#profileSelect').selectOption('tavia');await page.locator('#membership summary').click();await page.locator('#askRelease').click();
 await page.locator('#keepFighter').click();await page.locator('#askRelease').click();await page.locator('#confirmRelease').click();
 assert(await page.locator('#fighterTabs').isHidden());
 // The release took what there was to spend.
 await page.evaluate(()=>{const s=Career.load(localStorage);s.school.money+=2000;Career.persist(s,localStorage);});await page.reload();
 assert.equal(await page.locator('#roster .fighter-card').count(),7);
 await openView(page,'worldView');await page.locator('[data-world-tab=fighters]').click();
 assert.equal(await page.locator('[data-world-tab=fighters]').getAttribute('aria-pressed'),'true');for(;await page.locator('#world [data-more]').count();)await page.locator('#world [data-more]').click();
 await page.locator('#world [data-profile=tavia]').click();assert((await page.locator('#career').textContent()).includes('Leaves School of the Ember'));
 await page.locator('[data-sign="1"]').click();await page.locator('[data-deal=yes]').click();await page.locator('[data-deal=done]').click();assert.match(await page.locator('#notice').textContent(),/Tavia Soren joins your school/);assert(await page.locator('#fighterTabs').isVisible());
 await openView(page,'rosterView');assert.equal(await page.locator('#roster .fighter-card').count(),8);
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:850});
   for(const view of ['homeView','rosterView','mapView','calendarView','eventsView','trainingView','schoolView','marketView','ranksView','worldView']){
     await openView(page,view);
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);
   }
   await openView(page,'ranksView');
   for(const tab of ['schools','yours']){
     await page.locator('[data-rank-tab='+tab+']').click();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in rankings '+tab);
   }
   await openView(page,'worldView');
   for(const tab of ['news','schools','fighters','past']){
     await page.locator('[data-world-tab='+tab+']').click();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in world '+tab);
   }
 }
 assert.deepEqual(errors,[]);
 // Separate browser context: verify actual browser localStorage migration.
 const legacy=await browser.newPage();await legacy.goto(url);
 await legacy.evaluate(()=>{localStorage.removeItem('bronze-banner-career-v5');localStorage.setItem('bronze-banner-phase1-v1',JSON.stringify({version:1,records:{cassian:{win:3,loss:2,draw:0}},training:{cassian:8},upgrades:{cassian:{power:2}},techniques:{cassian:{bronze:3}},history:[]}));});
 await legacy.reload();await openView(legacy,'rosterView');await legacy.locator('#roster [data-profile=cassian]').click();
 assert((await legacy.locator('#fighterCard').textContent()).includes('3W · 2L · 0D'));
 assert((await legacy.locator('#career').textContent()).includes('Short Cut'));
 assert((await legacy.locator('#xpBalance').textContent()).includes('80 XP'));
 // An unreadable save must be left alone.
 const broken=await browser.newContext().then(c=>c.newPage());await broken.goto(url);
 await broken.evaluate(()=>localStorage.setItem('bronze-banner-career-v5','{"version":5}'));await broken.reload();
 await broken.locator('.tile').first().waitFor();assert.match(await broken.locator('#startPage [role=alert]').textContent(),/will not overwrite/);await broken.locator('.chosen [data-begin]').click();await broken.locator('#hall').waitFor();assert.match(await broken.locator('#saveStatus').textContent(),/will not overwrite/);
 assert.equal(await broken.evaluate(()=>localStorage.getItem('bronze-banner-career-v5')),'{"version":5}');
 console.log('Browser smoke passed: booking, double-book prevention, reload, live match/finish, records, training, release and return, legacy migration, unreadable save, 320/390/768/1440px layouts.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
