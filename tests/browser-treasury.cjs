// Optional browser smoke of the Treasury page: a challenge made and one answered, a star kept with a bonus, an old save, phone and desktop sizes.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict'),open=require('./open-view.cjs');
(async()=>{
  const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844}}),errors=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(Career.SAVE)));
  const start=async change=>{await p.evaluate(change=>{const s=Career.fresh(1);s.school.treasury=16000;s.school.money=5000;s.school.reputation=60;new Function('s',change)(s);localStorage.setItem(Career.SAVE,JSON.stringify(s));},change);await p.reload();};
  // An older career, from before challenges.
  await start('delete s.contest;delete s.chase;');
  await open(p,'treasuryView');assert.match(await p.locator('#treasury').innerText(),/16,000 dn/);
  await p.locator('[data-challenge][data-stake="1000"]').first().click();let s=await saved();assert.equal(s.school.treasury,15000);assert.equal(s.offers.filter(o=>o.duel).length,3);
  assert.match(await p.locator('#treasury').innerText(),/0 of 3 matches/);
  await open(p,'eventsView');assert.match(await p.locator('#eventsView').innerText(),/Challenge/);
  await open(p,'treasuryView');await p.locator('[data-duel-week]').click();assert(await p.locator('#calendarView').isVisible());
  await open(p,'schoolView');await p.locator('#school [data-to=treasuryView]').click();assert(await p.locator('#treasuryView').isVisible());
  // A rival calls you out, from the school page.
  await start('Contest.chase(s);const h=Contest.willing(s)[0].h;s.contest.call={id:h.id,stake:1000,until:s.week+2};');
  assert.match(await p.locator('#weekStrip').innerText(),/1 choice to make/i);await p.locator('[data-week]').first().click();await p.locator('[data-call=yes]').click();s=await saved();assert.equal(s.contest.duel.theirs,true);assert.equal(s.school.treasury,15000);
  // A star with an offer from a rival.
  await start('const f=Career.roster(s)[0];s.week+=People.YEAR_WEEKS-People.weekOfYear(s.week)-2;f.contract.until=People.yearOf(s.week);for(const k in f.attrs)f.attrs[k]=88;f.skills=Object.fromEntries(Arena.treesFor(f).map(k=>[k,88]));f.bid={schoolId:Object.keys(s.schools)[0],wage:Math.round(Economy.wage(f)*1.5),week:s.week,star:true};');
  await open(p,'treasuryView');const row=p.locator('[data-star]').first();await row.click();
  const deal=p.locator('#membership details');assert(await deal.evaluate(d=>d.open),'the contract is open');
  await deal.locator('[data-bargain=bonus]').check();const id=await p.locator('#membership').getAttribute('data-fighter');assert.match(await deal.innerText(),/dn bonus/);
  await deal.locator('[data-sign]:not([disabled])').first().click();s=await saved();assert(s.school.treasury<16000);assert(!s.fighters[id].bid);
  for(const [width,height] of [[360,740],[1280,800]]){
    await p.setViewportSize({width,height});
    for(const v of ['treasuryView','homeView','schoolView']){await open(p,v);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0,v+' at '+width);}
  }
  await b.close();assert.deepEqual(errors,[]);console.log('Browser treasury passed: old save, challenge, call, bonus for a star, coming up, sizes.');
})().catch(e=>{console.error(e);process.exit(1);});
