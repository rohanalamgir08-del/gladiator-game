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
    const roster=x.champions.length>1?plural(x.champions.length,'champion')+' on its roster':x.champions.length?'a reigning champion':x.veterans.length?'an aging champion':x.prospects.length>1?'promising young fighters':young>=n*.45?'a young roster':old>=n*.35?'an experienced roster':'no big names';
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
  return {PARTS,LADDER,ratings,standingOf,notables,situation,standing,RULES,nearTop,KINDS,LEGENDS:D.LEGENDS,lore,homes,school,kind,facts,legends,year,headline,ages,plural,list};
});
