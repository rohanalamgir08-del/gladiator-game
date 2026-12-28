/* The season as a race for the Schools Cup: what every match is worth, the council's rankings, who gets one of the
   eight places, the five members of the council and what they remember. cup.js has the Cup itself. Works on a save,
   without a browser. Functions that change something return lines of news: {text, ids, own}. Numbers are first guesses.

   Season Merit. A match is worth part result and part how strong the opponent was: their chance to beat an average
   gladiator, from results only (Elo). An opponent who grows later makes an old win worth more; one who fades does not
   take anything away. Several matches against one opponent count as one. A fighter's merit is the average, pulled a
   little towards what is usual at their level until they have fought enough. A school's is the average of its best six,
   and a little more for a good seventh and eighth. A match stays with the school that sent the fighter.

   save.race:
     year   the year it is about
     log    matches before selection day: [week, a, b, school of a, school of b, winner (0, 1 or 2 for a draw), strength of a, of b].
            Strengths are as they were then, from 0 to 1000. Emptied when a new year begins.
     lists  rankings published this year, oldest first: {week, rows: [[school id, merit from 0 to 1000]], say: [[kind, ...ids]]}
     pick   the decision of selection day, or null: {field: ids by seed, last, out, votes, why, seen}. last got the last open place and
            out the next one that did not. votes has a figure for each member, 1 for last and 0 for out, or is '' when it was not close.
     past   earlier decisions, newest first: [year, field, last, out, votes, why] */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./schools.js'),require('./world-data.js'),require('./economy.js'));
  else root.Race=factory(root.Arena,root.People,root.Circuits,root.Titles,root.Tournaments,root.Schools,root.WorldData,root.Economy);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,Belt,Tour,House,D,M){
  'use strict';
  const RULES={
    weeks:[10,12,14,16],day:18,  // Weeks of the year with a ranking, and selection day.
    field:8,large:4,             // Places, and how many of them are open to every region.
    result:.25,                  // What the result counts for; the rest is the opponent.
    average:1525,scale:400,      // Elo of an average gladiator, and how fast the chance against one changes with it.
    typical:[.33,.45,.575,.67],below:.02,extra:2,least:3, // Merit at each level, how far below it the matches still to come are put, and how many of those there are.
    best:6,missing:.3,depth:[.24,.16],from:.45,          // Fighters who count in full, a missing one, and the share of the seventh and eighth above a mark.
    good:.5,                     // Merit that makes a season successful.
    strong:.6,                   // Strength of a strong opponent.
    close:.0055,                 // Two schools this near each other are for the council to decide. Schools stand closer in a bigger world, so there it is less.
    wound:5                      // Years a school talks about a place it was refused.
  };
  const {clamp}=P,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  const start=()=>({year:null,log:[],lists:[],pick:null,past:[]});
  const school=(s,id)=>House.find(s,id),isOwn=(s,id)=>id===s.school.id;
  const homes=s=>[s.school,...Object.values(s.schools)];
  const members=(s,id)=>Object.values(s.fighters).filter(f=>f.status==='active'&&f.schoolId===id);
  const weekIn=(year,n)=>(year-P.FIRST_YEAR)*P.YEAR_WEEKS+n;
  const strength=f=>1/(1+10**((RULES.average-f.rating)/RULES.scale));

  /* ---- What a match is worth ---- */
  // Called before a match changes anybody's Elo.
  const note=people=>people.map(f=>Math.round(strength(f)*1000));
  function write(s,people,winner,were){
    if(P.weekOfYear(s.week)>=RULES.day)return;
    const [a,b]=people;if(!a.schoolId&&!b.schoolId)return;
    s.race.log.push([s.week,a.id,b.id,a.schoolId||'',b.schoolId||'',winner??2,...were]);
  }
  // Every match of every fighter, by school: {school id: {fighter id: [{week, foe, home: the other school, result, then, now, at: strength that counts, worth}]}}
  function books(s,until=Infinity){
    const out={},now={};
    const today=id=>now[id]??=strength(s.fighters[id]);
    for(const [week,a,b,ha,hb,w,sa,sb] of s.race.log){
      if(week>=until)continue;
      for(const [id,foe,home,away,result,then] of [[a,b,ha,hb,w===2?.5:w===0?1:0,sb/1000],[b,a,hb,ha,w===2?.5:w===1?1:0,sa/1000]]){
        if(!home)continue;
        const at=Math.max(then,(then+today(foe))/2);
        ((out[home]??={})[id]??=[]).push({week,foe,home:away,result,then,now:today(foe),at,worth:RULES.result*result+(1-RULES.result)*at});
      }
    }
    return out;
  }
  // The season of one fighter. usual: merit that is normal at their level.
  function season(s,id,list){
    const by={};for(const m of list)(by[m.foe]??=[]).push(m.worth);
    const each=Object.values(by).map(mean),usual=RULES.typical[Ring.reached(s.fighters[id])],open=RULES.extra+Math.max(0,RULES.least-each.length),n=r=>list.filter(m=>m.result===r).length;
    return {id,list,usual,merit:(each.reduce((x,y)=>x+y,0)+open*(usual-RULES.below))/(each.length+open),strength:mean(list.map(m=>m.at)),win:n(1),loss:n(0),draw:n(.5)};
  }
  // people: seasons, best first.
  function total(people){
    const v=people.map(p=>p.merit),{best,missing,depth,from}=RULES;
    return mean(Array.from({length:best},(_,i)=>v[i]??missing))+depth.reduce((sum,share,i)=>sum+Math.max(0,(v[best+i]??0)-from)*share,0);
  }
  function side(s,id,book){
    const people=Object.entries(book||{}).map(([who,list])=>season(s,who,list)).sort((a,b)=>b.merit-a.merit),all=people.flatMap(p=>p.list),sum=k=>people.reduce((n,p)=>n+p[k],0);
    return {id,people,merit:total(people),strength:mean(all.map(m=>m.at)),win:sum('win'),loss:sum('loss'),draw:sum('draw')};
  }
  // Every school, best first. An empty school is not one yet: the player's, while the past is played.
  function table(s,until){
    const b=books(s,until);
    return homes(s).filter(h=>b[h.id]||members(s,h.id).length).map(h=>side(s,h.id,b[h.id])).sort((x,y)=>y.merit-x.merit||(x.id<y.id?-1:1));
  }
  // What a merit means at each strength, in words. Elo itself is never shown.
  const opposition=v=>v>=.72?'Elite':v>=RULES.strong?'Strong':v>=.45?'Even':v>=.3?'Modest':'Easy';

  /* ---- Who gets in ----
     The best of every region has a place, wherever it stands. The other four go to the best of the rest. order: school ids, best first. */
  function field(s,order){
    const lead={};for(const id of order)lead[school(s,id).region]??=id;
    const leaders=new Set(Object.values(lead)),large=order.filter(id=>!leaders.has(id)),last=large[RULES.large-1]??null,out=large[RULES.large]??null;
    return {leaders,last,out,next:large.slice(RULES.large),in:order.filter(id=>leaders.has(id)||large.indexOf(id)<RULES.large)};
  }
  const latest=s=>s.race.lists.at(-1)||null;
  const order=list=>list.rows.map(r=>r[0]);
  const place=(list,id)=>{const i=list?order(list).indexOf(id):-1;return i<0?null:i+1;};
  const merit=(list,id)=>(list.rows.find(r=>r[0]===id)?.[1]??0)/1000;
  // For a list before selection day this is who would get in; on the day it is who did.
  function standing(s,list=latest(s)){
    if(!list)return null;
    const ids=order(list),f=field(s,ids),pick=s.race.pick;
    if(pick&&P.weekOfYear(list.week)===RULES.day)return {...f,last:pick.last,out:pick.out,in:pick.field};
    return f;
  }
  // The next week with a ranking or a decision, or null when the season is decided.
  function nextList(s){
    const y=P.yearOf(s.week),n=P.weekOfYear(s.week),w=[...RULES.weeks,RULES.day].find(w=>w>n);
    return w?weekIn(y,w):null;
  }
  const day=s=>weekIn(P.yearOf(s.week)+(P.weekOfYear(s.week)>RULES.day?1:0),RULES.day);

  /* ---- What the years have left ---- */
  const last=s=>s.race.past.find(x=>x[0]===P.yearOf(s.week)-1)||null;
  const years=(s,id)=>s.race.past.filter(x=>x[1].includes(id)).map(x=>({year:x[0],seed:x[1].indexOf(id)+1}));
  // The best of a region is the first of it among the seeds.
  const champions=(s,x)=>{const out={};for(const id of x[1]){const h=school(s,id);if(h)out[h.region]??=id;}return new Set(Object.values(out));};
  // {holder, region, first, streak}: marks beside a name. inside: it is in the field that is shown, so a streak would go on.
  function marks(s,id,inside){
    const x=last(s),before=years(s,id),y=P.yearOf(s.week);let streak=0;
    while(before.some(b=>b.year===y-1-streak))streak++;
    return {holder:s.cup.past.find(([year])=>year<y)?.[1]===id,region:!!x&&champions(s,x).has(id),first:!!inside&&!before.length&&s.race.past.length>=5,streak:inside&&streak>=2?streak+1:0};
  }
  // Decisions about the last place that were close, newest first: {year, in, out, votes, why}.
  const disputes=(s,test=()=>true)=>s.race.past.filter(x=>x[4]).map(([year,,to,out,votes,why])=>({year,to,out,votes,why})).filter(test);
  // The latest one between two schools, not too long ago.
  const wound=(s,a,b)=>disputes(s,x=>P.yearOf(s.week)-x.year<=RULES.wound&&[x.to,x.out].includes(a)&&[x.to,x.out].includes(b))[0]||null;

  /* ---- The council ----
     Five members, always the same. Each looks at two things besides the ranking, first the one they care for most. */
  const COUNCIL=[
    {id:'varro',name:'Cornelia Varro',role:'Keeper of the Laurels',values:'Titles and tradition',says:'Champions are what this Cup was made for. A school that keeps them, or has won it all before, has earned some patience.',looks:['titles','history']},
    {id:'ferrox',name:'Marcus Ferrox',role:'Champion of an older day',values:'Hard matches',says:'I fought everybody they put before me. I want to see who else did.',looks:['opposition','scalps']},
    {id:'drusa',name:'Livia Drusa',role:'Patron of the Games',values:'The crowd',says:'Sixty thousand people come to be moved. Send me somebody they will shout for.',looks:['crowd','fame']},
    {id:'stonmark',name:'Hilda Stonmark',role:'Envoy of the North',values:'Small schools',says:'Gold buys rooms and doctors. I ask what a school did with what it had.',looks:['poor','youth']},
    {id:'serran',name:'Gaius Serran',role:'Magistrate of the Schools',values:'Depth and discipline',says:'One great fighter is luck. Eight good ones are a school.',looks:['depth','steady']}
  ];
  // What a member sees in a school, and how big a difference between two schools has to be to matter.
  const LOOKS={
    titles:[1,(s,x)=>Belt.KEYS.filter(k=>s.fighters[s.titles[k].holder]?.schoolId===x.id).length],
    history:[1.5,(s,x)=>s.cup.past.filter(c=>c[1]===x.id&&c[0]>=P.yearOf(s.week)-12).length+years(s,x.id).length*.1],
    opposition:[.05,(s,x)=>x.strength],
    scalps:[2,(s,x)=>x.people.reduce((n,p)=>n+p.list.filter(m=>m.result===1&&m.at>=.8).length,0)],
    crowd:[18,(s,x)=>school(s,x.id).fans??50],
    fame:[20,(s,x)=>mean(x.people.slice(0,RULES.best).map(p=>s.fighters[p.id].popularity))],
    poor:[14,(s,x)=>-school(s,x.id).reputation],
    youth:[2,(s,x)=>-mean(x.people.slice(0,RULES.best).map(p=>s.fighters[p.id].age))],
    depth:[2,(s,x)=>x.people.filter(p=>p.merit>=RULES.good).length],
    steady:[.1,(s,x)=>x.win/Math.max(1,x.win+x.loss)]
  };
  const luck=(...parts)=>{let h=2166136261;for(const c of parts.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,1274126177);return ((h^(h>>>16))>>>0)/2147483648-1;}; // -1 to 1, always the same for the same question.
  /* How a member leans between two seasons from table: above 0 for x. why: what speaks most for the side they lean to, one of
     their looks or 'merit'. Every week they are of a slightly different mind, less so as the day comes near. */
  function leaning(s,m,x,y,decided=false){
    const year=P.yearOf(s.week),[one,two]=m.looks.map(k=>{const [size,see]=LOOKS[k];return Math.tanh((see(s,x)-see(s,y))/size);});
    const loyal=mine=>disputes(s,d=>d.year>=year-RULES.wound&&(d.to===mine||d.out===mine)).reduce((n,d)=>n+((d.votes[COUNCIL.indexOf(m)]==='1')===(d.to===mine)?1:-1),0);
    const parts={[m.looks[0]]:one*.9,[m.looks[1]]:two*.45,merit:clamp((x.merit-y.merit)/.01,-1.5,1.5)*.3},old=clamp(loyal(x.id)-loyal(y.id),-2,2)*.12;
    const [a,b]=[x.id,y.id].sort(),sign=a===x.id?1:-1,v=Object.values(parts).reduce((p,q)=>p+q,0)+old+sign*luck(year,m.id,a,b)*.3+(decided?0:sign*luck(s.week,m.id,a,b)*.25);
    const to=v>=0?1:-1,why=Object.entries(parts).sort((p,q)=>q[1]*to-p[1]*to)[0];
    return {member:m,v,why:why[1]*to>.05?why[0]:'heart'};
  }
  // What the five say before the vote, for two school ids: {member, to: a school id or null when undecided, why}.
  function opinions(s,x,y,t=table(s)){
    const [a,b]=[x,y].map(id=>t.find(q=>q.id===id));if(!a||!b)return [];
    return COUNCIL.map(m=>{const l=leaning(s,m,a,b);return {member:m,to:Math.abs(l.v)<.35?null:l.v>0?x:y,why:l.why};});
  }
  // A reason in one letter for the records, and back: their first or second look, merit or heart.
  const mark=(m,k)=>k===m.looks[0]?'1':k===m.looks[1]?'2':k[0],reason=(m,c)=>({1:m.looks[0],2:m.looks[1],m:'merit',h:'heart'})[c];
  // How each member has voted on a school over the years: [for, against].
  const record=(s,m,id)=>disputes(s,d=>d.to===id||d.out===id).reduce((n,d)=>{n[(d.votes[COUNCIL.indexOf(m)]==='1')===(d.to===id)?0:1]++;return n;},[0,0]);

  /* ---- What people talk about ----
     Lines for a ranking: [kind, ...ids], the most interesting first. story turns one into words. */
  function talk(s,t,list,before){
    const f=field(s,order(list)),out=[],add=(n,...x)=>out.push([n,x]),old=before&&field(s,order(before)),people=t.flatMap(x=>x.people.map((p,i)=>({...p,i,home:x}))),here=p=>s.fighters[p.id].schoolId===p.home.id;
    if(before){
      const [top]=order(list);if(order(before)[0]!==top)add(9,'top',top,order(before)[0]);
      for(const id of old.in)if(!f.in.includes(id))add(8,'out',id);
      for(const id of f.in)if(!old.in.includes(id))add(7.5,'in',id);
      const climb=order(list).map(id=>[id,place(before,id)-place(list,id)]).sort((a,b)=>b[1]-a[1])[0];if(climb?.[1]>=4)add(6,'up',climb[0],climb[1]);
    }
    // The lowest rated of those who count and do far better than their level.
    const find=people.filter(p=>here(p)&&p.i<RULES.best&&p.list.length>=3&&p.merit-p.usual>=.06).sort((a,b)=>E.overall(s.fighters[a.id])-E.overall(s.fighters[b.id]))[0];if(find)add(6.5,'find',find.id,find.home.id);
    const rank=(p)=>members(s,p.home.id).filter(x=>E.overall(x)>E.overall(s.fighters[p.id])).length;
    const bench=people.filter(p=>here(p)&&p.i<RULES.best&&p.list.length>=3&&f.in.includes(p.home.id)&&rank(p)>=RULES.best).sort((a,b)=>a.i-b.i)[0];if(bench&&bench.id!==find?.id)add(6,'bench',bench.id,bench.home.id);
    const carry=t.filter(x=>x.people.length>=RULES.best&&here({...x.people[0],home:x})).map(x=>[x,x.people[0].merit-mean(x.people.slice(1,RULES.best).map(p=>p.merit))]).sort((a,b)=>b[1]-a[1])[0];if(carry?.[1]>=.16)add(5.5,'banner',carry[0].people[0].id,carry[0].id);
    const aged=people.flatMap(p=>p.list.filter(m=>m.result===1&&m.now-m.then>=.14).map(m=>[m.now-m.then,p,m])).sort((a,b)=>b[0]-a[0])[0];if(aged)add(6.2,'aged',aged[1].id,aged[2].foe,aged[2].week);
    // Two schools with something between them, again side by side at the last place.
    if(P.weekOfYear(list.week)>=14){const near=[...order(list).filter(id=>f.in.includes(id)&&!f.leaders.has(id)).slice(-2),...f.next.slice(0,2)];for(const d of disputes(s,d=>P.yearOf(s.week)-d.year<=RULES.wound))if(near.includes(d.to)&&near.includes(d.out)){add(10,'wounds',d.out,d.to,d.year);break;}}
    // The same thing about the same fighter is told once a season.
    const told=new Set(s.race.lists.flatMap(l=>l.say.map(x=>x[0]+x[1])));
    return out.filter(([,x])=>!['find','bench','banner','aged'].includes(x[0])||!told.has(x[0]+x[1])).sort((a,b)=>b[0]-a[0]).map(x=>x[1]).slice(0,5);
  }
  const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
  function story(s,[kind,a,b,c]){
    const h=id=>school(s,id)?.name||'',f=id=>s.fighters[id]?.name||'Somebody';
    return {
      top:()=>['A new number one',h(a)+' takes first place from '+h(b)+'.'],
      out:()=>['Out of the field',h(a)+' would no longer get in.'],
      in:()=>['Into the field',h(a)+' climbs into the eight.'],
      up:()=>['On the rise',h(a)+' climbs '+b+' places in two weeks.'],
      find:()=>['The revelation of the season',f(a)+' ('+E.overall(s.fighters[a])+') does far better than anybody expected for '+h(b)+'.'],
      bench:()=>['From the bench',f(a)+' was not among the six strongest of '+h(b)+', and now counts among its best six.'],
      banner:()=>['Carrying the banner',f(a)+' is far ahead of everybody else at '+h(b)+'.'],
      aged:()=>['A win that aged well','When '+f(a)+' beat '+f(b)+' in week '+P.weekOfYear(c)+', few took notice. '+f(b)+' has come a long way since.'],
      wounds:()=>['Old wounds',h(a)+' lost the last place to '+h(b)+' in year '+c+'. Both are near the line again.']
    }[kind]?.()||['',''];
  }

  /* ---- The weeks of the season ---- */
  const known=s=>members(s,s.school.id).length>0; // While the past is played nobody reads the headlines.
  const listOf=(s,t)=>({week:s.week,rows:t.map(x=>[x.id,Math.round(x.merit*1000)]),say:[]});
  function publish(s){
    const t=table(s),list=listOf(s,t),before=latest(s),n=place(list,s.school.id),f=field(s,order(list)),lines=[];
    list.say=known(s)?talk(s,t,list,before):[];s.race.lists.push(list);
    const big=list.say.find(x=>['wounds','top','find','aged'].includes(x[0]));if(big){const [head,text]=story(s,big);lines.push({text:head+': '+text,ids:[]});}
    if(n)lines.push({text:'The council’s ranking: your school is '+nth(n)+(f.leaders.has(s.school.id)?' and leads '+s.school.region:'')+'. Today it would '+(f.in.includes(s.school.id)?'get':'not get')+' a place in the Schools Cup.',ids:[],own:true});
    return lines;
  }
  /* Selection day. When the last open place is nearly level the council votes, and may give it to the next school. Nobody else can
     be moved. Whoever is refused then does not forget it. */
  function select(s){
    const t=table(s),list=listOf(s,t),before=latest(s),ids=order(list),f=field(s,ids),of=id=>t.find(x=>x.id===id);
    if(f.in.length<RULES.field)return [];
    let {last:to,out}=f,votes='',why=[];
    if(out&&of(to).merit-of(out).merit<=RULES.close/M.growth(s)){
      const all=COUNCIL.map(m=>leaning(s,m,of(to),of(out),true)),yes=all.filter(x=>x.v>=0).length;
      if(yes<3)[to,out]=[out,to];
      votes=all.map(x=>(x.v>=0)===(yes>=3)?1:0).join('');why=all.map(x=>x.why);
    }
    list.say=known(s)?talk(s,t,list,before):[];s.race.lists.push(list);
    const seeds=ids.filter(id=>id===to||id!==out&&f.in.includes(id)),y=P.yearOf(s.week);
    s.race.pick={field:seeds,last:to,out,votes,why,seen:false};s.race.past.unshift([y,seeds,to,out,votes,why.map((k,i)=>mark(COUNCIL[i],k)).join('')]);
    if(votes){
      House.wound(school(s,out),school(s,to),y);
    }
    return [];
  }
  // The start of a week. The news of selection day waits a week, so that the player can hear the decision there. In week 4 a school that was refused has unfinished business.
  function begin(s){
    const y=P.yearOf(s.week),n=P.weekOfYear(s.week),r=s.race;
    if(r.year!==y)Object.assign(r,{year:y,log:[],lists:[],pick:null});
    if(RULES.weeks.includes(n)&&!r.lists.some(l=>l.week===s.week))return publish(s);
    if(n===RULES.day&&!r.pick)return select(s);
    if(n===RULES.day+1&&r.pick?.votes){
      const {last:to,out,votes}=r.pick,[yes,no]=['0','1'].map(v=>votes.replaceAll(v,'').length);
      return [{text:'The council gave the last place in the Schools Cup to '+(isOwn(s,to)?'your school':school(s,to).name)+', by '+yes+' votes to '+no+'. '+(isOwn(s,out)?'Your supporters are':school(s,out).name+' is')+' furious.',ids:[],own:isOwn(s,to)||isOwn(s,out)}];
    }
    if(n===4){const d=disputes(s)[0];if(d?.year===y-1&&!isOwn(s,d.out)&&!isOwn(s,d.to)&&school(s,d.out)&&school(s,d.to))return [{text:'Unfinished business: '+school(s,d.out).name+' wants its fighters to meet those of '+school(s,d.to).name+', who got the last place in the Cup.',ids:[]}];}
    return [];
  }
  // Careers from before the race: this year's matches, as far as the fighters remember them.
  function resume(s){
    const y=P.yearOf(s.week),from=weekIn(y,1),until=weekIn(y,RULES.day),seen=new Set();s.race={...start(),year:y};
    for(const f of Object.values(s.fighters))for(const [week,foe,result] of f.recent||[]){
      const x=s.fighters[foe],key=[week,...[f.id,foe].sort()].join();if(week<from||week>=until||!x||!f.schoolId&&!x.schoolId||seen.has(key))continue;seen.add(key);
      s.race.log.push([week,f.id,foe,f.schoolId||'',x.schoolId||'',result==='win'?0:result==='loss'?1:2,...note([f,x])]);
    }
    s.race.log.sort((a,b)=>a[0]-b[0]);
  }

  /* ---- What would help ----
     Matches that are already on somebody's calendar before selection day: {id, foe, week, kind}. */
  function ahead(s,id){
    const until=weekIn(P.yearOf(s.week),RULES.day),out=[],mine=x=>s.fighters[x]?.schoolId===id,add=(a,b,week,kind)=>{if(week<until&&week>=s.week&&!out.some(x=>x.id===a&&x.week===week))out.push({id:a,foe:b,week,kind});};
    for(const b of s.bookings)if(b.status==='booked')for(const [x,y] of [[b.fighterId,b.opponentId],[b.opponentId,b.fighterId]])if(mine(x))add(x,y,b.week,b.title?'title':b.tour?'tour':'match');
    for(const k of Belt.KEYS){const b=s.titles[k].bout;if(b)for(const [x,y] of [[b.a,b.b],[b.b,b.a]])if(mine(x))add(x,y,b.week,'title');}
    for(const f of members(s,id)){const t=Tour.find(s,f.id);if(t)for(let w=s.week;w<Math.min(until,s.week+8);w++)if(Tour.playing(s,f.id,w)){add(f.id,null,w,'tour');break;}}
    return out.sort((a,b)=>a.week-b.week);
  }
  // How much the merit of a school would change if a fighter of it won or lost once more against a given strength.
  function change(s,x,id,at,result){
    const old=x.people.find(p=>p.id===id),list=[...(old?.list||[]),{foe:'?',result,at,worth:RULES.result*result+(1-RULES.result)*at}];
    return total([...x.people.filter(p=>p.id!==id),season(s,id,list)].sort((a,b)=>b.merit-a.merit))-x.merit;
  }
  /* Ways to climb, the most useful first: {kind, ...}.
     match   a match on the calendar: {id, foe, week, gain, risk}      strong  a win over somebody strong: {id, gain}
     sixth   {id, over}: about to take the sixth place                 few     {id, n}: has fought too little to count in full
     rival   {home, list}: hard matches ahead of the school next in line */
  function routes(s,id,t=table(s)){
    const x=t.find(q=>q.id===id),i=t.indexOf(x),out=[];if(!x)return out;
    const here=members(s,id),left=weekIn(P.yearOf(s.week),RULES.day)-s.week,coming=ahead(s,id);if(left<=0)return out;
    for(const m of coming)if(m.foe){const at=strength(s.fighters[m.foe]),gain=change(s,x,m.id,at,1);if(gain>.0015)out.push({...m,kind:'match',gain,risk:-change(s,x,m.id,at,0)});}
    const fit=here.filter(f=>f.readyWeek<s.week+left&&!coming.some(m=>m.id===f.id)).map(f=>({f,gain:change(s,x,f.id,Math.min(.9,Math.max(RULES.strong,strength(f)+.08)),1)})).sort((a,b)=>b.gain-a.gain);
    for(const {f,gain} of fit.slice(0,2))if(gain>.002)out.push({kind:'strong',id:f.id,gain});
    const own=x.people.filter(p=>s.fighters[p.id].schoolId===id),sixth=x.people[RULES.best-1],next=own.find(p=>x.people.indexOf(p)>=RULES.best);
    if(sixth&&next&&sixth.merit-next.merit<.04)out.push({kind:'sixth',id:next.id,over:sixth.id,gain:.003});
    const few=own.find((p,n)=>n<RULES.best+2&&p.list.length<RULES.least&&!out.some(r=>r.id===p.id));if(few)out.push({kind:'few',id:few.id,n:few.list.length,gain:.0025});
    const above=t[i-1],hard=above&&ahead(s,above.id).filter(m=>!m.foe||strength(s.fighters[m.foe])>=RULES.strong);if(hard?.length)out.push({kind:'rival',home:above.id,list:hard,gain:.0022});
    const seen=new Set();return out.sort((a,b)=>b.gain-a.gain).filter(r=>r.kind==='rival'||!seen.has(r.id)&&seen.add(r.id)).slice(0,5);
  }
  // The best win of a season: against the strongest.
  const finest=people=>people.flatMap(p=>p.list.filter(m=>m.result===1).map(m=>({...m,id:p.id}))).sort((a,b)=>b.at-a.at)[0]||null;
  return {RULES,COUNCIL,LOOKS,start,resume,strength,note,write,table,side,season,total,opposition,field,latest,order,place,merit,standing,nextList,day,years,marks,disputes,wound,opinions,reason,record,story,nth,begin,select,ahead,routes,finest,weekIn};
});
