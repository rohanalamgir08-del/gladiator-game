/* What can be said about how somebody fights, and how two people would suit each other. Three kinds of things, kept apart:
   how they fight (seen in matches, as far as anybody has watched them), what their record says (real results), and what the
   scouts make of a pairing, which is blurred by how little they know. Never a chance in numbers.
   Reads a save and the engine, changes nothing. The HTML has no buttons of its own. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./circuits.js'),require('./manner.js'));
  else root.Scouting=factory(root.Arena,root.People,root.Circuits,root.Manner);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Ring,Manner){
  'use strict';
  const S=E.Styles,esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const first=f=>f.name.split(' ')[0],clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),top=list=>list.indexOf(Math.max(...list));
  const COUNT=['none','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'],word=n=>COUNT[n]||String(n);
  const MANY={bulwark:'Murmillos',vanguard:'Retiarii',thraex:'Thraeces',secutor:'Secutores',dimachaerus:'Dimachaeri',hoplomachus:'Hoplomachi'};
  const WHERE=['from far away','at middle distance','up close'],TYPES={cut:'cuts',thrust:'thrusts',smash:'smashes',control:'takedowns'};
  const isOwn=(s,f)=>f.schoolId===s.school.id&&f.status==='active';

  /* ---- How much is known ----
     Matches somebody could have watched, from 0 to 12. A big arena has more eyes than the Pits, and your own fighters
     remember whom they met. Your own you know. */
  const KNOWN=[[8,'High',.03],[4,'Medium',.1],[0,'Low',.2]],MOST=12;
  function known(s,f){
    if(isOwn(s,f))return MOST;
    let met=0;for(const id in f.met)if(s.fighters[id]?.schoolId===s.school.id)met+=P.meetings(f,id);
    return Math.min(MOST,Math.floor(Math.min(P.bouts(f),20)*(.12+.1*Math.max(0,Ring.reached(f))))+met*3+(f.scouted?3:0));
  }
  const confidence=n=>KNOWN.find(([least])=>n>=least);

  /* ---- What they do in a match ----
     Fights them against people they have met, or could have, and counts. The same person gives the same answer until something about
     them changes. */
  const seenBefore=new Map();
  function watched(s,f,n){
    const is=E.prepared(f),key=f.id+':'+n,old=seenBefore.get(key);if(old?.is===is)return old.out;
    const people=Object.values(s.fighters),foes=Object.keys(f.met||{}).map(id=>s.fighters[id]).filter(Boolean).sort((a,b)=>S.hash(f.id+a.id)-S.hash(f.id+b.id)).slice(0,n);
    if(foes.length<n)foes.push(...people.filter(o=>o.id!==f.id&&!foes.includes(o)&&o.status==='active'&&Math.abs(E.overall(o)-E.overall(f))<=8).sort((a,b)=>S.hash(f.id+a.id)-S.hash(f.id+b.id)).slice(0,n-foes.length));
    const out={n:foes.length,leads:0,met:0,at:[0,0,0],answers:[0,0,0,0],uses:{},heavy:0,countered:0,heavyCountered:0,hurt:{}};
    foes.forEach((o,i)=>{
      const m=E.run(E.createMatch({...f,start:null},{...o,start:null},E.seeded(Math.floor(S.hash(f.id+o.id+i)*1e9))));
      for(const e of m.events){
        out.at[e.dist]++;
        for(const b of e.beats){
          const landed=b.type==='score',k=S.ANSWERS.indexOf(landed?b.answer:b.type);if(k<0)continue;
          if((landed?b.fighter:1-b.fighter)===0){out.leads++;out.uses[b.technique]=(out.uses[b.technique]||0)+1;if(b.heavy)out.heavy++;if(b.type==='counter'){out.countered++;if(b.heavy)out.heavyCountered++;}}
          else{out.met++;out.answers[k]++;if(landed){const t=S.ATTACKS[b.technique].type;out.hurt[t]=(out.hurt[t]||0)+b.amount;}}
        }
      }
    });
    if(seenBefore.size>400)seenBefore.clear();seenBefore.set(key,{is,out});return out;
  }
  const USUAL=[.21,.5,.29]; // Where matches are fought on average, so that what is said is what sets somebody apart.
  // Sentences on how somebody fights. What they do when they are losing shows only once it has happened often enough.
  function tendencies(s,f){
    const n=known(s,f),w=watched(s,f,Math.max(2,n)),own=isOwn(s,f),share=w.leads/Math.max(1,w.leads+w.met),out=[];
    if(!w.n)return out;
    // Well known: what they really are. Hardly known: what the few who were there think they saw.
    if(n>=4)out.push(...S.described(Manner.code(f)).split(/(?<=\.) /));
    else out.push(share>.55?'Starts most exchanges.':share<.45?'Lets the other come, and answers.':'Neither rushes nor waits.','Fights mostly '+WHERE[top(w.at.map((x,i)=>x/USUAL[i]))]+'.');
    if(n>=4){
      const best=Object.entries(w.uses).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([id])=>E.techniqueName(f,id));if(best.length)out.push('Favors '+best.join(' and ')+'.');
      if(w.heavy>=6&&w.heavyCountered/w.heavy>.24)out.push('Often countered when starting a heavy attack.');else if(w.leads>=15&&w.countered/w.leads>.2)out.push('Walks into counters.');
    }
    if(n>=8){
      const t=Object.entries(w.hurt).sort((a,b)=>b[1]-a[1])[0];if(t)out.push('Takes most damage from '+TYPES[t[0]]+'.');
      out.push(...(discovered(f,own)?losing(f):own?['Nobody knows yet what '+first(f)+' does in a match that goes wrong.']:[]));
    }
    return out;
  }
  // What takes over once a match gets to them; see MOMENTS in styles.js. Learned by watching it happen.
  const MOMENT={revenge:'Once shown up, wants revenge and stops hearing your orders.',rage:'Loses their head when hurt, and throws everything they have.',cold:'Gets calmer and more dangerous when hurt.',guarded:'Pulls back and guards when a match goes wrong.',settles:'Shakes off a bad spell as if nothing had happened.',plays:'Plays to the crowd when far ahead.',rushes:'Cannot stand waiting, and rushes in.',spares:'Goes easy on somebody who is badly hurt.'};
  const moment=f=>MOMENT[S.MOMENTS[E.prepared(f).temper].key];
  // Your own show it to you. What others do gets around once they have fought often.
  const discovered=(f,own)=>!!f.ways?.seen||!own&&P.bouts(f)>=10;
  function losing(f){
    const {temper,wit}=E.prepared(f),m=S.MIND[temper],out=[moment(f)];
    const learns=wit*m.open;out.push(learns>.7?'Drops what does not work, and finds something else.':learns<.35?'Keeps trying the same thing, even when it fails.':'Changes their mind slowly in a match.');
    return out;
  }

  /* ---- What the record says ---- Real results only, and only when there are enough to mention. */
  function record(s,f){
    const by={},ways={wait:[0,0],press:[0,0]},out=[],lost=P.endings(f,'loss'),all=lost.reduce((a,n)=>a+n,0);
    for(const [id,[w,l]] of Object.entries(f.met||{})){
      const o=s.fighters[id];if(!o)continue;const c=by[o.loadout]??=[0,0];c[0]+=w;c[1]+=l;
      const {lead}=S.nature(o,E),k=lead>.62?'press':lead<.42?'wait':null;if(k){ways[k][0]+=w;ways[k][1]+=l;}
    }
    const usual=f.record.win/Math.max(1,f.record.win+f.record.loss),says=(n,[w,l],who)=>w+l>=n&&(w/(w+l)<Math.min(.45,usual-.12)?'Has lost '+word(l)+' of '+word(w+l)+' against '+who+'.':w/(w+l)>Math.max(.7,usual+.15)?'Has won '+word(w)+' of '+word(w+l)+' against '+who+'.':'');
    for(const [c,x] of Object.entries(by).sort((a,b)=>b[1][1]-a[1][1])){const t=says(4,x,MANY[c]);if(t)out.push(t);}
    for(const [k,who] of [['press','people who press'],['wait','people who wait']]){const t=says(5,ways[k],who);if(t)out.push(t);}
    if(all>=4){const ko=lost[P.ENDS.indexOf('knockout')],stop=all-lost[P.ENDS.indexOf('decision')];if(ko/all>=.5)out.push('Was knocked out in '+word(ko)+' of '+word(all)+' losses.');else if(stop/all<=.3)out.push('Hard to stop: most losses went to the last bell.');}
    return out.slice(0,4);
  }

  /* ---- Two people ---- */
  const chance=x=>1/(1+Math.exp(-x));
  // The matchup as the scouts see it, in points of overall for a: the less they know, the closer to what overall alone says.
  function suits(s,a,b){const n=Math.min(known(s,a),known(s,b));return E.suits(a,b)*(n>=8?1:n>=4?.7:.35);}
  // The three orders that could help most, each with what it changes, best first. Worked out on paper.
  const HINTS=[[{distance:'far'},'Staying far away will be important.'],[{distance:'middle'},'Middle distance is where to fight this.'],[{distance:'close'},'Getting close would help.'],[{tempo:'press'},'Pressing from the start would help.'],[{tempo:'wait'},'Patience will pay.']];
  function hints(a,b){const base=E.lean(a,b);return HINTS.map(([plan,text])=>({plan,text,by:E.lean(a,b,plan)-base})).sort((x,y)=>y.by-x.by);}
  // A few sentences for the player about a, one of theirs, against b.
  function matchup(s,a,b){
    const n=Math.min(known(s,a),known(s,b)),[,,blur]=confidence(n),style=suits(s,a,b),p=clamp(chance(E.lean(a,b)-(E.suits(a,b)-style)*.123)+(S.hash(a.id+b.id)-.5)*2*blur,.02,.98),A=first(a),B=first(b),gap=E.overall(b)-E.overall(a),out=[];
    out.push(p>.62?(gap>=2?A+' could cause '+B+' considerable trouble.':A+' should have the better of it.'):p>.45?(gap>=4?B+' is the better fighter, but does not like people who fight like '+A+'.':'This could go either way.'):p>.3?B+' should have the better of it, but '+A+' has a way in.':p>.14?'A hard match for '+A+'. It would take a very good day.':'The scouts see no way through for '+A+'.');
    if(n>=4){
      const [x,y]=[E.prepared(a),E.prepared(b)],mine=S.leading(x,y,x.near)[2],theirs=S.leading(y,x,y.near)[2];
      if(theirs<.3&&mine-theirs>.06)out.push(B+' finds it hard to land anything on somebody who fights like this.');else if(mine-theirs>.12)out.push(A+' has the moves for this guard.');else if(theirs-mine>.12)out.push(B+' would find openings all day.');else if(mine<.3)out.push(A+' will find it hard to get through.');
      const [best]=hints(a,b);out.push(best.by>.14?best.text:A+' does best by fighting naturally.');
    }
    return out;
  }

  /* ---- Orders ----
     Speaks up when an order goes against what somebody is good at. It looks only at your own fighter, so it gives nothing away. */
  function concerns(f,plan){
    const is=E.prepared(f),out=[],n=first(f),own=Math.round(is.near),to=S.NEAR[plan.distance],liked=[...is.moves].sort((a,b)=>b.like-a.like);
    if(to!==undefined&&Math.abs(to-is.near)>.75&&S.useful(is,to)<S.useful(is,own)-.15){const lost=liked.filter(m=>m.at[to]<.5&&m.at[own]>=.7).slice(0,2).map(m=>m.name);out.push(n+' prefers to fight '+WHERE[own]+'.'+(lost.length?' This leaves little use for '+lost.join(' and ')+'.':''));}
    if(plan.tempo==='press'&&is.lead<.35)out.push(n+' is at their best waiting for a mistake. Attacking more gives that away.');
    if(plan.tempo==='wait'&&is.lead>.7)out.push(n+' likes to set the pace. Waiting does not come naturally.');
    if(plan.aim!=='own'){const l=is.moves.filter(m=>m.type===plan.aim),best=Math.max(...is.moves.map(m=>m.level));if(!l.length)out.push(n+' knows no '+TYPES[plan.aim]+' at all.');else if(Math.max(...l.map(m=>m.level))<best-1)out.push(n+' has barely practiced '+TYPES[plan.aim]+'.');}
    return out;
  }
  // What the corner has seen in the round that just ended, from the player's side: one or two things worth knowing, or none.
  function corner(m){
    const [a,b]=m.sides,A=first(a.fighter),B=first(b.fighter),mine=[0,0,0,0],theirs=[0,0,0,0],at=[0,0,0],out=[];let hits=0,taken=0;
    for(const e of m.events)if(e.round===m.round){at[e.dist]++;for(const x of e.beats){const landed=x.type==='score',k=S.ANSWERS.indexOf(landed?x.answer:x.type);if(k<0)continue;const own=(landed?x.fighter:1-x.fighter)===0;if(landed)own?hits++:taken++;else(own?mine:theirs)[k]++;}}
    const n=mine.reduce((x,y)=>x+y,0),k=top(mine),where=top(at);
    if(n>=3&&mine[k]*2>=n)out.push(B+[' blocks most of it.',' keeps stepping away.',' takes it on the armor.',' is waiting to counter.'][k]+(k===3?' Letting them come may help.':''));else if(hits>=3&&hits>n)out.push(B+' has no answer to '+A+'.');
    if(Math.abs(where-b.f.near)<.6&&Math.abs(where-a.f.near)>.8)out.push('It is being fought '+WHERE[where]+', where '+B+' wants it.');
    else if(taken>=4)out.push(A+' is letting too much through.');
    if(a.shown==='revenge'&&a.shame>0)out.push(A+' is out for revenge, and will not hear an order for now.');
    else if(a.shown==='rage')out.push(A+' has lost their head.');
    if(b.shown==='rage')out.push(B+' has lost their head. Heavy blows are coming, and openings with them.');
    return out;
  }

  /* ---- HTML ---- */
  const list=(title,lines)=>lines.length?'<h4>'+title+'</h4><ul class="scout-says">'+lines.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'';
  // The report on somebody. against: one of the player's own, to end with how they would suit each other.
  function report(s,f,against=null){
    const n=known(s,f),[,name]=confidence(n),own=isOwn(s,f);
    return '<div class="scouting">'+(against?'<p class="style-name"><strong>'+E.Styles.title(Manner.code(against))+'</strong> <span>against</span> <strong>'+E.Styles.title(Manner.code(f)).toLowerCase()+'</strong></p>':'')+list('How they fight',tendencies(s,f))+list('What their record says',record(s,f))+(against?'<h4>'+esc(first(against))+' against '+esc(first(f))+'</h4><p>'+matchup(s,against,f).map(esc).join(' ')+'</p>':'')+(own?'':'<p class="muted">Scouting confidence: '+name+(name==='Low'?'. Few people have watched them.':'')+'</p>')+'</div>';
  }
  return {moment,discovered,known,confidence,watched,tendencies,losing,record,suits,hints,matchup,concerns,corner,report,WHERE,TYPES};
});
