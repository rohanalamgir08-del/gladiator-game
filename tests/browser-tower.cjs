// Optional browser test for the scouts' tower. Same requirements as browser-smoke.cjs. Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const text=()=>page.locator('#homeInfo').textContent();
 // Loads the career after a change to it, and opens the tower.
 const tower=async(name,change)=>{
  await page.evaluate(change=>{const s=Career.load(localStorage);new Function('s',change)(s);localStorage.setItem(Career.SAVE,JSON.stringify(s));},change);
  await page.reload();await page.locator('#signs [data-place=scouts]').click();await page.locator('#homeInfo h2').waitFor({state:'visible'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' is too wide');
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'tower-'+name+'.png')});
  if(process.env.SHOTS)await page.locator('#homeInfo').screenshot({path:path.join(process.env.SHOTS,'panel-'+name+'.png')});
 };
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page);
 const willing=()=>page.evaluate(()=>{const s=Career.load(localStorage);return Career.willing(s).map(f=>f.id);});
 await tower('normal','');const ids=await willing(),shown=await page.locator('#homeInfo [data-profile]').evaluateAll(list=>list.map(b=>b.dataset.profile));
 assert.equal(shown.length,5);assert(shown.every(id=>ids.includes(id)));assert((await text()).includes(ids.length+' fighters for hire want to join you'));
 await page.locator('#homeInfo [data-group=willing]').click();assert.equal(await page.locator('#market [data-group=willing]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#market .scout-row').count(),ids.length);
 // Willing, but the budget is empty: they stay on the list and the reason is given.
 await tower('poor','s.school.money=0;');assert.equal(await page.locator('#homeInfo [data-profile]').count(),5);assert.match(await text(),/budget/);
 // Only fighters who want a better school are left.
 await tower('nobody','s.school.money=1900;s.school.reputation=20;for(const f of Career.market(s)){for(const x of [f.attrs,f.skills])for(const k in x)x[k]=88;for(const t of Arena.TECHNIQUES[f.loadout])f.techniques[t.id]=2;f.age=26;}');
 assert.equal((await willing()).length,0);assert.match(await text(),/Nobody wants to join you yet/);assert.match(await text(),/Interest \d+ of 60/);assert.equal(await page.locator('#homeInfo [data-profile]').count(),1);
 await tower('empty','for(const f of Career.market(s))f.retireWeek=s.week+12;');assert.match(await text(),/Nobody is for hire right now/);
 await page.setViewportSize({width:1280,height:800});await openView.begin(page);await tower('wide','');
 assert.deepEqual(errors,[]);console.log('Browser tower passed: willing fighters only, full list, no budget, nobody willing, empty market.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
