// Optional browser test for contracts, the market, the school screen and rankings. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,fullPage=false)=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.png'),fullPage});};
 const open=view=>openView(page,view),notice=()=>page.locator('#notice').textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page);await shot('roster');
 // Find a prospect, scout and sign.
 await open('marketView');await shot('market');assert.equal(await page.locator('[data-group=affordable]').getAttribute('aria-pressed'),'true');await page.locator('[data-fold=compare] summary').click();await page.locator('[data-market=sort]').selectOption('wage');
 const found=page.locator('#market .scout-row').nth(1),id=await found.getAttribute('data-pick-row'),before=await save();await found.click();assert.equal(await page.locator('.scout-stand[aria-pressed=true]').getAttribute('data-stand'),id);
 await shot('offer',true);await page.locator('[data-scout]').click();assert.match(await notice(),/can reach \d+ overall/);assert.equal((await save()).school.reports,2);
 await page.locator('[data-sign-now]').click();await page.locator('[data-deal=yes]').click();await page.locator('[data-deal=done]').click();assert.match(await notice(),/joins your school/);
 const after=await save();assert.equal(after.fighters[id].schoolId,'ember');assert(after.school.money<=before.school.money);
 await open('rosterView');assert.equal(await page.locator('#roster .fighter-card').count(),9);
 // Upgrade a facility and read the accounts.
 await open('schoolView');await shot('school',true);await page.locator('[data-fold=school-facilities] summary').click();await page.locator('[data-upgrade=training]').click();assert.match(await notice(),/level 2/);
 assert((await page.locator('#school').textContent()).includes('Facility upgrades'));
 // A match pays a prize and a crowd.
 await openView.enter(page,'1-0','cassian');await shot('calendar');await page.locator('#mapPanel [data-sim="1-0"]').click();
 assert.match(await page.locator('#result').textContent(),/Prize \d+ dn to your budgetCrowd \d+ dn to your treasury/);await page.locator('#back').click();
 // Play on to the end of the year: a warning, then unrenewed contracts end.
 // The new fighter or the school may have a place in a tournament or the Schools Cup: those matches come first.
 const due=async()=>{
   if(!await page.locator('#advance').isDisabled())return;
   await open('cupView');if(await page.locator('[data-cup-send]').count())await page.locator('[data-cup-send]').click();
   if(await page.locator('[data-cup-finish]').count())await page.locator('[data-cup-finish]').click();
   for(await open('calendarView');await page.locator('#calendar [data-sim]').count();await open('calendarView')){await page.locator('#calendar [data-sim]').first().click();await page.locator('#back').click();}
 };
 for(let w=1;w<24;w++){await due();await page.locator('#advance').click();}
 await due();
 assert.equal(await page.locator('#weekTitle').textContent(),'Week 24');await open('rosterView');assert((await page.locator('#digest').textContent()).includes('Contracts ending'));await shot('digest');
 await page.locator('#advance').click();await page.locator('[data-feast=skip]').click();assert.match(await notice(),/Renew them here/);assert.equal((await save()).week,24);
 await page.locator('.feast-deal [data-profile=maro]').click();await page.locator('#membership').evaluate(e=>e.scrollIntoView());await shot('renewal');
 await page.locator('#membership [data-sign]:not([disabled])').first().click();await page.locator('[data-deal=yes]').click();await page.locator('[data-deal=done]').click();assert.match(await notice(),/Maro Sen renews/);
 await page.locator('#fighterBack').click();await openView.closeYear(page);assert.equal(await page.locator('#weekTitle').textContent(),'Week 25');
 const year=await save();assert.equal(year.fighters.maro.schoolId,'ember');assert.notEqual(year.fighters.sila.schoolId,'ember');assert.match(await page.locator('#digest').textContent(),/budget of/);
 await open('ranksView');assert.equal(await page.locator('#ranks .world-row').count(),25);await shot('rankings');await page.locator('#ranks [data-guide]').click();await shot('what-is-elo');await page.keyboard.press('Escape');
 await page.locator('[data-rank-more]').click();assert.equal(await page.locator('#ranks .world-row').count(),50);
 await page.locator('[data-rank-list]').selectOption('secutor');
 const classes=await page.locator('#ranks .row-main small:first-of-type').allTextContents();assert(classes.length>3&&classes.every(x=>x.includes('Secutor')));
 await page.locator('#ranks .world-row').first().click();assert.match(await page.locator('#career').textContent(),/Elo[^]*World#\d+[^]*Secutor#1/);await shot('profile');
 assert.match(await page.locator('#fighterBack').textContent(),/Rankings/);await page.locator('#fighterBack').click();
 await page.locator('[data-rank-tab=yours]').click();assert(await page.locator('#ranks .world-row').count()>=4);await shot('yours');
 await page.locator('[data-rank-tab=schools]').click();assert.equal(await page.locator('#ranks .world-row').count(),21);await shot('school-rankings');
 await page.locator('#ranks .world-row').first().click();assert(await page.locator('#world .crest').count()||await page.locator('#world .profile-stats').count());
 await page.reload();assert.equal(await page.locator('#weekTitle').textContent(),'Week 25');assert.deepEqual(errors,[]);
 console.log('Browser economy passed: market, scouting, signing, facility, prize, year-end warning, renewal, departure, new budget, rankings, reload.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
