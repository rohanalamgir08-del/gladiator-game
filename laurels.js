/* The laurels: what counts towards the awards of a year, who wins them, and what is kept for good.
   Works on a save, uses no randomness and no browser. The awards change nothing in a fight.
   s.term holds the year being fought, and starts again with every new year:
     from      overall of everybody when the year began, by id
     points    how good each season is so far, by id; see RULES
     upset     the unlikeliest win: [winner, loser, their overalls]. best is the same for the player's best win
     rank      the place of the player's school when the year began, or null when nobody noted it
     laurels   the winners, known once the last matches are over, by KEYS: [id, school id, ...]
     farewells the player's fighters who retired as the year ended: [id] */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./tournaments.js'));
  else root.Laurels=factory(root.Arena,root.People,root.Economy,root.Tournaments);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Tour){
  'use strict';
  // win: any win. strong: more for each point of overall an opponent has above base. title and crown: for winning a
  // championship match. tour and imperial: for a tournament. matches: fewest for a breakthrough.
  const RULES={win:.5,base:55,strong:.04,loss:.6,title:4,crown:8,tour:4,imperial:7,matches:3};
  const NAMES={gladiator:'Gladiator of the Year',school:'School of the Year',rise:'Breakthrough of the Year',newcomer:'Newcomer of the Year',people:'The People’s Champion',upset:'Upset of the Year'};
  const actives=s=>Object.values(s.fighters).filter(f=>f.status==='active');
  const line=(f,year)=>{const x=f.seasons[f.seasons.length-1];return x&&x[0]===year?x:null;};

  function open(s){
    s.term={from:Object.fromEntries(actives(s).map(f=>[f.id,E.overall(f)])),points:{},upset:null,best:null,rank:M.schoolRank(s,s.school)};
  }
  // For a career from before the laurels: the year so far, as well as the records tell it.
  function resume(s){
    const year=P.yearOf(s.week),from={},points={};
    for(const f of actives(s)){
      const now=line(f,year),before=f.seasons[f.seasons.length-(now?2:1)];
      if(before)from[f.id]=before[4];
      if(now)points[f.id]=now[1]*(RULES.win+RULES.strong*10)-now[2]*RULES.loss;
    }
    s.term={from,points,upset:null,best:null,rank:null};
  }
  // Counts one finished match. ratings are the overalls from before it, circuit the level it was fought at.
  function match(s,people,winner,ratings,circuit){
    if(winner===null||!s.term)return;
    const t=s.term,w=people[winner],l=people[1-winner],mine=ratings[winner],theirs=ratings[1-winner],add=(f,n)=>{t.points[f.id]=Math.round(((t.points[f.id]||0)+n)*100)/100;};
    add(w,RULES.win+Math.max(0,theirs-RULES.base)*RULES.strong+(circuit==='crown'?RULES.crown:circuit==='title'?RULES.title:0));add(l,-RULES.loss);
    const row=[w.id,l.id,mine,theirs];
    if(theirs>mine&&(!t.upset||theirs-mine>t.upset[3]-t.upset[2]))t.upset=row;
    const worth=x=>x[3]+(x[3]-x[2])/2;
    if(w.schoolId===s.school.id&&(!t.best||worth(row)>worth(t.best)))t.best=row;
  }
  // Points of a season, tournaments included.
  function score(s,id,year){
    return (s.term.points[id]||0)+Tour.wins(s,x=>x.year===year&&x.id===id).reduce((a,x)=>a+(x.key==='imperial'?RULES.imperial:RULES.tour),0);
  }
  // Names the winners once the last matches of the year are over, before anybody leaves.
  function award(s){
    const year=P.yearOf(s.week),t=s.term,people=actives(s).filter(f=>line(f,year)),points=new Map(people.map(f=>[f.id,score(s,f.id,year)])),out={};
    const first=(list,...keys)=>[...list].sort((a,b)=>{for(const k of keys){const d=k(b)-k(a);if(d)return d;}return 0;})[0];
    const season=f=>points.get(f.id),win=(k,f,...more)=>{if(f)out[k]=[f.id,f.schoolId,...more];};
    const rise=f=>E.overall(f)-t.from[f.id];
    win('gladiator',first(people,season,E.overall));
    const risen=first(people.filter(f=>t.from[f.id]!==undefined&&f.seasons.length>1&&P.bouts({record:{win:line(f,year)[1],loss:line(f,year)[2],draw:line(f,year)[3]}})>=RULES.matches),rise,E.overall);
    if(risen&&rise(risen)>0)win('rise',risen,t.from[risen.id],E.overall(risen));
    win('newcomer',first(people.filter(f=>f.seasons.length===1),season,E.overall));
    const loved=first(people,f=>f.popularity,season);win('people',loved,...(loved?[Math.round(loved.popularity)]:[]));
    if(t.upset){const [w,l,a,b]=t.upset;win('upset',s.fighters[w],l,a,b);}
    t.laurels=out;return out;
  }
  // Every award of one fighter: {year, key}, oldest first. Those just given count before the year is written down.
  const won=(s,id)=>[...s.years,...(s.feast&&s.term.laurels?[{year:P.yearOf(s.week),laurels:s.term.laurels}]:[])].flatMap(y=>Object.entries(y.laurels||{}).filter(([,x])=>x[0]===id).map(([key])=>({year:y.year,key})));
  return {RULES,NAMES,open,resume,match,score,award,won,line};
});
