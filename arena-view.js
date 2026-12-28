/* The two fighters in the arena. Draws them and moves them to match what the commentary has just said.
   It only shows what the engine decided; nothing here changes a match. */
const ArenaView=(function(A){
  'use strict';
  const HIGH=78,FRAME=50,GAP=22,REACH=[20,8,0],CORNER=34; // Drawing units, and milliseconds between frames. REACH: how much farther each stands far apart, at middle distance and close.
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  /* One script per thing that can happen: [when in ms, pose of the one acting, their step forward,
     pose of the other, how far the other is pushed back]. After the last entry both return to guard. */
  const hit=(push,end=480)=>[[0,'guard',-4,'guard',0],[80,'hit',9,'hurt',push],[end]];
  const MOVES={
    score:hit(6),
    heavy:[[0,'guard',-9,'guard',0],[150,'hit',12,'hurt',14],[900]],
    knockdown:[[0,'guard',-9,'guard',0],[150,'hit',12,'hurt',12],[330,'guard',2,'down',14],[1450,'guard',0,'rest',10],[1750]],
    miss:[[0,'hit',8,'dodge',9],[330]],
    block:[[0,'hit',8,'guard',2],[330]],
    firm:[[0,'hit',9,'guard',4],[150,'hit',7,'guard',1],[400]],
    counter:[[0,'up',0,'hit',-8],[150,'hit',13,'hurt',10],[660]],
    guard:[[0,'guard',-4,'guard',0],[330]],
    rest:[[0,'rest',-13,'guard',0],[430]]
  };
  // Every move has its own script, by its id; see WORKED in commentary.js for those with a colon.
  const TRICKS={
    thrust:hit(6,420),
    lowcut:[[0,'guard',-3,'guard',0],[120,'low',12,'hurt',7],[520]],
    highthrust:[[0,'up',-3,'guard',0],[130,'high',12,'hurt',8],[520]],
    hamstring:[[0,'high',-6,'guard',0],[180,'low',15,'hurt',11],[660]],
    leftright:[[0,'high',5,'hurt',4],[130,'hit',11,'hurt',8],[520]],
    spinning:[[0,'high',-6,'guard',0],[130,'dodge',4,'guard',0],[260,'hit',15,'hurt',13],[740]],
    netcast:[[0,'high',-5,'guard',0],[160,'up',8,'hurt',4],[540]],
    dragdown:[[0,'up',10,'hurt',0],[200,'rest',-4,'hurt',-6],[660]],
    spearcast:[[0,'high',-10,'guard',0],[260,'hit',4,'hurt',16],[840]],
    'netcast:nets':[[0,'up',6,'hurt',-3],[260,'rest',2,'down',0],[800]],
    stepsting:[[0,'dodge',-5,'hit',-6],[130,'hit',12,'hurt',9],[620]],
    outofreach:[[0,'dodge',-9,'hit',-7],[480]],
    keepdistance:[[0,'hit',12,'guard',12],[260,'guard',4,'guard',14],[620]],
    laststand:[[0,'down',2,'guard',0],[340,'low',4,'guard',0],[560,'high',8,'hurt',6],[1000]],
    rooted:[[0,'hurt',-4,'guard',0],[240,'low',2,'guard',0],[600]],
    openvein:[[0,'low',9,'hurt',5],[520]],'openvein:bleeds':[[0,'guard',0,'rest',2],[420]],
    slash:[[0,'high',-3,'guard',0],[140,'hit',11,'hurt',8],[520]],
    feint:[[0,'high',2,'up',2],[220,'low',12,'hurt',7],[640]],
    lunge:[[0,'guard',-10,'guard',0],[160,'hit',17,'hurt',12],[620]],
    overhead:[[0,'high',-7,'guard',0],[280,'hit',13,'hurt',14],[840]],
    bash:[[0,'guard',-6,'guard',0],[120,'bash',12,'hurt',11],[540]],
    check:[[0,'guard',-12,'guard',0],[180,'bash',16,'hurt',14],[640]],
    riposte:[[0,'up',0,'hit',-8],[150,'hit',13,'hurt',10],[660]],
    perfect:[[0,'up',0,'hit',-8],[200,'low',14,'hurt',14],[860]],
    'perfect:floors':[[0,'low',8,'down',14],[900]],
    deflect:[[0,'up',0,'hit',-8],[480]],
    pin:[[0,'bash',6,'hurt',-4],[800]],
    deceptive:[[0,'up',3,'hurt',0],[700]],
    double:[[0,'high',6,'hurt',8],[140,'hit',13,'hurt',11],[600]],
    relentless:[[0,'hit',11,'hurt',8],[160,'high',6,'hurt',9],[300,'hit',13,'hurt',12],[440,'low',9,'hurt',13],[580,'hit',15,'hurt',16],[1000]],
    breaker:[[0,'high',-4,'hurt',4],[180,'hit',14,'hurt',15],[700]],
    wind:MOVES.rest,rise:[[0,'down',4,'guard',0],[260,'low',4,'guard',0],[620]],
    'overhead:breaks':[[0,'hit',10,'up',8],[600]],'bash:breaks':[[0,'bash',10,'hurt',10],[600]],'feint:breaks':[[0,'low',8,'up',6],[600]],
    'check:pounces':[[0,'high',4,'down',12],[240,'low',12,'down',12],[760]]
  };
  // Moves of other classes that look the same from the stands.
  const LIKE={
    thrust:['shortcut','jab','hookcut','spearthrust'],slash:['backhand','crosscut'],lunge:['longthrust','fullstretch'],overhead:['swing','cleave','harpoon','overtop','scissor'],
    bash:['shove','netlash','smallshield','hiltpunch','roundpunch'],check:['ramming','shieldrush'],feint:['falsecast','falseangle','onelies','lowhigh'],
    riposte:['shortanswer','quickreturn','otherhand','dagger'],perfect:['mirrorcut','betweenplates'],'perfect:floors':['mirrorcut:floors','betweenplates:floors'],
    deflect:['towerwall','glance','roundwall','letitring'],pin:['shutdoor','catchblade','bladecatch'],deceptive:['emptynet','blindside'],
    double:['thirdcut'],relentless:['tempest'],breaker:['wideopen','haulthem','salt','slowmarch','waitforit','behindpoint','gathering','bloodup','faststrike'],wind:['longbreath','freshlegs'],
    'overhead:breaks':['cleave:breaks','harpoon:breaks','overtop:breaks','scissor:breaks','spearcast:breaks'],
    'bash:breaks':['shove:breaks','netlash:breaks','smallshield:breaks','hiltpunch:breaks','roundpunch:breaks'],
    'feint:breaks':['falsecast:breaks','falseangle:breaks','onelies:breaks','lowhigh:breaks'],
    'check:pounces':['ramming:pounces','dragdown:pounces','hamstring:pounces','shieldrush:pounces'],stepsting:['slipcut','stepinside'],outofreach:['stepback'],keepdistance:['atbay']
  };
  for(const [id,others] of Object.entries(LIKE))for(const x of others)TRICKS[x]=TRICKS[id];
  function create(box){
    const canvas=box.querySelector('canvas'),pop=box.querySelector('.arena-pop');
    let fighters=[],hour='dusk',venue=2,back=null,unit=2,timer=null,script=null,began=0,speed=1,final=null,apart=false,beat=0,dist=0,gap=GAP+REACH[0];
    let body=[];const now=[{stamina:100,momentum:50},{stamina:100,momentum:50}];
    const width=()=>Math.ceil(box.clientWidth/unit);
    function backdrop(){
      if(!box.clientWidth)return;
      unit=box.clientWidth<700?2:3;back=Venues.inside(venue,width(),HIGH,hour);A.standards(back,fighters,hour);
      canvas.style.width=width()*unit+'px';box.style.height=HIGH*unit+'px';
    }
    // Where each fighter should be at this moment.
    function targets(){
      if(final)return final.map(pose=>({pose,x:pose==='down'?8:0}));
      if(apart)return [0,1].map(()=>({pose:'rest',x:-CORNER}));
      if(script){
        // Without motion, hold the one moment that tells the story.
        const key=script.moves.length-2,t=calm.matches?script.moves[Math.min(key,2)][0]:(performance.now()-began)*speed,now=script.moves.filter(m=>m[0]<=t).pop();
        if(now.length===1)script=null;
        else{const [,act,forward,other,push]=now,step=forward>5?gap-GAP:0,back=push<-5?gap-GAP:0,a={pose:act,x:forward+step*1.6},b={pose:other,x:-push+back*1.6};return script.fighter?[b,a]:[a,b];}
      }
      return [0,1].map(()=>({pose:'guard',x:0}));
    }
    function draw(){
      if(!back||back.w!==width())backdrop();if(!back)return;
      const goal=targets(),fresh=body.length!==2;beat++;
      gap=calm.matches?GAP+REACH[dist]:gap+(GAP+REACH[dist]-gap)*.18;
      const drift=final||apart?0:Math.max(-1,Math.min(1,(now[0].momentum-now[1].momentum)/60))*Math.min(30,back.w/9);
      body=goal.map((g,i)=>{
        let joints=A.POSE[g.pose];
        if(g.pose==='guard'&&!final){
          // Tired fighters sag; fresh ones stay light on their feet.
          joints=A.mix(joints,A.POSE.rest,Math.max(0,(45-now[i].stamina)/45)*.8);
          const sway=Math.sin((beat+i*7)*.32)*1.2;joints=A.shift(joints,sway);
        }
        const was=body[i],still=fresh||calm.matches;
        const x=still?g.x:was.x+(g.x-was.x)*.4;
        return {x,joints:still||A.near(was.joints,joints)?joints:A.mix(was.joints,joints,.5)};
      });
      A.arenaFrame(back,fighters,body.map((b,i)=>({joints:b.joints,x:back.w/2+drift+(i?1:-1)*(gap-b.x)}))).to(canvas);
    }
    function run(on){clearInterval(timer);timer=null;if(on&&!calm.matches)timer=setInterval(()=>{if(!document.hidden)draw();},FRAME);draw();}
    function shake(name){box.classList.remove('jolt','slam');void box.offsetWidth;box.classList.add(name);}
    return {
      // Both fighters on guard, before the first exchange. level: whose arena it is, 0 to 3; see venues.js.
      start(pair,time,level=2){fighters=pair;hour=time;venue=level;final=script=null;apart=false;dist=0;gap=GAP+REACH[0];body=[];back=null;pop.textContent='';pop.className='arena-pop';for(const n of now)Object.assign(n,{stamina:100,momentum:50});draw();},
      run,redraw(){back=null;draw();},
      // act: {type, fighter} from commentary.js. loss: condition it cost. at: how far apart they stand, from 0 (far) to 2 (close).
      play(act,loss,pace,meters,at=dist){
        speed=pace;dist=at;if(meters)meters.forEach((m,i)=>Object.assign(now[i],{stamina:m.stamina,momentum:m.momentum}));
        if(act?.type==='horn'){apart=true;script=null;}else if(act?.type==='begin')apart=false;
        else if(calm.matches)script=null;
        // The editor rises and both stand apart; then the winner lifts the palm. Nobody does after a draw.
        if(act?.type==='verdict'){apart=true;script=null;}
        else if(act?.type==='palm'){apart=false;script=null;final=[0,1].map(i=>i===act.fighter?'palm':'rest');}
        const steps=act&&(['score','heavy','move'].includes(act.type)&&TRICKS[act.move]||MOVES[act.type]);
        if(steps){apart=false;script={moves:steps,fighter:act.fighter};began=performance.now();}
        if(loss){
          pop.textContent='−'+loss.amount;pop.className='arena-pop '+(loss.fighter?'ours':'theirs')+(['heavy','knockdown'].includes(act?.type)?' loud':'');
          pop.style.left=50+(loss.fighter?1:-1)*Math.min(32,(gap+14)*100/width())+'%';void pop.offsetWidth;pop.classList.add('go');
          if(act?.type==='knockdown')shake('slam');else if(act?.type==='heavy')shake('jolt');
        }
        if(!timer)draw();
      },
      // How it ended. poses: one name for each fighter.
      finish(poses,time){final=poses;script=null;if(time!==hour){hour=time;back=null;}draw();clearTimeout(this.rest);this.rest=setTimeout(()=>{if(final)run(false);},1500);}
    };
  }
  return {create};
})(Art);
