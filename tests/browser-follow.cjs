// Browser test for fighters followed outside the school: the list, the button, the news, the wall and a match against one. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs'),C=require('../career'),W=require('../world'),F=require('../follow');
// Cassian was let go last week, signed elsewhere, and meets the player this week. A stranger has just won the grand title.
const s=C.fresh(3);C.release(s,'cassian');const old=s.fighters.cassian;old.keeps=[[1,'broken',null]];s.week=2;W.sign(s,old,Object.values(s.schools)[0],2);
const star=C.rivals(s).find(g=>g.schoolId&&g!==old);C.follow(s,star.id);s.follow[star.id][0]=1;s.titles.grand={...s.titles.grand,holder:star.id,since:1,defenses:0,bout:null};
const me=C.roster(s)[0],offer=s.offers.find(o=>o.week===2&&!C.eligibility(s,me.id,{...o,opponentId:old.id}));offer.opponentId=old.id;C.book(s,me.id,offer.id);
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=name=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,'f-'+name+'.png'),fullPage:true}):null,text=sel=>page.locator(sel).first().textContent(),save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5')));
 const fits=async where=>{for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow '+where);}await page.setViewportSize({width:390,height:844});};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await page.evaluate(x=>localStorage.setItem(Career.SAVE,x),C.pack(s));await page.reload();const go=page.locator('[data-menu=resume]');if(await go.count())await go.click();
 await page.locator('[data-week]').first().click();const digest=await text('#digest');assert.match(digest,/Word of those you follow/);assert(digest.includes(star.name+': Is the new Imperial Grand Champion.'),digest);assert(digest.includes('Cassian Vale: Now fights for'));await shot('week');
 await page.locator('#homeClose').click();
 // The list, with whoever comes to meet the player first.
 await openView(page,'rosterView');assert.equal(await page.locator('#rosterView #followed').count(),0);await openView(page,'worldView');await page.locator('[data-world-tab=followed]').click();const rows=page.locator('#followed [data-profile]');assert.equal(await rows.count(),2);assert.match(await rows.first().textContent(),/Cassian Vale[^]*Once yours[^]*Meets .* this week/);await fits('with the list');await shot('list');
 await rows.nth(1).click();assert.equal(await text('[data-follow]'),'✓ Following');await shot('page');await page.locator('[data-follow]').click();assert.equal(await text('[data-follow]'),'Follow');assert(!(await save()).follow[star.id]);
 await page.locator('[data-follow]').click();assert((await save()).follow[star.id]);await page.locator('#fighterBack').click();assert.equal(await rows.count(),2);
 await openView(page,'rosterView');await page.locator('#roster [data-profile]').first().click();assert.equal(await page.locator('[data-follow]').count(),0);await page.locator('#fighterBack').click();
 // The wall has a bill for the match, and what the old one remembers.
 await page.locator('[data-part=school]').click();await page.locator('#subnav [data-view=wallView]').click();assert.match(await text('.mark.bill'),/Once yours/);assert.match(await text('#wallView'),/I ran out of string/);await shot('wall');
 // So does the moment before the match, and the report has the answer.
 await openView(page,'calendarView');if(await page.locator('[data-go-to][aria-pressed=false]').count())await page.locator('[data-go-to]').first().click();await page.locator('[data-start-card]').click();
 assert.match(await text('#card .on-wall'),/I ran out of string[^]*who once was yours/);await fits('before the match');await shot('before');
 assert.deepEqual(errors,[]);console.log('Browser follow passed: news, list, button, wall, before the match, sizes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
