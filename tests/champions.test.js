const test=require('node:test'),assert=require('node:assert/strict'),C=require('../career'),B=require('../titles'),K=require('../cup'),V=require('../champions-view');
const s=C.fresh(4);
test('every title is on the page with its holder, and the latest winner of the Cup',()=>{
  const html=V.page(s);
  for(const k of B.KEYS){assert(html.includes(B.name(k)));const h=s.titles[k].holder;if(h)assert(html.includes('data-profile="'+h+'"'),k);}
  const [cup]=K.wins(s);assert(html.includes('data-champion-school="'+cup.school+'"'));assert.equal((html.match(/<li class="champ/g)||[]).length,B.KEYS.length*2+3);
});
test('a vacant title says so, and one of yours stands out',()=>{
  const x=structuredClone(s),me=C.roster(x)[0];x.titles.grand={...x.titles.grand,holder:null,since:null,bout:null};x.titles[me.loadout]={...x.titles[me.loadout],holder:me.id,since:x.week,defenses:0,bout:null};
  const html=V.page(x);assert.match(html,/Imperial Grand Championship<\/h4><strong>Vacant/);assert.match(html,/champ mine/);assert.match(html,/holds 1 title of/);assert.match(html,/Champion since this week/);
});
test('a career without any history has a page too',()=>{const x=structuredClone(s);x.titles=B.start();x.cup.past=[];x.tours.past=[];assert.match(V.page(x),/No winner yet/);});
test('how long a reign has lasted, in words',()=>{assert.equal(V.span(0),'since this week');assert.equal(V.span(1),'for 1 week');assert.equal(V.span(24),'for 1 year');assert.equal(V.span(51),'for 2 years and 3 weeks');});
