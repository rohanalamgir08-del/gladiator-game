/* The search that Fight now shows before a match: your fighter on one side, and on the other the rivals who are passed
   over, slower and slower, until the opponent stands there. The opponent is already chosen by then (career.js). */
const SearchView=(function(E,T,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Milliseconds each passing face stays, about two and a half seconds together, and how long the opponent is shown.
  const STEPS=[90,90,90,90,90,90,100,120,150,190,240,300,370,450],FOUND=2200,STILL=1500;
  const face=f=>'background-image:url('+A.portraitURL(f)+')';
  /* passed: the rivals who go by. record(id) is a line of wins and losses. then() goes on to the match. */
  function mount(box,{fighter,foe,passed,record,then}){
    const card=(f,who)=>'<div class="faceoff-side"><small class="who">'+who+'</small><span class="portrait" style="'+face(f)+'" aria-hidden="true"></span><b class="ovr">'+E.overall(f)+'</b><strong>'+esc(f.name)+'</strong><span>'+E.CLASSES[f.loadout].name+'</span><small>'+T.PLAIN[f.loadout]+'</small><small>'+record(f.id)+'</small></div>';
    box.innerHTML='<div class="panel search-panel"><h1 role="status" tabindex="-1">Finding a fight<i aria-hidden="true"></i></h1><div class="faceoff">'+card(fighter,'You')+'<span class="vs">VS</span><div class="faceoff-side seeking" aria-hidden="true"><small class="who">Foe</small><span class="portrait"></span><strong>?</strong></div></div><button data-skip>Skip</button></div>';
    const seat=box.querySelector('.seeking'),title=box.querySelector('h1'),button=box.querySelector('[data-skip]');let timer;
    // A timer that outlives the screen does nothing.
    const after=(ms,fn)=>{clearTimeout(timer);timer=setTimeout(()=>{if(title.isConnected)fn();},ms);};
    const leave=()=>{clearTimeout(timer);box.replaceChildren();then();};
    const reveal=()=>{
      seat.outerHTML=card(foe,'Foe');box.querySelector('.search-panel').classList.add('found');
      title.textContent='Opponent found';button.textContent='Continue';button.className='primary';button.onclick=leave;after(FOUND,leave);
    };
    const step=i=>{
      if(i===STEPS.length||!passed.length)return reveal();
      seat.querySelector('.portrait').style.cssText=face(passed[i%passed.length]);after(STEPS[i],()=>step(i+1));
    };
    button.onclick=reveal;title.focus({preventScroll:true});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)after(STILL,reveal);else step(0);
  }
  return {mount};
})(Arena,TrainingView,Art);
