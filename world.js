/* The living world: generates regions, rival schools and fighters, and runs one week
   of their lives at a time. The simulated past uses exactly the same weekly step.
   All randomness comes from save.seed, so a world replays identically from its seed. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./world-data.js'),require('./economy.js'),require('./development.js'),require('./morale.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./schools.js'),require('./cup.js'),require('./interest.js'),require('./potential.js'),require('./laurels.js'),require('./life.js'),require('./vow.js'),require('./marks.js'),require('./supper.js'),require('./spirit.js'),require('./keepsakes.js'),require('./follow.js'),require('./manner.js'),require('./race.js'));
  else root.World=factory(root.Arena,root.People,root.WorldData,root.Economy,root.Development,root.Morale,root.Circuits,root.Titles,root.Tournaments,root.Schools,root.SchoolsCup,root.Interest,root.Potential,root.Laurels,root.Life,root.Vow,root.Marks,root.Supper,root.Spirit,root.Keepsakes,root.Follow,root.Manner,root.Race);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,D,M,T,Mood,Ring,Belt,Tour,House,Cup,Interest,Can,Laurels,Life,Vow,Marks,Supper,Spirit,Keep,Follow,Manner,Race){
  'use strict';
  const RULES={schoolsPerRegion:6,pastYears:30,startingFighters:3,fightersMin:7,fightersMax:9,news:60,promise:{mean:66,spread:11,least:57,most:99,begins:57,shows:.4},pairing:{rating:.1,most:20,age:1.2,record:25,luck:5},great:{at:90,wait:3,name:20,floor:4},coaching:10,fair:{rounds:3,joins:.3},playerFloor:4,chasing:.2,drive:3,toppled:2,nemesis:6,haunted:80,reputation:45,forget:.1,crown:.012,season:.3,legacy:{chance:.05,wins:40,each:2},prospects:7,arrivals:.5,hope:{schools:5,chance:.3,potential:[84,95]},tired:{condition:80,stamina:85},stranded:{overall:75,until:31,veteran:35,wait:12,ease:3,pay:.6}};
  // fair: rounds of free agency as a year begins, and how often a school with a free place makes an offer in one.
  // chasing: how often a school after number 1 looks for somebody, each week. Others: .09. drive: levels of coaching the chase is worth. toppled: how
  // much more reputation changes hands when one of them beats number 1.
  // season: how far a school's reputation moves, each year, to the one that goes with its place in Season Merit; see names.
  // forget: how much of a school's distance from the average is lost every year.  crown: how much more for each point above 55, for every school: the top is hard to keep.
  // legacy: how often a newcomer is related to a former great, the wins that make one without a title, and
  // how many relatives each can have.
  // hope: how many schools at the bottom may get a gifted newcomer each year, the chance for each, and their potential.
  // prospects: how many of the young without a school there should be, and arrivals: the chance each week that one more comes while there are
  // fewer. These and the schools of hope are for twenty schools and grow with the world; see growth in economy.js.
  // promise: how much potential newcomers have, the attributes a beginner of 19 starts with on average, and how
  // much of the potential already shows on their first day.
  // great: the best of an age. at: overall that counts as great; wait: weeks a free one is left for the player; name: how much less reputation a school needs to
  // win one over; floor: fighters a school keeps when it makes room.
  // pairing: how rivals find each other, in points where the lowest wins: per point of overall and per year
  // of age between them, taken off for a full difference in record, and luck. most: no wider gap in overall.
  // stranded: the good and not yet old without a school. After wait weeks they lower what they hope for, by ease points of
  // reputation a week, and sign for what a school has left, down to this part of their pay. They are never made to retire.
  // tired: how a fighter who has not recovered begins a tournament match.
  const {clamp}=P;
  const everyone=s=>Object.values(s.fighters);
  const actives=s=>everyone(s).filter(f=>f.status==='active');
  const isOwn=(s,f)=>f.schoolId===s.school.id;
  const school=(s,id)=>id===s.school.id?s.school:Object.hasOwn(s.schools,id||'')?s.schools[id]:null;
  const members=(s,id)=>actives(s).filter(f=>f.schoolId===id);

  /* ---- Randomness ---- */
  function random(s){
    s.seed=(s.seed+0x6D2B79F5)|0;
    let t=Math.imul(s.seed^(s.seed>>>15),1|s.seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  const roll=s=>()=>random(s);
  const between=(s,lo,hi)=>lo+Math.floor(random(s)*(hi-lo+1));
  const choose=(s,a)=>a[Math.floor(random(s)*a.length)];
  const bell=s=>(random(s)+random(s)+random(s))*2-3; // -3 to 3, mostly near 0
  function shuffle(s,a){for(let i=a.length-1;i>0;i--){const j=between(s,0,i);[a[i],a[j]]=[a[j],a[i]];}return a;}

  /* ---- News ---- */
  function news(s,text,ids=[],own=false){s.news.unshift({week:s.week,text,ids,own});s.news.length=Math.min(RULES.news,s.news.length);}

  // Lines from titles.js, tournaments.js and cup.js. own marks news of the player's school that names no fighter.
  const tell=(s,lines)=>{for(const {text,ids,own} of lines)news(s,text,ids,!!own||ids.some(id=>isOwn(s,s.fighters[id])));};

  /* ---- Making people ---- */
  /* Women are very rare, and learned to fight in arenas across the sea: they arrive older, with their moves learned and
     little left to gain. They only ever come to the open market, at the going wage, and never as a cheap beginner. Being a woman
     must tell a player nothing that scouting hides, so how good they are varies and room is how far potential can lie above it.
     chance: of each arrival on the market. overall: [up to this roll, least, most]. */
  const ABROAD={chance:.045,overall:[[.05,58,64],[.25,65,74],[.6,75,79],[.9,80,84],[1,85,88]],room:f=>f.age<=26?6:3,fame:[15,35]};
  function seasoned(s,f){
    // Independent stream: leave the normal world RNG sequence untouched.
    const rng={seed:s.seed^0x389d6fe3},luck=random(rng),[,least,most]=ABROAD.overall.find(([to])=>luck<to),target=between(rng,least,most);
    E.TECHNIQUES[f.loadout].forEach(t=>{f.techniques[t.id]=f.techniques[t.id]?3:2;});
    // Attributes and skills move together, so that the class and build keep their shape.
    const move=by=>{for(const list of [f.attrs,f.skills])for(const k in list)list[k]=clamp(list[k]+by,0,99);};
    for(let i=0;i<99&&E.overall(f)<target;i++)move(1);
    for(let i=0;i<99&&E.overall(f)>target;i++)move(-1);
    f.peak=E.overall(f);f.potential=f.born=Math.min(99,f.peak+between(rng,0,ABROAD.room(f)));
    f.popularity=Math.max(f.popularity,between(rng,...ABROAD.fame));
  }
  // Only the initial choice consumes world RNG. Collisions never change later talent rolls.
  // Walk the whole local pool before suffixing a name; kin always keep their family name.
  function newName(s,region,family){
    const used=new Set(everyone(s).map(f=>f.name)),first=region.first,last=family?[family]:region.last;
    const startFirst=between(s,0,first.length-1),startLast=family?0:between(s,0,last.length-1);
    for(let i=0;i<first.length*last.length;i++){
      const name=first[(startFirst+i)%first.length]+' '+last[(startLast+Math.floor(i/first.length))%last.length];
      if(!used.has(name))return name;
    }
    const base=first[startFirst]+' '+last[startLast];
    for(let n=2;;n++)if(!used.has(base+' '+n))return base+' '+n;
  }
  function givenNames(region,female){
    const old=region.first.filter(n=>P.femaleName(n)===female),extra=female?region.extraFemale:region.extraMale;
    return [...new Set([...old,...extra])];
  }
  // How somebody was when they first came to the player's school, to look back on.
  const arrived=f=>{f.signed??=[E.overall(f),f.potential,f.peak];};
  function sign(s,f,home,years,wage=M.wage(f)){
    for(const text of House.signed(s,home,f))news(s,text,[f.id],isOwn(s,f)||home===s.school);
    f.schoolId=home.id;f.freeSince=f.bid=null;f.waits=0;f.morale=isOwn(s,f)?Mood.START:null;f.contract={wage,until:P.yearOf(s.week)+years-1};
    f.moves.push({week:s.week,type:'joined',schoolId:home.id});if(isOwn(s,f)){arrived(f);Follow.drop(s,f.id);}
  }
  // why is a key of PARTINGS in schools.js, when it was the school that decided.
  function leave(s,f,why){if(isOwn(s,f)){missed(s,f);if(Vow.open(f))parted(s,f);Follow.add(s,f);}f.moves.push({week:s.week,type:'left',schoolId:f.schoolId,...(why?{why}:{})});f.schoolId=null;f.contract=f.bid=null;f.freeSince=s.week;f.waits=0;f.morale=f.promise=f.summons=f.path=null;f.moraleLog=[];}
  /* ---- Vows: vow.js has the rules, and here is what they do to the player's school ---- */
  const cheer=(s,n)=>{s.school.fans=clamp(s.school.fans+n,5,100);};
  // Looks at the vow of one fighter and tells what became of it. Returns the answer of Vow.check.
  function vow(s,f){
    const v=f.vow,what=Vow.check(s,f),own=isOwn(s,f);
    if(what==='lost'){
      Life.add(f,s.week,'unmet',v.id);f.vow=null;if(f.contract)delete f.contract.vow;
      if(own)news(s,f.name+' had sworn to beat '+s.fighters[v.id].name+', who has retired. That vow can never be kept.',[f.id,v.id],true);
    }
    if(what==='kept'){
      if(own){Mood.shift(s,f,'vowKept',Vow.RULES.kept);f.popularity=Math.min(100,f.popularity+Vow.RULES.fame);cheer(s,v.backed?Vow.RULES.cheerBacked:Vow.RULES.cheer);if(f.contract)delete f.contract.vow;}
      // Others are news when it was one of the player's they had sworn to beat, or somebody who once fought for the player.
      const known=v.kind==='foe'&&isOwn(s,s.fighters[v.id])||f.moves.some(m=>m.schoolId===s.school.id);
      if(own||known)news(s,f.name+' has kept a vow: to '+Vow.short(s,f)+'.',[f.id],true);
    }
    if(what==='broken'&&own)news(s,f.name+'’s vow is broken: to '+Vow.short(s,f)+'.',[f.id],true);
    return what;
  }
  // The player has got in the way of a vow. It costs more when the contract promised otherwise, and the usual wage is due again.
  function hurtVow(s,f){
    const written=f.contract?.vow;if(!Vow.open(f))return;
    Mood.shift(s,f,written?'vowBroken':'vowHurt',written?Vow.RULES.hurtWritten:Vow.RULES.hurt);
    if(written||f.vow.backed)cheer(s,Vow.RULES.booed);
    if(written){f.contract.wage=Math.round(f.contract.wage/Vow.RULES.pay);delete f.contract.vow;}
    news(s,f.name+' had sworn to '+Vow.short(s,f)+', and you got in the way.'+(written?' It was in the contract, so the usual wage of '+f.contract.wage+' dn is due again.':''),[f.id],true);
  }
  // Marks, and the names the crowd gives. The player chooses among three for their own; see dilemmas.js.
  function named(s,f,key){f.nick=key;f.popularity=Math.min(100,f.popularity+Marks.RULES.nick.popularity);}
  function mark(s,f){
    const fresh=Marks.check(s,f);
    if(!isOwn(s,f)&&Marks.famous(f))f.nick=Marks.suited(s,f);
    return fresh;
  }
  // Friends at the table feel it when somebody of the player's goes; see supper.js.
  function missed(s,f,how){
    const near=Supper.parted(s,f,how).map(x=>x.name);
    if(near.length&&how!=='retired')news(s,near.join(' and ')+(near.length>1?' have':' has')+' lost a friend: '+f.name+' is gone.',[f.id],true);
  }
  // Somebody with a vow leaves the player's school.
  function parted(s,f){
    if(f.vow.kind==='home'){
      for(const x of members(s,s.school.id))if(x!==f)Mood.shift(s,x,'vowLeft',Vow.RULES.left);
      cheer(s,Vow.RULES.leftFans);news(s,f.name+' had sworn never to leave your school. The others will remember it.',[f.id],true);
    }
    if(f.contract?.vow)cheer(s,Vow.RULES.booed);
    delete f.vow.asked;delete f.vow.backed;
  }
  const hiddenTraits=(s,suits=[])=>random(s)<.5?[random(s)<.4&&suits.length?choose(s,suits):choose(s,Object.keys(P.HIDDEN))]:[];
  // One key of {key: weight}.
  const weighted=(s,weights)=>P.pick(weights,roll(s));
  // Two natures: those that fit a background come up more often, and gifts are rare.
  const RARE={prodigy:.35,quick:.7,veteran:.5};
  function natures(s,suits){
    const weights=Object.fromEntries(Object.keys(E.TRAITS).map(k=>[k,(RARE[k]||1)*(suits.includes(k)?3:1)])),first=weighted(s,weights);
    delete weights[first];return [first,weighted(s,weights)];
  }
  /* Now and then somebody arrives whose family is known in the arena. Returns {f, relation}, or null.
     It gives them a name, a story and some early fame, and promises nothing about how good they will be. */
  const familyName=f=>f.name.split(' ')[1];
  function relative(s,region,age){
    if(random(s)>=RULES.legacy.chance)return null;
    const related={},champions=new Set(Belt.reigns(s,()=>true).map(r=>r.id));for(const f of everyone(s))if(f.kin)related[f.kin.id]=(related[f.kin.id]||0)+1;
    const options=[];
    for(const f of everyone(s)){
      if(f.status!=='retired'||f.region!==region.id||f.kin||(related[f.id]||0)>=RULES.legacy.each||f.record.win<RULES.legacy.wins&&!champions.has(f.id))continue;
      const older=f.age+P.yearOf(s.week)-P.yearOf(f.moves[f.moves.length-1].week)-age;
      const relation=older>=40&&older<=65?'grandchild':older>=18&&older<40?'child':older>=4&&older<18?'sibling':null;if(relation)options.push({f,relation});
    }
    return options.length?choose(s,options):null;
  }
  const RELATION={child:'child',grandchild:'grandchild',sibling:'younger sibling'};
  const share=(b,region)=>typeof b.share==='number'?b.share:b.share[region]??b.share.any;
  // Somebody at the start of a career. home is a school, or just {region} for somebody on the market.
  // The background decides when they start; those who start late have less time, but know more already.
  // gift is the potential of somebody known to be gifted. Without it, luck decides. given is a background of gate.js, and
  // family whose relative they are, {f, relation}: those fight like the one they come from.
  function newcomer(s,home,age,gift,given,family=null){
    const region=D.REGIONS.find(r=>r.id===home.region),favoured=[...s.regions.find(r=>r.id===home.region).classes,...(home.favours?[home.favours]:[])],bent=House.bent(home);
    let background=given||weighted(s,Object.fromEntries(Object.entries(D.BACKGROUNDS).map(([k,b])=>[k,share(b,region.id)])));
    age??=between(s,...D.BACKGROUNDS[background].ages);
    // Children of the arena grew up in it, and often take up the family trade.
    const kin=given?family:relative(s,region,age);if(kin&&!given&&age<=20)background='arenaborn';
    const past=D.BACKGROUNDS[background],loadout=family?family.f.loadout:kin&&random(s)<.5?kin.f.loadout:bent.loadout&&random(s)<.6?bent.loadout:random(s)<.4?choose(s,favoured):choose(s,Object.keys(E.CLASSES)),builds=Object.keys(E.BUILDS[loadout]),suited=bent.up?builds.filter(k=>E.BUILDS[loadout][k].up.some(x=>bent.up.includes(x))):[],build=choose(s,suited.length&&random(s)<.7?suited:builds),{up,down}=E.BUILDS[loadout][build],late=Math.max(0,age-21);
    const lean=[...E.CLASSES[loadout].lean,...region.lean,...past.up],shape=Object.keys(E.ATTRS).map(k=>lean.filter(x=>x===k).length*3+(up.includes(k)?6:down.includes(k)?-6:0));
    const {promise}=RULES,potential=gift??clamp(Math.round(promise.mean+(home.level||3)+region.promise-late*.5+bell(s)*promise.spread),promise.least,promise.most);
    const base=Math.min(potential-11,promise.begins+(Math.min(age,21)-19)*2.6+late*1.1+(home.level||3)*.6+region.ready+(potential-80)*promise.shows+bell(s)*3);
    const attrs=Object.fromEntries(Object.keys(E.ATTRS).map((k,i)=>[k,Math.round(clamp(base-1.3+shape[i]+bell(s)*3,35,90))]));
    const [primary,second]=E.TECHNIQUES[loadout],id='f-'+s.nextId++;
    const female=background==='abroad',names=female?{first:D.OVERSEAS.female,last:D.OVERSEAS.last}:{...region,first:givenNames(region,false)};
    const f=s.fighters[id]=P.normalize({id,gender:female?'female':'male',name:newName(s,names,kin&&familyName(kin.f)),loadout,build,background,kin:kin&&{id:kin.f.id,relation:kin.relation},from:choose(s,region.towns),debut:age,attrs,traits:natures(s,past.traits),
      techniques:Object.fromEntries(E.TECHNIQUES[loadout].map(t=>[t.id,t===primary||t===second?1:0])),
      age,birthWeek:between(s,1,P.YEAR_WEEKS),region:home.region,potential,popularity:between(s,1,8)+(past.traits.includes('showman')?3:0)+(kin?between(s,6,12):0),readyWeek:s.week,
      rating:M.START_RATING,hiddenTraits:hiddenTraits(s,past.hidden),freeSince:s.week,circuit:0});
    // Skills start from how good the fighter is overall, so that no build begins with a hidden lead.
    for(const k in f.skills)f.skills[k]=clamp(Math.round(E.average(f))+(E.CLASSES[loadout].skills.includes(k)?3:-3)+(past.skills.includes(k)?5+late:0),0,99);
    if(female)seasoned(s,f);
    // A rival with little room under its wage limit pays a beginner what is left.
    if(home.id)sign(s,f,home,between(s,2,3),home===s.school?M.wage(f):clamp(House.limit(s,home)-M.wages(s,home.id),1,M.wage(f)));
    if(kin&&!given)news(s,f.name+', '+RELATION[kin.relation]+' of '+kin.f.name+', enters the arena'+(home.id?' with '+school(s,home.id).name:' and is looking for a school')+'.',[f.id,kin.f.id]);
    return f;
  }

  // Special routes use an independent draw and the existing arrival slot, not an extra recruit.
  // They do not change underlying ability, potential or contract terms, except for the women from abroad; see ABROAD.
  function marketArrival(s,home,stories=true){
    // An independent draw, so that the next roll for training or talent is untouched.
    const abroad=random({seed:s.seed^0x52ab6231})<ABROAD.chance,f=newcomer(s,home,undefined,undefined,abroad?'abroad':undefined);
    if(!stories||f.kin)return f;
    const rng={seed:s.seed^0x7b9d2043,fighters:s.fighters},draw=random(rng);
    if(abroad)f.marketOrigin='foreign';
    else if(draw<.08)f.marketOrigin='trial';
    else if(draw<.14&&['volunteer','scholar'].includes(f.background))f.marketOrigin='patron';
    else if(draw<.20&&['Sareth','Thessara'].includes(f.region)){
      f.marketOrigin='foreign';
      const pool=D.OVERSEAS;
      f.name=newName(rng,{first:pool.male,last:pool.last});
    }
    if(f.marketOrigin)news(s,D.MARKET_ORIGINS[f.marketOrigin]+': '+f.name+', '+f.age+', is available to schools in '+f.region+'.',[f.id]);
    return f;
  }

  /* ---- The great ----
     Nobody decides how many there are. An age has many, few or none, as birth, training and luck will have it. */
  const isGreat=f=>E.overall(f)>=RULES.great.at,greats=s=>actives(s).filter(f=>!isOwn(s,f)&&isGreat(f));
  // A school lets others go until this wage fits, the least useful first. False if it cannot.
  function makeRoom(s,home,f,wage){
    const others=members(s,home.id).filter(x=>x!==f&&!isGreat(x)&&x.retireWeek===null).sort((a,b)=>E.overall(a)-E.overall(b)),limit=House.limit(s,home);
    let over=M.wages(s,home.id)-(f.schoolId===home.id?f.contract.wage:0)+wage-limit;const go=[];
    while(over>0){
      // One who frees enough alone, or else the best paid.
      const x=others.find(x=>x.contract.wage>=over)||others.reduce((a,b)=>!a||b.contract.wage>a.contract.wage?b:a,null);
      if(!x||members(s,home.id).length-go.length<=RULES.great.floor)return false;
      others.splice(others.indexOf(x),1);go.push(x);over-=x.contract.wage;
    }
    if(!go.length&&f.schoolId!==home.id&&members(s,home.id).length>=home.size&&others.length)go.push(others[0]);
    for(const x of go){House.dropped(home,x);leave(s,x,'limit');}
    return true;
  }
  // Great fighters do not stay without a school for long: one with a name makes room for them.
  function court(s){
    for(const f of greats(s).filter(f=>!f.schoolId&&f.retireWeek===null&&f.freeSince<=s.week-RULES.great.wait)){
      const homes=Object.values(s.schools).filter(h=>h.reputation>=M.wanted(f)-RULES.great.name&&!members(s,h.id).some(isGreat)).sort((a,b)=>House.score(s,b,f)+b.reputation/2-House.score(s,a,f)-a.reputation/2);
      for(const h of homes)if(makeRoom(s,h,f,M.wage(f))){sign(s,f,h,between(s,2,3));news(s,h.name+' makes room for '+f.name+' ('+E.overall(f)+'), one of the greatest fighters alive.',[f.id]);break;}
    }
  }

  const stranded=f=>f.age<RULES.stranded.until&&E.overall(f)>=RULES.stranded.overall;
  // The good but not great can be left over too, when nobody has the wages for them. They settle for less in the end.
  function settleFor(s){
    const {wait,ease,pay}=RULES.stranded;
    for(const f of actives(s).filter(f=>!f.schoolId&&f.retireWeek===null&&!f.bid&&f.freeSince<=s.week-wait&&(stranded(f)||!makingHistory.has(s)&&f.age<=RULES.stranded.veteran&&E.overall(f)>=RULES.stranded.overall))){
      const hopes=M.wanted(f)-(s.week-wait-f.freeSince)*ease,wage=M.wage(f),least=Math.min(wage,Math.ceil(wage/(1-M.discount(f))*pay));
      const home=Object.values(s.schools).filter(h=>h.reputation>=hopes).sort((a,b)=>House.score(s,b,f)-House.score(s,a,f)).find(h=>members(s,h.id).length<h.size&&House.limit(s,h)-M.wages(s,h.id)>=least||stranded(f)&&makeRoom(s,h,f,least)); // Nobody has to go for a veteran.
      if(home){sign(s,f,home,2,clamp(House.limit(s,home)-M.wages(s,home.id),least,wage));tellSigned(s,f,home);}
    }
  }

  /* ---- Rival training: the same XP, prices and rules the player uses ----
     Fighters of the player's who are set to train by themselves use it too. */
  // Everybody trains towards a way of fighting. What somebody already knows shows the way.
  function makePlan(s,f){
    const ways=Object.keys(E.STYLES).filter(k=>E.STYLES[k].of===f.loadout);
    return [...E.STYLES[E.styleOf(f)||choose(s,ways)].trains];
  }
  // Pick something worth working towards. Fighters save up for it, so costly techniques get bought.
  function newGoal(s,f){
    // Points past a soft cap are for those who have nothing else left to learn.
    const usual=[],dear=[],add=(weight,kind,key)=>{if(P.quote(f,kind,key).error)return;const n=T.steepness(f,kind,key);(n>1?dear:usual).push([weight/n,kind,key]);};
    for(const t of E.TECHNIQUES[f.loadout])add(2,'technique',t.id);
    f.plan.forEach((k,i)=>{
      const tree=E.treeOf(f,k),taken=tree.filter(t=>E.level(f,t)>0),keen=1/(i+1);
      if(f.skills[k]<(taken.length?90:72))add(6*keen,'skill',k);
      const open=tree.filter(t=>T.status(f,t).open);if(!taken.length&&open.length)add(9*keen,'technique',choose(s,open).id);
      for(const t of taken)add(4*keen,'technique',t.id);
      // The next one comes once the first is practiced.
      if(taken.some(t=>E.level(f,t)>=2))for(const t of tree)if(!t.deep&&!taken.includes(t))add(3*keen,'technique',t.id);
      const deep=tree.find(t=>t.deep);if(deep&&!taken.includes(deep))add(5*keen,'technique',deep.id);
    });
    // No skill can be left behind for long.
    add(.6,'skill',E.trainedBy(f).reduce((a,b)=>f.skills[b]<f.skills[a]?b:a));
    const suits=[...E.CLASSES[f.loadout].lean,...(E.buildOf(f)?.up||[])];
    add(7,'attribute',random(s)<.6?choose(s,suits):choose(s,Object.keys(E.ATTRS)));
    const options=usual.length?usual:dear;if(!options.length)return null;
    let x=random(s)*options.reduce((a,o)=>a+o[0],0);
    return (options.find(o=>(x-=o[0])<0)||options[0]).slice(1);
  }
  function spend(s,f){
    f.plan??=makePlan(s,f);
    while(f.xp>0){
      if(!f.goal||P.quote(f,...f.goal).error)f.goal=newGoal(s,f);
      if(!f.goal||P.quote(f,...f.goal).cost>f.xp)return;
      P.train(f,...f.goal);f.goal=null;
    }
  }

  /* ---- Matches ---- */
  // Weeks until somebody can fight again: how the match went decides between the fewest and the most of its level. Not an injury simulation.
  function recovery(side,event){
    const [least,most]=Ring.rest(event),workload=(100-side.condition)*.65+(100-side.stamina)*.35-side.fighter.attrs.endurance*.20;
    return least+Math.round((most-least)*clamp((workload-10)/45,0,1));
  }
  // Care and constitution can shorten a recovery, but it always takes at least a week.
  function recoveryFor(s,f,side,event){
    let weeks=recovery(side,event);
    if(f.hiddenTraits.includes('hardy'))weeks=Ring.rest(event)[0];
    if(weeks>1&&isOwn(s,f)&&random(s)<M.soonerChance(s))weeks--;
    return weeks;
  }
  function tally(s,id,result){const home=school(s,id);if(home){home.record[result]++;home.season[result]++;}}
  // Tells the player that potential of one of their fighters has moved.
  function turn(s,f,by){
    if(by&&isOwn(s,f))news(s,f.name+'’s potential '+(by>0?'rises':'falls')+' to '+f.potential+': '+Can.REASONS[f.turns[0][2]].toLowerCase()+'.',[f.id],true);
  }
  // Writes down a turning point, see spirit.js: what it does to potential, the story of the career, and the news.
  const MOMENTS={slump:'has lost all confidence and is in a slump',back:'is out of the slump',break:'has a breakthrough: a year of fast growth begins',prime:'enters the golden years: a year of growing fast and hardly being shaken',second:'finds a second wind: one more great year',gamble:'gambled and lost. The slump goes on'};
  function moment(s,f,x){
    if(!x)return;
    const by=Can.move(f,s.week,x.kind==='break'?Can.leap(f,roll(s)):x.potential,x.why);f.peak=Math.max(f.peak,E.overall(f));
    if(x.kind!=='gamble')Life.add(f,s.week,x.kind,null);
    if(isOwn(s,f))news(s,f.name+' '+MOMENTS[x.kind]+(by?'. Potential '+(by>0?'rises':'falls')+' to '+f.potential:'')+'.',[f.id],true);
    else if(isGreat(f)&&x.kind!=='gamble'&&x.kind!=='back')news(s,f.name+' '+MOMENTS[x.kind]+'.',[f.id]);
  }
  // Somebody fights so differently now that it has another name. x comes from manner.js.
  function restyle(s,f,x){
    if(!x)return;
    Life.add(f,s.week,'style',null,x.to+x.why);
    if(isOwn(s,f)||isGreat(f))news(s,f.name+' has become a '+E.Styles.title(x.to).toLowerCase()+'. '+Manner.WHY[x.why]+'.',[f.id],isOwn(s,f));
  }
  // Write a finished match into both careers and both schools. Used for every match in the world.
  // Rivals have no named events, so a match of theirs counts as the level both have reached.
  // World setup uses the previously calibrated historical reputation rules. All matches after setup use the live rules.
  const makingHistory=new WeakSet();
  function settle(s,match,event){
    const people=match.sides.map(x=>s.fighters[x.fighter.id]);
    const result=match.winner===null?'draw':match.winner===0?'win':'loss',results=[result,P.inverse(result)];
    event??={circuit:Math.min(...people.map(Ring.reached))};
    const were=Race.note(people),before=people.map(f=>f.streak),ratings=people.map(E.overall);
    Race.write(s,people,match.winner,were);
    people.forEach((f,i)=>{
      turn(s,f,Can.afterMatch(f,results[i],ratings[1-i]-ratings[i],s.week,Ring.stage(event)));
      moment(s,f,Spirit.afterMatch(f,results[i],ratings[1-i]-ratings[i],s.week,Ring.stage(event)));
      P.applyResult(f,people[1-i].id,results[i],s.week,s.week+recoveryFor(s,f,match.sides[i],event),[match.method,match.round],Ring.level(event).known);
      if(results[i]==='win'&&f.titleWait)f.titleWait--;
      f.xp+=Ring.xp(event,results[i],ratings[1-i]-ratings[i],match);tally(s,f.schoolId,results[i]);
      restyle(s,f,Manner.afterMatch(f,match,i,results[i],s.week));
      // Rivals choose their way at once. The player is asked about their own; see dilemmas.js.
      if(f.ways?.open&&!isOwn(s,f))restyle(s,f,Manner.take(f,Manner.own(f),s.week));
    });
    const homes=people.map(f=>school(s,f.schoolId));
    if(homes[0]&&homes[1]&&homes[0]!==homes[1])M.shiftReputation(...homes,match.winner,people,toppled(s,homes,match.winner)?RULES.toppled:1,makingHistory.has(s));
    const held=match.winner!==null&&['title','crown'].includes(event.circuit)&&Belt.KEYS.some(k=>s.titles[k].bout?.at.circuit===event.circuit&&s.titles[k].holder===people[1-match.winner].id&&[s.titles[k].bout.a,s.titles[k].bout.b].includes(people[match.winner].id));
    for(const text of House.met(s,...homes,match.winner,people,held))news(s,text,people.map(f=>f.id),homes.includes(s.school));
    M.rate(...people,match.winner);
    // A hard fight in the Pits wears a fighter less than one before the emperor.
    const load=Ring.level(event).load??1;if(load!==1)for(const f of people)f.recent[0][6]=load;
    people.forEach((f,i)=>{if(results[i]==='loss'&&!event.qualifier&&Ring.slip(s,f)&&(isOwn(s,f)||isGreat(f)))news(s,f.name+' has lost too often and goes back to '+Ring.LEVELS[f.circuit].place+'.',[f.id],isOwn(s,f));});
    Laurels.match(s,people,match.winner,ratings,event.circuit);Life.match(s,people,match,before,ratings,event.circuit);
    if(match.winner===null||!haunt(s,people[match.winner],people[1-match.winner],ratings[1-match.winner]-ratings[match.winner]))report(s,people,match.winner,before,ratings);
    return result;
  }
  // Everybody has heard of the one person a very good fighter cannot beat. Returns whether there was news.
  function haunt(s,w,l,gap){
    const n=E.overall(l)>=RULES.haunted||isOwn(s,w)||isOwn(s,l)?Life.nemesis(s,w,l,gap):0;if(!n)return false;
    w.popularity=Math.min(100,w.popularity+RULES.nemesis);
    if([w,l].some(f=>isOwn(s,f)||isGreat(f)||Belt.held(s,f.id).length))return news(s,w.name+' ('+E.overall(w)+') has now beaten '+l.name+' ('+E.overall(l)+') '+(n===3?'three':n)+' times. Nobody can explain it.',[w.id,l.id],[w,l].some(f=>isOwn(s,f))),true;
    return false;
  }
  function report(s,people,winner,before,ratings){
    const own=people.some(f=>isOwn(s,f)),ids=people.map(f=>f.id),[a,b]=people;
    if(winner!==null){
      const w=people[winner],l=people[1-winner],lost=before[1-winner];
      if(lost>=8)return news(s,w.name+' ends '+l.name+'’s run of '+lost+' straight wins.',[w.id,l.id],own);
      if(w.streak>=8&&w.streak%4===0)return news(s,w.name+' has now won '+w.streak+' in a row.',[w.id],own);
      if(ratings[1-winner]-ratings[winner]>=10)return news(s,'Upset: '+w.name+' ('+ratings[winner]+') beats '+l.name+' ('+ratings[1-winner]+').',[w.id,l.id],own);
    }
    const met=a.met[b.id];
    if(P.isRivalry(met)&&P.meetings(a,b.id)>=5)news(s,a.name+' and '+b.name+' meet again. Their rivalry stands at '+met[0]+'–'+met[1]+(met[2]?' with '+met[2]+' drawn':'')+'.',ids,own);
  }
  // Rivals fight each other. The player's fighters only fight when booked. Opponents with a booking
  // rest, and so do those in events so close that recovery from a match now could rule them out.
  const LONGEST_RECOVERY=3; // Before a tournament round or a Cup tie, which can be fought tired.
  // Share of matches won, held near a half until there are enough of them to mean something.
  const standing=f=>(f.record.win+3)/(f.record.win+f.record.loss+6);
  // A fighter as they enter the arena this week. tired: they have not recovered from their last match.
  const ready=(s,f,tired=false)=>{const start=P.starts(f,s.week,tired?RULES.tired:null);return start?{...f,start}:f;};
  /* Before a title match or the final of a tournament, a teammate plays the opponent. Rivals take whoever fights most like
     them; the player chooses (see sparring in career.js). Returns [fighter, how alike], or null. */
  function sparring(s,f,foe){
    let best=null;const is=E.prepared(foe);
    if(f.schoolId)for(const x of members(s,f.schoolId))if(x!==f&&x!==foe&&x.status==='active'){const n=E.Styles.alike(E.prepared(x),is);if(!best||n>best[1])best=[x,n];}
    return best;
  }
  const drilled=(s,a,b)=>[[a,b],[b,a]].map(([f,foe])=>({...ready(s,f,f.readyWeek>s.week),spar:sparring(s,f,foe)?.[1]||0}));
  // The Cup ties of the week. The player's own has been fought by now; see advance in career.js.
  function cupDay(s){
    for(const x of Cup.due(s)){
      tell(s,Cup.proceed(s,x,roll(s),true));
      for(let pair;pair=Cup.nextPair(x.tie);){
        const at=Cup.at(s,x.round,x.tie),m=E.run(E.createMatch(...pair.map(id=>s.fighters[id]).map(f=>ready(s,f,Cup.tired(s,f))),roll(s),Ring.editor(at).taste));s.yearBouts++;
        settle(s,m,at);tell(s,Cup.record(s,x,m.winner,roll(s),true));
      }
    }
  }
  function matchDay(s){
    for(const {t,round,bout} of Tour.due(s)){
      const at=Tour.at(s,t,round),[a,b]=[bout.a,bout.b].map(id=>s.fighters[id]),m=E.run(E.createMatch(...(round===2?drilled(s,a,b):[a,b].map(f=>ready(s,f,f.readyWeek>s.week))),roll(s),Ring.editor(at).taste));s.yearBouts++;
      settle(s,m,at);tell(s,Tour.decide(s,t.key,bout,m.winner===null?null:[a,b][m.winner].id).lines);
    }
    cupDay(s);
    for(const k of Belt.due(s)){
      const {a,b,at}=s.titles[k].bout,m=E.run(E.createMatch(...drilled(s,s.fighters[a],s.fighters[b]),roll(s),Ring.editor(at).taste));s.yearBouts++;
      settle(s,m,at);tell(s,Belt.decide(s,k,m.winner===null?null:'ab'[m.winner]).lines);
    }
    const held=new Set([...s.offers.filter(o=>o.week>s.week&&o.week<s.week+Ring.longest(s.fighters[o.opponentId])),...s.bookings.filter(b=>b.status==='booked')].map(o=>o.opponentId).concat([...Belt.reserved(s)],[...Tour.resting(s,LONGEST_RECOVERY)],[...Cup.resting(s,LONGEST_RECOVERY)]));
    // Those who rest longer than that after a match of their level keep clear of a round or a tie for longer too.
    const slow=new Set();for(const {rest:[,most]} of Ring.LEVELS)if(most>LONGEST_RECOVERY)for(const id of [...Tour.resting(s,most),...Cup.resting(s,most)])if(Ring.longest(s.fighters[id])>=most)slow.add(id);
    const free=shuffle(s,actives(s).filter(f=>!isOwn(s,f)&&!held.has(f.id)&&!slow.has(f.id)&&f.readyWeek<=s.week&&random(s)<Ring.LEVELS[Ring.reached(f)].chance));
    /* Promoters do not look for a coin toss. They keep fighters of one generation together, build up those
       who win against those who have lost more, and only refuse a hopeless mismatch. Champions and
       contenders still meet their equals, in title matches and tournaments. */
    const {pairing}=RULES;
    const ratings=new Map(free.map(f=>[f.id,E.overall(f)]));
    while(free.length>1){
      const a=free.pop();let best=-1,low=Infinity;
      free.forEach((b,i)=>{
        const gap=Math.abs(ratings.get(a.id)-ratings.get(b.id));
        if(a.schoolId&&a.schoolId===b.schoolId||gap>pairing.most||Math.abs(Ring.reached(a)-Ring.reached(b))>1)return;
        const score=gap*pairing.rating+Math.min(12,Math.abs(a.age-b.age)*pairing.age)-Math.abs(standing(a)-standing(b))*pairing.record+(a.region===b.region?0:5)-(P.meetings(a,b.id)>=2?3:0)-House.pull(s,school(s,a.schoolId),school(s,b.schoolId))+(a.recent.slice(0,2).some(r=>r[1]===b.id)?12:0)+random(s)*pairing.luck;
        if(score<low){low=score;best=i;}
      });
      if(best<0)continue;
      const [b]=free.splice(best,1);s.yearBouts++;
      settle(s,E.run(E.createMatch(ready(s,a),ready(s,b),roll(s),Ring.editor({region:a.region,circuit:Math.min(Ring.reached(a),Ring.reached(b))}).taste)));
    }
  }

  /* ---- Leaving and arriving ---- */
  const total=r=>r.win+'–'+r.loss+(r.draw?'–'+r.draw:'');
  function retire(s,f){
    const own=isOwn(s,f);if(own)missed(s,f,'retired');
    const vowed=Vow.retire(s,f);if(own&&vowed)news(s,f.name+(vowed==='kept'?' has kept a vow to the end: to ':' retires with a vow still open: to ')+Vow.short(s,f)+'.',[f.id],true);
    f.moves.push({week:s.week,type:'retired',schoolId:f.schoolId});P.retire(f);const whole=own||f.peak>=85;Manner.retire(f,whole);if(!whole)f.life=f.life.filter(x=>x[1]!=='style');
    if(!own)f.life=f.life.filter(x=>x[1]!=='slump'&&x[1]!=='back'); // Saves keep every retired fighter, so only the good years stay for the others.
    Life.forget(s,f);
    if(own||(P.bouts(f)>=30&&f.record.win>=f.record.loss*1.5))news(s,f.name+' retires at '+f.age+' with a record of '+total(f.record)+'.',[f.id],own);
  }
  function birthdays(s){
    const now=P.weekOfYear(s.week);
    for(const f of actives(s)){
      if(f.birthWeek!==now)continue;
      f.age++;
      if(f.retireWeek!==null||random(s)>=P.retireChance(f))continue;
      f.retireWeek=P.lastDay(s.week);
      if(isOwn(s,f))news(s,f.name+', now '+f.age+', will retire at the end of year '+P.lastYear(f)+'.',[f.id],true);
      else if(f.record.win>=25&&f.record.win>=f.record.loss*1.8)news(s,f.name+' announces a final season at '+f.age+'.',[f.id]);
    }
  }
  // Contracts cover whole years. When one runs out, rivals decide by the same wage limit the
  // player has. The player renews by hand, so an unrenewed fighter leaves.
  function expire(s){
    const year=P.yearOf(s.week);
    for(const f of shuffle(s,actives(s).filter(f=>f.contract&&f.contract.until<year))){
      if(!f.contract)continue; // Let go a moment ago, to make room for somebody else.
      if(f.retireWeek!==null){f.contract.until=year;continue;} // The last season is always seen out.
      const home=school(s,f.schoolId);
      if(isOwn(s,f)){
        const offer=Interest.bid(s,f),star=f.bid?.star;leave(s,f);
        if(offer&&(star?!M.refusal(f,offer.home)&&makeRoom(s,offer.home,f,offer.wage):House.canSign(s,offer.home,f)&&M.wages(s,offer.home.id)+offer.wage<=House.limit(s,offer.home))){sign(s,f,offer.home,between(s,1,3),offer.wage);news(s,f.name+' leaves your school for '+offer.home.name+', which offered '+offer.wage+' dn a week.'+Keep.farewell(s,f),[f.id],true);}
        else news(s,f.name+'’s contract has ended, and they are now for hire.'+Keep.farewell(s,f),[f.id],true);
        continue;
      }
      const wage=M.wage(f),{chance,why}=isGreat(f)&&!f.hiddenTraits.includes('ambitious')&&makeRoom(s,home,f,wage)?{chance:1}:House.keeps(s,home,f);
      if(random(s)<chance)f.contract={wage,until:year+(f.hiddenTraits.includes('restless')?0:between(s,0,2))};
      else{House.dropped(home,f);leave(s,f,why);if(E.overall(f)>=80)news(s,f.name+' ('+E.overall(f)+') leaves '+home.name+', '+House.PARTINGS[why]+', and is for hire.',[f.id]);}
    }
  }
  // Free agents a rival trainer would look at. Everybody spends at least a week on the market first.
  // Once there is a player, the best get an open offer first, which leaves a week to beat it.
  const openly=f=>E.overall(f)>=Interest.RULES.bid.overall;
  // Returns who signed where, as [fighter id, school id].
  function settleBids(s){
    const signed=[];
    for(const f of actives(s).filter(f=>f.bid&&!isOwn(s,f)&&f.bid.week<=s.week)){
      const offer=Interest.bid(s,f);f.bid=null;
      if(!offer||f.schoolId||f.retireWeek!==null||!House.canSign(s,offer.home,f)||M.wages(s,offer.home.id)+offer.wage>House.limit(s,offer.home))continue;
      sign(s,f,offer.home,between(s,1,3),offer.wage);tellSigned(s,f,offer.home);signed.push([f.id,offer.home.id]);
    }
    return signed;
  }
  /* ---- Free agency as a year begins ----
     A few rounds, one after another. In each, every rival school with a place and the wages for it may make one open
     offer, the lowest in reputation first. All are settled with settleBids when the round ends. */
  function fairOffers(s){
    const homes=Object.values(s.schools).sort((a,b)=>a.reputation-b.reputation),left=f=>f.moves.filter(m=>m.type==='left').at(-1);
    for(const home of homes){
      if(random(s)>=RULES.fair.joins)continue;
      // Nobody goes straight back to the school that has just let them go.
      const pick=shop(s,home,actives(s).filter(f=>!f.schoolId&&f.retireWeek===null&&!f.bid&&!(left(f)?.week===s.week&&left(f).schoolId===home.id)));if(!pick)continue;
      marketOffer(s,home,pick,s.week);
    }
  }
  const tellSigned=(s,f,home)=>{if(E.overall(f)>=80)news(s,home.name+' signs '+f.name+' ('+E.overall(f)+')'+(House.likes(home,f)?'. It likes '+House.taste(home).kind(home):'')+'.',[f.id]);};
  // During renewal talks, a rival may make an offer to one of the player's best. The loyal do not listen.
  function tempt(s){
    const {bid,star}=Interest.RULES,hunted=s.chase?.leader===s.school.id;
    for(const f of members(s,s.school.id)){
      const top=Interest.isStar(s,f);
      if(f.bid||f.retireWeek!==null||!top&&!openly(f)||!M.inTalks(s,f)||f.hiddenTraits.includes('loyal')||Vow.open(f)?.kind==='home'||random(s)>=(top?(P.weekOfYear(s.week)===P.YEAR_WEEKS-M.RULES.renewWeeks+1?star.first:star.talks)*(hunted?star.chased:1):bid.talks))continue;
      const home=Interest.tempters(s,f,top)[0];if(!home)continue;
      if(top)Interest.starOffer(home,f,s.week+M.weeksLeft(s),roll(s));else Interest.offer(s,home,f,s.week+M.weeksLeft(s),roll(s));
      news(s,home.name+' offers '+f.name+' '+f.bid.wage+' dn a week for when the contract with you ends.',[f.id],true);
    }
  }
  // Whether number 1 has lost to a school that is after it.
  const toppled=(s,homes,winner)=>winner!==null&&!!s.chase&&s.chase.leader===homes[1-winner].id&&House.chasing(s,homes[winner]);
  /* Once a year a school after number 1 takes the best fighter it can win over: a free agent, or somebody from a
     school that is not in the chase itself, unless they are the best that school has. The player's own only leave
     when a contract ends. Returns news as {text, ids}. */
  const isBest=(s,f)=>!members(s,f.schoolId).some(x=>x!==f&&E.overall(x)>=E.overall(f));
  function strengthen(s,home){
    const best=members(s,home.id).map(E.overall).sort((a,b)=>b-a)[2]||0,leader=s.chase?.leader;
    const list=actives(s).filter(f=>!isOwn(s,f)&&f.retireWeek===null&&f.age<33&&!f.bid&&f.schoolId!==home.id&&E.overall(f)>best&&(!f.schoolId||!House.chasing(s,school(s,f.schoolId))&&f.schoolId!==leader&&members(s,f.schoolId).length>RULES.fightersMin-1&&!isBest(s,f))&&!M.refusal(f,home)&&Interest.of(s,f,home).total>=Interest.RULES.signs)
      .sort((a,b)=>House.score(s,home,b)-House.score(s,home,a)).slice(0,5);
    for(const f of list){
      const from=school(s,f.schoolId),wage=M.wage(f);if(!makeRoom(s,home,f,wage))continue;
      if(from){House.dropped(from,f);leave(s,f,'bought');House.offend(from,home,'bought',f.id);}
      sign(s,f,home,between(s,2,3),wage);return {text:home.name+(from?' buys '+f.name+' ('+E.overall(f)+') from '+from.name:' signs '+f.name+' ('+E.overall(f)+')')+' to go after number 1.',ids:[f.id]};
    }
    return null;
  }
  // Once a year a gifted newcomer may choose a rival near the bottom that has a place free, where they can fight at once.
  function hope(s){
    const {schools,chance,potential}=RULES.hope;
    for(const home of Object.values(s.schools).sort((a,b)=>a.reputation-b.reputation).slice(0,Math.round(schools*M.growth(s)))){
      if(random(s)>=chance||members(s,home.id).length>=home.size)continue;
      const f=newcomer(s,home,undefined,between(s,...potential));s.yearDebuts++;
      news(s,'New hope for '+home.name+': '+f.name+', a gifted newcomer of '+f.age+', chooses to begin there.',[f.id]);
    }
  }
  // Ordinary free agency only. A school's tradition still matters more than
  // a class gap. Count announced departures as openings for next season.
  function recruitmentFit(s,home,f,all){
    const staying=all.filter(x=>x.retireWeek==null);
    const same=staying.filter(x=>x.loadout===f.loadout).length;
    const specialist=home.taste==='loyal'&&home.favours===f.loadout;
    const coverage=same===0?5:specialist?0:same>=3?-7:same===2?-3:0;
    const interest=clamp((Interest.of(s,f,home).total-Interest.RULES.signs)/4,-6,4);
    // Use the public estimate even if the player paid for a scouting report.
    let upside=0;
    if(f.age<=23&&(home.taste==='youth'||home.ambition?.key==='future')){
      const [lo,hi]=M.potential(s,{...f,scouted:false});
      upside=clamp(((lo+hi)/2-E.overall(f)-8)/4,0,5);
    }
    return coverage+interest+upside;
  }
  // Keep enough room for inexpensive recruits until a school can field six.
  // Existing star recruitment and emergency roster-floor rules are unchanged.
  function ordinaryTerms(s,home,f,all=members(s,home.id)){
    if(makingHistory.has(s)||Interest.isStar(s,f)||all.length<RULES.playerFloor)return null;
    const usual=M.wage(f),reserve=2*Math.max(0,6-all.length-1);
    const left=House.limit(s,home)-M.wages(s,home.id)-reserve;
    const ceiling=Math.min(left,openly(f)?Math.round(usual*(1+Interest.RULES.bid.extra)):usual);
    if(ceiling<usual)return {error:true};
    const price=Interest.price(s,f,home,{wage:usual});
    const wage=Math.max(usual,Math.round(usual*(1+price.extra)));
    if(price.error||wage>ceiling||Interest.of(s,f,home,{wage:usual,extra:(wage-usual)/usual}).total<Interest.RULES.signs)return {error:true};
    return {wage,ceiling};
  }
  function marketOffer(s,home,f,week){
    const terms=ordinaryTerms(s,home,f);
    if(terms?.error)return false;
    if(openly(f)){
      Interest.offer(s,home,f,week,roll(s));
      if(terms)f.bid.wage=clamp(f.bid.wage,terms.wage,terms.ceiling);
    }else f.bid={schoolId:home.id,wage:M.wage(f),week};
    return true;
  }
  function shop(s,home,market){
    let best=null,high=-Infinity;const all=members(s,home.id);
    for(const f of market){
      if(f.schoolId||!House.canSign(s,home,f,all)||ordinaryTerms(s,home,f,all)?.error)continue;
      const score=House.score(s,home,f,random(s)*8)+(makingHistory.has(s)?0:recruitmentFit(s,home,f,all));
      if(score>high){high=score;best=f;}
    }
    return best;
  }
  function recruit(s){
    settleBids(s);court(s);settleFor(s);tempt(s);
    const free=actives(s).filter(f=>!f.schoolId&&f.retireWeek===null),market=free.filter(f=>f.freeSince<s.week&&!f.bid),count={};
    for(const f of actives(s))if(f.schoolId)count[f.schoolId]=(count[f.schoolId]||0)+1;
    for(const home of shuffle(s,Object.values(s.schools))){
      let n=count[home.id]||0;const few=()=>n<RULES.playerFloor; // Too few to go on with: it looks until it has enough.
      if(!few()&&(random(s)>=(s.chase&&House.chasing(s,home)?RULES.chasing:.09)||n>=home.size))continue;
      do{
        const pick=random(s)<(House.taste(home)?.market??.65)?shop(s,home,market.filter(f=>!f.schoolId&&!f.bid)):null;
        if(pick){
          if(openly(pick)&&!few()&&s.books){marketOffer(s,home,pick,s.week+1);continue;}
          sign(s,pick,home,between(s,1,3));n++;tellSigned(s,pick,home);
          continue;
        }
        if(!makingHistory.has(s)&&!few()&&M.wages(s,home.id)>=House.limit(s,home))break;
        const f=newcomer(s,home);n++;s.yearDebuts++;
        if(f.potential>=90)news(s,'Word spreads of a gifted newcomer: '+f.name+', '+f.age+', of '+home.name+'.',[f.id]);
      }while(few());
    }
    if(free.filter(f=>!f.schoolId&&f.age<=21).length<Math.round(RULES.prospects*M.growth(s))&&random(s)<RULES.arrivals*M.growth(s)){marketArrival(s,{region:choose(s,D.REGIONS).id},!makingHistory.has(s));s.yearDebuts++;}
    // Others whom nobody signs for a year drift out of the arena, with the usual notice.
    for(const f of free)if(!f.schoolId&&!stranded(f)&&f.freeSince<=s.week-P.YEAR_WEEKS&&random(s)<.05)f.retireWeek=P.lastDay(s.week);
  }
  // The player always has somebody to field: local trainees join a school that has almost emptied.
  function fillFloor(s){
    while(members(s,s.school.id).length<RULES.playerFloor){
      const t=newcomer(s,s.school);news(s,t.name+', '+t.age+', joins your short-handed school as a trainee.',[t.id],true);
    }
  }
  // The school with the best season so far, by wins less losses, or null before the first match.
  function topSchool(s){
    const margin=h=>h.season.win-h.season.loss;
    return [s.school,...Object.values(s.schools)].filter(h=>h.season.win+h.season.loss+h.season.draw).reduce((a,b)=>!a||margin(b)>margin(a)?b:a,null);
  }
  /* What the end of a year does to the names of the schools: {id: {reputation, season: what the season did, place, of}}.
     First each moves part of the way to the reputation that goes with where it finished in Season Merit: the best season
     points to the highest reputation any school has now, the second to the second highest, and so on. That adds or takes
     nothing over all of them, and a great name fades over a few poor years, not in one. The past before a career has none of it.
     Then, because reputation is a place among the schools, what titles and tournaments handed out is taken back from all. */
  function names(s,year){
    const homes=[s.school,...Object.values(s.schools)].filter(h=>members(s,h.id).length||h.season.win+h.season.loss+h.season.draw);
    const out=Object.fromEntries(homes.map(h=>[h.id,{reputation:h.reputation,season:0}]));
    const list=!makingHistory.has(s)&&s.race.year===year&&s.race.pick?Race.latest(s):null;
    if(list){
      const order=Race.order(list).filter(id=>out[id]),high=order.map(id=>out[id].reputation).sort((a,b)=>b-a);
      order.forEach((id,i)=>{const x=out[id];x.season=(high[i]-x.reputation)*RULES.season;x.place=i+1;x.of=order.length;x.reputation+=x.season;});
    }
    const all=Object.values(out),over=clamp(all.reduce((a,x)=>a+x.reputation,0)/all.length-RULES.reputation,-3,3);
    for(const x of all)x.reputation=clamp(x.reputation-over+(RULES.reputation-x.reputation)*(RULES.forget+Math.max(0,x.reputation-55)*RULES.crown),0,100); // A name fades unless it is earned again.
    return out;
  }
  function closeYear(s,year){
    const line=f=>{const x=f.seasons[f.seasons.length-1];return x&&x[0]===year?x:null;};
    const {laurels}=s.term,best=s.fighters[laurels.gladiator?.[0]];
    // The player's school does not count while the past is played: nobody is in it yet.
    const houses=[s.school,...Object.values(s.schools)].filter(h=>members(s,h.id).length||h.season.win+h.season.loss+h.season.draw),top=topSchool(s);
    if(best)s.years.push({year,best:[best.id,...line(best).slice(1,4)],school:[top.id,top.season.win,top.season.loss,top.season.draw],laurels,matches:s.yearBouts,debuts:s.yearDebuts,
      retired:everyone(s).filter(f=>f.status==='retired'&&P.yearOf(f.moves[f.moves.length-1].week)===year).length});
    if(best)news(s,'Year '+year+' closes. '+best.name+' is Gladiator of the Year ('+total({win:line(best)[1],loss:line(best)[2],draw:line(best)[3]})+'), and '+top.name+' is School of the Year.',[best.id]);
    const places=new Map(houses.map(h=>[h.id,M.schoolRank(s,h)]));
    for(const text of House.year(s,year,h=>places.get(h.id)??houses.length,roll(s)))news(s,text);
    for(const h of Object.values(s.schools)){
      // Success attracts better trainers; failure costs them. Schools rise and fall over decades.
      const n=h.season.win+h.season.loss,share=n?h.season.win/n:.5;
      if(random(s)<.35)h.level=clamp(h.level+(random(s)<clamp(.5+(share-.5)*2-(h.level-3)*.1+(h.wealth-3)*.05,.05,.95)?1:-1),1,5);
    }
    const name=names(s,year),mine=name[s.school.id];
    if(mine&&Math.abs(mine.season)>=.5)news(s,'You finished number '+mine.place+' of '+mine.of+' in Season Merit. Your reputation '+(mine.season>0?'rises':'falls')+' by '+Math.abs(mine.season).toFixed(1)+' for it.',[],true);
    for(const h of houses){
      h.reputation=name[h.id].reputation;
      const {win,loss,draw}=h.season;if(win+loss+draw)(h.years??=[]).push([year,Math.round(h.reputation),win,loss,draw]);
      h.season=P.empty();
    }
    for(const f of actives(s)){
      M.fadeRating(f);
      f.popularity=Math.round(f.popularity*.8); // Fame fades unless it is renewed.
      for(const id of Object.keys(f.met))if(P.meetings(f,id)===1&&s.fighters[id].status==='retired')delete f.met[id];
    }
    s.yearBouts=s.yearDebuts=0;
  }

  /* ---- The weekly step ---- */
  /* A week ends and the next begins. The two are apart because the player closes the year in between: once the
     last matches are over, the laurels are given and those who announced it retire. Returns changes to the
     player's fighters. */
  function step(s){const changes=finish(s);begin(s);return changes;}
  function finish(s){
    matchDay(s);
    const changes=[];
    for(const f of actives(s)){
      M.fadeIdle(s,f);
      if(!f.schoolId&&!makingHistory.has(s))f.waits++;
      turn(s,f,Can.week(f,s.week,isOwn(s,f)?Mood.band(f).tone:''));
      moment(s,f,Spirit.week(f,s.week));
      const change=P.grow(f,roll(s));
      if(isOwn(s,f)){
        if(random(s)<M.gain(s,'training')){f.xp+=RULES.coaching;change.xp=RULES.coaching;}
        if(Object.keys(change).length)changes.push({id:f.id,change});
        continue;
      }
      // Better schools add some coaching on top of what matches teach.
      const home=school(s,f.schoolId);
      if(random(s)<((home?.level||0)+House.care(home,f)+(House.chasing(s,home)?RULES.drive:0))*.04)f.xp+=RULES.coaching;
      spend(s,f);
    }
    for(const f of actives(s))if(isGreat(f)&&!f.hailed){f.hailed=true;news(s,f.name+' has reached '+E.overall(f)+' overall, and is one of the greatest fighters alive.',[f.id],isOwn(s,f));}
    Ring.review(s);
    House.week(s);
    for(const f of actives(s)){vow(s,f);if(f.recent[0]?.[0]===s.week||s.week%6===0)mark(s,f);} // Matches leave marks; now and then a look at the rest.
    if(P.weekOfYear(s.week)===P.YEAR_WEEKS){
      for(const f of members(s,s.school.id))if(Vow.idle(s,f))hurtVow(s,f);
      Laurels.award(s);
      const gone=actives(s).filter(f=>f.retireWeek!==null&&f.retireWeek<=s.week+1);
      s.term.farewells=gone.filter(f=>isOwn(s,f)).map(f=>f.id);for(const f of gone)retire(s,f);
      tell(s,Belt.tidy(s)); // A champion who retires leaves the title in the year it was held.
    }
    return changes;
  }
  function begin(s){
    s.week++;
    if(P.weekOfYear(s.week)===1){closeYear(s,P.yearOf(s.week-1));Laurels.open(s);}
    birthdays(s);if(P.weekOfYear(s.week)===1)expire(s);
    recruit(s);
    tell(s,Race.begin(s));tell(s,Cup.tidy(s,roll(s)));tell(s,Cup.begin(s,roll(s)));tell(s,Tour.begin(s));tell(s,Belt.open(s,(id,week)=>Tour.playing(s,id,week)));
  }

  /* ---- Creating a world ---- */
  /* Adds regions, schools and a simulated past to a save, ending at the save's current week.
     Fighters already in the save wait outside until the past is done. Yields each year that has been
     lived through, so a page can show them go by; generate does it all at once. */
  function* past(s){
    const now=s.week,waiting=s.fighters,offers=s.offers,bookings=s.bookings;
    Object.assign(s,{fighters:{},offers:[],bookings:[],schools:{},titles:Belt.start(),tours:Tour.start(),cup:Cup.start(),race:Race.start(),years:[],news:[],yearBouts:0,yearDebuts:0});
    s.school.region??='Aurelia';s.school.season=P.empty();
    s.regions=D.REGIONS.map(r=>({id:r.id,desc:r.desc,classes:r.id==='Sareth'?shuffle(s,['vanguard','dimachaerus']):shuffle(s,Object.keys(E.CLASSES)).slice(0,2)}));
    s.week=1+P.YEAR_WEEKS*(Math.floor((now-1)/P.YEAR_WEEKS)-RULES.pastYears);
    for(const r of D.REGIONS){
      for(const {id,name,town,favours} of shuffle(s,D.SCHOOLS.filter(x=>x.region===r.id)).slice(0,RULES.schoolsPerRegion)){
        s.schools[id]={id,name,town,region:r.id,favours,taste:D.CHARACTER[id].taste,level:clamp(between(s,2,4)+r.standing,1,5),size:between(s,RULES.fightersMin,RULES.fightersMax),record:P.empty(),season:P.empty(),years:[]};
        s.schools[id].reputation=20+s.schools[id].level*10;
        // Everyone in the first generation is young, so nobody has an unexplained earlier career.
        for(let n=0;n<RULES.startingFighters;n++)newcomer(s,s.schools[id],between(s,18,24));
      }
    }
    for(const h of Object.values(s.schools))House.settle(s,h,roll(s));
    Laurels.open(s);
    while(s.week<now){
      makingHistory.add(s);try{step(s);}finally{makingHistory.delete(s);}
      if(P.weekOfYear(s.week)!==1)continue;
      // The rounds of the present year are left out: a new career starts with everybody still for hire. Later ones are held by career.js.
      if(s.week<now){
        makingHistory.add(s);
        try{for(let i=0;i<RULES.fair.rounds;i++){fairOffers(s);settleBids(s);}}
        finally{makingHistory.delete(s);}
      }
      yield P.yearOf(s.week-1);
    }
    s.fighters={...waiting,...s.fighters};Object.assign(s,{offers,bookings});
    return s;
  }
  function generate(s){for(const year of past(s));return s;}
  // Give an existing unattached fighter a place, preferring their own region and smaller schools.
  function place(s,f){
    const size=h=>members(s,h.id).length+(h.region===f.region?0:4);
    sign(s,f,Object.values(s.schools).reduce((a,b)=>size(b)<size(a)?b:a),between(s,1,3));
  }
  const towns=region=>D.REGIONS.find(r=>r.id===region)?.towns||[];
  return {names,ordinaryTerms,recruitmentFit,ABROAD,sparring,restyle,arrived,vow,mark,named,hurtVow,cheer,fairOffers,settleBids,topSchool,strengthen,hope,RELATION,towns,RULES,isGreat,greats,random,between,school,members,newcomer,marketArrival,newName,givenNames,spend,hiddenTraits,sign,leave,fillFloor,news,tell,recovery,settle,retire,step,finish,begin,past,generate,place,total};
});
