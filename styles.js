/* What happens between two fighters in one exchange. Styles make fights: nobody has a weakness written down
   anywhere. Each exchange settles four things, and what somebody is good or bad at follows from them:

     1. the distance     far, middle or close; both want their own
     2. who leads        and who waits for them
     3. the attack       a move that suits the distance, the plan and what has worked so far
     4. the answer       block, step away, stand firm or counter; each beats some attacks and loses to others

   engine.js decides when a round or a match is over, commentary.js words what happened, and scouting.js watches.
   Pure rules: no browser, and nothing about careers. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./temper.js'));
  else root.Styles=factory(root.Temper);
})(typeof globalThis!=='undefined'?globalThis:this,function(Temper){
  'use strict';
  // Chances are worked out as logits: 0 is even, 1 about 73%, -1 about 27%.
  const T={
    // How often an attack lands.
    hit:-1.5,                 // before anything else counts
    answer:[-.2,-.4,-.5,.95], // against each answer: a counter is a gamble
    ability:.045,cap:35,      // for a point of attack over answer, levelling off at cap
    suits:6.4,                // for how well the move suits the answer
    reach:2.2,                // for being at the wrong distance
    turn:.55,                 // for having the upper hand
    middle:-.5,limit:1.8,     // no attack is ever sure to land or to fail: chances level off here
    open:.8,tired:1.3,form:3.5,signature:.32,
    known:.8,                 // for having read a habit, of the attacker or of the defender
    // How hard it lands.
    force:.66,heavy:7,counter:11,caught:1.5,graze:.1,extra:.7,strike:.5,
    significant:12,           // from this much condition on it is a heavy blow
    // What people choose.
    nature:3.2,stubborn:2.3,spread:2.2,
    read:2.8,spot:.45,        // how much a clever fighter makes of what they see: when they attack, and when they answer
    habit:1.3,trust:1.4,learn:1,rethink:.45,
    pays:[.88,.8,.99,.52],    // the upper hand a good answer gives
    punish:.55,               // chance that a good answer leaves the leader open
    study:1.5,tells:2,ready:.3, // the book on somebody: how much surer a prepared opponent is of it, how far ahead in reading a habit, and what being ready is worth until the other knows them too
    spar:.75,                 // and what a sparring partner adds to being ready
    drill:.16,guarded:.3,stride:4,  // what a lesson in manner.js is worth: with a kind of attack, against one, and for getting the distance
    cost:1.25,technique:1.2,wade:6,sharp:1.3,center:70,
    // Slight nudges per class that keep the six level; measured, see tests/balance.js.
    offsets:{bulwark:.47,vanguard:-.53,thraex:.38,secutor:.07,dimachaerus:.03,hoplomachus:-.43}
  };
  const ANSWERS=['block','step','firm','counter'],DISTANCES=['far','middle','close'];
  /* What an attack is like.
     at     how well it works from far away, at middle distance and close
     beats  how well it gets through each answer: block, step, firm, counter */
  const kind=(type,at,weight,around,wide,point,safe)=>({type,at,weight,safe,beats:[Math.max(weight,around),wide,Math.max(point,weight*.85),safe]});
  const ATTACKS={
    // weight: how heavy. around: gets past a shield. wide: reaches whoever steps away. point: goes through armor. safe: leaves little open.
    thrust:kind('thrust',[0,1,.8],.15,.3,.3,.75,.8),slash:kind('cut',[0,1,.85],.45,.3,.75,.45,.65),bash:kind('smash',[0,.4,1],.85,0,.2,.4,.5),
    lunge:kind('thrust',[.8,1,.2],.4,.2,.8,.9,.15),overhead:kind('smash',[0,1,.6],.95,.1,.3,.75,.25),feint:kind('thrust',[0,1,.7],.1,.85,.5,.6,.65),check:kind('control',[0,.5,1],.9,0,.3,.35,.25),
    shortcut:kind('cut',[0,.9,1],.45,.5,.4,.45,.8),shove:kind('smash',[0,.3,1],.85,0,.15,.4,.6),lowcut:kind('cut',[0,1,.7],.3,.7,.4,.2,.5),cleave:kind('smash',[0,1,.7],.85,.2,.4,.6,.2),ramming:kind('control',[.3,.9,1],.8,0,.5,.35,.2),
    jab:kind('thrust',[1,.9,.1],.1,.3,.6,.6,.85),netcast:kind('control',[1,.85,.2],.15,.9,.65,.7,.5),netlash:kind('control',[.8,1,.5],.4,.8,.7,.2,.6),longthrust:kind('thrust',[1,.6,0],.4,.2,.8,.9,.2),
    harpoon:kind('thrust',[1,1,.2],.85,.15,.55,1,.35),dragdown:kind('control',[.5,1,.9],.45,.85,.4,.25,.45),falsecast:kind('thrust',[1,.9,.1],.1,.85,.65,.6,.6),
    hookcut:kind('cut',[0,1,.7],.2,.75,.4,.2,.75),backhand:kind('cut',[.2,1,.5],.35,.3,.8,.25,.5),smallshield:kind('smash',[0,.4,1],.7,0,.2,.35,.65),overtop:kind('cut',[0,1,.7],.6,.85,.45,.6,.2),
    hamstring:kind('control',[0,1,.8],.45,.75,.5,.3,.4),falseangle:kind('cut',[0,1,.6],.2,.85,.6,.35,.6),
    leftright:kind('cut',[0,1,.9],.2,.5,.5,.15,.8),crosscut:kind('cut',[0,1,.7],.5,.2,.6,.3,.5),hiltpunch:kind('smash',[0,.3,1],.7,0,.2,.5,.7),scissor:kind('cut',[0,1,.7],.85,.4,.8,.5,.25),
    spinning:kind('cut',[.2,1,.8],.55,.5,.95,.45,.4),onelies:kind('thrust',[0,1,.8],.2,.85,.5,.55,.5),
    spearthrust:kind('thrust',[1,.9,.1],.1,.2,.6,.65,.8),highthrust:kind('thrust',[.9,1,.2],.3,.6,.5,.8,.5),roundpunch:kind('smash',[0,.4,1],.8,0,.2,.4,.6),fullstretch:kind('thrust',[1,.8,0],.45,.35,.95,.85,.4),
    spearcast:kind('thrust',[1,.6,0],.8,.25,.65,.95,.25),shieldrush:kind('control',[.5,1,1],.9,0,.7,.5,.4),lowhigh:kind('thrust',[1,1,.2],.1,.85,.5,.6,.5),
    swing:kind('smash',[.1,1,.8],.7,.1,.5,.4,.1)
  };
  // A takedown is meant to bring somebody down or tie them up, more than to wound them.
  const TYPES={cut:'Cuts',thrust:'Thrusts',smash:'Smashes',control:'Takedowns'};
  // Whoever knows no heavy attack yet can still swing as hard as they can. Nobody trains it, and a real one takes its place.
  const SWING={id:'swing',name:'Wild swing',cost:11,accuracy:.01,impact:9.5,weight:8,hit:[0,0,0],exposes:true};
  /* What a class is like before anybody makes it their own: how often they lead, where they like to stand (0 far, 2 close),
     how they lean between the four answers, and which answers they are used to seeing. */
  const BASE={
    secutor:{lead:.62,near:1.7,leans:[0,-.5,.5,-.2],met:[2,1,2,1]},bulwark:{lead:.36,near:1.75,leans:[.5,-.7,.4,0],met:[3,.5,2,.5]},vanguard:{lead:.5,near:.15,leans:[-.6,.7,-.6,.2],met:[.5,3,.5,2]},
    thraex:{lead:.55,near:1.05,leans:[0,.2,-.3,.2],met:[1.5,2,1,1.5]},dimachaerus:{lead:.65,near:1.2,leans:[-.7,.3,-.2,.6],met:[.5,2,1,2.5]},hoplomachus:{lead:.42,near:.1,leans:[.3,.1,-.3,.1],met:[2.5,1.5,1,1]}
  };
  // The answer that each move which is not an attack belongs to.
  const HELPS={turn:0,trap:0,push:0,away:1,slip:1,hold:1,legs:1,soak:2,stand:2,rise:2,answer:3,perfect:3,spring:3};
  /* What a temper makes of a fight. open: how readily they change their mind. calm: how little of it they lose when hurt.
     fury: how much harder they push when behind. shame: for how many exchanges being shown up clouds them. */
  const MIND={
    proud:{open:.7,calm:.8,fury:.15,shame:4},boastful:{open:.55,calm:.8,fury:.1,shame:2},fiery:{open:.8,calm:.35,fury:.5,shame:2},eager:{open:.9,calm:.6,fury:.3,shame:0},
    wary:{open:1.3,calm:.9,fury:0,shame:0},dry:{open:1,calm:1,fury:0,shame:0},humble:{open:1.15,calm:.8,fury:0,shame:0},gentle:{open:1,calm:.7,fury:0,shame:0}
  };
  const clamp=(n,a=0,b=100)=>n<a?a:n>b?b:n,chance=x=>1/(1+Math.exp(-x));
  // Numbers from 0 to 1 that belong to a name, the same every time.
  const hash=text=>{let n=2166136261;for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return ((n^n>>>16)>>>0)/4294967296;};
  const lands=x=>chance(T.limit*Math.tanh((x-T.middle)/T.limit)+T.middle);
  const edge=d=>T.cap*Math.tanh(d/T.cap);
  // Picks one of several by what each is worth to somebody; the worse ones now and then.
  function pick(worth,rng){let best=0,top=-Infinity;for(let i=0;i<worth.length;i++){if(worth[i]<-1e8)continue;const x=worth[i]-Math.log(-Math.log(rng()+1e-12)+1e-12);if(x>top){top=x;best=i;}}return best;}

  /* ---- Who somebody is in a fight ----
     E: engine.js, for reading skills, levels and builds. Everything here follows from a fighter's numbers, moves, traits,
     what makes them themselves (their id), and how their career has changed them since (f.ways, see manner.js). */
  const NONE=[0,0,0,0,0,0,0],KINDS=['cut','thrust','smash','control'];
  function nature(f,E){
    const base=BASE[f.loadout],build=E.buildOf(f)?.style||{attack:1,demand:1,guard:1},own=k=>(hash(f.id+k)-.5)*2*T.spread,has=t=>E.has(f,t),by=f.ways?.by||NONE;
    return {
      lead:clamp(base.lead+(build.attack-1)*1.1-(build.guard-1)*.5+(has('driven')?.08:0)+(has('impulsive')?.12:0)-(has('patient')?.16:0)+own('lead')*.17+by[0]/100,.05,.98),
      near:clamp(base.near+own('near')*.4+by[1]/100,0,2),
      heavy:Math.log(build.demand)+own('heavy')*.4+(has('driven')?.25:0)+by[2]/100,
      leans:base.leans.map((n,k)=>n+own('answer'+k)*.75+by[3+k]/100)
    };
  }
  function prepare(f,E){
    const c=E.CLASSES[f.loadout],a=f.attrs,skill=k=>E.proficiency(f,k),gear=(k,other)=>c.skills.includes(k)?skill(k):other,self=nature(f,E),has=t=>E.has(f,t);
    const fx={},help=[0,0,0,0],known=[],taught=k=>(f.ways?.do?.[k]||0);
    for(const t of E.knownTechniques(f)){const l=E.level(f,t);if(t.cost)known.push(t);else{fx[t.fx]={id:t.id,v:t.at[l-1],top:l===3};if(HELPS[t.fx]!==undefined)help[HELPS[t.fx]]+=l;}}
    const shield=gear('shield',48),armor=gear('armor',c.armor?60:50),main=skill(c.skills[0]),defense=skill('defense'),footwork=skill('footwork'),control=skill('control'),awareness=skill('awareness'),conditioning=skill('conditioning');
    const born=[
      .45*defense+.25*shield+.15*a.strength+.15*a.resilience+c.block*60,
      .5*footwork+.4*a.speed+.1*awareness-c.burden*1.5+3,
      .3*armor+.4*a.resilience+.3*a.strength+c.armor*2+2,
      .35*awareness+.3*a.dexterity+.2*a.iq+.15*main
    ].map(n=>T.center+(n-T.center)*T.sharp),general=.15*(defense-70)+.12*(footwork-70)+.12*(a.speed-70);
    // Learning an answer makes it better, not more predictable: the leaning comes from the person, before technique.
    // Quick hands make counters better too, and do not make anybody gamble on them more often.
    const lean=born.map((n,k)=>self.leans[k]+(n/T.sharp-(k===3?.3*(a.dexterity-72):0))/T.nature),mean=(lean[0]+lean[1]+lean[2]+lean[3])/4,prefers=lean.map(n=>T.stubborn*Math.tanh((n-mean)/3));
    const wit=clamp((a.iq*.6+awareness*.4-42)/48,.05,1.15)*(has('adaptive')?1.1:1);
    if(!known.some(t=>t.cost>=10))known.push(SWING);
    const moves=known.map(t=>{
      const l=t===SWING?1:E.level(f,t),k=ATTACKS[t.id],heavy=t.cost>=10,top=l===3,beats=k.beats.slice();
      if(top&&t.slipBest)beats[0]=Math.min(1,beats[0]+(1-t.slipBest/(t.slip||1))*.6);
      return {id:t.id,name:t.name,type:k.type,at:k.at,beats,safe:k.safe,weight:k.weight,soft:k.type==='control'&&k.weight<.6?.9:1,level:l,heavy,feint:!!t.feint,flows:!!t.flows,
        cost:Math.max(2,(t.cost+c.burden*.7-(a.endurance-60)*.05-(conditioning-60)*.045-.6*(l-1))*T.cost),
        like:Math.log(t.weight/10)+[-.4,.35,.8][l-1]*T.habit+(heavy?-.55:0)+(f.signature?.move===t.id?.3:0),
        skill:.65*(t.skill?skill(t.skill):main)+(k.type==='thrust'?.5*a.dexterity+.04*a.speed:k.type==='cut'?.5*a.dexterity+.04*a.power:k.type==='smash'||k.weight>.6?.3*a.strength+.15*a.dexterity:.2*a.strength+.25*a.dexterity)+.12*(control-70)+.09*(a.speed-70)-9.6,
        sure:(t.accuracy-.07)*4+[0,.35,.8][l-1]+(t.feint?.2:0)+taught(k.type)*T.drill,
        impact:t.impact+(heavy?T.heavy+(has('driven')?1.5:0):0)+(t.feint&&fx.fool?fx.fool.v*T.extra:0),
        drain:(t.drain||0)+(top&&t.drainBest||0),topple:t.topple?t.topple[l-1]:0,nets:t.nets?t.nets[l-1]:0,holds:top&&!!t.nets,
        breaks:t.breaks?(top?t.breaks:0)+(fx.crush?.12:0):0,breaksBlocked:top&&!!t.breaksBlocked,pounces:top&&!!t.pounce,
        risk:t.exposes&&!top?.6:0,leaves:k.safe+(control-70)*.008};
    });
    // Nobody trusts a half-learned move as much as one that works.
    const worth=moves.map(m=>m.sure*.7+m.impact*.045-m.cost*.03),best=Math.max(...worth);
    moves.forEach((m,i)=>{m.like+=T.trust*(worth[i]-best)-(m.id==='swing'?1.5:0);});
    return {
      cls:f.loadout,temper:Temper.of(f),lead:self.lead,near:self.near,heavy:self.heavy,prefers,wit,heeds:clamp(.55+.35*wit-(has('impulsive')?.12:0),.4,.95),
      met:BASE[f.loadout].met.map(n=>n*.5+.4),moves,fx,
      answers:born.map((n,k)=>n+help[k]*T.technique+general),
      wary:Object.fromEntries(KINDS.map(k=>[k,taught('no-'+k)*T.guarded])),careful:taught('careful')*T.guarded,
      feet:taught('feet')*T.stride+.45*footwork+.3*a.speed+.25*control+((fx.hold?2:0)+(fx.away?2:0))+(BASE[f.loadout].near>1.3?T.wade:0),
      speed:a.speed,guard:(defense-70)*.004,tough:a.resilience,power:a.power*.03,
      hurts:(a.power-72)*.09+(a.strength-72)*.06+c.impact*.6+(control-72)*.03,strikes:(a.dexterity-72)*.09,hide:c.armor*.6+(a.resilience-60)*.04+(armor-60)*.015,
      breath:1.6+(a.endurance-50)*.045+(conditioning-60)*.035,rest:8+a.endurance*.14+conditioning*.06,
      tires:(has('steady')?.78:1)*(has('veteran')?.85:1),steady:has('steady'),patient:has('patient'),adaptive:has('adaptive'),veteran:has('veteran'),impulsive:has('impulsive'),
      restless:has('impulsive')||has('showman')?1.6:has('patient')?.6:1,signature:f.signature?.move||''
    };
  }

  /* ---- The fight ---- */
  const mind=f=>MIND[f.temper]||MIND.gentle;
  // How clearly somebody thinks right now, from 0 to about 1.5.
  const clear=s=>{const m=mind(s.f);return s.f.wit*m.open*(1-(1-m.calm)*.7*(1-s.condition/100))*(s.shame>0?.4:1)*s.head;};
  /* What changes during a match, on top of the side engine.js keeps (condition, stamina, plan, stats and so on).
     turn: the upper hand right now, from -1 to 1, and mood the same over a longer time.
     open: the guard is down, and the next attack is likely to land. lost: cannot lead the next exchange.
     seen: which answers the opponent has given, and felt what each move has been worth.
     knows: the answer they expect. reads: the move they expect. shift: how far they have moved from their own distance. behind: they need the last round, and know it. */
  const fresh=f=>({f,turn:0,mood:0,open:false,lost:false,snared:false,bored:0,push:0,fails:0,shame:0,shift:0,seen:f.met.slice(),count:[0,0,0,0],felt:{},met:{},knows:-1,reads:'',last:'',repeat:0,
    unanswered:0,blocked:false,waited:false,sure:false,ready:0,bleed:0,saved:false,winded:0,stood:false,behind:false,lean:0,weight:0,edge:0,head:1,shown:''});
  /* ---- The book ----
     Every match teaches the arena how somebody fights, and a big one has more eyes than the Pits. Whoever is well known meets
     opponents who come prepared; a newcomer is a riddle. Two who have met know each other best of all.
     book: matches the others could have learned from, up to 9. studied: how well f knows g before the first blow, from 0 to 1. */
  const book=f=>f.record?Math.min(20,f.record.win+f.record.loss+f.record.draw)*(.12+.1*Math.max(0,f.circuit||0)):0;
  const meetings=(f,g)=>{const m=f.met?.[g.id];return m?m[0]+m[1]+m[2]:0;};
  const studied=(f,g)=>Math.min(1,(book(g)+3*meetings(f,g))/12);
  // What s knows about the habits of d when the match begins: the answers they trust, and the attack they are known for.
  // spar: how much their sparring partner fights like d.
  function study(s,d,n,spar=0){
    n=Math.min(1,n+spar*.5);
    s.ready=n+spar*T.spar;if(!n)return;
    let all=0;for(const x of s.f.met)all+=x;const real=shares(d.f.prefers);
    s.f={...s.f,met:s.f.met.map((x,k)=>(x*(1-n)+all*real[k]*n)*(1+n*T.study))};s.seen=s.f.met.slice();
    const k=real.indexOf(Math.max(...real));s.count[k]+=n*T.tells;
    const mv=d.f.moves.find(m=>m.id===d.f.signature)||d.f.moves.reduce((a,b)=>b.like>a.like?b:a);s.met[mv.id]=n*T.tells;
  }
  /* How alike two prepared fighters are, from 0 to 1: who leads, where they stand, how heavy they strike, how they answer and what
     they attack with. Overall has no part in it. A teammate who fights like the opponent is the best preparation there is. */
  const apart=(x,y)=>x.reduce((n,v,i)=>n+Math.abs(v-y[i]),0)/2;
  function arms(f){const by=[0,0,0,0],w=shares(f.moves.map(m=>m.like+(m.heavy?f.heavy:0)));f.moves.forEach((m,i)=>{by[KINDS.indexOf(m.type)]+=w[i];});return by;}
  const alike=(f,g)=>clamp(1.375-(Math.abs(f.lead-g.lead)*.8+Math.abs(f.near-g.near)*.5+Math.abs(f.heavy-g.heavy)*.35+apart(shares(f.prefers),shares(g.prefers))+apart(arms(f),arms(g))*.9)/1.6,0,1);
  // Whoever is out for revenge hears no orders.
  const heeds=s=>s.shame>0&&s.f.temper==='proud'?0:s.f.heeds;
  const NEAR={far:0,middle:1,close:2},LEAD={press:1,wait:-1};
  // Where somebody would like to stand. Orders move them, but nobody becomes a different fighter for one.
  const wants=s=>{const own=clamp(s.f.near+s.shift,0,2),to=NEAR[s.plan?.distance];return to===undefined?own:own+clamp(to-own,-1.1,1.1)*heeds(s);};
  const towards=d=>d>.5?1:d<-.5?-1:0;
  const reaches=(mv,dist,s)=>mv.at[dist]>=.15&&s.stamina>=mv.cost*.8;
  /* One exchange of a match: m has two sides and dist, idle, round and rng. Tells what happened through say(type, fighter, more).
     Returns [false, false], with true for whoever was knocked down and did not get up. */
  function exchange(m,say){
    const {rng}=m,[a,b]=m.sides,out=[false,false],last=m.round===3;
    // 1. Distance.
    const wa=towards(wants(a)-m.dist),wb=towards(wants(b)-m.dist);
    if(wa||wb){
      let mover=-1;
      if(wa===wb)mover=rng()<.5?0:1;
      else{const legs=s=>s.f.feet+s.stamina*.12+s.turn*6-(s.snared?25:0),i=rng()<chance((legs(a)-legs(b))/7)?0:1;if((i?wb:wa)&&rng()<.8)mover=i;}
      if(mover>=0){m.dist=clamp(m.dist+(mover?wb:wa),0,2);m.sides[mover].stamina=clamp(m.sides[mover].stamina-1);say('move',mover,{to:m.dist});}
      else say('hold',wa?1:0,{at:m.dist});
    }
    // 2. Who leads.
    const will=(s,d)=>{
      s.push=mind(s.f).fury*clamp((d.condition-s.condition)/50,0,1)+(last&&s.behind?.25*Math.min(1,s.f.wit):0)+(s.shame>0?.12:0);if(s.shame>0)s.shame--;
      if(s.lost)return 0;
      return clamp(.25+.6*clamp(s.f.lead+(LEAD[s.plan?.tempo]||0)*heeds(s)*.45+s.lean,0,1)+s.turn*.3+s.push+s.bored*.22+s.mood*.1+(m.round===1&&s.f.fx.start?.top?.3:0)-(s.stamina<30?.35:0)-(s.snared?.3:0),.05,.97);
    };
    const pa=will(a,b),pb=will(b,a),ra=rng()<pa,rb=rng()<pb;let L=-1;
    if(ra&&rb)L=rng()<chance((pa-pb)*2.2+(a.f.speed-b.f.speed)*.03)?0:1;else if(ra)L=0;else if(rb)L=1;
    else if(++m.idle>=3){L=a.f.lead>=b.f.lead?0:1;say('umpire',L);}
    a.lost=b.lost=false;
    if(L<0){
      say(m.idle===2?'whistle':'circle',null);
      for(const s of m.sides){s.bored+=s.f.restless;s.waited=true;s.stats.rests++;s.stamina=clamp(s.stamina+s.f.breath*.6);s.turn*=.6;}
      return after(m,say,out);
    }
    m.idle=0;
    // Nothing reaches from here: walk to a better distance. Whoever is quicker then starts.
    const able=i=>m.sides[i].f.moves.some(mv=>reaches(mv,m.dist,m.sides[i]));
    if(!able(L)){
      const by=towards(wants(m.sides[L])-m.dist);
      if(by){m.dist=clamp(m.dist+by,0,2);say('walk',L,{to:m.dist,by});if(able(1-L)&&(!able(L)||rng()>chance((m.sides[L].f.speed-m.sides[1-L].f.speed)/15)))L=1-L;}
    }
    const s=m.sides[L],d=m.sides[1-L],f=s.f,g=d.f,fx=f.fx;s.bored=0;
    // 3. The attack. What has worked so far counts, more for the clever.
    let all=0;for(const n of s.seen)all+=n;
    const head=clear(s),worth=f.moves.map(mv=>{
      if(!reaches(mv,m.dist,s))return -1e9;
      let suits=0;for(let k=0;k<4;k++)suits+=s.seen[k]/all*(mv.beats[k]-.5);
      return mv.like+(s.plan?.aim===mv.type?heeds(s)*1.8:0)+Math.log(mv.at[m.dist])*1.8+suits*2*T.read*f.wit+(s.felt[mv.id]||0)*T.learn*head
        +(mv.heavy?f.heavy+s.weight+(d.open?.7:0)+(d.condition<30?.4:0)-(s.stamina<45?.8:0)+(s.push>.15?s.push*1.5:0):0)-(s.last===mv.id?s.repeat*.25*f.wit:0);
    });
    if(worth.every(n=>n<-1e8)){ // Nothing to throw from here: catch breath, and come closer.
      s.stamina=clamp(s.stamina+f.breath+3);s.turn=0;s.stats.rests++;s.waited=true;say('rest',L);m.dist=clamp(m.dist+towards(wants(s)-m.dist),0,2);return after(m,say,out);
    }
    const mv=f.moves[pick(worth,rng)],angry=fx.blood&&s.condition<=50?fx.blood:null;
    s.repeat=s.last===mv.id?s.repeat+1:0;s.last=mv.id;s.stamina=clamp(s.stamina-Math.max(2,mv.cost-(angry?.top?2:0)));
    s.stats.attempts++;const use=tally(s,mv.id);use.attempts++;
    // 4. The answer.
    const spot=g.wit*(mv.feint?.25:1)*(1+Math.min(.6,s.repeat*.2)),choice=[0,0,0,0];
    for(let k=0;k<4;k++)choice[k]=g.prefers[k]-(mv.beats[k]-.5)*2*T.read*spot*T.spot+(k===1&&d.snared?-9:0)+(k===3&&d.stamina<25?-1.5:0)+(k===0&&d.open?-2:0);
    const k=pick(choice,rng),answer=ANSWERS[k];s.seen[k]++;
    // What other moves add, each in its own moment.
    const crush=d.open&&fx.crush,push=s.blocked&&fx.push,spring=s.waited&&fx.spring,salt=d.bleed>0&&fx.salt,streak=d.unanswered>0&&fx.streak,start=m.round===1&&fx.start,flourish=last&&f.signature===mv.id?T.signature:0;
    const sure=(s.sure?1.3:0)+(crush?.top?.9:0);
    const odds=T.hit+T.answer[k]+T.offsets[f.cls]-T.offsets[g.cls]+edge(mv.skill-g.answers[k])*T.ability+(mv.beats[k]-.5)*2*T.suits+(mv.at[m.dist]-.85)*T.reach+mv.sure+sure+flourish-(g.wary[mv.type])+(k===3?f.careful:0)+s.edge-d.edge+(s.ready-d.ready)*T.ready/m.round
      -((100-s.stamina)*f.tires-(100-d.stamina)*g.tires)*.009*T.tired+(d.open?T.open:0)+(s.turn-d.turn)*T.turn+(s.mood-d.mood)*.1+(s.form-d.form)*T.form-Math.min(.5,s.repeat*.15*g.wit)
      +(s.knows===k?T.known*head:0)-(d.reads===mv.id?T.known*clear(d):0)-s.push*1.2-(g.fx.away?g.fx.away.v*7:0)+(push?.top&&k===0?1.5:0)
      +(f.patient&&s.waited?.2:0)+(f.adaptive&&m.round>1?.12:0)+(f.veteran&&last?.2:0)+(f.impulsive&&m.turn<=8?.32:0);
    const waited=s.waited,helped=[crush,push,spring,salt,streak,start,angry,fx.first].filter(Boolean),saves=k===0&&mv.heavy&&g.fx.turn?.top&&!d.saved;
    let landed=rng()<lands(odds);
    if(landed&&saves){d.saved=true;landed=false;}
    const saved=saves&&d.saved,was=k;
    s.sure=s.blocked=s.waited=false;d.waited=true;d.open=false;d.snared=false;
    // Takes condition from one side for the other. Once a match, Last Stand and its like keep somebody on their feet.
    const hurt=(who,by,n)=>{
      let c=Math.min(who.condition,Math.max(1,Math.round(n)));const stand=who.f.fx.stand,back=c>=who.condition&&c>1&&stand&&!who.stood;
      if(back){who.stood=true;who.unanswered=0;c=Math.max(0,who.condition-stand.v);who.condition=Math.min(who.condition,stand.v);works(who,stand.id);}
      else who.condition-=c;
      by.stats.pressure+=c;if(back)who.standing=stand;return c;
    };
    const blow=(by,n)=>hurt(by===a?b:a,by,(n+by.f.power+rng()*3)*T.force*T.strike);
    const seat=x=>x===a?0:1,tell=(who,id,more)=>say('technique',seat(who),{technique:id,...more});
    // A move that helps all the time is told of the first time it does in a match.
    const shows=(who,x)=>{works(who,x.id);if(who.stats.techniques[x.id].attempts===1)tell(who,x.id,{top:x.top});};
    // Whether a move that works now and then does so this time.
    const tries=(who,key)=>{const x=who.f.fx[key];if(!x)return null;const u=tally(who,x.id);u.attempts++;if(rng()>=x.v+(last&&who.f.signature===x.id?.08:0))return null;u.success++;return x;};
    const falls=(who,by)=>{
      const c=hurt(who,by,8+rng()*10);by.stats.knockdowns++;who.stamina=clamp(who.stamina-6);who.turn=-.6;by.turn=clamp(by.turn+.4,-1,1);
      say('knockdown',seat(by),{amount:c});if(!who.condition)return;
      const up=tries(who,'rise');if(up){who.turn=0;tell(who,up.id,{top:up.top,amount:up.top?blow(who,4):0});return;}
      out[seat(who)]=rng()<clamp(.2+(80-who.condition)*.006-(who.f.tough-60)*.005,.03,.6);
    };
    if(landed){
      use.success++;s.stats.landed++;s.unanswered=0;d.unanswered++;
      let n=mv.impact+4.3+f.hurts-g.hide+rng()*4;
      for(const x of helped){n+=x.v*T.extra*(x===streak?Math.min(3,d.unanswered-1)*.5:1)*(x===fx.first?.6:1);if(x!==crush)shows(s,x);else works(s,x.id);}
      if(f.patient&&waited)n+=1;
      if(mv.heavy&&g.fx.soak){n-=g.fx.soak.v;if(g.fx.soak.top)s.stamina=clamp(s.stamina-5);}
      n*=T.force*(k===3?T.caught:k===2?.92:1)*mv.soft*(1-g.guard);
      const had=d.condition,c=hurt(d,s,n),big=c>=T.significant||c>=had*.25&&c>=6;if(big){s.stats.significant++;d.stung=true;}
      d.stamina=clamp(d.stamina-mv.drain-(salt?.top?3:0)-(spring?.top?5:0)-(streak?.top&&d.unanswered>2?4:0));
      s.turn=clamp(s.turn+.35,-1,1);d.turn=clamp(d.turn-(g.steady?.18:.3),-1,1);s.mood=clamp(s.mood+.15,-1,1);d.mood=clamp(d.mood-(g.steady?.09:.15),-1,1);
      if(crush)tell(s,crush.id,{top:crush.top});
      say('score',L,{technique:mv.id,answer,amount:c,significant:big,top:mv.level===3,heavy:mv.heavy});
      if(mv.heavy&&g.fx.soak&&d.condition>0)shows(d,g.fx.soak);
      if(d.condition>0){
        if(mv.nets&&rng()<mv.nets){d.snared=d.open=true;d.turn=-1;if(mv.holds)d.lost=true;tell(s,mv.id,{says:'nets',top:mv.holds});}
        else if(mv.breaks&&rng()<mv.breaks||mv.feint&&rng()<.2+.1*mv.level||mv.weight>=.85&&k===0){d.open=true;say('open',L,{technique:mv.id,feint:mv.feint});}
        if(mv.id==='shove'||mv.id==='shieldrush')m.dist=Math.max(m.dist,1);
        if(mv.feint&&fx.fool?.top&&rng()<.45){d.lost=true;works(s,fx.fool.id);tell(s,fx.fool.id,{top:true});}
        if(rng()<clamp(.03+(c-5)*.008+(60-d.condition)*.0008+(50-d.stamina)*.0006-(g.tough-60)*.001+mv.topple*(k===2?.3:1)+(fx.first?.top?.02:0),.004,.4)){
          falls(d,s);if(mv.pounces&&d.condition&&!out[1-L])tell(s,mv.id,{says:'pounces',amount:blow(s,5),top:true});
        }else{
          if(mv.flows){const more=tries(s,'again');if(more){tell(s,more.id,{amount:blow(s,more.top?7:4),top:more.top});const storm=d.condition>0&&tries(s,'storm');if(storm){tell(s,storm.id,{amount:blow(s,12),top:storm.top});if(storm.top)d.lost=true;}}}
          if(!d.bleed&&d.condition>0){const cut=tries(s,'bleed');if(cut){d.bleed=cut.top?10:3;tell(s,cut.id,{top:cut.top});}}
          if(d.condition>0){const far=tries(s,'hold');if(far){d.turn=clamp(d.turn-.5,-1,1);d.lost=true;if(f.near<m.dist)m.dist--;if(far.top)d.stamina=clamp(d.stamina-6);tell(s,far.id,{top:far.top});}}
        }
      }
    }else{
      const st=d.stats;d.unanswered=0;d.turn=clamp(d.turn+T.pays[was],-1,1);s.turn=clamp(s.turn-(f.steady?.24:.4),-1,1);d.mood=clamp(d.mood+.08,-1,1);
      st[['blocks','steps','stands','counters'][was]]++;let c=0;
      if(was===0){
        d.blocked=true;d.stamina=clamp(d.stamina-mv.weight*3);if(m.dist<2&&g.near>1.4&&rng()<.4)m.dist++;
        const turned=g.fx.turn;if(turned){s.stamina=clamp(s.stamina-turned.v*2);works(d,turned.id);}
      }else if(was===1){
        d.stamina=clamp(d.stamina-2);m.dist=clamp(m.dist+towards(g.near-m.dist),0,2);
        if(g.fx.away?.top)s.stamina=clamp(s.stamina-3);
      }else if(was===2){c=hurt(d,s,(mv.impact+4.3+f.hurts-g.hide)*T.force*T.graze);if(m.dist<2&&g.near>m.dist&&rng()<.6)m.dist++;}
      else{d.stamina=clamp(d.stamina-4);c=hurt(s,d,(T.counter+g.hurts+g.strikes-f.hide+rng()*4)*T.force);if(c>=T.significant-2)st.significant++;}
      say(ANSWERS[was],1-L,{technique:mv.id,amount:c,significant:was===3&&c>=T.significant-2,heavy:mv.heavy});
      if(was===1&&g.fx.away)shows(d,g.fx.away);
      if(saved){works(d,g.fx.turn.id);tell(d,g.fx.turn.id,{top:true});}
      // What follows from a good answer: a trapped weapon, or a strike straight back.
      if(was===0&&s.condition&&d.condition&&!saved){
        const trap=tries(d,'trap'),back=!trap&&tries(d,'answer');
        if(trap){s.lost=s.open=true;tell(d,trap.id,{amount:trap.top?blow(d,8):0,top:trap.top});}
        else if(back){
          const perfect=tries(d,'perfect'),x=perfect||back;if(back.top)s.lost=true;if(perfect){d.turn=1;s.turn=-1;}
          tell(d,x.id,{amount:blow(d,perfect?14:7),top:x.top});
          if(perfect?.top&&s.condition>0&&rng()<.6){say('technique',1-L,{technique:perfect.id,says:'floors'});falls(s,d);}
        }
      }
      if(was===1&&s.condition){const slip=tries(d,'slip');if(slip){if(slip.top)s.lost=true;tell(d,slip.id,{amount:blow(d,6),top:slip.top});}}
      if(was===3&&s.condition>0&&rng()<clamp(.03+(c-5)*.008+(60-s.condition)*.0008-(f.tough-60)*.001,.004,.2))falls(s,d);
      if(was===0&&mv.breaksBlocked){d.open=true;tell(s,mv.id,{says:'breaks',top:true});}
      if(rng()<Math.max(mv.risk,T.punish*(1.2-mv.leaves)))s.open=true;
    }
    for(const x of m.sides)if(x.standing){const st=x.standing;x.standing=null;out[seat(x)]=false;tell(x,st.id,{amount:st.top?blow(x,7):0,top:st.top});}
    learn(m,L,mv,was,landed,say);
    d.stamina=clamp(d.stamina+g.breath*.7);s.stamina=clamp(s.stamina+f.breath*.35);
    return after(m,say,out);
  }
  function tally(s,id){return s.stats.techniques[id]??={attempts:0,success:0};}
  function works(s,id){const u=tally(s,id);u.attempts++;u.success++;}
  /* ---- Tempers in the arena ----
     Everybody has one moment in which who they are takes over, at most once a match. when: whether it has come, for s
     against d. does: what it changes for the rest of the match. Each gives something and takes something, and no temper
     wins more than another; see tests/manner.test.js. lean: how often they lead. weight: how much they like heavy attacks.
     edge: in every exchange. head: how clearly they think. */
  const MOMENTS={
    proud:{key:'revenge',when:s=>s.shame>0||s.condition<62&&s.stung,does(s){s.shame=Math.max(s.shame,6);s.weight+=.3;s.edge+=.25;}},
    fiery:{key:'rage',when:(s,d)=>s.condition<55&&s.condition<d.condition,does(s){s.lean+=.25;s.weight+=.9;s.head*=.6;s.edge+=.1;}},
    dry:{key:'cold',when:s=>s.condition<50,does(s){s.lean-=.1;s.head*=1.3;s.edge+=.05;}},
    wary:{key:'guarded',when:(s,d)=>s.condition<60&&s.condition<d.condition,does(s){s.lean-=.25;s.weight-=.6;s.edge+=.12;}},
    humble:{key:'settles',when:s=>s.mood<-.28,does(s){s.mood=0;s.turn=0;s.stamina=clamp(s.stamina+5);}},
    boastful:{key:'plays',when:(s,d)=>s.condition-d.condition>25,does(s,d){s.edge+=.08;s.weight+=.4;d.head*=.8;}},
    eager:{key:'rushes',when:s=>s.bored>=1,does(s){s.lean+=.2;s.edge+=.06;}},
    gentle:{key:'spares',when:(s,d)=>d.condition<30&&s.condition>d.condition+15,does(s){s.weight-=1.2;s.edge-=.12;}}
  };
  function character(m,say){
    m.sides.forEach((s,i)=>{const x=MOMENTS[s.f.temper],d=m.sides[1-i];if(!x||s.shown||!s.condition||!d.condition||!x.when(s,d))return;s.shown=x.key;x.does(s,d);say('character',i,{key:x.key});});
  }
  // Open wounds, and the upper hand slips away by itself.
  function after(m,say,out){
    if(!out[0]&&!out[1])character(m,say);
    m.sides.forEach((d,i)=>{
      const s=m.sides[1-i];d.turn*=.75;if(!d.bleed||m.turn%2||!d.condition||!s.condition)return;
      d.bleed--;const c=Math.min(d.condition,2);d.condition-=c;s.stats.pressure+=c;say('technique',1-i,{technique:s.f.fx.bleed.id,says:'bleeds',amount:c});
    });
    return out;
  }
  // What both take from it. The clever drop what fails, look for a better distance and read habits; others keep running into the same wall.
  function learn(m,L,mv,k,landed,say){
    const s=m.sides[L],d=m.sides[1-L],{rng}=m,hs=clear(s),hd=clear(d);
    s.felt[mv.id]=(s.felt[mv.id]||0)*.7+(landed?.5:k===3?-.9:-.45);
    s.count[k]++;d.met[mv.id]=(d.met[mv.id]||0)+1;s.fails=landed?0:s.fails+1;
    if(k===3&&!landed&&mv.heavy&&mind(s.f).shame&&rng()<.5){s.shame=mind(s.f).shame;if(s.f.temper!=='proud')say('shame',L);}
    if(s.fails>=3&&rng()<hs*T.rethink){
      const now=clamp(s.f.near+s.shift,0,2),to=[now-1,now+1].filter(n=>n>=-.3&&n<=2.3).sort((x,y)=>useful(s.f,y)-useful(s.f,x))[0];s.fails=0;
      if(to!==undefined&&useful(s.f,to)>.45&&Math.abs(s.shift)<.5){s.shift=clamp(to,0,2)-s.f.near;say('rethink',L,{to:Math.round(clamp(to,0,2))});}
    }else if(s.fails>=3&&hs<.45&&rng()<.3)say('stuck',L,{technique:mv.id});
    if(s.knows<0&&s.count[k]>=3&&s.count[k]*2>=s.count[0]+s.count[1]+s.count[2]+s.count[3]&&rng()<hs*.35){s.knows=k;say('onto',L,{answer:ANSWERS[k]});}
    if(!d.reads&&d.met[mv.id]>=3&&rng()<hd*.3){d.reads=mv.id;say('reads',1-L,{technique:mv.id});}
  }
  // How much of what somebody likes to throw works at a distance, from 0 to 1.
  function useful(f,n){const d=Math.round(clamp(n,0,2));let t=0,c=0;for(const mv of f.moves){const w=Math.exp(mv.like);t+=w*mv.at[d];c+=w;}return t/c;}
  // The break between rounds. Both start again from far away. Returns the breath each got back.
  function rest(m,say){
    m.dist=0;m.idle=0;
    return m.sides.map((s,i)=>{
      const {wind,legs}=s.f.fx,gain=Math.round(Math.min(100-s.stamina,breakGain(s)));
      if(wind&&s.winded<(wind.top?2:1)&&s.condition<80){s.winded++;works(s,wind.id);s.condition=clamp(s.condition+wind.v);say('technique',i,{technique:wind.id,gain:wind.v,top:wind.top&&s.winded===2});}
      if(legs){works(s,legs.id);if(m.round===2)say('technique',i,{technique:legs.id,top:legs.top});}
      Object.assign(s,{open:false,lost:false,snared:false,turn:0,mood:s.mood*.5,unanswered:0,blocked:false,waited:false,bleed:0,sure:!!legs?.top});
      s.stamina=clamp(s.stamina+gain);return gain;
    });
  }
  const breakGain=s=>s.f.rest+(s.f.fx.legs?.v||0);

  /* ---- A name for it ----
     What somebody's way of fighting would be called, from how often they lead, how heavy they strike, the answer they
     trust and where they like to stand. A code of four digits: lead, weight, answer, distance. now: the code they have;
     it takes a clear difference to lose it, so that nobody changes names every month. */
  const ADJECTIVES=[['Careful','Patient','Menacing'],['Nimble','Balanced','Heavy-handed'],['Restless','Bold','Reckless']];
  const NOUNS=[['sentry','defender','shield fighter'],['outfighter','evader','dodger'],['stalwart','bruiser','brawler'],['ambusher','counterfighter','trapper']];
  const band=(n,low,high,was,slack)=>{if(was===0)low+=slack;if(was===1){low-=slack;high+=slack;}if(was===2)high-=slack;return n<low?0:n>high?2:1;};
  function called(p,now=''){
    const was=i=>now?+now[i]:-1,liked=p.prefers.map((n,k)=>n+(k===was(2)?.35:0));
    return ''+band(p.lead,.43,.67,was(0),.04)+band(p.heavy,-.2,.42,was(1),.12)+liked.indexOf(Math.max(...liked))+band(p.near,.65,1.4,was(3),.15);
  }
  const title=code=>ADJECTIVES[code[0]][code[1]]+' '+NOUNS[code[2]][code[3]];
  const PACE=['Lets the other come','Picks the moment','Goes forward from the first bell'],WEIGHT=['with quick, light attacks','','and wants every blow to hurt'],TRUST=['Trusts the block','Steps out of the way','Stands firm and takes it on the armor','Lives off counters'],SPOT=['far away','at middle distance','up close'];
  const described=code=>PACE[code[0]]+(WEIGHT[code[1]]?(code[1]==='0'?' ':', ')+WEIGHT[code[1]]:'')+'. '+TRUST[code[2]]+', and is at home '+SPOT[code[3]]+'.';

  /* ---- On paper ----
     What to expect of f leading against g at distance d, worked out without a fight: [damage dealt, damage taken back, how often it lands, breath spent]. */
  const shares=u=>{let sum=0;const e=u.map(v=>{const x=Math.exp(v);sum+=x;return x;});return e.map(v=>v/sum);};
  function leading(f,g,d){
    let all=0;for(const n of f.met)all+=n;const seen=shares(g.prefers),at=mv=>mv.at[0]*Math.max(0,1-d)+mv.at[1]*(1-Math.abs(d-1))+mv.at[2]*Math.max(0,d-1),out=[0,0,0,0];
    const w=shares(f.moves.map(mv=>{const a=at(mv);if(a<.1)return -9;let suits=0;for(let k=0;k<4;k++)suits+=(seen[k]*.7+f.met[k]/all*.3)*(mv.beats[k]-.5);return mv.like+Math.log(a)*1.8+suits*2*T.read*f.wit+(mv.heavy?f.heavy:0);}));
    f.moves.forEach((mv,i)=>{
      const a=at(mv);if(a<.1||w[i]<.004)return;
      const an=shares(g.prefers.map((p,k)=>p-(mv.beats[k]-.5)*2*T.read*g.wit*(mv.feint?.25:1)*T.spot)),full=(mv.impact+6.3+f.hurts-g.hide)*T.force*(1-g.guard)*mv.soft;
      for(let k=0;k<4;k++){
        const p=lands(T.hit+T.answer[k]+T.offsets[f.cls]-T.offsets[g.cls]+edge(mv.skill-g.answers[k])*T.ability+(mv.beats[k]-.5)*2*T.suits+(a-.85)*T.reach+mv.sure-g.wary[mv.type]+(k===3?f.careful:0)),q=w[i]*an[k];
        out[0]+=q*(p*full*(k===3?T.caught:k===2?.92:1)+(k===2?(1-p)*full*T.graze:0));out[2]+=q*p;
        if(k===3)out[1]+=q*(1-p)*(T.counter+2+g.hurts-f.hide)*T.force;
      }
      out[3]+=w[i]*mv.cost;
    });
    return out;
  }
  // The same fighter with orders, as they would follow them.
  const ordered=(f,plan)=>({...f,near:wants({f,shift:0,plan,shame:0}),lead:clamp(f.lead+(LEAD[plan.tempo]||0)*f.heeds*.45,0,1),moves:plan.aim&&plan.aim!=='own'?f.moves.map(m=>m.type===plan.aim?{...m,like:m.like+f.heeds*1.8}:m):f.moves});
  // Two prepared fighters on paper: the parts that decide who is ahead.
  function paper(f,g){
    const c=chance((f.feet-g.feet)/7),lf=.25+.6*f.lead,lg=.25+.6*g.lead,first=lf/(lf+lg);let give=0,take=0,mine=0,theirs=0,spent=0,tired=0;
    for(const [d,w] of [[f.near,c],[g.near,1-c]]){const a=leading(f,g,d),b=leading(g,f,d);give+=w*(first*a[0]+(1-first)*b[1]);take+=w*(first*a[1]+(1-first)*b[0]);mine+=w*first*a[2];theirs+=w*(1-first)*b[2];spent+=w*first*a[3];tired+=w*(1-first)*b[3];}
    return [Math.log(give/take),mine-theirs,(tired-spent)/10,f.breath-g.breath,(f.tough-g.tough)/20,(f.rest-g.rest)/10];
  }
  return {T,book,meetings,studied,study,alike,ANSWERS,DISTANCES,ATTACKS,TYPES,BASE,HELPS,MIND,SWING,NEAR,LEAD,hash,nature,prepare,fresh,exchange,rest,breakGain,leading,ordered,paper,useful,shares,clear,MOMENTS,called,title,described};
});
