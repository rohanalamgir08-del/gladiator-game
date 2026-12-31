/* Tempers: what somebody is like to live with. Everybody has one for life. It shows in the face (expression.js) and in what
   they say, and moves morale a little more or less for some things. It never touches a fight.
   Nothing is stored: a temper follows from who somebody is, so older careers have them too. No randomness, no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Temper=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  /* desc is what the player reads. feels multiplies changes of morale, by reason (REASONS in morale.js).
     fits are traits that make a temper likelier. */
  const TEMPERS={
    proud:{name:'Proud',desc:'Wants to be the best and to be seen.',feels:{win:1.2,loss:1.3,bench:1.3},fits:['driven','specialist','prodigy']},
    humble:{name:'Humble',desc:'Asks for little and thanks you for it.',feels:{win:.9,loss:.7,bench:.7,cup:1.6},fits:['steady','patient']},
    eager:{name:'Eager',desc:'Cannot wait for the next match, or the next anything.',feels:{win:1.2,bench:1.5},fits:['quick','prodigy','driven']},
    dry:{name:'Dry',desc:'Has seen it all, and says so in few words.',feels:{win:.7,loss:.7,grudgeWin:.8,grudgeLoss:.8,cup:.8},fits:['veteran','adaptive','patient']},
    boastful:{name:'Boastful',desc:'Tells every story twice, and wins it both times.',feels:{win:1.3,loss:1.1,grudgeWin:1.3},fits:['showman','impulsive']},
    wary:{name:'Wary',desc:'Trusts slowly, and notices everything.',feels:{win:.8,grudgeLoss:1.2,cup:1.4,friendLeft:1.2},fits:['adaptive','patient','veteran']},
    gentle:{name:'Gentle',desc:'Kind to everybody outside the arena.',feels:{grudgeWin:.7,loss:.9,bench:.8,cup:1.2,sour:1.5,friendLeft:1.2},fits:['steady','quick']},
    fiery:{name:'Fiery',desc:'Quick to anger, and never forgets a rival.',feels:{grudgeWin:1.5,grudgeLoss:1.5,bench:1.2},fits:['impulsive','driven']}
  };
  const KEYS=Object.keys(TEMPERS);
  const number=text=>{let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return (n^n>>>16)>>>0;};
  // The key of somebody's temper. A trait that fits one counts double.
  function of(f){
    const weight=k=>1+TEMPERS[k].fits.filter(t=>f.traits.includes(t)).length,total=KEYS.reduce((a,k)=>a+weight(k),0);
    let x=number(f.id+f.name+'temper')/4294967296*total;
    return KEYS.find(k=>(x-=weight(k))<0)||KEYS[KEYS.length-1];
  }
  // Small differences in how an existing morale event is received. Never change pay terms.
  const drives={
    performer:['The crowd','A win means more in front of an audience.','win',1.2],
    soldier:['Duty','A broken promise from the school cuts deeper.','broken',1.15],
    scholar:['Perspective','Takes a regular loss a little more calmly.','loss',.8],
    arenaborn:['Belonging','Losing a friend at the school hurts more.','friendLeft',1.2],
    volunteer:['A chance to prove it','Feels a long wait between bookings more keenly.','bench',1.1],
    heir:['Recognition','A title victory carries extra pride.','title',1.2],
    child:['A name to uphold','A title victory carries extra pride.','title',1.2],
    hunter:['Patience','Takes a long wait between bookings more calmly.','bench',.7],
    farmhand:['Trust','Keeping a booking promise means more.','kept',1.3],
    dockhand:['Camaraderie','Sharing a cup with teammates means more.','cup',1.25]
  };
  const drive=f=>drives[f.background]||null;
  function feels(f,reason){
    const d=drive(f);
    return (TEMPERS[of(f)].feels[reason]??1)*(d&&d[2]===reason?d[3]:1);
  }

  /* ---- What they say ----
     Several lines for what happens often. {foe} is the first name of whom they last met. */
  const LINES={
    proud:{
      win:['Was there ever a doubt?','Tell the next one to bring more.','They will remember who did that.'],
      loss:['Nobody speaks to me until tomorrow.','That was not me out there.','I want them again. Soon.'],
      draw:['A draw is a loss with better manners.'],
      grudgeWin:['Now {foe} knows where they stand.'],grudgeLoss:['{foe} smiled at me. I will remember that.'],
      ready:['Put me where people can see me.','Who is the best one left? Them.','I did not come here to practise.'],
      waiting:['You have a champion sitting on a bench.'],resting:['I am resting. Do not call it hiding.'],
      unhappy:['I expected more from this school.'],happy:['This school is starting to deserve me.'],
      talks:['My contract is ending. I should not have to mention it.'],last:['One last year. I leave standing up.'],fresh:['Remember my name. It saves time later.'],
      oath:['I swear it, louder than anybody before me.']
    },
    humble:{
      win:['The training did that. I only turned up.','They fought well. I was lucky twice.','Thank you for the chance.'],
      loss:['I am sorry. I will work on it.','They were better today.','Is there still a place for me?'],
      draw:['Nobody went home sad. That is something.'],
      grudgeWin:['I hope {foe} is not badly hurt.'],grudgeLoss:['{foe} has my number. I will study harder.'],
      ready:['Whatever the school needs.','I swept the yard. Is there anything else?','I am ready if you want me.'],
      waiting:['Others need the matches more. But I am here.'],resting:['It is healing. Please do not worry.'],
      unhappy:['It is nothing. Really.'],happy:['I never had a home like this.'],
      talks:['If you want me to stay, I would like to.'],last:['One more year, and then I will miss this.'],fresh:['Where may I put my things?'],
      oath:['I swear it. Nobody ever asked me for so long.']
    },
    eager:{
      win:['Did you see that? Did you see it?','Again! Can I go again?','I did the thing you showed me!'],
      loss:['I know what I did wrong. Let me try again!','Next time. Next time for sure.','That hurt. When is the next one?'],
      draw:['So close! One more round and I had it!'],
      grudgeWin:['I beat {foe}! I actually beat {foe}!'],grudgeLoss:['I nearly had {foe}. Ask anyone!'],
      ready:['Is it today? Is it my turn?','I learned a new trick. Want to see?','I could not sleep. When do I fight?'],
      waiting:['I have counted every tile on this roof.'],resting:['I feel fine! Mostly. Ow.'],
      unhappy:['Did I do something wrong?'],happy:['This is the best place in the world!'],
      talks:['You are keeping me, yes? Yes?'],last:['Only one year left? Then book me every week!'],fresh:['I am here! Where do I start?'],
      oath:['I swear it! All of it! Do we start now?']
    },
    dry:{
      win:['Well. That happened.','I have had worse afternoons.','They fell over. I stood near them.'],
      loss:['The sand here is softer than it looks.','I found the floor. It was where I left it.','Let us not have a statue made.'],
      draw:['Two hours of my life, and nobody won.'],
      grudgeWin:['{foe} and I should stop meeting like this.'],grudgeLoss:['{foe} sends regards. On my ribs.'],
      ready:['I am as ready as I get.','The soup is worse than last year.','Wake me when it matters.'],
      waiting:['I may take up gardening.'],resting:['Everything that can bend, bends.'],
      unhappy:['I have packed. It did not take long.'],happy:['I have no complaints. Write that down.'],
      talks:['My contract ends soon. So does the wine.'],last:['One more year. Then I sit down.'],fresh:['Another school. The beds look the same.'],
      oath:['I swear it. Five years. I will need a better bed.']
    },
    boastful:{
      win:['And that was with my eyes half closed!','They will sing about this one. I have started.','I let them have the first round. For the crowd.'],
      loss:['The sun was in my eyes.','I slipped. Everyone saw me slip.','I am saving the good one for later.'],
      draw:['The crowd knows who really won.'],
      grudgeWin:['{foe} will need a new hobby!'],grudgeLoss:['{foe} got lucky. Again. It is a talent.'],
      ready:['Did I tell you about my third match?','Find me somebody big. It looks better.','They ask for me by name, you know.'],
      waiting:['The people are asking where I am!'],resting:['Any other fighter would be dead.'],
      unhappy:['I have had better offers. Many.'],happy:['A great school, with a greater fighter in it!'],
      talks:['Everybody wants me. You go first.'],last:['One last year. They will need a bigger arena.'],fresh:['You are lucky. I nearly chose somebody else.'],
      oath:['I swear it. One day they will carve that on the gate.']
    },
    wary:{
      win:['It went too well. I do not like it.','I watched their feet. They never watched mine.','Good. Now we check the armor.'],
      loss:['I saw it coming, and I was still too slow.','Somebody told them how I fight.','I will not make that mistake twice.'],
      draw:['Better than I feared.'],
      grudgeWin:['{foe} will come back angrier.'],grudgeLoss:['{foe} knows me too well.'],
      ready:['Who is it, and what do they want?','I checked the gate. Twice.','I am ready. I am always ready.'],
      waiting:['No match for weeks. What are you not telling me?'],resting:['I sleep with one eye open. It heals slower.'],
      unhappy:['I knew it would come to this.'],happy:['I have stopped locking my door here.'],
      talks:['Let me read the contract. All of it.'],last:['One more year. Nobody surprises me now.'],fresh:['Which door is the way out?'],
      oath:['I swear it. I do not say that often, or twice.']
    },
    gentle:{
      win:['Is the other one all right?','I held back at the end. I hope you do not mind.','I gave them my water afterwards.'],
      loss:['It is only a match. How is everyone?','They were so happy. I did not mind much.','I will be fine. Get some sleep.'],
      draw:['I am glad nobody had to lose.'],
      grudgeWin:['{foe} and I should share a meal one day.'],grudgeLoss:['{foe} helped me up. I liked that.'],
      ready:['I fed the cat. She has a name now.','The young ones are doing well.','I am ready. Is everybody else?'],
      waiting:['I do miss the arena a little.'],resting:['The surgeon has cold hands and a warm heart.'],
      unhappy:['I do not sing in the mornings any more.'],happy:['Listen. The whole barracks is laughing.'],
      talks:['I would hate to say goodbye to them all.'],last:['One more year. Who will feed the cat?'],fresh:['What are everybody’s names?'],
      oath:['I swear it. And I will look after the others, too.']
    },
    fiery:{
      win:['Next!','That is what happens. Tell them.','I am not finished. Who else?'],
      loss:['Do not say a word.','I broke a bench. Take it from my pay.','I will burn that match out of my head.'],
      draw:['A draw? A draw!'],
      grudgeWin:['Stay down, {foe}. Stay down.'],grudgeLoss:['This is not over, {foe}.'],
      ready:['Give me somebody to hit.','If the cook hums that song again, I swear.','I am up. Why is nobody else up?'],
      waiting:['I will fight the wall if you do not find me somebody!'],resting:['I can stand. I can fight. Open the door.'],
      unhappy:['You and I are going to have words.'],happy:['For this school I would walk through fire.'],
      talks:['Sign me or do not. But decide!'],last:['One more year, and I will use all of it.'],fresh:['Who here thinks they can beat me?'],
      oath:['I swear it, by blood and sand. Now let anybody try me!']
    }
  };
  const EVENTS=Object.keys(LINES.proud);
  // One line for an event. turn chooses among several and stays the same until it changes, such as the week.
  function line(f,event,turn=0,foe=null){
    const list=LINES[of(f)][event];
    return list[number(f.id+event+turn)%list.length].replaceAll('{foe}',foe?foe.name.split(' ')[0]:'They');
  }
  return {drive,TEMPERS,KEYS,EVENTS,LINES,of,feels,line};
});
