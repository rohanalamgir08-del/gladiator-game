// Optional browser test for fight plans and corner breaks: requires Playwright and Chromium installed locally.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 // The same match every run, one that lasts all three rounds.
 await page.addInitScript(seed=>{Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},1);
 const shot=name=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,name+'.png')}):null;
 const fits=async where=>{for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 await page.clock.install();
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page,3);
 // The strongest opponent of the week, so the match lasts long enough to look at.
 const strongest=page=>page.evaluate(()=>{const s=Career.load(localStorage);return Career.offers(s).filter(o=>o.week===1&&!Career.eligibility(s,'cassian',o)).sort((a,b)=>Arena.overall(s.fighters[b.opponentId])-Arena.overall(s.fighters[a.opponentId]))[0].id;});
 // Asks at every break, not only when it matters.
 await openView(page,'calendarView');await page.locator('.watching summary').click();await page.locator('[data-watch=corner][data-value=always]').click();
 const id=await strongest(page);
 await openView.enter(page,id,'cassian');await openView(page,'calendarView');
 // Leaving before the match starts keeps the booking.
 await page.locator('#calendar [data-play="'+id+'"]').click();await page.locator('[data-back]').click();await openView(page,'calendarView');assert.equal(await page.locator('#calendar [data-play="'+id+'"]').count(),1);
 await page.locator('#calendar [data-play="'+id+'"]').click();assert(await page.locator('#feedPanel').isHidden());
 await page.locator('[data-pace=pressing]').click();await shot('plan');await page.locator('[data-advanced]').click();
 const tired=page.locator('[data-orders=tired]');await tired.locator('[data-mode=custom]').click();
 await tired.locator('[data-share=regroup]').fill('80');assert.match(await tired.locator('[data-summary]').textContent(),/Regroup 80%/);
 // Dragging one bar by hand moves the other three, and the total stays at 100.
 const bars=()=>tired.locator('[data-share]').evaluateAll(list=>list.map(x=>[+x.value,parseInt(x.nextElementSibling.textContent)]));
 const thumb=tired.locator('[data-share=regroup]');await thumb.scrollIntoViewIfNeeded();
 const area=await thumb.boundingBox(),y=area.y+area.height/2,before=await bars();
 await page.mouse.move(area.x+8+(area.width-16)*.8,y);await page.mouse.down();await page.mouse.move(area.x+area.width*.6,y,{steps:4});await page.mouse.move(area.x+area.width*.4,y,{steps:4});await page.mouse.up();
 const after=await bars();assert(after[3][0]<50,'the dragged bar follows the pointer');
 for(let i=0;i<3;i++)assert(after[i][0]>before[i][0],'bar '+i+' moves too');
 for(const list of [before,after]){assert.equal(list.reduce((n,x)=>n+x[0],0),100);for(const [bar,text] of list)assert.equal(bar,text);}
 await thumb.fill('80');
 await fits('in the plan');await tired.scrollIntoViewIfNeeded();await shot('advanced');
 await page.locator('[data-go]').click();assert(await page.locator('#corner').isHidden());
 // The feed can hide quiet lines, and playback choices last.
 const show=async name=>{while(!(await page.locator('#feedMode').textContent()).startsWith(name))await page.locator('#feedMode').click();};await show('All actions');await page.clock.runFor(9000);const quiet=page.locator('#feed .say.plain').first();assert(await quiet.isVisible());await fits('in the live feed');await shot('feed');
 await show('Highlights');assert(await quiet.isHidden());assert.match(await page.locator('#feedMode').textContent(),/\(\+\d+\)/);await show('Play by play');await page.locator('#speed').click();
 assert.equal(await page.evaluate(()=>localStorage.getItem('bronze-banner-viewing')),'{"speed":1.5,"feed":"play","corner":"always"}');
 // Play up to the first break. Pausing on the way must not skip or repeat it.
 let breaks=0,rounds=0;
 for(let i=0;i<200&&await page.locator('#result').isHidden();i++){
   await page.clock.runFor(1000);
   if(await page.locator('#corner').isVisible()){
     breaks++;const title=await page.locator('#corner h2').textContent();assert(title.endsWith('round '+breaks),title);
     assert.equal(await page.locator('[data-pace=pressing]').getAttribute('aria-pressed'),'true');
     if(breaks===1){await fits('in the corner');await page.locator('#corner').evaluate(e=>e.scrollIntoView());await shot('corner');}
     if(breaks===2)await page.locator('[data-pace=allout]').click();
     await page.locator('[data-go]').click();
   }else if(i%9===4&&await page.locator('#pause').isEnabled()){await page.locator('#pause').click();await page.clock.runFor(5000);assert(await page.locator('#corner').isHidden());await page.locator('#pause').click();}
 }
 await page.locator('#result').waitFor({state:'visible'});rounds=await page.locator('.rounds thead th').count()-2;
 assert(breaks>0);assert.equal(breaks,rounds-1);
 assert(await page.locator('.moments li').count()>0);
 const report=await page.locator('#result').textContent();assert(report.includes('Pressing with your own orders'));assert(report.includes('kept to the plan in'));
 await fits('in the report');await page.locator('#result').evaluate(e=>e.scrollIntoView());await shot('report');
 await page.locator('#back').click();
 const saved=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('bronze-banner-career')).map(k=>JSON.parse(localStorage.getItem(k))).at(-1).fighters.cassian.battlePlan);
 assert.equal(saved.pace,'pressing');assert.equal(saved.custom.tired.regroup,80);
 // The next match starts at own judgement, and the plan from the last time is one tap away: the one from before the match, not from a break.
 for(let i=0;i<12&&!await page.locator('.fight-card [data-play]:not([disabled])').count();i++){
   const next=await page.evaluate(()=>{const s=Career.load(localStorage);return Career.offers(s).find(o=>o.week===s.week&&!Career.eligibility(s,'cassian',o))?.id;});
   if(next){await openView.enter(page,next,'cassian');await openView(page,'calendarView');break;}
   await page.locator('#advance').click();await openView(page,'calendarView');
 }
 await page.locator('#calendar [data-play]:not([disabled])').first().click();
 assert.equal(await page.locator('[data-pace][aria-pressed=true]').getAttribute('data-pace'),'own');await page.locator('[data-last-plan]').click();
 assert.equal(await page.locator('[data-pace][aria-pressed=true]').getAttribute('data-pace'),'pressing');assert.equal(await page.locator('[data-last-plan]').count(),0);
 assert.deepEqual(errors,[]);
 // On a wide screen the corner and the match so far share a column. Neither may cover the other's buttons.
 for(const [width,height] of [[1280,720],[900,700]])for(const leave of ['[data-go]','#skip']){
   const wide=await browser.newPage({viewport:{width,height}});wide.setDefaultTimeout(5000);
   await wide.addInitScript(seed=>{Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},1);
   await wide.clock.install();await wide.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await wide.evaluate(()=>localStorage.setItem('bronze-banner-viewing','{"corner":"always"}'));await openView.begin(wide,6);const id=await strongest(wide); // A match that goes on after round 1.
   await openView.enter(wide,id,'cassian');await openView(wide,'calendarView');
   await wide.locator('#calendar [data-play="'+id+'"]').click();await wide.locator('[data-go]').click();
   for(let i=0;i<100&&await wide.locator('#corner').isHidden();i++)await wide.clock.runFor(1000);
   if(process.env.SHOTS)await wide.screenshot({path:path.join(process.env.SHOTS,'corner-'+width+'.png')});
   await wide.locator(leave).click();assert(await wide.locator('#corner').isHidden());
   assert.equal(await wide.locator('#result').isVisible(),leave==='#skip');
   if(leave==='[data-go]'){await wide.clock.runFor(3000);assert.match(await wide.locator('#turnCount').textContent(),/ROUND 2/);}
   await wide.close();
 }
 console.log('Browser plan passed: pre-fight plan, back out, sliders, '+breaks+' corner breaks, pausing, report, saved plan, layouts, breaks on a wide screen.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
