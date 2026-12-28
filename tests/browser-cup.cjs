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
 // A career just before Selection Day, with a season for the player's school that is good enough.
 await page.evaluate(()=>{const s=Career.fresh(3);s.dilemmas.last=1e6;const clear=()=>{for(let b;b=Career.due(s)[0];)Career.complete(s,b.id,Arena.run(Arena.createMatch(...Career.matchup(s,b.id),()=>.4)));};
  for(const f of Career.roster(s))f.contract.until=320;while(Career.roster(s).length<9)World.sign(s,Career.market(s).filter(f=>f.retireWeek===null&&!f.bid)[0],s.school,3);
  while(s.week<16){clear();Career.advance(s);}clear();const foes=Career.rivals(s).slice(0,3);Career.roster(s).slice(0,8).forEach(f=>foes.forEach((o,i)=>s.race.log.push([15-i,f.id,o.id,'ember',o.schoolId,0,500,900])));localStorage.setItem(Career.SAVE,Career.pack(s));});await page.reload();
 // The ranking: earlier weeks, all schools, what Season Merit is, and the page of a school.
 const tab=name=>page.locator('[data-race="tab:'+name+'"]').click();
 await openView(page,'cupView');assert.equal(await page.locator('.race .cut').count(),1);assert(await page.locator('.race li:not(.cut):not(.gap)').count()>=10);await fits('cupView');await openView(page,'cupView');await shot('k-ranking');
 await page.locator('[data-race="at:0"]').click();assert.equal(await page.locator('.weeks [aria-pressed=true]').textContent(),'Week 10');await page.locator('[data-race="all:1"]').click();assert.equal(await page.locator('.race li:not(.cut):not(.gap)').count(),25);
 await page.locator('.rank-head .what').click();assert.match(await text('.explain'),/not a win percentage/);
 await page.locator('.race li button').nth(1).click();assert.match(await text('#schoolsCup'),/This season[^]*Cup places[^]*Cups won[^]*The fighters/);await shot('k-school');await page.locator('[data-race^="versus:"]').click();assert.equal(await page.locator('.duo>div').count(),2);await page.locator('.council button').first().click();assert.match(await text('.about-member'),/Cornelia Varro/);await shot('k-council','.council');
 await page.locator('[data-race="meet:1"]').click();await fits('cupView');await openView(page,'cupView');await tab('mine');assert.match(await text('#schoolsCup'),/Strength of Schedule[^]*Your best six today/);await shot('k-season');
 const matches=async()=>{await openView(page,'calendarView');while(await page.locator('#calendar [data-sim]').count()){await page.locator('#calendar [data-sim]').first().click();await page.locator('#back').click();await openView(page,'calendarView');}};
 const go=async()=>{if(await page.locator('#advance').isDisabled())await matches();await page.locator('#advance').click();await page.locator('#visit[open] .visit-later').click({timeout:400}).catch(()=>{});await openView(page,'homeView');await page.locator('#weekStrip [data-week]').click();};
 // Selection Day gives nothing away before the seal breaks, and a tap ends the wait.
 await go();await go();assert.match(await text('#homeInfo .tour-note'),/Selection Day/);await page.locator('#homeInfo .tour-note [data-to=cupView]').click();
 assert.equal(await page.locator('.eight').count(),0);await fits('cupView');await openView(page,'cupView');await shot('k-eve');await page.locator('[data-race="day:open"]').click();assert.equal(await page.locator('.day.open').count(),1);await shot('k-seal');await page.locator('[data-race="day:done"]').click();assert.equal(await page.locator('.day.done').count(),1);assert.equal(await page.locator('.eight li').count(),8);assert(await page.locator('.eight li.mine').count());await fits('cupView');await openView(page,'cupView');await shot('k-chosen');
 await page.reload();await openView(page,'cupView');assert.equal(await page.locator('[data-race="day:open"]').count(),0,'seen is seen');
 await openView(page,'cupView');await tab('cup');await page.locator('[data-cup-declining="1"]').click();assert.equal(await page.locator('[data-cup-decline]').count(),1);await page.locator('[data-cup-declining=""]').click();
 // The quarterfinal: seal a name, then present and answer.
 await go();assert(await page.locator('#advance').isDisabled());assert.match(await text('#homeInfo .tour-note'),/Schools Cup this week/);await page.locator('#homeInfo .tour-note [data-to=cupView]').click();
 const choose=async()=>{for(let n=0;n<3&&await page.locator('.choose button').count();n++){await page.locator('.choose button').first().click();await page.locator('[data-cup-choose]').click();}};
 assert.match(await text('#schoolsCup'),/Whom do you keep for the end/);await page.locator('.choose button').nth(1).click();assert.equal(await page.locator('.choose [aria-pressed=true]').count(),1);await fits('cupView');await openView(page,'cupView');await shot('k-sealing');await page.locator('[data-cup-choose]').click();await choose();
 assert.match(await text('#schoolsCup .tour-lead'),/match 1 of 5/);await shot('k-first');
 // One match is watched from its plan, one simulated, and the rest at once.
 await page.locator('.tour-lead [data-play]').click();assert.match(await text('#matchPlace'),/QUARTERFINAL OF THE SCHOOLS CUP, MATCH 1/i);await page.locator('[data-back]').click();assert(await page.locator('#cupView').isVisible());
 await page.locator('.tour-lead [data-sim]').click();assert.match(await text('#result .promoted'),/Schools Cup, \d–\d/);await page.locator('#back').click();assert(await page.locator('#cupView').isVisible());await choose();assert.match(await text('#schoolsCup .tour-lead'),/match [23] of 5/);await fits('cupView');await openView(page,'cupView');await shot('k-live');
 await page.locator('[data-cup-finish]').click();assert.match(await text('#notice'),/Cup/);await openView(page,'cupView');await shot('k-over');
 while((await save()).week<22){if(await page.locator('#advance').isDisabled()){await openView(page,'cupView');await choose();const rest=page.locator('[data-cup-finish]');if(await rest.count())await rest.click();else await matches();}else await page.locator('#advance').click();}
 const s=await save();assert(s.cup.now.winner);await openView(page,'cupView');assert.match(await text('#schoolsCup .tour-lead'),/decided[^]*won the Schools Cup/i);await fits('cupView');await openView(page,'cupView');await shot('k-done');
 await page.locator('.ladder summary',{hasText:'Disputed last places'}).click();await shot('k-votes','.ladder[open]');
 await page.setViewportSize({width:1280,height:900});await openView(page,'cupView');await shot('k-wide');
 assert.deepEqual(errors,[]);
 console.log('Browser cup passed: ranking, schools, council, Selection Day, sealing, presenting, matches, report, winner, votes, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
