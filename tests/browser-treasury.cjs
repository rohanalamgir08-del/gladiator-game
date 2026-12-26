// Optional browser smoke of the treasury on the Money page: a star kept over the wage limit, an old save, phone and desktop sizes.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict'),open=require('./open-view.cjs');
(async()=>{
  const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844}}),errors=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(Career.SAVE)));
  const start=async change=>{await p.evaluate(change=>{const s=Career.fresh(1);s.school.treasury=16000;s.school.money=5000;s.school.reputation=60;new Function('s',change)(s);localStorage.setItem(Career.SAVE,JSON.stringify(s));},change);await p.reload();};
  // An older career, from before the chase.
  await start('delete s.chase;');await open(p,'schoolView');assert.match(await p.locator('#school').innerText(),/16,000 dn/);
  assert.equal(await p.locator('#subnav [data-view=treasuryView]').count(),0);assert.equal(await p.locator('[data-star]').count(),0);await p.locator('[data-fold=school-chase] summary').click();assert.match(await p.locator('[data-fold=school-chase]').innerText(),/Nobody has picked/);
  // One with a challenge booked, from when schools could still challenge each other: the stake comes back.
  await start('s.contest={duel:{week:s.week+2,id:Object.keys(s.schools)[0],stake:1000,theirs:false},call:null,last:s.week,met:{},held:[]};');
  await open(p,'schoolView');assert.match(await p.locator('#school').innerText(),/17,000 dn/);let s;
  // A star with an offer from a rival.
  await start('s.school.stars=s.school.now=1;const [f,g,...rest]=Career.roster(s);f.signed=[80,90,80];for(const x of rest)x.contract={wage:1,until:9};s.week+=People.YEAR_WEEKS-People.weekOfYear(s.week)-2;f.contract.until=People.yearOf(s.week);for(const k in f.attrs)f.attrs[k]=94;f.skills=Object.fromEntries(Arena.treesFor(f).map(k=>[k,94]));f.bid={schoolId:Object.keys(s.schools)[0],wage:Math.round(Economy.wage(f)*1.5),week:s.week,star:true};g.contract={wage:Math.max(2,135-rest.length-f.bid.wage),until:9};');
  await open(p,'homeView');await p.locator('[data-week]').first().click();await p.locator('.tasks [data-to=schoolView]').click();const row=p.locator('[data-star]').first();await row.click();
  assert.match(await p.locator('#fighterBack').innerText(),/Money/);const deal=p.locator('#membership details');assert(await deal.evaluate(d=>d.open),'the contract is open');
  assert.equal(await p.locator('[data-bargain=bonus]').count(),0);await deal.locator('[data-bargain=extra]').check();const id=await p.locator('#membership').getAttribute('data-fighter');assert.match(await deal.innerText(),/Over the limit/);
  await deal.locator('[data-sign]:not([disabled])').first().click();assert.match(await p.locator('.deal-terms').innerText(),/Fee for going over/i);await p.locator('[data-deal=yes]').click();await p.locator('[data-deal=done]').click();s=await saved();assert(!s.fighters[id].bid);
  await open(p,'schoolView');assert.match(await p.locator('.over-limit').innerText(),/over the wage limit/);
  // Everybody on the wage bill, the most expensive first, in the bar and in the list.
  const pays=Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===s.school.id).map(f=>f.contract.wage).sort((a,b)=>b-a);
  assert.equal(await p.locator('.meter.bill i').count(),pays.length);assert.deepEqual(await p.locator('#school .contract-heads~[data-profile] .row-side:nth-of-type(3) strong').allInnerTexts(),pays.map(n=>n+' dn'));assert.match(await p.locator('.wage-share+small').first().innerText(),/\d+% of the wages/);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
  for(const [width,height] of [[360,740],[1280,800]]){
    await p.setViewportSize({width,height});
    for(const v of ['homeView','schoolView']){await open(p,v);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0,v+' at '+width);}
  }
  await b.close();assert.deepEqual(errors,[]);console.log('Browser treasury passed: old saves, a star over the wage limit, sizes.');
})().catch(e=>{console.error(e);process.exit(1);});
