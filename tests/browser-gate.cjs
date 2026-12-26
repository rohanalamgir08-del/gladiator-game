// Browser test for a knock at the gate as a scene: the talk, the answer, the ending, leaving halfway. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots, and KINDS to try only some visitors.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
const KINDS=(process.env.KINDS||'captive,debtor,stranger,heir,secret,diva,child').split(',');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.stack));
 let at='';const shot=name=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,'gate-'+at+'-'+name+'.png')}):null,saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Career.SAVE)));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page,2,true);const WORLD=await page.evaluate(()=>JSON.stringify(Career.fresh(2))); // One world for everybody: making one takes seconds.
 // Somebody of this kind knocks. The career is saved and opened again.
 const knock=async(kind,n)=>{
  at=kind+n;await page.evaluate(([kind,n,world])=>{for(let i=0;i<9;i++){
   const s=JSON.parse(world);s.seed+=n*7919+i*104729;s.week=20;
   if(kind==='child'){s.week=60;for(const f of Object.values(s.fighters))if(f.status==='retired')Object.assign(f.moves.at(-1),{week:1,schoolId:s.school.id});} // Everybody who has retired was theirs.
   s.school.money=9000;s.gate=Gate.start();
   if(Gate.bring(s,{full:()=>false,playing:()=>false,tidy(){},eligibility:()=>''},kind)){s.dilemmas.now={kind:s.gate.now?'gate':'gamble',week:s.week};localStorage.setItem(Career.SAVE,JSON.stringify(s));return;}
  }throw Error('nobody knocks');},[kind,n,WORLD]);
  await page.reload();const go=page.locator('[data-menu=resume]');if(await go.count())await go.click();await page.locator('#weekStrip [data-week]').click();
 };
 // What the scene waits for: a line, buttons or the last page.
 const state=()=>page.evaluate(()=>{const b=document.querySelector('.visit-box');return !b?'closed':b.querySelector('.visit-choice')?'choice':b.querySelector('.visit-ask')?'ask':b.querySelector('.visit-answers')?'button':b.querySelector('.visit-line')?'line':'';});
 const until=async(stop,limit=60)=>{let quiet=0;for(let i=0;i<limit;){const now=await state();if(stop.includes(now))return now;
  if(now==='line'){const line=page.locator('.visit-line');if(await line.locator('em').isVisible().catch(()=>true))await shot(String(i).padStart(2,'0')),i++;await line.click({timeout:1000}).catch(()=>{});}
  else if(now==='button'){await shot(String(i).padStart(2,'0'));i++;await page.locator('.visit-answers button').first().click();}
  else if(now==='closed')return now;else{assert.deepEqual(errors,[]);assert(++quiet<400,'nothing happens '+at);await page.waitForTimeout(60);}}
  throw Error('the scene never came to '+stop+' '+at);};
 const fits=async()=>{const b=await page.evaluate(()=>({wide:document.documentElement.scrollWidth-innerWidth,scene:document.querySelector('.visit-scene').clientHeight,box:document.querySelector('.visit-box').getBoundingClientRect().bottom-innerHeight}));assert(b.wide<=1&&b.scene>=190&&b.box<=1,at+' '+JSON.stringify(b));};
 for(const kind of KINDS){
  // Everything is heard, and the first answer that can be paid is given.
  await knock(kind,0);await shot('card');await page.locator('.visit-card .primary').click();
  assert.equal(await until(['ask','choice']),'ask',kind);await fits();await shot('ask');await page.locator('.visit-ask').first().click();await until(['ask']);await page.locator('.visit-answers .primary').click();
  assert.equal(await until(['choice']),'choice');await shot('choice');for(const [width,height] of [[320,640],[390,844],[1280,760]]){await page.setViewportSize({width,height});await fits();}await shot('wide');await page.setViewportSize({width:390,height:844});
  const who=await page.evaluate(()=>GateLines.script(JSON.parse(localStorage.getItem(Career.SAVE))).id);await page.locator('.visit-choice:not(:disabled)').first().click();await page.waitForTimeout(100);
  // The answer stands before the ending has been played.
  assert.equal((await saved()).fighters[who].schoolId,(await saved()).school.id,kind+' is in the school');
  if(await until(['choice','closed'])==='choice'){assert.equal(kind,'stranger');await shot('morning');await page.locator('.visit-choice').first().click();await until(['closed']);}
  assert(await page.locator('#visit').isHidden());assert.equal(await page.locator('.visit-card').count(),0);
  // Later, then straight to the question, then away with them.
  await knock(kind,1);await page.locator('.visit-card .primary').click();await page.locator('.visit-later').click();assert(await page.locator('.visit-card .knocking').isVisible());
  await page.locator('.visit-card .primary').click();await until(['button']);await page.locator('.visit-answers .primary').click();await page.locator('.visit-skip').click();await until(['button','choice']);if(await state()==='button')await page.locator('.visit-answers .primary').click();
  await until(['choice']);await shot('skipped');await page.locator('.visit-later').click();
  if(await page.locator('.visit-card .knocking').count()===0){await shot('waiting');await page.locator('.visit-card .primary').click();assert.equal(await until(['ask']),'ask');await page.locator('.visit-answers .primary').click();await until(['choice']);}else throw Error('they have been met');
  const other=await page.evaluate(()=>GateLines.script(JSON.parse(localStorage.getItem(Career.SAVE))).id);await page.locator('.visit-choice').last().click();await until(['closed']);const after=await saved();assert.notEqual(after.fighters[other]?.schoolId,after.school.id);assert(!after.gate.now);
 }
 // A stranger on trial, who may be sent on from the yard.
 if(KINDS.includes('stranger')){await knock('stranger',2);await page.locator('.visit-card .primary').click();await until(['ask']);await page.locator('.visit-answers .primary').click();await until(['choice']);await page.locator('.visit-choice').nth(1).click();await until(['choice']);assert.equal((await saved()).gate.now.step,'trial');await shot('trial');await page.locator('.visit-choice').last().click();await until(['closed']);assert(!(await saved()).gate.now);}
 // When the week turns with somebody at the gate, the scene opens by itself. During the tutorial it does not, so as not to cover the light.
 for(const taught of [true,false]){
  await page.evaluate(([world,taught])=>{const s=JSON.parse(world);s.lesson=taught?{step:6,week:s.week,seen:[]}:null;localStorage.setItem(Career.SAVE,JSON.stringify(s));},[WORLD,taught]);await page.reload();{const go=page.locator('[data-menu=resume]');if(await go.count())await go.click();}
  await page.evaluate(()=>{const turn=Career.advance;Career.advance=s=>{turn(s);s.dilemmas.now=null;s.gate=Gate.start();Gate.bring(s,{full:()=>false,playing:()=>false,tidy(){},eligibility:()=>''},'debtor');s.dilemmas.now={kind:'gate',week:s.week};};});
  await page.locator('#advance').click();
  if(!taught){await page.locator('#visit .gate').waitFor();await page.keyboard.press('Escape');}
  assert(await page.locator('.visit-card').isVisible());assert(await page.locator('#visit').isHidden());
 }
 // Without movement everything still works.
 if(KINDS.includes('heir')){await page.emulateMedia({reducedMotion:'reduce'});await knock('heir',3);await page.locator('.visit-card .primary').click();await until(['ask']);await page.locator('.visit-answers .primary').click();await until(['choice']);await page.locator('.visit-choice').first().click();await until(['closed']);}
 assert.deepEqual(errors,[]);console.log('Browser gate passed: '+KINDS.join(', ')+'.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
