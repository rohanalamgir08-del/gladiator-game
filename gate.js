/* Who knocks at the gate, and why. One knock at a time, once or twice a year. Nobody promises that they are any good.
   secret, diva  two stories of their own, told in gamble.js.
   captive   a prisoner of war. The empire has sentenced them to a number of matches in the arena. Then they get the
             wooden sword and are free, whatever the player wants, and decide for themselves whether to stay.
   debtor    somebody who fights until a debt is paid. Their prize money goes to the lenders until then.
   stranger  claims to have won everything, far away. Take their word, test them, or send them on.
   heir      a senator's child. The senator pays, and wants to see wins.
   child     the child of a fighter who once was in the player's school, in the helmet of their parent. Only in careers that
             have somebody to remember. The crowd cheers for the parent at first.
   Whoever knocks is made for the occasion and waits outside the world (status 'gate') until the player has answered.
   save.gate     {last, count, recent, now}: the week of the last knock, how many there were, the kinds of the latest,
                 and the open question or null: {kind, id, step, and what the step needs}
   fighter.path  what a fighter of the player's is on the way to, or null:
     captive {kind, need, done, by, heart, bond, asked, free}: matches to fight and fought, the week the sentence ends
             anyway, and why it is over before that
     debtor  {kind, need, done, by, heart, bond, asked, wager}: the same in denarii
     heir    {kind, since, heart, bond, asked, pay, gift, bribed, caught}: gift is what they could really become, bribed:
             the next opponent has been paid, caught: they have heard about it
     child   {kind, since, bouts, heart, bond, asked, on, wins, losses}: bouts is how many they had when they came, on: the
             player has said that the helmet stays on, wins and losses are counted from then
     heart is what they are like underneath, bond what the player has done for them. Nobody is told either number.
   fighter.sword [week, school id, matches] for those who have earned the wooden sword, or null.
   fighter.heirloom  true for whoever fights in the helmet of a parent. It shows in how they look.
   fighter.was   what they did before, for the background.
   Uses the randomness of the save and no browser. All numbers are first guesses. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./morale.js'),require('./world.js'),require('./schools.js'),require('./life.js'),require('./gamble.js'),require('./keepsakes.js'),require('./supper.js'),require('./vow.js'),require('./potential.js'));
  else root.Gate=factory(root.Arena,root.People,root.Economy,root.Morale,root.World,root.Schools,root.Life,root.Gamble,root.Keepsakes,root.Supper,root.Vow,root.Potential);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Mood,W,House,Life,Gamble,Keep,Supper,Vow,Can){
  'use strict';
  const RULES={
    first:[4,16],                      // The first knock comes at a random moment between these weeks of a career, or as soon after as it can.
    gap:8,chance:.15,                  // Weeks between two at least, and the chance in every week after that.
    unlike:2,                          // How many of the latest kinds do not come again yet.
    late:3,                            // Nobody knocks in the last weeks of a year.
    paths:2,                           // Most fighters of the player's who are on the way to somewhere at once.
    weights:{captive:3,debtor:3,stranger:2,heir:2,secret:2,diva:1.5,child:4},
    stories:40,                        // Weeks between two of the long stories in gamble.js.
    stays:5,sure:20,                   // From here somebody who is free stays, and from here everybody can see it coming.
    captive:{overall:[52,85],age:[21,29],need:[14,20],weeks:72,wage:.6,pardon:'title'},
    debtor:{overall:[45,76],age:[24,33],matches:[12,20],prize:9,weeks:84,wage:.5}, // The debt is this many matches' worth of prize money in the Pits,
    stranger:{true:.3,real:[78,88],fake:[42,62],age:[23,30],claims:[84,91],wins:[23,41],trial:25,years:2,weeks:5,showman:6},
    heir:{overall:[44,58],age:[18,21],gifted:.3,gift:[84,92],plain:[62,72],first:100,weekly:10,home:200},
    child:{after:P.YEAR_WEEKS*2,wins:10,older:[18,45],each:1,apart:P.YEAR_WEEKS*3,overall:[46,68],age:[18,23],potential:[58,90],name:[22,45],years:2, // wins: what makes a parent worth remembering. name: the fame they borrow.
      bouts:3,weeks:10,win:2,loss:-5,fans:-1,mood:-3,need:7,most:5,proved:{fame:10,fans:6,reputation:2},taken:-10}, // need wins make the name theirs, unless most losses come first.
    bareheaded:['vanguard','dimachaerus'],                                       // Classes without a helmet to hand on.
    bribe:{fee:60,told:.25,start:{condition:55,stamina:55}},
    stay:{pay:.85},                    // The part of the usual wage somebody asks for who could have gone.
    early:25,                          // What the wooden sword is worth to them on the first day of a sentence. It shrinks as the end comes closer.
    prices:{letter:30,lenders:.3,offer:[60,9],crowd:40}
  };
  const KINDS=Object.keys(RULES.weights);
  const TRADES={
    captive:['spear carrier','cavalry scout','shepherd','ship’s carpenter','village healer','chieftain’s child','horse thief','drummer'],
    debtor:['wine trader','baker','ship owner','cloth merchant','horse dealer','innkeeper'],
    heir:['poet','collector of vases','student of law','would-be charioteer'],
    stranger:['king’s bodyguard','lion tamer','temple guard','champion of nine cities']
  };
  const {clamp}=P,first=f=>f.name.split(' ')[0],dn=n=>Math.round(n).toLocaleString('en-US')+' dn',plural=(n,one)=>n+' '+one+(n===1?'':one.endsWith('ch')?'es':'s');
  const a=word=>(/^[aeiou]/.test(word)?'an ':'a ')+word;
  const list=(...parts)=>{const t=parts.filter(Boolean).join(', ');return t?t[0].toUpperCase()+t.slice(1)+'.':'Nothing changes.';};
  const own=s=>M.own(s),mates=(s,f)=>own(s).filter(x=>x!==f),roll=(s,[lo,hi])=>lo+Math.floor(W.random(s)*(hi-lo+1)),pick=(s,all)=>all[Math.floor(W.random(s)*all.length)];
  // The middle and the low end come up more often than the high end.
  const uneven=(s,range)=>Math.round(range[0]+(range[1]-range[0])*(W.random(s)*.6+W.random(s)*W.random(s)*.4));
  const feel=(s,f,reason,n)=>Mood.shift(s,f,reason,n),table=(s,f,n)=>{for(const x of mates(s,f))feel(s,x,n>0?'company':'disliked',n);};
  const fans=(s,n)=>{s.school.fans=clamp(s.school.fans+n,5,100);},fame=(f,n)=>{f.popularity=Math.min(100,f.popularity+n);};
  const tell=(s,text,f,mine=true)=>W.news(s,text,[f.id],mine),short=(s,n)=>M.spare(s)<n?'Not enough budget left after this year’s wages.':'';
  const spend=(s,n)=>M.pay(s,'choices',-n);
  const start=()=>({last:0,count:0,recent:[],now:null});
  // Careers from before there were others at the gate.
  function settle(s){s.gate??={...start(),last:s.gamble?.last||0,count:s.gamble?.count||0};}
  const person=s=>s.fighters[s.gate.now.id],on=(f,...kinds)=>!!f.path&&kinds.includes(f.path.kind);
  const travellers=s=>own(s).filter(f=>f.path);

  /* ---- Making somebody ---- */
  // A newcomer who is already this good, whatever that is, and waits outside the world.
  function make(s,background,{age,overall,potential,popularity=5,parent=null}){
    const region=parent?.region||pick(s,s.regions).id,f=W.newcomer(s,{region},age,Math.max(potential,overall+1),background,parent&&{f:parent,relation:'child'},{femaleEligible:overall>=80});
    if(f.gender==='female'){overall=Math.max(overall,E.overall(f));potential=Math.max(potential,f.potential);popularity=Math.max(popularity,f.popularity);}
    // Whoever knows how to fight knows moves too. Whoever does not is weaker all round.
    for(let i=0;i<400&&E.overall(f)<overall;i++){f.xp+=40;W.spend(s,f);}
    for(let i=0;i<60&&E.overall(f)>overall;i++){for(const k in f.attrs)f.attrs[k]=Math.max(20,f.attrs[k]-1);for(const k in f.skills)f.skills[k]=Math.max(20,f.skills[k]-1);}
    Object.assign(f,{xp:0,plan:null,goal:null,peak:E.overall(f),popularity,status:'gate',freeSince:null,was:TRADES[background]?pick(s,TRADES[background]):null});
    f.potential=f.born=Math.max(potential,E.overall(f));
    return f;
  }
  // Former fighters of the player's whose child could knock: long enough gone, with a name and a helmet to hand on.
  function parents(s){
    const r=RULES.child;if(s.gate?.child&&s.week-s.gate.child<r.apart)return [];
    const all=Object.values(s.fighters),known=all.filter(f=>f.background==='child').map(f=>f.kin.id);
    return all.filter(f=>{
      if(f.status!=='retired'||RULES.bareheaded.includes(f.loadout)||known.includes(f.id)||!f.moves.some(m=>m.schoolId===s.school.id&&m.week>0))return false; // Before week 1 the school was somebody else's.
      const gone=s.week-f.moves.at(-1).week,age=f.age+Math.floor(gone/P.YEAR_WEEKS);
      return gone>=r.after&&f.record.win>=r.wins&&age-r.age[0]>=r.older[0]&&age-r.age[1]<=r.older[1];
    });
  }
  const grows=(s,n,age)=>clamp(n+roll(s,[2,age<=23?20:age<=27?12:6]),n,93);
  const MAKE={
    captive(s){const r=RULES.captive,age=roll(s,r.age),overall=uneven(s,r.overall);return [make(s,'captive',{age,overall,potential:grows(s,overall,age),popularity:roll(s,[3,12])}),{need:roll(s,r.need)}];},
    debtor(s){const r=RULES.debtor,age=roll(s,r.age),overall=uneven(s,r.overall),f=make(s,'debtor',{age,overall,potential:grows(s,overall,age)});return [f,{need:Math.round(roll(s,r.matches)*r.prize/10)*10}];},
    stranger(s){const r=RULES.stranger,real=W.random(s)<r.true,age=roll(s,r.age),overall=real?roll(s,r.real):uneven(s,r.fake);return [make(s,'stranger',{age,overall,potential:grows(s,overall,age),popularity:15}),{real:real?1:0,claims:roll(s,r.claims),wins:roll(s,r.wins)}];},
    heir(s){const r=RULES.heir,age=roll(s,r.age),overall=uneven(s,r.overall);return [make(s,'heir',{age,overall,potential:roll(s,r.plain),popularity:25}),{gift:W.random(s)<r.gifted?roll(s,r.gift):0}];},
    child(s){
      const r=RULES.child,all=parents(s);if(!all.length)return null;
      // Those with the most wins are remembered best.
      const by=P.pick(Object.fromEntries(all.map(f=>[f.id,f.record.win])),()=>W.random(s)),parent=s.fighters[by],since=Math.floor((s.week-parent.moves.at(-1).week)/P.YEAR_WEEKS);
      const [young,old]=r.age,age=clamp(roll(s,r.age),young,Math.min(old,parent.age+since-r.older[0])),overall=uneven(s,r.overall);
      const f=make(s,'child',{age,overall,potential:Math.max(overall+4,uneven(s,r.potential)),popularity:Math.min(r.name[1],r.name[0]+Math.round(parent.record.win/3)),parent});
      f.heirloom=true;s.gate.child=s.week;return [f,{}];
    }
  };

  /* ---- The knock ---- */
  // From 0 to 1. Reads the randomness of the save without using any, so that a week without a knock leaves the world as it was.
  function fate(s){let n=Math.imul((s.seed|0)^Math.imul(s.week,2654435761),2246822507);n=Math.imul(n^n>>>13,3266489909);return ((n^n>>>16)>>>0)/4294967296;}
  // The first of a career is as likely in any week of its time as in any other. After that it takes luck.
  const chance=(s,x)=>x.count?RULES.chance:s.week<RULES.first[0]?0:1/Math.max(1,RULES.first[1]-s.week+1);
  function knock(s,cal){
    const x=s.gate;
    if(x.now||Gamble.current(s)||x.last&&s.week-x.last<RULES.gap||cal.full(s)||s.fair||P.weekOfYear(s.week)>P.YEAR_WEEKS-RULES.late||fate(s)>=chance(s,x))return;
    const busy=travellers(s).length>=RULES.paths,told=s.gamble?.last&&s.week-s.gamble.last<RULES.stories;
    const weights=Object.fromEntries(KINDS.filter(k=>!x.recent.includes(k)&&(k!=='child'||parents(s).length)&&!(busy&&['captive','debtor','heir','child'].includes(k))&&!(told&&!MAKE[k])).map(k=>[k,RULES.weights[k]]));
    while(Object.keys(weights).length){const kind=P.pick(weights,()=>W.random(s));if(bring(s,cal,kind))return;delete weights[kind];}
  }
  // Brings one kind to the gate. Returns whether there was anybody.
  function bring(s,cal,kind){
    const x=s.gate;
    if(MAKE[kind]){const made=MAKE[kind](s);if(!made)return false;const [f,more]=made;x.now={kind,id:f.id,step:'knock',...more};}
    else if(!Gamble.knock(s,cal,kind))return false;
    x.last=s.week;x.count++;x.recent=[kind,...x.recent].slice(0,RULES.unlike);return true;
  }
  // What they would cost for a part of the usual wage. as: the overall they claim to have, which sets the price instead of the real one.
  const terms=(s,f,part,{years=1,weeks=0,as=E.overall(f)}={})=>M.terms(s,{...f,status:'active',schoolId:null,age:30},years,{extra:part*Math.exp((as-E.overall(f))*.075)-1,weeks});
  function admit(s,cal,t,path){
    const f=person(s);f.status='active';f.freeSince=s.week;if(t.fee)M.pay(s,'fees',-t.fee);
    cal.join(s,f.id,1,t.wage);f.contract.until=path?.by?P.yearOf(path.by)+1:t.until;
    if(path)f.path={kind:s.gate.now.kind,heart:roll(s,[-20,20]),bond:0,asked:[],since:s.week,...path};
    s.gate.now=null;return f;
  }
  // Turned away: into the world, to a school that wants them or onto the market.
  function refuse(s,text=''){
    const {kind,real}=s.gate.now,f=person(s);s.gate.now=null;f.status='active';f.freeSince=s.week;
    if(kind==='heir'){delete s.fighters[f.id];s.news=s.news.filter(n=>!n.ids.includes(f.id));return 'The carriage turns round in the street, which takes a while.';}
    const home=Object.values(s.schools).filter(h=>House.canSign(s,h,f)).sort((a,b)=>House.score(s,b,f)-House.score(s,a,f))[0]||(kind==='captive'?Object.values(s.schools).sort((a,b)=>W.members(s,a.id).length-W.members(s,b.id).length)[0]:null);
    if(home)W.sign(s,f,home,2);
    const at=home?home.name:'';
    if(kind==='child')return first(f)+' pulls the visor down again.'+(home?' From next week, '+s.fighters[f.kin.id].name+'’s helmet fights for '+at+'.':'');
    if(kind==='stranger')return first(f)+' walks on.'+(home?real?' A week later you hear the noise from '+at+': every word was true.':' '+at+' takes their word for it, and has been very quiet since.':'');
    return text||(kind==='captive'?'The officer takes '+first(f)+' to '+at+' instead.':first(f)+' bows, and tries the next gate.'+(home?' '+at+' opens it.':''));
  }

  /* ---- The way to freedom ---- */
  const left=f=>Math.max(0,f.path.need-f.path.done),share=f=>clamp(f.path.done/f.path.need,0,1);
  // What the lenders want in one evening.
  const owed=f=>Math.min(left(f),Math.round(f.path.need*RULES.prices.lenders/5)*5);
  // How much they would like to stay, from about -60 to 80. early: the sword comes before its time.
  function draw(s,f,early=0){
    const vow=Vow.open(f)?.kind;
    return Math.round((f.morale-50)*.7+f.path.heart+f.path.bond+Math.min(2,Supper.friends(s,f).length)*7+(vow==='home'?60:vow==='title'||vow==='crown'?6:0)+early);
  }
  const early=f=>Math.round(RULES.early*(1-share(f)));
  const LEANS=[[RULES.sure,'good','Wants to stay','Has stopped counting the days.'],[RULES.stays-10,'even','Undecided','Does not talk about what comes after.'],[-Infinity,'bad','Wants to leave','Asks every traveller about the road home.']];
  // What anybody in the yard could tell you about it.
  function lean(s,f){const n=draw(s,f),[,tone,name,text]=LEANS.find(([from])=>n>=from);return {tone,name,text:f.path.kind==='debtor'&&tone==='bad'?'Keeps an eye on an empty shop in the market.':text};}
  // The question itself. The chain of them can go on in the same week.
  function ask(s,f,step,more={}){s.gate.now={kind:f.path?.kind||more.kind,id:f.id,step,...more};s.dilemmas.now={kind:'gate',week:s.week};}
  function freed(s,f,{sword=false,crowd=false,soon=0}={}){
    const n=draw(s,f,soon)+(crowd?6:0),kind=f.path.kind,alone=mates(s,f).length===0;
    if(sword){f.sword=[s.week,s.school.id,f.path.done];Life.add(f,s.week,'sword',null,f.path.done);}else Life.add(f,s.week,'paid',null,f.path.need);
    tell(s,sword?f.name+' has earned the wooden sword, and is free.':f.name+' has paid back the last coin.',f);
    if(n>=RULES.stays||alone&&n>=0){f.path=null;f.contract={wage:M.wage(f),until:P.yearOf(s.week)+1};ask(s,f,'stays',{kind});return;}
    // Those who go: home for good, to a rival, or to whoever offers most.
    const suitors=Object.values(s.schools).filter(h=>House.canSign(s,h,f)),way=f.path.heart<0&&n<0||f.age>=31?'home':n<-15&&suitors.length?'rival':'road';
    ask(s,f,'goes',{kind,way,to:way==='rival'?suitors.sort((a,b)=>House.score(s,b,f)-House.score(s,a,f))[0].id:null});
  }
  function gone(s,cal,f,way,to){
    s.bookings=s.bookings.filter(b=>!(b.status==='booked'&&[b.fighterId,b.opponentId].includes(f.id)));f.path=null;
    if(way==='home'){W.retire(s,f);}
    else{W.leave(s,f,'own');if(to)W.sign(s,f,s.schools[to],2);}
    cal.tidy(s);
  }
  // Terms for somebody who has chosen to stay. What they are paid now does not count twice.
  function remain(s,f,years){
    const was=f.contract;f.contract={...was,wage:0};
    try{return M.terms(s,{...f,schoolId:null,age:30},years,{extra:RULES.stay.pay-1,weeks:0});}finally{f.contract=was;}
  }

  /* ---- The questions, by kind and step ----
     Each: title, text, options, and facts to show beside a knock. The last option is taken when nobody answers. */
  const facts=(f,overall)=>[['Overall',overall??E.overall(f)],['Class',E.CLASSES[f.loadout].name],['Age',f.age]];
  const shut=(label,effect)=>({label,effect,run:s=>refuse(s)});
  const FREE={
    sword:{
      title:'The wooden sword',
      text:(s,x,f)=>(x.why==='title'?'Nobody keeps a champion in chains. The emperor pardons '+f.name+' on the spot':x.why==='early'?first(f)+' still owes the empire '+plural(left(f),'match')+'. You have talked to the magistrate, and he has signed':x.why==='time'?'The years of the sentence are over, whatever is left on the list. '+f.name+' stands before you':f.name+' has fought all '+f.path.need+' matches of the sentence')+'. You are holding a sword made of wood. Once it is theirs, they go wherever they like.',
      options:(s,x,f)=>[
        {label:'Hand it over before the crowd',effect:list('−'+dn(RULES.prices.crowd)+' for the games','supporters +5','popularity +8','they will not forget it'),error:short(s,RULES.prices.crowd),run(){spend(s,RULES.prices.crowd);fans(s,5);fame(f,8);freed(s,f,{sword:true,crowd:true,soon:x.soon||0});return 'The whole arena gets to its feet for '+f.name+'.';}},
        {label:'Hand it over at supper',effect:list('Costs nothing','everybody else’s morale +4'),run(){table(s,f,4);freed(s,f,{sword:true,soon:x.soon||0});return first(f)+' holds the sword for a long time and says nothing.';}}
      ]
    },
    paid:{
      title:'The last coin',
      text:(s,x,f)=>(x.why==='early'?'You have paid what was left. ':x.why==='time'?'The lenders have given up on the rest. ':'')+first(f)+' puts the paper on your table, with a line through every number. Nobody owns any part of them now.',
      options:(s,x,f)=>[{label:'Pour two cups, and ask what comes next',effect:'They decide for themselves.',run(){freed(s,f,{soon:x.soon||0});return first(f)+' drinks slowly.';}}]
    },
    stays:{
      title:'“Remaining is my decision”',
      text:(s,x,f)=>f.name+' has packed, walked to the gate, and come back. '+(x.kind==='captive'?'“The empire brought me here. Remaining is my decision.”':'“I came for the money. I have the money. And I am still up before sunrise.”'),
      options(s,x,f){return [...[1,2,3,M.RULES.oath].map(n=>{const t=remain(s,f,n),oath=n>=M.RULES.oath;return {label:'Sign them for '+plural(n,'year'),effect:dn(t.wage)+' a week, less than they could get elsewhere, and nothing to sign. Until the end of year '+t.until+(oath?', sworn as an oath':'')+'.',error:t.error,run(){f.contract={wage:t.wage,until:t.until,...(oath?{oath}:{})};feel(s,f,'free',10);Life.add(f,s.week,'remains',null);if(x.kind==='captive')Keep.keep(s,f,'rudis');s.gate.now=null;tell(s,f.name+' is free to go, and stays.',f);return f.name+' unpacks.';}};}),
        {label:'Thank them, and let them go',effect:'They are for hire, and any school can sign them.',run(s2,cal){s.gate.now=null;gone(s,cal,f,'road');return f.name+' picks up the bag again.';}}];}
    },
    goes:{
      title:'A free fighter’s decision',
      text(s,x,f){
        const home=x.to&&s.schools[x.to].name;
        return x.way==='home'?(x.kind==='captive'?f.name+' lays the wooden sword across their shoulder. “There is a river where I come from. I would like to see whether it is still there.”':'“There is a shop for rent by the market,” says '+f.name+'. “It smells of bread. Nobody there is trying to hit me.”')
          :x.way==='rival'?f.name+' has already talked to '+home+'. “You never asked me what I wanted. They did.”'
          :'“You were fair to me,” says '+f.name+'. “Now I would like to find out what I am worth.”';
      },
      options:(s,x,f)=>[{label:'Open the gate',effect:x.way==='home'?'They leave the arena for good.':x.way==='rival'?'They fight for '+s.schools[x.to].name+' from today.':'They are for hire. You can make an offer like anybody else.',run(s2,cal){const name=f.name;s.gate.now=null;gone(s,cal,f,x.way,x.to);return name+' walks out through the gate, and does not look like a prisoner of anything.';}}]
    }
  };
  const STEPS={
    captive:{
      ...FREE,
      knock:{
        title:'A prisoner of war',
        text:(s,x,f)=>'An officer has a prisoner on a rope: '+f.name+', '+a(f.was)+', taken at the border. The sentence is '+x.need+' matches in the arena. Then comes the wooden sword, and freedom. The officer needs a school that will feed them until then.',
        options(s,x,f){const t=terms(s,f,RULES.captive.wage),by=s.week+RULES.captive.weeks;return [
          {label:'Take the rope off',effect:list('nothing to sign',dn(t.wage)+' a week','they fight '+x.need+' matches for you, and then they are free to go','a title frees them at once'),error:t.error,run(s2,cal){admit(s,cal,t,{need:x.need,done:0,by});Life.add(f,s.week,'captive',null,x.need);return f.name+' sleeps with the door open, and looks at it for a long time first.';}},
          shut('Send them on','The officer finds another school.')];}
      },
      letter:{
        title:'A letter home',
        text:(s,x,f)=>first(f)+' has asked for something to write on. Nobody at home knows that they are alive.',
        options:(s,x,f)=>[
          {label:'Pay a rider to take it there',effect:list('−'+dn(RULES.prices.letter),'morale +8','they will remember it'),error:short(s,RULES.prices.letter),run(){spend(s,RULES.prices.letter);feel(s,f,'cared',8);f.path.bond+=14;return 'Five weeks later there is an answer. '+first(f)+' reads it on the roof.';}},
          {label:'Have it read out at the games',effect:list('popularity +10','supporters +4','morale −8'),run(){fame(f,10);fans(s,4);feel(s,f,'shown',-8);f.path.bond-=8;return 'The crowd cries. '+first(f)+' does not.';}},
          {label:'Say that it is not allowed',effect:list('morale −4'),run(){feel(s,f,'refused',-4);f.path.bond-=6;return first(f)+' nods, as if that was the answer they knew.';}}
        ]
      },
      offer:{
        title:'The rest of the sentence',
        text(s,x,f){const h=s.schools[x.to];return h.name+' would like '+first(f)+' for the last '+plural(left(f),'match')+', and offers you '+dn(x.price)+'. The magistrate does not mind who feeds them.';},
        options:(s,x,f)=>[
          {label:'Sell the rest of the sentence',effect:list('+'+dn(x.price),first(f)+' leaves today','everybody else’s morale −4'),run(s2,cal){M.pay(s,'choices',x.price);table(s,f,-4);s.gate.now=null;gone(s,cal,f,'rival',x.to);return first(f)+' is led out on the same rope.';}},
          {label:'Ask '+first(f)+' first',effect:'They say no, and learn that you asked. Morale +6.',run(){feel(s,f,'cared',6);f.path.bond+=10;return '“Nobody has asked me anything since the border,” says '+first(f)+'.';}},
          {label:'Say no',effect:'Nothing changes. They never hear of it.',run:()=>'The messenger goes back with the purse.'}
        ]
      }
    },
    debtor:{
      ...FREE,
      knock:{
        title:'Somebody who lost everything',
        text:(s,x,f)=>f.name+' was '+a(f.was)+' until last winter, and owes '+dn(x.need)+'. “I have sold the house, the donkey and the good chair. I have two arms left. How much do they pay for those?”',
        options(s,x,f){const t=terms(s,f,RULES.debtor.wage),by=s.week+RULES.debtor.weeks;return [
          {label:'Give them a sword',effect:list('nothing to sign',dn(t.wage)+' a week, half the usual wage','their prize money goes to the lenders until the '+dn(x.need)+' are paid','then they decide whether to go on'),error:t.error,run(s2,cal){admit(s,cal,t,{need:x.need,done:0,by});Life.add(f,s.week,'debt',null,x.need);return f.name+' asks where to stand, and what each part of the sword is called.';}},
          shut('Wish them luck','They try the next gate.')];}
      },
      lenders:{
        title:'Two men at the gate',
        text:(s,x,f)=>'They are polite, and very large. They would like '+dn(owed(f))+' of '+first(f)+'’s debt tonight. They mention '+first(f)+'’s knees twice.',
        options(s,x,f){const n=owed(f),more=Math.round(f.path.need*.15);return [
          {label:'Pay them',effect:list('−'+dn(n),'the debt shrinks by as much','morale +6'),error:short(s,n),run(){spend(s,n);f.path.done+=n;feel(s,f,'lenders',6);f.path.bond+=12;return 'They thank you, and close the gate behind them.';}},
          {label:'Let the whole school stand in the yard',effect:list('everybody else’s morale +3','the lenders add '+dn(more)+' for the trouble'),run(){table(s,f,3);f.path.need+=more;f.path.bond+=8;return 'Nobody says a word. The two men remember another appointment.';}},
          {label:'Say it is none of your business',effect:list('morale −8','they cannot fight for 3 weeks'),run(s2,cal){feel(s,f,'lenders',-8);f.path.bond-=12;f.readyWeek=Math.max(f.readyWeek,s.week+3);cal.tidy(s);return first(f)+' walks with a stick for a while, and does not explain it.';}}
        ];}
      },
      wager:{
        title:'Double or nothing',
        text:(s,x,f)=>'One of the lenders likes a bet. If '+first(f)+' wins the next match, half of what is left is forgotten. If not, it grows by half. '+dn(left(f))+' are left.',
        options:(s,x,f)=>[
          {label:'Shake on it',effect:'The next match decides: '+dn(left(f)/2)+' or '+dn(left(f)*1.5)+' left to pay.',run(){f.path.wager=1;return first(f)+' starts training before you have let go of the man’s hand.';}},
          {label:'No bets',effect:'The debt stays as it is.',run(){return '“A wise answer,” says '+first(f)+', a little sadly.';}}
        ]
      }
    },
    stranger:{
      knock:{
        title:'Undefeated, somewhere else',
        text:(s,x,f)=>'“'+x.wins+' matches. '+x.wins+' wins. You have not heard of me? Then you have not been east.” '+f.name+' has a splendid cloak, and no papers.',
        facts:(f,x)=>facts(f,'“'+x.claims+'”'),
        options(s,x,f){const r=RULES.stranger,t=terms(s,f,.5,{years:r.years,weeks:r.weeks,as:x.claims});return [
          {label:'Take their word for it',effect:list(dn(t.fee)+' to sign',dn(t.wage)+' a week until the end of year '+t.until,'a bargain, if it is true'),error:t.error,run(s2,cal){admit(s,cal,t);ask(s,f,'morning',{kind:'stranger',real:x.real,fee:t.fee});return f.name+' kisses the gate.';}},
          {label:'Ask for a trial in the yard',effect:list('−'+dn(r.trial),'you see what they can do','if it is true, they want the full price for the insult'),error:short(s,r.trial),run(){spend(s,r.trial);ask(s,f,'trial',{kind:'stranger',real:x.real,wins:x.wins});return 'Everybody finds a reason to be in the yard.';}},
          shut('Wish them a pleasant journey','You may hear about them again.')];}
      },
      trial:{
        title:'In the yard',
        text(s,x,f){const g=mates(s,f).sort((a,b)=>E.overall(b)-E.overall(a))[0],n=g?g.name:'Your trainer';return x.real?n+' lasts eleven heartbeats. Then it is very quiet in the yard. '+f.name+' picks up the cloak. “'+x.wins+'. As I said.”':f.name+' bows to all four sides, spins the sword, drops it, and is hit by '+n+' while picking it up. “In the east,” they say from the ground, “we do this differently.”';},
        facts:f=>facts(f),
        options(s,x,f){
          const r=RULES.stranger,full=terms(s,f,1,{years:r.years,weeks:6}),low=terms(s,f,1);
          return x.real?[{label:'Pay the full price',effect:list(dn(full.fee)+' to sign',dn(full.wage)+' a week until the end of year '+full.until),error:full.error,run(s2,cal){admit(s,cal,full);Life.add(f,s.week,'true',null);tell(s,f.name+' really did win all of them.',f);return f.name+' has joined your school.';}},shut('Let them go','Another school will not ask for a trial.')]
            :[{label:'Keep them for the show',effect:list('nothing to sign',dn(low.wage)+' a week','supporters +'+r.showman,'the crowd will love how badly it goes'),error:low.error,run(s2,cal){admit(s,cal,low);showman(s,f);return '“I accept,” says '+first(f)+', still lying down.';}},shut('Give them soup, and send them on','A quiet end to a loud story.')];
        }
      },
      morning:{
        title:'The first morning',
        text:(s,x,f)=>x.real?'By noon '+f.name+' has beaten everybody in the yard, one after the other, and asked whether there is anybody else. There is not. It was all true.':'“This handle is on the wrong end,” says '+f.name+'. It is not. There were no matches in the east. There may not have been an east.',
        facts:f=>facts(f),
        options(s,x,f){
          if(x.real)return [{label:'Laugh out loud',effect:'You have them for half of what they are worth.',run(){s.gate.now=null;Life.add(f,s.week,'true',null);tell(s,f.name+' really did win all of them.',f);return 'Somebody runs to tell the neighbours.';}}];
          const pay=M.wage(f);return [
            {label:'Throw them out',effect:list('they leave today','the '+dn(x.fee)+' are gone','everybody has a good laugh: morale +3'),run(s2,cal){s.gate.now=null;table(s,f,3);gone(s,cal,f,'road');return 'The cloak stays behind. It is not silk either.';}},
            {label:'Keep them for the show',effect:list(dn(pay)+' a week from now on, which is what they are worth','supporters +'+RULES.stranger.showman,'the crowd will love how badly it goes'),run(){s.gate.now=null;f.contract.wage=pay;showman(s,f);return '“You will not regret it,” says '+first(f)+'. You already do, a little.';}}
          ];
        }
      }
    },
    heir:{
      knock:{
        title:'A carriage at the gate',
        text:(s,x,f)=>'A senator climbs out, and behind them '+f.name+', '+f.age+' years old and '+a(f.was)+'. “My child wants to be a champion. I would like you to arrange that.” There is a purse. It looks heavy.',
        options(s,x,f){const t=terms(s,f,1),r=RULES.heir;return [
          {label:'Take the child, and the purse',effect:list('+'+dn(r.first)+' now, and '+dn(r.weekly)+' a week while the senator is happy','their wage is '+dn(t.wage),'the others roll their eyes: morale −2'),error:t.error,run(s2,cal){admit(s,cal,t,{pay:r.weekly,gift:x.gift,bouts:P.bouts(f)});M.pay(s,'patron',r.first);table(s,f,-2);Life.add(f,s.week,'heir',null);return f.name+' has brought four trunks, and thanks everybody by name.';}},
          shut('Say that champions are not for sale','The carriage goes home.')];}
      },
      guests:{
        title:'The senator brings guests',
        text:(s,x,f)=>'Half the senate will watch '+first(f)+'’s next match. “I would so hate to be embarrassed,” says the senator, and looks at you. '+first(f)+' trains every evening, and knows nothing about this.',
        options:(s,x,f)=>[
          {label:'Pay the next opponent to be tired',effect:list('−'+dn(RULES.bribe.fee),'they begin with '+RULES.bribe.start.condition+' condition','one time in four somebody talks'),error:short(s,RULES.bribe.fee),run(){spend(s,RULES.bribe.fee);f.path.bribed=1;return 'The money changes hands behind the bath house.';}},
          {label:'Train the child for real',effect:list('60 XP','morale +5','you find out what is in them','if they lose, the senator pays half'),run(){f.xp+=60;feel(s,f,'cared',5);f.path.bond+=8;f.path.honest=1;return reveal(s,f);}},
          {label:'Tell the senator the truth',effect:list('the money stops','reputation +2',first(f)+' hears that somebody was honest: morale +3'),run(){f.path.pay=0;s.school.reputation=clamp(s.school.reputation+2,0,100);feel(s,f,'cared',3);f.path.bond+=10;return '“Nobody has ever spoken to me like that,” says the senator, and leaves before supper. '+reveal(s,f);}}
        ]
      },
      home:{
        title:'The carriage comes back',
        text:(s,x,f)=>(f.path.caught?'“Was any of it real?” asks '+first(f)+', who has heard about the silver. The senator':f.path.bribed===2?'“That was a fine win,” says the senator, who knows exactly what it cost, and':'The senator has seen enough blood, and')+' wants the child back home, and married. '+first(f)+' has '+plural(P.bouts(f)-f.path.bouts,'match')+' behind them, and one hand on your gate.',
        options:(s,x,f)=>[
          {label:'Tell '+first(f)+' that they can stay',effect:list('the money stops, and the senator tells everybody: reputation −2','morale +15','they will not leave you for a rival’s money'),run(){s.school.reputation=clamp(s.school.reputation-2,0,100);feel(s,f,'stay',15);if(!f.hiddenTraits.includes('loyal'))f.hiddenTraits=[...f.hiddenTraits.filter(t=>t!=='restless'),'loyal'];f.path=null;Life.add(f,s.week,'heirStays',null);tell(s,f.name+' has chosen your school over a villa.',f);return first(f)+' unpacks all four trunks.';}},
          {label:'Put them in the carriage',effect:list('+'+dn(RULES.heir.home)+' from a grateful senator',first(f)+' leaves the arena','everybody else’s morale −3'),run(s2,cal){M.pay(s,'patron',RULES.heir.home);table(s,f,-3);gone(s,cal,f,'home');return first(f)+' waves until the corner.';}},
          {label:'Let '+first(f)+' decide',effect:'Whether they stay depends on how it was here. Either way, the money stops.',run(s2,cal){
            if(draw(s,f)>=0&&!f.path.caught){f.path=null;feel(s,f,'free',8);Life.add(f,s.week,'heirStays',null);tell(s,f.name+' has chosen your school over a villa.',f);return first(f)+' closes the door of the carriage, from the outside.';}
            gone(s,cal,f,'home');return first(f)+' gets in without a word.';}}
        ]
      }
    }
  };
  STEPS.child={
    knock:{
      title:'A helmet you know',
      text(s,x,f){const g=s.fighters[f.kin.id];return 'The dents are where you remember them. It is the helmet of '+g.name+', who won '+plural(g.record.win,'match')+'. Under it is '+f.name+', their child, '+f.age+' years old. The street is already whispering the name.';},
      options(s,x,f){const r=RULES.child,t=terms(s,f,1,{years:r.years}),g=s.fighters[f.kin.id];return [
        {label:'Let them in',effect:list('nothing to sign',dn(t.wage)+' a week until the end of year '+t.until,'the crowd cheers for '+first(g)+', and every early defeat costs some of that'),error:t.error,run(s2,cal){admit(s,cal,t,{bouts:P.bouts(f),on:0,wins:0,losses:0});Life.add(f,s.week,'helmet',g.id);tell(s,f.name+', child of '+g.name+', has joined your school in their parent’s helmet.',f);return f.name+' asks which bed was '+first(g)+'’s.';}},
        shut('Tell them that one was enough','Another school will be glad to have the name.')];}
    },
    helmet:{
      title:'Whose name is it?',
      text(s,x,f){const g=s.fighters[f.kin.id],n=P.bouts(f)-f.path.bouts;return (n?'After '+plural(n,'match')+' the':'The')+' crowd still shouts “'+first(g)+'!” when '+first(f)+' walks out. '+first(f)+' has put the helmet on your table. “Do they come to see me, or this?”';},
      options(s,x,f){const r=RULES.child,g=s.fighters[f.kin.id];return [
        {label:'Keep it on, and earn the name',effect:list(r.need+' wins make the name theirs: popularity +'+r.proved.fame+', supporters +'+r.proved.fans+', reputation +'+r.proved.reputation,'or '+r.most+' defeats come first, and the crowd takes it back'),run(){f.path.on=1;f.path.wins=f.path.losses=0;feel(s,f,'chosen',3);return first(f)+' puts it on again, and does up the strap alone.';}},
        {label:'Hang it up, and fight as '+first(f),effect:list('popularity −'+borrowed(f),'morale +10','a defeat is only a defeat again'),run:()=>hangUp(s,f,10)},
        {label:'Say that it is their head',effect:list('they decide','morale +5'),run(){
          feel(s,f,'cared',5);
          if(f.path.heart>=0){f.path.on=1;f.path.wins=f.path.losses=0;return '“Then it stays on,” says '+first(f)+'. “'+first(g)+' never took it off because of a noise.”';}
          return hangUp(s,f,0);}}
      ];}
    }
  };
  // Half of their fame is not theirs.
  const borrowed=f=>Math.round(f.popularity/2);
  function hangUp(s,f,mood){
    const g=s.fighters[f.kin.id];f.popularity-=borrowed(f);f.heirloom=false;f.path=null;if(mood)feel(s,f,'own',mood);
    Life.add(f,s.week,'hungUp',g.id);Keep.keep(s,f,'helmet');tell(s,f.name+' has hung up the helmet of '+g.name+', and fights in one of their own.',f);
    return 'It hangs over the door of the barracks now. '+first(f)+' looks smaller without it, and stands straighter.';
  }
  function showman(s,f){f.tale='cult';fame(f,12);fans(s,RULES.stranger.showman);Life.add(f,s.week,'show',null);}
  // Honest work shows what a senator's child has in them.
  function reveal(s,f){
    const {gift}=f.path;if(!gift)return first(f)+' works harder than anybody, and gets a little better.';
    f.path.gift=0;f.potential=Math.max(f.potential,gift);Life.add(f,s.week,'gifted',null);tell(s,f.name+' turns out to have a real gift. Potential '+f.potential+'.',f);
    return 'On the third evening everybody else stops to watch. '+first(f)+' has it. Potential '+f.potential+'.';
  }

  /* ---- What goes on meanwhile ---- */
  // When each of the questions on the way comes, as a part of the way.
  const ON_THE_WAY={captive:[['letter',.3],['offer',.65]],debtor:[['lenders',.3],['wager',.6]]};
  // Something to ask about one fighter this week, or null: [step, more].
  function pending(s,f){
    const p=f.path,has=k=>p.asked.includes(k);
    if(p.kind==='heir'){
      const n=P.bouts(f)-p.bouts,weeks=s.week-p.since;
      return !has('guests')&&(n>=2||weeks>=8)?['guests']:has('guests')&&!has('home')&&(n>=8||weeks>=36)&&s.week-p.last>=8?['home']:null;
    }
    if(p.kind==='child')return !has('helmet')&&(P.bouts(f)-p.bouts>=RULES.child.bouts||s.week-p.since>=RULES.child.weeks)?['helmet']:null;
    if(p.free||!left(f))return [p.kind==='captive'?'sword':'paid',p.free?{why:p.free}:{}];
    if(s.week>=p.by)return [p.kind==='captive'?'sword':'paid',{why:'time'}];
    const next=ON_THE_WAY[p.kind].find(([k,at])=>!has(k)&&share(f)>=at&&s.week-(p.last??0)>=3);if(!next)return null;
    if(next[0]!=='offer')return [next[0]];
    const h=Object.values(s.schools).filter(h=>House.canSign(s,h,f)).sort((a,b)=>b.reputation-a.reputation)[0];
    if(h)return ['offer',{to:h.id,price:Math.round((RULES.prices.offer[0]+M.wage(f)*RULES.prices.offer[1])/10)*10}];
    p.asked.push('offer');return null;
  }
  // At the start of a week, before anything is asked.
  function week(s,cal){
    settle(s);
    const x=s.gate;
    if(x.now&&!question(s,cal))drop(s);
    for(const f of travellers(s))if(on(f,'heir')&&f.path.pay)M.pay(s,'patron',f.path.pay);
    knock(s,cal);
  }
  // A question nobody can answer any more. Whoever still waits outside goes into the world.
  function drop(s){const f=s.fighters[s.gate.now.id];if(f?.status==='gate')refuse(s);s.gate.now=null;}
  // Whether there is something to ask this week.
  function due(s,cal){
    if(!s.gate)return false;
    if(s.gate.now)return true;
    if(Gamble.current(s)?.step==='knock')return false;
    for(const f of travellers(s)){
      const next=pending(s,f);if(!next)continue;
      f.path.asked.push(next[0]);f.path.last=s.week;s.gate.now={kind:f.path.kind,id:f.id,step:next[0],...next[1]};return true;
    }
    return false;
  }
  // The open question, or null: {title, text, people, options, step, facts}.
  function question(s,cal){
    const x=s.gate?.now;if(!x)return null;
    const f=s.fighters[x.id],k=STEPS[x.kind]?.[x.step],outside=f?.status==='gate';
    if(!f||!k||!outside&&(f.schoolId!==s.school.id||f.status!=='active')||!['knock','trial','stays','goes','morning'].includes(x.step)&&!f.path||x.to&&!s.schools[x.to])return null;
    const {title,text}=k,shown=k.facts?k.facts(f,x):x.step==='knock'?facts(f):null;
    return {title,text:text(s,x,f),people:[f.id],step:x.step,facts:shown,options:k.options(s,x,f).map(o=>({...o,run(){
      // The question is closed first, so that an answer can open the next one.
      if(!outside&&!['stays','goes','morning'].includes(x.step))s.gate.now=null;
      const t=o.run(s,cal);if(s.gate.now===x)s.gate.now=null;return t;
    }}))};
  }
  /* After a match of the player's: income is what it brought, honour whether it won a title. Returns a line for the
     report, or null. What the lenders take comes out of the prize money. */
  function afterMatch(s,f,outcome,income,honour){
    const p=f.path;if(!p||f.schoolId!==s.school.id)return null;
    if(p.kind==='captive'){
      p.done++;
      if(honour&&left(f)){p.free='title';freeNow(s,f);return 'A champion cannot be a prisoner. The emperor pardons '+f.name+'.';}
      if(!left(f))freeNow(s,f);
      return left(f)?p.done+' of '+p.need+' matches to the wooden sword.':'The sentence is served.';
    }
    if(p.kind==='debtor'){
      const n=Math.min(left(f),(income.prize||0)+(income.purse||0));
      if(n){M.pay(s,'lenders',-n);p.done+=n;}
      let text=n?dn(n)+' of the prize '+(n===1?'goes':'go')+' to the lenders. ':'';
      if(p.wager&&left(f)){const rest=left(f);p.wager=0;if(outcome==='win'){p.done+=Math.ceil(rest/2);text+='The bet is won: half the debt is forgotten. ';}else{p.need+=Math.round(rest/2);text+='The bet is lost, and the debt grows by half. ';}}
      if(!left(f))freeNow(s,f);
      return text+(left(f)?dn(left(f))+' left to pay.':'The debt is paid.');
    }
    if(p.kind==='child'){
      const r=RULES.child,g=s.fighters[f.kin.id];
      if(outcome==='win'){fame(f,r.win);p.wins++;}
      else if(outcome==='loss'){fame(f,-Math.min(f.popularity,-r.loss));fans(s,r.fans);feel(s,f,'shadow',r.mood);p.losses++;}
      if(p.on&&(honour||p.wins>=r.need)){
        f.path=null;fame(f,r.proved.fame);fans(s,r.proved.fans);s.school.reputation=clamp(s.school.reputation+r.proved.reputation,0,100);Life.add(f,s.week,'earned',g.id);
        tell(s,'The crowd no longer shouts for '+g.name+'. It shouts for '+f.name+'. Supporters +'+r.proved.fans+', reputation +'+r.proved.reputation+'.',f);return 'For the first time they shout “'+first(f)+'!”, and not “'+first(g)+'!”. The name is earned.';
      }
      if(p.on&&p.losses>=r.most){
        f.path=null;f.heirloom=false;fame(f,-Math.min(f.popularity,-r.taken));Life.add(f,s.week,'tooBig',g.id);Keep.keep(s,f,'helmet');
        tell(s,f.name+' has put the helmet of '+g.name+' away. It was too big a name.',f);return 'Nobody shouts “'+first(g)+'!” any more. '+first(f)+' carries the helmet home under one arm.';
      }
      if(outcome==='loss')return 'The crowd came for '+first(g)+'. It goes home disappointed.';
      return p.on?p.wins+' of '+r.need+' wins to earn the name.':outcome==='win'?'“'+first(g)+'!” shouts the crowd, at the wrong person.':null;
    }
    if(p.bribed===1){
      p.bribed=2;
      if(W.random(s)<RULES.bribe.told){p.caught=1;fans(s,-10);s.school.reputation=clamp(s.school.reputation-3,0,100);feel(s,f,'bought',-20);p.bond-=20;p.pay=0;tell(s,'Somebody talked: the opponent of '+f.name+' was paid. Supporters −10, reputation −3, and the senator pays no more.',f);return 'Somebody talked. '+f.name+' knows that the match was bought.';}
      return 'Nobody noticed that the opponent had been paid.';
    }
    if(p.honest===1){p.honest=2;if(outcome!=='win'){p.pay=Math.floor(p.pay/2);return 'The senator is embarrassed, and will pay only half.';}return 'The senator is on their feet, and so are the guests.';}
    return null;
  }
  // Asks at once if nothing else is open. Otherwise it waits for next week.
  function freeNow(s,f){if(!s.gate.now&&!s.dilemmas.now)ask(s,f,...pending(s,f));}
  // How the opponent of a bribed match begins, or null.
  const paidOff=f=>on(f,'heir')&&f.path.bribed===1?RULES.bribe.start:null;

  /* ---- What the player can do at any time ---- */
  // Setting somebody free before their time. Returns {error, cost}, or null for somebody who is free.
  function release(s,f){
    if(!on(f,'captive','debtor'))return null;
    const cost=f.path.kind==='debtor'?left(f):0;
    return {cost,error:s.dilemmas.now||s.gate.now?'Answer the choice at your school first.':cost?short(s,cost):''};
  }
  function setFree(s,f){
    const r=release(s,f);if(!r)throw Error('They are free already.');if(r.error)throw Error(r.error);
    const soon=early(f),captive=on(f,'captive');if(r.cost){spend(s,r.cost);f.path.done=f.path.need;}
    ask(s,f,captive?'sword':'paid',{why:'early',soon});
    return captive?'The magistrate has signed. The wooden sword is waiting at your school.':'The debt is paid. '+first(f)+' is waiting for you at your school.';
  }
  const sound=s=>!s.gate||typeof s.gate==='object'&&Array.isArray(s.gate.recent)&&(s.gate.now===null||Object.hasOwn(s.fighters,s.gate.now?.id)&&Object.hasOwn(STEPS,s.gate.now.kind));
  return {RULES,KINDS,STEPS,TRADES,parents,start,settle,make,bring,knock,week,due,question,afterMatch,paidOff,left,share,draw,lean,release,setFree,remain,sound};
});
