/* Discipline trees: pure data. Every discipline has one foundation, which
   grows by itself with the skill, two techniques (paths) to buy, and a deeper one that
   needs more skill and one of the techniques in its after list. The engine reads
   effects and conditions; prices are in development.js, and
   nothing here depends on the browser or on particular fighters.

   excludes the other path; only used when development.js makes paths exclusive
   effects  amounts at Learned; Practiced and Mastered scale them (STAGE_SCALE)
   when     condition for the effects (omitted = always); see WHEN in engine.js
   style    multipliers on how often a fighter picks a kind of action:
            attack, demand (costly attacks), guard, rest

   Classes in MOVES have real moves instead: attacks they choose from, and answers that follow in the right
   moment. They hang under the same disciplines, so nothing about a skill changes.

   All names and numbers are provisional. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Techniques=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const FOUNDATION_SKILLS=[65,75,85], PATH_SKILL=70, DEEP_SKILL=80, STAGE_SCALE=[0,1,1.5,2];
  // How much of its skill a technique needs to be learned, practiced and mastered.
  const NEED={path:[PATH_SKILL,76,84],deep:[DEEP_SKILL,85,90],move:[0,68,80]};
  const T=(id,name,desc,effects,extra={})=>({id,name,desc,effects,...extra});
  const D=(id,name,desc,effects,after,extra={})=>T(id,name,desc,effects,{after,...extra});
  const TREES={
    footwork:[
      T('lightstep','Light Step','A little harder to reach, all match long.',{evade:.015}),
      T('circling','Circling Path','Slips away from costly attacks. Guards more often.',{evade:.05},{when:'foeHeavy',style:{guard:1.15}}),
      T('firstin','First In','Moves first more often. Attacks more often.',{initiative:.08},{style:{attack:1.12}}),
      D('sidestep','Slip and Strike','May strike back when an attack misses.',{riposte:.07},['circling','firstin'])
    ],
    defense:[
      T('setguard','Set Guard','A slightly firmer guard, all match long.',{block:.015}),
      T('answering','Answering Guard','May answer straight back after blocking.',{counter:.11}),
      T('unbroken','Unbroken Guard','Guard stays strong when stamina is low.',{block:.12},{when:'tired'}),
      D('planted','Planted Feet','Much harder to knock down.',{poise:.016},['answering','unbroken'])
    ],
    conditioning:[
      T('steadybreath','Steady Breath','Recovers a little more when regrouping.',{recovery:3}),
      T('reserves','Deep Reserves','Below 70 stamina, attacks cost less and are more accurate.',{thrift:1,accuracy:.03},{when:'winded'}),
      T('faststart','Fast Start','Hits harder in the first eight exchanges. Attacks more often.',{impact:1.2},{when:'opening',style:{attack:1.1}}),
      D('secondwind','Second Wind','Gets more stamina back in the break between rounds.',{breath:5},['reserves','faststart'])
    ],
    awareness:[
      T('reading','Read the Exchange','Slightly more accurate, all match long.',{accuracy:.012}),
      T('opening','Find the Opening','Much more accurate against a guarding or resting opponent.',{accuracy:.07},{when:'foeIdle'}),
      T('changeplan','Change of Plan','More accurate, and hits harder, when behind on condition.',{accuracy:.025,impact:.35},{when:'behind'}),
      D('pattern','Read the Pattern','An opponent who repeats an attack misses more often.',{evade:.04},['opening','changeplan'],{when:'foeRepeats'})
    ],
    control:[
      T('centre','Hold the Centre','Gains extra momentum from each clean hit.',{momentum:1.5}),
      T('closering','Close the Ring','Hits harder when ahead on condition.',{impact:1.5},{when:'ahead'}),
      T('workedge','Work the Edge','Clean hits also drain the opponent’s stamina.',{drain:1.2}),
      D('takedown','Sweep the Legs','Clean hits knock the opponent down more often.',{topple:.012},['closering','workedge'])
    ],
    sword:[
      T('cleanline','Clean Line','Slightly more accurate, all match long.',{accuracy:.012}),
      T('measured','Measured Cut','Finds gaps, so attacks are blocked less often.',{pierce:.021}),
      T('rolling','Rolling Cuts','A clean hit may flow into a second, lighter one.',{followup:.065}),
      D('lastcut','Last Cut','More accurate, and hits harder, in the last round.',{accuracy:.03,impact:.7},['measured','rolling'],{when:'lastRound'})
    ],
    shield:[
      T('shieldwall','Shield Wall','A slightly firmer guard, all match long.',{block:.008}),
      T('press','Shield Press','Blocking drains the attacker’s stamina and momentum.',{blockdrain:1}),
      T('highrim','High Rim','Softens costly attacks that get through.',{soak:.8},{when:'foeHeavy'}),
      D('turnshield','Turn the Shield','After a block, the next attack is more accurate and hits harder.',{accuracy:.03,impact:.3},['press','highrim'],{when:'blocked'})
    ],
    polearm:[
      T('longmeasure','Long Measure','More accurate when moving first.',{accuracy:.035},{when:'first'}),
      T('keepaway','Keep Away','Harder to reach while still fresh. Guards more often.',{evade:.028},{when:'fresh',style:{guard:1.1}}),
      T('drivepoint','Driving Point','Hits harder when moving first.',{impact:.9},{when:'first'}),
      D('chase','Make Them Chase','Attacks that miss cost the opponent extra stamina.',{missdrain:2},['keepaway','drivepoint'])
    ],
    dual:[
      T('pairedrhythm','Paired Rhythm','A clean hit may be followed by the second blade.',{followup:.12}),
      T('flurry','Endless Flurry','Second-blade scores come much more often. Attacks more often.',{followup:.16},{style:{attack:1.12}}),
      T('crossed','Crossed Blades','A slightly firmer guard, and may answer back after blocking.',{block:.025,counter:.13}),
      D('storm','Gathering Storm','After a clean hit, attacks land more often and hit harder until the opponent answers.',{accuracy:.07,impact:2.6},['flurry','crossed'],{when:'streak'})
    ],
    net:[
      T('casting','Casting Hand','Clean hits drain a little of the opponent’s stamina.',{drain:1}),
      T('tangle','Tangle','A clean hit may tangle the opponent for the next exchange.',{snare:.42}),
      T('haulin','Haul In','More accurate, and hits harder, against a tired opponent.',{accuracy:.10,impact:2.4},{when:'foeTired'}),
      D('drawcord','Draw the Cord','Much more dangerous while the opponent is tangled.',{accuracy:.12,impact:4.2},['tangle'],{when:'foeTangled'})
    ],
    armor:[
      T('carried','Carried Weight','Attacks cost slightly less stamina.',{thrift:.25}),
      T('braced','Braced Plates','Softens every attack that gets through.',{soak:.4}),
      T('moving','Moving Weight','Costly attacks hit harder, and come more often.',{impact:1.4},{when:'heavy',style:{demand:1.2}}),
      D('bearthrough','Bear Through','Attacks cost the opponent stamina even when blocked.',{batter:1.5},['braced','moving'])
    ]
  };
  const BY_ID={};
  for(const [skill,[foundation,left,right,deep]] of Object.entries(TREES)){
    Object.assign(foundation,{skill,foundation:true,stages:FOUNDATION_SKILLS});
    for(const [t,other] of [[left,right],[right,left]])Object.assign(t,{skill,path:true,minSkill:PATH_SKILL,excludes:other.id});
    Object.assign(deep,{skill,path:true,deep:true,minSkill:DEEP_SKILL});
    for(const t of [foundation,left,right,deep])BY_ID[t.id]=t;
  }
  /* ---- Real moves ----
     needs   the move it grows out of; deep: needs more skill, like a deeper technique above
     says    a line from the training yard; does: what it does; best: what mastering it adds
     An attack has a cost (10 or more is a heavy attack), accuracy, impact and weight as in engine.js, and
       hit      accuracy added at Learned, Practiced and Mastered
       slip     how much of the opponent's guard is left against it; slipBest once mastered
       topple   added chance of a knockdown, by stage; drain: stamina it takes from whoever it hits
       drainBest, breaks, exposes, flows, feint: see where engine.js reads them
     Anything else has one effect, fx, with its strength at each stage. engine.js knows what each effect does.
     style   which way of fighting it belongs to, see STYLES */
  const M=(id,name,style,icon,says,does,best,more)=>({id,name,style,icon,says,desc:does,does,best,real:true,...more});
  const MOVES={
    secutor:{
      base:[
        M('thrust','Thrust','surgeon','sword','The point is always quicker than the edge.','A quick, cheap stab.','Slips past the shield, so it is blocked half as often.',{skill:'sword',cost:7,accuracy:0.115,impact:5,weight:13,hit:[0,.06,.14],slip:1,slipBest:0.85}),
        M('slash','Slash','whirlwind','power','Put your hips into it.','A harder cut that costs a little more stamina.','Leaves them winded: they lose stamina each time it lands.',{skill:'sword',cost:8,accuracy:0.075,impact:6.2,weight:11,hit:[0,.06,.14],drainBest:2,flows:true}),
        M('bash','Shield Bash','executioner','badge','A shield is a second fist.','Slams the shield into them. Little damage, but it drains stamina.','Breaks their guard, so your next attack cannot be blocked.',{skill:'shield',cost:8,accuracy:0.06,impact:2.8,weight:7,hit:[0,.06,.14],slip:.5,drain:4,breaks:.35,late:true})
      ],
      trees:{
        sword:[
          M('lunge','Lunging Thrust','surgeon','control','Nobody expects a man in armor to fly.','A long, heavy stab. If it misses, you are easier to hit.','A miss no longer leaves you open.',{cost:10,accuracy:0.05,impact:11.5,weight:8,hit:[0,.06,.14],exposes:true,needs:'thrust'}),
          M('overhead','Overhead Strike','executioner','strength','You only have to land it once.','One huge blow. Slow, tiring, and hard to land.','Even a block does not save them: it breaks their guard.',{cost:13,accuracy:0.02,impact:18,weight:8,hit:[0,.06,.14],breaksBlocked:true,needs:'slash'})
        ],
        defense:[
          M('riposte','Riposte','surgeon','counter','Let them come. Then they are close.','After a block, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'answer',at:[.15,.19,.24]}),
          M('deflect','Deflection','immovable','resilience','Let them pay for every swing.','Whoever you block loses stamina.','Once a match, turns away a heavy blow that would have landed.',{fx:'turn',at:[1,1.2,1.4]}),
          M('perfect','Perfect Counter','surgeon','dexterity','One answer. The right one.','A riposte may do double damage and turn the match your way.','A perfect counter also knocks them down.',{fx:'perfect',at:[.15,.19,.23],needs:'riposte',deep:true})
        ],
        awareness:[
          M('feint','Feint and Thrust','surgeon','scroll','Lie with your shoulder.','A false start, then a stab. It is rarely blocked.','Pulls their shield away, so your next attack cannot be blocked.',{cost:9,accuracy:0.045,impact:5,weight:11,hit:[0,.06,.14],slip:0.55,feint:true,breaks:.35}),
          M('deceptive','Deceptive Strike','surgeon','iq','Now lie with your eyes.','Your feints cut deeper.','Sometimes they are fooled completely and lose their next turn.',{fx:'fool',at:[1.5,2.3,3],needs:'feint',deep:true})
        ],
        control:[
          M('double','Double Cut','whirlwind','dual','The first one is only the introduction.','A slash that lands may flow into a second.','The second cut hits much harder.',{fx:'again',at:[.32,.44,.58],needs:'slash'}),
          M('relentless','Relentless Flurry','whirlwind','tire','Do not stop. Never stop.','After two cuts, three more may follow.','They are driven back and lose their next turn.',{fx:'storm',at:[.28,.35,.42],needs:'double',deep:true})
        ],
        shield:[
          M('pin','Shield Pin','immovable','net','Take the blade away and there is only a man.','After a block, may trap their weapon, and they lose their next turn.','You also strike while it is trapped.',{fx:'trap',at:[.06,.09,.13]}),
          M('breaker','Guard Break','executioner','power','First the door, then the house.','Hits much harder when their guard is broken.','And that attack never misses.',{fx:'crush',at:[5,7.5,10],needs:'bash',deep:true})
        ],
        conditioning:[
          M('wind','Second Wind','immovable','heal','Breathe. They cannot see that you are hurt.','Once a match, shakes off some damage in the break.','Works in both breaks.',{fx:'wind',at:[7,9,11]})
        ],
        footwork:[
          M('rise','Quick to Rise','immovable','sprout','The sand is only sand.','After a knockdown, may be back up at once.','Strikes whoever stood too close.',{fx:'rise',at:[.45,.65,.85]})
        ],
        armor:[
          M('check','Body Check','executioner','fall','Bronze is heavy. Let them carry it.','Full weight behind the shield. Often knocks them down, but costs a lot of stamina.','You strike once more while they are down.',{cost:12,accuracy:0.04,impact:7.5,weight:6,hit:[0,.06,.14],slip:0.8,topple:[.07,.10,.13],pounce:true,needs:'bash'})
        ]
      }
    }
  };
  /* A way of fighting follows from what somebody has mastered. ways: the disciplines a rival of that kind trains. */
  const STYLES={
    executioner:{name:'The Executioner',desc:'Breaks the guard, then ends it with one blow.',trains:['shield','sword','armor','conditioning']},
    surgeon:{name:'The Surgeon',desc:'Waits, answers, and punishes anybody reckless.',trains:['defense','sword','awareness','footwork']},
    immovable:{name:'The Immovable',desc:'Lets others tire themselves out against the shield.',trains:['defense','shield','conditioning','footwork']},
    whirlwind:{name:'The Whirlwind',desc:'Never one cut when there could be five.',trains:['control','sword','conditioning','awareness']}
  };
  for(const {base,trees} of Object.values(MOVES))for(const [skill,list] of [[null,base],...Object.entries(trees)])for(const t of list){
    if(skill)Object.assign(t,{skill,path:true,minSkill:t.deep?DEEP_SKILL:PATH_SKILL});
    if(t.needs)t.after=[t.needs];
    BY_ID[t.id]=t;
  }
  /* What fighters knew before their class had real moves, and what it became. The names stay readable in old matches. */
  const BECAME={secutor:{forge:'thrust',surge:'slash',rampart:'deflect',
    measured:'lunge',rolling:'double',lastcut:'overhead',answering:'riposte',unbroken:'deflect',planted:'perfect',opening:'feint',changeplan:'feint',pattern:'deceptive',
    closering:'double',workedge:'relentless',takedown:'relentless',press:'pin',highrim:'bash',turnshield:'breaker',reserves:'wind',faststart:'wind',secondwind:'wind',
    circling:'rise',firstin:'rise',sidestep:'riposte',braced:'check',moving:'check',bearthrough:'overhead'}};
  const FORMER={forge:'Forge',surge:'Surge',rampart:'Rampart'};
  return {TREES,MOVES,STYLES,BECAME,FORMER,BY_ID,NEED,FOUNDATION_SKILLS,PATH_SKILL,DEEP_SKILL,STAGE_SCALE};
});
