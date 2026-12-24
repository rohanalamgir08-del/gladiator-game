// The Guide and the words that explain themselves: on a phone, in a match and before a career.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
 await page.locator('[data-menu=fresh]').click();await page.locator('#start .help').click();await page.locator('#guide[open]').waitFor();assert.equal(await page.locator('.guide-tiles button').count(),9);await page.keyboard.press('Escape');
 await openView.begin(page);
 const fits=()=>page.evaluate(()=>{const g=document.querySelector('.guide-page');return g.scrollWidth<=g.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth;});
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:width>1000?800:844});await page.locator('.hud .help').click();
  for(const id of await page.locator('.guide-tiles button').evaluateAll(l=>l.map(b=>b.dataset.guide))){
   await page.locator('.guide-tiles [data-guide='+id+']').click();await page.evaluate(()=>document.querySelectorAll('.guide-page details').forEach(d=>{d.open=true;}));
   assert(await fits(),id+' at '+width);await page.locator('.guide-head [data-guide=""]').click();
  }
  await page.locator('[data-guide-close]').click();assert.equal(await page.locator('#guide[open]').count(),0);
 }
 await page.setViewportSize({width:390,height:844});
 // A word opens its box, and the box opens the page behind it.
 await page.locator('.hud [data-info="term:wages"]').click();assert.match(await page.locator('#info').textContent(),/Wages/);await page.locator('#info .link').click();
 assert.equal(await page.locator('#guideTitle').textContent(),'Money and contracts');assert(await page.locator('#info').isHidden());await page.locator('[data-guide-close]').click();
 await openView(page,'ranksView');await page.locator('#ranks [data-guide=numbers]').click();assert.match(await page.locator('.guide-page').textContent(),/Everybody starts at 1,500/);await page.keyboard.press('Escape');
 // A match waits while the Guide is open, and stays paused if the player had paused it.
 const id=await page.evaluate(()=>{const s=Career.load(localStorage);return Career.offers(s).find(o=>o.week===s.week&&!Career.eligibility(s,'tavia',o)).id;});
 await openView.enter(page,id,'tavia');await page.locator('#mapPanel .event [data-play="'+id+'"]').click();await page.locator('[data-go]').click();
 const pause=()=>page.locator('#pause').textContent();
 await page.locator('#arena .help').click();assert.equal(await page.locator('#guideTitle').textContent(),'How a match works');assert.equal(await pause(),'Resume');await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#pause').textContent==='Pause');
 await page.locator('#pause').click();await page.locator('#arena .help').click();await page.keyboard.press('Escape');await page.waitForTimeout(100);assert.equal(await pause(),'Resume');
 assert.deepEqual(errors,[]);await browser.close();console.log('Browser guide passed: start, pages, words, match, sizes.');
})().catch(e=>{console.error(e);process.exit(1);});
