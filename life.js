/* The story of a career: the moments worth remembering, written down as they happen, because results alone
   are thinned out. Works on a save; uses no randomness and no browser, and changes nothing in a fight.
   fighter.life  [[week, kind, id of the other or null, number]], oldest first. Kinds are in WORDS.
   save.feuds    every meeting of two who keep meeting, oldest first, by both ids in order, such as 'f-1|f-20':
                 [[week, 0 or 1 for who won or null, method, round, circuit]]. circuit is null where it was not known. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./titles.js'),require('./tournaments.js'),require('./vow.js'),require('./circuits.js'));
  else root.Life=factory(root.Arena,root.People,root.Titles,root.Tournaments,root.Vow,root.Circuits);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Belt,Tour,Vow,Ring){
  'use strict';
  // meets: meetings before a pair is followed, and lasting: how many it takes to be kept once both have retired. runs: wins in a row worth a line. broke: a run worth ending.
  // upset: how much stronger the beaten one was. kept: most lines for one fighter; the smallest upsets go first.
  // nemesis: somebody weaker who has beaten them this often, and so much more often than the other way round.
  const RULES={meets:3,lasting:5,runs:[10,15,20,25,30,40,50],broke:8,upset:10,kept:20,nemesis:{losses:3,ahead:2,weaker:4}};
  const STYLES=5; // Changes of style kept at most when the list is full: the first and the latest.
  const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
  const nth=n=>['','first','second','third','fourth','fifth','sixth'][n]||n+'th';
  // Why somebody fights differently now; see manner.js, which decides.
  const STYLED={won:'It kept winning.',grew:'The training shows.',drift:'It happened a little with every match.','no-cut':'Too many cuts had got through.','no-thrust':'Too many thrusts had got through.','no-smash':'Too many heavy blows had got through.','no-control':'Too many matches had ended on the sand.',careful:'Too many counters had landed.',feet:'Too many matches were fought at the wrong distance.',age:'The legs are not what they were.'};
  // Each line as pieces; {id} stands for a person.
  const WORDS={
    first:(id)=>['Wins for the first time, against ',{id},'.'],
    run:(id,n)=>['Has won '+n+' in a row.'],
    broke:(id,n)=>['Ends ',{id},'’s run of '+n+' straight wins.'],
    broken:(id,n)=>[{id},' ends a run of '+n+' straight wins.'],
    upset:(id,n)=>['Beats ',{id},', who was '+n+' overall stronger.'],
    nemesis:(id,n)=>['Loses to ',{id},' for the '+nth(n)+' time, and cannot find an answer.'],
    bane:(id,n)=>['Beats ',{id},', the stronger of the two, for the '+nth(n)+' time.'],
    fall:(id)=>['Is stopped for the first time, by ',{id},'.'],
    slump:()=>['Loses all confidence, and falls into a slump.'],
    back:()=>['Comes out of the slump.'],
    break:()=>['Has a breakthrough year.'],
    prime:()=>['Enters the golden years.'],
    second:()=>['Finds a second wind.'],
    rise:(id,n)=>['Wins the qualifying match, and a place in '+Ring.LEVELS[n].place+'.'],
    accused:(id)=>['Is accused of selling the match against ',{id},'.'],
    cleared:(id)=>['Is cleared: nobody sold the match against ',{id},'.'],
    guilty:(id)=>['Turns out to have sold the match against ',{id},'.'],
    burned:()=>['Watches the only proof burn. Nobody will ever know.'],
    redeemed:()=>['Wins back what was lost, for the school that opened its gate.'],
    proved:()=>['Wins it all for the only school that would have them.'],
    captive:(id,n)=>['Arrives as a prisoner of war, sentenced to '+plural(n,'match','matches')+'.'],
    sword:(id,n)=>['Earns the wooden sword after '+plural(n,'match','matches')+', and is free.'],
    debt:(id,n)=>['Loses everything, owes '+n+' dn, and takes up a sword.'],
    paid:()=>['Pays back the last coin of the debt.'],
    remains:()=>['Is free to go, and stays.'],
    true:()=>['Claims to have won everything in the east. It is true.'],
    show:()=>['Claims to have won everything in the east. The crowd is still laughing.'],
    heir:()=>['Climbs out of a senator’s carriage, with four trunks.'],
    helmet:(id)=>['Knocks at the gate in the helmet of ',{id},'.'],
    hungUp:(id)=>['Hangs up the helmet of ',{id},', and fights under their own.'],
    earned:(id)=>['Is cheered by name, in the helmet of ',{id},'. It is theirs now.'],
    tooBig:(id)=>['Puts the helmet of ',{id},' away.'],
    gifted:()=>['Turns out to have a real gift.'],
    heirStays:()=>['Chooses the arena over a villa.'],
    style:(id,n)=>['Becomes a '+E.Styles.title(n.slice(0,4)).toLowerCase()+'. '+STYLED[n.slice(4)]],
    unmet:(id)=>['Had sworn to beat ',{id},', who is gone. The vow can never be kept.']
  };
  function add(f,week,kind,id,n){
    f.life.push(n===undefined?[week,kind,id]:[week,kind,id,n]);
    while(f.life.length>RULES.kept){
      const upsets=f.life.filter(x=>x[1]==='upset'),styles=f.life.filter(x=>x[1]==='style'),least=styles.length>STYLES?styles[1]:upsets.sort((a,b)=>a[3]-b[3])[0];
      f.life.splice(least?f.life.indexOf(least):1,1);
    }
  }
  const pair=(a,b)=>[a,b].sort().join('|');
  const meetings=(s,a,b)=>s.feuds?.[pair(a,b)]||[];
  // Once two have met often enough, writes down this meeting, and the earlier ones that are still known.
  function follow(s,a,b){
    if(P.meetings(a,b.id)<RULES.meets)return;
    const key=pair(a.id,b.id),list=(s.feuds??={})[key]??=[],side=key.startsWith(a.id+'|')?0:1;
    if(!list.length)for(const [week,id,result,method,round] of a.recent.slice(1).reverse())if(id===b.id)list.push([week,result==='draw'?null:result==='win'?side:1-side,method??null,round??null,null]);
    return {list,side};
  }
  /* After a match has been written into both careers. streaks and ratings are from before it. */
  function match(s,people,m,streaks,ratings,circuit){
    const [a,b]=people,feud=follow(s,a,b);
    if(feud)feud.list.push([s.week,m.winner===null?null:m.winner===0?feud.side:1-feud.side,m.method,m.round,circuit]);
    if(m.winner===null)return;
    const w=people[m.winner],l=people[1-m.winner],run=streaks[1-m.winner],gap=ratings[1-m.winner]-ratings[m.winner];
    if(w.record.win===1)add(w,s.week,'first',l.id);
    if(run>=RULES.broke){add(w,s.week,'broke',l.id,run);add(l,s.week,'broken',w.id,run);}
    else if(gap>=RULES.upset)add(w,s.week,'upset',l.id,gap);
    if(RULES.runs.includes(w.streak))add(w,s.week,'run',null,w.streak);
    if(E.isEarly(m.method)&&P.endsKnown(l)&&P.endings(l,'loss').slice(0,-1).reduce((x,n)=>x+n,0)===1)add(l,s.week,'fall',w.id);
  }
  /* A save keeps the meetings of a pair as one short text: the week in base 36, then a sign each for the winner, how it
     ended (its place in HOW), the round and the circuit or kind of match, with - for what is not known: "-jz.0431 q1.1-2-". New ways to end go last. */
  const HOW=['knockout','spent','umpire','yield','unanimous','majority','split','draw','majority-draw','split-draw'];
  const sign=v=>v===null||Number.isInteger(v)&&v>=0&&v<10,mark=v=>v===null?'-':String(v),unmark=c=>c==='-'?null:/^\d$/.test(c)?Number(c):c;
  const fold=list=>list.every(([week,w,how,round,circuit])=>Number.isInteger(week)&&sign(w)&&(how===null||HOW.includes(how))&&sign(round)&&(sign(circuit)||typeof circuit==='string'&&/^[a-z][a-z-]*$/.test(circuit)))?list.map(([week,w,how,round,circuit])=>week.toString(36)+'.'+mark(w)+mark(how===null?null:HOW.indexOf(how))+mark(round)+mark(circuit)).join(' '):list;
  const unfold=x=>typeof x!=='string'?x:x.split(' ').filter(Boolean).map(t=>{const [week,x]=t.split('.'),[w,how,round]=x;return [parseInt(week,36),unmark(w),how==='-'?null:HOW[how],unmark(round),unmark(x.slice(3))];});
  const foldFeuds=feuds=>Object.fromEntries(Object.entries(feuds).map(([k,l])=>[k,fold(l)])),unfoldFeuds=feuds=>Object.fromEntries(Object.entries(feuds).map(([k,l])=>[k,unfold(l)]));
  /* Whether l has just met their nemesis in w: somebody they are better than, on paper, and keep losing to. Said once for a pair,
     and written into both careers. gap: how much stronger l was. Returns how often w has won, or 0. */
  function nemesis(s,w,l,gap){
    const {losses,ahead,weaker}=RULES.nemesis,[won,lost]=l.met[w.id];
    if(gap<weaker||lost<losses||lost-won<ahead||l.life.some(x=>x[1]==='nemesis'&&x[2]===w.id))return 0;
    add(l,s.week,'nemesis',w.id,lost);add(w,s.week,'bane',l.id,lost);return lost;
  }
  // Two retired fighters whose meetings nobody will ask about again.
  function forget(s,f){
    for(const id of Object.keys(f.met)){const g=s.fighters[id],key=pair(f.id,id);if(g.status==='retired'&&s.feuds?.[key]&&!(P.isRivalry(f.met[id])&&P.meetings(f,id)>=RULES.lasting))delete s.feuds[key];}
  }
  /* The whole story, oldest first: [{week, parts}]. Titles, tournaments and schools have records of their own. */
  function story(s,f,schoolName){
    const list=f.life.map(([week,kind,id,n])=>({week,parts:WORDS[kind](id,n)})),say=(week,...parts)=>list.push({week,parts});
    // Leaving one school for the next is one step, told when it is complete.
    f.moves.forEach((m,i)=>{
      const next=f.moves[i+1],from=f.moves[i-1];
      if(m.type==='retired')say(m.week,'Retires.');
      else if(m.type==='left'){if(next?.type!=='joined')say(m.week,'Leaves '+schoolName(m.schoolId)+'.');}
      else say(m.week,from?.type!=='left'?'Joins '+schoolName(m.schoolId)+'.':from.schoolId===m.schoolId?'Comes back to '+schoolName(m.schoolId)+'.':'Goes from '+schoolName(from.schoolId)+' to '+schoolName(m.schoolId)+'.');
    });
    if(f.vow){
      say(f.vow.week,'Swears: “'+Vow.says(s,f)+'”');
      if(f.vow.how)say(f.vow.end,{kept:'Keeps the vow.',broken:'Has to break the vow.',open:'The vow stays open.'}[f.vow.how]);
    }
    for(const r of Belt.reigns(s,x=>x.id===f.id)){
      say(r.from,'Becomes '+Belt.champion(r.key)+'.');
      if(r.to!==null&&r.how==='lost')say(r.to,'Loses the title of '+Belt.champion(r.key)+(r.defenses?' after '+plural(r.defenses,'defense'):'')+'.');
    }
    // Only the year of a tournament is kept, so it closes that year.
    for(const t of Tour.wins(s,x=>x.id===f.id))say((t.year-P.FIRST_YEAR+1)*P.YEAR_WEEKS,'Wins the '+Tour.name(t.key)+'.');
    return list.map((x,i)=>[x,i]).sort((a,b)=>a[0].week-b[0].week||a[1]-b[1]).map(x=>x[0]);
  }
  return {RULES,WORDS,add,match,nemesis,meetings,forget,story,foldFeuds,unfoldFeuds};
});
