/* Whether an opponent wants a match, and why. Most do. Some fear for their record, some think the other one is beneath
   them, and some can hardly wait. It follows from who they are (temper.js), what they have to lose and what both have
   shown so far: overall, rankings and results. How their ways of fighting suit each other plays no part, so a refusal
   never gives a good matchup away. Nothing is stored and nothing here changes a match. career.js says when it is asked. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'));
  else root.Consent=factory(root.Arena,root.People,root.Temper);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper){
  'use strict';
  /* fear and scorn: how much each temper minds a dangerous opponent, and one below their standing.
     A no takes 1 or more. better: points of overall somebody may be stronger before it counts, and per: how many more make
     it a full reason. steps: how many times lower a ranking may be, as a power of two, before it counts, and more: how many
     further make it a full reason. unranked: the place somebody without one counts as. */
  const RULES={
    fear:{proud:.4,humble:.9,eager:.3,dry:1,boastful:.7,wary:1.7,gentle:1,fiery:.3},
    scorn:{proud:1.4,humble:.3,eager:.3,dry:.9,boastful:1.2,wary:.8,gentle:.5,fiery:.6},
    better:3,per:7,daring:7,steps:.5,more:.9,unranked:200,
    record:.6,run:5,lost:.25,    // A record worth protecting, the wins in a row that make one, and having lost last time.
    name:.3,known:25,stage:.25,   // What a famous opponent, and the Colosseum, take off.
    luck:.2,weeks:6,              // The mood of the day, and how long an answer holds.
    young:22,old:30,fallen:3      // Prospects who want a name, and veterans with this many losses in a row who take anything.
  };
  const mood=text=>{let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);return ((n^n>>>13)>>>0)/4294967296*2-1;};
  const losing=f=>{let n=0;for(const r of f.recent){if(r[2]!=='loss')break;n++;}return n;};
  const unbeaten=f=>f.record.win>=RULES.run&&!f.record.loss;
  // f asks x. place and foePlace: their world rankings, 0 for none. Returns {no: null, 'fear' or 'scorn', much: how strongly, keen: why they want it, or null}.
  function answer(f,x,{place=0,foePlace=0,circuit=0,week=1}={}){
    const temper=Temper.of(x),d=E.overall(f)-E.overall(x),grudge=P.grudge(x,f.id),last=x.recent.find(r=>r[1]===f.id)?.[2],famous=place&&place<=RULES.known;
    const keen=grudge?'grudge':x.age>=RULES.old&&losing(x)>=RULES.fallen?'fallen':x.age<=RULES.young&&famous&&(!foePlace||foePlace>place)?'name':d>=RULES.daring&&['proud','eager','fiery'].includes(temper)?'test':null;
    if(keen==='grudge'||keen==='fallen'||keen==='name')return {no:null,much:0,keen};
    const ease=(famous?RULES.name:0)+f.popularity/100*RULES.name+(circuit===3?RULES.stage:0)-mood(f.id+x.id+Math.floor(week/RULES.weeks))*RULES.luck;
    const guarded=d>=1&&(x.streak>=RULES.run||unbeaten(x));
    const fear=RULES.fear[temper]*(Math.max(0,d-RULES.better)/RULES.per+(guarded?RULES.record:0)+(d>0&&last==='loss'?RULES.lost:0))-ease;
    const below=foePlace?Math.log2((place||RULES.unranked)/foePlace):0,scorn=RULES.scorn[temper]*Math.max(0,below-RULES.steps)/RULES.more-ease;
    const much=Math.max(fear,scorn);
    return much>=1?{no:fear>=scorn?'fear':'scorn',much,keen:null}:{no:null,much,keen};
  }
  /* ---- In words ---- */
  const first=f=>f.name.split(' ')[0];
  // What they say when they would rather not. {foe} is the first name of whoever asks.
  const LINES={
    fear:{
      proud:['I choose my own battles. Not this one.'],humble:['{foe} is too good for me. I would only waste everybody’s time.','I am not ready for {foe}. Maybe one day.'],eager:['Any other week! Not {foe}, not now.'],
      dry:['I can count. {foe} would win.','I have plans that week. Staying whole is one of them.','No. Next question.'],boastful:['I would win, of course. I am just very busy.','{foe} should be glad I have a sore thumb.'],
      wary:['I have seen {foe} fight. No.','Who sent you, and why me?','I read the whole letter. Then I burned it.'],gentle:['I would rather not be carried home.','{foe} hits hard. Could we just share a meal?'],fiery:['Not yet. I want {foe} when I am ready.']
    },
    scorn:{
      proud:['Who is {foe}? Come back with a name.','I did not climb this high to look down.'],humble:['Others have asked before {foe}. It would not be fair.'],eager:['I am waiting for somebody bigger!'],dry:['Nothing in it for me.'],
      boastful:['My crowd did not come to see {foe}.','{foe} may carry my helmet, if they like.'],wary:['Everything to lose, and nothing to win. What is the catch?'],gentle:['It would not be a fair match.'],fiery:['{foe}? Send me somebody real.']
    }
  };
  const says=(f,x,no)=>{const list=LINES[no][Temper.of(x)];return list[Math.floor((mood(x.id+f.id)+1)/2*list.length)%list.length].replaceAll('{foe}',first(f));};
  // The plain reason next to it.
  function why(f,x,no,{place=0,foePlace=0}={}){
    if(no==='scorn')return 'Ranked #'+foePlace+', and '+first(f)+' is '+(place?'#'+place:'not ranked')+'.';
    const d=E.overall(f)-E.overall(x),won=x.record.win+'–'+x.record.loss;
    return unbeaten(x)?'Unbeaten at '+won+', and wants to stay so.':x.streak>=RULES.run&&d<=RULES.better+RULES.per?'Has won '+x.streak+' in a row, and wants to keep it going.':x.recent.find(r=>r[1]===f.id)?.[2]==='loss'?'Lost to '+first(f)+' last time.':first(f)+' is '+d+' overall better.';
  }
  // Why somebody wants the match, as a reason for reasons.js: [tag, sentence].
  const KEEN={
    fallen:(f,x)=>['Nothing to lose',first(x)+' has lost '+losing(x)+' in a row and takes any match that could turn things around.'],
    name:(f,x)=>['Wants a big name',first(x)+' is '+x.age+', and beating somebody as well known as '+first(f)+' would make a name.'],
    test:(f,x)=>['Asked for this',first(x)+' knows '+first(f)+' is better on paper, and wants the match because of it.']
  };
  return {RULES,LINES,KEEN,answer,says,why};
});
