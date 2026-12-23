// Opens a page of the game the way a player does: the main part first, then the page inside it.
const PART={homeView:'school',schoolView:'school',rosterView:'fighters',trainingView:'fighters',calendarView:'matches',marketView:'market',worldView:'world'};
module.exports=async(page,view)=>{
  await page.locator('[data-part='+PART[view]+']').click();
  const inside=page.locator('#subnav [data-view='+view+']');if(await inside.count())await inside.click();
};
