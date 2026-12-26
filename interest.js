/* Why a fighter would join or stay with a school: four reasons that add up to an interest from 0 to 100,
   what it takes to change their mind, and the offers rival schools make. The player sees all of it.
   career.js turns this into contracts, and world.js makes and settles the rival offers.
   Works on a save; uses no randomness of its own (rng is passed in) and no browser. All numbers are provisional. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./schools.js'),require('./keepsakes.js'));
  else root.Interest=factory(root.Arena,root.People,root.Economy,root.Schools,root.Keepsakes);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,House,Keep){
  'use strict';
  const {clamp}=P;
  const RULES={
    starts:50,signs:60,   // Where everybody starts, and the interest a fighter needs to sign.
    hopeless:30,          // Below this, before any extra pay, no money is enough.
    money:30,             // What paying twice the usual wage is worth.
    mostExtra:1,          // The most extra pay, as a part of the usual wage.
    reputation:{short:.9,over:.3,least:-45,most:10},
    play:{open:10,level:-4,class:-3,above:8,below:2,least:-20,promise:8,young:21},
    rivals:{chance:4,shares:-10,feud:-5,least:-30,feudWeeks:48},
    double:2,             // How much more the reason a fighter cares most about counts.
    morale:30,            // Where somebody who was talked into it with money starts.
    wonOver:65,           // The morale they need before they will renew.
    envy:{near:1,share:.9,morale:-8,pay:1.15}, // Teammates this close or better who earn less than this share.
    bid:{overall:70,extra:.3,talks:.08,name:10}, // Whom rivals make open offers to, their most extra pay, and the weekly chance of one for the player's own.
    // Stars of the player's own: from this overall, or with a title. A rival asks many of them as soon as talks open (first), and some later (talks). Schools
    // after number 1 are keener (chased). They offer this much extra, and clear out a roster for a star.
    star:{overall:78,first:.5,talks:.08,chased:1.6,extra:[.2,.6]}
  };
  const REASONS={keeps:'What they remember',money:'Money',reputation:'Reputation',play:'Playing time',rivals:'Rivals'};
  const MATTERS={money:.3,reputation:.25,play:.3,rivals:.15};
  // What a fighter cares most about. It follows from their id, so it never changes and needs no space in the save.
  function cares(f){
    let n=2166136261;for(const c of 'cares:'+f.id)n=Math.imul(n^c.charCodeAt(0),16777619);
    n=Math.imul(n^(n>>>15),2246822519);let x=((n^(n>>>13))>>>0)/4294967296;
    for(const [k,share] of Object.entries(MATTERS))if((x-=share)<0)return k;
    return 'money';
  }
  // The open offer of a rival school, or null: {home, wage, week}. It is settled when that week begins.
  function bid(s,f){const home=f.bid&&f.status==='active'&&Object.hasOwn(s.schools,f.bid.schoolId)?s.schools[f.bid.schoolId]:null;return home?{home,wage:f.bid.wage,week:f.bid.week}:null;}

  // What a rival's offer is worth to them. Somebody the player raised does not ask for their fame at home, and does not hold it against the school.
  const beats=(s,f,offer,wage)=>((M.raised(s,f)?offer.wage/M.asks(f).fame:offer.wage)-wage)/wage;
  const count=(n,word)=>n+' '+word+(n===1?'':'s');
  function reputation(f,home){
    const {short,over,least,most}=RULES.reputation,want=M.wanted(f),gap=home.reputation-want;
    return [want?clamp(gap*(gap<0?short:over),least,most):most,want&&gap<0?'Hopes for a school with a reputation of '+want+'. '+Math.floor(home.reputation)+' is not enough':want?'A school as respected as they hoped for':'Glad to be asked by any school'];
  }
  function play(f,mates,promised){
    const r=RULES.play,now=E.overall(f),level=mates.filter(x=>E.overall(x)>=now-r.below&&E.overall(x)<=now+r.above),same=level.filter(x=>x.loadout===f.loadout).length;
    // Beginners expect to wait their turn.
    const n=clamp(r.open+level.length*r.level+same*r.class,f.age<=r.young?0:r.least,r.open)+(promised?r.promise:0);
    return [n,(level.length?count(level.length,'fighter')+' of their level or a little better'+(same?', '+same+' of the same class':''):'Nobody of their level is in the way')+(promised?'. You promise a match':'')];
  }
  function rivals(s,f,home,mates){
    const r=RULES.rivals,lines=[];let n=0,foe=null,high=0;
    for(const x of mates){const g=P.grudge(f,x.id);if(g){n+=r.shares*g;lines.push('Would share a school with '+x.name+', whom they cannot stand');}}
    for(const id of Object.keys(f.met)){const x=s.fighters[id],g=P.grudge(f,id);if(g>high&&x?.status==='active'&&x.schoolId&&x.schoolId!==home.id){high=g;foe=x;}}
    if(foe){n+=r.chance;lines.push('Could face '+foe.name+' again');}
    const left=f.schoolId===home.id?null:f.moves.filter(m=>m.type==='left').pop(),old=left&&left.week>s.week-r.feudWeeks&&left.schoolId!==home.id?House.find(s,left.schoolId):null,heat=old?House.feud(s,home,old):0;
    if(heat){n+=heat*r.feud;lines.push('Used to fight for '+old.name+', an enemy of this school');}
    return [clamp(n,r.least,r.chance),lines.join('. ')||'Nobody here or elsewhere troubles them'];
  }
  /* What a fighter thinks of a school. extra is the pay above the usual wage, as a part of it.
     {total, base (without money), reasons: [{key, name, n, text, most}]} */
  function of(s,f,home,{extra=0,promise=false,wage=M.wage(f)}={}){
    const most=cares(f),offer=home===s.school?bid(s,f):null,mates=Object.values(s.fighters).filter(x=>x.status==='active'&&x.schoolId===home.id&&x!==f&&x.id!==f.id);
    const beyond=offer?beats(s,f,offer,wage):0,pay=[(extra-beyond)*RULES.money,offer?offer.home.name+' offers '+offer.wage+' dn a week'+(M.raised(s,f)?', but you raised them':''):extra>0?'More than the usual wage':'The usual wage'];
    const parts={money:pay,reputation:reputation(f,home),play:play(f,mates,promise),rivals:rivals(s,f,home,mates)};
    // Whoever has lived in the player's school remembers how it was.
    if(home===s.school&&f.keeps.length)parts.keeps=[Keep.draw(s,f),Keep.speaks(s,f).because.slice(0,-1)];
    const reasons=Object.entries(parts).map(([key,[n,text]])=>({key,name:REASONS[key],n:Math.round(n*(key===most?RULES.double:1)),text,most:key===most}));
    const base=clamp(RULES.starts+reasons.reduce((a,r)=>a+(r.key==='money'?0:r.n),0),0,100);
    return {total:clamp(base+reasons[0].n,0,100),base,reasons,most};
  }
  /* The least extra pay that wins them for the player: {extra, forced, error}. extra is 0 when none is needed.
     forced means that without a rival's offer they would still not want to come. */
  function price(s,f,home,options={}){
    const wage=options.wage??M.wage(f),x=of(s,f,home,{...options,extra:0});
    if(x.total>=RULES.signs)return {extra:0,forced:false,error:''};
    if(x.base<RULES.hopeless)return {extra:0,forced:true,error:'No wage would bring them here.'};
    const offer=home===s.school?bid(s,f):null,beyond=offer?beats(s,f,offer,wage):0;
    let w=Math.ceil(wage*(1+beyond+(RULES.signs-x.base)/(RULES.money*(x.most==='money'?RULES.double:1)))-1e-9);
    if(w-1>wage&&of(s,f,home,{...options,extra:(w-1-wage)/wage}).total>=RULES.signs)w--; // Interest is rounded, so a little less can be enough.
    if(w>wage*(1+RULES.mostExtra))return {extra:0,forced:x.base<RULES.signs,error:'Would ask for more than twice the usual wage.'};
    return {extra:(w-wage)/wage,forced:x.base<RULES.signs,error:''};
  }
  // The easiest way to raise the interest of somebody who is not convinced.
  function advice(s,f,home,x=of(s,f,home)){
    if(x.total>=RULES.signs)return '';
    const worst=x.reasons.filter(r=>r.n<0).sort((a,b)=>a.n-b.n)[0];
    return {money:'Pay more than the rival school.',reputation:'Win matches to raise your reputation. They hope for '+M.wanted(f)+'.',play:'Promise a match, or make room among fighters of their level.',rivals:'Only somebody leaving, or time, would help.',keeps:'They remember how it was here. More pay can still win them over.'}[worst?.key]||'';
  }
  // Teammates who mind when somebody no better earns more because of extra pay.
  const envious=(s,f,wage)=>M.own(s).filter(x=>x.id!==f.id&&x.contract&&x.retireWeek===null&&E.overall(x)>=E.overall(f)-RULES.envy.near&&x.contract.wage<wage*RULES.envy.share);
  // Somebody overpaid whom this fighter of the player's looks at when they renew, or null.
  const envies=(s,f)=>M.own(s).find(x=>x.id!==f.id&&x.contract?.extra&&E.overall(f)>=E.overall(x)-RULES.envy.near&&M.wage(f)<x.contract.wage*RULES.envy.share)||null;

  /* ---- Offers from rival schools ---- */
  // week is when it is settled. Never more than the school can pay.
  function offer(s,h,f,week,rng){
    const usual=M.wage(f),left=House.limit(s,h)-M.wages(s,h.id);
    f.bid={schoolId:h.id,wage:Math.max(usual,Math.min(left,Math.round(usual*(1+rng()*RULES.bid.extra)))),week};
  }
  const isStar=(s,f)=>E.overall(f)>=RULES.star.overall||Object.values(s.titles||{}).some(t=>t.holder===f.id);
  // Bigger, and from a school that will make room for them.
  function starOffer(h,f,week,rng){const [low,high]=RULES.star.extra;f.bid={schoolId:h.id,wage:Math.round(M.wage(f)*(1+low+rng()*(high-low))),week,star:true};}
  // Rivals that could sign one of the player's own, and that the fighter would really go to. Keenest first.
  const tempters=(s,f,star=false)=>Object.values(s.schools).filter(h=>(star?!M.refusal(f,h):House.canSign(s,h,f))&&of(s,f,h).total>=RULES.signs).sort((a,b)=>House.chasing(s,b)-House.chasing(s,a)||House.score(s,b,f)-House.score(s,a,f));
  return {RULES,REASONS,cares,bid,of,price,advice,envious,envies,offer,isStar,starOffer,tempters};
});
