/* Championships: one title for each class and the open Imperial Grand Championship. Says who may
   challenge, when titles are defended, what a result does and what happens when a champion is gone.
   Rivals and the player's fighters follow the same rules, in the simulated past too. Works on a save;
   uses no randomness and no browser. Functions that change something return lines of news:
   {text, ids}. All numbers are first guesses.

   save.titles has one entry per title, keyed by class id or 'grand':
     holder    the champion's id, or null while vacant
     since     week the reign began; defenses counts matches that kept the title
     bout      the coming title match, or null: {week, a, b, vacant, answer, moved, at}.
               a is the champion, or the higher ranked challenger when vacant. answer is 'asked'
               while one of the player's fighters waits for a decision, 'yes' once booked (career.js
               keeps the booking), 'later' after the champion has put it off, and '' when only
               rivals are involved. at says where it is held.
     shot      id of a tournament winner who gets the next match whatever their place, or null
     refused   true once the champion has put off this defense
     reigns    finished reigns, newest first: [fighter id, school id, from, to, defenses, how it ended] */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./circuits.js'),require('./world-data.js'));
  else root.Titles=factory(root.Arena,root.People,root.Economy,root.Circuits,root.WorldData);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Ring,D){
  'use strict';
  const RULES={
    contenders:5,      // Places in the ranking that may challenge.
    circuit:2,         // Circuit a class challenger needs: Grand. The grand title needs Imperial.
    notice:3,          // Weeks between the announcement and the match, inside the booking window.
    first:4,second:15, // Weeks of the year when the first class defends. The others follow, one a week. The last must be over before the grand title match is named, or its class misses it.
    grandWeek:24,      // The Grand Championship closes the year.
    delay:4,           // Most weeks a match can move because somebody is recovering, or a champion asks.
    winsBack:2,        // Wins needed after a lost title match before challenging again.
    reputation:3       // What a school gains when its fighter wins a title match.
  };
  const GRAND='grand',CLASSES=Object.keys(E.CLASSES),KEYS=[GRAND,...CLASSES];
  const name=k=>k===GRAND?'Imperial Grand Championship':E.CLASSES[k].name+' Championship';
  const champion=k=>k===GRAND?'Imperial Grand Champion':E.CLASSES[k].name+' Champion';
  const start=()=>Object.fromEntries(KEYS.map(k=>[k,{holder:null,since:null,defenses:0,bout:null,shot:null,refused:false,reigns:[]}]));
  const isOwn=(s,id)=>s.fighters[id]?.status==='active'&&s.fighters[id].schoolId===s.school.id;
  const ownBout=(s,b)=>isOwn(s,b.a)||isOwn(s,b.b);

  /* ---- Dates ---- */
  const dates=k=>k===GRAND?[RULES.grandWeek]:[RULES.first,RULES.second].map(w=>w+CLASSES.indexOf(k));
  // The next regular date that can still be announced in time.
  function nextDate(s,k){for(let w=s.week+RULES.notice;;w++)if(dates(k).includes(P.weekOfYear(w)))return w;}
  // Class titles travel between the grand arenas; the grand title is always fought in the capital.
  function place(s,k,week){
    const region=k===GRAND?'Aurelia':D.REGIONS[P.mod(CLASSES.indexOf(k)+P.yearOf(week)+(P.weekOfYear(week)>12?2:0),D.REGIONS.length)].id;
    const {venue,town}=Ring.arenas(s,region).find(a=>a.circuit===(k===GRAND?3:2));
    return {circuit:k===GRAND?'crown':'title',region,venue,town,host:null};
  }

  /* ---- Challengers ---- */
  const held=(s,id)=>KEYS.filter(k=>s.titles[k].holder===id);
  const inBout=(s,id,except)=>KEYS.some(k=>k!==except&&s.titles[k].bout&&[s.titles[k].bout.a,s.titles[k].bout.b].includes(id));
  // The leading names for a title, best first, each with the reason they may not challenge yet, or ''.
  function contenders(s,k,week=s.week){
    const all=M.rankings(s),list=k===GRAND?all.filter((f,i)=>i<RULES.contenders||held(s,f.id).some(x=>x!==GRAND)):all.filter(f=>f.loadout===k).slice(0,RULES.contenders+(s.titles[k].holder?1:0));
    const {holder,shot}=s.titles[k],first=shot&&shot!==holder&&s.fighters[shot].status==='active'?s.fighters[shot]:null;
    return [...(first?[first]:[]),...list.filter(f=>f.id!==holder&&f!==first).slice(0,k===GRAND?99:RULES.contenders)].map(f=>({id:f.id,place:all.indexOf(f)+1,shot:f===first,error:
      f.retireWeek!==null&&f.retireWeek<=week?'Retires first':
      f===first?'':
      f.titleWait>0?'Needs '+f.titleWait+' more win'+(f.titleWait===1?'':'s')+' after a lost title match':
      k===GRAND?(held(s,f.id).length||Ring.reached(f)>=3?'':'Has not reached the Colosseum'):Ring.reached(f)>=RULES.circuit?'':'Has not reached the grand arenas'}));
  }
  const ready=(s,k,week)=>contenders(s,k,week).filter(c=>!c.error&&!inBout(s,c.id,k)&&s.fighters[c.id].readyWeek<=week);
  // Who would be named for the next match as things stand, and the week it happens. Null while a match is already set.
  function nextNamed(s,k){
    const t=s.titles[k];if(t.bout)return null;
    const vacant=!t.holder,week=vacant&&k!==GRAND&&t.reigns.length?s.week+1:nextDate({week:s.week+1},k)-RULES.notice;
    return {week,ids:ready(s,k,week+RULES.notice).slice(0,vacant?2:1).map(c=>c.id)};
  }
  const both=(s,b)=>s.fighters[b.a].name+' and '+s.fighters[b.b].name;

  /* ---- Reigns ---- */
  function endReign(s,k,how){
    const t=s.titles[k];if(!t.holder)return;
    t.reigns.unshift([t.holder,s.fighters[t.holder].schoolId||s.fighters[t.holder].moves.at(-1)?.schoolId||null,t.since,s.week,t.defenses,how]);
    Object.assign(t,{holder:null,since:null,defenses:0,refused:false});
  }
  const ENDS={lost:'Lost in the arena',retired:'Retired as champion',refused:'Gave it up by not defending'};
  // Every reign of a fighter, or of a school, newest first: {key, id, school, from, to, defenses, how}. to is null for a reign still going.
  function reigns(s,test){
    return KEYS.flatMap(k=>{const t=s.titles[k];return [...(t.holder?[[t.holder,s.fighters[t.holder].schoolId,t.since,null,t.defenses,'']]:[]),...t.reigns].map(([id,school,from,to,defenses,how])=>({key:k,id,school,from,to,defenses,how}));}).filter(test).sort((a,b)=>b.from-a.from);
  }

  /* ---- Making and changing title matches ---- */
  function arrange(s,k,week){
    const t=s.titles[k],list=ready(s,k,week),pair=t.holder?[t.holder,list[0]?.id]:[list[0]?.id,list[1]?.id];
    if(!pair[0]||!pair[1]||t.holder&&(inBout(s,t.holder,k)||s.fighters[t.holder].retireWeek!==null&&s.fighters[t.holder].retireWeek<=week))return [];
    t.bout={week,a:pair[0],b:pair[1],vacant:!t.holder,answer:'',moved:0,at:place(s,k,week)};
    if(pair.includes(t.shot))t.shot=null;
    if(ownBout(s,t.bout))t.bout.answer='asked';
    return [{text:(t.bout.vacant?both(s,t.bout)+' will fight for the vacant ':s.fighters[pair[1]].name+' will challenge '+s.fighters[pair[0]].name+' for the ')+name(k)+' in week '+week+'.',ids:pair}];
  }
  // Keeps titles in step with a world where people retire, change schools and recover. Safe to repeat.
  function tidy(s){
    const lines=[];
    for(const k of KEYS){
      const t=s.titles[k],h=t.holder&&s.fighters[t.holder];
      if(h&&(h.status!=='active'||k!==GRAND&&h.loadout!==k)){endReign(s,k,'retired');t.bout=null;lines.push({text:'The '+name(k)+' is vacant: '+h.name+' '+(h.status==='active'?'now fights in another class.':'has retired as champion.'),ids:[h.id]});}
      if(t.shot&&(s.fighters[t.shot].status!=='active'||t.shot===t.holder))t.shot=null;
      const b=t.bout;if(!b)continue;
      if([b.a,b.b].some(id=>s.fighters[id].status!=='active')){t.bout=null;continue;}
      if(!ownBout(s,b))b.answer='';else if(!b.answer)b.answer='asked';
    }
    return lines;
  }
  // The start of a week: announce the matches whose date is near, and move any whose fighters are not fit.
  // elsewhere(id, week) says whether a fighter has a tournament round in a week; title matches wait for those.
  function open(s,elsewhere=()=>false){
    const lines=tidy(s);
    for(const k of KEYS){
      const t=s.titles[k],b=t.bout;
      if(b?.answer==='later'&&b.week<=s.week+RULES.notice)b.answer='asked';
      while(b&&[b.a,b.b].some(id=>elsewhere(id,b.week)))b.week++;
      if(b&&b.week<=s.week){
        const fit=Math.max(s.fighters[b.a].readyWeek,s.fighters[b.b].readyWeek);
        if(fit>s.week){
          b.moved+=fit-s.week;b.week=fit;
          if(b.moved>RULES.delay){
            const late=s.fighters[b.a].readyWeek===fit?b.a:b.b;t.bout=null;
            if(late===t.holder){endReign(s,k,'refused');lines.push({text:s.fighters[late].name+' cannot defend in time, and the '+name(k)+' is vacant.',ids:[late]});}
          }else lines.push({text:'The match for the '+name(k)+' moves to week '+b.week+' because '+(s.fighters[b.a].readyWeek===fit?s.fighters[b.a]:s.fighters[b.b]).name+' is recovering.',ids:[b.a,b.b]});
        }
      }
      // Tournament rounds come first.
      while(t.bout&&[t.bout.a,t.bout.b].some(id=>elsewhere(id,t.bout.week)))t.bout.week++;
      // A class title that has just lost its champion does not wait for the regular date.
      const early=k!==GRAND&&!t.holder&&t.reigns.length>0;
      if(!t.bout&&(early||dates(k).includes(P.weekOfYear(s.week+RULES.notice))))lines.push(...arrange(s,k,s.week+RULES.notice));
    }
    return lines;
  }
  // Title matches between rivals that are due and can be fought this week.
  const due=s=>KEYS.filter(k=>{const b=s.titles[k].bout;return b&&b.week===s.week&&!ownBout(s,b)&&[b.a,b.b].every(id=>s.fighters[id].readyWeek<=s.week);});
  // People with a title match ahead do not fight elsewhere, so they are fit for it.
  const reserved=s=>new Set(KEYS.flatMap(k=>{const b=s.titles[k].bout;return b?[b.a,b.b]:[];}));
  // One of the player's fighters says no. A challenger is replaced; a champion may put it off once, then gives the title up.
  function refuse(s,k,id){
    const t=s.titles[k],b=t.bout;if(!b||![b.a,b.b].includes(id)||!isOwn(s,id))throw Error('There is no title match to turn down.');
    const f=s.fighters[id];
    if(id===t.holder&&!t.refused){
      t.refused=true;b.week+=RULES.delay;b.answer='later';
      return [{text:f.name+' puts off the defense of the '+name(k)+' to week '+b.week+'. It cannot be put off again.',ids:[id]}];
    }
    t.bout=null;
    if(id===t.holder){endReign(s,k,'refused');return [{text:f.name+' gives up the '+name(k)+' rather than defend it.',ids:[id]}];}
    // Stand aside until the next win, so the offer passes to somebody else.
    f.titleWait=Math.max(1,f.titleWait);
    return [{text:f.name+' turns down a match for the '+name(k)+'.',ids:[id]},...arrange(s,k,Math.max(b.week,s.week+1))];
  }
  // Who would be turning a match down: your challenger, or else your champion.
  const refuser=(s,k)=>{const b=s.titles[k].bout;return isOwn(s,b.b)?b.b:b.a;};
  // What that would mean, in words.
  const refusal=(s,k)=>{const t=s.titles[k];return refuser(s,k)===t.holder?t.refused?'The title is given up.':'The match moves back '+RULES.delay+' weeks. This can be done once.':'The next challenger takes the place. Your fighter needs another win before a new chance.';};
  // After a title match. winner is 'a', 'b' or null for a draw. Returns {lines, champion, changed}.
  function decide(s,k,winner){
    const t=s.titles[k],b=t.bout,win=winner&&b[winner],lose=winner&&b[winner==='a'?'b':'a'],lines=[];let changed=false;
    t.bout=null;t.refused=false;
    if(t.holder&&(!winner||win===t.holder)){t.defenses++;const x=s.fighters[t.holder];if(winner)M.honour(s,x,'defense',k===GRAND);lines.push({text:x.name+(winner?' defends the ':' keeps the ')+name(k)+(winner?' against ':' after a draw with ')+s.fighters[t.holder===b.a?b.b:b.a].name+'.',ids:[b.a,b.b]});}
    else if(winner){
      const old=t.holder&&s.fighters[t.holder];endReign(s,k,'lost');
      Object.assign(t,{holder:win,since:s.week,defenses:0});changed=true;M.honour(s,s.fighters[win],'title',k===GRAND);
      lines.push({text:s.fighters[win].name+' is the new '+champion(k)+(old?', beating '+old.name:'')+'.',ids:[b.a,b.b]});
    }else lines.push({text:both(s,b)+' draw, and the '+name(k)+' stays vacant.',ids:[b.a,b.b]});
    for(const id of winner?[lose]:[b.a,b.b].filter(id=>id!==t.holder))s.fighters[id].titleWait=RULES.winsBack;
    if(winner){const h=s.fighters[win].schoolId===s.school.id?s.school:s.schools[s.fighters[win].schoolId];if(h)h.reputation=P.clamp(h.reputation+RULES.reputation,0,100);}
    return {lines,champion:t.holder,changed};
  }
  const asked=s=>KEYS.filter(k=>s.titles[k].bout?.answer==='asked');
  return {RULES,GRAND,KEYS,ENDS,name,champion,start,dates,nextDate,nextNamed,place,contenders,held,reigns,arrange,tidy,open,due,reserved,refuse,refuser,refusal,decide,asked,isOwn,ownBout};
});
