// Optional browser test for tournaments. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,sel)=>{if(process.env.SHOTS){if(sel)await page.locator(sel).first().evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-120));await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});}};
 const text=sel=>page.locator(sel).first().innerText(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // Two strong fighters on the Grand circuit, a week before the draw.
 await page.evaluate(()=>{const s=Career.fresh(1);s.dilemmas.last=1e6;for(const [id,level] of [['cassian',95],['tavia',80],['maro',70]]){const f=s.fighters[id];for(const k in f.attrs)f.attrs[k]=level;Object.assign(f,{circuit:2,rating:2400+level,recent:[[1,Career.rivals(s)[0].id,'win']]});f.record.win=20;f.seasons=[[299,20,0,0,level]];f.contract.until=320;}while(s.week<7){for(const b of Career.due(s))Career.complete(s,b.id,Arena.run(Arena.createMatch(...Career.matchup(s,b.id))));Career.advance(s);}localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();
 await openView(page,'toursView');assert.match(await text('#tours'),/next draw is in week 8[^]*In line for a place/);assert.equal(await page.locator('.tour > .contenders').count(),4);assert(await page.locator('.contenders .mine').count()>=3);await shot('u-outlook');
 await page.locator('#advance').click();
 assert.equal(await page.locator('#tours .bracket').count(),4);assert.match(await text('#tours'),/Quarterfinals[^]*Week 11/);await shot('u-draw','.tour.mine');
 await openView(page,'homeView');await page.locator('[data-week]').click();await page.locator('#homeInfo .tour-note').waitFor();assert.match(await text('#homeInfo .tour-note'),/Cassian Vale[^]*quarterfinal in week 11/);await shot('u-note','#homeInfo .tour-note');await page.locator('#homeInfo .tour-note [data-to]').click();assert(await page.locator('#toursView').isVisible());
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});for(const view of ['toursView','calendarView']){await openView(page,view);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);}}
 await openView(page,'toursView');await shot('u-wide','.tour.mine');await page.setViewportSize({width:390,height:844});
 // Withdrawing passes the place on.
 await page.locator('[data-withdraw=maro]').click();assert.match(await text('#notice'),/Maro Sen withdraws/);assert.equal(await page.locator('[data-withdraw=maro]').count(),0);
 // Plays every match on the way to the end of the season.
 let reports=0;
 for(let i=0;i<40&&(await save()).week<16;i++){
  await openView(page,'calendarView');const now=page.locator('#calendar [data-sim]').first();
  if(await now.count()){
   if(!reports){assert.match(await text('#calendar .opportunity'),/Tournament[^]*Quarterfinal of the[^]*Withdraw/);await shot('u-booked');}
   await now.click();assert.match(await text('#result .promoted'),/decided|won/);assert.match(await page.locator('#matchPlace').textContent(),/FINAL|QUARTERFINAL/);if(!reports++)await shot('u-result','#result');await page.locator('#back').click();
  }else await page.locator('#advance').click();
 }
 assert(reports>=2,'matches '+reports);const s=await save();assert(s.tours.now.every(t=>t.winner));await openView(page,'toursView');assert.equal(await page.locator('.tours .promoted').count(),4);await shot('u-done','.tours');
 const own=s.tours.now.map(t=>t.winner).find(id=>s.fighters[id].schoolId==='ember');if(own){await openView(page,'rosterView');await page.locator('#roster [data-profile='+own+']').click();assert.match(await text('#career'),/Tournaments won/);await shot('u-profile','#career');}
 await page.evaluate(()=>{const s=Career.fresh(3);delete s.tours;localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();await openView(page,'toursView');assert.match(await text('#tours'),/next draw is in week 8/);
 assert.deepEqual(errors,[]);
 console.log('Browser tournaments passed: places, draw, note, brackets, withdrawing, '+reports+' matches, report, winners, profile, old save, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
