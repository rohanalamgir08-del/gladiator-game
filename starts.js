/* Ways to begin: what each kind of school hands the player, and the first aim it sets.
   career.js carries them out. Works on a save; uses no randomness and no browser.
   All amounts are provisional and were checked in simulated careers. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./people.js'),require('./economy.js'),require('./titles.js'));
  else root.Starts=factory(root.People,root.Economy,root.Titles);
})(typeof globalThis!=='undefined'?globalThis:this,function(P,M,B){
  'use strict';
  /* extra    budget for the first year on top of its wages
     treasury the school's own wealth, which later budgets come from
     fans     mood of the supporters
     reputation only for a new school; the others keep the one they have earned
     yard     levels of the training yard, infirmary and home arena */
  const TERMS={
    powerhouse:{extra:1500,treasury:2800,fans:68,yard:[3,2,3]},
    contender:{extra:1100,treasury:1700,fans:58,yard:[2,2,2]},
    steady:{extra:900,treasury:1000,fans:52,yard:[2,1,2]},
    underdog:{extra:700,treasury:450,fans:52,yard:[2,1,1]},
    struggling:{extra:400,treasury:150,fans:38,yard:[1,1,1]},
    fallen:{extra:250,treasury:100,fans:34,yard:[1,1,3]},  // The great arena still stands.
    own:{extra:900,treasury:150,fans:36,yard:[1,1,1],reputation:12}
  };
  const OWN={beginners:5,ages:[18,23],hands:2,wage:9,promise:78};
  function terms(kind,wages,reputation){
    const {extra,treasury,fans,yard:[training,medical,arena],reputation:fixed}=TERMS[kind];
    return {budget:Math.round(wages)*P.YEAR_WEEKS+extra,treasury,fans,reputation:fixed??reputation,facilities:{training,medical,arena}};
  }
  const opening=(kind,home)=>({
    own:home.name+' opens its gates in '+home.town+'. Nobody has heard of it yet.',
    powerhouse:'You take charge of '+home.name+'. The supporters expect more of what they are used to.',
    fallen:'You take charge of '+home.name+'. The old supporters remember better days, and will believe it when they see it.'
  }[kind]||'You take charge of '+home.name+'.');

  /* ---- The first aim ----
     Something to work towards. Nothing ends when it is reached or missed, except that the
     supporters of a powerhouse lose patience after every year outside the leading schools. */
  const TOP=3,IMPATIENCE=15;
  const champions=s=>B.reigns(s,r=>r.school===s.school.id&&r.from>=s.start.week).length;
  const rank=s=>M.schoolRank(s,s.school);
  const reach=(title,place)=>({title,text:'Bring the school up to number '+place+' by reputation.',now:s=>'Number '+rank(s)+' now, number '+s.start.rank+' when you began',done:s=>rank(s)<=place});
  const champion=(title,text)=>({title,text,now:()=>'No champion yet',done:s=>champions(s)>0});
  const AIMS={
    ember:champion('Raise a champion','Win any of the seven championships with one of your fighters.'),
    own:{title:'Make a name',text:'Raise the reputation of your school to 40.',now:s=>'Reputation '+Math.round(s.school.reputation)+' of 40',done:s=>s.school.reputation>=40},
    fallen:reach('Bring the glory back',TOP),
    struggling:reach('Climb off the floor',5),
    underdog:champion('A champion from the provinces','Win any of the seven championships, far from the marble of the capital.'),
    steady:reach('Out of the middle',TOP),
    contender:{title:'Take the last step',text:'Be the leading school of a whole year, with the best results of all.',now:s=>'Number '+rank(s)+' by reputation',done:s=>s.years.some(y=>y.year>=P.yearOf(s.start.week)&&y.school[0]===s.school.id)},
    powerhouse:{title:'Keep the dynasty',text:'End five years among the '+TOP+' leading schools. Supporters lose patience after every year outside them.',now:s=>s.start.kept+' of 5 years · number '+rank(s)+' now',done:s=>s.start.kept>=5}
  };
  // {title, text, now, done} for the player's career, or null in one from before there were aims.
  function aim(s){
    if(!s.start)return null;
    const a=AIMS[s.start.kind];return {title:a.title,text:a.text,now:s.start.done?'Done in year '+P.yearOf(s.start.done):a.now(s),done:!!s.start.done};
  }
  // At the start of a week: checks the aim and returns lines for the news.
  function week(s){
    if(!s.start||s.start.done)return [];
    const lines=[];
    if(s.start.kind==='powerhouse'&&P.weekOfYear(s.week)===1){
      if(rank(s)<=TOP)s.start.kept++;
      else{s.school.fans=P.clamp(s.school.fans-IMPATIENCE,5,100);lines.push('The year ends with '+s.school.name+' at number '+rank(s)+'. The supporters expected better.');}
    }
    if(AIMS[s.start.kind].done(s)){s.start.done=s.week;lines.push('You have done what you set out to do: '+AIMS[s.start.kind].title.toLowerCase()+'.');}
    return lines;
  }
  return {TERMS,OWN,AIMS,terms,opening,aim,week};
});
