// Optional browser test for the moving fighters: requires Playwright and Chromium installed locally.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const reducedMotion of ['no-preference','reduce']){
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   // A seed whose first round has a heavy hit in it.
   await page.addInitScript(seed=>{Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},3);
   await page.clock.install();await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page);
   // The strongest opponent of the week, so there is time for a heavy hit.
   const id=await page.evaluate(()=>{const s=Career.load(localStorage);return Career.offers(s).filter(o=>o.week===1&&!Career.eligibility(s,'cassian',o)).sort((a,b)=>Arena.overall(s.fighters[b.opponentId])-Arena.overall(s.fighters[a.opponentId]))[0].id;});
   await openView.enter(page,id,'cassian');await openView(page,'calendarView');await page.locator('#calendar [data-play="'+id+'"]').click();await page.locator('[data-go]').click();
   const canvas=page.locator('#arenaScene canvas'),picture=()=>canvas.evaluate(c=>c.toDataURL()),moving=reducedMotion==='no-preference';
   // On a phone the fighters, their bars and the newest line are on screen together.
   assert(await page.evaluate(()=>document.getElementById('arenaScene').getBoundingClientRect().top>=0&&document.getElementById('feed').getBoundingClientRect().bottom<=innerHeight),'fits a phone');
   // Between actions the fighters keep moving, unless the viewer asked for less motion.
   const first=await picture();await page.clock.runFor(200);assert.equal(await picture()!==first,moving,'idle '+reducedMotion);
   // Different actions give different pictures, and damage is shown on the fighter who took it.
   const seen=new Set(),loud=[];
   for(let i=0;i<60&&(!loud.length||seen.size<5);i++){
    await page.clock.runFor(250);seen.add(await picture());
    if(!loud.length&&await page.locator('.arena-pop.loud').count()){loud.push(await page.locator('.arena-pop').textContent());if(process.env.SHOTS)await page.locator('#arenaScene').screenshot({path:path.join(process.env.SHOTS,'heavy-'+reducedMotion+'.png')});}
   }
   assert(seen.size>4,reducedMotion+' pictures '+seen.size+' '+loud);assert.match(loud[0],/^−\d+$/);
   // Skipping to the end, resizing and leaving all keep working; nothing goes on drawing afterwards.
   await page.locator('#skip').click();await page.clock.runFor(2500);const end=await picture();await page.clock.runFor(1000);assert.equal(await picture(),end,'still after the end');
   await page.setViewportSize({width:1000,height:800});let tries=0;while((await canvas.boundingBox()).width<900&&tries++<50){await page.clock.runFor(20);await new Promise(r=>setTimeout(r,20));}assert((await canvas.boundingBox()).width>=900,'redrawn for the new size');
   await page.locator('#back').click();await page.clock.runFor(500);assert(await page.locator('#arena').isHidden());
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Fighters move with the fight: passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
