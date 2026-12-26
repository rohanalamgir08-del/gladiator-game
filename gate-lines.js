/* What is said at the gate. script() turns an open knock into a visit: who stands there, what they say, what the player can
   ask, and what everybody says once it is decided. Everything comes from who they really are. The words are picked by the id
   of the visitor, so a visit reads the same however often it is opened, and the save is only read.
   A line is [who, text, mood, helmet]. who: visitor, other (whoever brought them), bato (keeps the gate), one and two (fighters of
   the player's), or '' for the storyteller. mood: plain, hard, sad, glad or wary.
   helmet: what the visitor does with theirs at that moment: 'up' for the visor, '' to take it off.
   Nobody gives away what the game keeps secret: whether a stranger is telling the truth, or whether a match was sold. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./economy.js'),require('./temper.js'),require('./people.js'));
  else root.GateLines=factory(root.Arena,root.Economy,root.Temper,root.People);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,M,Temper,P){
  'use strict';
  const PORTER='Old Bato, who keeps the gate';
  const number=text=>{let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^n>>>15,2246822507);return (n^n>>>13)>>>0;};
  const first=f=>f.name.split(' ')[0],a=word=>(/^[aeiou]/.test(word)?'an ':'a ')+word,dn=n=>Math.round(n).toLocaleString('en-US')+' dn';

  // One thing about the life before, for everything gate.js can say somebody was.
  const BEFORE={
    'spear carrier':'I carried the spears for somebody better. They do not need them now.','cavalry scout':'I rode ahead and looked for trouble. I found it.','shepherd':'Forty sheep. I still count them before I sleep.','ship’s carpenter':'I built ships. One of yours was the last thing I sank.',
    'village healer':'I put people back together. This will be the other way round.','chieftain’s child':'I was going to be somebody. There were songs ready.','horse thief':'I borrowed horses. From your army, mostly.','drummer':'I beat the drum. Everybody else walked towards the spears to it.',
    'wine trader':'I sold wine. Then I tasted it, and kept tasting it.','baker':'I baked bread. I was up before all of you, every day, for eleven years.','ship owner':'I had one ship. It is still there, if you can hold your breath.','cloth merchant':'I sold silk that was silk. My partner did not.','horse dealer':'I bet on my own horses. They knew something I did not.','innkeeper':'I had an inn, and I let people pay later. Later never came.',
    'poet':'I write poems. My family has asked me to stop.','collector of vases':'I collected vases. They are very calm.','student of law':'I studied law. It is fighting, but nobody admits it.','would-be charioteer':'I drove a chariot once. Into a fountain.',
    'king’s bodyguard':'I guarded a king. He is very well, thank you.','lion tamer':'I tamed lions. It is mostly about lunch.','temple guard':'I guarded a temple. Not one god was stolen.','champion of nine cities':'I was the champion of nine cities. It would have been ten, but I was hungry.'
  };
  // What a fighter of yours says about a newcomer, by temper.
  const WELCOME={
    proud:['They can have the bed by the door. The window is mine.','As long as they know who is first here.'],humble:['I put my blanket on their bed. It looked cold.','I hope they like it here. I do.'],eager:['Can I show them the yard? I will show them the yard!','Do you think they want to train? Now?'],dry:['Another one for the soup.','I give it a week before they complain about the soup.'],
    boastful:['Wait until they hear about my last match. Both versions.','I will tell them who I am. It takes about an hour.'],wary:['They looked at every door. So did I, on my first day.','I am keeping my knife under the pillow tonight.'],gentle:['Somebody should sit with them at supper.','Leave them be. The first night is long.'],fiery:['If they look at me like that again, we will see how good they are.','Good. I was running out of people to hit.']
  };

  /* ---- The seven who knock ----
     x is the open knock, f the visitor, pick(list, n) always picks the same for the same visitor. */
  const strong=(f,...three)=>three[E.overall(f)>=70?0:E.overall(f)>=60?1:2];
  const KINDS={
    captive:(s,x,f,pick)=>({
      time:'night',rain:number(f.id+'rain')%3>0,dress:'rags',tied:true,other:{name:'The officer',sort:'officer'},
      knock:[['','Long past midnight, somebody knocks with something made of iron.'],['bato',pick(['Soldiers knock like that. Everybody else is afraid of waking me.','That is the army. Nobody else knocks as if it were their door.'],1)]],
      hatch:[['other',pick(['Open up. I have one more to get rid of before I can go to bed.','You take fighters, don’t you? I have half of one here. The rest is temper.'],2),'hard']],
      hello:[['other','This is '+f.name+', '+a(f.was)+', taken at the border. '+x.need+' matches in the arena, then the wooden sword, and they are free. I need a school that feeds them until then.'],['',pick([first(f)+' looks past you, at the light in the kitchen.',first(f)+' is counting the people in your yard.'],3)],['visitor','…','wary']],
      asks:[['What did you do before this?',['visitor',BEFORE[f.was]||'It does not matter now.','sad']],
        ['Do you want to be here?',['visitor',pick(['Look at the rope, and ask me again.','I want to be at home. Is that behind you?'],4),'hard']],
        ['Can they fight?',['other',strong(f,'It took six of us to hold them.','It took three of us. Two, if one of us had been sober.','They were holding the spear the wrong way round.'),strong(f,'sad','plain','glad')],['',strong(f,'The officer rubs one shoulder. For the first time, '+first(f)+' nearly smiles.',first(f)+' looks at the officer’s black eye, and says nothing.',first(f)+' looks at the ground.')]]],
      yes:[['one',pick(['Here. It is still warm.','Nobody sleeps on the floor here. That one is yours.'],5)],['visitor','Which door is locked at night?','wary'],['one','None of them.']],no:[['other','Then we walk.']]
    }),
    debtor:(s,x,f,pick)=>({
      time:'dusk',dress:'tunic',
      knock:[['','Somebody knocks, waits, and knocks again, a little more quietly.'],['bato',pick(['That one has practised what to say. You can hear it.','They have walked past the gate four times already.'],1)]],
      hatch:[['visitor',pick(['I am not selling anything. I have nothing left to sell.','Good evening. Is this where people go when they have tried everything else?'],2),'sad']],
      hello:[['visitor','I am '+f.name+'. I was '+a(f.was)+' until last winter, and I owe '+dn(x.need)+'.'],['visitor','I have sold the house, the donkey and the good chair. I have two arms left. How much do they pay for those?','sad']],
      asks:[['What happened?',['visitor',BEFORE[f.was]||'I trusted a friend with a boat.','sad']],['Who do you owe?',['visitor','Two men. They are polite, and very large. They know where everybody lives.','wary']],
        ['Have you ever fought?',['visitor',strong(f,'Every night, in the street behind the market. I never told my family.','With my brother. I won more than I lost.','I have been hit a great deal. Does that count?'),strong(f,'wary','plain','sad')]]],
      yes:[['visitor','Which end do I hold?','wary'],['one',pick(['The end that is not shiny.','You are joking. Tell me that you are joking.'],5)]],no:[['visitor','Thank you for opening. Most people did not.','sad']]
    }),
    stranger:(s,x,f,pick)=>({
      time:'day',dress:'cloak',tag:true,goat:true,
      knock:[['','Noon. Somebody is knocking to the beat of a marching song, and is on the second verse.'],['bato',pick(['If that is another poet, I am not in.','Nobody that cheerful has ever paid for anything.'],1)]],
      hatch:[['visitor',pick(['You may look at me through the little window first. Most people need a moment.','Good people! Your luck has arrived!'],2),'glad']],
      hello:[['visitor',x.wins+' matches. '+x.wins+' wins. You have not heard of '+f.name+'? Then you have not been east.','glad'],['bato','The cloak is splendid. There is a price tag on it.']],
      asks:[['What did you do in the east?',['visitor',BEFORE[f.was]||'I won, mostly.','glad']],['Do you have papers?',['visitor','Papers burn. Songs do not.','glad'],['visitor','Also, they burned.','sad']],['Why did you leave?',['visitor','I ran out of people to fight.','wary'],['','It is the first thing they have said quietly.']]],
      yes:[['visitor','Which one of you is the best?','glad'],['one','They mean me, right?']],no:[['visitor','A pity. For you, I mean.','glad']]
    }),
    heir:(s,x,f,pick)=>({
      time:'dusk',dress:'tunic',coach:true,sword:true,other:{name:'The senator',sort:'senator'},
      knock:[['','A carriage has stopped outside. Somebody else has been sent to knock.'],['bato',pick(['The street was made for donkeys. That is a senator.','Four horses’ worth of carriage, and one horse. That is a senator.'],1)]],
      hatch:[['other','I do not talk through holes. Open it.','hard']],
      hello:[['other','My child wants to be a champion. I would like you to arrange that.'],['visitor','Good evening! I am '+f.name+'! I have brought my own sword. It is mostly gold.','glad'],['other','There is a purse. You will find that it is heavy.']],
      asks:[['Why the arena, '+first(f)+'?',['visitor','Everybody in our house is good at talking.'],['visitor','I would like to be good at something quiet.','sad']],['What have you done until now?',['visitor',BEFORE[f.was]||'I have read eleven books about fighting!','glad'],['','The senator studies the sky.']],['And if they lose?',['other','I would so hate that. So would whoever rents you this land.','hard']]],
      yes:[['visitor','Where do I put my books?','glad'],['one','Your what?']],no:[['visitor','Thank you for opening, anyway.','sad']]
    }),
    secret:(s,x,f,pick)=>{const foe=s.fighters[x.foe],title=x.title?'a title':'a match';return {
      time:'night',rain:number(f.id+'rain')%2>0,dress:'dark',
      knock:[['','Late at night, one knock. Then nothing, as if somebody is sorry about it already.'],['bato','I know that face. So does everybody. You decide, I only have the key.']],
      hatch:[['visitor','You know who I am. Every other gate is shut.','sad']],
      hello:[['','It is '+f.name+', who lost '+title+' to '+foe.name+'. People say they were paid for it.'],...(x.from?[['visitor',s.schools[x.from].name+' put my things in the street. It did not take long. There were not many.','sad']]:[])],
      asks:[['Did you sell that match?',['visitor',pick(['Everybody asks. Nobody waits for the answer.','Would you believe me, whatever I say?'],4),'hard']],['How are you?',['','A long silence.'],['visitor','Nobody has asked me that since.','sad']],
        ['Can you still fight?',['visitor',f.peak-E.overall(f)>=4?'Not like I did. I know a few things now that I did not know then.':'My arms do not read what is written on walls.','wary']]],
      yes:[['one',pick(['Is that who I think it is?','People will throw things at our gate. You know that.'],5)],['visitor','I can sleep in the stable.','sad'],['one','There is a bed. Come on.']],no:[['visitor','I would not have let me in either.','sad']]
    };},
    diva:(s,x,f,pick)=>({
      time:'day',dress:'cloak',trunks:true,
      knock:[['','Somebody is not knocking. Somebody is having the gate knocked on, by a boy with a stick.'],['bato','There are eleven trunks out there. I counted twice, and I am not carrying them.']],
      hatch:[['visitor',pick(['Is this a window? It is far too small for me.','Your gate needs paint. I will wait.'],2),'hard']],
      hello:[['visitor','I am '+f.name+'. You may stop looking for your manners, nobody ever finds them.','glad'],['visitor',x.from?s.schools[x.from].name+' did not deserve me. They said it too, in other words, and quite loudly.':'I have been thrown out of better schools than this one.','hard'],['bato','I have heard about this one. Brilliant, and a new wish every few weeks.']],
      asks:[['How good are you?',['visitor','You have eyes. I have noticed them, they are on me.','glad']],['What do you need?',['visitor','Very little. The best room, better soup, and an opponent I have heard of.','plain']],['Why did they throw you out?',['visitor','I told the truth about the cook.','hard'],['','Somewhere behind you, your own cook puts down a spoon.']]],
      yes:[['visitor','Which room has the window?','plain'],['one','Mine. Why?','wary'],['bato','Here we go.']],no:[['visitor','You will tell people that you met me.','hard']]
    }),
    child:(s,x,f,pick)=>{
      const g=s.fighters[f.kin.id],name=first(g),years=Math.max(1,Math.floor((s.week-g.moves.at(-1).week)/P.YEAR_WEEKS)),ago=years===1?'a year':years+' years';return {
      time:'dusk',rain:number(f.id+'rain')%3===0,dress:'dark',helm:'down',
      knock:[['','Somebody knocks twice, and then once more. Old Bato drops the keys.'],['bato',pick(['Two and one. Only '+name+' ever knocked like that. '+name+' left the arena '+ago+' ago.','That is how '+name+' knocked, coming home late. I have not heard it for '+ago+'.'],1),'wary']],
      hatch:[['','You know the helmet before you see who is in it. You know every dent.'],['bato',pick([name+'? You have not grown a day older. That cannot be right.','That is '+name+'’s helmet. But '+name+' was never that short.'],2),'wary']],
      hello:[['','For a moment nobody in the yard says anything.'],['visitor','Everybody looks at me like that. It is the helmet.','wary','up'],['visitor','I am '+f.name+'. '+name+' is my parent. This hung over our door, and I was never allowed to touch it.','plain','']],
      asks:[['Does '+name+' know that you are here?',['visitor',pick(['By now there is a pale patch over the door. So, yes.','I left a note. It says that I have gone to buy bread.'],3),'sad']],
        ['What did '+name+' tell you about us?',['visitor','That the soup is thin, and that you keep your word.','glad'],['bato','The soup is better now.']],
        ['Can you fight as well?',['visitor',strong(f,'I have beaten everybody in our street. Some of them were bakers.','I know every match '+name+' ever won. I can show you how. Slowly.','I can put the helmet on. The rest I hoped to learn here.'),strong(f,'glad','plain','sad')],['','Outside, somebody has started to shout “'+name+'!”.']]],
      yes:[['visitor','Which bed was '+name+'’s?','plain'],['one',pick(['The one with the dent in the wall. Do not ask.','That one. Nobody else has ever slept well in it.'],5)]],no:[['bato','Tell '+name+' that I still have the spare key.','sad'],['visitor','Tell them yourself.','hard']]
    };}
  };
  // The open knock of a career as a visit, or null when nobody is at the gate.
  function script(s){
    const now=s.dilemmas.now?.kind==='gate'?s.gate?.now:s.gamble?.now,f=now&&s.fighters[now.id];if(!f||now.step!=='knock'||!KINDS[now.kind])return null;
    const pick=(list,n)=>list[number(f.id+n)%list.length],v=KINDS[now.kind](s,now,f,pick);
    const mates=M.own(s).filter(g=>g!==f&&g.retireWeek===null).sort((a,b)=>number(a.id+f.id)-number(b.id+f.id)).slice(0,2);
    const swap=lines=>mates.length?lines:lines.map(l=>l[0]==='one'?['bato',...l.slice(1)]:l); // With nobody else at home, the porter answers.
    const yes=swap(v.yes);if(mates[1])yes.push(['two',pick(WELCOME[Temper.of(mates[1])],6)]);
    return {...v,kind:now.kind,id:f.id,yes,mates:mates.map(g=>g.id)};
  }
  return {PORTER,KINDS,BEFORE,WELCOME,script};
});
