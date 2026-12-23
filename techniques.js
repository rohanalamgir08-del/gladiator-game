/* Discipline trees: pure data. Every discipline has one foundation, which
   grows by itself with the skill, and two techniques (paths) to buy. The engine reads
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
  const FOUNDATION_SKILLS=[65,75,85], PATH_SKILL=70, STAGE_SCALE=[0,1,1.5,2];
  const T=(id,name,desc,effects,extra={})=>({id,name,desc,effects,...extra});
  const TREES={
    footwork:[
      T('lightstep','Light Step','A little harder to reach, all match long.',{evade:.015}),
      T('circling','Circling Path','Slips away from costly attacks. Guards more often.',{evade:.05},{when:'foeHeavy',style:{guard:1.15}}),
      T('firstin','First In','Moves first more often. Attacks more often.',{initiative:.08},{style:{attack:1.12}})
    ],
    defense:[
      T('setguard','Set Guard','A slightly firmer guard, all match long.',{block:.015}),
      T('answering','Answering Guard','May answer straight back after blocking.',{counter:.11}),
      T('unbroken','Unbroken Guard','Guard stays strong when stamina is low.',{block:.08},{when:'tired'})
    ],
    conditioning:[
      T('steadybreath','Steady Breath','Recovers a little more when regrouping.',{recovery:3}),
      T('reserves','Deep Reserves','Attacks cost less stamina when tired.',{thrift:1.8},{when:'tired'}),
      T('faststart','Fast Start','Hits harder in the first eight exchanges. Attacks more often.',{impact:.7},{when:'opening',style:{attack:1.1}})
    ],
    awareness:[
      T('reading','Read the Exchange','Slightly more accurate, all match long.',{accuracy:.012}),
      T('opening','Find the Opening','Much more accurate against a guarding or resting opponent.',{accuracy:.055},{when:'foeIdle'}),
      T('changeplan','Change of Plan','More accurate, and hits harder, when behind on condition.',{accuracy:.025,impact:.35},{when:'behind'})
    ],
    control:[
      T('centre','Hold the Centre','Gains extra momentum from each clean score.',{momentum:1.5}),
      T('closering','Close the Ring','Hits harder when ahead on condition.',{impact:1},{when:'ahead'}),
      T('workedge','Work the Edge','Clean scores also drain the opponent’s stamina.',{drain:1.2})
    ],
    sword:[
      T('cleanline','Clean Line','Slightly more accurate, all match long.',{accuracy:.012}),
      T('measured','Measured Cut','Finds gaps, so attacks are blocked less often.',{pierce:.021}),
      T('rolling','Rolling Cuts','A clean score may flow into a second, lighter one.',{followup:.065})
    ],
    shield:[
      T('shieldwall','Shield Wall','A slightly firmer guard, all match long.',{block:.008}),
      T('press','Shield Press','Blocking drains the attacker’s stamina and momentum.',{blockdrain:1}),
      T('highrim','High Rim','Softens costly attacks that get through.',{soak:.6},{when:'foeHeavy'})
    ],
    polearm:[
      T('longmeasure','Long Measure','More accurate when moving first.',{accuracy:.035},{when:'first'}),
      T('keepaway','Keep Away','Harder to reach while still fresh. Guards more often.',{evade:.028},{when:'fresh',style:{guard:1.1}}),
      T('drivepoint','Driving Point','Hits harder when moving first.',{impact:.9},{when:'first'})
    ],
    dual:[
      T('pairedrhythm','Paired Rhythm','A clean score may be followed by the second blade.',{followup:.12}),
      T('flurry','Endless Flurry','Second-blade scores come much more often. Attacks more often.',{followup:.16},{style:{attack:1.12}}),
      T('crossed','Crossed Blades','A slightly firmer guard, and may answer back after blocking.',{block:.025,counter:.13})
    ],
    net:[
      T('casting','Casting Hand','Clean scores drain a little of the opponent’s stamina.',{drain:1}),
      T('tangle','Tangle','A clean score may tangle the opponent for the next exchange.',{snare:.28}),
      T('haulin','Haul In','More accurate, and hits harder, against a tired opponent.',{accuracy:.05,impact:.9},{when:'foeTired'})
    ],
    armor:[
      T('carried','Carried Weight','Attacks cost slightly less stamina.',{thrift:.25}),
      T('braced','Braced Plates','Softens every attack that gets through.',{soak:.22}),
      T('moving','Moving Weight','Costly attacks hit harder, and come more often.',{impact:.6},{when:'heavy',style:{demand:1.2}})
    ]
  };
  const BY_ID={};
  for(const [skill,[foundation,left,right]] of Object.entries(TREES)){
    Object.assign(foundation,{skill,foundation:true,stages:FOUNDATION_SKILLS});
    for(const [t,other] of [[left,right],[right,left]])Object.assign(t,{skill,path:true,minSkill:PATH_SKILL,excludes:other.id});
    for(const t of [foundation,left,right])BY_ID[t.id]=t;
  }
  return {TREES,BY_ID,FOUNDATION_SKILLS,PATH_SKILL,STAGE_SCALE};
});
