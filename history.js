/* History: what the records say about schools, champions and past years, and what kind of school each
   one is today. Everything is worked out from results in the save, never made up; the stories from
   before the records are in world-data.js. Uses no randomness and no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./titles.js'),require('./tournaments.js'),require('./world-data.js'));
  else root.History=factory(root.Arena,root.People,root.Economy,root.Titles,root.Tournaments,root.WorldData);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,B,T,D){
  'use strict';
  const everyone=s=>Object.values(s.fighters);
  const homes=s=>[s.school,...Object.values(s.schools)];
  const members=(s,h)=>everyone(s).filter(f=>f.status==='active'&&f.schoolId===h.id);
  const lore=h=>D.SCHOOLS.find(x=>x.id===h.id)||null;
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const list=a=>a.join(', ').replace(/, ([^,]*)$/,' and $1');

  /* ---- Schools ---- */
  const RULES={
    top:3,        // Places in reputation that make a powerhouse.
    low:14,       // Place from which a school is struggling.
    fall:18,      // Reputation lost since its best year that makes a fallen school...
    fallen:8,     // ...if it is no better placed than this.
    prospect:84,  // Potential of a promising fighter of 23 or younger.
    legend:45     // Honour points that make a legend; see honour.
  };
  // Everything the choice of a school rests on. rank is its place by reputation, best the year it stood highest.
  function school(s,h){
    const people=members(s,h).sort((a,b)=>E.overall(b)-E.overall(a)),reigns=B.reigns(s,r=>r.school===h.id),cups=T.wins(s,x=>x.school===h.id);
    const best=(h.years||[]).reduce((a,y)=>!a||y[1]>a[1]?y:a,null),rank=M.schoolRank(s,h),champion=id=>B.KEYS.find(k=>s.titles[k].holder===id);
    return {h,rank,people,reigns,cups,peak:best?{year:best[0],reputation:best[1]}:null,
      led:s.years.filter(y=>y.school[0]===h.id).map(y=>y.year),
      champions:people.filter(f=>champion(f.id)),
      veterans:people.filter(f=>f.age>=30&&!champion(f.id)&&B.reigns(s,r=>r.id===f.id).length),
      prospects:people.filter(f=>f.age<=23&&f.potential>=RULES.prospect),
      average:people.length?Math.round(people.reduce((a,f)=>a+E.overall(f),0)/people.length):0,
      wages:M.wages(s,h.id)};
  }
  const KINDS={powerhouse:'Established powerhouse',contender:'Ambitious contender',steady:'Steady school',underdog:'Promising underdog',fallen:'Fallen giant',struggling:'Struggling school'};
  const lost=x=>x.peak?x.peak.reputation-x.h.reputation:0;
  function kind(x){
    if(x.rank<=RULES.top)return 'powerhouse';
    if(x.rank>=RULES.fallen&&lost(x)>=RULES.fall)return 'fallen';
    if(x.rank>RULES.top*2&&x.h.region!=='Aurelia'&&x.prospects.length)return 'underdog';
    if(x.rank>=RULES.low)return 'struggling';
    return x.rank<=RULES.top*2?'contender':'steady';
  }
  // Its situation in one line, for a list of schools.
  function situation(x){
    const k=kind(x),old=x.people.filter(f=>f.age>=30).length,young=x.people.filter(f=>f.age<=22).length,n=x.people.length||1;
    const roster=x.champions.length>1?plural(x.champions.length,'champion')+' on its roster':x.champions.length?'a reigning champion':x.veterans.length?'an aging champion':x.prospects.length>1?'promising young fighters':young>=n*.45?'a young roster':old>=n*.35?'an experienced roster':'a varied roster';
    return {powerhouse:'Wealthy powerhouse',contender:'Ambitious school close to the top',steady:'Financially stable school',underdog:'Small provincial school',fallen:'Once great, now declining school',struggling:'Struggling school'}[k]+' with '+roster;
  }
  const standing=x=>kind(x)==='fallen'?'Formerly high':x.rank<=5?'High':x.rank<=10?'Medium':'Low';
  // Up to four facts about a school, the most telling first.
  function facts(s,x){
    const out=[],names=a=>list(a.slice(0,3).map(f=>f.name)),former=x.reigns.filter(r=>r.to!==null).length,k=kind(x);
    if(x.champions.length)out.push(x.champions.slice(0,2).map(f=>f.name+' is '+list(B.held(s,f.id).map(B.champion))).join(', and ')+'.');
    if(x.veterans.length)out.push(x.veterans.slice(0,2).map(f=>f.name+', '+f.age+', was once '+B.champion(B.reigns(s,r=>r.id===f.id)[0].key)).join(', and ')+'.');
    if((k==='fallen'||k==='struggling')&&x.peak&&lost(x)>=5)out.push('Its best days were around year '+x.peak.year+'. It has lost '+Math.round(lost(x))+' reputation since.');
    if(x.led.length)out.push('It was the leading school in '+(x.led.length>3?x.led.length+' of the last '+s.years.length+' years':list(x.led.map(String)))+'.');
    if(x.prospects.length)out.push(names(x.prospects)+(x.prospects.length>1?' are':' is')+' said to have a great future.');
    if(former&&!x.veterans.length)out.push('Its fighters have held '+plural(former+x.champions.length,'championship')+' since records began.');
    if(!out.length)out.push('It has never had a champion. The place on the wall is still empty.');
    return out.slice(0,4);
  }
  // The schools that suit each way to begin: {powerhouse, fallen, underdog}, all different.
  function openings(s){
    const all=Object.values(s.schools).map(h=>school(s,h)),pick=(taken,test,score)=>all.filter(x=>!taken.includes(x)&&test(x)).sort((a,b)=>score(b)-score(a))[0];
    const powerhouse=pick([],x=>x.rank<=RULES.top,x=>x.h.reputation+x.champions.length*8+x.average*2);
    const fallen=pick([powerhouse],x=>['fallen','struggling'].includes(kind(x)),x=>(kind(x)==='fallen')*10-x.average*4+lost(x)+x.veterans.length*12+x.led.length)||pick([powerhouse],()=>true,x=>x.rank);
    const underdog=pick([powerhouse,fallen],x=>kind(x)==='underdog',x=>x.prospects.reduce((a,f)=>a+f.potential-75,0)-x.h.reputation*.3)||pick([powerhouse,fallen],x=>x.h.region!=='Aurelia',x=>x.rank);
    return {fallen,powerhouse,underdog};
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
    return {year:y,school:x.school,best:x.best,crowned:B.reigns(s,r=>P.yearOf(r.from)===y).reverse(),cups:T.wins(s,c=>c.year===y),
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
     for the grand title) and a tournament one. */
  function ages(s){
    const out=[],decade=y=>Math.floor(y/10)*10;
    for(const d of [...new Set(s.years.map(y=>decade(y.year)))]){
      const span=s.years.filter(y=>decade(y.year)===d);if(span.length<5)continue;
      const points={},add=(id,n)=>{if(id)points[id]=(points[id]||0)+n;},reigns=B.reigns(s,r=>decade(P.yearOf(r.from))===d),cups=T.wins(s,c=>decade(c.year)===d);
      for(const y of span)add(y.school[0],3);
      for(const r of reigns)add(r.school,r.key===B.GRAND?4:2);
      for(const c of cups)add(c.school,1);
      const [id]=Object.entries(points).sort((a,b)=>b[1]-a[1])[0]||[];if(!id)continue;
      const mine=reigns.filter(r=>r.school===id),star=mine.length?mine.reduce((a,b)=>(b.key===B.GRAND)*9+b.defenses>(a.key===B.GRAND)*9+a.defenses?b:a):null;
      out.push({from:d,to:Math.min(d+9,s.years.at(-1).year),id,led:span.filter(y=>y.school[0]===id).length,reigns:mine.length,cups:cups.filter(c=>c.school===id).length,star});
    }
    return out;
  }
  return {situation,standing,RULES,KINDS,LEGENDS:D.LEGENDS,lore,homes,school,kind,facts,openings,legends,year,headline,ages,plural,list};
});
