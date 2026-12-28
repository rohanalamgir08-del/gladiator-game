/* Marks and nicknames: what a career leaves on somebody. A mark is only a look, drawn by art.js, and tells where it came
   from; a nickname is what the crowd begins to call them. Rivals get both too. Nothing here touches a fight.
   fighter.marks  [[kind, week, id of the other or null]], oldest first; week null where nobody
                  wrote it down. The laurel is there only while they hold a title.
   fighter.nick   the key of a nickname, or null.
   Everything is read off a career as it stands now, so older careers get what they have earned at the end of a week.
   Works on a save; uses no randomness and no browser. All numbers are first guesses. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./titles.js'),require('./tournaments.js'));
  else root.Marks=factory(root.Arena,root.People,root.Temper,root.Titles,root.Tournaments);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,Belt,Tour){
  'use strict';
  const RULES={
    scars:[3,10],      // Times stopped early that leave the first and the second scar.
    ears:[45,70],      // Hard matches that ruin the first and the second ear.
    patch:8,           // Knockouts suffered that cost an eye.
    run:10,losses:5,   // Wins in a row for the ribbon, and losses in a row before a win for the white streak.
    ahead:2,           // Wins more than losses against a sworn enemy, for the red paint.
    ink:6,             // Years in one school.
    nick:{wins:15,fame:45,popularity:5} // When the crowd finds a name, and what it adds to their popularity.
  };
  const last=(f,test)=>f.recent.find(test),lifeOf=(f,kind)=>f.life.find(x=>x[1]===kind);
  const early=f=>P.endings(f,'loss').slice(0,-1).reduce((a,n)=>a+n,0),floored=f=>P.endings(f,'loss')[P.ENDS.indexOf('knockout')];
  const stoppedBy=f=>{const x=last(f,r=>r[2]==='loss'&&E.isEarly(r[3]));return x?[x[0],x[1]]:[null,null];};
  // A hard match went all the way to the decision or was lost.
  const wasHard=r=>r[2]==='loss'||!E.isEarly(r[3]),hard=f=>P.endings(f,'win').pop()+P.endings(f,'loss').reduce((a,n)=>a+n,0);
  // earned(s,f): [week, id] once they have it, else null. tells: where it came from, as pieces like those of life.js.
  const KINDS={
    scar:{name:'The scar',most:2,earned:(s,f,n)=>early(f)>=RULES.scars[n]?(n===0&&lifeOf(f,'fall')?[lifeOf(f,'fall')[0],lifeOf(f,'fall')[2]]:stoppedBy(f)):null,tells:id=>id?['Left by ',{id},', who stopped them early.']:['From a match that was stopped early.']},
    ears:{name:'The battered ear',most:2,earned(s,f,n){if(hard(f)<RULES.ears[n])return null;const x=last(f,wasHard);return x?[x[0],x[1]]:[null,null];},tells:id=>['Swollen for good after years of hard matches'+(id?', the last of them against ':'.'),...(id?[{id},'.']:[])]},
    patch:{name:'The eye patch',earned(s,f){if(floored(f)<RULES.patch)return null;const x=last(f,r=>r[2]==='loss'&&r[3]==='knockout');return x?[x[0],x[1]]:[null,null];},tells:id=>id?['One knockout too many, against ',{id},'.']:['One knockout too many.']},
    ribbon:{name:'The red ribbon',earned:(s,f)=>f.bestStreak>=RULES.run?[(f.life.find(x=>x[1]==='run')||[null])[0],null]:null,tells:()=>['Tied on by a child in the crowd after ten wins in a row.']},
    streak:{name:'The white streak',earned:(s,f)=>f.recent[0]?.[2]==='win'&&f.recent.length>RULES.losses&&f.recent.slice(1,RULES.losses+1).every(r=>r[2]==='loss')?[f.recent[0][0],f.recent[0][1]]:null,tells:id=>['Lost '+RULES.losses+' in a row, would not stop, and beat ',{id},'.']},
    torque:{name:'The gold torque',earned:(s,f)=>{const t=Tour.wins(s,x=>x.id===f.id)[0];return t?[(t.year-P.FIRST_YEAR+1)*P.YEAR_WEEKS,null]:null;},tells:()=>['The prize of a tournament.']},
    tablet:{name:'The little tablet',earned:(s,f)=>f.vow?.how==='kept'?[f.vow.end,null]:null,tells:()=>['Worn at the neck since the day the vow was kept.']},
    ink:{name:'The school’s mark',earned(s,f){const at=f.moves.filter(m=>m.type==='joined').pop();return f.schoolId&&at&&s.week-at.week>=RULES.ink*P.YEAR_WEEKS?[at.week+RULES.ink*P.YEAR_WEEKS,at.schoolId]:null;},school:true,tells:id=>[RULES.ink+' years with ',{school:id},', in ink that does not wash off.']},
    paint:{name:'The red paint',earned(s,f){const x=Object.keys(f.met).find(id=>P.grudge(f,id)>=3&&f.met[id][0]-f.met[id][1]>=RULES.ahead);return x?[s.week,x]:null;},tells:id=>['For ',{id},', a sworn enemy they have beaten more often than not.']},
    laurel:{name:'The laurel',now:true,earned(s,f){const r=Belt.KEYS.some(k=>s.titles[k].holder===f.id)&&Belt.reigns(s,x=>x.id===f.id&&x.to===null).pop();return r?[r.from,null]:null;},tells:()=>['Only a champion may wear it, and only for as long as they hold the title.']}
  };
  const has=(f,kind)=>f.marks.filter(m=>m[0]===kind).length;
  // Brings the marks of one fighter up to date. Returns the kinds that are new.
  function check(s,f){
    if(f.status!=='active')return [];
    const fresh=[];
    for(const [kind,k] of Object.entries(KINDS)){
      if(k.now&&has(f,kind)&&!k.earned(s,f)){f.marks=f.marks.filter(m=>m[0]!==kind);continue;}
      while(has(f,kind)<(k.most||1)){
        const x=k.earned(s,f,has(f,kind));if(!x)break;
        const [week,id]=x;f.marks.push([kind,week,id??null]);fresh.push(kind);
      }
    }
    return fresh;
  }

  /* ---- Nicknames ----
     Three to choose from: what they have done, how they are and how they fight. why follows "Because". */
  const DEEDS=[
    ['oneeye','One-Eye','they lost an eye and came back',(s,f)=>has(f,'patch')],
    ['giantbane','Giantbane','they beat somebody far stronger',(s,f)=>f.life.some(x=>x[1]==='upset'&&x[3]>=12)],
    ['bane','the Bane','somebody stronger cannot get past them',(s,f)=>f.life.some(x=>x[1]==='bane')],
    ['tide','the Tide','ten opponents in a row could not hold them',(s,f)=>f.bestStreak>=RULES.run],
    ['oak','the Oak','nobody has ever stopped them early',(s,f)=>P.endsKnown(f)&&!early(f)],
    ['hammer','the Hammer','so many of their opponents do not get up',(s,f)=>P.endings(f,'win')[P.ENDS.indexOf('knockout')]>=8],
    ['breaker','the Breaker','others’ winning runs end with them',(s,f)=>f.life.filter(x=>x[1]==='broke').length>=1],
    ['stonecutter','the Stonecutter','they win slowly, one chip at a time',(s,f)=>P.endings(f,'win').pop()>=f.record.win*.7],
    ['quickdusk','Quick Dusk','their matches are over before the light goes',(s,f)=>P.endings(f,'win').pop()<=f.record.win*.4],
    ['returner','the Returner','they have been beaten often and always come back',(s,f)=>f.record.loss>=20],
    ['star','the Morning Star','they rose so quickly',(s,f)=>P.bouts(f)<=22]
  ];
  const WAYS={
    proud:[['eagle','the Eagle'],['column','the Column'],['purple','the Purple']],humble:[['plough','the Plough'],['lamp','the Lamp'],['bread','Daily Bread']],
    eager:[['hound','the Hound'],['spark','the Spark'],['colt','the Colt']],dry:[['raven','the Raven'],['winter','Old Winter'],['whetstone','the Whetstone']],
    boastful:[['trumpet','the Trumpet'],['rooster','the Rooster'],['thunder','Loud Thunder']],wary:[['fox','the Fox'],['owl','the Owl'],['cat','the Alley Cat']],
    gentle:[['dove','the Dove'],['willow','the Willow'],['honey','Honey']],fiery:[['ember','the Ember'],['wildfire','Wildfire'],['wasp','the Wasp']]
  };
  const ARMS={
    bulwark:[['wall','the Wall'],['tortoise','the Tortoise'],['gate','the Gate'],['boulder','the Boulder'],['anvil','the Anvil'],['bull','the Bull']],vanguard:[['fisher','the Fisher'],['heron','the Heron'],['spider','the Spider'],['tangle','the Tangle'],['pike','the Pike'],['drift','Driftwood']],
    thraex:[['griffin','the Griffin'],['sickle','the Sickle'],['hook','the Hook'],['scythe','the Scythe'],['talon','the Talon'],['crescent','the Crescent']],secutor:[['shadow','the Shadow'],['chaser','the Chaser'],['shark','the Shark'],['mole','the Mole'],['helm','No-Face'],['tracker','the Tracker']],
    dimachaerus:[['storms','Two Storms'],['scissors','the Scissors'],['mantis','the Mantis'],['twins','the Twins'],['hail','Hailstorm'],['loom','the Loom']],hoplomachus:[['longarm','the Long Arm'],['thorn','the Thorn'],['needle','the Needle'],['hedgehog','the Hedgehog'],['lance','the Lance'],['stork','the Stork']]
  };
  const NAMES=Object.fromEntries([...DEEDS.map(([k,name,why])=>[k,{name,why}]),
    ...Object.entries(WAYS).flatMap(([t,l])=>l.map(([k,name])=>[k,{name,why:'that is how they are: '+Temper.TEMPERS[t].name.toLowerCase()}])),
    ...Object.entries(ARMS).flatMap(([c,l])=>l.map(([k,name])=>[k,{name,why:'that is how they fight, as a '+E.CLASSES[c].name}]))]);
  const nick=f=>f.nick&&NAMES[f.nick]?NAMES[f.nick].name:'';
  // The one name of a career, once the crowd knows them.
  const famous=f=>f.status==='active'&&!f.nick&&f.record.win>=RULES.nick.wins&&f.popularity>=RULES.nick.fame;
  function number(text){let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return ((n^n>>>16)>>>0)/4294967296;}
  const taken=s=>new Set(Object.values(s.fighters).filter(x=>x.status==='active'&&x.nick).map(x=>x.nick));
  // Three names, one of each sort where they can be had, that nobody else in the arena has.
  // repeat: names others have too, where fewer than three are left.
  function names(s,f,repeat=true){
    const used=taken(s),open=l=>l.map(x=>x[0]).filter(k=>!used.has(k));
    const turn=(l,salt)=>{const n=Math.floor(number(f.id+salt)*l.length);return [...l.slice(n),...l.slice(0,n)];};
    const ways=WAYS[Temper.of(f)],arms=ARMS[f.loadout],sorts=[open(DEEDS.filter(d=>d[3](s,f))),turn(open(ways),'way'),turn(open(arms),'arm')];
    const list=[...new Set([...sorts.map(l=>l[0]),...sorts.flatMap(l=>l.slice(1))])].filter(Boolean).slice(0,3);
    return list.length>2||!repeat?list:[...new Set([...list,...turn([...arms,...ways].map(x=>x[0]),'any')])].slice(0,3);
  }
  // For everybody else. null where no name is free: they wait for one.
  const suited=(s,f)=>{const l=names(s,f,false);return l[Math.floor(number(f.id+'nick')*l.length)]??null;};
  return {RULES,KINDS,NAMES,check,names,suited,famous,nick};
});
