// Optional browser test for the moving fighters: requires Playwright and Chromium installed locally.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  // Not every first round has a heavy hit in it, and which ones do changes with the world, so a few matches are tried.
  for(const reducedMotion of ['no-preference','reduce']){let struck=false;for(const luck of [3,7,19,5,11,23,31,42]){
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(seed=>{Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},luck);
   await page.clock.install();await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page,4);
   // The strongest opponent of the week, so there is time for a heavy hit.
   const id=await page.evaluate(()=>{const s=Career.load(localStorage);return Career.offers(s).filter(o=>o.week===1&&!Career.eligibility(s,'cassian',o)).sort((a,b)=>Arena.overall(s.fighters[b.opponentId])-Arena.overall(s.fighters[a.opponentId]))[0].id;});
   await openView.enter(page,id,'cassian');await openView(page,'calendarView');await page.locator('#calendar [data-play="'+id+'"]').click();await page.locator('[data-go]').click();
   await page.evaluate(()=>document.getElementById('arenaScene').scrollIntoView());
   const canvas=page.locator('#arenaScene canvas'),picture=()=>canvas.evaluate(c=>c.toDataURL()),moving=reducedMotion==='no-preference';
   // On a phone the fighters, their bars, the feed and its buttons are on screen together. Every line stands there once.
   assert(await page.evaluate(()=>document.getElementById('arenaScene').getBoundingClientRect().top>=0&&document.getElementById('skip').getBoundingClientRect().bottom<=innerHeight&&document.getElementById('feed').clientHeight>=300),'fits a phone');
   while(!/^all/i.test(await page.locator('#feedMode').textContent()))await page.locator('#feedMode').click(); // Every action, not only the highlights.
   // A big moment moves its box, and a knockdown the screen too, unless the viewer asked for less motion.
   const moved=kind=>page.evaluate(kind=>{const p=document.createElement('p'),shook=e=>e.getAnimations().some(a=>a.effect.getKeyframes().some(k=>/translate/.test(k.transform||'')));document.getElementById('feed').append(p);const stage=document.createElement('div');document.body.append(stage);FeedView.arrive(p,kind,stage);const out=[shook(p),shook(stage)];p.remove();stage.remove();return out;},kind);
   assert.deepEqual([await moved('score'),await moved('hurt'),await moved('big'),await moved('down'),await moved('finish')],[[false,false],[moving,false],[moving,false],[moving,moving],[moving,moving]]);
   // Between actions the fighters keep moving, unless the viewer asked for less motion.
   // Measured just after a new line, so that no other line can fall in between.
   const lines=()=>page.locator('#feed .say').count(),had=await lines();for(let i=0;i<80&&await lines()===had;i++)await page.clock.runFor(50);
   const first=await picture();await page.clock.runFor(200);assert.equal(await picture()!==first,moving,'idle '+reducedMotion);
   // Different actions give different pictures, and damage is shown on the fighter who took it.
   const seen=new Set(),loud=[];
   for(let i=0;i<480&&(!loud.length||seen.size<5);i++){
    await page.clock.runFor(250);seen.add(await picture());
    if(!loud.length&&await page.locator('.arena-pop.loud').count()){loud.push(await page.locator('.arena-pop').textContent());if(process.env.SHOTS)await page.locator('#arenaScene').screenshot({path:path.join(process.env.SHOTS,'heavy-'+reducedMotion+'.png')});}
   }
   if(!loud.length){assert.deepEqual(errors,[]);await page.close();continue;}
   struck=true;assert(seen.size>4,reducedMotion+' pictures '+seen.size+' '+loud);assert.match(loud[0],/^−\d+$/);
   // The newest line is in sight, until the viewer scrolls up to read; one button leads back.
   const atEnd=()=>page.locator('#feed').evaluate(b=>b.scrollHeight-b.scrollTop-b.clientHeight<2);
   for(let i=0;i<60&&!await page.locator('#feed').evaluate(b=>b.scrollHeight>b.clientHeight+80);i++)await page.clock.runFor(500);
   assert(await atEnd(),'follows the newest line');await page.locator('#feed').evaluate(b=>{b.scrollTop=0;});await page.locator('#feedNewest').waitFor();
   await page.clock.runFor(3000);assert(!await atEnd(),'stays where the viewer reads');await page.locator('#feedNewest').click();assert(await atEnd());
   // Skipping to the end, resizing and leaving all keep working; nothing goes on drawing afterwards.
   await page.locator('#skip').click();await page.clock.runFor(2500);const end=await picture();await page.clock.runFor(1000);assert.equal(await picture(),end,'still after the end');
   await page.setViewportSize({width:1000,height:800});assert(await page.locator('#feed').isVisible());let tries=0;const wide=async()=>(await canvas.boundingBox()).width>=500;while(!await wide()&&tries++<50){await page.clock.runFor(20);await new Promise(r=>setTimeout(r,20));}assert(await wide(),'redrawn for the new size');
   await page.locator('#back').click();await page.clock.runFor(500);assert(await page.locator('#arena').isHidden());
   assert.deepEqual(errors,[]);await page.close();break;
  }assert(struck,'no heavy hit in any of the matches');}
  console.log('Fighters move with the fight: passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
