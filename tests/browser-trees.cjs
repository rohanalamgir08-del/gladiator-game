// Optional browser test for skill trees and commentary. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,sel)=>{if(process.env.SHOTS)await (sel?page.locator(sel):page).screenshot({path:path.join(process.env.SHOTS,name+'.png')});};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 // A save from before discipline trees: only class techniques are stored.
 await page.evaluate(()=>{localStorage.clear();localStorage.setItem('bronze-banner-career-v2',JSON.stringify({version:2,week:5,records:{tavia:{win:3,loss:1,draw:0}},training:{tavia:30},upgrades:{},skills:{tavia:{net:2}},techniques:{tavia:{spark:3}},ready:{},popularity:{},bookings:[],history:[],legacyImported:false}));});
 await page.reload();assert.equal(await page.locator('#weekTitle').innerText(),'Week 5');
 await page.locator('[data-profile=tavia]').click();
 const profile=await page.locator('#profile').innerText();assert(profile.includes('Silver Spark · Mastered'));assert(profile.includes('Casting Hand · Learned'));
 await shot('signature','.skill-tree');
 await page.locator('[data-tree-tab=net]').click();
 assert(await page.locator('[data-key=tangle]').isDisabled());
 await page.locator('[data-key=casting]').click();await page.locator('[data-key=tangle]').click();
 assert.equal(await page.locator('#trainingBalance').innerText(),'27 points');
 await shot('confirm','.skill-tree');
 await page.locator('[data-choose-cancel]').click();assert.equal(await page.locator('#trainingBalance').innerText(),'27 points');
 await page.locator('[data-key=tangle]').click();await page.locator('[data-key=tangle]').click();
 assert.equal(await page.locator('#trainingBalance').innerText(),'25 points');assert((await page.locator('[data-key=haulin]').innerText()).includes('Path closed'));
 await shot('chosen','.skill-tree');
 await page.reload();await page.locator('[data-profile=tavia]').click();assert((await page.locator('#profile').innerText()).includes('Tangle · Learned'));
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:850});
   for(const tab of await page.locator('[data-tree-tab]').evaluateAll(b=>b.map(x=>x.dataset.treeTab))){
     await page.locator('[data-tree-tab='+tab+']').click();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+tab);
     assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.skill-tree button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.innerText)),[],width+' clipped button in '+tab);
   }
   if(width!==390)await shot('tree-'+width,'.skill-tree');
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('[data-view=calendarView]').click();const id=await page.locator('[data-book]').first().getAttribute('data-book');
 await page.locator('#choose-'+id).selectOption('tavia');await page.locator('[data-book="'+id+'"]').click();
 await page.locator('[data-play="'+id+'"]').click();await page.locator('[data-go]').click();await page.locator('#speed').click();
 await page.waitForFunction(()=>document.querySelectorAll('#feed .event').length>=7,null,{timeout:20000});
 await page.locator('#pause').click();await shot('live');
 await page.locator('#skip').click();await page.locator('#result').waitFor({state:'visible'});
 assert.equal(await page.locator('#feed .say.end').count(),1);
 assert(await page.evaluate(()=>{const f=document.getElementById('feed');return f.scrollWidth<=f.clientWidth+1;}));
 await shot('end');assert.deepEqual(errors,[]);
 console.log('Browser trees passed: old save, free foundation, path confirmation, closed path, reload, layouts, live commentary.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
