/* The tutorial of a new career: one short message at a time over the bottom of the screen, with the button to
   press lit up, and a Next button that presses it. It works out from the career and the screen where the player is,
   so it cannot get out of step, and it changes nothing itself. Afterwards it gives a few tips, each of them once.

   save.lesson: {step: 1 to 6, or 0 when over; week it began; xp: spent on training when step 5 began;
   bar: how many of the three bars Next has passed; seen: tips given}.
   Careers from before there was a tutorial have none, and get neither until it is started from the Guide. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./career.js'),require('./titles.js'),require('./cup.js'),require('./tournaments.js'),require('./training-view.js'));
  else root.LessonView=factory(root.Career,root.Titles,root.SchoolsCup,root.Tournaments,root.TrainingView);
})(typeof globalThis!=='undefined'?globalThis:this,function(C,B,Cup,Tour,T){
  'use strict';
  const STEPS=6,LOW=45; // Morale under LOW is unhappy.
  const begin=s=>{s.lesson={step:1,week:s.week,seen:s.lesson?.seen||[]};};
  const over=s=>{if(s.lesson)s.lesson.step=0;};
  const fresh=(s,b)=>b.week===s.week&&b.status==='booked';
  // Those who can learn something now, first the ones with a technique ready.
  const learnable=s=>C.roster(s).map(f=>C.fighter(s,f.id)).filter(f=>!f.auto&&T.offer(f)).sort((a,b)=>T.ready(b)-T.ready(a));
  const nav=part=>'[data-part='+part+']';

  // What the three bars mean, one after another over the first half of a match. Nothing after that.
  const BARS=[
    ['condition','Condition is how much more a fighter can take. It does not come back, and at 0 the match is over.'],
    ['stamina','Stamina is breath. A tired fighter misses more and hits softer. Some of it comes back between rounds.'],
    ['momentum','Momentum shows who has the upper hand. Whoever has it moves first and lands more.']
  ],EACH=5; // Exchanges for each.

  /* Moves the lesson on as far as what has happened allows, and says what to show: {key, step, text, target, press, last},
     or null. target is where to look, the first of them that can be seen; Next presses that too, or press if there is
     one. A step without anything to press moves on by pass(). last: nothing comes after it.
     ui: {card: what stands around the matches of the week: next, word or report, or null; view, fighter: on the upgrade page, picker: open, match: running or just over, corner: open, before: no round fought yet, result: shown} */
  function look(s,ui){
    const l=s.lesson;if(!l||!l.step)return null;
    const say=(key,text,target=[],rest={})=>({key:l.step+key,step:l.step,text,target,press:target,last:false,...rest});
    const booked=s.bookings.find(b=>fresh(s,b));
    if(l.step<5&&ui.card){
      if(ui.card==='report'){l.step=4;return say('result','What they earned, and why it went that way. If you have more matches in a week, messengers tell you here about the ones you missed.',['#card .report-row','#card .letter','#card [data-card-home]'],{press:['#card [data-card-home]']});}
      l.step=Math.max(l.step,2);return ui.card==='next'?say('send','You are in their corner. Send them in, or choose a plan first.',['#card [data-card-go]']):null;
    }
    if(l.step<4&&ui.match){
      if(ui.result)l.step=4;
      else if(ui.corner&&ui.before){l.step=2;return say('pace','Here you can give orders. None are needed for a first match. Then send them in.',['#corner [data-go]']);}
      else{
        l.step=3;if(ui.corner)return say('break','A break between rounds. You may change the plan here, or keep it.',['#corner [data-go]']);
        const bar=BARS[Math.max(l.bar||0,Math.floor(Math.max(0,ui.match.turn-1)/EACH))];return bar?say(bar[0],bar[1],['#fighters .meter.'+bar[0]],{press:null}):null;
      }
    }
    // Next week was pressed before the lesson came to it.
    if(l.step<6&&s.week>l.week){if(s.bookings.some(b=>b.week>=l.week&&b.status==='completed'))l.step=6;else l.week=s.week;}
    if(l.step===2&&!booked)l.step=1;
    if(l.step===1&&booked)l.step=2;
    if(l.step===1){
      if(!C.roster(s).some(f=>C.readyWeek(s,f.id)<=s.week))return say('rest','Nobody is ready to fight. Press Next week.',['#advance']);
      if(ui.picker)return say('foe','Pick somebody your fighter should beat. “Should win” is a good start, though very easy wins pay and teach less.',['#picker .easiest [data-book]','#picker .panel-close']);
      if(ui.view==='calendarView')return say('who','Choose who fights. The number is how good they are overall.',['#calendar [data-pick]','#calendar [data-fight-week="'+s.week+'"][aria-pressed=false]','#advance']);
      return say('book','Your fighters earn money and XP by fighting. Book your first match.',['#weekStrip .primary[data-to=calendarView]','#homeInfo .primary[data-to=calendarView]',nav('matches')]);
    }
    if(l.step===2||l.step===3){
      if(!booked&&!ui.match)l.step=5;
      else return say('go','The match is booked. You can be there for two matches a week, so go to this one.',['#calendar [data-start-card]','#weekStrip .primary[data-to=calendarView]','#homeInfo .primary[data-to=calendarView]',nav('matches')]);
    }
    if(l.step===4){
      if(ui.match)return say('result','What they earned is at the top, and under it why it went that way.',['#result .takings','#back'],{press:['#back']});
      l.step=5;
    }
    if(l.step===5){
      const able=learnable(s);l.xp??=spent(s);
      if(spent(s)>l.xp||!able.length)l.step=6;
      else{
        if(ui.view==='trainingView'){
          const f=able.find(f=>f.id===ui.fighter),at=f&&T.offer(f);
          if(!f)return say('other','Pick somebody who can learn something now.',able.flatMap(f=>['#fighterStrip [data-open="'+f.id+'"]','#trainingView .training-open[data-open="'+f.id+'"]']));
          return say('buy','Press the gold button to learn it, or pick another green mark. Next keeps the XP for later.',['#trainingView .up-panel [data-train]:not(:disabled)','#trainingView [data-branch="'+at.branch+'"][aria-pressed=false]','#trainingView [data-node="'+at.node+'"]'],{press:null});
        }
        if(ui.view==='profileView')return say('tab','Open Upgrades to spend their XP.',['#fighterTabs [data-tab=upgrades]',nav('fighters')]);
        if(ui.view==='rosterView')return say('pupil','Open somebody who can learn something now.',able.map(f=>'#roster [data-profile="'+f.id+'"]'));
        return say('train','Matches bring XP. Spend it on something new.',[nav('fighters')]);
      }
    }
    if(s.week===l.week)return say('week','Fighters rest a week or two after a match in the Pits, and longer after bigger ones. When you are done, press Next week.',['#advance']);
    return say('end','That is a week. Look for new people under Recruit, and tap ? whenever you want to know more.',[nav('market')],{press:null,last:true});
  }
  // Next, on a message with nothing to press: the next of the three bars, or training left for later.
  function pass(s,x){
    const l=s.lesson,bar=BARS.findIndex(([k])=>x.key===3+k);
    if(bar>=0)l.bar=bar+1;else if(l.step===5)l.step=6;
  }
  // Everything the player's fighters have learned, as one number that goes up when they train and never by itself.
  const spent=s=>C.roster(s).reduce((n,f)=>n+Object.values(f.skills).reduce((a,b)=>a+b,0)+Object.values(f.techniques||{}).reduce((a,b)=>a+(Number(b)||0),0)+Object.values(f.attrs).reduce((a,b)=>a+b,0),0);

  /* ---- Tips, once each ---- */
  const TIPS=[
    ['title',s=>B.asked(s).length,'Somebody wants a title match with one of yours. The winner takes the title. No answer by next week means yes.','events'],
    ['contract',s=>C.talks(s).length,'Some contracts end with this year. Agree new ones under School, then Money, or those fighters may leave.','money'],
    ['unhappy',s=>C.roster(s).some(f=>f.morale!==null&&f.morale<LOW),'One of your fighters is unhappy. Wins and matches cheer them up. Somebody bitter will not stay.','morale'],
    ['cup',s=>Cup.own(s)&&s.race.pick?.seen,'Your school is in the Schools Cup. Up to five of yours meet five of theirs, and there are three rounds in three weeks, so keep them rested.','events'],
    ['tour',s=>s.tours.now.some(t=>!t.winner&&t.field.some(id=>C.inSchool(s,id))),'One of your fighters is in a tournament. The matches are booked already. Keep them rested for it.','events']
  ];
  // The tip for this week, if something is new: {key, text, page}. One at a time, and none in the first two weeks.
  function tip(s){
    const l=s.lesson;if(!l||l.step||s.week<l.week+2)return null;
    const x=TIPS.find(([key,when])=>!l.seen.includes(key)&&when(s));
    return x?{key:x[0],text:x[2],page:x[3]}:null;
  }
  const seen=(s,key)=>{if(!s.lesson.seen.includes(key))s.lesson.seen.push(key);};

  /* ---- On the page ---- */
  // state() gives {save, ui}, with save null outside a career; changed() stores it.
  function start(document,{state,changed}){
    const window=document.defaultView,box=document.createElement('aside');
    box.id='lesson';box.className='lesson';box.hidden=true;box.setAttribute('role','status');document.body.append(box);
    let shown='',lit=null,now=null;
    const visible=el=>{if(!el||el.disabled)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&window.getComputedStyle(el).visibility!=='hidden';};
    const find=list=>list.map(q=>[...document.querySelectorAll(q)].find(visible)).find(Boolean)||null;
    const light=el=>{if(el===lit&&(!el||el.classList.contains('lit')))return;lit?.classList.remove('lit');lit=el;el?.classList.add('lit');};
    const hide=()=>{box.hidden=true;shown='';light(null);document.body.classList.remove('has-lesson');};
    function draw(){
      const {save,ui}=state();if(!save?.lesson||document.querySelector('#guide[open]'))return hide();
      const before=save.lesson.step,x=now=look(save,ui),t=x||ui.match||ui.view!=='homeView'?null:tip(save);
      if(save.lesson.step!==before)changed();
      if(!x&&!t)return hide();
      const key=save.uid+(x?x.key:'tip'+t.key);
      // A list of opponents lies over everything else, so the message goes inside it.
      const home=document.querySelector('#picker[open]')||document.body;if(box.parentElement!==home)home.append(box);
      document.body.classList.add('has-lesson');box.classList.toggle('low',!!ui.match);box.hidden=false;
      const target=x?find(x.target):null,moved=target!==lit;light(target);
      if(key!==shown){shown=key;box.innerHTML='<p>'+(x||t).text+'</p><div>'+(x?'<small>Step '+x.step+' of '+STEPS+'</small>'+(x.last?'<button class="primary" data-lesson="over">Done</button>':'<button class="link" data-lesson="over">Skip the tutorial</button><button class="primary" data-lesson="next">Next</button>'):'<button class="link" data-guide="'+t.page+'">More in the Guide</button><button data-lesson="'+t.key+'">Got it</button>')+'</div>';}
      else if(!moved)return;
      // Keeps what it speaks of clear of the message.
      document.body.style.setProperty('--lesson',box.offsetHeight+16+'px');
      if(target){const r=target.getBoundingClientRect(),top=box.getBoundingClientRect().top;if(r.bottom>top-8&&!target.closest('.gamenav,#lesson')||r.top<0){target.scrollIntoView({block:'center'});const under=target.getBoundingClientRect().bottom+12-top;if(under>0)window.scrollBy(0,under);}}
    }
    box.addEventListener('click',e=>{
      const b=e.target.closest('[data-lesson]');if(!b)return;const {save}=state();
      if(b.dataset.lesson==='next'){if(now?.press)return find(now.press)?.click();pass(save,now);}
      else if(b.dataset.lesson==='over')over(save);else seen(save,b.dataset.lesson);
      changed();draw();
    });
    document.addEventListener('click',()=>window.setTimeout(draw,0));
    window.setInterval(draw,300);
    return {draw};
  }
  return {STEPS,TIPS,begin,over,look,pass,tip,seen,start};
});
