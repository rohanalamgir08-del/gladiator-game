/* Dilemmas: a short choice every few weeks, at most one at a time. Each says what every answer
   does before you choose, and nothing is left to chance afterwards. The last answer costs no
   money and is taken when the player moves on without choosing.
   save.dilemmas is {now, last, recent}: now is {kind, week, ...ids} or null.
   cal is the calendar of career.js: {eligibility, book, backDown}. All numbers are first guesses. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./morale.js'),require('./world.js'),require('./circuits.js'),require('./schools.js'),require('./vow.js'),require('./marks.js'),require('./supper.js'),require('./spirit.js'),require('./potential.js'),require('./gamble.js'),require('./gate.js'),require('./keepsakes.js'),require('./manner.js'));
  else root.Dilemmas=factory(root.Arena,root.People,root.Economy,root.Morale,root.World,root.Circuits,root.Schools,root.Vow,root.Marks,root.Supper,root.Spirit,root.Potential,root.Gamble,root.Gate,root.Keepsakes,root.Manner);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Mood,W,Ring,House,Vow,Marks,Supper,Spirit,Can,Gamble,Gate,Keep,Manner){
  'use strict';
  const RULES={first:3,gap:4,chance:.35,unlike:3}; // Earliest week, weeks between two, weekly chance after that, and how many kinds pass before one returns.
  const UNFIT={condition:80,stamina:85};           // How a fighter sent out too soon begins.
  const {clamp}=P;
  const own=s=>M.own(s).filter(f=>f.retireWeek===null);
  const isReady=(s,f)=>f.readyWeek<=s.week;
  // Ready, with nothing booked in the next weeks, so time away disturbs no plans.
  const isFree=(s,f)=>isReady(s,f)&&!Mood.booked(s,f);
  const AWAY=2; // Weeks away for a feast or a visit home, this one included.
  const away=(s,f)=>{f.readyWeek=s.week+AWAY;};
  const fans=(s,n)=>{s.school.fans=clamp(s.school.fans+n,5,100);};
  const hidden=(f,t)=>f.hiddenTraits.includes(t);
  function choose(s,list,likely=()=>false){
    if(!list.length)return null;
    const weight=f=>likely(f)?4:1;let x=W.random(s)*list.reduce((a,f)=>a+weight(f),0);
    return list.find(f=>(x-=weight(f))<0)||list[list.length-1];
  }
  const signed=n=>(n>0?'+':'−')+Math.abs(n);
  // "Tavia: morale +5", with what the traits of this fighter make of it.
  const first=f=>f.name.split(' ')[0];
  const feel=(f,n)=>{const x=Mood.effect(f,n);return x?first(f)+'’s morale '+signed(x):'';};
  const list=(...parts)=>{const t=parts.filter(Boolean).join(', ');return t?t[0].toUpperCase()+t.slice(1)+'.':'Nothing changes.';};
  const dn=n=>n+' dn';
  const costs=(s,n)=>M.spare(s)<n?'Not enough budget left after this year’s wages.':'';

  /* Each kind: title; find(s, cal) returns what it is about, or null when it does not fit now;
     text; options, in order, each {label, effect, error, run}. f and g are the fighters named by
     d.fighterId and d.otherId. */
  const KINDS={
    star:{
      title:'A patron wants a star',
      find(s,cal){
        const best=own(s).sort((a,b)=>b.popularity-a.popularity).slice(0,3).filter(f=>f.popularity>=20&&!isReady(s,f)&&f.readyWeek<=s.week+2&&!Mood.booked(s,f));
        const f=choose(s,best);if(!f)return null;
        const open=s.offers.filter(o=>o.week===s.week&&!cal.eligibility(s,f.id,o,true)).sort((a,b)=>Math.abs(E.overall(s.fighters[a.opponentId])-E.overall(f))-Math.abs(E.overall(s.fighters[b.opponentId])-E.overall(f)))[0];
        return open?{fighterId:f.id,offerId:open.id,otherId:open.opponentId,fee:Math.round(30+f.popularity*.6)}:null;
      },
      text:(s,d,f,g)=>'A patron has promised guests a match with '+f.name+', who is still recovering. The opponent would be '+g.name+' ('+E.overall(g)+'), this week.',
      options:(s,d,f,g,cal)=>[
        {label:'Send '+first(f)+' out',effect:list(dn(d.fee)+' once the match is fought',first(f)+' begins with '+UNFIT.condition+' condition and '+UNFIT.stamina+' stamina','recovers a week longer',feel(f,-5)),
          error:cal.eligibility(s,f.id,s.offers.find(o=>o.id===d.offerId),true),
          run(){const ready=f.readyWeek;f.readyWeek=s.week;Object.assign(cal.book(s,f.id,d.offerId),{unfit:{fee:d.fee,ready}});Mood.shift(s,f,'unfit',-5);return f.name+' will fight '+g.name+' this week.';}},
        {label:'Let them recover',effect:list(feel(f,5),'supporters −3'),run(){Mood.shift(s,f,'spared',5);fans(s,-3);return f.name+' stays in the infirmary.';}}
      ]
    },
    bench:{
      title:'A fighter wants a match',
      find(s){const f=choose(s,own(s).filter(f=>isFree(s,f)&&f.promise===null&&Mood.waited(s,f)>=2),f=>E.has(f,'driven')||hidden(f,'ambitious'));return f&&{fighterId:f.id};},
      text:(s,d,f)=>f.name+' has been ready to fight for '+Mood.waited(s,f)+' weeks and asks when the next match will be.',
      options:(s,d,f)=>[
        {label:'Promise a match by week '+(s.week+Mood.RULES.promiseWeeks),effect:list(feel(f,6)+' now','another '+signed(Mood.effect(f,Mood.RULES.kept))+' when they fight',signed(Mood.effect(f,Mood.RULES.broken))+' if you break it'),run(){Mood.promise(s,f);Mood.shift(s,f,'promise',6);return f.name+' will fight by week '+f.promise+'.';}},
        {label:'Ask for patience',effect:list(feel(f,E.has(f,'patient')?-2:-5)),run(){Mood.shift(s,f,'patience',E.has(f,'patient')?-2:-5);return f.name+' will wait.';}}
      ]
    },
    feast:{
      title:'An invitation to a feast',
      find(s){const f=choose(s,own(s).filter(f=>f.popularity>=15&&isFree(s,f)),f=>E.has(f,'showman'));return f&&{fighterId:f.id,fee:25+Math.round(f.popularity*.4)};},
      text:(s,d,f)=>'A rich merchant wants '+f.name+' as the guest of honour at a long feast in the country.',
      options:(s,d,f)=>[
        {label:'Send '+first(f),effect:list('+'+dn(d.fee),first(f)+'’s popularity +6',E.has(f,'showman')?feel(f,5):'','cannot fight this week or next'),
          error:isFree(s,f)?'':'Already has a match booked.',run(){M.pay(s,'choices',d.fee);f.popularity=Math.min(100,f.popularity+6);if(E.has(f,'showman'))Mood.shift(s,f,'feast',5);away(s,f);return f.name+' is away until week '+f.readyWeek+'.';}},
        {label:'Politely decline',effect:list(E.has(f,'showman')?feel(f,-4):''),run(){if(E.has(f,'showman'))Mood.shift(s,f,'snub',-4);return f.name+' stays at the school.';}}
      ]
    },
    bonus:{
      title:'Someone is listening to offers',
      find(s){const f=choose(s,own(s).filter(f=>!hidden(f,'loyal')&&f.contract&&f.morale<80&&E.overall(f)>=60),f=>hidden(f,'ambitious')||hidden(f,'restless'));if(!f)return null;
        // Whoever would want them most, if they were free.
        const by=Object.values(s.schools).filter(h=>h.wealth>=3&&!M.refusal(f,h)).sort((a,b)=>House.score(s,b,f)-House.score(s,a,f))[0];
        return {fighterId:f.id,schoolId:by?.id||null,fee:Math.max(20,f.contract.wage*5)};},
      text:(s,d,f)=>(W.school(s,d.schoolId)?.name||'Another school')+' has been praising '+f.name+' in public. '+first(f)+' asks for a bonus as a sign that you value them too.',
      options:(s,d,f)=>[
        {label:'Pay '+dn(d.fee),effect:list(feel(f,10)),error:costs(s,d.fee),run(){M.pay(s,'choices',-d.fee);Mood.shift(s,f,'bonus',10);return f.name+' is grateful.';}},
        {label:'Refuse',effect:list(feel(f,hidden(f,'ambitious')?-11:-7)),run(){Mood.shift(s,f,'nobonus',hidden(f,'ambitious')?-11:-7);return f.name+' is disappointed.';}}
      ]
    },
    quarrel:{
      title:'A quarrel in the barracks',
      find(s){const all=own(s).filter(f=>isReady(s,f)),f=choose(s,all,f=>E.has(f,'impulsive')||Supper.feuds(s,f).length),g=f&&choose(s,all.filter(x=>x!==f&&!Supper.friends(s,f).some(t=>t.f===x)),x=>Supper.feuds(s,f).some(t=>t.f===x));return g?{fighterId:f.id,otherId:g.id}:null;},
      text:(s,d,f,g)=>f.name+' and '+g.name+' blame each other for a broken training blade, and the whole barracks is watching.',
      options:(s,d,f,g)=>[[f,g],[g,f]].map(([a,b])=>({label:'Side with '+first(a),effect:list(feel(a,5),feel(b,-7),Supper.tie(s,a,b)?'':'they may stop speaking'),run(){Mood.shift(s,a,'backed',5);Mood.shift(s,b,'blamed',-7);return 'You side with '+a.name+'.'+(Supper.sided(s,a,b)?' '+b.name+' will not sit near them any more.':'');}})).concat(
        {label:'Extra drills for both',effect:list(feel(f,-3),feel(g,-3),'both gain 10 XP'),run(){for(const x of [f,g]){Mood.shift(s,x,'drills',-3);x.xp+=10;}return f.name+' and '+g.name+' drill until sunset.';}})
    },
    challenge:{
      title:'A public challenge',
      find(s,cal){
        const pairs=[];
        for(const f of own(s))for(const id of Object.keys(f.met)){
          const g=s.fighters[id];if(g.status!=='active'||g.schoolId===s.school.id||s.offers.some(o=>o.opponentId===id)||Math.abs(E.overall(f)-E.overall(g))>14)continue;
          // On the highest circuit open to both.
          const open=s.offers.filter(o=>o.week>s.week&&!cal.eligibility(s,f.id,{...o,opponentId:id})).sort((a,b)=>(Ring.LEVELS[b.circuit]?b.circuit:0)-(Ring.LEVELS[a.circuit]?a.circuit:0))[0];
          if(open)pairs.push({fighterId:f.id,otherId:id,offerId:open.id,week:open.week,heat:P.grudge(f,id)+House.heat(s,s.school,W.school(s,g.schoolId))/2});
        }
        const most=Math.max(...pairs.map(p=>p.heat));
        const p=choose(s,pairs.filter(p=>p.heat===most));return p&&{fighterId:p.fighterId,otherId:p.otherId,offerId:p.offerId,on:p.week};
      },
      text:(s,d,f,g)=>{const [w,l]=f.met[g.id]||[0,0];return g.name+' ('+E.overall(g)+') tells a full market square that '+f.name+' ('+E.overall(f)+') was lucky last time. '+first(f)+(w===l?' is level':w>l?' leads':' trails')+' '+w+'–'+l+' in their meetings.';},
      options:(s,d,f,g,cal)=>[
        {label:'Accept for week '+d.on,effect:list('a grudge match is booked','its crowd takings are '+Math.round(Math.min(3,P.grudge(f,g.id)+1+(House.feud(s,s.school,W.school(s,g.schoolId))?1:0))*M.GRUDGE_CROWD*100)+'% higher'),
          error:cal.eligibility(s,f.id,{...s.offers.find(o=>o.id===d.offerId),opponentId:g.id}),
          run(){s.offers.find(o=>o.id===d.offerId).opponentId=g.id;cal.book(s,f.id,d.offerId).challenge=true;return f.name+' will face '+g.name+' in week '+d.on+'.';}},
        {label:'Ignore it',effect:list(feel(f,-4),'supporters −3'),run(){cal.backDown(s,f);return 'The square laughs, and then forgets.';}}
      ]
    },
    openDay:{
      title:'The town at your gate',
      find:s=>s.school.fans<85?{fee:40}:null,
      text:()=>'Townspeople ask to watch your fighters train for a day. You would have to pay for guards, benches and bread.',
      options:(s,d)=>[
        {label:'Open the gates for '+dn(d.fee),effect:list('supporters +8'),error:costs(s,d.fee),run(){M.pay(s,'choices',-d.fee);fans(s,8);return 'The yard is full of cheering children.';}},
        {label:'Keep them closed',effect:list('supporters −3'),run(){fans(s,-3);return 'The crowd drifts away.';}}
      ]
    },
    leave:{
      title:'News from home',
      find(s){const f=choose(s,own(s).filter(f=>isFree(s,f)));return f&&{fighterId:f.id};},
      text:(s,d,f)=>'There is a wedding in '+f.name+'’s family, and '+first(f)+' asks for time away.',
      options:(s,d,f)=>[
        {label:'Let them go',effect:list(feel(f,8),'cannot fight this week or next'),error:isFree(s,f)?'':'Already has a match booked.',run(){Mood.shift(s,f,'leave',8);away(s,f);return f.name+' is away until week '+f.readyWeek+'.';}},
        {label:'Keep them here',effect:list(feel(f,-7)),run(){Mood.shift(s,f,'noleave',-7);return f.name+' stays, unhappily.';}}
      ]
    }
  };
  // Somebody of the player's has sworn a vow. It comes before anything else, once for each, and never out of turn.
  const VOW={
    title:'A vow at the altar',
    find(s){const f=own(s).find(f=>Vow.open(f)&&!f.vow.asked);return f?{fighterId:f.id}:null;},
    text:(s,d,f)=>f.name+' has carved a vow into a tablet at the school’s altar.',
    options:(s,d,f)=>[
      {label:'Read it to the crowd',effect:list(feel(f,Vow.RULES.backed),'supporters +'+Vow.RULES.cheerBacked+' if it is kept',signed(Vow.RULES.booed)+' each time you get in its way'),run(){Object.assign(f.vow,{asked:true,backed:true});Mood.shift(s,f,'vowBacked',Vow.RULES.backed);return 'The whole town has heard what '+f.name+' has sworn.';}},
      {label:'Keep it inside the school',effect:list('supporters +'+Vow.RULES.cheer+' if it is kept'),run(){f.vow.asked=true;return f.name+' has sworn to '+Vow.short(s,f)+'.';}}
    ]
  };
  // Somebody of the player's has become worth far more than the contract pays. At most once a year for each.
  const RAISE={morale:8,refused:-8,ambitious:-13};
  const PAY={
    title:'Worth more than this',
    find(s){const f=own(s).map(f=>[f,M.raise(s,f)]).filter(([,r])=>r).sort((a,b)=>b[1].usual-b[0].contract.wage-a[1].usual+a[0].contract.wage)[0]?.[0];return f?{fighterId:f.id}:null;},
    text(s,d,f){const r=M.raise(s,f);return f.name+' earns '+dn(f.contract.wage)+' a week, to the end of year '+f.contract.until+'. Somebody of '+E.overall(f)+' overall with their name could ask for '+dn(r.usual)+' today, and '+first(f)+' knows it.';},
    options(s,d,f){
      const r=M.raise(s,f),no=hidden(f,'ambitious')?RAISE.ambitious:RAISE.refused,done=()=>{f.contract.asked=P.yearOf(s.week);};
      return [
        {label:'Pay '+dn(r.wage)+' a week',effect:list(feel(f,RAISE.morale),'for the rest of the contract','they will remember it'),error:r.error,run(){done();f.contract.wage=r.wage;delete f.contract.refused;Mood.shift(s,f,'raise',RAISE.morale);return f.name+' now earns '+dn(r.wage)+' a week.';}},
        {label:'A contract is a contract',effect:list(feel(f,no),M.raised(s,f)?'you raised them, but they will charge you for their fame when it ends':'they will ask for more when it ends'),run(){done();f.contract.refused=true;Mood.shift(s,f,'noraise',no);return f.name+' nods, and says nothing.';}}
      ];
    }
  };
  // The crowd has begun to call one of the player's something. Once for each, like a vow.
  const NAME={
    title:'The crowd has a name for them',
    find(s){const f=own(s).find(Marks.famous);return f?{fighterId:f.id,names:Marks.names(s,f)}:null;},
    text:(s,d,f)=>'They shout for '+f.name+' at the gate, but cannot agree on what. Which name do you paint on the wall?',
    options:(s,d,f)=>d.names.map(k=>({label:first(f)+' '+Marks.NAMES[k].name,effect:'Because '+Marks.NAMES[k].why+'. Popularity +'+Marks.RULES.nick.popularity+'.',run(){W.named(s,f,k);return 'From today on, the crowd shouts for '+first(f)+' '+Marks.NAMES[k].name+'.';}}))
  };
  // One of the player's has fallen into a slump. It is asked at once, once for each slump, whatever else has been asked lately.
  const {rest,risk,slump}=Spirit.RULES;
  const SLUMP={
    title:'A slump',
    find(s){const f=own(s).find(f=>Spirit.inSlump(f)&&!f.turn[3]);return f?{fighterId:f.id}:null;},
    text:(s,d,f)=>f.name+' has lost all confidence. In a slump they fight '+-E.TURNING.slump+' overall below their best and hardly improve. Left alone it passes in '+(f.turn[1]-s.week)+' weeks.',
    options:(s,d,f)=>[
      {label:'Send them away to rest',effect:'The slump ends today. They cannot fight for '+rest.weeks+' weeks, and come back a little unsure.',error:Mood.booked(s,f)?'Already has a match booked.':'',run(){Spirit.rest(f,s.week);Keep.keep(s,f,'rest');return f.name+' is away until week '+f.readyWeek+', and out of the slump.';}},
      {label:'Gamble on a big match',effect:'Their next match with somebody at least '+risk.gap+' overall stronger decides. A win ends the slump and makes them sure of themselves'+(Can.settled(f)?'':': potential '+signed(risk.won))+'. A loss makes it '+risk.longer+' weeks longer'+(Can.settled(f)?'':': potential '+signed(risk.lost))+'.',run(){Spirit.gamble(f);return f.name+' waits for a stronger opponent.';}},
      {label:'Let them fight on',effect:'Any win ends it.'+(Can.settled(f)?'':' If it has to pass by itself, potential '+signed(slump.late)+'.'),run(){return f.name+' will fight through it.';}}
    ]
  };
  // One of the player's has come to a crossroads in how they fight; see manner.js.
  const HEARD=3,UNHEARD=-3; // Morale, for getting the road they would have taken and the other one.
  const STYLE={
    title:(s,d,f)=>({hurt:'The same defeat again',age:'The legs are going',run:'It works. What now?'}[f.ways.open]),
    find(s){const f=own(s).find(f=>f.ways?.open);return f?{fighterId:f.id}:null;},
    text(s,d,f){
      const {kind,top,low}=Manner.roads(f),name=E.Styles.title(Manner.code(f)).toLowerCase();
      return kind==='hurt'?f.name+', a '+name+', keeps losing to '+Manner.against(low)+'. It is time to decide what kind of fighter '+first(f)+' should be.':
        kind==='age'?f.name+' is '+f.age+', and has always lived off going forward. The others are quicker now.':
        f.name+', a '+name+', has won '+f.streak+' in a row, and has time to work on something. '+first(f)+' does most with '+Manner.WORDS[top]+', and likes '+Manner.against(low)+' least.';
    },
    options(s,d,f){
      const {kind,top,low}=Manner.roads(f),would=Manner.own(f),strong=Manner.WORDS[top],mood=r=>feel(f,r===would?HEARD:UNHEARD),go=(r,text)=>()=>{
        const x=Manner.take(f,r,s.week);W.restyle(s,f,x);
        return text+(x?' '+first(f)+' is a '+E.Styles.title(x.to).toLowerCase()+' now.':'');
      };
      const weak=low==='careful'?['walks into counters less often','walks into counters more often']:low==='feet'?['gets the distance they want more often','is kept at the wrong distance more often']:['the '+Manner.against(low)+' of others get through less often','the '+Manner.against(low)+' of others get through more often'];
      const roads=[
        {road:'deepen',label:kind==='age'?'Keep going forward':'Get even better at '+strong,effect:list(first(f)+'’s own '+strong+' land more often',kind==='age'?'loses the fight for the distance more often':weak[1],mood('deepen')),said:first(f)+' works on '+strong+' until nobody wants to stand in front of them.'},
        {road:'mend',label:kind==='age'?'Learn to wait':low==='careful'?'Stop walking into counters':low==='feet'?'Work on the legs':'Learn to deal with '+Manner.against(low),effect:list(kind==='age'?'starts fewer exchanges, counters more and walks into fewer counters':weak[0],first(f)+'’s own '+strong+' land less often',mood('mend')),said:kind==='age'?first(f)+' spends the mornings standing still, and learning to like it.':first(f)+' spends weeks on nothing else.'}
      ].map(x=>({...x,run(){Mood.shift(s,f,x.road===would?'ownway':'otherway',x.road===would?HEARD:UNHEARD);return go(x.road,x.said)();}}));
      const theirs=roads.find(x=>x.road===would);
      return [...roads,{label:'Let '+first(f)+' decide',effect:'They would choose “'+theirs.label+'”.',run:go(would,theirs.said)}];
    }
  };
  const kindOf=kind=>kind==='style'?STYLE:kind==='slump'?SLUMP:kind==='vow'?VOW:kind==='name'?NAME:kind==='raise'?PAY:Object.hasOwn(KINDS,kind)?KINDS[kind]:null;
  const start=()=>({now:null,last:0,recent:[]});
  // The open dilemma ready to show, or null. One about somebody who has since left is dropped.
  function current(s,cal){
    const d=s.dilemmas.now;if(!d)return null;
    if(d.kind==='gamble'){const q=Gamble.question(s,cal);return q&&{kind:d.kind,...q};}
    if(d.kind==='gate'){const q=Gate.question(s,cal);return q&&{kind:d.kind,...q};}
    const k=kindOf(d.kind),person=id=>Object.hasOwn(s.fighters,id||'')?s.fighters[id]:null,f=person(d.fighterId),g=person(d.otherId);
    const gone=d.fighterId&&!own(s).includes(f)||d.otherId&&(d.kind==='quarrel'?!own(s).includes(g):g?.status!=='active');
    const offer=d.offerId&&s.offers.find(o=>o.id===d.offerId);
    if(!k||gone||d.kind==='slump'&&!Spirit.inSlump(f)||d.kind==='style'&&!f.ways?.open||d.kind==='vow'&&!Vow.open(f)||d.kind==='name'&&f.nick||d.kind==='raise'&&!M.raise(s,f)||d.offerId&&!offer||d.kind==='star'&&offer.opponentId!==d.otherId||g&&d.kind==='challenge'&&g.schoolId===s.school.id)return null;
    return {kind:d.kind,title:typeof k.title==='function'?k.title(s,d,f):k.title,text:k.text(s,d,f,g),people:[f,g].filter(Boolean).map(x=>x.id),options:k.options(s,d,f,g,cal)};
  }
  function answer(s,index,cal){
    const d=current(s,cal),option=d?.options[index];
    if(!option)throw Error('There is nothing to decide.');
    if(option.error)throw Error(option.error);
    // Whoever will remember it says so at once.
    const had=new Map(own(s).map(f=>[f,f.keeps.length?f.keeps[f.keeps.length-1]:null]));
    s.dilemmas.now=null;const text=option.run();
    const told=[...had].filter(([f,last])=>f.keeps.length&&f.keeps[f.keeps.length-1]!==last).map(([f])=>first(f)+' will remember this.');
    return text+(told.length?' '+told.join(' '):'');
  }
  // The week ends without an answer: the last option is taken. Returns a line of news, or ''.
  function lapse(s,cal){
    const d=current(s,cal);if(!d){s.dilemmas.now=null;return '';}
    const last=d.options.length-1,{label,quiet}=d.options[last];
    if(quiet){answer(s,last,cal);return '';}
    return d.title+': you gave no answer, so the choice was “'+label+'”. '+answer(s,last,cal);
  }
  // Perhaps brings a new dilemma at the start of a week.
  function pose(s,cal){
    const x=s.dilemmas;
    if(x.now)return;
    const low=SLUMP.find(s);if(low){x.now={kind:'slump',week:s.week,...low};Spirit.asked(s.fighters[low.fighterId]);return;}
    if(Gamble.due(s,cal)){x.now={kind:'gamble',week:s.week};return;} // Its weeks are its own; see gamble.js.
    if(Gate.due(s,cal)){x.now={kind:'gate',week:s.week};return;}
    if(s.week<RULES.first||x.last&&s.week-x.last<RULES.gap)return;
    for(const [kind,k] of [['vow',VOW],['style',STYLE],['name',NAME],['raise',PAY]]){const found=k.find(s);if(found){Object.assign(x,{now:{kind,...found},last:s.week});return;}}
    if(W.random(s)>=RULES.chance)return;
    const kinds=Object.keys(KINDS).filter(k=>!x.recent.includes(k));
    while(kinds.length){
      const kind=kinds.splice(Math.floor(W.random(s)*kinds.length),1)[0],found=KINDS[kind].find(s,cal);
      if(!found)continue;
      Object.assign(x,{now:{kind,...found},last:s.week,recent:[kind,...x.recent].slice(0,RULES.unlike)});return;
    }
  }
  return {RULES,UNFIT,KINDS,VOW,NAME,PAY,SLUMP,STYLE,start,current,answer,lapse,pose};
});
