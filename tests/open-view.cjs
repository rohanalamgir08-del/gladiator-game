// Opens a page of the game the way a player does: the main part first, then the page inside it.
const PART={homeView:'school',schoolView:'school',courtView:'school',careersView:'school',rosterView:'fighters',trainingView:'fighters',mapView:'matches',cupView:'matches',calendarView:'matches',eventsView:'matches',championsView:'matches',titlesView:'matches',toursView:'matches',marketView:'market',ranksView:'ranks',worldView:'world'};
module.exports=async(page,view)=>{
  await page.locator('[data-part='+PART[view]+']').click();
  const inside=page.locator('#subnav [data-view='+view+']');if(await inside.count())await inside.click();
  // Titles, tournaments and the Schools Cup are under Big events.
  else if(['titlesView','toursView','cupView'].includes(view)){await page.locator('#subnav [data-view=eventsView]').click();await page.locator('.event-pages [data-to='+view+']').click();}
  // The matches of this week are folded, with their buttons inside.
  if(view==='calendarView')await page.evaluate(()=>document.querySelectorAll('.card-row details').forEach(d=>d.open=true));
};
// Looks into one event on the map, whichever region it is in, and optionally books a fighter for it.
const event=async(page,id)=>{
  await module.exports(page,'mapView');const row=page.locator('[data-event="'+id+'"]');
  const all=page.locator('#mapPanel [data-region=""]');if(await all.count())await all.click();
  if(await row.getAttribute('aria-expanded')!=='true')await row.click();
};
module.exports.event=event;
module.exports.enter=async(page,id,fighter)=>{await event(page,id);await page.locator('[data-book="'+id+'"][data-with="'+fighter+'"]').click();};
// Goes through the steps that close a year, letting everybody leave whose contract ends.
module.exports.closeYear=async page=>{while(await page.locator('#feastView').isVisible())await page.locator('[data-feast=next]').click();};
// Whoever knocks at the gate opens a scene of their own when the week turns. A test about something else answers later.
const polite=new WeakSet();
module.exports.later=async page=>{if(!polite.has(page)){polite.add(page);await page.addLocatorHandler(page.locator('#visit[open] .visit-later'),b=>b.click());}};
// A new career at the School of the Ember, without going through the start screen.
module.exports.begin=async(page,seed=1,visitors=false)=>{if(!visitors)await module.exports.later(page);await page.evaluate(seed=>localStorage.setItem(Career.SAVE,JSON.stringify(Career.fresh(seed))),seed);await page.reload();const go=page.locator('[data-menu=resume]');if(await go.count())await go.click();};
