/* What the words and numbers of the game mean, in one place: {name, text, helps, page}.
   Shown in the small box on a tap (info-view.js) and listed in the Guide (guide-view.js).
   helps are the ways a high number helps in a match. Their effects are formulas in styles.js,
   so change them together. page is the page of the Guide with more. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Terms=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const ATTRIBUTES={
    power:{name:'Power',text:'How hard they hit.',helps:['Every hit takes more condition']},
    speed:{name:'Speed',text:'How quick they are on their feet.',helps:['Steps away from attacks more easily','Starts first when both want to','Decides the distance more often']},
    endurance:{name:'Endurance',text:'How long they last.',helps:['Every move costs less stamina','Gets more stamina back between rounds','Needs less rest after a match']},
    resilience:{name:'Resilience',text:'How much they can take.',helps:['Hits take less condition','Harder to knock down','Stands firm better','Yields less often']},
    strength:{name:'Strength',text:'How well they handle weight.',helps:['Smashes land more often','Stands firm better','Blocks a little better']},
    dexterity:{name:'Dexterity',text:'How exact their hands are.',helps:['Cuts and thrusts land more often','Counters better']},
    iq:{name:'Combat IQ',text:'How well they think in a fight.',helps:['Picks attacks that suit the opponent','Picks the right answer more often','Drops what does not work, and reads habits','Follows your orders more closely']}
  };
  const SKILLS={
    footwork:{name:'Footwork',text:'Where to stand, and when to move.',helps:['Steps away from attacks more easily','Decides the distance more often']},
    defense:{name:'Defense',text:'Guarding against a blow.',helps:['Blocks better','Every answer gets a little better']},
    conditioning:{name:'Conditioning',text:'Hours of hard training.',helps:['Every move costs less stamina','Gets more stamina back']},
    awareness:{name:'Combat awareness',text:'Seeing what comes next.',helps:['Counters better','Reads the opponent sooner']},
    control:{name:'Arena control',text:'Making the opponent fight where they do not want to.',helps:['Decides the distance more often','Attacks land more often and leave fewer openings']},
    sword:{name:'Swordsmanship',text:'The skill with a sword.',helps:['Sword moves land more often']},
    shield:{name:'Shield handling',text:'The skill with a shield.',helps:['Blocks better','Shield moves land more often']},
    polearm:{name:'Polearm mastery',text:'The skill with a spear or trident.',helps:['Spear and trident moves land more often']},
    dual:{name:'Dual wielding',text:'The skill with a sword in each hand.',helps:['Moves with two swords land more often']},
    net:{name:'Net mastery',text:'The skill with a net.',helps:['Net moves land more often']},
    armor:{name:'Heavy armor mastery',text:'The skill of moving and turning blows in armor.',helps:['Hits take less condition','Stands firm better']}
  };
  const WORDS={
    condition:{name:'Condition',text:'How much more a fighter can take. Hits lower it, and it does not come back during a match. At 0 the match is over. At 15 or less the umpire may stop it.',page:'match'},
    stamina:{name:'Stamina',text:'Breath. Every move costs some. A tired fighter lands less and is easier to hit. Waiting and the break between rounds bring some back.',page:'match'},
    momentum:{name:'Momentum',text:'Who has the upper hand. Landing an attack or answering one well raises it. With more of it a fighter leads more often, lands more often and decides the distance. It slips away quickly.',page:'match'},
    overall:{name:'Overall',text:'How good a fighter is today, from 0 to 99. About six tenths are the body, their attributes. The rest is craft, their skills and techniques. It does not say whom they suit: that depends on how both fight.',page:'numbers'},
    stars:{name:'Stars',text:'Overall at a glance. Bright stars are for today and pale ones for what they could become. A question mark means nobody has scouted them.',page:'numbers'},
    potential:{name:'Potential',text:'About the best overall this fighter can expect to reach. It moves with their results while they are young. A range means nobody has scouted them.',page:'numbers'},
    peak:{name:'Best overall',text:'The highest overall they have ever had.',page:'numbers'},
    elo:{name:'Elo',text:'How well a fighter has done, from results alone. Beating somebody strong is worth more. The highest ranked get the title matches.',page:'numbers'},
    popularity:{name:'Popularity',text:'How much the crowd likes this fighter, from 0 to 100. Popular fighters bring in more money, and ask for more pay. The word beside it says what they are known for.',page:'numbers'},
    circuit:{name:'Level',text:'Where a fighter stands on the road: the Pits, the provincial arenas, the grand arenas or the Colosseum. One qualifying match leads to the next, and too many defeats lead back.',page:'events'},
    xp:{name:'XP',text:'What a fighter has learned. Spend it on attributes, skills and techniques. Matches bring it, and strong opponents teach more than weak ones.',page:'skills'},
    reputation:{name:'Reputation',text:'How well known your school is, from 0 to 100. Better fighters want to join a school with a name. Titles, tournaments, the Schools Cup and wins over strong opponents raise it. Beating weak ones hardly does, and losing to them hurts. When a year ends it also moves part of the way towards where you finished in Season Merit. It is not Elo, which is about results alone.',page:'money'},
    supporters:{name:'Supporters',text:'The mood of the people who follow your school. Happy supporters bring in more money at every match.',page:'money'},
    budget:{name:'Budget',text:'The money you may use this year. It pays wages, signings and upgrades. Prize money adds to it.',page:'money'},
    spend:{name:'To spend',text:'Your budget, without the wages you still owe this year.',page:'money'},
    treasury:{name:'School treasury',text:'What the school itself owns. Crowds and patrons fill it, and your budget comes out of it every year. It also pays the fee when your wages go over the limit.',page:'money'},
    wages:{name:'Wages',text:'What you pay every week, and the limit. The limit rises with the stars of your school. You can go a little over it, for a fee from the treasury that rises every year.',page:'money'},
    ready:{name:'Ready',text:'How many of your fighters can fight this week. The others are resting after a match.',page:'basics'},
    confidence:{name:'Confidence',text:'How sure a fighter is of winning, from 0 to 100. Results move it at once, and it settles again by itself. It makes attacks a little more or less accurate and changes how fast they improve.',page:'morale'},
    morale:{name:'Morale',text:'How a fighter of yours feels about your school, from 0 to 100. High morale helps a little in a match and makes them cheaper to keep. Somebody bitter will not renew.',page:'morale'},
    distance:{name:'Distance',text:'Far apart, middle distance or close. A trident needs room and a shield rim needs none, so every attack has its own best distance. Quick feet, stamina and the upper hand decide who gets theirs.',page:'match'},
    leading:{name:'Leading',text:'In every exchange one attacks and the other answers. Leading is not better than waiting: a good answer gives the upper hand and often an opening.',page:'match'},
    block:{name:'Block',text:'Stops light and direct attacks. Heavy blows and attacks that reach around a shield get through.',page:'match'},
    step:{name:'Step away',text:'Makes narrow attacks miss. Wide cuts, long thrusts and nets still reach.',page:'match'},
    firm:{name:'Stand firm',text:'Takes the attack on the armor. Shrugs off light cuts. Thrusts and heavy blows go through.',page:'match'},
    counter:{name:'Counter',text:'Strikes back at once. Punishes slow, heavy attacks, and costs a lot when the attack was quick.',page:'match'},
    'order-tempo':{name:'Tempo',text:'Who starts the exchanges. Some are at their best when others come to them.',page:'match'},
    'order-distance':{name:'Distance',text:'Where to fight. A fighter goes some of the way towards your order, and the opponent has a say in it too.',page:'match'},
    'order-aim':{name:'Attacks',text:'What kind of attack to prefer. Cuts reach people who step away, thrusts go through armor, smashes break a guard, and takedowns bring somebody down or tie them up.',page:'match'}
  };
  for(const x of Object.values(ATTRIBUTES))x.page='attributes';
  for(const x of Object.values(SKILLS))x.page='skills';
  return {ATTRIBUTES,SKILLS,WORDS,ALL:{...WORDS,...ATTRIBUTES,...SKILLS}};
});
