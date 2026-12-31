/* Fighter rules shared by the player's school and every rival: records, growth,
   aging, results and retirement. Training is in development.js. Works on one fighter object at a time and
   knows nothing about saves, schools or the browser. Rates are provisional. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./development.js'),require('./potential.js'));
  else root.People=factory(root.Arena,root.Development,root.Potential);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,T,Can){
  'use strict';
  // Original saves and exhibition fighters use the first name as before.
  const WOMEN=new Set(('Cassia Livia Octavia Valeria Junia Flavia Silvia Marcia Tullia Sabina Claudia Vesta Zaira Selma Imani Neferu Samira Yasmen Dalila Zuri Farah Halima Anit '+
    'Hilda Sigrun Ragna Edda Yrsa Freya Runa Thyra Astrid Ingrid Greta Thea Daphne Phoebe Xanthe Ariadne Kalliope Ione Melina Eudora Zoe Galatea Myrto Tavia Lyra Sila Vira').split(' '));
  const femaleName=name=>WOMEN.has(String(name).split(' ')[0]);
  const female=f=>f.gender==null?femaleName(f.name):f.gender==='female';
  const YEAR_WEEKS=24, FIRST_YEAR=300; // Week 1 opens year 300. Earlier weeks are zero or negative.
  const XP={win:38,draw:24,loss:24};   // Earned by a local match, for everybody. Circuits.xp has the rest.
  const POINT_XP=10;                   // Saves from before XP stored training points.
  const RECENT=12, FORM=6, LAST=3, RIVALRY=3; // Matches kept in full, how many say how things are going, and how many stay after retirement.
  const KEPT=16;                       // Points left of a retired fighter's Elo.
  const empty=()=>({win:0,loss:0,draw:0});
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const inverse=r=>r==='win'?'loss':r==='loss'?'win':'draw';
  const mod=(a,n)=>((a%n)+n)%n;
  const yearOf=week=>FIRST_YEAR+Math.floor((week-1)/YEAR_WEEKS);
  const weekOfYear=week=>mod(week-1,YEAR_WEEKS)+1;

  /* A fighter record. Fields beyond identity, attributes and techniques:
     build        a key of BUILDS in engine.js, and background one of BACKGROUNDS in world-data.js; both null
                  for the starting eight and anybody from before they existed. from is the town of the
                  background and debut the age at which they entered the arena
     kin          {id, relation} of a former fighter in the family (child, grandchild or sibling), or null
     schoolId     null means unattached; status is active or retired
     birthWeek    week of the year (1-24) when age goes up
     retireWeek   set when a fighter announces a last season
     seasons      one [year, wins, losses, draws, overall] per year with a match; a null
                  year holds results from before the world kept a calendar.
                  Their sum always equals record.
     recent       latest matches, newest first: [week, opponent id, result, method, round, Elo change, how much it wore them];
                  method and round are missing on matches from before rounds existed, and the change
                  on those from before Elo was shown
     met          results against each opponent: {id: [wins, losses, draws]}, with the wins and losses
                  that ended early as a fourth and fifth number once there are any
     ends         how matches ended: a count for each of ENDS, first for wins and then for losses. Matches
                  from before this was kept are missing; endsKnown says whether any are
     potential    about the best overall to expect, which moves with the career; see potential.js. born is where it
                  began, high the best it was once some of that is lost, or null, sway what is moving it now, by reason, and turns its latest moves: [week, change, reason]
     signed       [overall, potential, peak] on first joining the player's school, or null
     streak       wins in a row now; bestStreak is the longest
     confidence   how they feel about fighting, and turn, the turning point they are in; see spirit.js
     ways         how their matches have changed the way they fight, or null; see manner.js
     peak         highest overall reached
     xp           experience to spend on training
     goal         what the fighter is training towards: [kind, key], plus the stage wanted when
                  the player chose it. plan lists the disciplines a trainer would work on.
     auto         true when one of the player's fighters spends XP without being asked
     uses         for classes with real moves, once in the player's school: {move: [tries, how many worked,
                  how many had worked when it was mastered]}. signature is {move, name}, or null
     battlePlan   the plan the player last sent this fighter in with. Offered again, never used by itself; see ORDERS in engine.js
     contract     {wage per week, until: last year it covers}, or null when unattached. extra is the part of the
                  wage above the usual one, and forced marks somebody whom only money brought to the player
                  then: {from: year, wage} is a step up agreed at the start; oath marks five sworn years, and sour the week
                  in which its bitter weeks began; asked is the last year they wanted a raise, and refused that they got none
     hiddenTraits traits from HIDDEN, seen only once scouted
     scouted      the player knows this fighter's exact potential and hidden trait
     morale       0 to 100 for the player's fighters, null for everybody else; see morale.js
     moraleLog    what moved it lately, newest first: [week, reason, change]
     promise      last week in which a promised match keeps the promise, or null
     bid          open offer of a rival school: {schoolId, wage, week it is settled}, or null; see interest.js
     freeSince    week a fighter without a school came onto the market
     waits        weeks on the market so far, for what they ask; see WAITING in economy.js
     circuit      the level they stand on, 0 to 3; see circuits.js. null until first reviewed
     summons      {week} once called to the next level, until the qualifying match is over, or null
     climb        first week in which they may be called again, or null
     titleWait    wins still needed after a lost title match before another chance; see titles.js
     rating       Elo, which orders the rankings; null only while an old save is being upgraded
     peakElo      highest Elo reached
     marks        what a career has left on them, and nick, what the crowd calls them; see marks.js
     vow          what they have sworn to do; see vow.js
     life         the moments worth remembering; see life.js
     tale         what a story in the player's school made of them, a key of KINDS in renown.js, or null
     elos         Elo after each match, oldest first; thinned out once a fighter retires */
  // Kept apart from the match traits in engine.js: these shape a career, not a fight.
  const HIDDEN={
    loyal:{name:'Loyal',desc:'Asks for a fifth less to renew, and forgives more.'},
    ambitious:{name:'Ambitious',desc:'Asks for a fifth more to renew until your reputation is 60, and leaves a school that falls behind. Soon minds waiting for a match.'},
    restless:{name:'Restless',desc:'Renews for only one year at a time.'},
    late:{name:'Late Bloomer',desc:'Keeps improving about three years longer.'},
    hardy:{name:'Hardy',desc:'Always needs only the shortest rest after a match.'}
  };
  // Marks take little room in a save: a letter, the week in base 36 and who it was, for each.
  const LETTERS={scar:'s',ears:'b',patch:'p',ribbon:'r',streak:'w',torque:'t',tablet:'v',ink:'i',paint:'e',laurel:'l'},KIND_OF=Object.fromEntries(Object.entries(LETTERS).map(([k,l])=>[l,k]));
  const foldMarks=l=>l.map(([kind,week,id])=>LETTERS[kind]+(week===null?'':week.toString(36))+(id===null?'':'.'+id)).join(' ');
  const unfoldMarks=text=>text.split(' ').filter(Boolean).map(x=>{const [head,...id]=x.split('.'),week=parseInt(head.slice(1),36);return [KIND_OF[head[0]],Number.isNaN(week)?null:week,id.length?id.join('.'):null];});
  /* The attributes and skills of the retired are saved as plain lists, in the order of E.ATTRS and E.treesFor:
     nobody trains them any more. New ones must go at the end of those orders. */
  const ORDER={attrs:()=>Object.keys(E.ATTRS),skills:f=>E.treesFor(f)};
  function foldNumbers(f){for(const [k,order] of Object.entries(ORDER)){const keys=order(f);if(Object.keys(f[k]).length===keys.length&&keys.every(x=>Object.hasOwn(f[k],x)))f[k]=keys.map(x=>f[k][x]);}}
  const unfoldNumbers=(f,k)=>Array.isArray(f[k])?Object.fromEntries(ORDER[k](f).slice(0,f[k].length).map((x,i)=>[x,f[k][i]])):f[k];
  /* Where they went, as a letter, the week in base 36 and the school, and why where that is known: "jq1.s-tide lr0.s-tide.limit".
     Nobody's school is left empty. */
  const MOVED={joined:'j',left:'l',retired:'r'},MOVED_BY=Object.fromEntries(Object.entries(MOVED).map(([k,l])=>[l,k])),word=x=>typeof x==='string'&&!!x&&!/[ .]/.test(x);
  const plain=m=>MOVED[m.type]&&Number.isInteger(m.week)&&(m.schoolId===null||word(m.schoolId))&&(m.why===undefined?Object.keys(m).length===3:word(m.why)&&Object.keys(m).length===4);
  const foldMoves=l=>l.every(plain)?l.map(m=>MOVED[m.type]+m.week.toString(36)+'.'+(m.schoolId??'')+(m.why?'.'+m.why:'')).join(' '):l;
  const unfoldMoves=text=>text.split(' ').filter(Boolean).map(x=>{const [head,home,why]=x.split('.');return {week:parseInt(head.slice(1),36),type:MOVED_BY[head[0]],schoolId:home||null,...(why&&{why})};});
  function normalize(f){
    const out={build:null,background:null,from:null,debut:null,kin:null,hiddenTraits:[],age:20,region:'Unknown',potential:0,born:null,high:null,signed:null,sway:null,turns:[],confidence:null,turn:null,popularity:0,schoolId:null,status:'active',contract:null,xp:(f.points||0)*POINT_XP,auto:false,rating:null,peakElo:null,elos:[],life:[],vow:null,keeps:[],marks:[],nick:null,uses:null,signature:null,scouted:false,freeSince:null,bid:null,readyWeek:1,birthWeek:1,retireWeek:null,streak:0,bestStreak:0,peak:0,plan:null,goal:null,battlePlan:null,morale:null,moraleLog:[],promise:null,circuit:null,tale:null,summons:null,climb:null,path:null,sword:null,was:null,heirloom:false,titleWait:0,waits:0,ways:null,...f};
    delete out.points;
    out.battlePlan=f.battlePlan?E.cleanPlan(f.battlePlan):null;
    out.attrs={...unfoldNumbers(f,'attrs')};out.techniques={...f.techniques};out.traits=[...(f.traits||[])];out.hiddenTraits=[...out.hiddenTraits];
    out.record={...empty(),...f.record};out.moraleLog=out.moraleLog.map(x=>[...x]);out.moves=typeof f.moves==='string'?unfoldMoves(f.moves):(f.moves||[]).map(m=>({...m}));
    out.born??=out.potential;out.signed=out.signed&&[...out.signed];out.sway=out.sway&&{...out.sway};out.turns=out.turns.map(x=>[...x]);out.turn=out.turn&&[...out.turn];out.seasons=(f.seasons||[]).map(x=>[...x]);out.elos=[...out.elos];out.life=out.life.map(x=>[...x]);out.vow=out.vow&&{...out.vow};out.path=out.path&&{...out.path,asked:[...out.path.asked]};out.keeps=out.keeps.map(x=>[...x]);out.marks=typeof out.marks==='string'?unfoldMarks(out.marks):out.marks.map(x=>[...x]);out.peakElo??=out.rating;out.recent=(f.recent||[]).map(x=>[...x]);
    if(!f.ends){out.ends=noEnds();for(const [,,result,method] of out.recent)countEnd(out,result,method);}
    else out.ends=[...f.ends];
    if(out.ways)out.ways={...out.ways,...(out.ways.by?{by:[...out.ways.by]}:{}),...(out.ways.do?{do:{...out.ways.do}}:{}),...(out.ways.sore?{sore:{...out.ways.sore}}:{})};
    out.met=Object.fromEntries(Object.entries(f.met||{}).map(([k,v])=>[k,[...v]]));
    // Fill disciplines the save does not know about, for new fighters and for ones added to the game later.
    const own=E.CLASSES[f.loadout].skills,base=(out.attrs.dexterity+out.attrs.iq)/2;
    out.skills={...Object.fromEntries([...E.UNIVERSAL,...own].map(k=>[k,clamp(Math.round(base+(own.includes(k)?3:-3)),0,99)])),...unfoldNumbers(f,'skills')};
    T.learnMoves(out); // Careers from before there were real moves.
    out.peak=f.peak||E.overall(out);
    return out;
  }
  /* Overall once was the plain average of the attributes. Moves everything a save keeps on that scale by as much
     as the fighter's own overall moved. Potential also gains the part that only craft can reach, so that nobody
     gains or loses room to grow. */
  function revalue(f){
    const by=E.overall(f)-Math.round(E.average(f)),shift=n=>clamp(n+by,0,99);
    for(const k of ['potential','born'])f[k]=shift(f[k]+T.RULES.bodyMargin);f.peak=shift(f.peak);for(const x of f.seasons)x[4]=shift(x[4]);
  }
  // The same for careers from before overall got its present shares. Nobody's room to grow changes.
  function rescale(f,version){
    const by=E.overall(f)-E.former(f,version),shift=n=>clamp(n+by,0,99);if(!by)return;
    for(const k of ['potential','born','peak'])f[k]=shift(f[k]);if(f.high)f.high=shift(f.high);for(const x of f.seasons)x[4]=shift(x[4]);
  }
  // The early endings, then everything the editor decides.
  const ENDS=['knockout','umpire','spent','yield','decision'];
  const noEnds=()=>Array(ENDS.length*2).fill(0);
  function countEnd(f,result,method){if(method&&result!=='draw')f.ends[(result==='win'?0:ENDS.length)+ENDS.indexOf(E.isEarly(method)?method:'decision')]++;}
  const endings=(f,result)=>result==='win'?f.ends.slice(0,ENDS.length):f.ends.slice(ENDS.length);
  const ended=(f,result)=>endings(f,result).reduce((a,n)=>a+n,0);
  const endsKnown=f=>ended(f,'win')===f.record.win&&ended(f,'loss')===f.record.loss;
  const bouts=f=>f.record.win+f.record.loss+f.record.draw;
  const {room,skillCap,quote,train}=T;

  /* ---- Growth and aging ---- */
  // Average of the attributes gained or lost in a year, by age, before potential is considered. Overall moves by about half as much.
  const RATES=[[20,3.2],[23,2.6],[26,1.8],[28,1],[30,.3],[31,-1],[32,-2.5],[33,-4],[34,-5.5],[35,-7]];
  const yearlyRate=age=>(RATES.find(([limit])=>age<=limit)||[0,-9])[1];
  // A late bloomer grows like somebody three years younger, then ages like anyone else.
  const rateFor=f=>yearlyRate(f.hiddenTraits.includes('late')&&f.age<=32?f.age-3:f.age);
  const stage=f=>f.status==='retired'?'Retired':f.retireWeek!==null?'Final season':f.age<=23?'Rising':f.age<=30?'Prime':'Declining';
  // Legs go first; reading a fight does not fade.
  const FADES={speed:3,endurance:2,power:2,resilience:1.5,strength:1.5,dexterity:1,iq:0};
  function pick(weights,rng){
    const list=Object.entries(weights);let x=rng()*list.reduce((a,[,w])=>a+w,0);
    for(const [k,w] of list){x-=w;if(x<0)return k;}
    return list[list.length-1][0];
  }
  // How much of the usual growth is left this close to potential.
  const roomPace=f=>clamp(Math.sqrt(Math.max(0,room(f))/10),.25,2.2);
  // Points the attributes gain or lose on average in a year, as things stand. report.js explains it to the player.
  const speed=f=>{const rate=rateFor(f);return rate<0?f.turn?.[0]==='second'?0:rate:room(f)<=0?0:rate*roomPace(f)*Can.pace(f);};
  // One week of natural change. The gifted grow faster, everybody at a pace of their own, and growth slows as a fighter nears potential. Returns {attribute: change}.
  function grow(f,rng){
    const attributes=Object.keys(E.ATTRS).length,rate=speed(f),build=E.buildOf(f),changes={};
    if(rateFor(f)<0&&!rate){f.peak=Math.max(f.peak,E.overall(f));return changes;} // A second wind keeps the years away.
    for(let n=Math.floor(Math.abs(rate)*attributes/YEAR_WEEKS+rng());n>0;n--){
      if(rate>0){
        const open=Object.fromEntries(Object.keys(f.attrs).filter(k=>f.attrs[k]<99).map(k=>[k,build?.up.includes(k)?1.4:build?.down.includes(k)?.7:1]));
        if(room(f)<=0||!Object.keys(open).length)break;
        const k=pick(open,rng);f.attrs[k]++;changes[k]=(changes[k]||0)+1;
      }else{
        const k=pick(FADES,rng);if(f.attrs[k]>30){f.attrs[k]--;changes[k]=(changes[k]||0)-1;}
      }
    }
    f.peak=Math.max(f.peak,E.overall(f));
    return changes;
  }
  // Careers end with a year. Somebody who decides it in the last weeks of one stays for the next. The day is the week after the last.
  const NOTICE=6;
  const lastDay=week=>{const next=week-weekOfYear(week)+1+YEAR_WEEKS;return next-week<NOTICE?next+YEAR_WEEKS:next;};
  const lastYear=f=>yearOf(f.retireWeek-1);
  // Chance, at a birthday, that the last season has come.
  const LAST_SEASON={31:.04,32:.08,33:.15,34:.24,35:.36,36:.5,37:.65,38:.8,39:.9};
  function retireChance(f){
    const r=f.record;
    if(f.age>=40)return 1;
    if(f.age<31)return f.age>=25&&bouts(f)>=15&&r.loss>r.win*1.6?.3:0; // Some never break through.
    const fading=f.peak-E.overall(f),last=f.recent.slice(0,FORM),form=last.filter(x=>x[2]==='win').length/Math.max(1,last.length);
    return clamp(LAST_SEASON[f.age]*(1+fading*.06)*(form>=.6?.6:1),0,1);
  }

  /* ---- Results ---- */
  // how is [method, round] as the engine reports them. won, other: popularity for a win, and for anything else.
  function applyResult(f,opponentId,result,week,ready,how=[],[won,other]=[3,1]){
    const year=yearOf(week),index=['win','loss','draw'].indexOf(result);
    f.record[result]++;f.readyWeek=ready;
    f.popularity=Math.min(100,f.popularity+(result==='win'?won:other)+(E.has(f,'showman')?2:0));
    let season=f.seasons[f.seasons.length-1];
    if(!season||season[0]!==year)f.seasons.push(season=[year,0,0,0,0]);
    season[index+1]++;season[4]=E.overall(f);
    f.recent.unshift([week,opponentId,result,...how]);f.recent.length=Math.min(RECENT,f.recent.length);
    const m=f.met[opponentId]??=[0,0,0];m[index]++;
    if(E.isEarly(how[0])&&result!=='draw'){m[3]??=0;m[4]??=0;m[index+3]++;}
    countEnd(f,result,how[0]);
    f.streak=result==='win'?f.streak+1:0;f.bestStreak=Math.max(f.bestStreak,f.streak);
  }
  /* ---- Workload ----
     Three matches in six weeks are fine, and more in the Pits, where each counts for less (the seventh number of a match
     in recent, left out when it is 1). Somebody who fights more often than that begins the next one a little worn. */
  const WORK={weeks:6,most:3,start:[null,{condition:97,stamina:95},{condition:92,stamina:88}],names:['','A little worn','Worn out']};
  // 0, 1 or 2 for a match in a given week.
  const workload=(f,week)=>clamp(Math.floor(f.recent.filter(r=>r[0]>week-WORK.weeks&&r[0]<=week).reduce((a,r)=>a+(r[6]??1),0))-WORK.most+1,0,2);
  // How a fighter begins a match that week: the worse of not having recovered and being worn. Null when fresh.
  function starts(f,week,tired=null){
    const worn=WORK.start[workload(f,week)];
    return tired&&worn?{condition:Math.min(tired.condition,worn.condition),stamina:Math.min(tired.stamina,worn.stamina)}:tired||worn;
  }
  const meetings=(f,id)=>Object.hasOwn(f.met,id)?f.met[id][0]+f.met[id][1]+f.met[id][2]:0;
  const isRivalry=m=>m[0]+m[1]+m[2]>=RIVALRY&&m[0]>0&&m[1]>0;
  /* Grudges grow by themselves when two fighters keep meeting: 0 is none, and GRUDGES names the
     rest. The second and third levels need a win on each side. */
  const GRUDGES=['','Rivals','Bitter rivals','Sworn enemies'];
  const grudge=(f,id)=>{const n=meetings(f,id);return n<2?0:isRivalry(f.met[id])?n>=5?3:2:1;};
  // Every grudge, most meetings first.
  const rivalries=f=>Object.entries(f.met).filter(([id])=>grudge(f,id)).sort((a,b)=>meetings(f,b[0])-meetings(f,a[0]));
  function retire(f){
    if(f.elos.length>KEPT)f.elos=Array.from({length:KEPT},(x,i)=>f.elos[Math.round(i*(f.elos.length-1)/(KEPT-1))]);
    f.status='retired';f.readyWeek=1;f.schoolId=null;f.contract=f.bid=null;f.plan=f.goal=null;f.morale=f.promise=null;f.moraleLog=[];f.sway=f.confidence=f.turn=f.summons=f.climb=f.path=null;f.turns=[];
    f.recent.length=Math.min(LAST,f.recent.length);for(const r of f.recent)if(r.length>6)r.length=6; // Nobody rests from these any more.
    // Retired records are kept for good, so drop one-off opponents to keep saves small.
    for(const id of Object.keys(f.met))if(meetings(f,id)<RIVALRY)delete f.met[id];
  }
  return {femaleName,female,LETTERS,foldMarks,foldMoves,foldNumbers,HIDDEN,mod,YEAR_WEEKS,FIRST_YEAR,XP,POINT_XP,yearOf,weekOfYear,empty,clamp,inverse,pick,normalize,bouts,rescale,room,skillCap,quote,train,revalue,yearlyRate,rateFor,roomPace,speed,stage,grow,retireChance,lastDay,lastYear,ENDS,endings,endsKnown,applyResult,WORK,workload,starts,meetings,isRivalry,GRUDGES,grudge,rivalries,retire};
});
