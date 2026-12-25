/* How the great are remembered. Two things, and neither touches a fight:
   - The courtyard: statues of fighters who ended their career in the player's school and earned one; see earned. The
     player decides who and pays from the treasury. There is no other limit: the courtyard grows with them. Gold is for
     Grand Champions.
   - The Hall of Fame: at the end of a year every school drops a white or a black stone for up to three retired
     fighters of the whole world. Three in four must be white.
   A fighter of the player's who earned a statue may have one last match first, which can win over a few schools.
   How schools vote follows from the career and from where it was spent, without randomness, so a world without a hall
   (an older career, or a new one with its past) gets the names its past deserves; see settle.
   s.fame: names [[id, year, white stones, stones]], tries {id: votes lost so far}, statues
   [{id, stone, pose, words, year}], last {id: [foe id, result, method,
   round, year, tickets]}, ballot (from the last week of a year until the next begins: {year, ids, bonus, mine, white}). */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./titles.js'),require('./tournaments.js'),require('./history.js'));
  else root.Fame=factory(root.Arena,root.People,root.Economy,root.Titles,root.Tournaments,root.History);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,B,T,H){
  'use strict';
  const RULES={
    share:.75,          // White stones it takes, as a part of all schools.
    names:3,tries:3,    // Names in one vote, and how often one fighter can be named...
    years:3,            // ...in the years after leaving the arena.
    worthy:60,own:45,   // Honour points it takes to be named; less for the one name the player's school may put forward.
    strict:[56,118],    // Honour points that convince the mildest and the strictest school; see History.legends.
    home:15,            // How much less they ask of somebody who fought for them.
    wins:60,            // Wins that earn a statue and a last match, for somebody who never won a title or a tournament.
                        // Fewer than half of the player's fighters get there; most end with 50 to 60.
    fame:2,             // Reputation for the player's school when one of its own gets in.
    cheer:5             // Popularity for a young fighter who takes part in a last match.
  };
  // Price in dn from the treasury, and how much the first one of a year lifts the supporters.
  const STONES={marble:{name:'Marble',cost:400,fans:3},bronze:{name:'Bronze',cost:900,fans:5},gold:{name:'Gold',cost:2500,fans:8}};
  const POSES={guard:'On guard',win:'Weapon raised',palm:'With the palm',idle:'At rest'};
  // White stones a last match can add: [won, not won].
  const SWAY={rival:[3,0],champion:[5,1],heir:[1,0]};
  const everyone=s=>Object.values(s.fighters),year=s=>P.yearOf(s.week);
  const start=()=>({names:[],tries:{},statues:[],last:{},ballot:null});
  const end=f=>f.status==='retired'?f.moves[f.moves.length-1]:null,left=f=>P.yearOf(end(f).week);
  const lastHome=f=>end(f)?.schoolId||null; // Null for those who ended without a school.
  const seed=text=>{let n=7;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);return (n^n>>>15)>>>0;};

  /* ---- The Hall of Fame ---- */
  const inHall=(s,id)=>s.fame.names.find(n=>n[0]===id)||null;
  const needed=s=>Math.ceil(H.homes(s).length*RULES.share);
  // Up to three names for a year. known is History.legends(s).
  function named(s,y,known){
    const able=known.filter(x=>x.f.status==='retired'&&left(x.f)<=y&&left(x.f)>y-RULES.years&&!inHall(s,x.f.id)&&(s.fame.tries[x.f.id]||0)<RULES.tries);
    const list=able.filter(x=>x.points>=RULES.worthy).slice(0,RULES.names),mine=able.find(x=>lastHome(x.f)===s.school.id&&x.points>=RULES.own);
    if(mine&&!list.includes(mine)){if(list.length===RULES.names)list.pop();list.push(mine);}
    return list;
  }
  /* Every school asks for a different amount, and for another one with every fighter. Returns the ids of those who drop
     white. own: the player's stone, or undefined to let their school judge like the others. */
  function stones(s,x,bonus=0,own){
    const homes=H.homes(s),[low,high]=RULES.strict,order=homes.map(h=>[h,seed(h.id+x.f.id)]).sort((a,b)=>a[1]-b[1]).map(([h],i)=>({h,ask:low+(high-low)*i/(homes.length-1)-(x.f.moves.some(m=>m.type==='joined'&&m.schoolId===h.id)?RULES.home:0)}));
    const others=order.filter(o=>o.h!==s.school||own===undefined).sort((a,b)=>a.ask-b.ask),n=others.filter(o=>o.ask<=x.points).length;
    return [...others.slice(0,n+bonus).map(o=>o.h.id),...(own?[s.school.id]:[])];
  }
  function decide(s,y,x,white){
    if(white.length>=needed(s)){s.fame.names.push([x.f.id,y,white.length,H.homes(s).length]);delete s.fame.tries[x.f.id];return true;}
    s.fame.tries[x.f.id]=(s.fame.tries[x.f.id]||0)+1;return false;
  }
  const forget=(s,y)=>{for(const id of Object.keys(s.fame.tries))if(left(s.fighters[id])<=y-RULES.years+1||s.fame.tries[id]>=RULES.tries)delete s.fame.tries[id];};
  // The votes of every year already in the records.
  function settle(s){
    if(s.fame)return;
    s.fame=start();const known=H.legends(s);
    for(const {year:y} of s.years||[]){for(const x of named(s,y,known))decide(s,y,x,stones(s,x));forget(s,y);}
  }
  // As a year ends, once those who announced it have retired.
  function nominate(s){
    if(!s.fame)return;
    const y=year(s),list=named(s,y,H.legends(s));
    s.fame.ballot=list.length?{year:y,ids:list.map(x=>x.f.id),bonus:{},mine:Object.fromEntries(list.map(x=>[x.f.id,lastHome(x.f)===s.school.id||x.points>=(RULES.strict[0]+RULES.strict[1])/2])),white:null}:null;
  }
  // Counts the stones. mine: {id: true for white} for the player's own, where it differs from what is there.
  function vote(s,mine={}){
    const b=s.fame?.ballot;if(!b||b.white)throw Error('There is nothing to vote on.');
    for(const id of b.ids)if(typeof mine[id]==='boolean')b.mine[id]=mine[id];
    const known=H.legends(s);b.white={};
    for(const id of b.ids){
      const x=known.find(k=>k.f.id===id),white=stones(s,x,b.bonus[id]||0,b.mine[id]);b.white[id]=white;
      if(decide(s,b.year,x,white)&&lastHome(x.f)===s.school.id)s.school.reputation=P.clamp(s.school.reputation+RULES.fame,0,100);
    }
    return b;
  }
  // The new year: a vote nobody cast is counted as it lies. Returns the news as {text, ids, own}.
  function close(s){
    const b=s.fame?.ballot;if(!b)return [];
    if(!b.white)vote(s);
    s.fame.ballot=null;forget(s,b.year);
    return b.ids.filter(id=>inHall(s,id)).map(id=>({text:s.fighters[id].name+' enters the Hall of Fame, with '+b.white[id].length+' of '+H.homes(s).length+' white stones.',ids:[id],own:lastHome(s.fighters[id])===s.school.id}));
  }

  // Whether a career is one to remember: a champion, the winner of a tournament, or somebody with many wins.
  const earned=(s,f)=>f.record.win>=RULES.wins||B.reigns(s,r=>r.id===f.id).length>0||T.wins(s,x=>x.id===f.id).length>0;

  /* ---- One last match ---- */
  // Those who may have one now. A year has one, for whoever the player picks.
  function leaving(s){
    if(!s.feast||!s.fame||!s.term?.farewells)return [];
    const list=s.term.farewells.map(id=>s.fighters[id]).filter(f=>earned(s,f));
    return list.some(f=>s.fame.last[f.id])?[]:list;
  }
  // Up to three opponents: {f, why: 'rival', 'champion' or 'heir', key: the title held}.
  function foes(s,f){
    const out=[],add=(g,why,key=null)=>{if(g&&g.id!==f.id&&!out.some(x=>x.f===g))out.push({f:g,why,key});},here=g=>g.status==='active'||end(g).week===s.week;
    const met=Object.keys(f.met).map(id=>s.fighters[id]).filter(g=>here(g)&&P.meetings(f,g.id)>=2);
    add(met.sort((a,b)=>P.grudge(f,b.id)-P.grudge(f,a.id)||P.meetings(f,b.id)-P.meetings(f,a.id)||b.rating-a.rating)[0],'rival');
    for(const key of [f.loadout,B.GRAND])if(!out.some(x=>x.why==='champion'))add(s.fighters[s.titles[key].holder],'champion',key);
    add(everyone(s).filter(g=>g.status==='active'&&g.schoolId===s.school.id&&g.retireWeek===null).sort((a,b)=>(b.age<=27)-(a.age<=27)||E.overall(b)-E.overall(a))[0],'heir');
    return out;
  }
  const tickets=(f,x)=>Math.round((f.popularity+x.f.popularity)*(x.why==='champion'?2:1.4)/10)*10;
  // Fights it at once. It is an exhibition: records, rankings and rivalries stay as they are.
  function lastMatch(s,id,foeId,random){
    const f=leaving(s).find(x=>x.id===id);if(!f)throw Error('There is no last match to arrange.');
    const x=foes(s,f).find(k=>k.f.id===foeId);if(!x)throw Error('Choose one of these opponents.');
    const m=E.run(E.createMatch(P.normalize(f),P.normalize(x.f),random)),result=m.winner===null?'draw':m.winner===0?'win':'loss',money=tickets(f,x);
    M.pay(s,'crowd',money);
    if(x.why==='heir')x.f.popularity=Math.min(100,x.f.popularity+RULES.cheer);
    const b=s.fame.ballot;if(b&&!b.white&&b.ids.includes(id))b.bonus[id]=SWAY[x.why][result==='win'?0:1];
    return s.fame.last[id]=[foeId,result,m.method,m.round,year(s),money];
  }

  /* ---- The courtyard ---- */
  const standing=(s,id)=>s.fame.statues.some(x=>x.id===id);
  // Everybody who earned a statue in the player's school and has none, the greatest first.
  function candidates(s){
    const points=new Map(H.legends(s).map(x=>[x.f.id,x.points]));
    return everyone(s).filter(f=>f.status==='retired'&&lastHome(f)===s.school.id&&!standing(s,f.id)&&earned(s,f)).sort((a,b)=>(points.get(b.id)||0)-(points.get(a.id)||0)||b.record.win-a.record.win);
  }
  const grand=(s,id)=>B.reigns(s,r=>r.id===id&&r.key===B.GRAND).length>0;
  function statueError(s,id,stone){
    const f=s.fighters[id];
    if(!f||f.status!=='retired'||lastHome(f)!==s.school.id)return 'Only somebody who ended their career in your school.';
    if(standing(s,id))return 'They already have a statue.';
    if(!earned(s,f))return 'A statue takes '+RULES.wins+' wins, a championship or a tournament win.';
    if(!stone)return '';
    if(!Object.hasOwn(STONES,stone))return 'Unknown stone.';
    if(stone==='gold'&&!grand(s,id))return 'Gold is for Imperial Grand Champions.';
    return s.school.treasury<STONES[stone].cost?'The treasury cannot pay for this.':'';
  }
  // Lines to choose from for the foot of the statue. All of them are true.
  function words(s,id){
    const f=s.fighters[id],reigns=B.reigns(s,r=>r.id===id),out=[],last=s.fame.last[id],kinds=[...new Set(reigns.map(r=>r.key))],top=kinds.includes(B.GRAND)?B.GRAND:kinds[0],cups=T.wins(s,x=>x.id===id).length;
    const most=of=>everyone(s).every(g=>g===f||of(g)<=of(f)),won=f.record.win;
    if(last){const g=s.fighters[last[0]].name;out.push(last[1]==='win'?'Beat '+g+' on the last day.':last[1]==='loss'?'Fell to '+g+', and the arena stood.':'Nobody could part them from '+g+'.');}
    if(top){const n=reigns.filter(r=>r.key===top).length;out.push(B.champion(top)+(n>1?', '+n+' times.':'.'));}
    if(won)out.push(won>=20&&most(g=>g.record.win)?won+' victories. Nobody has more.':won===1?'One victory, and it counted.':won+' victories in the arena.');
    if(f.bestStreak>=8)out.push('Unbeaten '+f.bestStreak+' times in a row.');
    if(cups)out.push('Winner of '+H.plural(cups,'tournament')+'.');
    out.push('One of us.');return out;
  }
  // Puts a statue up, after the others.
  function raise(s,{id,stone,pose,line=0}){
    const error=statueError(s,id,stone);if(error)throw Error(error);
    const text=words(s,id)[line];if(!Object.hasOwn(POSES,pose)||!text)throw Error('Choose a pose and a line.');
    const first=!s.fame.statues.some(x=>x.year===year(s));
    s.fame.statues.push({id,stone,pose,words:text,year:year(s)});
    M.pay(s,'statues',-STONES[stone].cost);if(first)s.school.fans=P.clamp(s.school.fans+STONES[stone].fans,5,100);
  }

  /* ---- The records of the arena ---- */
  // Each: {name, id, n, year: when the holder left or null, chase: [id, n] of the closest still fighting}.
  function records(s){
    const count=(all,of=()=>1)=>all.reduce((m,x)=>{m[x.id]=(m[x.id]||0)+of(x);return m;},{}),reigns=B.reigns(s,()=>true),people=everyone(s);
    const titles=count(reigns),defended=count(reigns,r=>r.defenses),cups=count(T.wins(s,()=>true));
    return [['Most victories',f=>f.record.win],['Longest winning run',f=>f.bestStreak],['Most championships',f=>titles[f.id]||0],['Most title defenses',f=>defended[f.id]||0],['Most tournaments',f=>cups[f.id]||0]].map(([name,of])=>{
      const best=list=>list.reduce((a,f)=>!a||of(f)>of(a)?f:a,null),top=best(people);if(!top||!of(top))return null;
      const next=best(people.filter(f=>f.status==='active'&&f!==top));
      return {name,id:top.id,n:of(top),year:top.status==='retired'?left(top):null,chase:next&&of(next)?[next.id,of(next)]:null};
    }).filter(Boolean);
  }
  /* How far somebody went past what was expected when they joined the player: their best overall, less the most they
     had promised or already been that day. 0 for whoever never joined, or never got further. */
  const surprise=f=>f.signed?Math.max(0,f.peak-Math.max(...f.signed)):0;
  // The greatest surprise among those who fight for the player or ended their career there: {f, by}, or null.
  function greatestSurprise(s){
    const f=everyone(s).filter(f=>(f.status==='retired'?lastHome(f):f.schoolId)===s.school.id&&surprise(f)>0).reduce((a,b)=>!a||surprise(b)>surprise(a)?b:a,null);
    return f&&{f,by:surprise(f)};
  }
  // Whether a save holds a hall that can be read.
  function sound(s){
    const x=s.fame,known=id=>Object.hasOwn(s.fighters,id),list=a=>Array.isArray(a);
    return x===undefined||!!x&&typeof x==='object'&&list(x.names)&&x.names.every(n=>list(n)&&known(n[0]))&&list(x.statues)&&x.statues.every(k=>known(k?.id)&&Object.hasOwn(STONES,k.stone)&&Object.hasOwn(POSES,k.pose))&&
      !!x.tries&&Object.keys(x.tries).every(known)&&!!x.last&&Object.entries(x.last).every(([id,l])=>known(id)&&list(l)&&known(l[0]))&&(x.ballot===null||list(x.ballot?.ids)&&x.ballot.ids.every(known));
  }
  return {RULES,STONES,POSES,SWAY,start,settle,sound,inHall,needed,nominate,vote,close,leaving,foes,tickets,lastMatch,earned,candidates,statueError,words,raise,records,surprise,greatestSurprise,lastHome,left};
});
