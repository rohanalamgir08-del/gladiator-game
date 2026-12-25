// Optional browser test for the map, circuits and the schedule. Same requirements as browser-smoke.cjs.
// Set SHOTS to a folder to keep screenshots.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),openView=require('./open-view.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 const shot=async name=>{if(process.env.SHOTS){await page.waitForTimeout(250);await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});}};
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bronze-banner-career-v5'))),text=sel=>page.locator(sel).textContent();
 const stage=async change=>{await page.evaluate(code=>{const s=Career.load(localStorage);new Function('s',code)(s);localStorage.setItem(Career.SAVE,JSON.stringify(s));},change);await page.reload();};
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await openView.begin(page);
 // A full school with fighters at every level, and one of them recovering.
 await stage(`const r=Career.rivals(s)[0].id;for(const [id,wins,level] of [['cassian',30,80],['tavia',18,72],['maro',8,66]]){const f=s.fighters[id];for(const x of [f.attrs,f.skills])for(const k in x)x[k]=level;for(const t of Arena.TECHNIQUES[f.loadout])f.techniques[t.id]=2;f.record.win=wins;f.seasons=[[299,wins,0,0,70]];f.recent=[[s.week,r,'win']];f.rating=3000;}
  Circuits.review(s,undefined,true);s.fighters.vira.readyWeek=3;for(let i=0;i<2;i++){const f=Career.rivals(s).filter(f=>!f.schoolId)[0]||null;if(f){f.retireWeek=null;Career.join(s,f.id);}}`);
 await openView(page,'mapView');assert(await page.evaluate(()=>document.getElementById('land').toDataURL().length>5000));assert.equal(await page.locator('#mapSigns .sign').count(),4);await shot('map');
 for(const region of ['Vardania','Thessara','Sareth','Aurelia']){await page.locator('#mapSigns [data-region='+region+']').click();assert.match(await text('#mapPanel h2:not(.title-offer h2)'),new RegExp(region));assert.equal(await page.locator('#mapPanel [data-event]').count()>=5,true);}
 // An imperial event: one may enter, everybody else is told why not.
 const imperial=(await save()).offers.find(o=>o.circuit===3&&o.week===1).id;await openView.event(page,imperial);await page.locator('[data-event="'+imperial+'"]').evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-120));await shot('imperial');
 assert.equal(await page.locator('[data-book="'+imperial+'"][data-with=tavia]').count(),0);await page.locator('.event details summary').click();assert.match(await text('.event details'),/Tavia Soren[^]*The Colosseum events need 28 career wins \(has 18\)/);await shot('reasons');
 await page.locator('[data-book="'+imperial+'"][data-with=cassian]').click();assert.match(await text('#notice'),/Cassian Vale will fight/);
 // Following one fighter, with a warning when matches are close.
 await page.locator('[data-map=fighter]').selectOption('cassian');await page.locator('[data-map=week]').selectOption('2');const near=page.locator('#mapPanel [data-event]').first();await near.click();assert.match(await text('.event.open .entrants >> nth=0'),/Also booked in week 1/);
 await openView(page,'calendarView');assert.equal(await page.locator('.climber').count(),(await save()).fighters?await page.evaluate(()=>Career.roster(Career.load(localStorage)).length):0);await shot('schedule');
 // A fighter's opponents: the list names the week's choices, and picking one books the match.
 await page.locator('#calendar .ladder summary').click();await page.locator('#calendar [data-find=oren]').click();assert.match(await text('#picker h2'),/Who should Oren fight/);await shot('picker');await page.keyboard.press('Escape');assert(!await page.locator('#picker').isVisible());
 await page.locator('[data-fight-week="3"]').click();await page.locator('[data-pick=oren]').click();const third=page.locator('#picker [data-book]').first(),foe=await third.getAttribute('data-book');await third.click();assert.equal((await save()).bookings.find(b=>b.id===foe).fighterId,'oren');await page.locator('#calendar [data-cancel="'+foe+'"]').click();assert(!(await save()).bookings.some(b=>b.id===foe));await page.locator('[data-fight-week="1"]').click();
 await openView(page,'mapView');await page.locator('[data-map=fighter]').selectOption('oren');await page.locator('[data-map=week]').selectOption('');assert.match(await text('.climb >> nth=0'),/Oren Ash/);assert(!(await page.locator('#mapPanel .event').allInnerTexts()).some(x=>x.includes('The Colosseum')));
 for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:844});
   for(const view of ['mapView','calendarView','eventsView']){await openView(page,view);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in '+view);}
   await openView.event(page,'2-0');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow in an event');
   assert(await page.evaluate(()=>[...document.querySelectorAll('#mapSigns .sign')].every(b=>{const r=b.getBoundingClientRect(),m=document.getElementById('mapSigns').parentElement.getBoundingClientRect();return r.left>=m.left&&r.right<=m.right&&r.bottom<=m.bottom;})),width+' region names inside the map');
 }
 await shot('wide');await page.setViewportSize({width:390,height:844});
 // Play it: the arena is named, the prize is the one shown, and the result is remembered.
 const prize=await page.evaluate(id=>{const s=Career.load(localStorage),o=s.offers.find(o=>o.id===id);return Circuits.prize(o,s.fighters[o.opponentId]);},imperial);
 await openView(page,'calendarView');await page.locator('#calendar [data-sim="'+imperial+'"]').click();assert.match(await text('#matchPlace'),/^THE COLOSSEUM$/);if(/Cassian Vale wins/.test(await text('#result')))assert((await text('#result')).includes('Prize '+prize+' dn'));
 await page.locator('#back').click();assert.equal((await save()).history[0].circuit,3);
 // The summons: the letter names a match, and winning it shows in the report.
 await stage(`const f=s.fighters.lyra;f.record.win=9;f.seasons=[[299,9,0,0,70]];f.rating=3000;for(const k in f.attrs)f.attrs[k]=95;f.recent=[[1,Career.rivals(s)[0].id,'win']];while(Career.due(s).length)Career.cancel(s,Career.due(s)[0].id);Career.advance(s);const o=Career.qualifier(s,'lyra'),g=s.fighters[o.opponentId];for(const k in g.attrs)g.attrs[k]=20;`);
 await openView(page,'homeView');const closed=page.locator('#homePanel:not(.open)');if(await closed.count())await page.locator('#weekStrip [data-week]').click();assert.match(await text('#homeInfo .summons'),/Lyra[^]*against/);await shot('summons');await page.locator('#homeClose').click();
 await page.locator('#signs [data-place=road]').click();assert.equal(await page.locator('.road-stop').count(),4);await page.locator('#homePanel [data-summons-yes=lyra]').click();assert.match(await text('#notice'),/Lyra .* will fight/);assert.match(await text('#homeInfo'),/Qualifying match (next week|in \d weeks)/);await shot('road');await page.locator('#homeClose').click();
 const letter=(await save()).bookings.find(b=>b.qualifier);await stage(`while(s.week<${letter.week}){while(Career.due(s).length)Career.cancel(s,Career.due(s)[0].id);Career.advance(s);}`);
 await openView(page,'calendarView');assert.match(await text('#calendar'),/Qualifying match/);await page.locator('#calendar [data-sim="'+letter.id+'"]').click();assert.match(await text('#result'),/Qualified: Provincial/);await page.locator('#result').evaluate(e=>e.scrollIntoView());await shot('promoted');await page.locator('#back').click();
 // A career from before circuits: its matches stay on the calendar as exhibitions.
 await page.evaluate(()=>{const s=Career.fresh(5);s.offers=s.offers.filter(o=>o.id.split('-')[1]<3).map(o=>({id:o.id,week:o.week,opponentId:o.opponentId,venue:'Ember Circle'}));s.bookings=[{id:'1-1',week:1,venue:'Ember Circle',fighterId:'tavia',opponentId:s.offers[1].opponentId,status:'booked'}];for(const f of Object.values(s.fighters))delete f.circuit;localStorage.setItem(Career.SAVE,JSON.stringify(s));});
 await page.reload();await openView(page,'mapView');assert.match(await text('.due'),/Tavia Soren/);assert(await page.locator('.event .c-show').count()>0);await openView(page,'calendarView');assert.match(await text('#calendar'),/Exhibition/);await page.locator('#calendar [data-sim="1-1"]').click();await page.locator('#back').click();
 assert.deepEqual(errors,[]);
 console.log('Browser map passed: regions, events, reasons, booking, warnings, schedule, imperial match, qualifying, old save, sizes.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
