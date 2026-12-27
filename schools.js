/* The character of a school: who it looks for, what it wants, how rich and how loved it is, and which
   schools it cannot stand. world.js asks here whenever a rival signs, keeps or meets somebody, so what a
   page says about a school is also what drives it. The player's school has a purse, supporters and
   grudges as well, but decides for itself.

   Fields of a school besides those in world.js:
     taste     key of TASTES. A tradition: it never changes. None for a school the player founded
     wealth    1 to 5; how much it pays in wages, and what a new head of the school takes over
     fans      5 to 100, the mood of its supporters. Drifts back to the warmth of its tradition
     ambition  {key, since: year, missed: years in a row without success}. Rivals only
     foes      {school id: {heat: 1 to 4, why: [reason, fighter id]}}
     duels     {school id: [won, lost, drawn]} against other schools, this year only
   Works on a save; uses no randomness of its own (rng is passed in) and no browser. All numbers are provisional. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./world-data.js'),require('./titles.js'));
  else root.Schools=factory(root.Arena,root.People,root.Economy,root.WorldData,root.Titles);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,D,B){
  'use strict';
  const {clamp}=P;
  const RULES={
    patience:4,          // Years without success before a school gets a new head with another ambition.
    settle:.035,         // Part of the way back to its own warmth that the mood of its supporters moves each week.
    win:.02,loss:.025,   // What one match moves it, as a part of the way to 100 or to 0.
    achieved:6,missed:-2,// Supporters after a year with or without success.
    dropped:-5,          // Letting a favourite go.
    idol:30,             // Popularity that makes a favourite.
    lore:2,most:4,feud:3, // Heat of a grudge from before the records, the most any reaches, and what draws a bigger crowd.
    hunt:4,              // The same for a school after number 1, and number 1.
    pull:1.2,            // How much each step of heat adds to the chance to meet. See pull().
    lured:{weeks:16,overall:76}, // Signing somebody this good so soon after they left a school offends it.
    cheer:1.5            // Supporters won when somebody of the kind they come to see wins for the player.
  };
  const active=(s,h)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===h.id);
  const homes=s=>[s.school,...Object.values(s.schools)];
  const find=(s,id)=>id===s.school.id?s.school:Object.hasOwn(s.schools,id||'')?s.schools[id]:null;
  const isOwn=(s,h)=>h===s.school;

  /* ---- Taste: whom a school looks for ----
     name, what it does in a sentence, the kind of fighter it likes (with the words for them), how often it
     looks on the market instead of training a beginner, and what being liked is worth there. */
  const lean=(f,keys)=>keys.reduce((a,k)=>a+f.attrs[k],0)/keys.length-E.average(f);
  const STRONG=['strength','power','resilience'],CLEVER=['iq','dexterity'];
  const TASTES={
    youth:{name:'Raises its own',text:()=>'Takes beginners and gives them time. It rarely buys a finished fighter.',kind:()=>'fighters of 22 or younger',market:.2,worth:14,likes:f=>f.age<=22},
    proven:{name:'Buys proven names',text:()=>'Wants fighters who have done it before, and pays for them. Beginners wait elsewhere.',kind:()=>'veterans of 27 or older',market:.9,worth:9,likes:f=>f.age>=27&&P.bouts(f)>=25},
    loyal:{name:'Keeps to one class',text:h=>'Trains '+E.CLASSES[h.favours].name+' fighters before all others, and looks for more of them.',kind:h=>E.CLASSES[h.favours].name+' fighters',market:.65,worth:16,likes:(f,h)=>f.loadout===h.favours},
    local:{name:'Signs its neighbours',text:h=>'Wants people from '+h.region+', and keeps them for life if it can.',kind:h=>'fighters from '+h.region,market:.65,worth:18,likes:(f,h)=>f.region===h.region},
    show:{name:'Loves a show',text:()=>'Signs whoever fills the seats, whatever the record says.',kind:()=>'crowd favourites',market:.8,worth:14,likes:f=>f.popularity>=25||E.has(f,'showman')},
    outcast:{name:'Gives second chances',text:()=>'Takes in those who lost their way, and those other schools let go.',kind:()=>'fighters who lose more than they win',market:.85,worth:12,likes:f=>P.bouts(f)>=8&&f.record.loss>=f.record.win},
    strong:{name:'Wants them strong',text:()=>'Looks at the shoulders first. Strength, power and resilience count for more than craft.',kind:()=>'powerful fighters',market:.65,worth:14,likes:f=>lean(f,STRONG)>=3},
    clever:{name:'Wants them clever',text:()=>'Looks for a sharp eye and a quick hand, and leaves brute force to others.',kind:()=>'technical fighters',market:.65,worth:14,likes:f=>lean(f,CLEVER)>=3}
  };
  const taste=h=>TASTES[h.taste]||null;
  const likes=(h,f)=>!!taste(h)?.likes(f,h);
  // What a beginner at this school tends to be like, for World.newcomer.
  const bent=h=>({loyal:{loadout:h.favours},strong:{up:STRONG},clever:{up:CLEVER}}[h.taste]||{});

  // Extra coaching, in levels of a school, for beginners where they are what a school lives for.
  const care=(h,f)=>h?.taste==='youth'&&f.age<=23?3:0;

  /* ---- Purse and public ---- */
  const PURSES=['Poor','Modest','Comfortable','Wealthy','Rich'],LIMITS=[110,114,117,120,120];
  // What each purse leaves in the treasury when the player takes over, and the purse, 1 to 5, that a treasury is worth.
  const CHESTS=[100,350,1000,1800,2800];
  const wealthOf=n=>{const i=CHESTS.findIndex(x=>x>=n);return i===0?1:i<0?5:i+(n-CHESTS[i-1])/(CHESTS[i]-CHESTS[i-1]);};
  const purse=h=>PURSES[(h.wealth||3)-1];
  // The most a rival pays in weekly wages. Close together, so that a poor school can keep a good fighter.
  /* ---- The chase ----
     At the start of a year the leading school gets followers: the next best rivals. They spend to the full wage
     limit, which rises with their stars like the player's, look for new people more often and want the best, and go after the leader's stars and matches.
     Whoever leads is chased, the player or not. s.chase: {year, leader: school id, ids: the schools after it} */
  const CHASE={schools:3};
  function chase(s){
    const list=[s.school,...Object.values(s.schools)].sort((a,b)=>b.reputation-a.reputation),leader=list[0],ids=list.slice(1).filter(h=>h!==s.school).slice(0,CHASE.schools).map(h=>h.id);
    const was=s.chase?.leader;s.chase={year:P.yearOf(s.week),leader:leader.id,ids};
    const names=ids.map(id=>s.schools[id].name),all=names.slice(0,-1).join(', ')+' and '+names[names.length-1];
    if(leader===s.school)return [(was===leader.id?'You are still number 1 in reputation. ':'You are number 1 in reputation. ')+all+' are coming after you: they will spend, and make offers to your best fighters.'];
    return was===leader.id?[]:[leader.name+' is number 1 in reputation now. '+all+' are after it.'];
  }
  const hunted=s=>s.chase?.leader===s.school.id;
  const chasers=s=>(s.chase?.ids||[]).map(id=>s.schools[id]).filter(Boolean);
  const chasing=(s,h)=>!!h&&!!s.chase?.ids.includes(h.id);
  const limit=(s,h)=>isOwn(s,h)?M.limit(s):chasing(s,h)?M.limitFor(h.stars):LIMITS[(h.wealth||3)-1];
  const PUBLIC=[[72,'Loved'],[58,'Liked'],[42,'Respected'],[30,'Disliked'],[0,'Hated']];
  const standing=h=>PUBLIC.find(([from])=>h.fans>=from)[1];
  const warmth=h=>D.CHARACTER[h.id]?.warmth??50;

  /* ---- Ambition: what a rival wants from the coming years ----
     text says what it does about it, goal how the school judges a year, now where it stands. */
  const holders=(s,h)=>B.KEYS.filter(k=>s.titles[k].holder&&s.fighters[s.titles[k].holder].schoolId===h.id).length;
  const COMING=72,risen=(s,h)=>active(s,h).filter(f=>f.age<=23&&E.overall(f)>=COMING).length;
  const COSTLY=15; // A high weekly wage.
  const count=(n,word)=>n+' '+word+(n===1?'':'s');
  const foe=(s,h)=>{const [id]=Object.entries(h.foes||{}).filter(([id])=>find(s,id)).sort((a,b)=>b[1].heat-a[1].heat)[0]||[];return id?find(s,id):null;};
  const duel=(h,id)=>h.duels?.[id]||[0,0,0];
  const AMBITIONS={
    titles:{name:'Championships',text:()=>'Buys and keeps the best it can afford, and spends what it has.',goal:()=>'hold a championship when the year ends',done:(s,h)=>holders(s,h)>0,now:(s,h)=>holders(s,h)?'Holds '+count(holders(s,h),'title'):'Holds no title'},
    profit:{name:'A full chest',text:()=>'Lets expensive fighters go, however good they are, until there is money to spend.',goal:()=>'be a wealthy school again',done:(s,h)=>h.wealth>=4,now:(s,h)=>'Its purse is '+purse(h).toLowerCase()},
    future:{name:'The next generation',text:()=>'Makes room for the young, and says goodbye early.',goal:()=>'have a fighter of 23 or younger at '+COMING+' overall',done:(s,h)=>risen(s,h)>0,now:(s,h)=>risen(s,h)?'Has '+count(risen(s,h),'such fighter'):'Has none yet'},
    revenge:{name:'Revenge',text:(s,h)=>'Seeks out '+(foe(s,h)?.name||'its enemies')+' and signs whoever leaves there.',goal:(s,h)=>'beat '+(foe(s,h)?.name||'its enemies')+' more often than it loses to them',done:(s,h)=>{const x=foe(s,h),[w,l]=duel(h,x?.id);return w>l;},now:(s,h)=>{const [w,l,d]=duel(h,foe(s,h)?.id);return w+l+d?'Won '+w+', lost '+l+' this year':'They have not met this year';}}
  };
  const ambition=h=>AMBITIONS[h.ambition?.key]||null;
  // Which ambitions suit a tradition, as weights.
  const SUITS={youth:{future:4},proven:{titles:3},loyal:{titles:2,revenge:1},local:{future:1,revenge:1},show:{titles:2,profit:1},outcast:{profit:1,revenge:2},strong:{revenge:2,titles:1},clever:{future:2,profit:2}};
  function newAmbition(s,h,year,rng){
    const weights=Object.fromEntries(Object.keys(AMBITIONS).filter(k=>k!==h.ambition?.key&&(k!=='revenge'||foe(s,h))&&(k!=='profit'||h.wealth<=3)).map(k=>[k,1+(SUITS[h.taste]?.[k]||0)+(k==='profit'&&h.wealth<=2?3:0)]));
    h.ambition={key:P.pick(weights,rng),since:year,missed:0};
  }

  /* ---- Choices ---- */
  // How good a free agent looks to a school. luck is a small random number.
  function score(s,h,f,luck=0){
    const want=h.ambition?.key,last=f.moves[f.moves.length-1],enemy=want==='revenge'&&foe(s,h);
    return E.overall(f)*(want==='titles'||chasing(s,h)?1.4:1)+Math.max(0,24-f.age)*(want==='future'?5:3)-(h.taste==='proven'?0:Math.max(0,f.age-29)*(want==='future'?5:2))+
      (f.region===h.region?3:0)+(likes(h,f)?taste(h).worth:0)-(want==='profit'?Math.max(0,M.wage(f)-COSTLY*.6)*3:0)+(enemy&&last?.type==='left'&&last.schoolId===enemy.id?14:0)+luck;
  }
  // Whether the wage of a free agent fits, and they would come. all is the roster already there; pass it to ask about many.
  function canSign(s,h,f,all=active(s,h)){
    return !M.refusal(f,h)&&all.length<h.size&&M.wage(f)+all.reduce((a,x)=>a+(x.contract?.wage||0),0)<=limit(s,h);
  }
  // Schools that would take this free agent today, the keenest first.
  function suitors(s,f){
    if(f.schoolId||f.status!=='active'||f.retireWeek!==null)return [];
    return Object.values(s.schools).filter(h=>canSign(s,h,f)).sort((a,b)=>score(s,b,f)-score(s,a,f));
  }
  /* The chance that a school offers a new contract to a fighter of its own, and why it might not:
     {chance, why}. why is a key of PARTINGS. */
  const PARTINGS={money:'too expensive for a school that counts its coins',age:'past the age this school believes in',place:'no longer the kind of fighter it looks for',limit:'too expensive for its purse',own:'by their own choice',bought:'bought out of their contract',scandal:'accused of selling a match',temper:'impossible to live with'};
  function keeps(s,h,f){
    const want=h.ambition?.key,wage=M.wage(f),marks=[];let chance=f.age>=32?.55:.85;
    const mark=(n,why)=>{chance+=n;if(n<0)marks.push([n,why]);};
    if(M.wages(s,h.id)-f.contract.wage+wage>limit(s,h))return {chance:0,why:'limit'};
    if(likes(h,f))mark(h.taste==='proven'?.2:.12);else if(['loyal','local','strong','clever'].includes(h.taste))mark(-.12,'place');
    if(h.taste==='youth'&&f.age>=28)mark(-.2,'age');
    if(want==='titles'&&E.overall(f)>=78)mark(.12);
    if(want==='future')mark(f.age<=24?.1:f.age>=29?-.3:0,'age');
    if(want==='profit'&&wage>=COSTLY)mark(-.45,'money');
    if(f.hiddenTraits.includes('loyal'))mark(.1);
    if(f.hiddenTraits.includes('ambitious')&&M.refusal(f,h))mark(-.4,'own');
    if(h.fans<30)mark(-.08,'own'); // Nobody enjoys being booed at home.
    return {chance:clamp(chance,.03,.98),why:marks.sort((a,b)=>a[0]-b[0])[0]?.[1]||'own'};
  }

  /* ---- Grudges between schools ---- */
  const HEAT=['','Old score','Rivals','Bitter rivals','Sworn enemies'];
  const heat=(s,a,b)=>a&&b&&a!==b?Math.max(a.foes?.[b.id]?.heat||0,b.foes?.[a.id]?.heat||0):0;
  const REASONS={
    lore:()=>'It goes back to before the records.',
    title:(x,hurt)=>x.name+' won a championship from '+hurt.name+'.',
    cup:(x,hurt,other)=>other.name+' beat '+hurt.name+' in the final of the Schools Cup.',
    seat:(x,hurt,other)=>other.name+' got the last place in the Schools Cup that '+hurt.name+' wanted.',
    bought:(x,hurt,other)=>other.name+' bought '+x.name+' out of a contract with '+hurt.name+'.',
    // Challenges between schools were taken out of the game; the grudges they caused remain.
    duel:(x,hurt,other)=>other.name+' beat '+hurt.name+' in a challenge.',
    lured:(x,hurt,other)=>other.name+' signed '+x.name+' away from '+hurt.name+'.'
  };
  // The heat of bad blood that fills seats when these two schools meet, or 0.
  const feud=(s,a,b)=>{const n=heat(s,a,b);return n>=RULES.feud?n:0;};
  const reason=(s,x,hurt,other)=>REASONS[x.why[0]]?.(s.fighters[x.why[1]]||{name:'Somebody'},hurt,other)||'';
  // h is offended by other. Returns the new heat if this made it bitter, otherwise 0.
  function offend(h,other,why,id=null){
    if(!h||!other||h===other)return 0;
    const x=(h.foes??={})[other.id]??={heat:0,why:[why,id]},was=x.heat;
    x.heat=Math.min(RULES.most,was+1);x.why=[why,id];return was<3&&x.heat>=3?x.heat:0;
  }
  // A place in the Cup that went to somebody else hurts at once, and does not heal in the year after.
  function wound(h,other,year){
    if(!h||!other||h===other)return;
    const x=(h.foes??={})[other.id]??={heat:0,why:[]};x.heat=Math.min(RULES.most,Math.max(RULES.feud,x.heat+1));x.why=['seat',null];x.fresh=year;
  }
  // Every grudge a school has or is the object of, hottest first: {h, heat, why}.
  function grudges(s,h){
    return homes(s).filter(o=>o!==h).map(o=>{const mine=h.foes?.[o.id],theirs=o.foes?.[h.id],x=(mine?.heat||0)>=(theirs?.heat||0)?mine:theirs;return {h:o,heat:x?.heat||0,why:!x?'':x===mine?reason(s,x,h,o):reason(s,x,o,h)};}).filter(x=>x.heat).sort((a,b)=>b.heat-a.heat);
  }
  // Points for a pairing: how much two schools want to meet, 0 to about 6.
  function pull(s,a,b){
    const n=heat(s,a,b),hunt=a&&b&&s.chase&&(chasing(s,a)&&s.chase.leader===b.id||chasing(s,b)&&s.chase.leader===a.id)?RULES.hunt:0;if(!n)return hunt;
    const after=(x,y)=>x.ambition?.key==='revenge'&&foe(s,x)===y;
    return n*RULES.pull+(after(a,b)||after(b,a)?1.5:0)+hunt;
  }

  /* ---- What happens to a school ---- */
  // After a match between fighters of two schools. lost is true if the loser gave up a championship with it.
  function met(s,a,b,winner,people,lost){
    const lines=[];
    if(a&&b&&a!==b)for(const [h,o,me] of [[a,b,0],[b,a,1]]){const x=(h.duels??={})[o.id]??=[0,0,0];x[winner===null?2:winner===me?0:1]++;}
    if(winner!==null)[a,b].forEach((h,i)=>{if(h&&!isOwn(s,h))h.fans=clamp(h.fans+(i===winner?(100-h.fans)*RULES.win:-h.fans*RULES.loss),5,100);});
    if(lost&&a&&b&&offend([a,b][1-winner],[a,b][winner],'title',people[winner].id))lines.push([a,b][1-winner].name+' and '+[a,b][winner].name+' are now bitter rivals.');
    return lines;
  }
  // Somebody has signed for h. Only a school that wanted to keep them minds. Returns lines of news.
  function signed(s,h,f){
    const last=f.moves.filter(m=>m.type!=='joined').pop(),old=last?.type==='left'?find(s,last.schoolId):null;
    if(!old||old===h||isOwn(s,old)||!['own','money','limit'].includes(last.why)||last.week<s.week-RULES.lured.weeks||E.overall(f)<RULES.lured.overall)return [];
    return offend(old,h,'lured',f.id)?[old.name+' will not forgive '+h.name+' for signing '+f.name+'.']:[];
  }
  // Supporters gained when a fighter wins for the player.
  const cheer=(h,f)=>likes(h,f)?RULES.cheer:0;
  // How much of the good will that a win earns the player really stays: a disliked name wins people over slowly.
  const thaw=h=>clamp(warmth(h)/50,.4,1);
  // A rival lets somebody go.
  function dropped(h,f){if(f.popularity>=RULES.idol)h.fans=clamp(h.fans+RULES.dropped,5,100);}
  function week(s){for(const h of Object.values(s.schools))h.fans=clamp(h.fans+(warmth(h)-h.fans)*RULES.settle,5,100);}
  // At the end of a year, before its results are cleared. rank is a function. Returns lines of news.
  function year(s,y,rank,rng){
    const lines=[];
    for(const h of Object.values(s.schools)){
      const a=ambition(h),done=a.done(s,h);
      h.fans=clamp(h.fans+(done?RULES.achieved:RULES.missed),5,100);h.ambition.missed=done?0:h.ambition.missed+1;h.ambition.last=done;
      // Money follows success, supporters and thrift, and leaks away in the hunt for titles.
      if(rng()<.35)h.wealth=clamp(h.wealth+(rng()<clamp(.45+(8.5-rank(h)/M.size(s))*.03+(h.fans-50)*.005+(h.ambition.key==='profit'?.25:h.ambition.key==='titles'?-.15:0)-(h.wealth-3)*.14,.05,.95)?1:-1),1,5);
      // A full chest is there to be spent; and a school that keeps failing looks for somebody new.
      const full=done&&h.ambition.key==='profit',failed=h.ambition.missed>=RULES.patience;
      if(full||failed){newAmbition(s,h,y+1,rng);lines.push(h.name+(full?' has filled its chest, and now wants ':' has a new head, who wants ')+{titles:'championships',profit:'a full chest',future:'a new generation',revenge:'revenge on '+foe(s,h)?.name}[h.ambition.key]+'.');}
    }
    for(const h of homes(s)){
      h.duels={};
      for(const [id,x] of Object.entries(h.foes||{})){
        const old=D.CHARACTER[h.id]&&D.SCHOOLS.find(k=>k.id===h.id)?.foe===id?RULES.lore:0;
        if(x.fresh===y)continue;delete x.fresh;
        if(x.heat>old&&rng()<.5)x.heat--;if(x.heat<=0)delete h.foes[id];
      }
    }
    return lines;
  }
  /* Gives a school whatever it lacks: a new world, or one from before schools had a character. Uses its
     place among the others, so an old save keeps its rich and poor. */
  function settle(s,h,rng){
    const lore=D.SCHOOLS.find(x=>x.id===h.id),known=D.CHARACTER[h.id];
    if(h.taste===undefined)h.taste=known?.taste||(isOwn(s,h)?null:Object.keys(TASTES)[Math.floor(rng()*Object.keys(TASTES).length)]);
    if(h.taste==='loyal')h.favours??=Object.keys(E.CLASSES)[Math.floor(rng()*Object.keys(E.CLASSES).length)];
    const others=Object.values(s.schools),below=others.filter(o=>o.reputation<h.reputation).length,level=others.filter(o=>o.reputation===h.reputation).length;
    h.wealth??=clamp(Math.round(1.4+(below+level/2)/others.length*3.2+(rng()-.5)*2),1,5);h.fans??=warmth(h);h.duels??={};
    h.foes??=lore&&find(s,lore.foe)?{[lore.foe]:{heat:RULES.lore,why:['lore',null]}}:{};
    if(!isOwn(s,h)&&!h.ambition)newAmbition(s,h,P.yearOf(s.week),rng);
  }
  return {CHESTS,wealthOf,RULES,TASTES,AMBITIONS,PURSES,PARTINGS,HEAT,feud,find,taste,likes,bent,care,purse,CHASE,chase,hunted,chasers,chasing,limit,standing,warmth,ambition,foe,duel,score,canSign,suitors,keeps,heat,grudges,offend,wound,pull,met,signed,cheer,thaw,dropped,week,year,settle};
});
