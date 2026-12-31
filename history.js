/* History: what the records say about schools, champions and past years, and what kind of school each
   one is today. Everything is worked out from results in the save, never made up; the stories from
   before the records are in world-data.js. Uses no randomness and no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./titles.js'),require('./tournaments.js'),require('./world-data.js'),require('./schools.js'),require('./cup.js'));
  else root.History=factory(root.Arena,root.People,root.Economy,root.Titles,root.Tournaments,root.WorldData,root.Schools,root.SchoolsCup);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,B,T,D,S,Cup){
  'use strict';
  const everyone=s=>Object.values(s.fighters);
  const homes=s=>[s.school,...Object.values(s.schools)];
  const members=(s,h)=>everyone(s).filter(f=>f.status==='active'&&f.schoolId===h.id);
  const lore=h=>D.SCHOOLS.find(x=>x.id===h.id)||null;
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const list=a=>a.join(', ').replace(/, ([^,]*)$/,' and $1');

  /* ---- Schools ---- */
  // Places are for a world of sixteen schools, and stretch with a bigger one; see size in economy.js.
  const RULES={
    top:3,        // Places in reputation that make a powerhouse.
    low:14,       // Place from which a school is struggling.
    fall:18,      // Reputation lost since its best year that makes a fallen school...
    fallen:8,     // ...if it is no better placed than this.
    prospect:84,  // Potential of a promising fighter of 23 or younger.
    legend:45     // Honour points that make a legend; see honour.
  };
  // Everything the choice of a school rests on. rank is its place by reputation, place the same as if there were sixteen schools, best the year it stood highest.
  function school(s,h){
    const people=members(s,h).sort((a,b)=>E.overall(b)-E.overall(a)),reigns=B.reigns(s,r=>r.school===h.id),cups=T.wins(s,x=>x.school===h.id);
    const best=(h.years||[]).reduce((a,y)=>!a||y[1]>a[1]?y:a,null),rank=M.schoolRank(s,h),champion=id=>B.KEYS.find(k=>s.titles[k].holder===id);
    return {h,rank,place:rank/M.size(s),people,reigns,cups,schoolsCups:Cup.wins(s,x=>x.school===h.id),peak:best?{year:best[0],reputation:best[1]}:null,
      led:s.years.filter(y=>y.school[0]===h.id).map(y=>y.year),
      champions:people.filter(f=>champion(f.id)),
      veterans:people.filter(f=>f.age>=30&&!champion(f.id)&&B.reigns(s,r=>r.id===f.id).length),
      prospects:people.filter(f=>f.age<=23&&f.potential>=RULES.prospect),
      average:people.length?Math.round(people.reduce((a,f)=>a+E.overall(f),0)/people.length):0,
      wages:M.wages(s,h.id)};
  }
  const KINDS={powerhouse:'Established powerhouse',contender:'Ambitious contender',steady:'Steady school',underdog:'Promising underdog',fallen:'Fallen giant',struggling:'Struggling school'};
  const lost=x=>x.peak?x.peak.reputation-x.h.reputation:0;
  const nearTop=x=>x.place<=RULES.top*2;
  function kind(x){
    if(x.place<=RULES.top)return 'powerhouse';
    if(x.place>=RULES.fallen&&lost(x)>=RULES.fall)return 'fallen';
    if(!nearTop(x)&&x.h.region!=='Aurelia'&&x.prospects.length)return 'underdog';
    if(x.place>=RULES.low)return 'struggling';
    return nearTop(x)?'contender':'steady';
  }
  /* The stars of a school say where it stands among the others, so that every world has one leading school and
     choices all the way down to the bottom. Its place comes from a score of eight parts from 0 to 1, each with
     its weight: a great fighter lifts a modest school, and a good roster is not enough without results. Nothing
     in the game is decided by it. */
  const PARTS={fighters:['Fighters',.27],star:['Best fighter',.17],honours:['Honours',.13],future:['Prospects',.12],fame:['Fame',.12],yard:['Trainers',.08],purse:['Purse',.06],fans:['Supporters',.05]};
  // Stars for each place among sixteen schools, and one more for a school beside them, such as one the player
  // founds. More schools share the same steps, but there is only ever one at the top.
  const LADDER=[5,4.5,4,4,3.5,3.5,3,3,3,2.5,2.5,2,2,1.5,1.5,1,.5];
  const HONOUR_YEARS=5,LINEUP=5,GAP=50; // An empty place in the lineup counts as a fighter of GAP overall.
  const within=(v,low,high)=>P.clamp((v-low)/(high-low),0,1),mean=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:0;
  // Trainers and purse from 1 to 5. A school the player runs starts from what it was, and moves with its yard and treasury.
  const trainers=(s,h)=>h===s.school?P.clamp((h.level||1)+M.level(s,'training')-Math.ceil((h.level||1)/2),1,5):h.level;
  const wealth=(s,h)=>h===s.school?S.wealthOf(h.treasury):h.wealth;
  function score(s,h){
    const x=school(s,h),since=P.yearOf(s.week)-HONOUR_YEARS,fans=Math.round(h.fans),yard=trainers(s,h),purse=wealth(s,h);
    const lineup=mean(Array.from({length:LINEUP},(_,i)=>x.people[i]?E.overall(x.people[i]):GAP)),best=x.people.length?E.overall(x.people[0]):0,young=mean(x.people.filter(f=>f.age<=25).map(f=>f.potential).sort((a,b)=>b-a).slice(0,2));
    // Champions count most, then years as the leading school, then Schools Cups, titles and tournaments won lately.
    const honours=P.clamp((x.champions.length*3+x.led.filter(y=>y>=since).length*2+x.reigns.filter(r=>r.to===null||P.yearOf(r.to)>=since).length+x.cups.filter(c=>c.year>=since).length+x.schoolsCups.filter(c=>c.year>=since).length*2)/10,0,1);
    const parts={fighters:within(lineup,58,80),star:within(best,66,90),honours,future:within(young,62,92),fame:within(h.reputation,10,70),yard:yard/5,purse:purse/5,fans:within(fans,10,85)};
    // The same parts as numbers to read, 0 to 99: fighters and prospects on their own scale, the rest on a similar one.
    const numbers={fighters:lineup,star:best,honours:honours*99,future:young,fame:30+h.reputation*.65,yard:35+yard*12,purse:35+purse*12,fans:30+fans*.65};
    for(const k in numbers)numbers[k]=P.clamp(Math.round(numbers[k]),0,99);
    return {score:Object.entries(PARTS).reduce((a,[k,[,weight]])=>a+parts[k]*weight,0),parts,numbers};
  }
  // Every school by id: {score, parts, numbers, stars}. Before a career begins, the player has no school yet.
  function ratings(s){
    const all=homes(s).filter(h=>h!==s.school||h.facilities).map(h=>[h.id,score(s,h)]).sort((a,b)=>b[1].score-a[1].score);
    return Object.fromEntries(all.map(([id,r],i)=>[id,{...r,stars:LADDER[Math.min(Math.round(i/M.size(s)),LADDER.length-1)]}]));
  }
  /* Where the player's school stands by stars: {place, of, stars, next: the next whole star or null, needs: the worst
     place that has it}. */
  function standingOf(s){
    const all=Object.entries(ratings(s)),{stars}=Object.fromEntries(all)[s.school.id],next=Math.floor(stars)<5?Math.floor(stars)+1:null;
    return {place:all.findIndex(([id])=>id===s.school.id)+1,of:all.length,stars,next,needs:next&&all.filter(([,r])=>r.stars>=next).length};
  }
  /* Up to three fighters worth knowing before anybody else, and why: champions, the best, the most promising,
     and a former champion. Somebody far above the rest carries the school. */
  const CARRIES=10,AHEAD=5,PROMISING=80,CONTENDER=80;
  function notables(s,x){
    const [best,...rest]=x.people,out=[],add=(f,why)=>{if(f&&out.length<3&&!out.some(o=>o.f===f))out.push({f,why});};if(!best)return out;
    const others=rest.slice(0,4).reduce((a,f)=>a+E.overall(f),0)/Math.min(4,rest.length||1),alone=rest.length&&E.overall(best)-others>=CARRIES&&E.overall(best)-E.overall(rest[0])>=AHEAD;
    const reign=f=>B.held(s,f.id)[0],past=f=>B.reigns(s,r=>r.id===f.id)[0];
    if(reign(best)||alone)add(best,reign(best)?B.champion(reign(best)):'Carries the school');
    for(const f of x.champions.slice(0,2))add(f,B.champion(reign(f)));
    add(best,'Best in the school');
    add(rest.filter(f=>f.age<=23&&f.potential>=PROMISING).sort((a,b)=>b.potential-a.potential)[0],'Great future');
    add(rest.find(f=>!reign(f)&&past(f)),'Former champion');
    for(const f of rest)add(f,f.age>=32?'Old hand':f.record.win>=20&&f.record.win>f.record.loss*1.5?'Winning record':E.overall(f)>=CONTENDER?'Contender':f.age<=21?'Still learning':'Regular');
    return out;
  }
  // Its situation in one line, for a list of schools: purse, public, place, and what stands out on the roster.
  const PLACES={powerhouse:'at the top by reputation',contender:'close to the top by reputation',steady:'in the middle',underdog:'far from the capital',fallen:'long past its best days',struggling:'near the bottom'};
  function situation(x){
    const old=x.people.filter(f=>f.age>=30).length,young=x.people.filter(f=>f.age<=22).length,n=x.people.length||1;
    const roster=x.champions.length>1?plural(x.champions.length,'champion')+' on its roster':x.champions.length?'a reigning champion':x.veterans.length?'an aging champion':x.prospects.length>1?'promising young fighters':young>=n*.45?'a young roster':old>=n*.35?'an experienced roster':x.people[0]&&E.overall(x.people[0])>=CONTENDER?'strong fighters but no champion':'no big names';
    return S.purse(x.h)+' and '+S.standing(x.h).toLowerCase()+', '+PLACES[kind(x)]+', with '+roster;
  }
  const standing=x=>kind(x)==='fallen'?'Formerly high':x.place<=5?'High':x.place<=10?'Medium':'Low';
  // Up to four facts about a school, the most telling first.
  function facts(s,x){
    const out=[],names=a=>list(a.slice(0,3).map(f=>f.name)),former=x.reigns.filter(r=>r.to!==null).length,k=kind(x);
    if(x.champions.length)out.push(x.champions.slice(0,2).map(f=>f.name+' is '+list(B.held(s,f.id).map(B.champion))).join(', and ')+'.');
    if(x.veterans.length)out.push(x.veterans.slice(0,2).map(f=>f.name+', '+f.age+', was once '+B.champion(B.reigns(s,r=>r.id===f.id)[0].key)).join(', and ')+'.');
    if((k==='fallen'||k==='struggling')&&x.peak&&lost(x)>=5)out.push('Its best days were around year '+x.peak.year+'. It has lost '+Math.round(lost(x))+' reputation since.');
    if(x.led.length)out.push('It was the leading school in '+(x.led.length>3?x.led.length+' of the last '+s.years.length+' years':list(x.led.map(String)))+'.');
    if(x.schoolsCups.length)out.push('It has won the Schools Cup '+(x.schoolsCups.length===1?'once, in year '+x.schoolsCups[0].year:x.schoolsCups.length+' times, last in year '+x.schoolsCups[0].year)+'.');
    if(x.prospects.length)out.push(names(x.prospects)+(x.prospects.length>1?' are':' is')+' said to have a great future.');
    if(former&&!x.veterans.length)out.push('Its fighters have held '+plural(former+x.champions.length,'championship')+' since records began.');
    if(!out.length)out.push('It has never had a champion. The place on the wall is still empty.');
    return out.slice(0,4);
  }
  /* ---- Great fighters ---- */
  const honour=(f,reigns,cups)=>f.record.win*.5+reigns.reduce((a,r)=>a+(r.key===B.GRAND?20:10)+r.defenses*3,0)+cups.length*6+f.bestStreak;
  // The greatest of all time, active or retired: {f, reigns, cups, points, from, to}.
  function legends(s){
    const by=(all,id)=>all.reduce((m,x)=>{(m[x[id]]??=[]).push(x);return m;},{}),reigns=by(B.reigns(s,()=>true),'id'),cups=by(T.wins(s,()=>true),'id');
    return everyone(s).map(f=>({f,reigns:reigns[f.id]||[],cups:cups[f.id]||[],points:Math.round(honour(f,reigns[f.id]||[],cups[f.id]||[])),from:f.seasons[0]?.[0]??null,to:f.status==='retired'?f.seasons.at(-1)?.[0]??null:null})).filter(x=>x.points>=RULES.legend).sort((a,b)=>b.points-a.points);
  }

  // A separate accomplishments ranking; Hall of Fame induction still uses legends().
  // Older records do not consistently identify every Cup participant or every opponent's rating
  // at the time. Credit verifiable results and label retained head-to-head evidence accordingly.
  function greatness(s){
    const group=(xs)=>{const m=new Map();for(const x of xs){const a=m.get(x.id)||[];a.push(x);m.set(x.id,a);}return m;};
    const reigns=group(B.reigns(s,()=>true)),trophies=group(T.wins(s,()=>true));
    const awards=new Map();for(const y of s.years){const id=y.laurels?.gladiator?.[0];if(id)awards.set(id,(awards.get(id)||0)+1);}
    return everyone(s).flatMap(f=>{
      const r=reigns.get(f.id)||[],cups=trophies.get(f.id)||[],n=P.bouts(f);
      if(!r.length&&!cups.length&&n<25)return [];
      const wins=f.record.win,draw=f.record.draw;
      const against=Object.entries(f.met||{}).filter(([id])=>reigns.has(id)).reduce((a,[,m])=>a+m[0],0);
      const parts={titles:r.reduce((a,x)=>a+(x.key===B.GRAND?20:10),0),defenses:r.reduce((a,x)=>a+3*x.defenses,0),
        tournaments:cups.reduce((a,x)=>a+(x.key==='imperial'?10:5),0),
        results:Math.round(Math.min(40,wins*.4)+20*Math.max(0,(wins+.5*draw+5)/(n+10)-.5)*2),
        longevity:Math.min(15,2*f.seasons.filter(y=>y[1]>=4&&y[1]>y[2]).length),
        dominance:Math.min(20,(f.bestStreak||0)+3*(awards.get(f.id)||0)),
        opposition:Math.min(12,2*against)};
      return [{f,reigns:r,cups,parts,points:Object.values(parts).reduce((a,b)=>a+b,0),from:f.seasons[0]?.[0]??null,to:f.status==='retired'?f.seasons.at(-1)?.[0]??null:null}];
    }).sort((a,b)=>b.points-a.points||b.parts.titles-a.parts.titles||a.f.id.localeCompare(b.f.id));
  }
  function schoolTable(s){
    const cards=homes(s).filter(h=>h.years?.length||P.bouts({record:h.record||{win:0,loss:0,draw:0}})>0);
    const crowns=B.reigns(s,()=>true),trophies=T.wins(s,()=>true),cups=Cup.wins(s);
    return cards.map(h=>{
      const r=crowns.filter(x=>x.school===h.id),team=cups.filter(x=>x.school===h.id),t=trophies.filter(x=>x.school===h.id),led=s.years.filter(y=>y.school[0]===h.id).length;
      const grand=r.filter(x=>x.key===B.GRAND).length,defenses=r.reduce((a,x)=>a+x.defenses,0);
      return {id:h.id,cups:team.length,titles:r.length,grand,defenses,tournaments:t.length,led,points:12*team.length+4*r.length+4*grand+defenses+2*t.length+3*led};
    }).sort((a,b)=>b.points-a.points||b.cups-a.cups||a.id.localeCompare(b.id));
  }
  function recordBook(s,id=null){
    const rows=[],add=(label,values)=>{const x=values.filter(x=>Number.isFinite(x.value)&&x.value>0).sort((a,b)=>b.value-a.value||String(a.id).localeCompare(String(b.id)))[0];if(x)rows.push({label,...x});};
    const fs=everyone(s),year=P.yearOf(s.week),home=homes(s).find(h=>h.id===id),seasonRows=[];
    for(const f of fs)for(const [y,w,l,d] of f.seasons){
      if(y>=year)continue;
      // Attribute a full season only when one recorded stint covers the entire season.
      if(id&&!stints(f).some(([h,a,b])=>h===id&&a<=1+(y-P.FIRST_YEAR)*P.YEAR_WEEKS&&b>=(y-P.FIRST_YEAR+1)*P.YEAR_WEEKS+1))continue;
      seasonRows.push({id:f.id,value:w,detail:'Year '+y+' · '+w+'–'+l+'–'+d});
    }
    add('Most wins in a completed season',seasonRows);
    if(!id){
      add('Career wins',fs.map(f=>({id:f.id,value:f.record.win})));
      add('Longest winning streak',fs.map(f=>({id:f.id,value:f.bestStreak})));
      add('Highest recorded overall',fs.map(f=>({id:f.id,value:f.peak})));
    }
    const crowns=B.reigns(s,r=>!id||r.school===id);
    add('Most defenses in one reign',crowns.map(r=>({id:r.id,value:r.defenses,detail:B.name(r.key)})));
    add('Longest recorded reign',crowns.map(r=>({id:r.id,value:(r.to??s.week)-r.from,detail:B.name(r.key)+' · weeks'})));
    const by=new Map();for(const r of crowns)by.set(r.id,(by.get(r.id)||0)+1);
    add('Most title reigns',[...by].map(([id,value])=>({id,value})));
    add('Biggest recorded upset',s.years.flatMap(y=>{const a=y.laurels?.upset;return a&&(!id||a[1]===id)?[{id:a[0],value:a[4]-a[3],detail:'Year '+y.year+' · overall gap'}]:[];}));
    if(home){
      add('Most school wins in a season',(home.years||[]).map(y=>({id:null,value:y[2],detail:'Year '+y[0]})));
      const cupYears=Cup.wins(s,x=>x.school===id).map(c=>c.year).sort((a,b)=>a-b),last=cupYears.at(-1);
      if(last!==undefined)rows.push({label:'Seasons since last Schools Cup',id:null,value:Math.max(0,year-1-last),detail:'Last won in '+last});
      if(id===s.school.id)add('Biggest gain since recorded signing',fs.filter(f=>f.schoolId===id&&f.signed&&f.peak>f.signed[2]).map(f=>({id:f.id,value:f.peak-f.signed[0],detail:f.signed[0]+' to '+f.peak+' overall'})));
    }
    return rows;
  }

  /* ---- Years ---- */
  // One finished year: {year, school, best, crowned, cups, farewells}. known is legends(s), to ask for many years at once.
  function year(s,y,known=legends(s)){
    const x=s.years.find(k=>k.year===y);if(!x)return null;
    return {year:y,school:x.school,best:x.best,crowned:B.reigns(s,r=>P.yearOf(r.from)===y).reverse(),cups:T.wins(s,c=>c.year===y),schoolsCup:Cup.wins(s,c=>c.year===y)[0]||null,
      farewells:known.filter(k=>k.f.status==='retired'&&P.yearOf(k.f.moves.at(-1).week)===y)};
  }
  // The line that sums up a year.
  function headline(s,y,known){
    const x=year(s,y,known);if(!x)return '';
    const grand=x.crowned.find(r=>r.key===B.GRAND),name=id=>s.fighters[id].name,home=id=>homes(s).find(h=>h.id===id)?.name;
    if(grand&&grand.id!==B.reigns(s,r=>r.key===B.GRAND&&r.from<grand.from)[0]?.id)return name(grand.id)+(home(grand.school)?' of '+home(grand.school):'')+' becomes Imperial Grand Champion.';
    if(x.farewells[0]?.f.record.win>=60){const {f}=x.farewells[0];return f.name+' leaves the arena after '+f.record.win+' wins.';}
    const cup=x.cups.find(c=>c.key==='imperial');if(cup&&y%2)return name(cup.id)+' wins the '+T.name(cup.key)+'.';
    return home(x.school[0])+' is the leading school, with '+x.school[1]+' wins.';
  }
  /* Ages: the school that towered over each ten years. A leading year counts three, a reign two (four
     for the grand title), a Schools Cup two and a tournament one. */
  function ages(s){
    const out=[],decade=y=>Math.floor(y/10)*10;
    for(const d of [...new Set(s.years.map(y=>decade(y.year)))]){
      const span=s.years.filter(y=>decade(y.year)===d);if(span.length<5)continue;
      const points={},add=(id,n)=>{if(id)points[id]=(points[id]||0)+n;},reigns=B.reigns(s,r=>decade(P.yearOf(r.from))===d),cups=T.wins(s,c=>decade(c.year)===d);
      for(const y of span)add(y.school[0],3);
      for(const r of reigns)add(r.school,r.key===B.GRAND?4:2);
      for(const c of cups)add(c.school,1);
      const ties=Cup.wins(s,c=>decade(c.year)===d);for(const c of ties)add(c.school,2);
      const [id]=Object.entries(points).sort((a,b)=>b[1]-a[1])[0]||[];if(!id)continue;
      const mine=reigns.filter(r=>r.school===id),star=mine.length?mine.reduce((a,b)=>(b.key===B.GRAND)*9+b.defenses>(a.key===B.GRAND)*9+a.defenses?b:a):null;
      out.push({from:d,to:Math.min(d+9,s.years.at(-1).year),id,led:span.filter(y=>y.school[0]===id).length,reigns:mine.length,cups:cups.filter(c=>c.school===id).length,schoolsCups:ties.filter(c=>c.school===id).length,star});
    }
    return out;
  }
  // Read-only stories. Use the recorded week, never a fighter's present school for old results.
  const stints=f=>f.moves.flatMap((m,i)=>m.type==='joined'&&m.schoolId?
    [[m.schoolId,m.week,f.moves.slice(i+1).find(x=>x.type==='left'||x.type==='retired'||x.type==='joined')?.week??Infinity]]:[]);
  const homeAt=(f,w)=>stints(f).find(([,a,b])=>a<=w&&w<b)?.[0];
  function connection(s,f,g){
    if(!g)return '';
    if(f.kin?.id===g.id||g.kin?.id===f.id)return 'Family rivals';
    if(f.kin?.id&&f.kin.id===g.kin?.id)return 'From the same fighting family';
    const shared=stints(f).find(([id,a,b])=>stints(g).some(([other,c,d])=>id===other&&Math.max(a,c)<Math.min(b,d)));
    if(shared){
      const name=homes(s).find(h=>h.id===shared[0])?.name;
      if(name)return (f.schoolId===shared[0]&&g.schoolId===shared[0]?'Teammates at ':'Former teammates at ')+name;
    }
    const finals=s.tours.past.filter(x=>x[2]===f.id&&x[4]===g.id||x[2]===g.id&&x[4]===f.id);
    if(finals.length>=2)return 'Met in '+finals.length+' tournament finals';
    const a=f.seasons[0]?.[0],b=g.seasons[0]?.[0];
    if(a!=null&&a===b&&P.meetings(f,g.id)>=3)return 'Both first appear in the season records in '+a;
    if(Math.abs(f.age-g.age)>=10&&f.status==='active'&&g.status==='active'&&P.meetings(f,g.id)>=3)return 'A generation apart';
    return '';
  }
  function careerStory(s,f){
    const crowns=B.reigns(s,r=>r.id===f.id),current=crowns.find(r=>r.to===null);
    const schools=new Set(stints(f).map(x=>x[0])),upsets=f.life.filter(x=>x[1]==='upset');
    const finals=s.tours.past.filter(x=>x[4]===f.id).length,retired=f.status==='retired';
    const first=crowns.at(-1),last=crowns[0],previous=current&&crowns.find(r=>r.key===current.key&&r.to!==null);
    if(f.kin&&first&&B.reigns(s,r=>r.id===f.kin.id).length&&s.fighters[f.kin.id])
      return ['A family of champions','Both '+s.fighters[f.kin.id].name+' and '+f.name+' have held titles.'];
    if(previous)return ['The return',B.champion(current.key)+' again after '+plural(current.from-previous.to,'week')+' without that title.'];
    if(first&&f.seasons.length&&P.yearOf(first.from)-f.seasons[0][0]>=9)return ['The long road','First crowned in '+P.yearOf(first.from)+', '+(P.yearOf(first.from)-f.seasons[0][0])+' years after a first recorded season.'];
    if(!current&&last?.how==='lost'&&!retired)return ['The fallen champion','Lost the '+B.name(last.key)+' in '+P.yearOf(last.to)+'. '+(f.streak>=3?'Now on a run of '+f.streak+' wins.':'Currently without a title.')];
    if(schools.size===1&&f.record.win>=55&&f.seasons.length>=6)return ['One-school legend',f.record.win+' career wins. Only one school in the register.'];
    if(!crowns.length&&finals>=3&&!s.tours.past.some(x=>x[2]===f.id))return ['Always the finalist',finals+' tournament finals and still without a trophy.'];
    if(new Set(upsets.map(x=>x[2])).size>=5)return ['Giant slayer',upsets.length+' recorded upsets against opponents at least ten overall stronger.'];
    if(!crowns.length&&f.popularity>=90&&f.record.win>=10)return ['The people’s champion',f.popularity+' popularity without a single title reign.'];
    if(!retired&&f.age<=22&&(current||f.record.win>=10&&f.record.win>=3*f.record.loss))return ['The prodigy',current?B.champion(current.key)+' at just '+f.age+'.':f.record.win+' wins by age '+f.age+'.'];
    if(schools.size>=4)return ['The traveller','Represented '+schools.size+' different schools across '+plural(f.seasons.length,'recorded season')+'.'];
    if(current)return ['Wearing the crown',B.champion(current.key)+' since '+P.yearOf(current.from)+' with '+plural(current.defenses,'defense')+'.'];
    const age=f.age,season=f.seasons.at(-1),currentYear=P.yearOf(s.week),careerWins=f.record.win;
    if(!retired&&age>=34&&season&&season[0]>=currentYear-1&&season[1]>=3&&season[1]>season[2])return ['The ageless','Still active at '+age+', with a winning record in year '+season[0]+'.'];
    if(retired&&f.born>=85&&f.peak<=f.born-12&&P.bouts(f)>=20)return ['Unfulfilled promise','Started with '+f.born+' potential and reached '+f.peak+' overall.'];
    if(schools.size===1&&careerWins>=25&&f.seasons.length>=5)return ['Loyal servant',careerWins+' wins over '+plural(f.seasons.length,'recorded season')+'. Only one school appears in the career register.'];
    if(!retired&&M.known(s,f)&&age>=26&&f.born>=85&&f.peak<=f.born-12&&f.seasons.length>=5)return ['The forgotten prospect','Five or more seasons on record and has yet to reach the promise shown at debut.'];
    if(!retired&&season&&season[0]>=currentYear-1&&season[1]>=5&&season[1]>=2*season[2])return ['On the rise',season[1]+' wins in the '+season[0]+' season.'];
    return null;
  }
  function tradition(s,x){
    const year=P.yearOf(s.week),since=year-4,id=x.h.id;
    const cups=x.schoolsCups.filter(c=>c.year>=since),recent=x.reigns.filter(r=>P.yearOf(r.from)>=since);
    const raised=new Set(recent.filter(r=>stints(s.fighters[r.id])[0]?.[0]===id&&homeAt(s.fighters[r.id],r.from)===id).map(r=>r.id));
    const youths=x.people.filter(f=>f.age<=23&&f.record.win>=5&&stints(f)[0]?.[0]===id);
    const imports=x.people.filter(f=>stints(f)[0]?.[0]!==id&&B.reigns(s,r=>r.id===f.id&&r.from<(stints(f).at(-1)?.[1]??-Infinity)).length);
    const honors=s.years.slice(-5).filter(y=>y.laurels?.upset?.[1]===id);
    const last=x.schoolsCups[0],facts=[];
    if(cups.length>=2)facts.push(['Dynasty',cups.length+' Schools Cups since '+since+'.']);
    if(raised.size>=2)facts.push(['Factory of champions',raised.size+' different champions since '+since+' began their school careers here.']);
    if(kind(x)==='fallen'&&x.peak)facts.push(['Sleeping giant','Reputation peaked at '+Math.round(x.peak.reputation)+' in '+x.peak.year+'. Today it stands at '+Math.round(x.h.reputation)+'.']);
    if(honors.length>=2)facts.push(['Giant killers','Won the upset award in '+list(honors.map(y=>y.year))+'.']);
    if(youths.length>=2)facts.push(['School of youth',youths.length+' homegrown fighters aged 23 or younger already have five career wins each.']);
    const recentYears=(x.h.years||[]).filter(y=>y[0]>=year-3&&y[0]<year),winning=recentYears.filter(y=>y[2]+y[3]>=12&&y[2]>=1.25*y[3]);
    if(winning.length>=2)facts.push(['Consistent contenders','Winning records in '+winning.length+' of the last three completed seasons.']);
    const seasoned=x.people.filter(f=>f.age>=30&&f.record.win>=25);
    if(seasoned.length>=3)facts.push(['House of veterans',seasoned.length+' current fighters aged 30 or older have at least 25 career wins each.']);
    if(x.people.filter(f=>f.age<=23).length>=4)facts.push(['New generation','At least four roster members are aged 23 or younger.']);
    if(imports.length>=2)facts.push(['A house of champions',imports.length+' current fighters had already worn a crown before joining this roster.']);
    const restored=x.people.filter(f=>{
      const stint=stints(f).at(-1);if(!stint||stint[0]!==id||stints(f).length<2)return false;
      const joined=P.yearOf(stint[1]),prior=f.seasons.find(y=>y[0]===joined-1);
      return prior&&prior[2]>=prior[1]+2&&f.seasons.some(y=>y[0]>joined&&y[1]>=y[2]+3);
    });
    if(restored.length>=2)facts.push(['Second chances',restored.length+' recruits arrived after losing seasons and went on to post winning seasons here.']);
    if(last&&year-last.year>=8)facts.push(['The long wait','Last lifted the Schools Cup in '+last.year+' against '+(homes(s).find(h=>h.id===last.beat)?.name||'a rival school')+'.']);
    const rivals=new Map();
    for(const [y,a,b] of s.cup.past)if(y>=year-9&&(a===id||b===id)){
      const other=a===id?b:a,rec=rivals.get(other)||[0,0];rec[a===id?0:1]++;rivals.set(other,rec);
    }
    const pair=[...rivals].sort((a,b)=>b[1][0]+b[1][1]-a[1][0]-a[1][1])[0];
    if(pair&&pair[1][0]+pair[1][1]>=2){
      const name=homes(s).find(h=>h.id===pair[0])?.name;
      if(name)facts.unshift(['Cup rivals',pair[1].join('–')+' in Schools Cup finals against '+name+' since '+(year-9)+'.']);
    }
    const historical=new Set(['Sleeping giant','The long wait']);
    return [...facts.filter(x=>!historical.has(x[0])).slice(0,2),...facts.filter(x=>historical.has(x[0])).slice(0,1)];
  }
  // All-time six, one per class. Credit only trophies recorded for this school.
  function honourRoll(s,x){
    const credits=new Map();
    function add(id,n){
      const f=s.fighters[id];if(!f)return;
      const row=credits.get(id)||{id,loadout:f.loadout,points:0};
      row.points+=n;credits.set(id,row);
    }
    for(const r of x.reigns)if(homeAt(s.fighters[r.id],r.from)===x.h.id)add(r.id,(r.key===B.GRAND?20:10)+3*r.defenses);
    for(const t of x.cups)add(t.id,6);
    const rows=[...credits.values()].sort((a,b)=>b.points-a.points);
    return Object.keys(E.CLASSES).map(k=>rows.find(r=>r.loadout===k)).filter(Boolean);
  }
  function decade(s,a){
    const years=s.years.filter(y=>y.year>=a.from&&y.year<=a.to);
    const counts=new Map();
    for(const y of years)counts.set(y.best[0],(counts.get(y.best[0])||0)+1);
    const [id,n]=[...counts].sort((x,y)=>y[1]-x[1])[0]||[];
    const cups=s.cup.past.filter(([y])=>y>=a.from&&y<=a.to);
    const regions=cups.map(([,h])=>homes(s).find(x=>x.id===h)?.region).filter(Boolean);
    const region=regions.find(r=>regions.filter(x=>x===r).length>cups.length/2);
    const text=[];
    if(n>=2&&s.fighters[id])text.push(s.fighters[id].name+' led the annual fighter records '+n+' times.');
    if(cups.length>=4)text.push(region?region+' took '+regions.filter(r=>r===region).length+' of '+cups.length+' Schools Cups.':new Set(cups.map(x=>x[1])).size+' schools shared '+cups.length+' Schools Cups.');
    return text.join(' ');
  }
  // A single dated feature alongside the regular feed. No generated events or extra save data.
  function feature(s){
    const stories=[];
    for(const r of B.reigns(s,x=>x.from>=s.week-3&&x.from<=s.week)){
      const f=s.fighters[r.id],past=B.reigns(s,x=>x.key===r.key&&x.id===r.id&&x.to!=null&&x.to<r.from)[0];
      if(past)stories.push({week:r.from,ids:[f.id],text:f.name+' reclaimed the '+B.name(r.key)+' after '+plural(r.from-past.to,'week')+' away from the crown.'});
    }
    for(const f of everyone(s)){
      if(f.status!=='active')continue;
      for(const [week,id,result] of f.recent){
        if(week<s.week-2)break;
        if(result!=='win')continue;
        const g=s.fighters[id];if(!g||!f.met[id])continue;
        const context=connection(s,f,g);
        if(context)stories.push({week,ids:[f.id,id],text:context+'. '+f.name+' beat '+g.name+'. Their recorded series stands at '+f.met[id].slice(0,3).join('–')+' (wins, losses, draws).'});
      }
    }
    for(const x of stories)x.own=x.ids.some(id=>s.fighters[id].schoolId===s.school.id);
    return stories.sort((a,b)=>Number(b.own)-Number(a.own)||b.week-a.week)[0];
  }
  return {greatness,schoolTable,recordBook,honourRoll,connection,careerStory,tradition,decade,feature,PARTS,LADDER,ratings,standingOf,notables,situation,standing,RULES,nearTop,KINDS,LEGENDS:D.LEGENDS,lore,homes,school,kind,facts,legends,year,headline,ages,plural,list};
});
