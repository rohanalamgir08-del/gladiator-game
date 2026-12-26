// Optional browser test for the end of a year. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots, and CAREER to a file with a career in the last week of a year to use that one.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),C=require('../career.js'),openView=require('./open-view.cjs');
function career(){
 if(process.env.CAREER)return fs.readFileSync(process.env.CAREER,'utf8');
 const s=C.fresh(1);while(!C.yearEnds(s)){for(const b of C.due(s))b.status='missed';C.advance(s);}
 for(const b of C.due(s))b.status='missed';if(C.cupTie(s))C.declineCup(s);
 const star=C.roster(s)[0];star.retireWeek=25;star.record.win=88;star.bestStreak=20;s.school.treasury=3000;for(const f of C.roster(s).slice(1,4))Object.assign(f.contract,{until:300,wage:5});return C.pack(s);
}
(async()=>{
 const text=career(),browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 for(const [size,viewport] of [['phone',{width:390,height:844}],['wide',{width:1280,height:800}]]){
  const page=await (await browser.newContext({viewport})).newPage(),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,size+'-'+name+'.png'),fullPage:!process.env.FOLD});};
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Career.SAVE))),title=()=>page.locator('.feast-head h2').textContent(),next=()=>page.locator('[data-feast=next]').click();
  const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing is wider than the screen');
  await openView.later(page);await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await page.evaluate(t=>localStorage.setItem(Career.SAVE,t),text);await page.reload();
  const week=(await save()).week;await page.locator('#advance').click();
  assert.equal(await title(),'Your year');assert(await page.locator('#gamenav').isHidden());await fits();await shot('1-year');
  await next();assert.equal(await title(),'The laurels');assert(await page.locator('.feast-laurels li').count()>=5);await fits();await shot('2-laurels');
  // A fighter's page leads back to the same step, also after a reload.
  await page.locator('.feast-laurels [data-profile]').first().click();assert(await page.locator('#profileView').isVisible());assert(await page.locator('#gamenav').isHidden());await shot('2-profile');
  await page.locator('#fighterBack').click();assert.equal(await title(),'The laurels');await page.reload();assert.equal(await title(),'The laurels');
  await next();assert.equal(await title(),'Farewell');await fits();await shot('3-farewell');
  // One last match: chosen, decided and saved before it is shown, and offered once.
  await page.locator('[data-last]').click();assert(await page.locator('[data-foe]').count()>=2);await fits();await shot('3-foes');await page.locator('[data-foe]').first().click();
  assert.equal(Object.keys((await save()).fame.last).length,1);await page.locator('[data-beat]').click();await shot('3-match');await page.locator('[data-end]').click();await page.locator('[data-beat]').click();
  assert.match(await page.locator('.last-done').textContent(),/last match/);assert.equal(await page.locator('[data-last]').count(),0);
  // A statue, from the ceremony and back.
  await page.locator('[data-statue]').click();assert(await page.locator('[data-stone=gold]').isDisabled());await page.locator('[data-stone=bronze]').click();await page.locator('[data-pose=palm]').click();await page.locator('[data-line]').last().click();
  assert.equal(await page.locator('.making .carved').textContent(),'One of us.');await fits();await shot('3-making');await page.locator('[data-raise]').click();
  assert.deepEqual((await save()).fame.statues.map(x=>[x.stone,x.pose,x.words]),[['bronze','palm','One of us.']]);await fits();await shot('3-courtyard');await page.locator('[data-leave]').click();assert.equal(await title(),'Farewell');
  // The vote: a stone changed, the count, and no second vote.
  await next();assert.equal(await title(),'The Hall of Fame');const stone=page.locator('.ballot [data-stone-for][aria-pressed=false]').first();await stone.click();await fits();await shot('3-vote');
  await next();assert.equal(await title(),'The Hall of Fame');const {ballot}=(await save()).fame;assert(ballot.white);assert.equal(await page.locator('.count').count(),ballot.ids.length);await fits();await shot('3-count');
  await page.locator('[data-feast=back]').click();
  // Skipping stops once at contracts that would run out.
  await page.locator('[data-feast=skip]').click();assert.equal(await title(),'Contracts');assert.match(await page.locator('#notice').textContent(),/Renew them here/);await fits();await shot('4-contracts');
  const renew=page.locator('[data-renew]:not([disabled])').first(),id=await renew.getAttribute('data-renew'),talks=await page.locator('.feast-deal').count();await renew.click();await page.locator('[data-deal=yes]').click();await page.locator('[data-deal=done]').click();
  assert.equal(await page.locator('.feast-deal').count(),talks-1);assert.match(await page.locator('[data-feast=next]').textContent(),/Let \d leave/);assert.equal((await save()).week,week);
  // Three rounds of free agency: rivals sign between them, and so can the player.
  await next();assert.equal(await title(),'Free agency');assert.match(await page.locator('.feast-body').textContent(),/Round 1 of 3/);await fits();await shot('5-market');
  const stands=await page.locator('.scout-stand').count(),roster=async()=>{const s=await save();return Object.values(s.fighters).filter(f=>f.schoolId===s.school.id).length;},had=await roster();
  if(stands){await page.locator('[data-sign-now],[data-talk]').first().waitFor();if(await page.locator('[data-sign-now]').count()){await page.locator('[data-sign-now]').click();await page.locator('[data-deal=yes]').click();await page.locator('[data-deal=done]').click();assert.equal(await roster(),had+1);}}
  await page.reload();assert.equal(await title(),'Free agency');await next();assert.match(await page.locator('.feast-body').textContent(),/Round 2 of 3/);await fits();await shot('5-round-2');
  await page.locator('[data-feast=skip]').click();assert.match(await title(),/^Year \d+$/);assert.equal((await save()).week,week+1);await fits();await shot('6-ahead');
  const after=await save();assert.equal(after.fighters[id].schoolId,after.school.id);assert(!after.feast&&!after.fair);assert(after.years.at(-1).laurels.gladiator);
  await next();assert(await page.locator('#gamenav').isVisible());assert.equal(await page.locator('#weekTitle').textContent(),'Week '+(week+1));assert.match(await page.locator('#digest').textContent(),/budget of/);await shot('7-home');
  // The statue stays, and the Hall of Fame has names and records.
  await openView(page,'courtView');assert.equal(await page.locator('.spot').count(),4);assert.match(await page.locator('.spot[aria-pressed=true]').textContent(),/\w+ \w+/);await fits();
  await openView(page,'worldView');await page.locator('[data-world-tab=past]').click();await page.locator('[data-name]').first().click();assert.equal(await page.locator('.records>li').count(),5);await fits();await shot('8-hall');
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Browser feast passed: seven steps, last match, statue, vote, free agency, profile and back, reload, skip warning, renewal, new year, phone and wide.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
