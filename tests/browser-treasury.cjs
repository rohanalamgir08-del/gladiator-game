// Optional browser smoke of the Treasury page: games at home, a great work, a buyout, an old save, phone and desktop sizes.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict'),open=require('./open-view.cjs');
(async()=>{
  const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  // An older career, from before the treasury had a use, at a rich and respected school.
  await p.evaluate(()=>{const s=Career.fresh(1);s.school.treasury=16000;s.school.money=5000;s.school.reputation=70;delete s.estate;localStorage.setItem(Career.SAVE,JSON.stringify(s));});await p.reload();
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(Career.SAVE)));
  await open(p,'estateView');assert.match(await p.locator('#estate').innerText(),/16,000 dn/);assert(await p.locator('[data-host=imperial]').isDisabled());
  await p.locator('[data-work=yard]').click();let s=await saved();assert.equal(s.estate.works[0].key,'yard');assert.equal(s.school.treasury,13500);assert(await p.locator('[data-work=baths]').isDisabled());
  await p.locator('[data-host=small]').click();s=await saved();assert.equal(s.school.treasury,12000);assert.equal(s.offers.filter(o=>o.games).length,3);
  await p.locator('.buyouts [data-profile]').first().click();const deal=p.locator('#membership details');assert(await deal.evaluate(d=>d.open),'the contract is open');
  const id=await p.locator('#membership').getAttribute('data-fighter');await deal.locator('[data-sign]:not([disabled])').first().click();
  s=await saved();assert.equal(s.fighters[id].schoolId,s.school.id);assert(s.school.treasury<=10000);assert.equal(s.estate.bought,300);
  await open(p,'eventsView');assert.match(await p.locator('#eventsView').innerText(),/Your local games/);
  for(const [width,height] of [[360,740],[1280,800]]){
    await p.setViewportSize({width,height});
    for(const v of ['estateView','homeView','schoolView']){await open(p,v);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0,v+' at '+width);}
  }
  await b.close();assert.deepEqual(errors,[]);console.log('Browser treasury passed: old save, great work, games, buyout, coming up, sizes.');
})().catch(e=>{console.error(e);process.exit(1);});
