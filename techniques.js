/* The moves of every class: pure data. The engine reads them, prices are in development.js, and
   nothing here depends on the browser or on particular fighters.

   A class has three base moves, and more under each skill it trains: attacks to choose from, and
   answers that follow by themselves in the right moment. All names and numbers are provisional. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Techniques=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const PATH_SKILL=70, DEEP_SKILL=80;
  // How much of its skill a move needs to be learned, practiced and mastered. move: the base moves.
  const NEED={path:[PATH_SKILL,76,84],deep:[DEEP_SKILL,85,90],move:[0,68,80]};
  const BY_ID={};
  /* needs   the move it grows out of; deep: needs more skill
     says    a line from the training yard; does: what it does; best: what mastering it adds
     An attack has a cost (10 or more is a heavy attack), accuracy, impact and weight as in engine.js, and
       hit      accuracy added at Learned, Practiced and Mastered
       slip     how much of the opponent's guard is left against it; slipBest once mastered
       topple   added chance of a knockdown, by stage; drain: stamina it takes from whoever it hits
       nets     chance to catch them in the net, by stage
       drainBest, breaks, exposes, flows, feint: see where engine.js reads them
     Anything else has one effect, fx, with its strength at each stage. engine.js knows what each effect does.
     late    a base move not known at the start
     style   which way of fighting it belongs to, see STYLES */
  const M=(id,name,style,icon,says,does,best,more)=>({id,name,style,icon,says,desc:does,does,best,...more});
  const MOVES={
    secutor:{
      base:[
        M('thrust','Thrust','surgeon','sword','The point is always quicker than the edge.','A quick, cheap stab.','Slips past the shield, so it is blocked less often.',{skill:'sword',cost:7,accuracy:0.115,impact:5.7,weight:13,hit:[0,.06,.14],slip:1,slipBest:0.85}),
        M('slash','Slash','whirlwind','power','Put your hips into it.','A harder cut that costs a little more stamina.','Leaves them winded: they lose stamina each time it lands.',{skill:'sword',cost:8,accuracy:0.075,impact:5.8,weight:11,hit:[0,.06,.14],drainBest:2,flows:true}),
        M('bash','Shield Bash','executioner','badge','A shield is a second fist.','Slams the shield into them. Little damage, but it drains stamina.','Breaks their guard, so your next attack cannot be blocked.',{skill:'shield',cost:8,accuracy:0.06,impact:3.2,weight:7,hit:[0,.06,.14],slip:.5,drain:4,breaks:.35,late:true})
      ],
      trees:{
        sword:[
          M('lunge','Lunging Thrust','surgeon','control','Nobody expects a man in armor to fly.','A long, heavy stab. If it misses, you are easier to hit.','A miss no longer leaves you open.',{cost:10,accuracy:0.06,impact:14,weight:8,hit:[0,.06,.14],exposes:true,needs:'thrust'}),
          M('overhead','Overhead Strike','executioner','strength','You only have to land it once.','One huge blow. Slow, tiring, and hard to land.','Even a block does not save them: it breaks their guard.',{cost:13,accuracy:0.035,impact:19,weight:8,hit:[0,.06,.14],breaksBlocked:true,needs:'slash'})
        ],
        defense:[
          M('riposte','Riposte','surgeon','counter','Let them come. Then they are close.','After a block, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'answer',at:[.2,.26,.34]}),
          M('deflect','Deflection','immovable','resilience','Let them pay for every swing.','Whoever you block loses stamina.','Once a match, turns away a heavy blow that would have landed.',{fx:'turn',at:[1,1.3,1.6]}),
          M('perfect','Perfect Counter','surgeon','dexterity','One answer. The right one.','A riposte may do double damage and turn the match your way.','A perfect counter also knocks them down.',{fx:'perfect',at:[.25,.32,.4],needs:'riposte',deep:true})
        ],
        awareness:[
          M('feint','Feint and Thrust','surgeon','scroll','Lie with your shoulder.','A false start, then a stab. It is rarely blocked.','Pulls their shield away, so your next attack cannot be blocked.',{cost:9,accuracy:0.045,impact:5,weight:11,hit:[0,.06,.14],slip:0.55,feint:true,breaks:.35}),
          M('deceptive','Deceptive Strike','surgeon','iq','Now lie with your eyes.','Your feints cut deeper.','Sometimes they are fooled completely and lose their next turn.',{fx:'fool',at:[2,3.2,4.5],needs:'feint',deep:true})
        ],
        control:[
          M('double','Double Cut','whirlwind','dual','The first one is only the introduction.','A slash that lands may flow into a second.','The second cut hits much harder.',{fx:'again',at:[.28,.37,.46],needs:'slash'}),
          M('relentless','Relentless Flurry','whirlwind','tire','Do not stop. Never stop.','After two cuts, three more may follow.','They are driven back and lose their next turn.',{fx:'storm',at:[.3,.4,.5],needs:'double',deep:true})
        ],
        shield:[
          M('pin','Shield Pin','immovable','net','Take the blade away and there is only a man.','After a block, may trap their weapon, and they lose their next turn.','You also strike while it is trapped.',{fx:'trap',at:[.13,.19,.27]}),
          M('breaker','Guard Break','executioner','power','First the door, then the house.','A shield bash opens their guard more often, and you hit much harder when it is open.','And that attack rarely misses.',{fx:'crush',at:[4,6,8],needs:'bash',deep:true})
        ],
        conditioning:[
          M('wind','Second Wind','immovable','heal','Breathe. They cannot see that you are hurt.','Once a match, shakes off some damage in the break.','Works in both breaks.',{fx:'wind',at:[9,13,16]})
        ],
        footwork:[
          M('rise','Quick to Rise','immovable','sprout','The sand is only sand.','After a knockdown, may be back up at once.','Strikes whoever stood too close.',{fx:'rise',at:[.45,.6,.75]})
        ],
        armor:[
          M('check','Body Check','executioner','fall','Bronze is heavy. Let them carry it.','Full weight behind the shield. Often knocks them down, but costs a lot of stamina.','You strike once more while they are down.',{cost:12,accuracy:0.04,impact:10,weight:6,hit:[0,.06,.14],slip:0.8,topple:[.07,.10,.13],pounce:true,needs:'bash'})
        ]
      }
    },
    bulwark:{
      base:[
        M('shortcut','Short Cut','oldguard','sword','Do not show the blade. Show the shield.','A quick cut from behind the great shield.','Comes from where they cannot see it, so it is blocked less often.',{skill:'sword',cost:7,accuracy:0.1,impact:5.2,weight:13,hit:[0,.06,.14],slip:1,slipBest:0.85}),
        M('shove','Tower Shove','ram','badge','It is not a wall. It is a door, and you are closing it.','Drives the tower shield into them. Little damage, but it drains stamina.','Breaks their guard, so your next attack cannot be blocked.',{skill:'shield',cost:8,accuracy:0.075,impact:2.8,weight:8,hit:[0,.06,.14],slip:.5,drain:3,breaks:.35}),
        M('lowcut','Low Cut','bastion','power','Everybody guards the head.','A cut under the shield rim, at the legs. It may knock them down.','Hurts the legs: they lose stamina each time it lands.',{skill:'sword',cost:8,accuracy:0.08,impact:6.8,weight:9,hit:[0,.06,.14],topple:[.02,.035,.05],drainBest:3,late:true})
      ],
      trees:{
        sword:[
          M('cleave','Heavy Cleave','ram','strength','When the door is open, bring the house down.','A slow, huge cut over the shield.','Even a block does not save them: it breaks their guard.',{cost:12,accuracy:0.045,impact:17.5,weight:8,hit:[0,.06,.14],breaksBlocked:true,needs:'shortcut'})
        ],
        shield:[
          M('ramming','Shield Ram','ram','fall','Three steps. Then nobody is standing there.','A full charge behind the tower shield. Often knocks them down, but costs a lot of stamina.','You strike once more while they are down.',{cost:12,accuracy:0.045,impact:11,weight:7,hit:[0,.06,.14],slip:0.7,topple:[.07,.10,.13],pounce:true,needs:'shove'}),
          M('wideopen','Wide Open','ram','net','You made the gap. Use it.','A tower shove opens their guard more often, and you hit much harder when it is open.','And that attack rarely misses.',{fx:'crush',at:[3.5,4.5,5.5],needs:'shove',deep:true})
        ],
        defense:[
          M('towerwall','Tower Wall','bastion','shield','Let them break their arms on it.','Whoever you block loses stamina.','Once a match, turns away a heavy blow that would have landed.',{fx:'turn',at:[.8,1,1.2]}),
          M('shortanswer','Short Answer','oldguard','counter','They always lean in to look.','After a block, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'answer',at:[.14,.17,.2]}),
          M('shutdoor','Shut the Door','oldguard','lock','Now the arm is on your side of the door.','After a block, may trap their arm behind the shield, and they lose their next turn.','You also strike while it is trapped.',{fx:'trap',at:[.09,.12,.15],needs:'shortanswer',deep:true})
        ],
        conditioning:[
          M('laststand','Last Stand','bastion','heal','Fall tomorrow.','Once a match, a blow that would finish you leaves you standing.','You strike back at once.',{fx:'stand',at:[12,15,18]})
        ],
        control:[
          M('slowmarch','Slow March','oldguard','endurance','One step for every blow you stop.','After a block, your next attack hits harder.','And it cannot be blocked.',{fx:'push',at:[.6,.9,1.2]})
        ],
        footwork:[
          M('rooted','Rooted','bastion','sprout','Grow there.','When a blow should knock you down, you may stay standing.','Always stays standing, and strikes whoever came too close.',{fx:'rise',at:[.55,.75,1]})
        ],
        awareness:[
          M('waitforit','Wait for It','oldguard','awareness','Not yet. Not yet. Now.','After a turn on guard or at rest, your next attack hits harder.','And they lose stamina when it lands.',{fx:'spring',at:[.6,.8,1]})
        ],
        armor:[
          M('letitring','Let It Ring','bastion','armor','A dent is only a story.','Heavy blows hurt you less.','And whoever lands one loses stamina.',{fx:'soak',at:[1.8,2.5,3.2]})
        ]
      }
    },
    vanguard:{
      base:[
        M('jab','Trident Jab','wasp','polearm','Three points. They only watch one.','A quick, cheap jab from far away.','Finds the gaps, so it is blocked less often.',{skill:'polearm',cost:6,accuracy:0.12,impact:5.1,weight:13,hit:[0,.06,.14],slip:1,slipBest:0.85}),
        M('netcast','Net Cast','fisherman','net','Throw it where they are going to be.','Throws the net. If it catches them, your next attack cannot be blocked.','Whoever is caught also loses their next turn.',{skill:'net',cost:8,accuracy:0.08,impact:2.4,weight:9,hit:[0,.06,.14],slip:.7,nets:[.35,.45,.5]}),
        M('netlash','Net Lash','wasp','tire','It has lead in the hem. Remind them.','Whips the weighted net at them. Little damage, but it drains stamina.','Pulls their guard down, so your next attack cannot be blocked.',{skill:'net',cost:7,accuracy:0.09,impact:3.8,weight:6,hit:[0,.06,.14],drain:4,breaks:.35,late:true})
      ],
      trees:{
        polearm:[
          M('longthrust','Long Thrust','harpooner','control','Farther than they think. Always farther.','A long, heavy thrust. If it misses, you are easier to hit.','A miss no longer leaves you open.',{cost:10,accuracy:0.1,impact:14,weight:8,hit:[0,.06,.14],exposes:true,needs:'jab'}),
          M('harpoon','Harpoon','harpooner','strength','A big fish needs a big spear.','Both hands, the whole body, one huge thrust. Tiring, and hard to land.','Even a block does not save them: it breaks their guard.',{cost:13,accuracy:0.06,impact:20,weight:7,hit:[0,.06,.14],breaksBlocked:true,needs:'longthrust'})
        ],
        net:[
          M('dragdown','Drag Down','fisherman','fall','Pull the sand out from under them.','Hooks the net around their legs and pulls. Often knocks them down.','You strike once more while they are down.',{cost:11,accuracy:0.05,impact:9,weight:7,hit:[0,.06,.14],slip:.7,topple:[.07,.10,.13],pounce:true,needs:'netcast'}),
          M('haulthem','Haul Them In','fisherman','power','Now they come to you.','Hits much harder when they are caught or their guard is down.','And that attack rarely misses.',{fx:'crush',at:[5,7.5,10.5],needs:'netcast',deep:true})
        ],
        footwork:[
          M('outofreach','Out of Reach','wasp','footwork','Be somewhere else.','You are harder to hit.','Whoever misses you loses stamina.',{fx:'away',at:[.02,.03,.04]}),
          M('stepsting','Step and Sting','wasp','counter','They swing. You are already behind the swing.','When they miss, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'slip',at:[.2,.28,.37]})
        ],
        awareness:[
          M('falsecast','False Cast','harpooner','scroll','Every eye follows the net.','Swings the net, then stabs. It is rarely blocked.','Pulls their guard away, so your next attack cannot be blocked.',{cost:9,accuracy:0.035,impact:4.8,weight:9,hit:[0,.06,.14],slip:0.55,feint:true,breaks:.35}),
          M('emptynet','The Empty Net','harpooner','iq','They flinch at nothing. Then it is not nothing.','Your False Cast cuts deeper.','Sometimes they are fooled completely and lose their next turn.',{fx:'fool',at:[2.5,4,5.5],needs:'falsecast',deep:true})
        ],
        defense:[
          M('catchblade','Catch the Blade','fisherman','dexterity','There is room for a sword between the points.','After a block, may catch their weapon between the prongs, and they lose their next turn.','You also strike while it is caught.',{fx:'trap',at:[.16,.23,.31]})
        ],
        conditioning:[
          M('freshlegs','Fresh Legs','wasp','speed','Run in the morning so you can stand in the evening.','Gets more stamina back in the break.','The first attack of each new round rarely misses.',{fx:'legs',at:[6,9,12]})
        ],
        control:[
          M('keepdistance','Keep the Distance','harpooner','resilience','Two arms and a trident. That is how close they get.','When you strike first and it lands, they may not reach you at all in that turn.','They are driven back and lose stamina too.',{fx:'hold',at:[.22,.32,.42]})
        ]
      }
    },
    thraex:{
      base:[
        M('hookcut','Hooked Cut','fox','sword','The blade is bent because the way in is bent.','A quick cut that bends around the shield.','Goes right around the shield, so it is rarely blocked.',{skill:'sword',cost:7,accuracy:0.09,impact:4.8,weight:13,hit:[0,.06,.14],slip:0.9,slipBest:0.65}),
        M('backhand','Backhand Slash','viper','power','They forget it cuts on the way back.','A harder cut that costs a little more stamina.','Leaves them winded: they lose stamina each time it lands.',{skill:'sword',cost:8,accuracy:0.07,impact:6.6,weight:11,hit:[0,.06,.14],drainBest:2,flows:true}),
        M('smallshield','Shield Punch','reaper','badge','Small shield, small swing, big nose.','Punches with the small shield. Little damage, but it drains stamina.','Breaks their guard, so your next attack cannot be blocked.',{skill:'shield',cost:7,accuracy:0.065,impact:3.6,weight:7,hit:[0,.06,.14],slip:.6,drain:3,breaks:.35,late:true})
      ],
      trees:{
        sword:[
          M('overtop','Over the Top','reaper','strength','Up, over, and down behind the wall.','A heavy cut that reaches over the shield. It is rarely blocked.','Even a block does not save them: it breaks their guard.',{cost:12,accuracy:0.03,impact:15,weight:8,hit:[0,.06,.14],slip:.5,breaksBlocked:true,needs:'hookcut'}),
          M('hamstring','Hamstring','reaper','fall','Nobody fights well on one leg.','A heavy cut at the back of the leg. Often knocks them down.','You strike once more while they are down.',{cost:11,accuracy:0.06,impact:10,weight:7,hit:[0,.06,.14],topple:[.06,.09,.12],pounce:true,needs:'backhand'})
        ],
        shield:[
          M('glance','Glancing Shield','fox','shield','You do not stop a bull. You turn it.','Whoever you block loses stamina.','Once a match, turns away a heavy blow that would have landed.',{fx:'turn',at:[1,1.3,1.6]})
        ],
        awareness:[
          M('falseangle','False Angle','fox','scroll','Start one cut. Finish another.','Begins high and ends low. It is rarely blocked.','Pulls their shield away, so your next attack cannot be blocked.',{cost:9,accuracy:0.04,impact:4.8,weight:10,hit:[0,.06,.14],slip:0.5,feint:true,breaks:.35}),
          M('blindside','Blind Side','fox','iq','There is a place they cannot see. Live there.','Your False Angle cuts deeper.','Sometimes they are fooled completely and lose their next turn.',{fx:'fool',at:[1.4,2.2,3],needs:'falseangle',deep:true})
        ],
        control:[
          M('openvein','Open Vein','viper','heal','It is a small cut. Give it time.','An attack that lands may leave them bleeding for a while.','The wound bleeds until the end of the round.',{fx:'bleed',at:[.12,.165,.21]}),
          M('salt','Salt in the Wound','viper','tire','You know where it hurts. Everybody does.','Hits harder while they are bleeding.','And each hit then takes stamina too.',{fx:'salt',at:[2.4,3.6,4.8],needs:'openvein',deep:true})
        ],
        defense:[
          M('quickreturn','Quick Return','fox','counter','Short shield, short answer.','After a block, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'answer',at:[.22,.29,.38]})
        ],
        footwork:[
          M('slipcut','Slip and Cut','viper','footwork','Let the blade pass. Then leave your own.','When they miss, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'slip',at:[.10,.14,.18]})
        ],
        conditioning:[
          M('faststrike','First Blood','reaper','speed','The crowd is still sitting down.','Hits harder in the first round.','And nearly always moves first in it.',{fx:'start',at:[1.9,2.9,4]})
        ]
      }
    },
    dimachaerus:{
      base:[
        M('leftright','Left and Right','tempest','dual','They can only look at one.','Two quick cuts, one from each side.','The second one slips through, so it is blocked less often.',{skill:'dual',cost:7,accuracy:0.08,impact:5.1,weight:13,hit:[0,.06,.14],slip:1,slipBest:0.85,flows:true}),
        M('crosscut','Cross Cut','butcher','power','Draw a cross. Stand in the middle.','A harder cut with both blades at once.','Leaves them winded: they lose stamina each time it lands.',{skill:'dual',cost:8,accuracy:0.055,impact:7,weight:11,hit:[0,.06,.14],drainBest:2}),
        M('hiltpunch','Hilt Punch','mirrorman','badge','The other end works too.','A short punch with the hilt. Little damage, but it drains stamina.','Breaks their guard, so your next attack cannot be blocked.',{skill:'dual',cost:7,accuracy:0.065,impact:4.4,weight:7,hit:[0,.06,.14],slip:.6,drain:3,breaks:.35,late:true})
      ],
      trees:{
        dual:[
          M('scissor','Scissor Cut','butcher','strength','Close the shears.','Both blades close from both sides. Slow, tiring, and huge.','Even a block does not save them: it breaks their guard.',{cost:13,accuracy:0.03,impact:17.5,weight:8,hit:[0,.06,.14],breaksBlocked:true,needs:'crosscut'}),
          M('spinning','Spinning Blades','tempest','control','Do not get dizzy. Make them dizzy.','A full turn with both blades out. If it misses, you are easier to hit.','A miss no longer leaves you open.',{cost:11,accuracy:0.08,impact:14.5,weight:8,hit:[0,.06,.14],exposes:true,needs:'leftright'}),
          M('gathering','Gathering Storm','butcher','sun','The first drop is never the worst one.','Every hit without an answer makes the next one harder.','From the third on, each hit also takes stamina.',{fx:'streak',at:[2.5,4.2,6],deep:true,needs:'crosscut'})
        ],
        control:[
          M('thirdcut','The Third Cut','tempest','tire','They count to two. Everybody does.','Left and Right may flow into a third cut.','The third cut hits much harder.',{fx:'again',at:[.34,.47,.62],needs:'leftright'}),
          M('tempest','Tempest','tempest','star','Now let go.','After a third cut, a whole storm may follow.','They are driven back and lose their next turn.',{fx:'storm',at:[.45,.56,.7],needs:'thirdcut',deep:true})
        ],
        defense:[
          M('bladecatch','Catch and Twist','mirrorman','net','Cross them. Now turn your wrists.','After a block, may trap their weapon between the blades, and they lose their next turn.','You also strike while it is trapped.',{fx:'trap',at:[.16,.23,.31]}),
          M('otherhand','The Other Hand','mirrorman','counter','One blade says no. The other says goodbye.','After a block, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'answer',at:[.25,.34,.45]}),
          M('mirrorcut','Mirror Cut','mirrorman','dexterity','Give it back exactly as it came.','A strike back may do double damage and turn the match your way.','It also knocks them down.',{fx:'perfect',at:[.3,.4,.5],needs:'otherhand',deep:true})
        ],
        awareness:[
          M('onelies','One Lies, One Cuts','mirrorman','scroll','Teach your left hand to lie.','One blade pretends, the other cuts. It is rarely blocked.','Pulls their guard away, so your next attack cannot be blocked.',{cost:9,accuracy:0.035,impact:6,weight:9,hit:[0,.06,.14],slip:0.55,feint:true,breaks:.35})
        ],
        footwork:[
          M('stepinside','Step Inside','tempest','footwork','The safest place is right in front of them.','When they miss, may strike straight back.','They are thrown off balance and lose their next turn.',{fx:'slip',at:[.19,.27,.38]})
        ],
        conditioning:[
          M('bloodup','Blood Up','butcher','heal','Good. Now you are angry.','Hits harder once you are down to half condition.','And attacks then cost less stamina.',{fx:'blood',at:[2,3.1,4.2]})
        ]
      }
    },
    hoplomachus:{
      base:[
        M('spearthrust','Spear Thrust','gatekeeper','polearm','Long arm, short argument.','A quick thrust from far away.','Finds the gaps, so it is blocked less often.',{skill:'polearm',cost:7,accuracy:0.1,impact:4.6,weight:13,hit:[0,.06,.14],slip:1,slipBest:0.85}),
        M('highthrust','High Thrust','hunter','power','Over the rim. There is always a face there.','A harder thrust over the shield.','Leaves them winded: they lose stamina each time it lands.',{skill:'polearm',cost:8,accuracy:0.065,impact:7.3,weight:11,hit:[0,.06,.14],slip:.85,drainBest:2}),
        M('roundpunch','Round Shield Punch','phalanx','badge','Bronze is a good teacher.','Punches with the bronze shield. Little damage, but it drains stamina.','Breaks their guard, so your next attack cannot be blocked.',{skill:'shield',cost:8,accuracy:0.065,impact:2.6,weight:7,hit:[0,.06,.14],slip:.5,drain:4,breaks:.35,late:true})
      ],
      trees:{
        polearm:[
          M('fullstretch','Full Stretch','hunter','control','Reach until your heel leaves the sand.','A long, heavy thrust. If it misses, you are easier to hit.','A miss no longer leaves you open.',{cost:10,accuracy:0.09,impact:15.5,weight:8,hit:[0,.06,.14],exposes:true,needs:'spearthrust'}),
          M('spearcast','Spear Cast','hunter','strength','You carry a second one. They forget that.','Throws the spear with everything you have. Huge, tiring, and hard to land.','Even a block does not save them: it breaks their guard.',{cost:13,accuracy:0.09,impact:21,weight:7,hit:[0,.06,.14],breaksBlocked:true,needs:'highthrust'})
        ],
        shield:[
          M('roundwall','Round Wall','phalanx','shield','No corners, nothing to hold.','Whoever you block loses stamina.','Once a match, turns away a heavy blow that would have landed.',{fx:'turn',at:[.8,1.1,1.4]}),
          M('shieldrush','Shield Rush','phalanx','fall','Your grandfathers won wars like this.','Runs them over behind the round shield. Often knocks them down, but costs a lot of stamina.','You strike once more while they are down.',{cost:12,accuracy:0.045,impact:9.5,weight:6,hit:[0,.06,.14],slip:.8,topple:[.07,.10,.13],pounce:true,needs:'roundpunch'})
        ],
        control:[
          M('atbay','Keep at Bay','gatekeeper','resilience','Nobody comes through this gate.','When you strike first and it lands, they may not reach you at all in that turn.','They are driven back and lose stamina too.',{fx:'hold',at:[.12,.165,.21]}),
          M('behindpoint','Behind the Point','gatekeeper','speed','The first word is worth ten.','Hits harder when you strike first.','And knocks them down more often.',{fx:'first',at:[1.2,1.9,2.6],needs:'atbay',deep:true})
        ],
        defense:[
          M('dagger','Dagger Inside','phalanx','counter','When they are past the spear, they think they are safe.','After a block, may strike back with the dagger.','They are thrown off balance and lose their next turn.',{fx:'answer',at:[.16,.2,.25]}),
          M('betweenplates','Between the Plates','phalanx','dexterity','There is always a gap. It is this wide.','The dagger may do double damage and turn the match your way.','It also knocks them down.',{fx:'perfect',at:[.25,.32,.4],needs:'dagger',deep:true})
        ],
        awareness:[
          M('lowhigh','Low, Then High','hunter','scroll','Look at their feet. Strike at their face.','Points low, thrusts high. It is rarely blocked.','Pulls their guard away, so your next attack cannot be blocked.',{cost:9,accuracy:0.05,impact:6.2,weight:9,hit:[0,.06,.14],slip:0.55,feint:true,breaks:.35})
        ],
        conditioning:[
          M('longbreath','Long Breath','phalanx','heal','In through the nose. Out through the enemy.','Once a match, shakes off some damage in the break.','Works in both breaks.',{fx:'wind',at:[8,10,12]})
        ],
        footwork:[
          M('stepback','One Step Back','gatekeeper','footwork','One. Not two.','You are harder to hit.','Whoever misses you loses stamina.',{fx:'away',at:[.01,.016,.022]})
        ]
      }
    }
  };
  /* A way of fighting follows from what somebody has mastered. bold: suits a bold nature rather than a careful one.
     trains: the disciplines a rival of that kind trains. */
  const STYLES={
    executioner:{of:'secutor',bold:true,name:'The Executioner',desc:'Breaks the guard, then ends it with one blow.',trains:['shield','sword','armor','conditioning']},
    surgeon:{of:'secutor',bold:false,name:'The Surgeon',desc:'Waits, answers, and punishes anybody reckless.',trains:['defense','sword','awareness','footwork']},
    immovable:{of:'secutor',bold:false,name:'The Immovable',desc:'Lets others tire themselves out against the shield.',trains:['defense','shield','conditioning','footwork']},
    whirlwind:{of:'secutor',bold:true,name:'The Whirlwind',desc:'Never one cut when there could be five.',trains:['control','sword','conditioning','awareness']},
    ram:{of:'bulwark',bold:true,name:'The Battering Ram',desc:'The tower shield is the weapon. The blade only finishes the work.',trains:['shield','sword','control','conditioning']},
    oldguard:{of:'bulwark',bold:false,name:'The Old Guard',desc:'Stops the blow, takes a step, and answers it.',trains:['defense','sword','control','awareness']},
    bastion:{of:'bulwark',bold:false,name:'The Bastion',desc:'Nobody has knocked it over yet, and many have tried.',trains:['defense','armor','conditioning','footwork']},
    fisherman:{of:'vanguard',bold:true,name:'The Fisherman',desc:'First the net. After that there is no hurry.',trains:['net','defense','polearm','conditioning']},
    wasp:{of:'vanguard',bold:false,name:'The Wasp',desc:'Never where the blow lands, and always leaves a sting.',trains:['footwork','polearm','conditioning','net']},
    harpooner:{of:'vanguard',bold:true,name:'The Harpooner',desc:'Keeps them at the end of the trident, then drives it home.',trains:['polearm','awareness','control','footwork']},
    viper:{of:'thraex',bold:true,name:'The Viper',desc:'One small wound, and then time does the rest.',trains:['control','footwork','sword','awareness']},
    fox:{of:'thraex',bold:false,name:'The Fox',desc:'The cut never comes from where it began.',trains:['awareness','sword','shield','defense']},
    reaper:{of:'thraex',bold:true,name:'The Reaper',desc:'Cuts the legs away early and does not wait for the bell.',trains:['sword','conditioning','shield','control']},
    tempest:{of:'dimachaerus',bold:true,name:'The Tempest',desc:'Two blades, and never a pause between them.',trains:['control','dual','footwork','conditioning']},
    butcher:{of:'dimachaerus',bold:true,name:'The Butcher',desc:'Every cut is harder than the last one.',trains:['dual','conditioning','control','awareness']},
    mirrorman:{of:'dimachaerus',bold:false,name:'The Mirror',desc:'Whatever you do comes straight back.',trains:['defense','awareness','dual','footwork']},
    gatekeeper:{of:'hoplomachus',bold:false,name:'The Gatekeeper',desc:'Nobody gets past the point of the spear.',trains:['control','footwork','polearm','awareness']},
    hunter:{of:'hoplomachus',bold:true,name:'The Hunter',desc:'One long thrust is all it takes.',trains:['polearm','awareness','control','conditioning']},
    phalanx:{of:'hoplomachus',bold:false,name:'The Phalanx',desc:'Shield first, dagger second, and still breathing at the end.',trains:['defense','shield','conditioning','polearm']}
  };
  for(const {base,trees} of Object.values(MOVES))for(const [skill,list] of [[null,base],...Object.entries(trees)])for(const t of list){
    if(skill)Object.assign(t,{skill,path:true});
    BY_ID[t.id]=t;
  }
  // What fighters knew before their class had real moves, and what it became.
  const BECAME={
    secutor:{forge:'thrust',surge:'slash',rampart:'deflect',
      measured:'lunge',rolling:'double',lastcut:'overhead',answering:'riposte',unbroken:'deflect',planted:'perfect',opening:'feint',changeplan:'feint',pattern:'deceptive',
      closering:'double',workedge:'relentless',takedown:'relentless',press:'pin',highrim:'bash',turnshield:'breaker',reserves:'wind',faststart:'wind',secondwind:'wind',
      circling:'rise',firstin:'rise',sidestep:'riposte',braced:'check',moving:'check',bearthrough:'overhead'},
    bulwark:{bronze:'shortcut',anchor:'shove',citadel:'towerwall',
      measured:'lowcut',rolling:'lowcut',lastcut:'cleave',answering:'shortanswer',unbroken:'towerwall',planted:'shutdoor',opening:'waitforit',changeplan:'waitforit',pattern:'waitforit',
      closering:'slowmarch',workedge:'slowmarch',takedown:'cleave',press:'towerwall',highrim:'ramming',turnshield:'wideopen',reserves:'laststand',faststart:'laststand',secondwind:'laststand',
      circling:'rooted',firstin:'rooted',sidestep:'shortanswer',braced:'letitring',moving:'letitring',bearthrough:'cleave'},
    vanguard:{spark:'jab',tide:'netcast',drift:'outofreach',
      circling:'outofreach',firstin:'stepsting',sidestep:'stepsting',answering:'catchblade',unbroken:'catchblade',planted:'catchblade',opening:'falsecast',changeplan:'falsecast',pattern:'emptynet',
      closering:'keepdistance',workedge:'keepdistance',takedown:'dragdown',reserves:'freshlegs',faststart:'freshlegs',secondwind:'freshlegs',
      keepaway:'keepdistance',drivepoint:'longthrust',chase:'harpoon',tangle:'netlash',haulin:'dragdown',drawcord:'haulthem'},
    thraex:{arc:'hookcut',prism:'backhand',veil:'glance',
      measured:'overtop',rolling:'hamstring',lastcut:'overtop',answering:'quickreturn',unbroken:'quickreturn',planted:'quickreturn',opening:'falseangle',changeplan:'falseangle',pattern:'blindside',
      closering:'openvein',workedge:'openvein',takedown:'salt',press:'glance',highrim:'smallshield',turnshield:'smallshield',reserves:'faststrike',faststart:'faststrike',secondwind:'faststrike',
      circling:'slipcut',firstin:'slipcut',sidestep:'slipcut'},
    dimachaerus:{echo:'leftright',flare:'crosscut',mirror:'bladecatch',
      answering:'otherhand',unbroken:'bladecatch',planted:'mirrorcut',opening:'onelies',changeplan:'onelies',pattern:'onelies',
      closering:'thirdcut',workedge:'thirdcut',takedown:'tempest',flurry:'spinning',crossed:'bladecatch',storm:'gathering',reserves:'bloodup',faststart:'bloodup',secondwind:'bloodup',
      circling:'stepinside',firstin:'stepinside',sidestep:'stepinside'},
    hoplomachus:{orbit:'spearthrust',crest:'highthrust',haven:'roundwall',
      answering:'dagger',unbroken:'roundwall',planted:'betweenplates',opening:'lowhigh',changeplan:'lowhigh',pattern:'lowhigh',
      closering:'atbay',workedge:'atbay',takedown:'behindpoint',press:'roundwall',highrim:'roundpunch',turnshield:'shieldrush',reserves:'longbreath',faststart:'longbreath',secondwind:'longbreath',
      circling:'stepback',firstin:'stepback',sidestep:'dagger',keepaway:'stepback',drivepoint:'fullstretch',chase:'spearcast'}
  };
  // The names stay readable in old matches; the tier says what each one cost.
  const FORMER={};
  for(const [tier,names] of Object.entries({
    foundation:{lightstep:'Light Step',setguard:'Set Guard',steadybreath:'Steady Breath',reading:'Read the Exchange',centre:'Hold the Centre',cleanline:'Clean Line',shieldwall:'Shield Wall',longmeasure:'Long Measure',pairedrhythm:'Paired Rhythm',casting:'Casting Hand',carried:'Carried Weight'},
    path:{circling:'Circling Path',firstin:'First In',answering:'Answering Guard',unbroken:'Unbroken Guard',reserves:'Deep Reserves',faststart:'Fast Start',opening:'Find the Opening',changeplan:'Change of Plan',closering:'Close the Ring',workedge:'Work the Edge',measured:'Measured Cut',rolling:'Rolling Cuts',press:'Shield Press',highrim:'High Rim',keepaway:'Keep Away',drivepoint:'Driving Point',flurry:'Endless Flurry',crossed:'Crossed Blades',tangle:'Tangle',haulin:'Haul In',braced:'Braced Plates',moving:'Moving Weight'},
    deep:{sidestep:'Slip and Strike',planted:'Planted Feet',secondwind:'Second Wind',pattern:'Read the Pattern',takedown:'Sweep the Legs',lastcut:'Last Cut',turnshield:'Turn the Shield',chase:'Make Them Chase',storm:'Gathering Storm',drawcord:'Draw the Cord',bearthrough:'Bear Through'},
    move:{forge:'Forge',surge:'Surge',rampart:'Rampart',bronze:'Bronze Rhythm',anchor:'Anchor',citadel:'Citadel',spark:'Silver Spark',tide:'Turning Tide',drift:'Ember Drift',arc:'Copper Arc',prism:'Prism',veil:'Veil',echo:'Twin Echo',flare:'Flare',mirror:'Mirror',orbit:'Orbit',crest:'Crest',haven:'Haven'}
  }))for(const [id,name] of Object.entries(names))FORMER[id]={name,tier};
  return {MOVES,STYLES,BECAME,FORMER,BY_ID,NEED,PATH_SKILL,DEEP_SKILL};
});
