// Leaving a match halfway leads back to the same match, and only one tab plays at a time. Needs a server for the two tabs.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),http=require('http'),assert=require('assert');
const C=require('../career.js'),root=path.resolve(__dirname,'..'),TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
(async()=>{
 const server=http.createServer((q,r)=>{const file=path.join(root,q.url.split('?')[0]);if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream'});r.end(fs.readFileSync(file));}).listen(0);
 const url='http://127.0.0.1:'+server.address().port+'/index.html',browser=await chromium.launch(),context=await browser.newContext({viewport:{width:390,height:844}}),errors=[];
 try{
  const s=C.fresh(5),id=C.roster(s)[0].id,o=C.bookFairest(s,id);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.evaluate(([k,t])=>localStorage.setItem(k,t),[C.SAVE,C.pack(s)]);
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),C.SAVE),visible=q=>page.locator(q).isVisible();
  const feed=()=>page.locator('#feed .say').allTextContents(),fights=async()=>(await saved()).bookings.filter(b=>b.fight);
  await page.reload();await page.locator('#hall').waitFor();assert.equal((await fights()).length,0);
  // Looking at a match is not beginning it.
  await page.evaluate(()=>document.querySelector('[data-view=calendarView],[data-part=matches]').click());
  await page.evaluate(id=>{const b=document.querySelector('[data-play="'+id+'"]')||document.querySelector('[data-match="'+id+'"]');b.click();},o.id);
  const yes=page.locator('#risk [data-risk=yes]');if(await yes.isVisible())await yes.click();
  await page.locator('#corner').waitFor();assert.equal((await fights()).length,0);
  await page.locator('#corner').getByRole('button',{name:'Enter the arena'}).click();
  const [begun]=await fights();assert.equal(begun.id,o.id);assert.equal(begun.fight.round,1);
  assert.throws(()=>C.cancel(C.open(JSON.stringify(begun&&{...JSON.parse(C.pack(s)),bookings:[begun]})),o.id),/begun/);
  // Loading the page again: back in the arena, and the same result every time.
  const finish=async()=>{await page.locator('#skip').click();for(let i=0;i<5&&!await visible('#result');i++){await page.waitForTimeout(100);if(await visible('#corner'))await page.locator('#skip').click();}await page.locator('#result').waitFor();return (await saved()).history[0];};
  await page.reload();await page.locator('#arena').waitFor();assert((await feed()).some(x=>x.includes('You left during this match')));
  const before=await page.evaluate(k=>localStorage.getItem(k),C.SAVE),first=await finish();
  await page.evaluate(([k,t])=>localStorage.setItem(k,t),[C.SAVE,before]);await page.reload();await page.locator('#arena').waitFor();
  assert.deepEqual(await finish(),first);assert.equal((await fights()).length,0);
  await page.reload();await page.locator('#hall').waitFor(); // Over is over.
  // A second tab takes the career along, and the first one says so and stops saving.
  const two=await context.newPage();two.on('pageerror',e=>errors.push(e.message));await two.goto(url);
  assert(!await visible('#elsewhere'));await two.locator('[data-menu=resume]').click();await two.locator('#hall').waitFor();
  await page.locator('#elsewhere').waitFor();
  const text=await two.evaluate(k=>localStorage.getItem(k),C.SAVE);
  await page.evaluate(()=>document.getElementById('advance').click());assert.equal(await two.evaluate(k=>localStorage.getItem(k),C.SAVE),text);
  await page.keyboard.press('Escape');assert(await visible('#elsewhere'));
  await page.getByRole('button',{name:'Play here instead'}).click();await page.locator('#hall').waitFor();assert(!await visible('#elsewhere'));
  await two.locator('#elsewhere').waitFor();if(process.env.SHOT)await two.screenshot({path:process.env.SHOT});
  assert.deepEqual(errors,[]);console.log('ok');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
