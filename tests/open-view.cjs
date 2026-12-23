// Opens a page of the game the way a player does: the main part first, then the page inside it.
const PART={homeView:'school',schoolView:'school',rosterView:'fighters',trainingView:'fighters',mapView:'matches',calendarView:'matches',titlesView:'matches',toursView:'matches',marketView:'market',worldView:'world'};
module.exports=async(page,view)=>{
  await page.locator('[data-part='+PART[view]+']').click();
  const inside=page.locator('#subnav [data-view='+view+']');if(await inside.count())await inside.click();
};
// Looks into one event on the map, whichever region it is in, and optionally books a fighter for it.
const event=async(page,id)=>{
  await module.exports(page,'mapView');const row=page.locator('[data-event="'+id+'"]');
  const all=page.locator('#mapPanel [data-region=""]');if(await all.count())await all.click();
  if(await row.getAttribute('aria-expanded')!=='true')await row.click();
};
module.exports.event=event;
module.exports.enter=async(page,id,fighter)=>{await event(page,id);await page.locator('[data-book="'+id+'"][data-with="'+fighter+'"]').click();};
