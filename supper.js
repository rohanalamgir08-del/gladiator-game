/* The supper: the player's school eats together a few times a year. Living side by side makes friends and quarrels,
   always for a reason found in their careers, and everybody answers the same news in their own temper.
   save.table is {ties, gone, cup}: ties are [id, id, kind, week, why, about] with kind 1 for friends, -1 for a quarrel and
   0 for two who have made peace; gone holds who left the table lately: [id, week, how, friends' ids]; and cup is the
   week of the last cup the player shared. It moves morale and wages, never a fight. Uses no randomness and no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./morale.js'),require('./titles.js'));
  else root.Supper=factory(root.Arena,root.People,root.Temper,root.Morale,root.Titles);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,Mood,Belt){
  'use strict';
  const RULES={
    every:6,               // Weeks between two suppers.
    bond:4.5,clash:4,      // How much must bring two together, or set them against each other.
    know:12,learn:6,       // Weeks in the same school before either can happen.
    friends:2,feuds:1,     // The most for one person.
    atOdds:2,calm:12,      // The most quarrels in the school, and weeks between two that start by themselves.
    slow:12,               // Weeks between two friendships.
    fades:48,mends:24,     // Weeks until a quarrel wears off, and until two who made peace may be friends.
    cup:5,peace:-3,        // Morale: a cup with the player, and having to make peace.
    sour:-2,               // What an open quarrel costs both at each supper.
    left:-12,freed:-4,rid:3, // A friend was let go, a friend retired, and the other side of a quarrel is gone.
    pay:.95,               // What somebody with a friend here asks to renew.
    empty:12,seats:2       // Weeks an empty seat is kept, and how many.
  };
  /* Who gets on: 1 or more draws two tempers together, less than 0 keeps them apart. The rest are neither. */
  const SUITS={'gentle humble':2,'eager humble':2,'dry proud':2,'dry wary':2,'boastful eager':1,'eager gentle':2,'gentle wary':1,'dry humble':1,'gentle gentle':1,'humble humble':1,'eager eager':1,'dry dry':1,'fiery gentle':1,'eager fiery':1,
    'boastful proud':-2,'proud proud':-2,'fiery proud':-2,'boastful boastful':-2,'fiery fiery':-1,'boastful fiery':-1,'boastful dry':-1,'boastful wary':-1,'fiery wary':-1,'dry eager':-1,'eager proud':-1};
  const suits=(f,g)=>SUITS[[Temper.of(f),Temper.of(g)].sort().join(' ')]||0;
  const first=f=>f.name.split(' ')[0];
  const own=s=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===s.school.id);
  const table=s=>s.table??={ties:[],gone:[],cup:0};
  const look=s=>s.table||{ties:[],gone:[],cup:0};
  const joined=f=>f.moves.filter(m=>m.type==='joined').pop()?.week??1;
  const together=(s,f,g)=>Math.max(0,s.week-Math.max(joined(f),joined(g)));
  const tie=(s,f,g)=>look(s).ties.find(t=>t.includes(f.id)&&t.includes(g.id))||null;
  // The people somebody is tied to in one way, as [{f, week, why, about}].
  const tied=(s,f,kind)=>look(s).ties.filter(t=>t[2]===kind&&(t[0]===f.id||t[1]===f.id)).map(t=>({f:s.fighters[t[0]===f.id?t[1]:t[0]],week:t[3],why:t[4],about:t[5]}));
  const friends=(s,f)=>tied(s,f,1),feuds=(s,f)=>tied(s,f,-1);

  /* ---- Why ----
     Each reason says how much it counts and tells it afterwards. a and b are who it is about, in the order of the tie. */
    const WHY={
    kin:()=>'They are family.',
    beaten:(s,a,b,x)=>'Both have lost to '+x.name+'.',
    beat:(s,a,b,x)=>'Both have beaten '+x.name+'.',
    elder:(s,a,b)=>first(a)+' took '+first(b)+' under their wing.',
    home:(s,a,b)=>'Both come from '+(a.from&&a.from===b.from?a.from:a.region)+'.',
    gate:()=>'They came through the gate in the same weeks.',
    years:(s,a,b)=>'They have shared a table for '+Math.max(2,Math.floor(together(s,a,b)/P.YEAR_WEEKS))+' years.',
    nature:()=>'They simply get on.',
    peace:()=>'They made peace, and found out why they had fought.',
    place:(s,a)=>'Both want to be your best '+E.CLASSES[a.loadout].name.toLowerCase()+'.',
    sand:(s,a,b)=>first(a)+' beat '+first(b)+' before they shared a roof.',
    pay:(s,a,b)=>first(a)+' is paid more than '+first(b)+', who is better.',
    clash:()=>'Neither can stand how the other talks.',
    side:(s,a,b)=>'You took '+first(a)+'’s side against '+first(b)+'.'
  };
  const reason=(s,t)=>WHY[t[4]](s,s.fighters[t[0]],s.fighters[t[1]],s.fighters[t[5]]);
  // Somebody both have lost to, or both have beaten: the opponent the crowd knows best.
  function shared(s,f,g,side){
    const did=(x,id)=>x.met[id][side]>x.met[id][1-side];
    return Object.keys(f.met).filter(id=>g.met[id]&&s.fighters[id]&&did(f,id)&&did(g,id)).map(id=>s.fighters[id]).sort((a,b)=>b.popularity-a.popularity)[0]||null;
  }
  // [points, why, a, b, about] for everything that speaks for a friendship, and for a quarrel.
  function bonds(s,f,g){
    const out=[],[old,young]=f.age>=g.age?[f,g]:[g,f],weeks=together(s,f,g),beaten=shared(s,f,g,1),beat=shared(s,f,g,0);
    if(f.kin?.id===g.id||g.kin?.id===f.id||f.kin&&f.kin.id===g.kin?.id)out.push([4,'kin',f,g]);
    if(beaten)out.push([1.6,'beaten',f,g,beaten]);
    if(beat)out.push([1.6,'beat',f,g,beat]);
    if(old.age-young.age>=8&&['gentle','humble','dry','wary'].includes(Temper.of(old)))out.push([2,'elder',old,young]);
    if(f.from&&f.from===g.from)out.push([2,'home',f,g]);else if(f.region&&f.region===g.region)out.push([.8,'home',f,g]);
    if(joined(f)>1&&Math.abs(joined(f)-joined(g))<=2)out.push([1.5,'gate',f,g]);
    if(weeks>=2*P.YEAR_WEEKS)out.push([Math.min(2.4,Math.floor(weeks/P.YEAR_WEEKS)*.6),'years',f,g]);
    return out;
  }
  function clashes(s,f,g){
    const out=[],a=E.overall(f),b=E.overall(g),met=f.met[g.id];
    if(f.loadout===g.loadout&&Math.abs(a-b)<=5)out.push([2.5,'place',f,g]);
    if(met&&met[0]!==met[1])out.push([2.5,'sand',...(met[0]>met[1]?[f,g]:[g,f])]);
    const [rich,poor]=(f.contract?.wage||0)>=(g.contract?.wage||0)?[f,g]:[g,f];
    if((rich.contract?.wage||0)>(poor.contract?.wage||0)*1.25&&E.overall(poor)>E.overall(rich))out.push([2.5,'pay',rich,poor]);
    return out;
  }
  // Two people of the same tempers do not always end up the same.
  function chemistry(f,g){let n=7;for(const c of [f.id,g.id].sort().join('|'))n=Math.imul(n^c.charCodeAt(0),16777619);return ((n^n>>>15)>>>0)%200/100-1;}
  function best(list,base,plain){
    const total=list.reduce((n,x)=>n+x[0],base),top=list.sort((a,b)=>b[0]-a[0])[0];
    return {total,top:top||plain};
  }
  const free=(s,f,kind)=>tied(s,f,kind).length<(kind===1?RULES.friends:RULES.feuds);
  function strongest(s,kind){
    const list=own(s),need=kind===1?RULES.know:RULES.learn;let found=null;
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const [f,g]=[list[i],list[j]];if(tie(s,f,g)||together(s,f,g)<need||!free(s,f,kind)||!free(s,g,kind))continue;
      const x=kind===1?best(bonds(s,f,g),suits(f,g)+chemistry(f,g),[0,'nature',f,g]):best(clashes(s,f,g),-suits(f,g)-chemistry(f,g),[0,'clash',f,g]);
      if(x.total>=(kind===1?RULES.bond:RULES.clash)&&(!found||x.total>found.total))found=x;
    }
    return found&&found.top;
  }
  function add(s,kind,a,b,why,about,week=s.week){
    const t=[a.id,b.id,kind,week,why,...(about?[about.id]:[])];table(s).ties.push(t);return t;
  }
  const drop=(s,t)=>{const all=table(s).ties;all.splice(all.indexOf(t),1);};
  // The player has taken a's side against b.
  function sided(s,a,b){if(!tie(s,a,b)&&free(s,a,-1)&&free(s,b,-1)){add(s,-1,a,b,'side');return true;}return false;}

  /* ---- The evening ---- */
  const isNight=s=>s.week%RULES.every===0;
  const nextNight=s=>Math.ceil(s.week/RULES.every)*RULES.every;
  const canShare=s=>isNight(s)&&look(s).cup!==s.week&&own(s).length>1;
  const tell=(s,t)=>{const [a,b]=[s.fighters[t[0]],s.fighters[t[1]]];return {text:(t[2]===1?a.name+' and '+b.name+' have become friends. ':a.name+' and '+b.name+' have fallen out. ')+reason(s,t),ids:[a.id,b.id]};};
  // Before a supper: old quarrels wear off, and at most one friendship and one quarrel begin. Returns news.
  function gather(s,quiet=false){
    const x=table(s),news=[];
    x.gone=x.gone.filter(g=>s.week-g[1]<=RULES.empty);
    for(const t of [...x.ties]){
      const [a,b]=[s.fighters[t[0]],s.fighters[t[1]]];
      if(t[2]===-1&&s.week-t[3]>=RULES.fades){t[2]=0;t[3]=s.week;}
      else if(t[2]===0&&s.week-t[3]>=RULES.mends){
        drop(s,t);if(free(s,a,1)&&free(s,b,1))news.push(tell(s,add(s,1,a,b,'peace')));
      }
    }
    if(!news.length&&(quiet||x.ties.every(t=>t[2]!==1||s.week-t[3]>=RULES.slow))){const f=strongest(s,1);if(f)news.push(tell(s,add(s,1,f[2],f[3],f[1],f[4])));}
    const hot=x.ties.filter(t=>t[2]===-1);
    if(hot.length<RULES.atOdds&&hot.every(t=>s.week-t[3]>=RULES.calm)){const q=strongest(s,-1);if(q)news.push(tell(s,add(s,-1,q[2],q[3],q[1],q[4])));}
    if(!quiet)for(const t of hot)for(const id of [t[0],t[1]])Mood.shift(s,s.fighters[id],'sour',RULES.sour);
    return news;
  }
  // A school that has been together for a while has its friends already: older careers, and schools the player takes over.
  function settle(s){
    if(s.table)return;
    table(s);for(let i=0;i<4;i++)gather(s,true);
    for(const t of s.table.ties)t[3]=Math.max(joined(s.fighters[t[0]]),joined(s.fighters[t[1]]),s.week-(t[2]===1?P.YEAR_WEEKS:RULES.calm));
  }
  function share(s,f){
    if(!canShare(s))throw Error('One cup at each supper.');
    if(!own(s).includes(f))throw Error('Not at your table.');
    table(s).cup=s.week;return Mood.shift(s,f,'cup',RULES.cup);
  }
  // The player makes two who quarrel drink from one cup.
  function peace(s,f){
    if(!canShare(s))throw Error('One cup at each supper.');
    const t=look(s).ties.find(t=>t[2]===-1&&(t[0]===f.id||t[1]===f.id));if(!t||!own(s).includes(f))throw Error('There is no quarrel to settle.');
    const two=[s.fighters[t[0]],s.fighters[t[1]]];
    s.table.cup=s.week;t[2]=0;t[3]=s.week;for(const x of two)Mood.shift(s,x,'peace',RULES.peace);
    return two;
  }
  /* Somebody leaves the player's school. Called while they still belong to it. how: left or retired. Returns the friends
     they leave behind. */
  function parted(s,f,how='left'){
    const x=table(s),near=friends(s,f).map(t=>t.f);
    for(const g of near)Mood.shift(s,g,how==='retired'?'friendFreed':'friendLeft',how==='retired'?RULES.freed:RULES.left,f);
    for(const t of feuds(s,f))Mood.shift(s,t.f,'rid',RULES.rid);
    x.ties=x.ties.filter(t=>t[0]!==f.id&&t[1]!==f.id);
    x.gone=[[f.id,s.week,how,near.map(g=>g.id)],...x.gone.filter(g=>g[0]!==f.id)].slice(0,RULES.seats);
    return near;
  }
  const wage=(s,f)=>friends(s,f).length?RULES.pay:1;
  // Who would mind, for the moment before the player lets somebody go.
  const cost=(s,f)=>friends(s,f).map(t=>({f:t.f,morale:Mood.effect(t.f,RULES.left)}));
  const vacant=s=>look(s).gone.filter(g=>s.week-g[1]<=RULES.empty&&s.fighters[g[0]]&&s.fighters[g[0]].schoolId!==s.school.id).map(([id,week,how,near])=>({f:s.fighters[id],week,how,friends:near}));

  /* ---- Where they sit ----
     Two long sides. Friends end up next to each other or face to face, and quarrels as far apart as the table allows.
     Returns the ids of the far side and then the near side, with null for a place nobody has. */
  function seats(s){
    const ids=[...own(s).sort((a,b)=>joined(a)-joined(b)||(a.id<b.id?-1:1)).map(f=>f.id),...vacant(s).map(x=>x.f.id)],half=Math.max(2,Math.ceil(ids.length/2));
    while(ids.length<half*2)ids.push(null);
    const ties=look(s).ties.filter(t=>t[2]).map(t=>[t[0],t[1],t[2]]).concat(vacant(s).flatMap(x=>x.friends.map(id=>[x.f.id,id,1])));
    const score=()=>ties.reduce((n,[a,b,k])=>{const i=ids.indexOf(a),j=ids.indexOf(b);if(i<0||j<0)return n;const d=Math.hypot(i%half-j%half,(i<half)===(j<half)?0:1.1)+((i<half)===(j<half)&&Math.abs(i-j)>1?2:0);return n+(k>0?d*d:-d*.6);},0);
    for(let again=true,left=20;again&&left--;){
      again=false;let was=score();
      for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
        [ids[i],ids[j]]=[ids[j],ids[i]];const now=score();
        if(now<was-1e-9){was=now;again=true;}else [ids[i],ids[j]]=[ids[j],ids[i]];
      }
    }
    return {ids,half};
  }

  /* ---- What they talk about ----
     The one thing everybody has heard since the last supper: {kind, f, text}. */
  function topic(s){
    const all=own(s),since=s.week-RULES.every,after=w=>w>since&&w<=s.week,[lost]=vacant(s).filter(x=>after(x.week));
    if(lost)return lost.how==='retired'?{kind:'freed',f:lost.f,text:first(lost.f)+' has the wooden sword, and an empty place at the table.'}:{kind:'gone',f:lost.f,text:first(lost.f)+' has left the school. Nobody has taken the seat.'};
    const crown=Belt.reigns(s,r=>r.school===s.school.id&&after(r.from)&&all.some(f=>f.id===r.id)).pop();
    if(crown){const f=s.fighters[crown.id];return {kind:'title',f,text:first(f)+' is '+Belt.champion(crown.key)+'. The good wine is open.'};}
    const last=all.filter(f=>f.retireWeek!==null&&f.retireWeek-s.week<=RULES.every).sort((a,b)=>P.bouts(b)-P.bouts(a))[0];
    if(last)return {kind:'last',f:last,text:first(last)+' has only weeks left before the wooden sword.'};
    const deal=P.YEAR_WEEKS-P.weekOfYear(s.week)<RULES.every?all.filter(f=>f.retireWeek===null&&f.contract&&f.contract.until<=P.yearOf(s.week)).sort((a,b)=>b.popularity-a.popularity)[0]:null;
    if(deal)return {kind:'talks',f:deal,text:first(deal)+'’s contract ends with the year, and everybody knows it.'};
    const fresh=all.filter(f=>joined(f)>1&&after(joined(f))).sort((a,b)=>joined(b)-joined(a))[0];
    if(fresh)return {kind:'fresh',f:fresh,text:first(fresh)+' is new here, and has to find a seat.'};
    // The match they still talk about: a grudge or an early end before anything else, then the latest.
    const heard=all.flatMap(f=>f.recent.filter(r=>after(r[0])&&r[2]!=='draw').map(r=>({f,r,n:P.grudge(f,r[1])*2+(E.isEarly(r[3])?2:0)+(r[0]===s.week?1:0)}))).sort((a,b)=>b.n-a.n||b.r[0]-a.r[0]||b.f.popularity-a.f.popularity)[0];
    if(heard){const {f,r}=heard,g=s.fighters[r[1]];return {kind:r[2]==='win'?'won':'lost',f,text:first(f)+(r[2]==='win'?' beat ':' lost to ')+(g?g.name:'an old rival')+', and nobody talks of anything else.'};}
    return {kind:'quiet',f:null,text:'Bread, beans and a quiet evening.'};
  }
  /* Everybody's answer to it. {x} is whom the talk is about; friend and foe are said by the ones tied to them, and miss by
     a friend of somebody who was let go. quiet has a second line about a friend and about a quarrel, {y}. */
  const LINES={
    proud:{fresh:['{x} may sit there. Not here. There.','Another one. Can {x} fight?'],gone:['We do not need anybody who can be bought.','{x} should have stayed and beaten me.'],freed:['{x} went out standing. That is how I will go.'],title:['One title for {x}. I am counting my own.','{x} wears it well. Lend it to me.'],
      last:['Let {x} win the last one. Then it is my turn.'],talks:['Pay {x}. Then come and talk to me.'],won:['Good. The school wins when {x} wins.','I would have done it a round sooner.'],lost:['{x} dropped the left arm. I said so in spring.','We do not lose to people like that.'],
      quiet:['They have put me at the end of the table. Me.','Somebody has moved my cup.'],friend:['Leave {x} alone. {x} is the only one here worth hearing.'],foe:['Ask {x}. {x} always knows everything.'],miss:['I would have told you to keep {x}. You did not ask.'],pal:['{y} is the only one who tells me when I am wrong.'],row:['I will not sit beside {y}. One of us has to leave.']},
    humble:{fresh:['Is {x} warm enough? I have a second blanket.','{x} can have my seat. I eat quickly.'],gone:['I still set a plate for {x}. Habit.','I hope they are kind to {x} there.'],freed:['{x} showed me how to hold a shield. I never said thank you.'],title:['I polished it for {x}. I did not drop it.','We all won a little of that. {x} said so.'],
      last:['I would like to carry {x}’s things to the gate, if I may.'],talks:['{x} should stay. If it is about money, take it from me.'],won:['{x} earned that. I saw the mornings.','I cheered so loudly that I had to apologise.'],lost:['{x} did not eat. I kept some bread.','It could have been any of us.'],
      quiet:['The beans are good today. Who made them?','I mended the bench. It should hold.'],friend:['{x} is my friend. I still cannot quite believe it.'],foe:['I must have done something to {x}. I wish I knew what.'],miss:['{x} left me their good training sword. I do not want it.'],pal:['{y} saved me a seat. Nobody ever did that.'],row:['I said sorry to {y}. Twice. It did not help.']},
    eager:{fresh:['{x}! Sit here! Do you know any tricks?','Finally I am not the newest! Hello, {x}!'],gone:['Is {x} really not coming back? Really?','Can we write to {x}? Can {x} read?'],freed:['Do they let {x} keep the wooden sword? For ever?'],title:['Can I hold it? {x}! Can I hold it?','I touched it. {x} let me touch it!'],
      last:['{x} cannot stop now! There is so much left to teach me!'],talks:['You are keeping {x}, yes? Say yes!'],won:['Did you all see {x}? I saw it! I was right there!','Show me that move again, {x}! With the spoon!'],lost:['{x} nearly had it! One more round!','I know what {x} should have done. Shall I show you?'],
      quiet:['Is anybody going to eat that?','I can balance four cups. Watch. Watch!'],friend:['{x} is my best friend! {x} knows it, I tell them every day!'],foe:['{x} says I talk too much. Me! I hardly ever talk!'],miss:['Who is going to tell me I am doing it wrong now?'],pal:['{y} and I are going to be champions. Both. We agreed.'],row:['{y} hid my sandals. I know it was {y}.']},
    dry:{fresh:['I learn their names after a year. Saves time.','Welcome, {x}. The soup gets worse.'],gone:['One plate fewer. Same pot.','{x} owed me four cups. Clever.'],freed:['{x} got out alive. Show-off.'],title:['Now {x} will want a cushion.','Lovely. Something else to polish.'],
      last:['{x} still has weeks. I have had colds that lasted longer.'],talks:['{x} is reading a contract. First book of the year.'],won:['{x} won. Tomorrow we hear about it again.','Well done, {x}. Pass the salt.'],lost:['{x} fell down. It happens to most of us, once.','The sand looked comfortable. {x} checked.'],
      quiet:['Beans. I had been hoping for beans.','Nobody is shouting. Enjoy it, it will not last.'],friend:['I do not mind {x}. Do not repeat that.'],foe:['{x} and I agree on one thing. We both like it when I leave.'],miss:['It is quieter without {x}. I dislike it.'],pal:['{y} is less stupid than the rest. High praise.'],row:['I would argue with {y}, but one of us would have to think.']},
    boastful:{fresh:['{x}! Sit. I will tell you how I won the first one.','New here? You are looking at the best of them.'],gone:['{x} left because of me. The shadow was too long.','More bread for the ones who matter!'],freed:['{x} was great. I taught them most of it.'],title:['{x} learned that from me. All of it.','A fine title. I once nearly had two.'],
      last:['I will give a speech for {x}. An hour. Perhaps two.'],talks:['If {x} goes, you still have me. So nothing changes.'],won:['Good win, {x}. Reminds me of me.','I told {x} exactly what to do. Ask anyone.'],lost:['I have never lost like that. Differently, yes.','{x} should have asked me first.'],
      quiet:['Have I told you about the time I fought three at once?','It was two lions. Last week I said one. It was two.'],friend:['{x} and I! Has this city ever seen a better pair?'],foe:['{x} tells it wrong. I was there, and I was magnificent.'],miss:['Who is going to laugh at the lion story now?'],pal:['{y} laughs before the end of the story. A true friend.'],row:['{y} says it was a dog. It was a lion!']},
    wary:{fresh:['{x} looked at the door twice. Interesting.','I will talk to {x} when I know who sent them.'],gone:['First {x}. Who is next?','I saw {x} pack. I said nothing.'],freed:['{x} got to the gate. Few do.'],title:['Now everybody is watching {x}. That is not a gift.','I checked. The gold is real.'],
      last:['{x} is counting the days. So am I.'],talks:['There was a stranger at the gate, asking for {x}.'],won:['{x} won. They will have seen how, next time.','I watched {x}’s left foot. Better.'],lost:['Somebody told them about {x}’s knee.','I saw it coming. I should have said so.'],
      quiet:['Somebody has been in the store room. Two loaves.','I sit where I can see the door.'],friend:['I trust {x}. I do not say that about people.'],foe:['Watch {x}. That is all I will say.'],miss:['{x} was the one I trusted here. I will finish my contract.'],pal:['{y} knows where I keep my money. Nobody else does.'],row:['{y} smiles too much. I count my spoons.']},
    gentle:{fresh:['Come and sit, {x}. It is loud, but they are kind.','{x} looks tired. Let them eat first.'],gone:['I packed some bread for {x}. It is a long road.','The table feels lopsided without {x}.'],freed:['{x} will sleep in a real bed now. I am so glad.'],title:['Look at {x}. I have never seen that smile before.','I made a small wreath for {x}. It is a bit crooked.'],
      last:['I do not want {x} to go. I want {x} to get there.'],talks:['{x} is not eating. Will you talk to them tonight?'],won:['Is the other one all right? … Then I am happy for {x}.','{x} was so nervous this morning. Look at them now.'],lost:['Do not tease {x} tonight. Please.','I sat with {x} until the bandage was on.'],
      quiet:['The cat had kittens. Under the armour. Do not move it.','I like it when everybody is here.'],friend:['{x} walked with me when I could not sleep. I do not forget that.'],foe:['I tried with {x}. I will try again tomorrow.'],miss:['I kept {x}’s cup. In case.'],pal:['{y} makes me laugh until the soup gets cold.'],row:['{y} and I are not talking. It makes my stomach hurt.']},
    fiery:{fresh:['Does {x} hit hard? We will see tomorrow.','{x} is in my seat. {x} has until I sit down.'],gone:['TRAITOR! … I will miss {x}.','I hope we meet {x} in the arena. I hope it is me.'],freed:['{x} never backed down. Not once. Drink to that!'],title:['TO {x}! LOUDER!','Let them try to take it from {x}!'],
      last:['Give {x} a real one to finish with! Not some farmer!'],talks:['If they take {x}, I will go and fetch {x} back!'],won:['{x} made them eat sand! Ha!','That is how we do it here!'],lost:['Give me the one who did that to {x}. Give me a week.','Nobody laughs at {x}. NOBODY.'],
      quiet:['Who took the last fig? WHO?','Too quiet. I do not like quiet.'],friend:['Touch {x} and you deal with me.'],foe:['Keep {x} away from me tonight. I mean it.'],miss:['YOU LET {x} GO? … I have nothing more to say to you.'],pal:['{y} and I broke a table last night. We were only talking!'],row:['One more word from {y}. ONE.']}
  };
  // What everybody says about the topic, as {id: text}. Whoever it is about speaks for themselves, and two of the same
  // temper do not say the same thing.
  function voices(s,about=topic(s)){
    const x=about.f,left=x&&about.kind==='gone'?vacant(s).find(v=>v.f===x):null,out={},used=new Set();
    for(const f of own(s)){
      const mine=LINES[Temper.of(f)],fill=(k,g)=>{
        let n=s.week;for(const c of f.id)n=Math.imul(n,31)+c.charCodeAt(0)|0;
        const list=mine[k].map(l=>l.replaceAll('{x}',g?first(g):'').replaceAll('{y}',g?first(g):'')),i=Math.abs(n)%list.length;
        return list.slice(i).concat(list.slice(0,i)).find(l=>!used.has(l));
      };
      const t=x&&x!==f?tie(s,f,x):null,row=feuds(s,f)[0],pal=friends(s,f)[0];
      // The first of these that is still unsaid. Whoever has nothing to do with the news may have something else on their mind.
      const text=x===f&&Mood.says(s,f,about.kind==='talks')||left?.friends.includes(f.id)&&fill('miss',x)||t&&t[2]===-1&&fill('foe',x)||t&&t[2]===1&&fill('friend',x)||
        row&&fill('row',row.f)||pal&&about.kind==='quiet'&&fill('pal',pal.f)||x!==f&&fill(about.kind,x)||fill('quiet')||Mood.says(s,f);
      used.add(text);out[f.id]=text;
    }
    return out;
  }
  // Whom to look at first: whoever has most to say about the news.
  const opener=(s,about=topic(s))=>{const all=own(s);return all.find(f=>vacant(s)[0]?.friends.includes(f.id)&&about.kind==='gone')||all.find(f=>feuds(s,f).length)||(about.f&&all.includes(about.f)?about.f:all[0])||null;};
  return {RULES,SUITS,WHY,LINES,suits,friends,feuds,tie,reason,sided,isNight,nextNight,canShare,gather,settle,share,peace,parted,wage,cost,vacant,seats,topic,voices,opener};
});
