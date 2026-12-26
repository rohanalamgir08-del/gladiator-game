// Optional browser test for the Schools Cup. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,sel)=>{if(process.env.SHOTS){if(sel)await page.locator(sel).first().evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-90));await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});}};
 const text=sel=>page.locator(sel).first().textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 const fits=async view=>{for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});await openView(page,view);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);}await page.setViewportSize({width:390,height:844});};
 await openView.later(page);await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // An underdog: second in its region, a week before the schools are named.
 await page.evaluate(()=>{const s=Career.fresh(3);s.dilemmas.last=1e6;for(const f of Career.roster(s)){f.contract.until=320;for(const k in f.attrs)f.attrs[k]=Math.min(95,f.attrs[k]+10);}for(const h of SchoolsCup.standings(s,s.school.region).filter(h=>h!==s.school).slice(1))h.reputation=5;s.school.reputation=30;localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();
 await openView(page,'cupView');assert.match(await text('#schoolsCup .tour-lead'),/week 2, next week[^]*in line for a place/);assert.equal(await page.locator('.regions section').count(),4);await fits('cupView');await openView(page,'cupView');await shot('k-ahead');await shot('k-regions','.board');
 await page.locator('#advance').click();await page.locator('#homeInfo .coming-short [data-to=cupView]').click();assert.match(await text('#schoolsCup .tour-lead'),/week 5, in 3 weeks[^]*Your school meets[^]*underdog/);await shot('k-soon');
 await page.locator('[data-cup-declining="1"]').click();assert.equal(await page.locator('[data-cup-decline]').count(),1);await page.locator('[data-cup-declining=""]').click();
 for(let i=0;i<3;i++)await page.locator('#advance').click();
 assert(await page.locator('#advance').isDisabled());assert.match(await text('#homeInfo .tour-note'),/Schools Cup this week/);await shot('k-note');await page.locator('#homeInfo .tour-note [data-to=cupView]').click();
 await page.locator('[data-cup-jump]').click();assert.equal(await page.locator('.places .pick').count(),5);assert.equal(await page.locator('.places .cue').count(),5);await fits('cupView');
 // Swap two places, then bring in a reserve.
 const names=()=>page.locator('.places .pick .link').allTextContents(),was=await names();
 await page.locator('[data-slot="0"]').click();await shot('k-team','#cupTeam');await page.locator('[data-slot="2"]').click();assert.deepEqual(await names(),[was[2],was[1],was[0],was[3],was[4]]);
 const reserve=page.locator('[data-reserve]').first();assert.equal(await reserve.count(),0);await page.locator('[data-slot="4"]').click();const name=await page.locator('.reserves li .link').first().textContent();await shot('k-reserves','.reserves');await reserve.click();assert.equal((await names())[4],name);
 await page.locator('[data-cup-reset]').click();assert.deepEqual(await names(),was);
 // A name opens the fighter, and the places are as they were afterwards, also after a look at another part of the game.
 await page.locator('[data-slot="0"]').click();await page.locator('[data-slot="1"]').click();const changed=await names();assert.notDeepEqual(changed,was);
 await page.locator('.places .pick .link').first().click();assert(await page.locator('#peek').isVisible());await page.locator('#peek [data-full]').click();assert.equal(await page.locator('#fighterCard .fighter-name').textContent(),changed[0]);await page.locator('#fighterBack').click();assert.deepEqual(await names(),changed);
 await page.locator('[data-part=school]').click();await page.locator('[data-part=matches]').click();assert(await page.locator('#cupView').isVisible());assert.deepEqual(await names(),changed);await page.locator('[data-cup-reset]').click();
 await page.locator('[data-cup-send]').click();assert.match(await text('#schoolsCup .tour-lead'),/match 1 of 5[^]*Level at 0–0/);await shot('k-named');
 // One match is watched from its plan, one simulated, and the rest at once.
 await page.locator('.tour-lead [data-play]').click();assert.match(await text('#matchPlace'),/REGIONAL FINAL OF THE SCHOOLS CUP, MATCH 1/);await page.locator('[data-back]').click();assert(await page.locator('#cupView').isVisible());
 await openView(page,'calendarView');assert.match(await text('#calendar .fight-card'),/Regional final of the Schools Cup/);assert.equal(await page.locator('#calendar .fight-card').first().locator('[data-cancel]').count(),0);await openView(page,'cupView');
 await page.locator('.tour-lead [data-sim]').click();assert.match(await text('#result .promoted'),/Schools Cup, \d–\d/);await shot('k-result','#result');await page.locator('#back').click();assert(await page.locator('#cupView').isVisible());assert.match(await text('#schoolsCup .tour-lead'),/match [23] of 5/); // A place the rivals could not fill is won without a match.
 await shot('k-live','.cup-team');await fits('cupView');
 await page.locator('[data-cup-finish]').click();assert.match(await text('#notice'),/Cup/);assert(!await page.locator('#advance').isDisabled());await shot('k-over');
 await page.locator('.tie-box summary').first().click();await shot('k-bracket','.board');
 while((await save()).week<22){const go=page.locator('#advance');if(await go.isDisabled()){await openView(page,'cupView');if(await page.locator('[data-cup-send]').count())await page.locator('[data-cup-send]').click();const rest=page.locator('[data-cup-finish]');if(await rest.count())await rest.click();else{await openView(page,'calendarView');while(await page.locator('#calendar [data-sim]').count()){await page.locator('#calendar [data-sim]').first().click();await page.locator('#back').click();await openView(page,'calendarView');}}}else await go.click();}
 const s=await save();assert(s.cup.now.winner);await openView(page,'cupView');assert.match(await text('#schoolsCup .tour-lead'),/decided[^]*won the Schools Cup/);await fits('cupView');await openView(page,'cupView');await shot('k-done');
 await page.locator('.tour-lead [data-cup-school]').first().click();assert(await page.locator('#worldView').isVisible());assert.match(await text('#world'),/Schools Cups won/);
 await page.setViewportSize({width:1280,height:900});await openView(page,'cupView');await shot('k-wide','.board');
 assert.deepEqual(errors,[]);
 console.log('Browser cup passed: regions, naming, note, team, swaps, reserves, matches, report, bracket, winner, school page, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
