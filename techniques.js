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

   All names and numbers are provisional. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Techniques=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const FOUNDATION_SKILLS=[65,75,85], PATH_SKILL=70, DEEP_SKILL=80, STAGE_SCALE=[0,1,1.5,2];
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
      T('reserves','Deep Reserves','Attacks cost less stamina and stay more accurate when tired.',{thrift:2.5,accuracy:.08},{when:'tired'}),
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
      T('centre','Hold the Centre','Gains extra momentum from each clean score.',{momentum:1.5}),
      T('closering','Close the Ring','Hits harder when ahead on condition.',{impact:1.5},{when:'ahead'}),
      T('workedge','Work the Edge','Clean scores also drain the opponent’s stamina.',{drain:1.2}),
      D('takedown','Sweep the Legs','Clean scores knock the opponent down more often.',{topple:.012},['closering','workedge'])
    ],
    sword:[
      T('cleanline','Clean Line','Slightly more accurate, all match long.',{accuracy:.012}),
      T('measured','Measured Cut','Finds gaps, so attacks are blocked less often.',{pierce:.021}),
      T('rolling','Rolling Cuts','A clean score may flow into a second, lighter one.',{followup:.065}),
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
      T('pairedrhythm','Paired Rhythm','A clean score may be followed by the second blade.',{followup:.12}),
      T('flurry','Endless Flurry','Second-blade scores come much more often. Attacks more often.',{followup:.16},{style:{attack:1.12}}),
      T('crossed','Crossed Blades','A slightly firmer guard, and may answer back after blocking.',{block:.025,counter:.13}),
      D('storm','Gathering Storm','After a clean score, attacks land more often and hit harder until the opponent answers.',{accuracy:.07,impact:2.6},['flurry','crossed'],{when:'streak'})
    ],
    net:[
      T('casting','Casting Hand','Clean scores drain a little of the opponent’s stamina.',{drain:1}),
      T('tangle','Tangle','A clean score may tangle the opponent for the next exchange.',{snare:.42}),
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
  return {TREES,BY_ID,FOUNDATION_SKILLS,PATH_SKILL,DEEP_SKILL,STAGE_SCALE};
});
