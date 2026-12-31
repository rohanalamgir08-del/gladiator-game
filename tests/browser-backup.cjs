// Optional browser test for backup files, automatic copies and careers too large for localStorage. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href,KEY='bronze-banner-career-v5',errors=[];
 const visit=async()=>{const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,acceptDownloads:true}),page=await c.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));await page.goto(url);return page;};
 let page=await visit();
 const shot=async(name,fullPage=false)=>{if(process.env.SHOTS){await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png'),fullPage});}};
 const fits=async where=>{for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 const stored=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY),bare=({uid,backup,...s})=>s,text=sel=>page.locator(sel).first().textContent();
 const week=n=>page.waitForFunction(n=>document.querySelector('#weekTitle').textContent.endsWith('Week '+n),n);
 const copies=()=>page.evaluate(async()=>(await Backup.list()).map(x=>[x.kind,x.week]));
 const file=async(sel,kind='bytes')=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator(sel).first().click()]),to=await d.path();return {name:d.suggestedFilename(),mimeType:'application/json',buffer:fs.readFileSync(to)};};
 // Asks again until the answer is yes. Playwright's own waitForFunction takes the promise itself for a yes.
 const until=async(ask,arg)=>{for(const end=Date.now()+12000;!await page.evaluate(ask,arg);await page.waitForTimeout(50))assert(Date.now()<end,'Still not so: '+ask);};
 const choose=f=>page.locator('[data-file-input]').setInputFiles(f);
 await openView.begin(page);
 // Copies are made every week by themselves.
 for(let i=0;i<4;i++)await page.locator('#advance').click();
 await until(async()=>(await Backup.list()).filter(x=>x.kind==='week').map(x=>x.week).join()==='5,4');
 // A file, saved and read back.
 await openView(page,'careersView');await page.locator('[data-copy]').first().waitFor();assert.match(await text('#careers'),/No backup file yet/);await shot('b-careers',true);await fits('on the careers page');
 const backup=await file('[data-save-file]');assert.match(backup.name,/^bronze-banner-school-of-the-ember-year-\d+-week-5\.json$/);
 await page.waitForFunction(()=>/Last backup file: Year/.test(document.querySelector('#careers').textContent));const before=await stored();
 // Damaged files change nothing.
 await choose({name:'x.json',mimeType:'application/json',buffer:backup.buffer.subarray(0,5000)});await page.locator('#careers [role=alert]').waitFor();assert.match(await text('#careers [role=alert]'),/damaged/);assert.deepEqual(await stored(),before);
 // Back to an older week: the present career waits, unchanged.
 await page.locator('[data-copy$="week:4"]').click();await page.locator('.career-ask').waitFor();await shot('b-ask');assert.deepEqual(await stored(),before);
 await page.locator('[data-not-now]').click();await page.waitForFunction(()=>!document.querySelector('.career-ask'));await page.locator('[data-copy$="week:4"]').click();await page.locator('[data-open-career]').click();
 await page.waitForFunction(()=>/Welcome back/.test(document.querySelector('#notice').textContent));const older=await stored();assert.equal(older.week,4);assert.notEqual(older.uid,before.uid);
 await openView(page,'careersView');await page.locator('[data-shelf-file]').waitFor();const aside=await file('[data-shelf-file]');assert.deepEqual(JSON.parse(aside.buffer).career,before);
 await page.locator('[data-continue]').click();await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).week===5,KEY);assert.deepEqual(await stored(),before);
 // Another device: the start screen takes the file.
 page=await visit();await openView.later(page);await page.locator('[data-menu=fresh]').click();await page.locator('[data-show-restore]').click();await page.locator('[data-choose-file]').waitFor();await page.locator('.tile').first().waitFor({timeout:60000});await choose(backup);await page.locator('.career-ask').waitFor();await page.evaluate(()=>scrollTo(0,0));await shot('b-start');await fits('on the start screen');
 await page.locator('[data-open-career]').click();await page.locator('#hall').waitFor();assert.deepEqual(bare(await stored()),bare(before));await page.waitForTimeout(300);assert.equal(await page.locator('.start-panel').count(),0);
 // Another version of the game: the career is kept as it was before.
 await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.build='old';localStorage.setItem(k,JSON.stringify(s));},KEY);await page.reload();await page.locator('[data-menu=resume]').click();
 await until(async()=>(await Backup.list()).some(x=>x.kind==='update'));assert.equal(await page.evaluate(async()=>JSON.parse(await Backup.read((await Backup.list()).find(x=>x.kind==='update').key)).build),'old');assert.notEqual((await stored()).build,'old');
 // No room in localStorage: the career moves, survives a reload, and comes back once there is room.
 await page.evaluate(k=>{const now=localStorage.getItem(k);localStorage.removeItem(k);let n=5242880;for(;n>1000;)try{localStorage.setItem('filler','x'.repeat(n));break;}catch{n-=20000;}return Backup.stash(now);},KEY);
 await page.reload();await page.locator('#hall').waitFor();assert.match(await text('#weekTitle'),/Week 5/);
 await page.locator('#advance').click();await week(6);await until(async()=>JSON.parse(await Backup.stashed()).week===6);assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),null);assert.match(await text('#saveStatus'),/^Progress saved/);
 await page.reload();await page.locator('#hall').waitFor();await week(6);
 await page.evaluate(()=>localStorage.removeItem('filler'));await page.locator('#advance').click();await week(7);assert.equal((await stored()).week,7);await until(async()=>!(await Backup.stashed()));
 // Growing past the limit while playing leaves nothing old behind.
 await page.evaluate(k=>{const s=localStorage.getItem(k);localStorage.setItem('filler','x'.repeat(5242880-s.length-k.length-200));},KEY);await page.locator('#advance').click();await week(8);
 await until(async k=>!localStorage.getItem(k)&&JSON.parse(await Backup.stashed()).week===8,KEY);await page.reload();await page.locator('#hall').waitFor();await week(8);
 // A year without a file: a reminder that leads to the page.
 await page.evaluate(k=>{localStorage.removeItem('filler');},KEY);await page.locator('#advance').click();await week(9);await until(async()=>(await Backup.list())[0].week===9);await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.backup.from=s.week-24;localStorage.setItem(k,JSON.stringify(s));},KEY);await page.reload();
 await page.locator('[data-week]').first().click();await page.locator('.tasks [data-to=careersView]').click();await page.locator('[data-save-file]').waitFor();
 // A career that cannot be read is left alone until the player opens another in its place.
 await page.evaluate(k=>localStorage.setItem(k,'{"version":5,"half'),KEY);await page.reload();await page.locator('[data-broken-file]').waitFor();await page.locator('.tile').first().waitFor({timeout:40000});await page.evaluate(()=>scrollTo(0,0));await shot('b-broken');
 assert.equal((await file('[data-broken-file]')).buffer.toString(),'{"version":5,"half');assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),'{"version":5,"half');
 await page.locator('[data-copy]').first().click();await page.locator('[data-open-career]').click();await page.locator('#hall').waitFor();assert.equal((await stored()).week,9);await page.reload();await week(9);
 assert.deepEqual(errors,[]);
 console.log('Browser backup passed: weekly copies, files, damaged files, going back, another device, updates, full storage, reminder, unreadable career, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
