// Optional browser test for morale, dilemmas and grudge matches. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async(name,fullPage=false)=>{if(process.env.SHOTS){await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png'),fullPage});}};
 const open=view=>openView(page,view),notice=()=>page.locator('#notice').textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 const fits=async where=>{for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 // Changes the stored career, then opens it again.
 const stage=async change=>{await page.evaluate(code=>{const s=Career.load(localStorage);new Function('s',code)(s);Career.persist(s,localStorage);},change);await page.reload();};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page);
 // A dilemma, two unhappy fighters and an old enemy on this week's calendar.
 await stage(`Object.assign(s.fighters.maro,{morale:35,moraleLog:[[1,'bench',-14],[1,'loss',-5]]});s.fighters.oren.morale=12;s.fighters.lyra.morale=90;
  const foe=s.offers[0].opponentId;s.fighters.cassian.met[foe]=[3,2,0];s.fighters[foe].met.cassian=[2,3,0];
  s.dilemmas.now={kind:'bench',fighterId:'tavia'};`);
 assert.match(await page.locator('#weekStrip').textContent(),/1 choice/);await page.locator('[data-week]').first().click();await shot('dilemma');await fits('with a dilemma');
 const panel=await page.locator('#homeInfo').textContent();assert(panel.includes('A fighter wants a match'));assert.match(await page.locator('#signs [data-place=barracks]').textContent(),/2 unhappy/);
 await page.locator('[data-decide="0"]').click();assert.match(await notice(),/Tavia Soren will fight by week 5/);assert.equal(await page.locator('.dilemma').count(),0);
 assert.match(await page.locator('#homeInfo').textContent(),/Tavia Soren was promised a match/);assert.equal((await save()).fighters.tavia.promise,5);await shot('after');
 await page.locator('#homeClose').click();await page.locator('#signs [data-place=barracks]').click();await shot('barracks');
 await open('rosterView');assert.equal(await page.locator('#roster .morale').count(),2,'only the unhappy are marked');assert.match(await page.locator('#roster [data-profile=oren]').textContent(),/Bitter/);await fits('on the roster');await shot('roster');
 await page.locator('#roster [data-profile=maro]').click();const mood=await page.locator('#membership').textContent();assert(mood.includes('Unhappy')&&mood.includes('Waiting too long')&&mood.includes('15% more'));
 await page.locator('#membership').evaluate(e=>e.scrollIntoView());await shot('profile');await fits('on a profile');
 // The old enemy: first in the list, marked, and worth a bigger crowd.
 await openView.event(page,'1-0');assert.match(await page.locator('.entrants li').first().textContent(),/Cassian Vale[^]*Sworn enemies · crowd takings \+75%/);
 await shot('grudge');await fits('on the calendar');await page.locator('[data-book="1-0"][data-with=cassian]').click();await open('calendarView');await fits('on the schedule');await page.locator('#calendar [data-play="1-0"]').click();assert.equal(await page.locator('#corner .grudge').count(),1);await shot('corner');
 await page.locator('[data-go]').click();await page.locator('#skip').click();assert.match(await page.locator('#result').textContent(),/grudge match, \+75%/);await shot('result');await page.locator('#back').click();
 // Ignoring a dilemma takes its last answer and says so.
 await stage(`s.dilemmas.now={kind:'openDay',fee:40};`);await page.locator('#advance').click();assert.match(await page.locator('#digest').textContent(),/you gave no answer.*Keep them closed/);
 await page.setViewportSize({width:1280,height:800});await stage(`s.dilemmas.now={kind:'quarrel',fighterId:'vira',otherId:'renn'};`);await shot('wide');
 assert.deepEqual(errors,[]);
 console.log('Browser morale passed: dilemma, promise, unhappy fighters, profile, grudge match, ignored dilemma, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
