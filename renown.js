/* Kinds of fame: what the crowd makes of somebody. Popularity says how many people know a fighter, and this says
   what for. It follows from the career so far, so it changes by itself and needs no space in the save, apart from
   fighter.tale: what became of a scandal or a diva in the player's school, see gamble.js. It never touches a fight,
   only what the seats bring in. Uses no randomness and no browser. All numbers are first guesses. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'));
  else root.Renown=factory(root.Arena,root.People,root.Temper);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper){
  'use strict';
  const RULES={
    known:20,             // Popularity below which nobody has an opinion.
    beloved:55,villain:40,
    feared:{wins:12,early:.5,share:.65}, // Wins, how many of them ended early, and how many matches were won.
    cult:{bouts:14,share:.45},
    fallen:{age:32,below:5} // From this age, and this far below their best.
  };
  /* seats: how much more the player's matches with them bring in. shouts: what the crowd calls out as they walk in. */
  const KINDS={
    hated:{name:'Hated',tone:'bad',seats:1.15,text:'The crowd comes to see them lose.',shouts:['Cheat!','Give it back!','Boo!']},
    villain:{name:'Villain',tone:'bad',seats:1.2,text:'Everybody pays to see somebody stop them.',shouts:['Boo!','Somebody stop them!','Get off the sand!']},
    beloved:{name:'Beloved',tone:'good',seats:1.2,text:'Mothers name children after them.',shouts:['Our champion!','We love you!','Bravo!']},
    feared:{name:'Feared',tone:'gold',seats:1.15,text:'The stands go quiet, and so do the opponents.',shouts:['They are here.','Do not look.','Poor soul.']},
    mystery:{name:'A mystery',tone:'gold',seats:1.15,text:'Every tavern has a different story about them.',shouts:['Did they?','Never!','Of course they did!']},
    entertainer:{name:'Entertainer',tone:'good',seats:1.1,text:'Win or lose, nobody leaves early.',shouts:['Do the thing!','One more!','Bravo!']},
    cult:{name:'Cult favorite',tone:'gold',seats:1.05,text:'Loses often, and has the loudest friends in the stands.',shouts:['Get up!','We are still here!','One more!']},
    forgotten:{name:'Fading star',tone:'even',seats:1,text:'The older ones in the crowd remember how good they were.',shouts:['Is that really them?','For old times!','One last time!']},
    hometown:{name:'Hometown hero',tone:'good',seats:1.05,text:'Fights for a school in the region they come from.',shouts:['That is our own!','Go on!','For home!']},
    known:{name:'Known face',tone:'even',seats:1,text:'People know the name, and are making up their minds.',shouts:['Go on!']},
    unknown:{name:'Unknown',tone:'even',seats:1,text:'Nobody in the stands has heard of them yet.',shouts:['Who is that?']}
  };
  const TALES=['hated','villain','beloved','mystery','cult']; // What a story can leave behind.
  const PROUD=['proud','boastful','fiery'];
  // region: where their school stands, or null.
  function of(f,region=null){
    if(f.tale&&Object.hasOwn(KINDS,f.tale))return f.tale;
    if(f.popularity<RULES.known)return 'unknown';
    const {win,loss}=f.record,n=win+loss,temper=Temper.of(f),early=P.endings(f,'win').slice(0,-1).reduce((a,x)=>a+x,0),{feared,cult,fallen}=RULES;
    if(f.age>=fallen.age&&f.peak-E.overall(f)>=fallen.below)return 'forgotten';
    if(win>=feared.wins&&early>=win*feared.early&&win>=n*feared.share)return 'feared';
    if(f.popularity>=RULES.beloved&&!PROUD.includes(temper))return 'beloved';
    if(f.popularity>=RULES.villain&&PROUD.includes(temper))return 'villain';
    if(E.has(f,'showman'))return 'entertainer';
    if(n>=cult.bouts&&win<=n*cult.share)return 'cult';
    return region&&region===f.region?'hometown':'known';
  }
  const about=(f,region)=>KINDS[of(f,region)];
  return {RULES,KINDS,TALES,of,about};
});
