/* The Guide: short pages on how the game works, opened from the ? on every screen or from a word's box.
   It lies over whatever is on screen, a match included. Numbers come from the rules where they can. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./renown.js'),require('./engine.js'),require('./terms.js'),require('./info-view.js'),require('./economy.js'),require('./morale.js'),require('./people.js'),require('./techniques.js'),require('./interest.js'),require('./career.js'),require('./title-view.js'),require('./tournament-view.js'),require('./cup-view.js'),require('./map-view.js'),require('./rankings-view.js'),require('./schools.js'),require('./temper.js'),require('./vow.js'),require('./marks.js'),require('./supper.js'),require('./fame.js'),require('./spirit.js'));
  else root.GuideView=factory(root.Renown,root.Arena,root.Terms,root.InfoView,root.Economy,root.Morale,root.People,root.Techniques,root.Interest,root.Career,root.TitleView,root.TournamentView,root.CupView,root.MapView,root.RankingsView,root.Schools,root.Temper,root.Vow,root.Marks,root.Supper,root.Fame,root.Spirit,IconArt); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(Renown,E,Terms,Info,M,Mood,P,D,Interest,C,Belt,Tour,Cup,Map,Ranks,House,Temper,Vow,Marks,Supper,Fame,Spirit,I){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(k,size)=>I?I.html(k,size):'';
  const and=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list[list.length-1];
  const list=items=>'<ul>'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
  // Rows of {picture, name, text}: how most pages are laid out.
  const rows=items=>'<div class="guide-rows">'+items.map(([k,name,text])=>'<div class="guide-row">'+(k?icon(k,36):'')+'<div><strong>'+name+'</strong><p>'+text+'</p></div></div>').join('')+'</div>';
  const words=keys=>rows(keys.map(([k,shape])=>[shape,Terms.WORDS[k].name,Terms.WORDS[k].text]));
  const helps=(entries)=>rows(entries.map(([k,x])=>[k,x.name,x.text+' <span class="muted">'+x.helps.join('. ')+'.</span>']));
  const link=(id,text)=>'<button class="link" data-guide="'+id+'">'+text+'</button>';
  const fold=(title,body)=>'<details class="fold"><summary>'+title+'</summary>'+body+'</details>';
  const lines=x=>'<ul class="info-list">'+x.map(([good,text])=>'<li class="'+(good===null?'':good?'good':'bad')+'">'+esc(text)+'</li>').join('')+'</ul>';

  const PAGES={
    basics:['The basics','What you do each week','scroll',()=>
      '<p>You run a school of gladiators. Find good people, teach them, and send them into the arena until yours is the greatest school in the empire.</p><h3>Every week</h3>'+
      rows([['sword','Book a match','Under Matches, press Fight now for a fair opponent, or choose one yourself. A fair match teaches more than an easy one. Tags on an opponent tell why the match is special; tap them for the story.'],['ladder','Spend their XP','Under Fighters, a green number shows who can learn something new.'],['crowd','Look for new people','Under Recruit are the fighters without a school. Yours has room for '+C.RULES.rosterMax+'.'],['heal','Let them rest','A fighter needs one to three weeks after a match. Whoever fights '+P.WORK.most+' times in '+P.WORK.weeks+' weeks starts the next match a little worn.'],['sun','Press Next week','The whole world moves on with you: other schools fight, sign people and grow old too.']])+
      '<p>A year has '+P.YEAR_WEEKS+' weeks. The year closes with a short ceremony: how it went, the laurels for the best of the year, farewells, a last chance to renew contracts, and three rounds of free agency in which rival schools sign too. You can skip it. Laurels are kept on a fighter’s page and do nothing in a fight. Whoever announces a last season fights until the year ends.</p>'],
    match:['How a match works','Condition, plans and the verdict','shield',()=>
      '<p>A match lasts up to '+E.RULES.rounds+' rounds. You choose a plan, the fighters do the rest, and you may change the plan in every break.</p><h3>The three bars</h3>'+words([['condition','heal'],['stamina','tire'],['momentum','endurance']])+
      '<h3>What fighters do</h3>'+words([['quick','speed'],['heavy','power'],['defend','shield'],['regroup','tire']])+
      '<p>Doing the same thing again and again makes it easier to read.</p><h3>Your plan</h3>'+rows(Object.values(E.PACES).map(p=>['',p.name,p.desc]))+
      '<h3>How it ends</h3>'+rows([['fall','Knockout','They go down and do not get up in time.'],['rudis','Stopped by the umpire','Badly hurt and hit again and again without an answer.'],['conditioning','Could not continue','Condition reaches 0.'],['banner','Yielded','Somebody badly hurt gives up in the break.'],['palm','The editor’s verdict','If both last to the end, whoever hosts the games gives a palm branch to the winner.']])+
      '<h3>What an editor rewards</h3><p>Every editor likes one thing most. You see which before the match.</p>'+rows(E.TASTES.map(t=>['',t.name,'Looks for '+t.rewards+'.']))+'<p>Nobody tells you the score. In the break your corner says whom the editor seems to favour.</p>'],
    attributes:['Attributes','The body: power, speed and five more','strength',()=>
      '<p>Seven numbers from 0 to 99 for what a body can do. They are half of the overall. They grow while a fighter is young and fade from about 31, speed first. Combat IQ does not fade.</p>'+helps(Object.entries(Terms.ATTRIBUTES))+
      '<p>Every class lives on two of them. Those count double, cost less XP, and make somebody of that class fight better. '+link('classes','See the classes')+'</p>'],
    classes:['The six classes','Who beats whom','dual',()=>
      '<p>A class is a way to fight, with its own weapons. Each one is strong against two others and weak against two. Between equals, the stronger class wins about six times in ten.</p>'+
      Object.entries(E.CLASSES).map(([k,c])=>'<section class="guide-class"><h3>'+icon(c.skills[0],30)+c.name+'</h3><p>'+c.equipment+'</p><p><span class="win">Beats</span> '+and(Object.keys(E.BEATS[k]).map(x=>E.CLASSES[x].name))+'<br><span class="loss">Loses to</span> '+and(Object.keys(E.BEATS).filter(x=>E.BEATS[x][k]).map(x=>E.CLASSES[x].name))+'<br><span class="muted">Lives on</span> '+and(c.lean.map(x=>E.ATTRS[x]))+'</p>'+fold('Everything about the '+c.name,lines(Info.about('class:'+k).lines)+'<h3>Builds</h3>'+rows(Object.values(E.BUILDS[k]).map(b=>['',b.name,b.desc])))+'</section>').join('')],
    skills:['Skills and techniques','What XP buys','awareness',()=>
      '<p>Matches bring XP. You spend it on attributes, skills and techniques. The higher a number already is, the more the next point costs.</p><h3>Skills</h3><p>Every fighter trains five general skills and those of their weapons.</p>'+helps(Object.entries(Terms.SKILLS))+
      '<h3>Techniques</h3><p>Every class has its own moves, from a quick jab to a net or a last stand. You see them work in the match.</p>'+rows([['sword','Attacks','Quick ones cost little. Heavy ones hurt, but tire whoever uses them. A fighter chooses among all they know.'],['counter','Answers','They come by themselves in the right moment, such as a strike back after a block.'],['lock','Skills open them','Most open when their skill reaches '+D.PATH_SKILL+', and the deepest at '+D.DEEP_SKILL+'. Practicing and mastering them takes more of the skill.'],['badge','Mastering','A mastered move does something new, and an attack lands more often.'],['crown','A way of fighting','Master what belongs together, and a fighter gets a style, such as The Fisherman or The Mirror.'],['star','Signature','A mastered move that keeps working can carry a name you choose.']])+
      '<p>Every technique has three stages. Each mastery makes the next one dearer, so choose what to be great at. Not sure what to buy? Pick a goal under Training, or let the fighter train alone.</p>'],
    numbers:['What the numbers mean','Overall, Elo, potential and more','badge',s=>
      '<p>Each number answers one question.</p>'+rows([['badge','Overall: how good are they now?',Terms.WORDS.overall.text],['sprout','Potential: how good could they be?',Terms.WORDS.potential.text],['star','Stars: both at a glance',Terms.WORDS.stars.text],['ladder','Elo: how well have they done?',Terms.WORDS.elo.text],['crowd','Popularity: does the crowd like them?',Terms.WORDS.popularity.text],['arena','Circuit: where may they fight?',Terms.WORDS.circuit.text]])+
      '<h3>Kinds of fame</h3><p>Popularity says how many people know a fighter. The word on their page says what for, and the crowd shouts it as they walk in. It follows from their career, and some kinds fill more seats. It changes nothing in a match.</p>'+list(['hated','villain','beloved','feared','mystery','entertainer','cult','hometown','forgotten'].map(k=>Renown.KINDS[k].name+': '+Renown.KINDS[k].text+(Renown.KINDS[k].seats>1?' Crowd money +'+Math.round((Renown.KINDS[k].seats-1)*100)+'%.':'')))+
      '<h3>More about Elo</h3>'+Ranks.rules()],
    events:['Titles and events','The road, tournaments and the Cup','cup',s=>
      '<p>Every fighter climbs the road from the Pits to the Colosseum. Championships, tournaments and the Schools Cup are the great prizes. You do not have to sign up: whoever has earned a place is told so.</p>'+
      fold('The road: the Pits to the Colosseum',Map.rules(s))+fold('Championships',Belt.rules())+fold('Tournaments',Tour.rules())+fold('The Schools Cup',Cup.rules())],
    money:['Money and contracts','Budget, treasury and signing people','coins',()=>
      words([['budget','purse'],['spend','coins'],['treasury','chest'],['wages','scroll'],['reputation','crown'],['supporters','crowd']])+
      '<h3>Signing somebody</h3><p>A fighter without a school asks four things. Together they make their interest, from 0 to 100, and from '+Interest.RULES.signs+' they sign.</p>'+rows([['coins','Money','Extra pay can win over somebody who is not sure.'],['crown','Reputation','The best want a school with a name.'],['sword','Playing time','Nobody wants to wait behind better fighters of their class. You can promise a match.'],['dual','Rivals','They think twice about joining somebody they hate.']])+
      '<p>One of the four counts double for each fighter.</p><h3>Contracts</h3>'+list(['A contract lasts one to three years, and the wage stays the same for all of it.','In the last weeks of the year you can renew those that are ending.','A longer contract costs more to sign.','The wage limit is '+M.RULES.wageLimit+' dn a week in all. Only you can go over it, by '+M.RULES.over.most+' at most, for a fee.'])+
      '<h3>What the treasury can do</h3><p>Your budget comes out of the treasury once a year. What is left can hold a great team together: it pays the fee for wages over the limit.</p>'+list(['The fee starts at '+M.RULES.over.first+' dn a week for each dn over.','Every year in a row that you are over, it rises by '+M.RULES.over.step+'.','A whole year within the limit brings it back to '+M.RULES.over.first+'.','If the treasury runs out, your budget pays the fee.'])+'<p>You find it under School, then Money.</p>'+
      '<h3>At the top</h3><p>The school that leads when a year begins is chased by the next '+House.CHASE.schools+'. They spend more and tempt its stars.</p><p>Schools at the bottom are not lost: now and then a gifted newcomer chooses one of them.</p>'],
    morale:['Confidence and morale','How they feel, and who they are','resilience',()=>
      '<h3>Confidence</h3><p>'+Terms.WORDS.confidence.text+'</p><p>A surprise counts more than a result everybody expected, a big arena more than the Pits, and it all counts more while they are young. Some tempers take a win or a loss harder than others. At the ends of the bar wait the turning points of a career.</p>'+rows([
        ['fall','A slump','A loss with '+Spirit.RULES.slump.at+' confidence or less. They fight '+-E.TURNING.slump+' overall below their best and hardly improve. Any win ends it. Your own fighters can also rest for '+Spirit.RULES.rest.weeks+' weeks, or gamble on a stronger opponent.'],
        ['sprout','A breakthrough','A win with '+Spirit.RULES.break.at+' or more, up to age '+Spirit.RULES.break.until+'. Potential rises, by luck: usually a few points, and more for those who had little. Now and then it changes a whole career. A year of fast growth comes with it. Once in a career.'],
        ['sun','Golden years','A win with '+Spirit.RULES.prime.at+' or more, at '+Spirit.RULES.prime.from+' or '+Spirit.RULES.prime.until+'. A year of faster growth, in which losses shake them only half as much.'],
        ['palm','A second wind','A win with '+Spirit.RULES.second.at+' or more, from age '+Spirit.RULES.second.from+'. '+E.TURNING.second+' more overall for a year, once in a career.']])+
      '<h3>Morale</h3><p>'+Terms.WORDS.morale.text+'</p>'+rows([['palm','What raises it','Winning, and above all winning a title. A promise you kept.'],['fall','What lowers it','Losing, waiting more than '+Mood.RULES.patience+' weeks for a match, and a promise you broke.']])+
      '<h3>Tempers</h3><p>What somebody is like to live with. It shows in their face and in what they say, and moves the morale of your fighters a little. How they feel about a win or a loss moves their confidence too.</p>'+Object.values(Temper.TEMPERS).map(t=>fold(t.name,'<p>'+t.desc+'</p>')).join('')+
      '<h3>Vows</h3><p>After some matches, everybody swears one thing they want before the end. You find it on their page.</p>'+rows([['crown','If they keep it','Morale +'+Vow.RULES.kept+', popularity +'+Vow.RULES.fame+' and happier supporters. They ask for a tenth less to renew in the school where they kept it.'],['fall','If you get in the way','Morale '+String(Vow.RULES.hurt).replace('-','−')+'. Their page says what that would be.'],['scroll','In the contract','They renew for '+Math.round((1-Vow.RULES.pay)*100)+'% less if you put the vow in writing, but breaking that costs '+-Vow.RULES.hurtWritten+' morale.']])+
      '<h3>Marks and nicknames</h3><p>A career shows. Scars, trophies and paint in somebody’s picture come from what happened to them, and their page says where each one is from. They change nothing in a match.</p><p>After '+Marks.RULES.nick.wins+' wins, somebody the crowd likes gets a nickname. For your own fighters, you choose it.</p>'+
      '<h3>A knock at the gate</h3><p>Now and then somebody far too good for your school has nowhere else to go: a fighter accused of selling a match, or a star nobody can live with. They come cheap, and it can go wrong. The first knock comes early in a career. After that, the smaller your school, the more often they knock, and the more you gain if it works.</p>'+
      '<h3>The street wall</h3><p>Under School, then Wall: what the city paints and scratches outside your gate. Bills for big matches, what your rivals write, and who is close to a record. Tap a bill to see every meeting of the two.</p>'+
      '<h3>The supper</h3><p>Under School, then Table: every '+Supper.RULES.every+' weeks your school eats together. Living side by side makes friends (gold) and quarrels (red), always for a reason you can read.</p>'+rows([['cup','A cup','You can share one cup at each supper, or use it to end a quarrel.'],['conditioning','Friends','Somebody with a friend here renews for '+Math.round((1-Supper.RULES.pay)*100)+'% less. If you let the friend go, it hurts: morale '+String(Supper.RULES.left).replace('-','−')+'.'],['fall','Quarrels','Both lose morale at every supper until it is settled or wears off.']])+
      '<h3>The courtyard and the Hall of Fame</h3><p>A great career is not forgotten. None of this changes a match.</p>'+rows([['crown','Statues','Somebody who ends their career in your school with '+Fame.RULES.wins+' wins, a championship or a tournament win can stand in your courtyard, under School. The treasury pays, and there is room for all of them.'],['sword','One last match','The same fighters may have one more match as the year ends, one a year. It does not count in the records.'],['palm','The Hall of Fame','Each year the schools vote on the greatest who have retired. Three white stones in four let them in. Find the names under World, then History.']])+
      '<h3>Traits</h3><p>Everybody has a few things that never change.</p>'+Object.keys(E.TRAITS).filter(k=>Info.TRAITS[k]).map(k=>fold(esc(E.TRAITS[k].name),lines(Info.about('trait:'+k).lines))).join('')+
      '<h3>Hidden traits</h3><p>You learn these by scouting somebody or signing them.</p>'+rows(Object.values(P.HIDDEN).map(x=>['',x.name,x.desc]))]
  };
  const has=id=>Object.hasOwn(PAGES,id);
  const index=()=>'<div class="guide-tiles">'+Object.entries(PAGES).map(([id,[title,about,shape]])=>'<button data-guide="'+id+'">'+icon(shape,36)+'<span><strong>'+title+'</strong><small>'+about+'</small></span></button>').join('')+'</div>';
  const page=(s,id)=>has(id)?PAGES[id][3](s):index()+(s?'<button class="lesson-again" data-guide-lesson>Play the tutorial'+(s.lesson&&s.lesson.step?' from the start':'')+'</button>':'');

  /* The box itself. save gives the career, or null before there is one; onOpen and onClose let a match wait;
     onLesson begins the tutorial. */
  function start(document,{save,onOpen,onClose,onLesson}){
    const box=document.createElement('dialog');box.id='guide';box.className='guide';box.setAttribute('aria-labelledby','guideTitle');document.body.append(box);
    function show(id){
      const known=has(id);
      box.innerHTML='<header class="guide-head">'+(known?'<button data-guide="" aria-label="All pages">←</button>':'')+'<h2 id="guideTitle" tabindex="-1">'+(known?PAGES[id][0]:'Guide')+'</h2><button data-guide-close aria-label="Close the Guide">×</button></header><div class="guide-page">'+page(save(),known?id:'')+'</div>';
      if(!box.open){onOpen?.();box.showModal();}
      box.querySelector('.guide-page').scrollTop=0;box.querySelector('#guideTitle').focus({preventScroll:true});
    }
    document.addEventListener('click',e=>{
      const to=e.target.closest?.('[data-guide]');if(to)return show(to.dataset.guide);
      if(e.target.closest?.('[data-guide-lesson]')){box.close();return onLesson();}
      if(e.target===box||e.target.closest?.('[data-guide-close]'))box.close();
    });
    box.addEventListener('close',()=>onClose?.());
    return {show};
  }
  return {PAGES,index,page,start};
});
