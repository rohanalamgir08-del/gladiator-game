/* The moment somebody finds an opponent. mount is the search that Fight now shows before a match: your fighter on one side, and on the other the rivals who are passed
   over, slower and slower, until the opponent stands there. The opponent is already chosen by then (career.js).
   reveal is the short version over the week's matches, for one match or for several at once: the faces flip by and the
   cards turn over. One tap shows everything, and the next one goes on. */
const SearchView=(function(E,T,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Milliseconds each passing face stays, about two and a half seconds together, and how long the opponent is shown.
  const STEPS=[90,90,90,90,90,90,100,120,150,190,240,300,370,450],FOUND=2200,STILL=1500;
  const QUICK=[60,60,60,60,70,80,100,130,170],ROW=140,SHOWN=1700; // The short search, how much later each further match stops, and how long a single one stays.
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Puts the next face in a frame with a flip. mirrored: those on the right look to the left.
  function flip(el,f,ms,mirrored){
    dress(el,f);const side=mirrored?' scaleX(-1)':'';
    el.animate?.([{transform:'perspective(420px)'+side+' rotateY(82deg)'},{transform:'perspective(420px)'+side+' rotateY(0)'}],{duration:Math.min(ms*.85,240),easing:'ease-out'});
  }
  const card=(f,who,record)=>'<div class="faceoff-side"><small class="who">'+who+'</small>'+A.helmed(f)+'<b class="ovr">'+E.overall(f)+'</b><strong>'+esc(f.name)+'</strong><span>'+E.CLASSES[f.loadout].name+'</span><small>'+T.PLAIN[f.loadout]+'</small><small>'+record(f.id)+'</small></div>';
  const seeking='<div class="faceoff-side seeking" aria-hidden="true"><small class="who">Foe</small><span class="portrait helmed"></span><strong>?</strong></div>';
  // Dresses a frame that stands there already as somebody else.
  function dress(el,f){const box=document.createElement('div');box.innerHTML=A.helmed(f);const {className,style}=box.firstChild;el.className=className+(el.classList.contains('rival')?' rival':'');el.style.cssText=style.cssText;}
  /* passed: the rivals who go by. record(id) is a line of wins and losses. then() goes on to the match. */
  function mount(box,{fighter,foe,passed,record,then}){
    box.innerHTML='<div class="panel search-panel"><h1 role="status" tabindex="-1">Finding a fight<i aria-hidden="true"></i></h1><div class="faceoff">'+card(fighter,'You',record)+'<span class="vs">VS</span>'+seeking+'</div><button data-skip>Skip</button></div>';
    const seat=box.querySelector('.seeking'),title=box.querySelector('h1'),button=box.querySelector('[data-skip]');let timer;
    // A timer that outlives the screen does nothing.
    const after=(ms,fn)=>{clearTimeout(timer);timer=setTimeout(()=>{if(title.isConnected)fn();},ms);};
    const leave=()=>{clearTimeout(timer);box.replaceChildren();then();};
    const reveal=()=>{
      seat.outerHTML=card(foe,'Foe',record);box.querySelector('.search-panel').classList.add('found');
      title.textContent='Opponent found';button.textContent='Continue';button.className='primary';button.onclick=leave;after(FOUND,leave);
    };
    const step=i=>{
      if(i===STEPS.length||!passed.length)return reveal();
      flip(seat.querySelector('.portrait'),passed[i%passed.length],STEPS[i],true);after(STEPS[i],()=>step(i+1));
    };
    button.onclick=reveal;title.focus({preventScroll:true});
    if(calm())after(STILL,reveal);else step(0);
  }
  /* pairs: [{fighter, foe, note: a line of HTML about the match}]. passed: the rivals who go by, or none when the player has
     picked the opponent: then the card only turns over. title: what it says at the end. after: HTML below, about those left out. */
  function reveal(box,{pairs,passed,record,title,after=''}){
    const one=pairs.length===1,[{fighter,note}]=pairs;let timer,open=0;
    const line=({fighter:f},i)=>'<li class="draw-row" data-row="'+i+'">'+A.helmed(f)+'<span class="draw-name"><strong data-name="'+esc(f.id)+'">'+esc(f.name.split(' ')[0])+'</strong> <b>'+E.overall(f)+'</b></span><i>v</i><span class="draw-name rival"><strong>?</strong></span><span class="portrait helmed rival"></span></li>';
    box.innerHTML='<div class="search-panel draw"><h2 role="status" tabindex="-1">'+(passed.length?one?'Finding a fight':'Finding fights':'The match')+'</h2>'+(one?'<div class="faceoff">'+card(fighter,'You',record)+'<span class="vs">VS</span>'+seeking+'</div><p class="draw-note" hidden>'+(note||'')+'</p>':'<ul class="draw-list">'+pairs.map(line).join('')+'</ul>')+'<div class="draw-after" hidden>'+after+'</div><button class="primary" data-draw>Skip</button></div>';
    const button=box.querySelector('[data-draw]'),wait=(ms,fn)=>{clearTimeout(timer);timer=setTimeout(()=>{if(box.open&&button.isConnected)fn();},ms);};
    // Turns over the card of one match.
    const turn=i=>{
      const {foe}=pairs[i];
      if(one){box.querySelector('.seeking').outerHTML=card(foe,'Foe',record);return;}
      const row=box.querySelector('[data-row="'+i+'"]');row.classList.add('drawn');
      dress(row.querySelector('.portrait.rival'),foe);row.querySelector('.draw-name.rival').innerHTML='<strong>'+esc(foe.name.split(' ')[0])+'</strong> <b>'+E.overall(foe)+'</b>';
    };
    const end=()=>{
      while(open<pairs.length)turn(open++);
      box.querySelector('.draw').classList.add('found');box.querySelector('h2').textContent=title;box.querySelectorAll('.draw-note,.draw-after').forEach(x=>{x.hidden=!x.innerHTML;});button.textContent='Continue';
      if(one&&!after)wait(SHOWN,()=>box.close());else clearTimeout(timer);
    };
    const step=n=>{
      if(n>=QUICK.length){turn(open++);if(open===pairs.length)return end();return wait(ROW,()=>step(n));}
      if(!passed.length)return end();
      const seats=box.querySelectorAll(one?'.seeking .portrait':'.draw-row:not(.drawn) .portrait.rival');seats.forEach((el,i)=>flip(el,passed[(n+i*3)%passed.length],QUICK[n],true));
      wait(QUICK[n],()=>step(n+1));
    };
    box.onclick=()=>{if(open<pairs.length)end();else box.close();};box.onclose=()=>{clearTimeout(timer);box.replaceChildren();};
    box.showModal();box.querySelector('h2').focus({preventScroll:true});
    if(calm())end();else if(passed.length)step(0);else wait(200,end);
  }
  return {mount,reveal};
})(Arena,TrainingView,Art);
