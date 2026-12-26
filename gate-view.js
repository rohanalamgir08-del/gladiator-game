/* A knock at the gate as a scene over the whole screen. First the talk: the knock, eyes in the hatch, the open gate, questions
   and the choice. Then the ending, seen from the side: they walk in and meet your people, or down the road again.
   The words are from gate-lines.js, the pictures from gate-art.js. The choice itself is made by game.js, and is saved before
   the ending is played, so leaving halfway changes nothing. */
const GateView=(function(E,C,L,G){
  'use strict';
  const STEP=70,SPEED=3.4;                                   // Milliseconds for a frame of the ending, and how far somebody walks in one.
  const VIEW={road:112,street:190,gate:262,yard:400};        // The middle of the picture there.
  const FACE=[40,100,120,140],BESIDE=[18,112,103,120],HELMET=[40,84,120,140],SHUT=[40,78,120,140]; // Where faces are at the gate. Under a helmet the eyes sit lower, and lower still behind a closed one.
  const waits=v=>v.hatch.find(([who])=>['visitor','other'].includes(who))?.[0]||'visitor'; // Whose eyes are in the hatch.
  const place=c=>c.helm==='down'?SHUT:c.helm||c.F.helm?HELMET:FACE;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visit=0,box=null,fast=false; // visit changes with every scene, so that an old one stops talking. fast: the player skips.
  const pause=ms=>new Promise(r=>setTimeout(r,calm()||fast?0:ms));

  /* ---- The box under the picture ---- */
  // Buttons. Gives back the number of the one that was pressed.
  const ask=buttons=>new Promise(r=>{
    const el=document.createElement('div');el.className='visit-answers';
    el.innerHTML=buttons.map((b,i)=>'<button data-answer="'+i+'" class="'+(b.kind||'visit-choice')+'"'+(b.error?' disabled':'')+'><strong>'+esc(b.label)+'</strong>'+(b.effect?'<small>'+esc(b.effect)+'</small>':'')+(b.error?'<small class="unmet">'+esc(b.error)+'</small>':'')+'</button>').join('');
    box.querySelector('.visit-answers')?.remove();box.append(el);el.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    el.onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled){el.remove();r(+b.dataset.answer);}};
  });
  // One line, letter by letter. The first tap finishes it, the next goes on. talking(true/false) moves whoever speaks.
  async function say(name,text,n,talking=()=>{}){
    if(n!==visit||fast)return;
    box.innerHTML='<button class="visit-line'+(name?'':' told')+'">'+(name?'<b>'+esc(name)+'</b>':'')+'<span aria-hidden="true"><span></span><i></i></span><span class="sr-only">'+esc(text)+'</span><em hidden>Tap to go on</em></button><button class="visit-skip link">Skip</button>';
    const el=box.firstChild,[now,rest]=el.querySelectorAll('[aria-hidden]>*'),all=name?'“'+text+'”':text;let i=calm()?all.length:0,over=false;
    el.focus({preventScroll:true});
    const put=()=>{now.textContent=all.slice(0,i);rest.textContent=all.slice(i);}; // What is still to come is there but unseen, so nothing jumps.
    return new Promise(done=>{
      const end=()=>{clearInterval(timer);talking(false);over=true;el.querySelector('em').hidden=false;};
      const step=()=>{if(n!==visit){clearInterval(timer);return;}i=Math.min(all.length,i+2);put();if(i>=all.length)end();},timer=setInterval(step,40);
      put();talking(true);
      el.onclick=()=>{if(over)done();else{i=all.length;step();}};
      box.lastChild.onclick=()=>{clearInterval(timer);talking(false);fast=true;done();};
    });
  }
  // The question itself. Whoever has skipped the talk still reads what it is about.
  function choose(s,q,skipped){
    const f=C.fighter(s,q.people[0]),facts=q.facts||[['Overall',E.overall(f)],['Class',E.CLASSES[f.loadout].name],['Age',f.age]],last=q.options.at(-1);
    fast=false;
    box.innerHTML='<h2>'+esc(q.title)+'</h2>'+(skipped?'<p>'+esc(q.text)+'</p>':'')+'<dl>'+facts.map(([k,x])=>'<div><dt>'+k+'</dt><dd>'+esc(x)+'</dd></div>').join('')+'</dl><p class="muted">No answer by next week means “'+esc(last.label)+'”.</p>';
    return ask(q.options);
  }

  /* ---- The gate from the front ---- */
  const layer=(name,url,[x,y,w,h],inside='')=>'<div class="'+name+'" style="background-image:url('+url+');left:calc('+x+'*var(--k));top:calc('+y+'*var(--k));width:calc('+w+'*var(--k));height:calc('+h+'*var(--k))">'+inside+'</div>';
  function front(v,cast,seen){
    const {w,h,x,y,wide,hatch:[hx,hy,hw,hh]}=G.GATE,alone=waits(v);
    return '<div class="gate '+v.time+(seen?' open':'')+'">'+layer('street',G.street(v),[0,0,w,h])+(v.rain?'<div class="rain"></div>':'')+
      (cast.other?layer('guest beside',G.face(cast.other),BESIDE):'')+layer('guest main',G.face(cast[seen?'visitor':alone]),place(cast[seen?'visitor':alone]))+'<div class="glow"></div>'+
      layer('door',G.door(v),[x,y,wide,h-y],'<div class="slot" style="left:calc('+(hx-x)+'*var(--k));top:calc('+(hy-y)+'*var(--k));width:calc('+hw+'*var(--k));height:calc('+hh+'*var(--k))">'+layer('shutter',G.shutter(v),[0,0,hw,hh])+'</div>')+
      layer('wall',G.gateWall(v),[0,0,w,h])+(v.time==='day'?'':'<i class="torch l"></i><i class="torch r"></i>')+'</div>';
  }
  // Talks until the player has chosen. Gives back the number of the answer, or null when somebody left the scene.
  async function talk(scene,s,q,v,cast,names,n,seen,met){
    scene.innerHTML=front(v,cast,seen);
    const gate=scene.firstChild,main=gate.querySelector('.main'),beside=gate.querySelector('.beside'),alone=waits(v),moods={};let opened=seen;
    const show=(node,who,shut)=>{node.style.backgroundImage='url('+G.face(cast[who],moods[who],shut)+')';if(node===main)main.style.top='calc('+place(cast[who])[1]+'*var(--k))';};
    const speaker=(who,mood='plain')=>{
      const node=!opened?(who===alone?main:null):who==='visitor'?main:who==='other'?beside:null;
      if(node){moods[who]=mood;show(node,who);}
      for(const g of[main,beside])g?.classList.toggle('quiet',opened&&!!node&&g!==node);
      return on=>node?.classList.toggle('talks',on);
    };
    const lines=async list=>{for(const [who,text,mood,helm] of list){if(n!==visit)return;if(helm!==undefined)cast.visitor.helm=helm;const talking=speaker(who,mood);await say(names[who],text,n,talking);}};
    const blink=setInterval(()=>{if(n!==visit||!main.isConnected)return clearInterval(blink);const who=()=>opened?'visitor':alone;show(main,who(),true);setTimeout(()=>show(main,who()),130);},3700);
    const enter=()=>{opened=true;speaker('');show(main,'visitor');gate.classList.add('open');};
    let skipped=seen;
    if(!seen){
      await pause(400);if(n!==visit)return null;
      gate.classList.add('knock');setTimeout(()=>gate.classList.remove('knock'),1300);
      await lines(v.knock);if(n!==visit)return null;
      if(!fast){box.innerHTML='';await ask([{label:'Look through the hatch',kind:'primary'}]);if(n!==visit)return null;}
      gate.classList.add('peek');await pause(400);await lines(v.hatch);if(n!==visit)return null;
      if(!fast){box.innerHTML='';await ask([{label:'Open the gate',kind:'primary'}]);if(n!==visit)return null;}
      enter();met();await pause(800);await lines(v.hello);if(n!==visit)return null;if(cast.visitor.helm){cast.visitor.helm='';show(main,'visitor');}skipped=fast;
    }
    for(const left=[...v.asks];left.length&&!fast;){
      if(n!==visit)return null;
      speaker('');box.innerHTML='<h2>'+esc(q.title)+'</h2>';
      const i=await ask([...left.map(a=>({label:a[0],kind:'visit-ask'})),{label:'Make up your mind',kind:'primary'}]);if(n!==visit)return null;
      if(i===left.length)break;
      await lines(left.splice(i,1)[0].slice(1));
    }
    if(n!==visit)return null;speaker('');
    const i=await choose(s,q,skipped);return n===visit?i:null;
  }

  /* ---- The street, the gate and the yard from the side ---- */
  function stage(scene,v,cast,names,n){
    scene.innerHTML='<canvas aria-hidden="true"></canvas><div class="bubble" hidden></div>';
    const [canvas,bubble]=scene.children,set={open:true,coach:v.coach?80:null},people=[];let t=0,cam=VIEW.street,goal=cam,talker=null,w=200,k=2;
    const by=who=>people.find(a=>a.who===who),add=(who,x,dir,pose='')=>{if(cast[who])people.push({who,c:cast[who],x,dir,pose});};
    const left=()=>Math.max(0,Math.min(G.LAND.w-w,cam-w/2));
    const draw=()=>{
      G.side(v,left(),w,people,t,set).to(canvas);const who=by(talker);if(!who)return;
      const x=(who.x-Math.round(left()))*k,half=bubble.offsetWidth/2,m=Math.max(half+8,Math.min(scene.clientWidth-half-8,x));
      bubble.style.left=m+'px';bubble.style.bottom=(G.LAND.h-G.LAND.y+72)*k+'px';bubble.style.setProperty('--tail',Math.max(16,Math.min(half*2-16,x-m+half))+'px');
    };
    const move=(a,key,d)=>{if(Math.abs(d)<=SPEED||fast||calm()){a[key]=a.to;a.to=null;a.moving=false;a.done();}else{a[key]+=Math.sign(d)*SPEED;a.moving=true;}};
    const timer=setInterval(()=>{
      if(n!==visit||!canvas.isConnected)return clearInterval(timer);
      t++;k=scene.clientHeight/G.LAND.h;w=Math.min(G.LAND.w,Math.max(120,Math.ceil(scene.clientWidth/k)));
      cam=Math.abs(goal-cam)<5||fast||calm()?goal:cam+(goal-cam)*.16;
      for(const a of people)if(a.to!=null){if(a.to!==a.x)a.dir=Math.sign(a.to-a.x);move(a,'x',a.to-a.x);}
      if(set.to!=null){set.going=Math.sign(set.to-set.coach);move(set,'coach',set.to-set.coach);}
      draw();
    },STEP);
    const go=(a,to)=>new Promise(r=>{if(!a)return r();a.to=to;a.done=r;});
    return {set,add,by,walk:(who,x)=>go(by(who),x),drive:x=>set.coach==null?null:go(set,x),leave:who=>{const i=people.indexOf(by(who));if(i>=0)people.splice(i,1);},
      look:async at=>{goal=VIEW[at];await pause(600);},shut:async()=>{set.open=false;await pause(350);},
      // A line over somebody's head, or from the storyteller in the box.
      say:async(who,text)=>{
        if(!who){fast=false;return say('',text,n);}
        if(fast||n!==visit)return;
        talker=who;bubble.hidden=false;bubble.textContent=text;draw();box.innerHTML='<p class="visit-who">'+esc(names[who])+'</p>';
        await new Promise(r=>{scene.onclick=r;ask([{label:'Go on',kind:'primary'},{label:'Skip',kind:'visit-plain'}]).then(i=>{fast=i===1;r();});});
        scene.onclick=null;bubble.hidden=true;talker=null;
      }};
  }
  async function walksIn(at,v){
    if(v.tied)at.by('visitor').pose='free';
    await Promise.all([at.walk('visitor',340),at.walk('other',92)]);at.leave('other');
    if(v.coach)await at.drive(-90);
    await at.shut();await at.look('yard');for(const [who,text] of v.yes)await at.say(who,text);
  }
  async function walksOff(at,v){
    for(const [who,text] of v.no)await at.say(who,text);
    await at.shut();await at.look('road');
    if(v.coach){await Promise.all([at.walk('visitor',92),at.walk('other',92)]);at.leave('visitor');at.leave('other');await at.drive(-90);}
    else await Promise.all([at.walk('visitor',-60),at.walk('other',-28)]);
  }

  /* ---- A visit from beginning to end ----
     dialog: where it is shown. s: the career. met(): the gate has been
     opened. decide(i): answers the open question and gives back what is said about it, or
     throws. seen: the talk has been heard before, so it begins at the open gate. Leaving is always possible. */
  async function open(dialog,s,{decide,seen=false,met=()=>{}}){
    const v=L.script(s),n=++visit;if(!v)return;
    fast=false;G.forget();
    dialog.innerHTML='<button class="visit-later" data-later>Later</button><div class="visit-scene"></div><div class="visit-box"></div>';
    const scene=dialog.querySelector('.visit-scene'),later=dialog.querySelector('.visit-later'),leave=()=>dialog.close();box=dialog.querySelector('.visit-box');
    later.onclick=leave;dialog.onclose=()=>{visit++;dialog.innerHTML='';};if(!dialog.open)dialog.showModal();
    const f=C.fighter(s,v.id),cast={visitor:G.fighter(f,v.dress,{tag:v.tag,sword:v.sword,carries:!!v.helm,helm:seen?'':v.helm}),bato:G.extra('bato')},names={visitor:f.name,bato:L.PORTER,'':''};
    if(v.other){cast.other=G.extra(v.other.sort);names.other=v.other.name;}
    v.mates.forEach((id,i)=>{const who=['one','two'][i];cast[who]=G.fighter(C.fighter(s,id));names[who]=C.fighter(s,id).name;});
    let q=C.dilemma(s),i=await talk(scene,s,q,v,cast,names,n,seen,met);if(i===null)return;
    let said;try{said=decide(i);}catch(err){box.innerHTML='<p class="unmet">'+esc(err.message)+'</p>';await ask([{label:'Close',kind:'primary'}]);return leave();}
    later.textContent='Close';
    const next=()=>{const d=C.dilemma(s);return d&&['trial','morning'].includes(d.step)&&d.people[0]===v.id?d:null;},home=()=>s.fighters[v.id]?.schoolId===s.school.id||!!next(); // A senator’s child who is sent home is no longer in the world.
    const at=stage(scene,v,cast,names,n);at.add('bato',306,-1);at.add('one',400,-1);at.add('two',436,-1);at.add('other',172,1);at.add('visitor',204,1,v.tied?'tied':'');
    await pause(300);await (home()?walksIn:walksOff)(at,v);if(n!==visit)return;
    // A stranger is put to the test, or wakes up here. That is another question.
    q=next();
    if(q){
      await at.say('',said);if(n!==visit)return;
      if(q.step==='trial')at.by('visitor').pose='arms';
      await say('',q.text,n);if(n!==visit)return;
      i=await choose(s,q,fast);if(n!==visit)return;
      try{said=decide(i);}catch(err){said=err.message;}
      at.by('visitor').pose='';
      if(!home()){at.set.open=true;await at.look('gate');await at.walk('visitor',150);if(n!==visit)return;await at.look('road');await at.walk('visitor',-60);}
      if(n!==visit)return;
    }
    fast=false;box.innerHTML='<p class="visit-said" role="status">'+esc(said)+'</p>';await ask([{label:'Back to the school',kind:'primary'}]);if(n===visit)leave();
  }

  // The gate on the school page while somebody waits: a door that is being knocked on, or the visitor once it has been opened.
  function card(s,seen){
    const v=L.script(s);if(!v)return '';
    const f=C.fighter(s,v.id),last=C.dilemma(s).options.at(-1);
    return '<section class="dilemma visit-card" aria-label="Somebody at the gate"><h2>'+(seen?esc(f.name)+' is waiting':'Somebody at the gate')+'</h2><button class="visit-door" data-visit aria-label="Go to the gate"><span class="'+(seen?'':'knocking')+'" style="background-image:url('+(seen?G.face(G.fighter(f,v.dress,{tag:v.tag})):G.door(v))+')"></span></button>'+
      '<p>'+esc(seen?'The gate is open, and you have not answered yet.':v.knock[0][1])+'</p><button class="primary" data-visit>Go to the gate</button><p class="muted">No answer by next week means “'+esc(last.label)+'”.</p></section>';
  }
  return {open,card};
})(Arena,Career,GateLines,GateArt);
