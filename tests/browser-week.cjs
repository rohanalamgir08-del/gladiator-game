// Browser test for the matches of a week: where the player goes, word from the others, the report. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},1);
 const shot=name=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,'w-'+name+'.png'),fullPage:true}):null,text=sel=>page.locator(sel).first().textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 const fits=async where=>{for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 await page.clock.install();
 // The old key: Highlights was only where everybody began, a speed was chosen.
 const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;await page.goto(url);await page.evaluate(()=>localStorage.setItem('bronze-banner-match-view','{"speed":2,"feed":"highlights"}'));
 await openView.begin(page,3);await openView(page,'calendarView');assert.match(await text('.watching summary'),/^2× · Play by play · Corner breaks: when it matters$/);
 await page.locator('.watching summary').click();await page.locator('[data-watch=speed][data-value="1"]').click();await page.locator('[data-watch=corner][data-value=never]').click();assert.match(await text('.watching summary'),/^1× [^]*never$/);
 // Everybody gets a match. The biggest one is picked, and a third choice takes the place of the first.
 await page.locator('[data-add-all]').click();assert.match(await text('#draw h2'),/Finding fights/);await page.locator('[data-draw]').click();assert.match(await text('#draw h2'),/matches booked/);await fits('with the matches found');await page.locator('[data-draw]').click();assert(await page.locator('#draw').isHidden());const rows=await page.locator('.card-row').count();assert(rows>3,rows+' matches');assert.equal(await page.locator('[data-go-to][aria-pressed=true]').count(),1);
 const off=page.locator('[data-go-to][aria-pressed=false]');await off.first().click();await off.first().click();assert.equal(await page.locator('[data-go-to][aria-pressed=true]').count(),2);await shot('board');await fits('with the week’s matches');
 const go=await page.locator('[data-go-to][aria-pressed=true]').evaluateAll(l=>l.map(b=>b.dataset.goTo));
 // Whoever the player does not go to sends word early on.
 await page.evaluate(()=>{Messenger.urgent=m=>m.turn===6&&!m.done?{weight:1,text:'Word from the road.'}:null;});
 await page.locator('[data-start-card]').click();
 for(let i=0;i<2;i++){
  assert.match(await text('#card'),/You are in the corner/);await shot('corner'+i);await fits('before a match');await page.locator('[data-card-go]').click();
  assert.equal((await save()).trips.to.length,i+1);await page.clock.runFor(4000);assert(await page.locator('#feed .say').count()>1);
  // Leaving halfway: the player comes back to the same match, and to the rest of the week after it.
  if(!i){await page.reload();await page.locator('[data-menu=resume]').click();assert.match(await text('#feed .say:last-child'),/You left during this match/);const kept=(await save()).bookings.find(b=>b.fight);assert(kept);await page.locator('#skip').click();assert.equal((await save()).history[0][0],kept.id);await page.locator('#back').click();assert.equal((await save()).bookings.filter(b=>b.status==='completed').length,1);assert.match(await text('.ways-note'),/one more match/);
   for(const id of go)if(id!==kept.id&&await page.locator('[data-go-to="'+id+'"]').getAttribute('aria-pressed')!=='true')await page.locator('[data-go-to="'+id+'"]').click();
   await page.evaluate(()=>{Messenger.urgent=m=>m.turn===6&&!m.done?{weight:1,text:'Word from the road.'}:null;});
   await page.locator('[data-start-card]').click();continue;} // The other one is next.
  await page.locator('#skip').click();await page.clock.runFor(1600);
 }
 // Word of one match, which is seen from there to its end without a break.
 assert.match(await text('#card h1'),/Word from the road/);await shot('word');await fits('with word of a match');await page.locator('[data-word=yes]').click();assert(await page.locator('#feed .say').count()>3);
 for(let i=0;i<400&&await page.locator('#card').isHidden();i++){assert(await page.locator('#corner').isHidden());await page.clock.runFor(1000);}
 const report=await text('#card');assert.match(report,/The messengers ride in[^]*What you saw[^]*What you heard/);assert.equal(await page.locator('.report-row').count(),2);assert.equal(await page.locator('.letter').count(),rows-3);
 await page.clock.runFor(3000);await shot('report');await fits('in the report');
 const done=await save();assert.equal(done.bookings.filter(b=>b.status==='completed').length,rows);assert.equal(done.trips.to.length,2);
 // Watching one back changes nothing and comes back to the report.
 await page.locator('[data-back]').first().click();await page.clock.runFor(3000);await page.locator('#skip').click();await page.clock.runFor(1600);assert(await page.locator('#card').isVisible());assert.deepEqual(await save(),done);
 await page.locator('.letter details summary').first().click();assert.match(await text('.letter .report-full'),/earned/);
 await page.locator('[data-card-next]').click();assert.equal(await text('#weekTitle'),'Week 2');assert(await page.locator('#hall').isVisible());
 assert.deepEqual(errors,[]);console.log('Browser week passed: old settings, choosing, two journeys, leaving halfway, word, report, watching back, next week, sizes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
