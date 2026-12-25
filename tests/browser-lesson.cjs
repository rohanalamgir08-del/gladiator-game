// The tutorial from a new career to the next week, by pressing only what it lights up, and once by only pressing Next. Same requirements as browser-smoke.cjs.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
 await page.locator('[data-menu=fresh]').click();await page.locator('.tile').nth(5).click({timeout:60000});assert(await page.locator('#lesson').isHidden());await page.locator('[data-begin]').first().click();await page.locator('#lesson').waitFor();
 const lesson=()=>page.evaluate(()=>{const l=document.querySelector('#lesson'),x=document.querySelector('.lit'),r=x?.getBoundingClientRect(),q=l.getBoundingClientRect();
  return {text:l.hidden?'':l.textContent,lit:!!x,clear:!r||l.hidden||r.top>=0&&r.bottom<=innerHeight&&(r.bottom<=q.top||r.top>=q.bottom),wide:document.documentElement.scrollWidth<=innerWidth+1};});
 // Follows the light until the last message. Returns the steps in the order they came.
 const follow=async next=>{
  const steps=[];
  for(let i=0;i<60;i++){
   await page.waitForTimeout(350);const x=await lesson(),n=x.text.match(/Step (\d)/)?.[1];if(n&&steps.at(-1)!==n)steps.push(n);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'l'+page.viewportSize().width+'-'+String(i).padStart(2,'0')+'.png')});
   assert(x.wide,'too wide: '+x.text);if(n!=='3'||/break/.test(x.text))assert(x.clear,'the light is covered: '+x.text);
   if(/That is a week/.test(x.text))return steps;
   if(next&&x.text){await page.locator('[data-lesson=next]').click();continue;}
   if(/Condition is|Stamina is|Momentum shows/.test(x.text)||!x.text){const end=page.locator('#skip');if(await end.isEnabled())await end.click();continue;} // After the end the game goes on by itself.
      if(/What they earned/.test(x.text)){await page.locator('[data-card-home]').click();continue;}
   assert(x.lit,'nothing lit: '+x.text);await page.locator('.lit').first().click();
  }
  throw Error('The tutorial never ended.');
 };
 assert.deepEqual(await follow(),['1','2','3','4','5','6']);
 await page.locator('[data-lesson=over]').click();assert(await page.locator('#lesson').isHidden());assert.equal(await page.locator('.lit').count(),0);
 await page.reload();await page.locator('#hall').waitFor();await page.waitForTimeout(400);assert(await page.locator('#lesson').isHidden());
 // The list of fighters says how good each one is and what they have to spend.
 assert.equal(await page.locator('#roster .fighter-card').count(),await page.locator('#roster .stars .star-bar').count());assert.match(await page.locator('#roster .stars').first().textContent(),/[\d,]+ XP$/);assert.match(await page.locator('#roster .class-label').first().textContent(),/Age \d\d$/);
 // Again from the Guide, on a small phone and on a wide screen, and skipped.
 for(const [width,height] of [[320,568],[1280,800]]){
  await page.setViewportSize({width,height});if(await page.locator('#homeClose').isVisible())await page.locator('#homeClose').click();
  await page.locator('.hud .help').click();await page.locator('[data-guide-lesson]').click();assert.equal((await follow(width===1280)).at(-1),'6');await page.locator('[data-lesson=over]').click();
 }
 await page.locator('.hud .help').click();await page.locator('[data-guide-lesson]').click();await page.locator('#lesson').waitFor();await page.locator('[data-lesson=over]').click();assert(await page.locator('#lesson').isHidden());
 // A tip comes once.
 await page.evaluate(()=>{const s=Career.load(localStorage);s.lesson.week=s.week-5;s.lesson.seen=['title','call','contract','cup','tour'];for(const f of Career.roster(s))f.morale=20;localStorage.setItem(Career.SAVE,Career.pack(s));});await page.reload();
 await page.locator('#lesson [data-lesson=unhappy]').click();await page.waitForTimeout(400);assert(await page.locator('#lesson').isHidden());
 assert.deepEqual(errors,[]);console.log('Browser lesson passed: six steps, three sizes, again from the Guide, skip, tips, only Next.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
