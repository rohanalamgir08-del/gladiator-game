// Optional browser test for the training screens and commentary. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,sel)=>{if(process.env.SHOTS)await (sel?page.locator(sel):page).screenshot({path:path.join(process.env.SHOTS,name+'.png')});};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // A save from before discipline trees: only class techniques are stored.
 await page.evaluate(()=>{localStorage.clear();localStorage.setItem('bronze-banner-career-v2',JSON.stringify({version:2,week:5,records:{tavia:{win:3,loss:1,draw:0}},training:{tavia:30},upgrades:{},skills:{tavia:{net:2}},techniques:{tavia:{spark:3}},ready:{},popularity:{},bookings:[],history:[],legacyImported:false}));});
 await page.reload();assert.equal(await page.locator('#weekTitle').textContent(),'Week 5');
 await openView(page,'rosterView');await page.locator('#roster [data-profile=tavia]').click();
 const profile=await page.locator('#profile').textContent();assert(profile.includes('Silver Spark · Mastered'));assert(profile.includes('Casting Hand · Mastered'));
 const xp=async()=>parseInt(await page.locator('#xpBalance').textContent(),10),node=id=>page.locator('.up-board [data-node="'+id+'"]'),branch=k=>page.locator('[data-branch='+k+']').click();
 await openView(page,'trainingView');assert.equal(await page.locator('.training-row').count(),8);await shot('training-list');
 await page.locator('[data-open=tavia]').click();assert.equal(await xp(),300);await shot('training-map');
 // What a class or trait does: opens on a tap, closes on the next one and with Escape, and stays on the screen.
 const info=page.locator('#info');
 await page.locator('[data-tab=profile]').click();
 for(const key of ['class:vanguard','trait:adaptive','trait:prodigy']){
   const word=page.locator('#fighterCard [data-info="'+key+'"]');await page.mouse.move(1,1);await word.dispatchEvent('click');assert(await info.isVisible(),key);
   const box=await info.boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=390&&box.y+box.height<=844,key+' off screen');
   await word.dispatchEvent('click');assert(!await info.isVisible());
 }
 await page.locator('#fighterCard [data-info="trait:adaptive"]').hover();assert((await info.textContent()).includes('Adaptive'));await page.keyboard.press('Escape');assert(!await info.isVisible());
 await page.locator('[data-tab=upgrades]').click();await branch('net');
 // Buy a technique, then the other one of the same skill: neither closes the other.
 for(const id of ['technique:tangle','technique:haulin']){await node(id).click();await page.locator('[data-train="'+id+'"]').click();}
 const left=await xp();assert(left<300);assert(!(await node('technique:tangle').textContent()).includes('Closed'));
 // The tapped node stays visible above the details.
 await branch('polearm'); await node('technique:drivepoint').click();
 assert(await page.evaluate(()=>document.querySelector('.up-board [aria-pressed=true] .up-disc').getBoundingClientRect().bottom<=document.querySelector('.up-panel').getBoundingClientRect().top));await shot('training-panel');
 // One that has to wait can be a goal.
 await node('technique:chase').click();
 // A goal, trained from the roster list with one button.
 await page.locator('[data-goal]').click();await page.locator('#fighterBack').click();
 assert((await page.locator('[data-open=tavia]').textContent()).includes('Goal: Learn Make Them Chase'));
 await page.locator('[data-train-all]').click();assert((await page.locator('#notice').textContent()).includes('Make Them Chase learned, goal reached'));
 // Auto-train is a choice and is remembered.
 await page.locator('[data-open=tavia]').click();assert(!await page.locator('[data-auto]').isChecked());await page.locator('[data-auto]').check();const spent=await xp();assert(spent<left);
 await page.reload();await openView(page,'rosterView');await page.locator('#roster [data-profile=tavia]').click();assert((await page.locator('#profile').textContent()).includes('Tangle · '));
 await page.locator('[data-tab=upgrades]').click();assert(await page.locator('[data-auto]').isChecked());await page.locator('[data-auto]').uncheck();
 await page.locator('#fighterStrip [data-open=maro]').click();assert((await page.locator('#fighterCard').textContent()).includes('Maro'));
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:850});
   for(let i=0;i<8;i++){
     for(const tab of await page.locator('[data-look=tree]').click().then(()=>page.locator('[data-branch]').evaluateAll(list=>[...list.map(b=>b.dataset.branch),'cards']))){
       if(tab==='cards'){await page.locator('[data-look=cards]').click();await page.locator('.up-all summary').click();}else await branch(tab);
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+tab);
       assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#trainingView button, #trainingView button strong')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.innerText)),[],width+' clipped text in '+tab);
     }
     await page.locator('#fighterStrip [data-open]').nth(i).click();
   }
   if(width!==390)await shot('training-'+width);
 }
 await page.setViewportSize({width:390,height:844});
 const id=await page.evaluate(()=>{const s=Career.load(localStorage);return Career.offers(s).find(o=>o.week===s.week&&!Career.eligibility(s,'tavia',o)).id;});
 await openView.enter(page,id,'tavia');
 await page.locator('#mapPanel .event [data-play="'+id+'"]').click();await page.locator('[data-go]').click();await page.locator('#speed').click();
 await page.waitForFunction(()=>document.querySelectorAll('#feed .say').length>=12,null,{timeout:20000});
 await page.locator('#pause').click();await shot('live');
 await page.locator('#skip').click();await page.locator('#result').waitFor({state:'visible'});
 assert.equal(await page.locator('#feed :is(.say.end,.say.finish)').count(),1);
 assert(await page.evaluate(()=>{const f=document.getElementById('feed');return f.scrollWidth<=f.clientWidth+1;}));
 await shot('end');assert.deepEqual(errors,[]);
 console.log('Browser training passed: old save, both techniques, goal, train all, auto-train, reload, layouts, live commentary.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
