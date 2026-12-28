/* Reasons to pick an opponent, and how close a fighter is to a place in a tournament. Only reads a save: every
   reason is a fact the game already keeps, and none changes a match. Uses no randomness and no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'),require('./world.js'),require('./career.js'),require('./spirit.js'),require('./consent.js'));
  else root.Reasons=factory(root.Arena,root.People,root.Economy,root.Circuits,root.Titles,root.Tournaments,root.World,root.Career,root.Spirit,root.Consent);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Ring,Belt,T,W,C,Spirit,Consent){
  'use strict';
  const first=f=>f.name.split(' ')[0],last=f=>f.name.split(' ').at(-1),plural=(n,w)=>n+' '+w+(n===1?'':'s');

  /* ---- The ranking after a result ---- */
  const expected=(a,b)=>1/(1+10**((b-a)/M.ELO.spread));
  const step=f=>P.bouts(f)<M.ELO.early?M.ELO.first:M.ELO.step;
  // Where a fighter would stand with another Elo, if nobody else moved. The opponent's own change counts too.
  function placeAt(s,f,rating,foe,foeRating,score){
    const after=(x,rating,win)=>({...x,rating,record:{...x.record,win:x.record.win+win,loss:x.record.loss+1-win}});
    return M.rank({...s,fighters:{...s.fighters,[f.id]:after(f,rating,score),[foe.id]:after(foe,foeRating,1-score)}},f); // Equal Elo is ordered as in the rankings.
  }
  // {now, win, loss}: world ranking places; 0 while unranked.
  function moves(s,f,x){
    const now=M.rank(s,f),p=expected(f.rating,x.rating),q=1-p,ranked=P.bouts(f)+1>=M.RANKED_BOUTS;
    const at=score=>ranked?placeAt(s,f,f.rating+Math.round(step(f)*(score-p)),x,x.rating+Math.round(step(x)*((1-score)-q)),score):0;
    return {now,win:at(1),loss:at(0)};
  }

  /* ---- Places in the tournaments ----
     state: 'in' would get a place if the draw were held today; 'near' can win one in the matches that usually fit
     before the draw; 'long' only by fighting every week and winning; 'no' not this year; 'on' and 'out' while the
     rounds are fought. need is the number of wins it takes, about: others move as well. */
  const NAMES={in:'In line',near:'Within reach',long:'Long shot',no:'Not this year',on:'Still in it',out:'Out'};
  const SOON=12; // Weeks before a draw from which it matters for choosing a match.
  const usually=f=>{const [least,most]=Ring.LEVELS[Ring.reached(f)].rest;return (least+most)/2;}; // Weeks between two matches.
  function line(s){const draw=T.nextDraw(s);return {draw,weeks:draw-s.week,places:T.places(s,P.yearOf(draw))};}
  function chance(s,f,at=line(s)){
    const {draw,places}=at,from=Math.max(s.week,f.readyWeek),most=Math.max(0,draw-from),usual=Math.ceil(most/usually(f)),base={most,usual,draw,weeks:at.weeks};
    const live=s.tours.now.find(t=>!t.winner&&t.field.includes(f.id));
    if(live)return {...base,state:T.alive(live,f.id)?'on':'out',key:live.key,need:0};
    const held=places.find(x=>x.ids.length===T.RULES.size&&x.ids.includes(f.id));
    if(held){const seed=held.ids.indexOf(f.id)+1;return {...base,state:'in',key:held.key,seed,need:0,cut:s.fighters[held.ids.at(-1)]};}
    if(f.retireWeek!==null&&f.retireWeek<=draw)return {...base,state:'no',key:null,need:0,why:'retires before the draw'};
    // Wins of a usual kind until the Elo of the last fighter to get in is passed.
    const climb=to=>{let r=f.rating,n=0;while(r<=to&&n<30){r+=Math.max(1,Math.round((P.bouts(f)+n<M.ELO.early?M.ELO.first:M.ELO.step)*(1-expected(r,Math.max(r,to-150)))));n++;}return n;};
    const circuit=Math.max(1,Ring.reached(f)),options=[];
    for(const {key,ids} of places){
      if(ids.length<T.RULES.size)continue;const own=T.isClass(key);
      if(own?key!==f.loadout:T.kind(key).circuit!==circuit)continue;
      const cut=s.fighters[ids.at(-1)],x={key,cut,place:M.rank(s,f),cutPlace:M.rank(s,cut),need:climb(cut.rating),parts:[]};
      if(!x.place)x.need=Math.max(x.need,M.RANKED_BOUTS-P.bouts(f),1);
      if(!own&&!Ring.reached(f)){
        const L=Ring.LEVELS[1],wins=L.wins-f.record.win,ovr=L.overall-E.overall(f),top=Ring.top(s,1);
        if(wins>0){x.need=Math.max(x.need,wins);x.parts.push(plural(wins,'more win'));}
        if(ovr>0){x.ovr=ovr;x.parts.push(ovr+' more overall');}
        if(!x.place||x.place>top)x.parts.push('the top '+top);
      }
      options.push(x);
    }
    const best=options.sort((a,b)=>(a.need+(a.ovr||0))-(b.need+(b.ovr||0)))[0];
    if(!best)return {...base,state:'no',key:null,need:0,why:'no tournament for them yet'};
    // Overall rises by training, about a point or two between two matches.
    const pace=Math.max(best.need,Math.ceil((best.ovr||0)/2)),state=pace<=usual?'near':pace<=most?'long':'no';
    return {...base,...best,state};
  }

  /* ---- Reasons ----
     Each is {key, tag, text, score, tone}. tag is two to four words, text one sentence. Highest score first. */
  // Weeks two fighters were with the same school, latest first: [{school, to}].
  function stays(f,s){
    const list=[];let at=null;
    for(const m of f.moves){if(m.type==='joined')at={school:m.schoolId,from:m.week,to:Infinity};else if(at){at.to=m.week;list.push(at);at=null;}}
    if(at)list.push(at);return list;
  }
  function together(s,a,b){
    let best=null;
    for(const x of stays(a))for(const y of stays(b))if(x.school===y.school){const from=Math.max(x.from,y.from),to=Math.min(x.to,y.to);if(to-from>=6&&(!best||to>best.to))best={school:x.school,from,to};}
    return best;
  }
  const run=f=>{let n=0;for(const r of f.recent){if(r[2]!=='loss')break;n++;}return n;};
  const crowns=(s,f)=>Belt.KEYS.filter(k=>s.titles[k].reigns.some(r=>r[0]===f.id));
  const COUNT=['','one','two','three','four','five','six','seven','eight','nine','ten'],word=n=>COUNT[n]||String(n);
  const GOALS=[1,3,5,10,25,50,100];
  function reasons(s,f,offer,at=line(s),stands=C.placesNow(s)){
    const x=s.fighters[offer.opponentId],event=offer.title||offer.tour||offer.cup,out=[],add=(score,key,tag,text,tone='')=>out.push({key,tag,text,score,tone});
    if(C.inSchool(s,x.id))return out;
    const met=f.met[x.id],n=P.meetings(f,x.id),[w=0,l=0,d=0]=met||[],before=f.recent.find(r=>r[1]===x.id),A=first(f),B=first(x);
    /* Between the two of them */
    if(n>=4&&w===l)add(100,'decider',w+'–'+l+' so far',A+' and '+B+' have beaten each other '+(w===2?'twice':word(w)+' times')+'. This one breaks the tie.','heat');
    else if(before?.[2]==='loss')add(95,'revenge',l>1&&!w&&!d?'Never beaten':'Lost last time',l>1&&!w&&!d?A+' has lost all '+word(l)+' meetings with '+B+'.':A+' lost to '+B+' '+since(s,before[0])+'.','heat');
    else if(before?.[2]==='win'&&n>=2&&w>l)add(45,'again','Leads '+w+'–'+l,B+' has not forgotten the last one.','');
    const mate=together(s,f,x);
    if(mate){const mine=mate.school===s.school.id;add(mine?90:80,'mate',mine?'Left your school':'Old stablemate','They trained together at '+(mine?'your school':W.school(s,mate.school)?.name||'another school')+' until year '+P.yearOf(mate.to)+'.','bond');}
    else if(C.formerMember(s,x.id))add(85,'left','Left your school',B+' once fought for you, before '+A+' came.','bond');
    const kin=C.roster(s).find(y=>x.kin?.id===y.id||y.kin?.id===x.id);
    if(kin)add(88,'kin','Family',B+' and your '+first(kin)+' are related.','bond');
    /* What a win would bring. Titles, tournaments and the Cup say so themselves. */
    if(!event){
    const m=moves(s,f,x),me=chance(s,f,at);
    if(at.weeks<=SOON&&offer.week<at.draw&&me.cut&&!['in','on','out'].includes(me.state)&&m.win){
      const p=expected(f.rating,x.rating),gain=f.rating+Math.round(step(f)*(1-p));
      if(gain>me.cut.rating&&!me.parts.length)add(110,'place','Win and you’re in','A win would put '+A+' ahead of '+last(me.cut)+', the last one in the '+T.name(me.key)+'.','climb');
    }
    const lv=Ring.reached(f)+1;
    if(Ring.LEVELS[lv]&&!f.summons&&(f.climb||0)<=s.week+1){
      const after={...f,record:{...f.record,win:f.record.win+1}},open=Ring.missing(s,after,lv,m.win||0),now=Ring.missing(s,f,lv,m.now);
      if(now.length&&!open.length)add(108,'circuit','Earns a summons','With this win '+A+' would be called to a qualifying match for '+Ring.LEVELS[lv].place+'.','climb');
    }
    const goal=m.win&&GOALS.find(g=>m.win<=g&&(!m.now||m.now>g));
    if(goal)add(goal<=25?78:62,'top',goal===1?'For number 1':'Into the top '+goal,'A win would lift '+A+(m.now?' from #'+m.now:'')+' to about #'+m.win+' in the world.','climb');
    }
    /* Who they are */
    const belt=Belt.KEYS.filter(k=>s.titles[k].holder===x.id)[0],old=crowns(s,x);
    if(belt&&offer.title);else if(belt)add(92,'champion','Reigning champion',B+' is the '+Belt.champion(belt)+'. The title is not at stake here.','fame');
    else if(old.length)add(old.includes(Belt.GRAND)?82:66,'former','Former champion',B+' was '+Belt.champion(old[0])+'.','fame');
    const cup=s.tours.past.find(p=>p[2]===x.id);
    if(!belt&&!old.length&&cup)add(58,'cup','Tournament winner',B+' won the '+T.name(cup[1])+' in year '+cup[0]+'.','fame');
    const hurt=C.roster(s).filter(y=>y.id!==f.id).map(y=>[y,y.recent.find(r=>r[1]===x.id)]).filter(([,r])=>r?.[2]==='loss'&&s.week-r[0]<=P.YEAR_WEEKS).sort((a,b)=>b[1][0]-a[1][0])[0];
    if(hurt)add(84,'avenge','Beat your '+first(hurt[0]),B+' beat '+hurt[0].name+' '+since(s,hurt[1][0])+'. '+A+' can settle it.','heat');
    if(x.retireWeek!==null)add(64,'last','Last season',B+' retires at the end of year '+P.lastYear(x)+'. There may be no other chance.','fame');
    if(x.from&&x.from===f.from)add(50,'town','Same home town','Both grew up in '+x.from+'.','bond');
    const place=M.rank(s,x);
    if(x.age<=22&&place&&place<=60)add(54,'rising','Rising star',B+' is only '+x.age+' and already #'+place+' in the world.','fame');
    const lost=run(x);
    if(x.streak>=4)add(60+Math.min(20,x.streak*2),'form','Won '+x.streak+' in a row',B+' has won the last '+word(x.streak)+' matches. End it.','fame');
    else if(x.turn)add(x.turn[0]==='slump'?68:61,'turn',Spirit.TURNS[x.turn[0]].name,B+(x.turn[0]==='slump'?' fights '+-E.TURNING.slump+' overall below their best for now.':x.turn[0]==='second'?' fights '+E.TURNING.second+' overall above their best this year.':' is improving fast this year.'),x.turn[0]==='slump'?'':'fame');
    else if(lost>=4)add(30,'slump','Lost '+lost+' in a row',B+' has lost the last '+word(lost)+' matches.','');
    if(offer.town&&x.from===offer.town)add(35,'home','Hometown favourite',B+' grew up in '+offer.town+'. The crowd will be on their side.','');
    const keen=event?null:Consent.KEEN[C.answer(s,f,x,offer,stands).keen]?.(f,x);if(keen)add(56,'keen',...keen,'heat');
    if(x.age-f.age>=10)add(28,'veteran','Old hand',B+' is '+x.age+', '+(x.age-f.age)+' years older than '+A+'.','');
    return out.sort((a,b)=>b.score-a.score);
  }
  /* What every match on the list would bring says nothing about whom to pick, so it is told once: {shared, lists}. */
  function board(s,f,offers){
    const at=line(s),stands=C.placesNow(s),all=offers.map(o=>reasons(s,f,o,at,stands)),climbs=[...new Map(all.flat().filter(r=>r.tone==='climb').map(r=>[r.key+r.tag,r])).values()],has=(l,c)=>l.some(r=>r.key===c.key&&r.tag===c.tag);
    const shared=all.length<2?[]:climbs.map(c=>({...c,all:all.every(l=>has(l,c)),share:all.filter(l=>has(l,c)).length/all.length})).filter(c=>c.share>=.6);
    return {me:chance(s,f,at),shared,lists:all.map((l,i)=>{
      const miss=shared.find(c=>c.key==='place'&&!has(l,c));
      return [...l.filter(r=>!shared.some(c=>c.key===r.key&&c.tag===r.tag)),...(miss?[{key:'short',tag:'Not enough to get in',text:'Ranked too low: beating '+first(s.fighters[offers[i].opponentId])+' would not lift '+first(f)+' over the line.',score:20,tone:''}]:[])];
    })};
  }
  function since(s,week){const n=s.week-week;return n<=1?'last week':n<P.YEAR_WEEKS?n+' weeks ago':P.yearOf(week)===P.yearOf(s.week)-1?'last year':'in year '+P.yearOf(week);}
  return {NAMES,SOON,line,chance,moves,reasons,board,word,plural};
});
