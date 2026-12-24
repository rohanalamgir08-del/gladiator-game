/* Vows: the one thing a fighter has sworn to do before the end of a career. Everybody swears one once they have fought
   a few matches, rivals too, out of what has happened to them so far. It changes what matches, offers and contracts mean
   to them, and never touches a fight. What it does to morale, supporters and wages is in dilemmas.js, world.js and career.js.
   fighter.vow is null or {kind, week, id, n, home, how, end, asked, backed}: id is the person it is about, n a number to
   pass, home the school it was sworn in, how 'kept', 'broken' or 'open' once it is over, in week end. asked: the player has
   heard it; backed: the player had it read to the crowd.
   Works on a save; uses no randomness and no browser. All numbers are first guesses. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./circuits.js'),require('./titles.js'),require('./tournaments.js'));
  else root.Vow=factory(root.Arena,root.People,root.Temper,root.Circuits,root.Titles,root.Tournaments);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,Ring,Belt,Tour){
  'use strict';
  const RULES={
    matches:[6,18],      // Matches before somebody swears: between these, by who they are.
    taken:.35,           // How much less a vow suits somebody for each teammate who has sworn the same kind.
    active:6,            // Matches a year that those with a number to reach expect.
    stronger:8,          // How much stronger an opponent is too much for somebody who will not be stopped.
    pay:.85,             // The wage with the vow written into the contract.
    grateful:.9,         // The wage, ever after, in the school where a vow was kept.
    kept:20,fame:10,cheer:4,cheerBacked:12, // Keeping it: morale, popularity and supporters.
    backed:6,            // Morale when you have it read to the crowd.
    hurt:-10,            // Morale when you get in its way.
    hurtWritten:-18,booed:-6, // The same with the vow written into the contract, and what supporters make of that.
    left:-6,leftFans:-8, // Letting somebody go who swore never to leave: morale of each of the others, and supporters.
    again:8              // Weeks before the same two will meet again on request.
  };
  const NUMBERS={50:'Fifty',75:'Seventy-five',100:'A hundred',150:'A hundred and fifty',200:'Two hundred'};
  const ARMS={bulwark:'shield',vanguard:'trident',thraex:'curved sword',secutor:'helmet',dimachaerus:'two swords',hoplomachus:'spear'};
  const ELDER={child:'parent',grandchild:'grandparent',sibling:'sibling'};
  const earlyLosses=f=>P.endings(f,'loss').slice(0,-1).reduce((a,n)=>a+n,0);
  const beaten=(f,id)=>f.met[id]?.[0]||0;
  const crowns=(s,f)=>Tour.wins(s,x=>x.id===f.id).length;
  const matchesIn=(f,year,test=()=>true)=>f.recent.filter(r=>P.yearOf(r[0])===year&&test(r)).length;
  // The one who has hurt them most and could still be met.
  function foe(s,f){
    let best=null,most=0;
    for(const [id,[w,l]] of Object.entries(f.met)){
      const g=s.fighters[id];if(!g||l<1||l<=w||g.status!=='active'||g.retireWeek!==null||g.schoolId&&g.schoolId===f.schoolId||E.overall(g)<E.overall(f)-3)continue;
      const score=l-w+P.grudge(f,id)+E.overall(g)/200;if(score>most){most=score;best=g;}
    }
    return best&&{id:best.id,n:beaten(f,best.id),score:most};
  }
  /* find(s,f): what somebody would swear and how much it suits them, as {weight, id, n}, or null. says: the vow in their
     words. short: in ours, after "has sworn to". near: how far they are. risk: what the player should not do; done and
     lost: whether it is kept, or can no longer be. end: what retiring means for it. tempers it suits. */
  // One of three ways to say it, always the same one for the same person.
  const oneOf=(...ways)=>(s,f)=>ways[Math.floor(number(f.id+'words')*ways.length)];
  const KINDS={
    foe:{
      tempers:['fiery','proud'],
      find:(s,f)=>{const x=foe(s,f);return x&&{weight:1+x.score,id:x.id,n:x.n};},
      says:(s,f,v)=>'I will beat '+s.fighters[v.id].name+' before I put down the '+ARMS[f.loadout]+'.',
      short:(s,f,v)=>'beat '+s.fighters[v.id].name,
      near:(s,f,v)=>{const [w,l,d]=f.met[v.id]||[0,0,0];return w+l+d?'Their meetings so far: '+w+' won, '+l+' lost'+(d?', '+d+' drawn':'')+'.':'They have not met yet.';},
      risk:(s,f,v)=>'a year goes by without a match against '+s.fighters[v.id].name,
      done:(s,f,v)=>beaten(f,v.id)>v.n,lost:(s,f,v)=>s.fighters[v.id].status!=='active',
      idle:(s,f,v,year)=>!matchesIn(f,year,r=>r[1]===v.id)
    },
    home:{
      tempers:['gentle','humble'],
      find(s,f){
        const joined=f.moves.filter(m=>m.type==='joined').pop();if(!f.schoolId||f.hiddenTraits.includes('restless')||!joined)return null;
        const loyal=f.hiddenTraits.includes('loyal');return loyal||s.week-joined.week>=P.YEAR_WEEKS*2?{weight:loyal?6:1.2}:null;
      },
      says:oneOf('One school, to the last match. I leave through this gate, or not at all.','This is my home. I will retire here, or fall here.','Others may shout their prices. I stay until my last match.'),
      short:()=>'finish their career in the school they swore it in',
      near:(s,f)=>'Never listens to an offer from another school.',
      risk:()=>'you let them go',
      done:()=>false,lost:()=>false,broken:(s,f,v)=>f.schoolId!==v.home,end:'kept'
    },
    title:{
      tempers:['proud','boastful'],
      find:(s,f)=>E.overall(f)>=66&&Ring.reached(f)>=1&&!Belt.reigns(s,x=>x.id===f.id).length?{weight:2}:null,
      says:(s,f)=>oneOf('They will call me '+Belt.champion(f.loadout)+' before I am done.','One day the whole arena rises for the '+Belt.champion(f.loadout)+'. For me.','I will not retire before I have been '+Belt.champion(f.loadout)+'.')(s,f),
      short:(s,f)=>'become '+Belt.champion(f.loadout),
      near:(s,f)=>{const h=s.titles[f.loadout].holder;return h?'The champion today is '+s.fighters[h].name+'.':'The title is vacant today.';},
      risk:()=>'you turn down a title match for them',
      done:(s,f)=>s.titles[f.loadout].holder===f.id,lost:()=>false
    },
    crown:{
      tempers:['boastful','eager'],
      find:(s,f)=>E.overall(f)>=66&&Ring.reached(f)>=1?{weight:1.6,n:crowns(s,f)}:null,
      says:oneOf('One day I will win a tournament and wear the laurel home.','A whole field of fighters, and I will be the last one standing.','I will hold up a tournament prize where my family can see it.'),
      short:()=>'win a tournament',
      near:(s,f,v)=>v.n?'They have won '+v.n+' before. They want one more.':'They have not won one yet.',
      risk:()=>'you withdraw them from a tournament',
      done:(s,f,v)=>crowns(s,f)>v.n,lost:()=>false
    },
    wins:{
      tempers:['eager','dry'],
      find:(s,f)=>{const n=Object.keys(NUMBERS).map(Number).find(n=>n>=f.record.win+15);return n?{weight:.9,n}:null;},
      says:(s,f,v)=>oneOf(NUMBERS[v.n]+' wins. Then ask me if I am tired.','I will cut a notch for every win, until there are '+NUMBERS[v.n].toLowerCase()+'.',NUMBERS[v.n]+' wins, and not one fewer. Then I will rest.')(s,f),
      short:(s,f,v)=>'win '+v.n+' matches',
      near:(s,f,v)=>f.record.win+' of '+v.n+' wins.',bar:(s,f,v)=>f.record.win/v.n,
      risk:()=>'they get fewer than '+RULES.active+' matches in a year',
      done:(s,f,v)=>f.record.win>=v.n,lost:()=>false,idle:(s,f,v,year)=>matchesIn(f,year)<RULES.active
    },
    imperial:{
      tempers:['eager','wary'],
      find:(s,f)=>Ring.reached(f)<3&&f.age<=30?{weight:2}:null,
      says:oneOf('I will fight in the Imperial Arena, with the whole empire watching.','I have seen the Imperial Arena once, from the last row. I will see it from the sand.','Small rings now. The Imperial Arena before I am old.'),
      short:()=>'reach the Imperial circuit',
      near:(s,f)=>'On the '+Ring.LEVELS[Ring.reached(f)].name+' circuit now.',bar:(s,f)=>Ring.reached(f)/3,
      risk:()=>'they get fewer than '+RULES.active+' matches in a year',
      done:(s,f)=>Ring.reached(f)>=3,lost:()=>false,idle:(s,f,v,year)=>matchesIn(f,year)<RULES.active
    },
    unbowed:{
      tempers:['wary','dry'],
      find:(s,f)=>P.bouts(f)>=10&&P.endsKnown(f)&&!earlyLosses(f)?{weight:3}:null,
      says:oneOf('Nobody has ever stopped me before the last bell. Nobody will.','I may lose. I will never be carried out.','Whoever fights me fights to the last bell. Always.'),
      short:()=>'never be stopped before the last bell',
      near:(s,f)=>'Still on their feet after '+P.bouts(f)+' matches.',
      risk:()=>'you book somebody '+RULES.stronger+' or more overall stronger',
      done:()=>false,lost:()=>false,broken:(s,f)=>earlyLosses(f)>0,end:'kept'
    },
    kin:{
      tempers:['humble','proud'],
      find:(s,f)=>{const g=f.kin&&s.fighters[f.kin.id];return g&&g.status!=='active'&&g.record.win>f.record.win+8?{weight:9,id:g.id,n:g.record.win}:null;},
      says:(s,f,v)=>s.fighters[v.id].name+' won '+v.n+' matches. I will win more.',
      short:(s,f,v)=>'win more than '+s.fighters[v.id].name+', their '+ELDER[f.kin.relation],
      near:(s,f,v)=>f.record.win+' of '+(v.n+1)+' wins.',bar:(s,f,v)=>f.record.win/(v.n+1),
      risk:()=>'they get fewer than '+RULES.active+' matches in a year',
      done:(s,f,v)=>f.record.win>v.n,lost:()=>false,idle:(s,f,v,year)=>matchesIn(f,year)<RULES.active
    }
  };
  // A vow that is still to be kept, or null.
  const open=f=>f.vow&&!f.vow.how?f.vow:null;
  const says=(s,f)=>KINDS[f.vow.kind].says(s,f,f.vow),short=(s,f)=>KINDS[f.vow.kind].short(s,f,f.vow);
  const near=(s,f)=>KINDS[f.vow.kind].near(s,f,f.vow),risk=(s,f)=>KINDS[f.vow.kind].risk(s,f,f.vow);
  const bar=(s,f)=>{const b=KINDS[f.vow.kind].bar;return b?P.clamp(b(s,f,f.vow),0,1):null;};
  // Always the same for the same person at the same point of a career.
  function number(text){let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return ((n^n>>>16)>>>0)/4294967296;}
  const due=f=>{const [from,to]=RULES.matches;return from+Math.floor(number(f.id+'swears')*(to-from+1));};
  function swear(s,f){
    const temper=Temper.of(f),list=[],taken={};
    if(f.schoolId)for(const x of Object.values(s.fighters))if(x.schoolId===f.schoolId&&open(x))taken[x.vow.kind]=(taken[x.vow.kind]||0)+1;
    for(const [kind,k] of Object.entries(KINDS)){const x=k.find(s,f);if(x&&!k.done(s,f,x))list.push([kind,x,x.weight*(k.tempers.includes(temper)?2:1)*RULES.taken**(taken[kind]||0)]);}
    if(!list.length)return null;
    let x=number(f.id+'vow'+P.bouts(f))*list.reduce((a,l)=>a+l[2],0);
    const [kind,{id,n}]=list.find(l=>(x-=l[2])<0)||list[list.length-1];
    return f.vow={kind,week:s.week,...(id?{id}:{}),...(n===undefined?{}:{n}),...(f.schoolId?{home:f.schoolId}:{})};
  }
  function close(s,f,how){Object.assign(f.vow,{how,end:s.week});return how;}
  /* Looks at one fighter as things stand now. Returns what has just happened to the vow: 'sworn', 'kept', 'broken',
     'lost' (it can no longer be kept, through no fault of theirs, so they may swear another) or ''. */
  function check(s,f){
    if(f.status!=='active')return '';
    if(!f.vow)return P.bouts(f)>=due(f)&&f.retireWeek===null&&swear(s,f)?'sworn':'';
    const v=open(f);if(!v)return '';
    const k=KINDS[v.kind];
    return k.done(s,f,v)?close(s,f,'kept'):k.broken?.(s,f,v)?close(s,f,'broken'):k.lost(s,f,v)?'lost':'';
  }
  // The end of a career, asked before they leave their school. Returns 'kept', 'open' or ''.
  function retire(s,f){const v=open(f);return v?close(s,f,KINDS[v.kind].end||'open'):'';}
  // Whether the year that is ending gave them no chance at it. A vow sworn during the year asks nothing of it yet.
  function idle(s,f){const v=open(f),year=P.yearOf(s.week),joined=f.moves.filter(m=>m.type==='joined').pop();return !!v&&!!KINDS[v.kind].idle?.(s,f,v,year)&&P.yearOf(v.week)<year&&(!joined||P.yearOf(joined.week)<year);}
  // Active fighters who have sworn to beat this one.
  const hunters=(s,f)=>Object.values(s.fighters).filter(x=>x.status==='active'&&x.vow?.kind==='foe'&&!x.vow.how&&x.vow.id===f.id);
  // What a wage is multiplied by for the player: written: with the vow in the contract.
  const wage=(s,f,written)=>(written&&open(f)?RULES.pay:1)*(f.vow?.how==='kept'&&f.vow.home===s.school.id?RULES.grateful:1);
  return {RULES,KINDS,open,says,short,near,risk,bar,check,retire,idle,hunters,wage};
});
