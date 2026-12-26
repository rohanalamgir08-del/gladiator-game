/* What the player's fighters remember: a few choices the player made about them, each kept as a thing on the shelf in
   their room. Nothing here asks the player for anything new. The memories follow from being at a match or not, from
   promises and from the answers to dilemmas, and a few of them change with time.
   fighter.keeps  [[week, kind, id of somebody else or null]], oldest first, at most one of a kind. Kinds are in KINDS.
   They count when a contract ends: what the fighter asks for, and how a rival's offer looks. Never in a fight.
   Uses no randomness and no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./people.js'));
  else root.Keepsakes=factory(root.People);
})(typeof globalThis!=='undefined'?globalThis:this,function(P){
  'use strict';
  const RULES={
    most:6,                 // Room on the shelf. The one that matters least makes way.
    settling:12,            // Weeks of a new career in which a missed first match is forgiven.
    turns:P.YEAR_WEEKS,     // Weeks until some memories look different.
    pay:[[4,.85],[2,.93],[-1,1],[-3,1.07],[-Infinity,1.15]], // [lowest sum, what they ask for as a part of the usual wage].
    draw:4,drawMost:16      // Interest in the player's school for each point, when a rival makes an offer or they are for hire.
  };
  /* thing is the drawing in keep-view.js, n how much it counts: above zero for a good memory. because says what
     happened and says is how they tell it; {x} is the other person. later: how it looks after a year. */
  const KINDS={
    first:{thing:'token',n:2,name:'A clay entry token',because:'You were in the corner at their first match.',says:'You came to my first match. Nobody knew my name yet.'},
    alone:{thing:'lamp',n:-1,name:'A burnt-out lamp',because:'They had their first match without you.',with:'You were with {x} on the day of their first match.',says:'My first match. I looked at the corner, and there was only a lamp.'},
    crown:{thing:'leaf',n:2,name:'A laurel leaf',because:'You were there when they won it all.',says:'I looked for you before I looked at the crowd.'},
    unseen:{thing:'laurel',n:-2,name:'A laurel, still wrapped',because:'They won it all, and you were not there.',with:'They won it all while you were with {x}.',says:'I won it all, and your seat was empty.'},
    carried:{thing:'bandage',n:1,name:'A bandage',because:'You were there when they were beaten badly.',says:'You walked me out, slowly, past all of them.'},
    fallen:{thing:'cushion',n:-1,name:'A seat cushion, never used',because:'They lost a big match without you.',with:'You were with {x} when they lost a big match.',says:'I lost the big one, and I walked out alone.'},
    kept:{thing:'string',n:1,name:'A string without knots',because:'You promised a match, and kept your word.',says:'I untied one knot a week. You were on time.'},
    broken:{thing:'knots',n:-2,name:'A string full of knots',because:'You promised a match, and there was none.',says:'One knot for every week I waited. I ran out of string.'},
    dared:{thing:'buckle',n:2,name:'A bent buckle',because:'You trusted them with a stronger opponent in the middle of a slump.',says:'Everybody had stopped believing in me. You found me a giant.'},
    rest:{thing:'shell',n:-1,name:'A sea shell',because:'You sent them away to rest during a slump.',says:'You sent me away. I thought you had given up on me.',later:{n:2,says:'You sent me to the sea when I was broken. I did not know that I needed it.'}},
    home:{thing:'ribbon',n:1,name:'A wedding ribbon',because:'You let them go home for a wedding.',says:'My family still talks about that wedding. I was there.'},
    missed:{thing:'flower',n:-1,name:'A dried flower',because:'You kept them here when there was a wedding at home.',says:'They sent me a flower from the wedding. It took nine days.'},
    backed:{thing:'blade',n:1,name:'A broken blade',because:'You took their side in a quarrel.',says:'Everybody was watching, and you believed me.'},
    blamed:{thing:'hilt',n:-1,name:'A hilt without a blade',because:'You took the other side in a quarrel.',says:'I did not break it. You never asked again.'},
    drills:{thing:'sword',n:-1,name:'A wooden sword',because:'You gave them extra drills after a quarrel.',says:'Until sunset. For a blade I did not break.',later:{n:1,says:'I hated you for those drills. We laugh about them now.'}},
    cup:{thing:'cup',n:-2,name:'One cup',because:'Their friend had to leave the school.',with:'Their friend {x} had to leave the school.',says:'There were two of these. {x} has the other one.'},
    rudis:{thing:'rudis',n:2,name:'The wooden sword',because:'They earned their freedom here, and stayed.',says:'I could have been anywhere this morning.'},
    helmet:{thing:'helmet',n:1,name:'Their parent’s helmet',because:'They fought in it, until they did not have to any more.',says:'I put it on sometimes. Only when nobody is here.'},
    unfit:{thing:'cane',n:-1,name:'A walking stick',because:'You sent them out before they had healed.',says:'I was not healed. You knew that.'},
    spared:{thing:'pot',n:1,name:'A pot of salve',because:'You let them heal, though a patron offered money.',says:'Somebody offered you money for me. You told them to wait.'},
    coin:{thing:'coin',n:1,name:'A coin, never spent',because:'You paid them a bonus.',says:'I could have spent it. I look at it instead.'},
    purse:{thing:'purse',n:-1,name:'An empty purse',because:'You refused them a bonus.',says:'I asked what I was worth to you. You told me.'},
    raise:{thing:'coin',n:1,name:'A new coin',because:'You raised their pay in the middle of a contract.',says:'You did not have to pay me more. You did.'},
    noraise:{thing:'purse',n:-2,name:'A purse with a hole',because:'You refused them a raise they had earned.',says:'I got better, and my pay did not.'},
    vow:{thing:'tablet',n:2,name:'A clay tablet',because:'They kept their vow in your school.',says:'I swore it here, and I kept it here.'},
    hurt:{thing:'shards',n:-2,name:'A cracked tablet',because:'You got in the way of their vow.',says:'You knew what I had sworn.'},
    refusal:{thing:'scroll',n:-1,name:'A torn challenge',because:'You turned down a challenge for them.',says:'You said no for me. The whole square laughed.',later:{n:1,says:'I was angry that you said no. I would have lost.'}}
  };
  // Changes of morale that leave something behind, by reason (REASONS in morale.js).
  const FROM={kept:'kept',broken:'broken',leave:'home',noleave:'missed',backed:'backed',blamed:'blamed',drills:'drills',friendLeft:'cup',unfit:'unfit',spared:'spared',bonus:'coin',nobonus:'purse',raise:'raise',noraise:'noraise',vowKept:'vow',vowHurt:'hurt',vowBroken:'hurt',backdown:'refusal'};
  const first=f=>f.name.split(' ')[0];
  /* A memory as it looks today: {kind, thing, name, n, because, says, week, turned, about}. */
  function read(s,[week,kind,id]){
    const k=KINDS[kind],turned=!!k.later&&s.week-week>=RULES.turns,x=turned?k.later:k,about=s.fighters[id]||null,fill=t=>t.replaceAll('{x}',about?first(about):'A friend');
    return {kind,thing:k.thing,name:k.name,n:x.n,because:about&&k.with?fill(k.with):k.because,says:fill(x.says),week,turned,about};
  }
  const shelf=(s,f)=>f.keeps.map(m=>read(s,m));
  // Puts something on the shelf. The first of a kind stays. Returns whether it is new.
  function keep(s,f,kind,about=null,week=s.week){
    if(f.keeps.some(m=>m[1]===kind))return false;
    f.keeps.push([week,kind,about?.id??null]);
    if(f.keeps.length>RULES.most){
      const old=f.keeps.slice(0,-1),least=old.reduce((a,b)=>Math.abs(read(s,b).n)<Math.abs(read(s,a).n)?b:a);
      f.keeps.splice(f.keeps.indexOf(least),1);
    }
    return true;
  }
  const felt=(s,f,reason,about=null,week=s.week)=>!!FROM[reason]&&keep(s,f,FROM[reason],about,week);
  const sum=(s,f)=>shelf(s,f).reduce((a,m)=>a+m.n,0);
  // What they ask for when they renew, as a part of the usual wage.
  const wage=(s,f)=>{const n=sum(s,f);return RULES.pay.find(([least])=>n>=least)[1];};
  const draw=(s,f)=>P.clamp(sum(s,f)*RULES.draw,-RULES.drawMost,RULES.drawMost);
  /* The memory that speaks for how they feel about the school: the strongest on the side that weighs more, and the
     newest of those. Null for an empty shelf. */
  function speaks(s,f){
    const side=sum(s,f)<0?-1:1;
    return shelf(s,f).sort((a,b)=>b.n*side-a.n*side||b.week-a.week)[0]||null;
  }
  // What somebody does with the shelf on the way out.
  function farewell(s,f){
    if(!f.keeps.length)return '';
    const m=speaks(s,f),n=sum(s,f);
    return n<0?' They leave one thing behind for you: '+m.name[0].toLowerCase()+m.name.slice(1)+'.':n>0?' They take '+m.name[0].toLowerCase()+m.name.slice(1)+' along.':'';
  }
  // Careers from before the shelf: what the fighters still have fresh in mind (moraleLog) is on it from the start.
  function settle(s){
    if(s.keeps)return;s.keeps=1;
    for(const f of Object.values(s.fighters))if(f.status==='active'&&f.schoolId===s.school.id)for(const [week,reason] of [...f.moraleLog].reverse())if(reason!=='friendLeft')felt(s,f,reason,null,week);
  }
  const sound=s=>Object.values(s.fighters).every(f=>Array.isArray(f.keeps)&&f.keeps.every(m=>Array.isArray(m)&&Object.hasOwn(KINDS,m[1])));
  return {RULES,KINDS,FROM,read,shelf,keep,felt,sum,wage,draw,speaks,farewell,settle,sound};
});
