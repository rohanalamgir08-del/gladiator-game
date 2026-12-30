// Example: node tests/balance-benchmark.cjs 42 style 5
// Each annual line is JSON. Supply a previously generated world as the final argument
// to compare two versions with identical starting fighters: 42 style 5 mid world.json.
const fs=require('node:fs'),C=require('../career'),M=require('../economy'),W=require('../world'),
  E=require('../engine'),R=require('../race'),P=require('../people'),Ring=require('../circuits');
const [, ,seed='42',policy='fair',years='5',start='mid',file]=process.argv;
if(!['fair','easy','style','strong'].includes(policy)||!['mid','poor','rich'].includes(start)||
  !Number.isInteger(+years)||+years<1||!Number.isInteger(+seed))throw Error('Usage: seed fair|easy|style|strong years mid|poor|rich [generated-world.json]');
let n=+seed,rng=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
let s=file?JSON.parse(fs.readFileSync(file,'utf8')):W.generate(C.blank(1,+seed));
const ordered=Object.values(s.schools).sort((a,b)=>b.reputation-a.reputation);
C.begin(s,{kind:'take',id:ordered[start==='rich'?0:start==='poor'?ordered.length-1:Math.floor((ordered.length-1)/2)].id});
const roster=()=>C.roster(s).map(E.overall).sort((a,b)=>b-a);
console.log(JSON.stringify({seed:+seed,policy,start,school:s.school.name,roster:roster(),rep:s.school.reputation,money:s.school.money}));
for(let year=1;year<=+years;year++){
  let marketWeeks=0,freeWeeks=0,ordinaryOffers=0,lowInterest=0,overspent=0; let fights=0,wins=0,relief=0,rank,qualified,cupTies=0,gaps=0,added=0;
  for(let w=1;w<=P.YEAR_WEEKS;w++){
    for(const f of C.talks(s))if(f.age<32&&!C.terms(s,f.id,1).error)C.sign(s,f.id,1);
    const hire=C.roster(s).length<9&&C.market(s).filter(f=>f.age<=27&&!C.terms(s,f.id,1).error).sort((a,b)=>E.overall(b)-E.overall(a))[0];
    if(hire)C.sign(s,hire.id,1);
    for(const f of C.roster(s))if(!f.auto)C.setAuto(s,f.id,true);
    for(const f of C.called(s))if(C.qualifier(s,f.id))C.answerSummons(s,f.id);
    let made=[];
    if(policy==='fair')made=C.bookAll(s).made;
    else for(const f of C.roster(s).sort((a,b)=>(a.recent[0]?.[0]??-999)-(b.recent[0]?.[0]??-999)||E.overall(a)-E.overall(b))){
      if(C.readyWeek(s,f.id)>s.week||C.atStake(s,f.id).length||C.due(s).some(b=>b.fighterId===f.id))continue;
      const score=o=>{
        const x=s.fighters[o.opponentId],gap=E.overall(x)-E.overall(f);
        return policy==='easy'?gap:policy==='strong'?Math.abs(gap-5):Math.abs(gap-2)-.8*E.suits(f,x);
      };
      const offer=C.field(s,f.id,s.week).willing.sort((a,b)=>score(a)-score(b))[0];
      if(offer)made.push(C.book(s,f.id,offer.id));
    }
    for(const b of made){added++;gaps+=E.overall(s.fighters[b.fighterId])-E.overall(s.fighters[b.opponentId]);}
    for(let b;b=C.due(s)[0];){
      const result=C.complete(s,b.id,E.run(E.createMatch(...C.matchup(s,b.id),rng,Ring.editor(b).taste)));
      fights++;if(result.outcome==='win')wins++;
    }
    if(C.cupTie(s)){C.finishTie(s);cupTies++;}
    if(w===R.RULES.day+1){rank=R.table(s,s.week-1).findIndex(x=>x.id===s.school.id)+1;qualified=s.race.pick?.field.includes(s.school.id);}
    C.advance(s);if(s.books.lastWeek.relief)relief++;
    const H=require('../schools'),I=require('../interest');
    marketWeeks++;
    freeWeeks+=C.market(s).filter(f=>E.overall(f)>=75&&E.overall(f)<90).length;
    for(const f of C.market(s)){const b=I.bid(s,f);if(b&&!I.isStar(s,f)){
      ordinaryOffers++;if(I.of(s,f,b.home,{extra:(b.wage-M.wage(f))/M.wage(f)}).total<I.RULES.signs)lowInterest++;
    }}
    overspent+=Object.values(s.schools).filter(h=>M.wages(s,h.id)>H.limit(s,h)).length;
  }
  const rivals=Object.values(s.schools).map(h=>{
    const team=W.members(s,h.id);
    return {wealth:h.wealth,rep:h.reputation,limit:require("../schools").limit(s,h),wages:M.wages(s,h.id),classes:new Set(team.map(f=>f.loadout)).size,second:team.map(E.overall).sort((a,b)=>b-a)[1]||0,
      size:team.length,liked:team.filter(f=>require('../schools').likes(h,f)).length,
      crowded:Math.max(0,...Object.keys(E.CLASSES).map(k=>team.filter(f=>f.loadout===k).length))>=4};
  });
  const save=C.pack(s);s=C.load({getItem:()=>save});
  console.log(JSON.stringify({year,rivals,marketWeeks,freeWeeks,ordinaryOffers,lowInterest,overspent,fights,wins,relief,rank,qualified,cupTies,averageAdvantage:added?gaps/added:null,
    money:s.school.money,treasury:s.school.treasury,wages:M.wages(s,s.school.id),rep:s.school.reputation,roster:roster(),saveChars:save.length}));
}
