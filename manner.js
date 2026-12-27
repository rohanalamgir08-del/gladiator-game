/* How somebody's way of fighting changes over a career. Everybody has one, rivals too, and it follows from who they are,
   what they have trained and what their matches have taught them. What wins is used more and what keeps failing is dropped,
   a little after every match; age takes the legs first, and lets the patient ones reinvent themselves. Losing the same way
   again and again, winning run after run, or getting old brings a crossroads: get better at what they do best, or mend
   what hurts them. The player chooses for their own fighters (see dilemmas.js), everybody else by temper.
   fighter.ways is null until the first match changes something, and then
     by    seven shifts in hundredths: how often they lead, where they stand, how heavy they strike, and the four answers
     do    lessons, each from -2 to 2: cut, thrust, smash, control (their own attacks), no-cut and so on (against them),
           careful (not walking into counters) and feet (getting the distance they want)
     sore  how often each thing has beaten them lately, such as {counter:2.5}
     is    the name of their style as a code, see called in styles.js, and since the matches they had when it changed
     asked the week of their last crossroads, and open the kind of one that waits: hurt, age or run
     seen  1 once their temper has taken over in a match, for anybody to notice
   Works on one fighter at a time; uses no randomness and no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./temper.js'));
  else root.Manner=factory(root.Arena,root.Temper);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,Temper){
  'use strict';
  const S=E.Styles;
  const RULES={
    most:[32,75,70,90,90,90,90], // How far each shift can go.
    answer:55,lead:7,near:6,heavy:12, // How much one match moves them, in hundredths, times how clear its lesson was.
    lost:1.4,keep:.985,          // A defeat teaches more, and everything fades a little.
    old:30,settled:35,pull:[-1.6,0,.8,1,-3,1.4,1.8], // What a match at settled takes from the legs and gives to the head. It begins after old.
    sore:3,heal:.6,              // Defeats of one kind that bring a crossroads, and how much a win takes away.
    run:7,wait:24,apart:6,       // Wins in a row that bring one; weeks between two; matches between two names.
    most2:2,share:[.35,.33,.2,.12] // The most of one lesson. How much damage usually comes from cuts, thrusts, smashes and takedowns.
  };
  const TYPES=['cut','thrust','smash','control'],clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const bouts=f=>f.record.win+f.record.loss+f.record.draw;
  const blank=()=>({by:[0,0,0,0,0,0,0]});
  const code=f=>f.ways?.is||S.called(E.prepared(f)),name=f=>S.title(code(f)),described=f=>S.described(code(f));
  /* What one match has shown side i: how often each answer held, whether leading paid, where it went well, and what hurt. */
  function read(match,i){
    const me=match.sides[i],foe=match.sides[1-i],held=['blocks','steps','stands','counters'].map(k=>me.stats[k]),tried=foe.seen.map((n,k)=>Math.max(0,n-foe.f.met[k]));
    const at=[0,0,0],been=[0,0,0],from=[0,0,0,0],big=[0,0],small=[0,0];let countered=0,count=0;
    for(const e of match.events){been[e.dist]++;for(const b of e.beats){
      const landed=b.type==='score';if(!landed&&!S.ANSWERS.includes(b.type))continue;
      const mine=(landed?b.fighter:1-b.fighter)===i,n=b.amount||0;
      if(landed){at[e.dist]+=mine?n:-n;if(!mine)from[TYPES.indexOf(S.ATTACKS[b.technique].type)]+=n;}
      else if(b.type==='counter'){at[e.dist]+=mine?-n:n;if(mine){countered+=n;count++;}}
      if(mine){const x=b.heavy?big:small;x[0]++;if(landed)x[1]++;}
    }}
    return {me,foe,held,tried,at,been,from,big,small,countered,count};
  }
  const sum=l=>l.reduce((a,b)=>a+b,0);
  // What beat them, as a key of LESSONS, or null when it was nothing in particular.
  function cause(x){
    const all=sum(x.from)+x.countered;if(all<12)return null;
    const ways=TYPES.map((t,k)=>['no-'+t,x.from[k]/all/RULES.share[k]]);if(x.count>=2)ways.push(['careful',x.countered/all/.2]);
    const near=x.me.f.near,far=sum(x.been.map((n,d)=>Math.abs(d-near)>.85?n:0))/sum(x.been);ways.push(['feet',far/.4]);
    const [key,n]=ways.sort((a,b)=>b[1]-a[1])[0];return n>=1.35?key:null;
  }
  /* After a match, for side i. Returns {from, to, why} when the name of their style has changed, or null. */
  function afterMatch(f,match,i,result,week){
    if(!match.sides[i].seen||!match.events)return null; // Only a result is known.
    const x=read(match,i),w=f.ways??=blank(),was=w.is||S.called(E.prepared(f)),n=[0,0,0,0,0,0,0],tried=sum(x.tried),held=sum(x.held);
    const {temper,wit}=E.prepared(f),open=(.55+.45*wit*S.MIND[temper].open)*(result==='loss'?RULES.lost:1)*(f.age<=23?1.3:f.age>=30?.8:1);
    if(tried>=3)x.tried.forEach((t,k)=>{n[3+k]+=RULES.answer*(x.held[k]-t*held/tried)/tried;});
    const led=x.me.stats.attempts,met=x.foe.stats.attempts;
    if(led>=3&&met>=3)n[0]+=RULES.lead*((x.me.stats.landed/led)-(1-x.foe.stats.landed/met));
    const best=x.at.indexOf(Math.max(...x.at)),gap=best-x.me.f.near;if(x.at[best]>5)n[1]+=RULES.near*clamp(gap,-1,1)*Math.min(1,x.at[best]/25);
    if(x.big[0]>=2&&x.small[0]>=2)n[2]+=RULES.heavy*(x.big[1]/x.big[0]-x.small[1]/x.small[0]+.08);
    const age=clamp((f.age-RULES.old)/(RULES.settled-RULES.old),0,1);
    w.by=w.by.map((v,k)=>Math.round(clamp((v+n[k]*open+age*RULES.pull[k])*(1-(1-RULES.keep)*(1-age)),-RULES.most[k],RULES.most[k])*10)/10||0);
    if(x.me.shown)w.seen=1;
    // What keeps beating them.
    const sore=w.sore||{};if(result==='win')for(const k in sore){sore[k]=Math.round((sore[k]-RULES.heal)*10)/10;if(sore[k]<=0)delete sore[k];}
    const why=result==='loss'?cause(x):null;if(why)sore[why]=(sore[why]||0)+1;
    if(Object.keys(sore).length)w.sore=sore;else delete w.sore;
    if(!w.open&&week-(w.asked??-99)>=RULES.wait){
      const worst=Object.entries(sore).sort((a,b)=>b[1]-a[1])[0];
      w.open=worst&&worst[1]>=RULES.sore?'hurt':f.age>=32&&!w.aged&&S.nature(f,E).lead>.5?'age':f.streak>0&&f.streak%RULES.run===0?'run':undefined;
      if(!w.open)delete w.open;
    }
    return renamed(f,was,why?why:result==='win'?'won':'');
  }
  /* Careers from before styles changed only know results. The matches somebody still remembers are fought again until they end
     as they did, and teach what they would have. person(id) finds an opponent. Returns [week, what afterMatch returned] for each. */
  function recall(f,person){
    const out=[];
    for(const [week,id,result] of [...f.recent].reverse()){
      const o=person(id);if(!o)continue;
      for(let n=0;n<8;n++){
        const m=E.run(E.createMatch({...f,start:null},{...o,start:null},E.seeded(Math.floor(S.hash(f.id+id+week+':'+n)*1e9)))),got=m.winner===null?'draw':m.winner===0?'win':'loss';
        if(got!==result)continue;
        if(f.ways?.since)f.ways.since--;out.push([week,afterMatch(f,m,0,result,week)]);break;
      }
    }
    if(f.ways)delete f.ways.seen; // Nobody was watching for that then.
    return out;
  }
  function renamed(f,was,why){
    const w=f.ways,now=S.called(E.prepared(f),was);
    if(!w.is){w.is=was;w.since=bouts(f);}
    if(now===was||bouts(f)-w.since<RULES.apart)return null;
    w.is=now;w.since=bouts(f);
    // A reason has to fit what has changed: nobody becomes bolder because of counters.
    const less=now[0]<was[0],fits=why==='careful'?less||now[1]<was[1]:why==='feet'?now[3]!==was[3]:why.startsWith('no-')?now[2]!==was[2]:!!why;
    const reason=f.age>RULES.old&&(less||now[2]!=='1'&&was[2]==='1')?'age':fits?why:'drift';
    return {from:was,to:now,why:reason};
  }

  /* ---- A crossroads ---- */
  const WORDS={cut:'cuts',thrust:'thrusts',smash:'smashes',control:'takedowns'};
  // What they do best: the kind of attack they use most.
  function best(f){
    const by={};for(const m of E.prepared(f).moves)by[m.type]=(by[m.type]||0)+Math.exp(m.like+m.sure*.5);
    return Object.entries(by).filter(([k])=>(f.ways?.do?.[k]||0)<RULES.most2).sort((a,b)=>b[1]-a[1])[0]?.[0]||'cut';
  }
  // What hurts them: what has beaten them lately, or else the kind of attack their answers suit least.
  function worst(f){
    const sore=Object.entries(f.ways?.sore||{}).filter(([k])=>(f.ways.do?.[k]||0)<RULES.most2).sort((a,b)=>b[1]-a[1])[0];if(sore)return sore[0];
    const p=E.prepared(f),t=S.shares(p.prefers),gets={};
    for(const a of Object.values(S.ATTACKS)){const g=gets[a.type]??=[0,0];g[0]+=sum(a.beats.map((b,k)=>b*t[k]));g[1]++;}
    return 'no-'+TYPES.map(k=>[k,gets[k][0]/gets[k][1]-(p.wary[k]||0)]).sort((a,b)=>b[1]-a[1])[0][0];
  }
  const against=k=>k==='careful'?'counters':k==='feet'?'people who keep them where they do not want to be':WORDS[k.slice(3)];
  // The two ways on. Each is {lessons: {key: change}, by: shifts}.
  function roads(f){
    const kind=f.ways?.open||'run',top=best(f),low=worst(f);
    if(kind==='age')return {kind,top,low,
      deepen:{lessons:{[top]:1,feet:-1},by:[8,0,15,0,0,0,0]},
      mend:{lessons:{careful:1,[top]:-1},by:[-22,0,-10,10,-25,5,40]}};
    const lean={'no-cut':[0,0,0,30,-15,20,0],'no-thrust':[0,0,0,0,30,-25,0],'no-smash':[0,0,0,-30,30,0,10],'no-control':[0,0,0,0,-15,30,0],careful:[-12,0,-35,0,0,0,0],feet:[0,0,0,0,0,0,0]}[low];
    return {kind,top,low,deepen:{lessons:{[top]:1,[low]:-1},by:[6,0,10,0,0,0,0]},mend:{lessons:{[low]:1,[top]:-1},by:lean}};
  }
  // The proud and the hot-headed get even better at what they do; others mend what hurts them.
  const own=f=>['proud','boastful','fiery','eager'].includes(Temper.of(f))?'deepen':'mend';
  // Takes one of them. Returns what afterMatch returns.
  function take(f,road,week){
    const {[road]:x,low,kind}=roads(f),w=f.ways??=blank(),was=code(f),d=w.do||{};
    for(const [k,n] of Object.entries(x.lessons)){d[k]=clamp((d[k]||0)+n,-RULES.most2,RULES.most2);if(!d[k])delete d[k];}
    w.by=w.by.map((v,k)=>clamp(v+x.by[k],-RULES.most[k],RULES.most[k])||0);w.do=d;if(!Object.keys(d).length)delete w.do;
    if(kind==='age')w.aged=1;
    if(w.sore){delete w.sore[low];if(!Object.keys(w.sore).length)delete w.sore;}
    delete w.open;w.asked=week;w.since=Math.min(w.since??0,bouts(f)-RULES.apart);
    return renamed(f,was,road==='mend'&&kind!=='run'?(kind==='age'?'age':low):'grew');
  }
  const WHY={won:'It wins matches, so it stays',grew:'It came with training',drift:'It happened a little with every match','no-cut':'Too many cuts got through','no-thrust':'Too many thrusts got through','no-smash':'Too many heavy blows got through','no-control':'Too many times on the sand',careful:'Too many counters taught them',feet:'Too many matches at the wrong distance',age:'The legs are not what they were'};
  // What a career keeps of it once it is over. Of most rivals only the name of their style stays, so that saves stay small.
  function retire(f,whole=true){const now=code(f);if(f.ways)f.ways=whole?{by:f.ways.by.map(n=>Math.round(n)||0),is:f.ways.is,...(f.ways.do?{do:f.ways.do}:{})}:now===S.called(E.prepared({...f,ways:null}))?null:{is:now};}
  // What they have learned, and what they have let go, in words.
  function lessons(f){
    const good=[],bad=[];
    for(const [k,n] of Object.entries(f.ways?.do||{})){const text=WORDS[k]?(n>0?'Has worked hard on '+WORDS[k]+'.':'Has let their '+WORDS[k]+' slip.'):k==='feet'?(n>0?'Gets the distance they want.':'Cannot always get the distance they want.'):n>0?'Has learned to deal with '+against(k)+'.':'Has never learned to deal with '+against(k)+'.';(n>0?good:bad).push(text);}
    return {good,bad};
  }
  return {RULES,WHY,WORDS,code,name,described,afterMatch,roads,own,take,against,lessons,best,worst,retire,recall,read,cause};
});
