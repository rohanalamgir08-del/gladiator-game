/* Ways to begin: what each kind of school hands the player, and the first aim it sets.
   career.js carries them out. Works on a save; uses no randomness and no browser.
   All amounts are provisional and were checked in simulated careers. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./titles.js'),require('./schools.js'),require('./history.js'),require('./circuits.js'));
  else root.Starts=factory(root.Arena,root.People,root.Economy,root.Titles,root.Schools,root.History,root.Circuits);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,B,S,H,Ring){
  'use strict';
  /* What a school hands over follows from what it is, not from its rank: the money from its purse, the
     supporters as they are, the yard from its trainers, the infirmary from its purse and the arena from its
     best days. extra is budget for the first year on top of its wages; treasury the school's own wealth,
     which later budgets come from. One entry for each step of the purse, 1 to 5. */
  const EXTRA=[250,500,900,1200,1500],TREASURY=[100,350,1000,1800,2800];
  const NEW={extra:900,treasury:150,fans:36,reputation:12}; // A school the player founds.
  const OWN={beginners:5,ages:[18,23],hands:2,wage:9,promise:78};
  // x is what History.school says about the school, or null for a new one.
  function terms(x,wages=x?x.wages:0){
    const yard=x?{training:Math.ceil(x.h.level/2),medical:x.h.wealth>=4?2:1,arena:(x.peak?.reputation||0)>=70?3:(x.peak?.reputation||0)>=50?2:1}:M.startFacilities();
    const {extra,treasury,fans,reputation}=x?{extra:EXTRA[x.h.wealth-1],treasury:TREASURY[x.h.wealth-1],fans:Math.round(x.h.fans),reputation:x.h.reputation}:NEW;
    return {budget:Math.round(wages)*P.YEAR_WEEKS+extra,treasury,fans,reputation,facilities:yard};
  }
  const opening=(home,twist)=>twist?'You take charge of '+home.name+': '+twist.toLowerCase()+'.':'You take charge of '+home.name+'.';

  /* ---- What makes a school a different job ----
     Each entry: name; when, how strongly it holds for a school (0 when it does not); text, what it means; who,
     the fighter it is about; and the first aim it sets. A school takes the strongest. Those without one
     have the plain aim of their place in the world. */
  const share=(x,test)=>x.people.length?x.people.filter(test).length/x.people.length:0;
  const gifted=x=>x.people.filter(f=>f.age<=22&&f.potential>=88).sort((a,b)=>b.potential-a.potential)[0];
  const since=(s,r)=>Math.max(r.from,s.start.week);
  const reigns=(s,test=()=>true)=>B.reigns(s,r=>r.school===s.school.id&&(r.to===null||r.to>s.start.week)&&test(r));
  const crowned=(s,test=()=>true)=>B.reigns(s,r=>r.school===s.school.id&&r.from>=s.start.week&&test(r)).length>0;
  const who=s=>s.fighters[s.start.who],stays=s=>who(s)?.schoolId===s.school.id;
  const plenty=(s,test)=>M.own(s).filter(test).length;
  const LOVED=65,CHEST=2500,YOUNG=25,HEIRS=2,READY=3,RISEN=76,REVENGE=15,HOLD=2;
  const TWISTS={
    unloved:{name:'Rich and disliked',when:(s,x)=>x.h.wealth>=4&&x.h.fans<42?5+(42-x.h.fans)/6:0,
      text:()=>'There is money for almost anybody, and the crowd cheers when they lose. Half-empty benches pay badly, every win brings back fewer people than elsewhere, and the mood keeps sinking.',
      aim:{title:'Win them over',text:()=>'End a year with the mood of your supporters at '+LOVED+' of 100 or better.',now:s=>'Mood '+Math.round(s.school.fans)+' now',done:s=>s.week>s.start.week&&P.weekOfYear(s.week)===1&&s.school.fans>=LOVED}},
    prodigy:{name:'One brilliant prospect',when:(s,x)=>gifted(x)&&x.h.wealth<=2?6+(gifted(x).potential-88)/2:0,who:gifted,
      text:(s,x)=>'The purse is thin, but '+gifted(x).name+' is '+gifted(x).age+' and could become one of the best there is. Others will notice.',
      aim:{title:'Make them a champion',text:s=>'Win any championship with '+(who(s)?.name||'your prospect')+(s.start.who&&!stays(s)?'. They have gone, so any fighter of yours will do':'')+'.',now:s=>stays(s)?who(s).name+' has '+E.overall(who(s))+' overall, '+Ring.LEVELS[Ring.reached(who(s))].name+' circuit':'No champion yet',done:s=>crowned(s,r=>!stays(s)||r.id===s.start.who)}},
    beloved:{name:'Loved and broke',when:(s,x)=>x.h.wealth<=2&&x.h.fans>=56?5+(x.h.fans-56)/6:0,
      text:()=>'The benches are full of friends and the chest is empty. Everybody will forgive a defeat, and nobody can pay for one.',
      aim:{title:'Fill the chest',text:()=>'Bring the treasury to '+CHEST.toLocaleString('en-US')+' dn while your supporters are still happy.',now:s=>'Treasury '+Math.round(s.school.treasury).toLocaleString('en-US')+' dn, mood '+Math.round(s.school.fans)+' of 100',done:s=>s.school.treasury>=CHEST&&s.school.fans>=58}},
    crown:{name:'A crown it cannot afford',when:(s,x)=>x.champions.length&&x.h.wealth<=2?6:0,who:x=>x.champions[0],
      text:(s,x)=>x.champions[0].name+' is a champion, and far richer schools can count. The money for a defense is barely there.',
      aim:{title:'Hold on to it',text:()=>'Keep one championship in the school for '+HOLD+' years without a break.',now:s=>{const n=Math.max(0,...reigns(s,r=>r.to===null).map(r=>s.week-since(s,r)));return n?'Held for '+H.plural(n,'week')+' of '+HOLD*P.YEAR_WEEKS:'No title now';},done:s=>reigns(s,r=>r.to===null).some(r=>s.week-since(s,r)>=HOLD*P.YEAR_WEEKS)}},
    oldguard:{name:'The last of the old guard',when:(s,x)=>share(x,f=>f.age>=30)>=.5?1+share(x,f=>f.age>=30)*5:0,
      text:(s,x)=>H.plural(x.people.filter(f=>f.age>=30).length,'fighter')+' of '+x.people.length+' are 30 or older. They can still win now, and they will all be gone within a few years.',
      aim:{title:'Find the next generation',text:()=>'Have '+HEIRS+' fighters of '+YOUNG+' or younger who have qualified for the Grand circuit.',now:s=>plenty(s,f=>f.age<=YOUNG&&Ring.reached(f)>=2)+' of '+HEIRS+' now',done:s=>plenty(s,f=>f.age<=YOUNG&&Ring.reached(f)>=2)>=HEIRS}},
    nursery:{name:'A house full of beginners',when:(s,x)=>share(x,f=>f.age<=22)>=.5?3+share(x,f=>f.age<=22)*4:0,
      text:(s,x)=>H.plural(x.people.filter(f=>f.age<=22).length,'fighter')+' of '+x.people.length+' are 22 or younger. Few of them can win anything yet, and nobody knows which of them will.',
      aim:{title:'Grow up together',text:()=>'Have '+READY+' fighters at '+RISEN+' overall at the same time.',now:s=>plenty(s,f=>E.overall(f)>=RISEN)+' of '+READY+' now',done:s=>plenty(s,f=>E.overall(f)>=RISEN)>=READY}},
    shadow:{name:'In the shadow of an enemy',when:(s,x)=>{const o=S.foe(s,x.h);return o&&M.schoolRank(s,o)+5<=x.rank?4+(x.rank-M.schoolRank(s,o))/6:0;},
      text:(s,x)=>S.foe(s,x.h).name+' is their oldest enemy, and stands far above them. Every defeat there is remembered for years.',
      aim:{title:'Out of the shadow',text:s=>'Beat fighters of '+(S.find(s,s.start.foe)?.name||'your enemy')+' '+REVENGE+' times.',now:s=>(s.start.beaten||0)+' of '+REVENGE,done:s=>(s.start.beaten||0)>=REVENGE}},
    pure:{name:'One class above all',when:(s,x)=>x.h.taste==='loyal'&&share(x,f=>f.loadout===x.h.favours)>=.6?4:0,
      text:(s,x)=>'Almost everybody here is a '+E.CLASSES[x.h.favours].name+'. Any opponent knows what is coming, and the supporters would not have it otherwise.',
      aim:{title:'Rule your class',text:s=>'Win the '+B.name(s.school.favours)+'.',now:()=>'Not yet',done:s=>crowned(s,r=>r.key===s.school.favours)}},
    hollow:{name:'Everything but a name',when:(s,x)=>x.h.wealth>=4&&!x.reigns.length?5:x.h.wealth>=4&&x.rank>=9?4:0,
      text:(s,x)=>'A fine yard, a full chest, and '+(x.reigns.length?'nothing lately to show for it.':'not one champion in all the years of the records.'),
      aim:{title:'Something to show for it',text:()=>'Win any of the seven championships.',now:()=>'No champion yet',done:s=>crowned(s)}}
  };
  // The strongest twist of a school: its key, or null. One whose aim is already reached is no job at all.
  function twist(s,x){
    const then={...s,school:{...x.h,treasury:TREASURY[x.h.wealth-1]},start:{week:s.week,beaten:0}};
    const best=Object.entries(TWISTS).filter(([,t])=>!t.aim.done(then)).map(([k,t])=>[k,t.when(s,x)]).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])[0];return best?best[0]:null;
  }
  /* The schools on the start screen: one at the top, one that has fallen or struggles, one from the provinces,
     and one more that is unlike the others. No two are the same kind of job if that can be helped. */
  function openings(s){
    const all=Object.values(s.schools).map(h=>{const x=H.school(s,h),t=twist(s,x);return {x,t,kind:H.kind(x),odd:t?TWISTS[t].when(s,x):0};}),out={},used=new Set();
    const pick=(key,test,score)=>{
      const best=all.filter(o=>!Object.values(out).includes(o.x)&&test(o)).sort((a,b)=>(!!b.t&&!used.has(b.t))-(!!a.t&&!used.has(a.t))||score(b)-score(a))[0];
      if(best){out[key]=best.x;if(best.t)used.add(best.t);}return best;
    };
    const low=o=>['fallen','struggling'].includes(o.kind),far=o=>o.x.h.region!=='Aurelia'&&o.x.rank>H.RULES.top*2;
    pick('powerhouse',o=>o.kind==='powerhouse',o=>o.x.h.reputation+o.odd*3);
    pick('fallen',low,o=>(o.kind==='fallen')*6+o.odd)||pick('fallen',()=>true,o=>o.x.rank);
    pick('underdog',o=>far(o)&&!low(o),o=>(o.kind==='underdog')*3+o.odd)||pick('underdog',far,o=>o.x.rank);
    pick('other',o=>o.t,o=>o.odd)||pick('other',()=>true,o=>o.odd);
    return out;
  }

  /* ---- The first aim ----
     Something to work towards. Nothing ends when it is reached or missed, except that the
     supporters of a powerhouse lose patience after every year outside the leading schools. */
  const TOP=3,IMPATIENCE=15;
  const rank=s=>M.schoolRank(s,s.school);
  const reach=(title,place)=>({title,text:'Bring the school up to number '+place+' by reputation.',now:s=>'Number '+rank(s)+' now, number '+s.start.rank+' when you began',done:s=>rank(s)<=place});
  const champion=(title,text)=>({title,text,now:()=>'No champion yet',done:s=>crowned(s)});
  const AIMS={
    ember:champion('Raise a champion','Win any of the seven championships with one of your fighters.'),
    own:{title:'Make a name',text:'Raise the reputation of your school to 40.',now:s=>'Reputation '+Math.round(s.school.reputation)+' of 40',done:s=>s.school.reputation>=40},
    fallen:reach('Bring the glory back',TOP),
    struggling:reach('Climb off the floor',5),
    underdog:champion('A champion from the provinces','Win any of the seven championships, far from the marble of the capital.'),
    steady:reach('Out of the middle',TOP),
    contender:{title:'Take the last step',text:'Be the leading school of a whole year, with the best results of all.',now:s=>'Number '+rank(s)+' by reputation',done:s=>s.years.some(y=>y.year>=P.yearOf(s.start.week)&&y.school[0]===s.school.id)},
    powerhouse:{title:'Keep the dynasty',text:'End five years among the '+TOP+' leading schools. Supporters lose patience after every year outside them.',now:s=>s.start.kept+' of 5 years · number '+rank(s)+' now',done:s=>s.start.kept>=5}
  };
  // Careers from before twists have none.
  const chosen=start=>TWISTS[start.twist]?.aim||AIMS[start.kind];
  // {title, text, now, done} for the player's career, or null in one from before there were aims.
  function aim(s){
    if(!s.start)return null;
    const a=chosen(s.start),say=typeof a.text==='function'?a.text(s):a.text;return {title:a.title,text:say,now:s.start.done?'Done in year '+P.yearOf(s.start.done):a.now(s),done:!!s.start.done};
  }
  // At the start of a week: checks the aim and returns lines for the news.
  function week(s){
    if(!s.start||s.start.done)return [];
    const lines=[];
    if(chosen(s.start)===AIMS.powerhouse&&P.weekOfYear(s.week)===1){
      if(rank(s)<=TOP)s.start.kept++;
      else{s.school.fans=P.clamp(s.school.fans-IMPATIENCE,5,100);lines.push('The year ends with '+s.school.name+' at number '+rank(s)+'. The supporters expected better.');}
    }
    const a=chosen(s.start);if(a.done(s)){s.start.done=s.week;lines.push('You have done what you set out to do: '+a.title.toLowerCase()+'.');}
    return lines;
  }
  return {OWN,NEW,AIMS,TWISTS,twist,openings,terms,opening,aim,week};
});
