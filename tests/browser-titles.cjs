// Optional browser test for championships. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,sel)=>{if(process.env.SHOTS){if(sel)await page.locator(sel).first().evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-120));await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});}};
 const text=sel=>page.locator(sel).first().textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 await page.evaluate(()=>{const s=Career.fresh(6),f=s.fighters.cassian;for(const k in f.attrs)f.attrs[k]=95;Object.assign(f,{circuit:3,rating:2500,recent:[[1,Career.rivals(s)[0].id,'win']]});f.record.win=40;f.seasons=[[299,40,0,0,95]];s.titles.bulwark.bout=null;s.fighters[s.titles.bulwark.holder].retireWeek=null;Titles.arrange(s,'bulwark',4);localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();
 // The offer is at the school, on the map, on the schedule and on the page with every title.
 assert.match(await text('#weekStrip'),/Title match offered/);await page.locator('[data-week]').first().click();await page.locator('#homeInfo .title-offer').waitFor();assert.match(await text('#homeInfo'),/A title shot/);await shot('t-offer');await page.locator('#homeClose').click();
 for(const view of ['mapView','calendarView','titlesView']){await openView(page,view);assert.equal(await page.locator('#'+view+' .title-offer').count(),1,view);}
 assert.equal(await page.locator('#titles .title').count(),7);await shot('t-page','.titles');await page.locator('[data-keep=c-bulwark] summary').click();assert.match(await text('[data-keep=c-bulwark]'),/Cassian Vale[^]*Can challenge/);await page.locator('[data-keep=h-bulwark] summary').click();assert(await page.locator('[data-keep=h-bulwark] li').count()>2);await shot('t-history','.title:nth-child(2)');
 await page.locator('#titles [data-title-yes]').click();assert.match(await text('#notice'),/will fight for the title in week 4/);assert.equal(await page.locator('.title-offer').count(),0);
 // Another match before it is asked about first. Turning back books nothing; a yes goes on to the search, and is not asked again.
 await openView(page,'calendarView');const quick=page.locator('#calendar [data-quick=cassian]');await quick.click();assert.match(await text('#risk'),/Should Cassian fight now\?[^]*Fights for the Murmillo Championship in 3 weeks/);await page.screenshot({path:path.join(process.env.SHOTS||require('node:os').tmpdir(),'t-risk.png')});
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>{const d=document.querySelector('#risk');return d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1;}),width+' overflow in the question');}await page.setViewportSize({width:390,height:844});
 await page.locator('[data-risk=no]').click();assert(await page.locator('#risk').isHidden());assert(await page.locator('#search').isHidden());
 await quick.click();await page.locator('[data-risk=yes]').click();await page.locator('#search button').click();await page.locator('#search button').click();await page.locator('#corner [data-back]').click();
 await quick.click();assert(await page.locator('#risk').isHidden());await page.locator('#search button').click();await page.locator('#search button').click();await page.locator('#corner [data-back]').click();
 assert.equal((await save()).bookings.length,1);
 // Somebody with nothing ahead is not asked.
 await page.locator('#calendar [data-quick]:not([data-quick=cassian])').last().click();assert(await page.locator('#risk').isHidden());await page.locator('#search button').click();await page.locator('#search button').click();await page.locator('#corner [data-back]').click();
 for(let w=1;w<4;w++)await page.locator('#advance').click();
 await openView(page,'calendarView');assert.match(await text('#calendar .fight-card'),/Title[^]*Withdraw/);await shot('t-booked');
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});for(const view of ['titlesView','calendarView']){await openView(page,view);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);}}
 await openView(page,'titlesView');await shot('t-wide');await page.setViewportSize({width:390,height:844});
 await openView(page,'calendarView');const id=await page.locator('#calendar .fight-card [data-sim]').first().getAttribute('data-sim');assert.match(id,/^t-bulwark/);
 // The fight is played out with real chance, so check whichever way it went.
 await page.locator('#calendar [data-sim="'+id+'"]').click();const holder=(await save()).titles.bulwark.holder;assert.match(await text('#result .promoted'),holder==='cassian'?/New Murmillo Champion/:/Murmillo Champion/);await shot('t-result');await page.locator('#back').click();
 if(holder==='cassian'){await openView(page,'rosterView');assert.match(await text('#roster [data-profile=cassian]'),/Murmillo Champion/);await shot('t-roster');await page.locator('#roster [data-profile=cassian]').click();assert.match(await text('#career'),/Championships/);await shot('t-profile','#career');}
 // Declining, and a career from before titles.
 await page.evaluate(()=>{const s=Career.fresh(1);s.fighters.maro.rating=2500;Object.assign(s.fighters.maro,{circuit:2,recent:[[1,Career.rivals(s)[0].id,'win']]});s.fighters.maro.record.win=20;s.fighters.maro.seasons=[[299,20,0,0,70]];const k=s.fighters.maro.loadout;s.titles[k].bout=null;Titles.arrange(s,k,4);localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();await openView(page,'titlesView');await page.locator('#titles [data-title-no]').click();assert.match(await text('#notice'),/turns down/);
 await page.evaluate(()=>{const s=Career.fresh(6);delete s.titles;localStorage.setItem(Career.SAVE,JSON.stringify(s));});await page.reload();await openView(page,'titlesView');assert.equal(await page.locator('#titles .vacant').count(),7);
 assert.deepEqual(errors,[]);
 console.log('Browser titles passed: offer, seven titles, challengers, history, accept, decline, title match, report, roster, profile, old save, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
