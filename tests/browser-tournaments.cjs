// Optional browser test for tournaments. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,sel)=>{if(process.env.SHOTS){if(sel)await page.locator(sel).first().evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-120));await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});}};
 const text=sel=>page.locator(sel).first().textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 await openView.later(page);await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // Two strong fighters on the Grand circuit, a week before the draw.
 await page.evaluate(()=>{const s=Career.fresh(1);s.dilemmas.last=1e6;for(const [id,level] of [['cassian',95],['tavia',80],['maro',70]]){const f=s.fighters[id];for(const k in f.attrs)f.attrs[k]=level;Object.assign(f,{circuit:2,rating:2400+level,recent:[[1,Career.rivals(s)[0].id,'win']]});f.record.win=20;f.seasons=[[299,20,0,0,level]];f.contract.until=320;}while(s.week<7){for(const b of Career.due(s))Career.complete(s,b.id,Arena.run(Arena.createMatch(...Career.matchup(s,b.id))));Career.advance(s);}localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();
 await openView(page,'toursView');assert.match(await text('#toursView .tour-lead'),/The draw · week 8, next week[^]*in line for a place[^]*Find matches/);assert.match(await text('#toursView .season .next'),/Draw[^]*next week/);
 assert.equal(await page.locator('#toursView .cups [data-tour]').count(),4);assert.equal(await page.locator('.field li').count(),8);assert(await page.locator('.rung.s-in').count()>=3);assert.match(await text('.rung:not(.s-in)'),/Provincial. About \d+ wins? /);assert(await page.locator('.rope').count()>=3);await shot('u-outlook');
 const drawn=()=>page.locator('#tourScene canvas').evaluate(c=>new Set(c.getContext('2d').getImageData(0,0,c.width,c.height).data).size);assert(await drawn()>20);
 // The board shows one tournament at a time, and rows lead to the right one.
 await page.locator('#toursView .cups [data-tour=imperial]').click();assert.match(await text('#toursView .board-head'),/Imperial Tournament/);await page.locator('.rung.s-in',{hasText:'Tavia Soren'}).locator('[data-tour]').click();assert.match(await text('#toursView .board-head'),/Grand Tournament/);
 await page.locator('.rung [data-find]').first().click();assert(await page.locator('#calendarView').isVisible());if(await page.locator('#picker').isVisible())await page.keyboard.press('Escape');await openView(page,'toursView');
 await page.locator('#advance').click();
 await openView(page,'toursView');assert.match(await text('#toursView .tour-lead'),/week 11, in 3 weeks[^]*Cassian Vale is up next[^]*against/);assert.match(await text('#toursView .season .next'),/Quarterfinals/);
 assert.equal(await page.locator('#toursView .bracket .on .pair').count(),4);await page.locator('#toursView [data-round="1"]').click();assert.match(await text('#toursView .bracket .on'),/Semifinals[^]*Week 13[^]*Vale or /);await page.locator('#toursView [data-round="0"]').click();await shot('u-draw','#toursView .board');
 await page.locator('#toursView .tour-lead [data-train]').click();assert(await page.locator('#trainingView').isVisible());
 await openView(page,'homeView');await page.locator('[data-week]').first().click();await page.locator('#homeInfo .coming-short').waitFor();assert.match(await text('#homeInfo .coming-short'),/Tournament quarterfinal[^]*Cassian against[^]*3 weeks/);await shot('u-note','#homeInfo .coming-short');await page.locator('#homeInfo .coming-short [data-to=toursView]').first().click();assert(await page.locator('#toursView').isVisible());
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});for(const view of ['toursView','calendarView']){await openView(page,view);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);}}
 await openView(page,'toursView');assert.equal(await page.locator('#toursView .bracket section:visible').count(),3);await shot('u-wide','#toursView .board');await page.setViewportSize({width:390,height:844});
 // Withdrawing passes the place on.
 await page.locator('.entries .in',{hasText:'Maro Sen'}).locator('[data-tour]').click();await page.locator('[data-withdraw=maro]').click();assert.match(await text('#notice'),/Maro Sen withdraws/);assert.equal(await page.locator('[data-withdraw=maro]').count(),0);
 // Plays every match on the way to the end of the season.
 let reports=0,led=false;
 for(let i=0;i<40&&(await save()).week<16;i++){
  // The first one is started from the tournament page, which it leads back to.
  if(!led){await openView(page,'toursView');const go=page.locator('#toursView .tour-lead [data-sim]');if(await go.count()){assert.match(await text('#toursView .tour-lead'),/fights now[^]*Plan and watch the match/);await shot('u-now');await page.locator('#toursView .tour-lead [data-play]').click();await page.locator('[data-back]').click();assert(await page.locator('#toursView').isVisible());led=true;}}
  await openView(page,'calendarView');const now=page.locator('#calendar [data-sim]').first();
  if(await now.count()){
   if(!reports){assert.match(await text('#calendar .fight-card'),/Tournament[^]*Quarterfinal of the[^]*Withdraw/);await shot('u-booked');}
   await now.click();
   // A class title can fall due in the last weeks of the season as well.
   if(!/FINAL/.test(await page.locator('#matchPlace').textContent())){assert.match(await text('#result .promoted'),/title|[Cc]hampion/);await page.locator('#back').click();continue;}
   assert.match(await text('#result .promoted'),/decided|won/);if(!reports++)await shot('u-result','#result');await page.locator('#back').click();assert(await page.locator('#toursView').isVisible());
  }else await page.locator('#advance').click();
 }
 assert(reports>=2,'matches '+reports);const s=await save();assert(s.tours.now.every(t=>t.winner));await openView(page,'toursView');assert.match(await text('#toursView .tour-lead'),/all four are decided/);assert.equal(await page.locator('#toursView .cups small',{hasText:'Won by'}).count(),4);assert.equal(await page.locator('#toursView .crowned').count(),1);await shot('u-done');
 const own=s.tours.now.map(t=>t.winner).find(id=>s.fighters[id].schoolId==='ember');if(own){await openView(page,'rosterView');await page.locator('#roster [data-profile='+own+']').click();assert.match(await text('#career'),/Tournaments won/);await shot('u-profile','#career');}
 await page.evaluate(()=>{const s=Career.fresh(3);delete s.tours;localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();await openView(page,'toursView');assert.match(await text('#toursView .tour-lead'),/The draw · week 8/);
 assert.deepEqual(errors,[]);
 console.log('Browser tournaments passed: places, draw, note, brackets, withdrawing, '+reports+' matches, report, winners, profile, old save, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
