/* Gamble recruits: a fighter with a name knocks at the gate, for a reason. Two long stories, one at a time. gate.js
   decides when somebody knocks, and who. Small schools gain the most.
   secret  a fallen fighter: a legend past their best, somebody still among the best, or an ordinary one. People accuse
           them of having sold a match they really lost. Whether they did is decided when they knock, and hidden.
           They arrive in a slump.
   diva    a star whom nobody can stand, and always one of the best. Asks for something every few weeks, and what pleases them usually costs
           morale at the table. Bitter enough, they walk out.
   Both are real people from the world, with their own past. Their questions are asked through dilemmas.js.
   save.gamble  {last, count, now}: the week the last story ended, how many there were, and the story being told or null:
     {kind, id, foe, truth: 1 when they did sell it, trust, step, next: week of the next question, since, late: a week
      by which something must happen, asked: demands made, ask: the open one, mate, bout: id of the rematch,
      from: the school that threw them out, end: how it ended, up: what that brought}
   Uses the randomness of the save and no browser. All numbers are first guesses. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./morale.js'),require('./world.js'),require('./schools.js'),require('./life.js'),require('./temper.js'),require('./titles.js'));
  else root.Gamble=factory(root.Arena,root.People,root.Economy,root.Morale,root.World,root.Schools,root.Life,root.Temper,root.Titles);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Mood,W,House,Life,Temper,Belt){
  'use strict';
  const RULES={
    overall:{secret:[66,91],diva:[82,94]},oldest:{secret:36,diva:33}, // How good they are, and how old at most.
    faded:{age:31,below:4},rare:82,    // A legend past their best is this old and this far below it. From here somebody is still among the best.
    pay:{secret:.5,trial:.25,diva:.5},weeks:3,half:2,rich:{back:.75,most:14}, // Part of the usual wage, how many weeks of it signing costs, and for how many years a diva takes half. rich: the part of their cost that comes back, and the most, in weeks of the usual wage.
    trust:{open:2,trial:0,front:-1,alone:1,burn:2,read:-2},
    ledger:{after:7,matches:2,least:60,most:160,wages:6},
    rematch:{after:3,wait:10,other:4,sure:7}, // Weeks before it, weeks to find a date, when anybody else will do, and confidence for each trust.
    bribe:{wages:8,least:100,most:400},
    every:3,asks:5,walks:14,ultimatum:[28,2], // Weeks between demands, how many in all, the morale at which a diva leaves, and at which a teammate has had enough, once this many were made.
    beneath:8,day:3,                   // How much weaker an opponent is too weak for a diva, and what a good or bad day adds.
    prize:{reputation:[3,12],fans:[6,14],fame:12,gift:[78,87]} // For winning it all: for the best school, and for the last.
  };
  const PROUD=['proud','boastful','fiery'];
  const {clamp}=P,first=f=>f.name.split(' ')[0],dn=n=>n+' dn',signed=n=>(n>0?'+':'−')+Math.abs(n);
  const list=(...parts)=>{const t=parts.filter(Boolean).join(', ');return t?t[0].toUpperCase()+t.slice(1)+'.':'Nothing changes.';};
  const own=s=>M.own(s),mates=(s,f)=>own(s).filter(x=>x!==f);
  const roll=(s,lo,hi)=>lo+Math.floor(W.random(s)*(hi-lo+1));
  const start=()=>({last:0,count:0,now:null});
  const current=s=>s.gamble?.now||null;
  const person=s=>s.fighters[current(s).id];
  // Where the school stands, from 0 for the best to 1 for the last.
  function small(s){const all=M.schoolRankings(s);return all.indexOf(s.school)/Math.max(1,all.length-1);}
  const share=(s,[top,last])=>top+(last-top)*small(s);
  const fans=(s,n)=>{s.school.fans=clamp(s.school.fans+n,5,100);};
  const feel=(s,f,reason,n)=>Mood.shift(s,f,reason,n);
  const table=(s,f,n)=>{for(const x of mates(s,f))feel(s,x,n>0?'dealt':'spoiled',n);};
  const fame=(f,n)=>{f.popularity=Math.min(100,f.popularity+n);};
  const tell=(s,text,ids)=>W.news(s,text,ids,true);

  /* ---- Who knocks ---- */
  const holds=(s,f)=>Belt.KEYS.some(k=>s.titles[k].holder===f.id||[s.titles[k].bout?.a,s.titles[k].bout?.b].includes(f.id));
  function able(s,cal,kind){
    const [lo,hi]=RULES.overall[kind];
    return Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId!==s.school.id&&f.retireWeek===null&&f.age<=RULES.oldest[kind]&&E.overall(f)>=lo&&E.overall(f)<=hi&&
      !holds(s,f)&&!f.moves.some(m=>m.schoolId===s.school.id)&&!s.bookings.some(b=>b.status==='booked'&&[b.fighterId,b.opponentId].includes(f.id))&&!cal.playing(s,f.id));
  }
  // The match people say was sold: the last one that cost a title, or else their latest defeat.
  function sold(s,f){
    const lost=f.recent.filter(r=>r[2]==='loss'&&s.fighters[r[1]].status==='active'&&s.fighters[r[1]].retireWeek===null&&s.fighters[r[1]].schoolId!==s.school.id);
    const belt=Belt.reigns(s,x=>x.id===f.id).filter(r=>r.how==='lost').sort((a,b)=>b.to-a.to)[0],title=belt&&lost.find(r=>r[0]===belt.to);
    return title?{foe:title[1],title:belt.key}:lost[0]?{foe:lost[0][1],title:null}:null;
  }
  // Whoever has nowhere else to go comes cheap, even while another school still holds the contract it is about to end.
  const terms=(s,f,part,years=1)=>M.terms(s,{...f,schoolId:null},years,{extra:part-1,weeks:RULES.weeks});
  // From when a diva with a longer contract gets the usual wage: {from: year, wage}.
  const full=(t,years)=>({from:t.until-years+RULES.half+1,wage:t.usual});
  // Which of the three sorts of fallen fighter this one is.
  const sort=f=>f.age>=RULES.faded.age&&f.peak-E.overall(f)>=RULES.faded.below?'faded':E.overall(f)>=RULES.rare?'rare':'plain';
  // Everybody who could knock now, at a price the player can pay.
  function candidates(s,kind,cal){
    const part=kind==='secret'?RULES.pay.trial:RULES.pay.diva,people=able(s,cal,kind).filter(f=>(kind==='diva'?PROUD.includes(Temper.of(f)):sold(s,f)&&!f.turn)&&!terms(s,f,part).error);
    if(kind==='diva')return people;
    // Best of all somebody whose full offer the player can pay too.
    const some=people.filter(f=>!terms(s,f,RULES.pay.secret,2).error);return some.length?some:people;
  }
  // Brings one of them to the gate. Returns whether there was anybody.
  function knock(s,cal,kind){
    const x=s.gamble??=start();let people=candidates(s,kind,cal);if(x.now||!people.length)return false;
    // Each sort of fallen fighter is as likely as the others, whatever their number, and former champions come first.
    if(kind==='secret'){const sorts=[...new Set(people.map(sort))],one=sorts[Math.floor(W.random(s)*sorts.length)];people=people.filter(f=>sort(f)===one);const champions=people.filter(f=>sold(s,f).title);if(champions.length)people=champions;}
    const f=people[Math.floor(W.random(s)*people.length)],match=kind==='secret'?sold(s,f):null,from=f.schoolId;
    if(from)W.leave(s,f,kind==='secret'?'scandal':'temper');
    f.bid=null;x.count++;
    x.now={kind,id:f.id,foe:match?.foe||null,title:match?.title||null,truth:kind==='secret'&&W.random(s)<.5?1:0,trust:0,step:'knock',next:s.week,since:s.week,from,asked:[]};
    if(kind==='secret'){f.tale='hated';Life.add(f,s.week,'accused',match.foe);}
    W.news(s,f.name+(kind==='secret'?' is accused of having sold the match against '+s.fighters[match.foe].name:' has quarrelled with everybody')+(from?', and '+W.school(s,from).name+' throws them out.':'.'),[f.id],false);
    return true;
  }
  // Turned away. Somebody else takes the chance.
  function refuse(s){
    const x=current(s),f=person(s),home=Object.values(s.schools).filter(h=>h.id!==x.from&&House.canSign(s,h,f)).sort((a,b)=>House.score(s,b,f)-House.score(s,a,f))[0];
    if(home)W.sign(s,f,home,1);
    close(s);return first(f)+' walks on into the night.'+(home?' By morning '+home.name+' has let them in.':'');
  }
  function admit(s,cal,part,years,trust){
    const x=current(s),f=person(s),t=terms(s,f,part,years);
    if(t.fee)M.pay(s,'fees',-t.fee);cal.join(s,f.id,years,t.wage);f.contract.until=t.until;
    if(x.kind==='diva'&&years>RULES.half)f.contract.then=full(t,years);
    Object.assign(x,{trust,step:x.kind==='secret'?'supper':'ask',next:s.week+2,since:s.week});
    if(x.kind==='secret'){f.confidence=8;f.turn=['slump',s.week+20,null];Life.add(f,s.week,'slump',null);fans(s,-3);}
    else{f.tale='villain';table(s,f,-3);}
    return f.name+' has a bed at your school.';
  }
  function close(s){const x=s.gamble;x.last=s.week;x.now=null;}
  function gone(s,f,why){s.bookings=s.bookings.filter(b=>!(b.status==='booked'&&[b.fighterId,b.opponentId].includes(f.id)));W.leave(s,f,why);}

  /* ---- How it ends ---- */
  function finish(s,end){
    const x=current(s),f=person(s);x.end=end;x.step='end';x.next=s.week;
    if(end!=='won')return;
    const {reputation,fans:cheer,fame:known,gift}=RULES.prize,p=small(s),up={reputation:Math.round(share(s,reputation)),fans:Math.round(share(s,cheer)),ids:[]};
    s.school.reputation=clamp(s.school.reputation+up.reputation,0,100);fans(s,up.fans);fame(f,known);
    // Young people who want to be where it happened. They wait at the gate like anybody else, and have not signed.
    for(let n=p>.6?2:p>.25?1:0;n>0;n--)up.ids.push(W.newcomer(s,{region:s.school.region,level:3},roll(s,18,20),roll(s,...gift)).id);
    for(const id of up.ids)s.fighters[id].scouted=true;
    x.up=up;Life.add(f,s.week,x.kind==='secret'?'redeemed':'proved',null);
    tell(s,f.name+' has made your school the talk of the empire.',[f.id]);
  }
  const NAMES={beloved:'The one they were wrong about',villain:'The villain who won',mystery:'Nobody will ever know',hated:'Hated, and unbeaten'};
  const ENDS={
    won:(s,x,f)=>[x.kind==='diva'?(warm(s,f)?'A winner, and home for supper':'A winner, at a table that is not speaking'):NAMES[f.tale]||NAMES.hated,
      x.kind==='diva'?(warm(s,f)?'The whole arena boos '+f.name+', who blows it kisses. Then they hang the palm branch over the cook’s door and ask, quietly, if there is any soup left.':f.name+' looks for your table in the stands. Some of the seats are empty.')
        :f.tale==='beloved'?f.name+' points at you across the sand. The whole arena knows by now who opened the gate.':f.tale==='villain'?'Everybody knows what '+first(f)+' did. Nobody can say they did not win it back.':'The taverns will argue about that old match for forty years. You burned the only answer.'],
    lost:(s,x,f)=>x.kind==='diva'?[warm(s,f)?'They lost, and stayed':'They lost, loudly',warm(s,f)?f.name+' comes home expecting packed bags. The table has kept a chair free. “Next year,” says '+first(f)+'. “Next year.”':f.name+' blames the sand, the sun and the school. Nobody at the table looks up.']:['One step short',f.name+' does not win it back, but goes looking for you afterwards, and shakes your hand for a long time.'],
    left:(s,x,f)=>['Gone by morning','The bed is made, the armor is gone, and so is the cash box. '+f.name+' trusted you, until you read that page aloud.'],
    sold:(s,x,f)=>['You took the silver',f.name+' waits at the gate in full armor until it is dark. Then they understand. You have done what the whole world said they had done.'],
    traded:(s,x,f)=>['Sold','You can hear '+f.name+' explaining to the driver how to hold the reins. Then it is very quiet in the yard.'],
    quiet:(s,x,f)=>['A quiet ending',x.kind==='diva'?f.name+' has run out of things to ask for. It turns out that they like it here, and they have told nobody.':'People find something new to shout about. '+f.name+' is one of your fighters now, and that is enough.'],
    walked:(s,x,f)=>[first(f)+' walks out','In the middle of supper, with your best cups. '+f.name+' will tell everybody that you begged.'],
    chose:(s,x,f)=>['The table chooses',f.name+' packs in silence, for once. At the gate they turn round, look at the window of their room, and go.'],
    away:(s,x,f)=>['The story ends elsewhere',f.name+' has left your school, and whatever happens next happens to somebody else.']
  };
  const warm=(s,f)=>{const all=mates(s,f);return !all.length||all.reduce((a,x)=>a+(x.morale??50),0)/all.length>=45;};

  /* ---- What the disgraced one asks of you ---- */
  const clue=(x,f,alone)=>x.truth?(alone?'“Would it change anything?” '+first(f)+' looks at the door while saying it.':'“I lost. That is what happened.” '+first(f)+' leaves the food.')
    :(alone?'“No.” A long silence. “You are the first one who asked.”':'“No. And I am tired of saying it.” '+first(f)+' leaves the food.');
  const price=f=>clamp(M.wage(f)*RULES.ledger.wages,RULES.ledger.least,RULES.ledger.most),bribe=f=>clamp(M.wage(f)*RULES.bribe.wages,RULES.bribe.least,RULES.bribe.most);
  const short=(s,n)=>M.spare(s)<n?'Not enough budget left after this year’s wages.':'';
  function reveal(s,mine){
    const x=current(s),f=person(s),foe=s.fighters[x.foe];x.known=true;
    if(x.truth){
      f.tale='villain';fame(f,6);fans(s,mine?-8:-4);feel(s,f,'exposed',mine?-15:-8);Life.add(f,s.week,'guilty',x.foe);
      tell(s,'The ledger is read aloud: '+f.name+' did take silver to lose against '+foe.name+'.',[f.id]);
      if(mine){x.trust+=RULES.trust.read;f.confidence=Math.max(0,(f.confidence??50)-15);
        if(x.trust<0){const n=Math.min(60,Math.max(0,s.school.money));if(n)M.pay(s,'choices',-n);gone(s,f,'own');finish(s,'left');return 'It is '+first(f)+'’s name. By morning they are gone.';}}
      return 'It is '+first(f)+'’s name.'+(mine?' You read it out before you could stop yourself.':' A rival school buys it and nails it to the arena door.');
    }
    f.tale='beloved';fame(f,mine?10:6);fans(s,mine?8:3);feel(s,f,'cleared',mine?15:6);f.confidence=Math.max(f.confidence??50,mine?75:60);x.trust+=mine?2:0;Life.add(f,s.week,'cleared',x.foe);
    tell(s,'The ledger is read aloud: the umpire was paid, and '+f.name+' knew nothing.',[f.id]);
    return 'It is the umpire’s name, not '+first(f)+'’s.'+(mine?' The whole arena gets to its feet.':' A rival school bought it to ruin you, and tries to hide it too late.');
  }
  // The confidence somebody takes into the match, for how you have treated them.
  const sureness=(x,f)=>Math.round(clamp(x.kind==='diva'?(f.morale-45)/2:Math.max(0,x.trust)*RULES.rematch.sure,0,28));
  // Somebody to win it back from, and a date that suits both: [offer, opponent].
  function rematch(s,cal){
    const x=current(s),f=person(s),free=g=>g.status==='active'&&g.retireWeek===null&&g.schoolId!==s.school.id&&!s.offers.some(o=>o.opponentId===g.id);
    const when=g=>s.offers.filter(o=>o.week>s.week&&!cal.eligibility(s,f.id,{...o,opponentId:g.id})).sort((a,b)=>b.circuit-a.circuit||a.week-b.week)[0];
    const foes=x.foe?[s.fighters[x.foe]]:[];
    if(!x.foe||s.week>=x.late-RULES.rematch.wait+RULES.rematch.other)foes.push(...Object.values(s.fighters).filter(g=>g.id!==x.foe&&g.schoolId&&E.overall(g)>=E.overall(f)-3&&E.overall(g)<=E.overall(f)+5).sort((a,b)=>b.rating-a.rating).slice(0,12));
    for(const g of foes.filter(free)){const o=when(g);if(o)return [o,g];}
    return null;
  }
  const SORTS={
    faded:f=>' The older ones still remember them at '+f.peak+'. Today it is '+E.overall(f)+'.',
    rare:()=>' Without that you could never sign them.',
    plain:()=>' They were never the best of their time, and nobody will tell you otherwise.'
  };
  const SECRET={
    knock:{
      title:'A knock at night',
      text(s,x,f){const foe=s.fighters[x.foe];return f.name+' ('+E.overall(f)+') stands at the gate. They lost '+(x.title?'the title of '+Belt.champion(x.title):'a match')+' to '+foe.name+', and people say they were paid for it. '+(x.from?W.school(s,x.from).name+' threw them out, and every':'Every')+' other gate is shut.'+SORTS[sort(f)](f);},
      options(s,x,f,cal){
        const open=terms(s,f,RULES.pay.secret,2),trial=terms(s,f,RULES.pay.trial),deal=t=>dn(t.fee)+' to sign, '+dn(t.wage)+' a week until the end of year '+t.until;
        return [
          {label:'Open the gate',effect:list(deal(open),'half their usual pay','they arrive in a slump','supporters −3'),error:open.error,run:()=>admit(s,cal,RULES.pay.secret,2,RULES.trust.open)},
          {label:'Open it, on trial',effect:list(deal(trial),first(f)+' will remember that','they arrive in a slump','supporters −3'),error:trial.error,run:()=>admit(s,cal,RULES.pay.trial,1,RULES.trust.trial)},
          {label:'Leave it shut',effect:'Nothing to pay, nothing to risk.',run:()=>refuse(s)}
        ];
      }
    },
    supper:{
      title:'Nobody talks at supper',
      text:(s,x,f)=>'Everybody at the table is thinking the same question about '+f.name+': did they sell that match?',
      options(s,x,f){
        const next=(trust,text)=>{x.trust+=trust;x.step='ledger';x.next=x.since+RULES.ledger.after;tell(s,text,[f.id]);return text;},{front,alone}=RULES.trust;
        return [
          {label:'Ask in front of everyone',effect:list(first(f)+'’s morale −6','everybody else +3'),run(){feel(s,f,'shamed',-6);table(s,f,3);return next(front,clue(x,f,false));}},
          {label:'Ask alone, afterwards',effect:list(first(f)+'’s morale +6','the others learn nothing'),run(){feel(s,f,'heard',6);return next(alone,clue(x,f,true));}},
          {label:'Do not ask',effect:list(first(f)+'’s morale +2','everybody else −2'),run(){feel(s,f,'heard',2);table(s,f,-2);return next(0,first(f)+' looks up for the first time all evening, and takes the bread.');}}
        ];
      }
    },
    ledger:{
      title:'A man with a ledger',
      text:(s,x,f)=>'A stranger says his book shows who was paid for '+f.name+'’s match against '+s.fighters[x.foe].name+'. It costs '+dn(price(f))+', and he will not say what is in it.',
      options(s,x,f){
        const n=price(f),after=text=>{if(!x.end){x.step='rematch';x.next=s.week+RULES.rematch.after;x.late=s.week+RULES.rematch.wait;}return text;};
        return [
          {label:'Buy it and read it to the crowd',effect:'−'+dn(n)+'. If they are innocent, the crowd will love them. If not, everybody hears it from you.',error:short(s,n),run(){M.pay(s,'choices',-n);return after(reveal(s,true));}},
          {label:'Buy it and burn it unread',effect:'−'+dn(n)+', '+first(f)+'’s morale +12. Nobody will ever know, and neither will you.',error:short(s,n),run(){M.pay(s,'choices',-n);x.trust+=RULES.trust.burn;f.tale='mystery';feel(s,f,'burned',12);Life.add(f,s.week,'burned',null);return after(first(f)+' watches until the last page is ash. “You could have looked,” they say. “I know,” you say.');}},
          {label:'Send him away',effect:'Costs nothing. He will sell it to a rival school, which will read it aloud.',run:()=>after(reveal(s,false))}
        ];
      }
    },
    rematch:{
      title:'A chance to win it back',
      text(s,x,f,cal){const [o,g]=rematch(s,cal)||[];return g?g.name+' ('+E.overall(g)+') '+(g.id===x.foe?'will meet '+f.name+' again':'says it louder than anybody, and will meet '+f.name)+' in week '+o.week+'. The same evening a stranger offers you '+dn(bribe(f))+' if '+first(f)+' never turns up.':'No date suits both of them yet.';},
      options(s,x,f,cal){
        const [o,g]=rematch(s,cal)||[],p=RULES.prize,sure=sureness(x,f);
        return [
          {label:'Book the match',effect:list('a win brings reputation +'+Math.round(share(s,p.reputation)),'supporters +'+Math.round(share(s,p.fans)),small(s)>.25?'and young talent to your gate':'',sure?first(f)+' trusts you: confidence +'+sure:'they do not quite trust you'),error:o?'':'No date suits both of them.',
            run(){o.opponentId=g.id;const b=cal.book(s,f.id,o.id);b.challenge=true;Object.assign(x,{step:'bout',bout:b.id});f.confidence=clamp((f.confidence??50)+sure,0,100);return f.name+' will face '+g.name+' in week '+o.week+'.';}},
          {label:'Take the '+dn(bribe(f)),effect:list('+'+dn(bribe(f)),first(f)+'’s morale −35','supporters −6','the crowd will hate them for good'),run(){M.pay(s,'choices',bribe(f));feel(s,f,'betrayed',-35);fans(s,-6);f.tale='hated';finish(s,'sold');return 'The money is on your table before dark.';}},
          {label:'Let it rest',effect:'No match, and no silver. The story ends here.',run(){finish(s,'quiet');return first(f)+' nods, and goes back to training.';}}
        ];
      }
    }
  };

  /* ---- What the diva asks of you ----
     Each: title, text, and options of [label, their morale, everybody else's, more: {dn, fame, mate, confidence, run}, what follows]. */
  const DAYS={'-1':'Today is a black day: whatever you do lands '+RULES.day+' worse with them.',0:'',1:'Today they woke up sunny: whatever you do lands '+RULES.day+' better with them.'};
  const ASKS={
    room:{title:'The best room',mate:true,text:(f,g)=>f.name+' wants the room with the window. It is '+g.name+'’s.',options:(f,g)=>[['Give them the room',8,-2,{mate:-8},first(g)+' carries everything out in one basket.'],['Everybody keeps their bed',-8,2,{},first(f)+' sleeps in the bath house, loudly.']]},
    soup:{title:'The soup',text:f=>f.name+' has told the cook what the soup tastes like. The cook is crying.',options:f=>[['Laugh it off',6,-4,{},'Nobody else laughs.'],['Make them say sorry',-8,4,{},'“I am sorry that the soup is bad.” It counts, just about.']]},
    hair:{title:'An hour late',text:f=>'Everybody is waiting in the yard. '+f.name+' is having their hair done.',options:f=>[['Let everybody wait',7,-3,{},'The hair does look very good.'],['Fine them 15 dn',-7,2,{dn:15},'They pay in the smallest coins there are.']]},
    rookie:{title:'Somebody has had enough',mate:'young',text:(f,g)=>g.name+', '+g.age+' years old, challenges '+f.name+' in the yard, with everybody watching.',options:(f,g)=>[['Let them fight',3,4,{xp:40},first(g)+' ends up on the ground four times. The fifth time, '+first(f)+' shows them how not to.'],['Stop it',-3,-3,{},'Both of them blame you.']]},
    statue:{title:'A statue',text:f=>'“At the gate. Marble. Larger than me,” says '+f.name+'.',options:f=>[['Pay 80 dn for marble',10,-4,{dn:-80,fame:5},'It is a good likeness, and it looks down on everyone.'],['Let the young ones carve one',-5,4,{},'It has three arms. '+first(f)+' keeps it by the bed, and thinks nobody knows.']]},
    poster:{title:'The wall outside',text:f=>f.name+' has started to paint over the faces on your street wall, to make room for their own.',options:f=>[['Give them the wall',8,-4,{fame:4},'It is a very large face.'],['Everybody stays on the wall',-7,3,{},'Somebody has drawn a moustache on '+first(f)+'. Nobody saw who.']]},
    rich:{title:'The rich school',text:(f,g,n)=>'A rich school offers you '+dn(n)+' for '+f.name+', who is listening behind the door.',options:(f,g,n)=>[['Say no, loudly',9,0,{},'You hear footsteps running off, and somebody singing.'],['Sell them for '+dn(n),0,3,{sell:n},''],['Ask for time to think',-10,0,{},'The singing in the bath house stops for a week.']]},
    night:{title:'Awake at night',late:true,text:f=>f.name+' cannot sleep before big matches, and has never said so to anybody.',options:f=>[['Wake the others to sit with them',5,3,{confidence:8},'Nobody says much. Somebody brings soup, and '+first(f)+' eats it.'],['Sit with them yourself',8,0,{confidence:5},'“If you tell anybody,” says '+first(f)+', and does not finish the sentence.']]}
  };
  /* The rich school pays back part of what they have cost so far, whatever their contract says, so nobody signs a diva
     to sell them. Never more than most weeks of the usual wage. */
  function buyout(s,f){
    const weeks=s.week-(f.moves.filter(m=>m.type==='joined').at(-1)?.week??s.week)+RULES.weeks;
    return Math.max(10,Math.round(Math.min((f.contract?.wage||0)*weeks*RULES.rich.back,M.wage(f)*RULES.rich.most)/10)*10);
  }
  function prepare(s){
    const x=current(s),f=person(s),others=mates(s,f).filter(g=>g.retireWeek===null),angry=others.filter(g=>(g.morale??50)<RULES.ultimatum[0]).sort((a,b)=>a.morale-b.morale)[0];
    x.day=roll(s,-1,1);
    if(angry&&x.asked.length>=RULES.ultimatum[1]&&!x.asked.includes('choose')&&own(s).length>2){x.ask='choose';x.mate=angry.id;return true;}
    const open=Object.keys(ASKS).filter(k=>!x.asked.includes(k)&&(!ASKS[k].mate||others.length)&&(!ASKS[k].late||x.asked.length>=3));
    if(!open.length)return false;
    x.ask=open[Math.floor(W.random(s)*open.length)];
    const m=ASKS[x.ask].mate;x.mate=m?(m==='young'?[...others].sort((a,b)=>a.age-b.age)[0]:others[Math.floor(W.random(s)*others.length)]).id:null;
    return true;
  }
  function demand(s,x,f,cal){
    const g=x.mate?s.fighters[x.mate]:null,next=()=>{x.asked.push(x.ask);x.ask=x.mate=null;x.next=s.week+RULES.every;};
    if(x.ask==='choose')return {title:'Them or me',text:g.name+' has packed. “It is '+first(f)+' or me. Choose.”',people:[f.id,g.id],options:[
      {label:first(g)+' stays, '+first(f)+' goes',effect:list(first(f)+' leaves today',first(g)+'’s morale +25','everybody else +6'),run(){gone(s,f,'temper');feel(s,g,'chosen',25);for(const y of own(s))if(y!==g)feel(s,y,'dealt',6);cal.tidy(s);finish(s,'chose');return first(g)+' unpacks.';}},
      {label:first(f)+' stays, '+first(g)+' goes',effect:list(first(g)+' leaves today',first(f)+'’s morale +10','everybody else −8'),run(){gone(s,g,'own');feel(s,f,'chosen',10);table(s,f,-8);cal.tidy(s);next();return first(g)+' leaves without looking back.';}},
      {label:'Say nothing',effect:list(first(g)+'’s morale −6',first(f)+'’s morale −6'),run(){feel(s,g,'unheard',-6);feel(s,f,'unheard',-6);next();return 'Nobody unpacks, and nobody leaves.';}}
    ]};
    const a=ASKS[x.ask],n=buyout(s,f);
    return {title:a.title,text:a.text(f,g,n)+(DAYS[x.day]?' '+DAYS[x.day]:''),people:[f.id,g?.id].filter(Boolean),options:a.options(f,g,n).map(([label,mine,all,more,after])=>{
      const it=more.sell?0:mine+x.day*RULES.day;
      return {label,effect:list(more.sell?first(f)+' leaves today, and +'+dn(more.sell):it?first(f)+'’s morale '+signed(it):'',more.mate?first(g)+'’s '+signed(more.mate):'',all?'everybody else '+signed(all):'',more.dn?(more.dn>0?'+':'−')+dn(Math.abs(more.dn)):'',more.fame?'popularity +'+more.fame:'',more.xp?first(g)+' gains '+more.xp+' XP':'',more.confidence?'confidence +'+more.confidence:''),
        error:more.dn<0?short(s,-more.dn):'',run(){
          if(more.sell){M.pay(s,'choices',more.sell);gone(s,f,'bought');for(const y of own(s))feel(s,y,'dealt',all);cal.tidy(s);finish(s,'traded');return f.name+' leaves for '+dn(more.sell)+'.';}
          if(it)feel(s,f,it>0?'indulged':'refused',it);if(more.mate)feel(s,g,'spoiled',more.mate);
          if(all)for(const y of mates(s,f))if(!(more.mate&&y===g))feel(s,y,all>0?'dealt':'spoiled',all);
          if(more.dn)M.pay(s,'choices',more.dn);if(more.fame)fame(f,more.fame);if(more.xp)g.xp+=more.xp;if(more.confidence)f.confidence=clamp((f.confidence??50)+more.confidence,0,100);
          next();return after;
        }};
    })};
  }
  const KNOCK={
    title:'The one nobody can stand',
    text:(s,x,f)=>f.name+' ('+E.overall(f)+') stands at the gate with eleven trunks. '+(x.from?W.school(s,x.from).name+' has just thrown them out':'Nobody will have them')+'. They are brilliant, and impossible to live with. Expect a demand every few weeks, and a sulk after every easy match.',
    options(s,x,f,cal){
      const deal=years=>{const t=terms(s,f,RULES.pay.diva,years),later=years>RULES.half?full(t,years):null;return {label:'Sign them for '+(years===1?'1 year':years+' years'),effect:list(dn(t.fee)+' to sign',dn(t.wage)+' a week, half their usual pay',later?'the full '+dn(later.wage)+' a week from year '+later.from:'','until the end of year '+t.until,'everybody else’s morale −3'),error:t.error,run:()=>admit(s,cal,RULES.pay.diva,years,0)};};
      return [deal(1),deal(2),deal(4),{label:'Leave it shut',effect:'A quiet supper tonight.',run:()=>refuse(s)}];
    }
  };

  // The same choice as the disgraced one gets, without the silver.
  const BIG={
    title:'The match everybody wants',
    text(s,x,f,cal){const [o,g]=rematch(s,cal)||[];return g?'“I want '+g.name+',” says '+f.name+'. '+(x.from&&g.id===x.foe?'It is the best '+W.school(s,x.from).name+' has, and that is who threw them out.':'“Everybody says that one is good.”')+' Overall '+E.overall(g)+' against '+E.overall(f)+', in week '+o.week+'.':'No date suits both of them yet.';},
    options:(s,x,f,cal)=>{const [book,,rest]=SECRET.rematch.options(s,x,f,cal);return [book,{...rest,label:'Not this time',effect:'No match. The story ends here.',run(){finish(s,'quiet');return first(f)+' says they never wanted it anyway.';}}];}
  };

  /* ---- What dilemmas.js asks ---- */
  // Whether the story has something to say this week.
  function due(s,cal){
    const x=current(s);if(!x||s.week<x.next)return false;
    const f=person(s);
    if(x.step==='end'||x.step==='knock')return true;
    if(x.step==='ask'){
      if(x.ask||x.asked.filter(k=>k!=='choose').length<RULES.asks&&prepare(s))return true;
      // Enough asked for. Now they want the best of the school that threw them out.
      x.foe=(x.from?W.members(s,x.from):[]).filter(g=>g.retireWeek===null&&E.overall(g)<=E.overall(f)+6).sort((a,b)=>E.overall(b)-E.overall(a))[0]?.id||null;x.step='rematch';x.late=s.week+RULES.rematch.wait;
    }
    if(x.step==='ledger')return f.recent.filter(r=>r[0]>=x.since).length>=RULES.ledger.matches;
    if(x.step==='rematch'){if(rematch(s,cal))return true;if(s.week>=x.late){finish(s,'quiet');return true;}}
    return x.step==='supper';
  }
  // The open question, or null: {title, text, people, options}. An ending has one answer, and may be passed over in silence.
  function question(s,cal){
    const x=current(s);if(!x)return null;
    const f=person(s);
    if(x.step==='end'){
      const [title,text]=ENDS[x.end](s,x,f),up=x.up;
      return {title,text:text+(up?' Reputation +'+up.reputation+', supporters +'+up.fans+'.'+(up.ids.length?' '+up.ids.map(id=>s.fighters[id].name).join(' and ')+(up.ids.length>1?' wait':' waits')+' at your gate, young, gifted and free to sign.':''):''),people:[f.id],step:'end',end:x.end,
        options:[{label:'Close the book on it',effect:'The story stays with your school.',quiet:true,run(){close(s);return '';}}]};
    }
    if(x.step==='knock'){if(f.schoolId===s.school.id||f.status!=='active')return null;const k=x.kind==='diva'?KNOCK:SECRET.knock;return {title:k.title,text:k.text(s,x,f),people:[f.id],step:'knock',options:k.options(s,x,f,cal)};}
    if(f.schoolId!==s.school.id)return null;
    if(x.step==='ask')return x.ask&&(!x.mate||s.fighters[x.mate].schoolId===s.school.id)?demand(s,x,f,cal):null;
    const k=x.step==='rematch'&&x.kind==='diva'?BIG:SECRET[x.step];return k?{title:k.title,text:k.text(s,x,f,cal),people:[f.id],options:k.options(s,x,f,cal)}:null;
  }

  /* ---- What goes on meanwhile ---- */
  // At the start of a week, before anything is asked.
  function week(s,cal){
    const x=current(s);if(!x)return;
    if(x.step==='end')return;
    const f=person(s);
    if(x.step==='knock'){if(f.schoolId!==s.school.id)close(s);return;}
    if(f.status==='retired'||f.schoolId!==s.school.id){finish(s,'away');return;}
    if(x.ask&&x.mate&&s.fighters[x.mate].schoolId!==s.school.id)x.ask=x.mate=null;
    if(x.kind==='diva'&&f.morale<RULES.walks){gone(s,f,'own');fans(s,-4);tell(s,f.name+' has walked out of your school.',[f.id]);cal.tidy(s);finish(s,'walked');return;}
    if(x.step==='bout'&&!s.bookings.some(b=>b.id===x.bout&&b.status==='booked')){x.step='rematch';x.next=s.week+1;x.late=Math.max(x.late,s.week+4);}
  }
  // After a match of the player's. honour: it won a title or a tournament. Returns whether the story ended.
  function afterMatch(s,b,own,foe,outcome,honour){
    const x=current(s);if(!x||x.end||own.id!==x.id||own.schoolId!==s.school.id)return false;
    if(honour){finish(s,'won');return true;}
    if(x.kind==='diva'){if(E.overall(own)-E.overall(foe)>=RULES.beneath)feel(s,own,'beneath',-6);return false;}
    if(x.step!=='bout'||b.id!==x.bout)return false;
    if(outcome==='win')finish(s,'won');else{if(own.tale!=='beloved'&&x.kind==='secret')own.tale='cult';fans(s,4);finish(s,'lost');}
    return true;
  }
  const sound=s=>!s.gamble||typeof s.gamble==='object'&&(s.gamble.now===null||Object.hasOwn(s.fighters,s.gamble.now?.id)&&(!s.gamble.now.foe||Object.hasOwn(s.fighters,s.gamble.now.foe)));
  return {RULES,ASKS,SECRET,ENDS,start,current,small,able,candidates,sort,knock,week,due,question,afterMatch,sound};
});
