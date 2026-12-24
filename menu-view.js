/* The main menu: the first thing on screen, with loading a career and the settings one step inside it.
   It draws and wires itself; game.js says what every button does. */
const MenuView=(function(A,Q){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const HIGH=104; // Drawing units.
  /* career: {name, line} of the one being played, or null. on: {resume, fresh, fight, load, settings}, one for each button.
     warning is a line shown above everything, if there is one. Returns {draw} for a new size of the window. */
  function mount(box,{career,warning='',on}){
    const button=(key,text,small='',cls='')=>'<button data-menu="'+key+'"'+(cls?' class="'+cls+'"':'')+'><span>'+text+'</span>'+(small?'<small>'+small+'</small>':'')+'</button>';
    box.innerHTML='<div class="arena-scene menu-scene"><canvas role="img" aria-label="Two gladiators in the arena"></canvas><h1>Bronze <i>&amp;</i> Banner</h1></div><div class="panel menu-panel">'+(warning?'<p class="unmet" role="alert">'+esc(warning)+'</p>':'')+'<nav class="menu-list" aria-label="Main menu">'+
      (career?button('resume','Continue career',esc(career.name)+' · '+esc(career.line),'primary'):'')+button('fight','Fight now','One match, straight away',career?'':'primary')+button('fresh','New career',career?'':'Run a school of your own')+button('load','Load career')+button('settings','Settings')+'<button data-guide=""><span>How to play</span></button></nav></div>';
    box.querySelectorAll('[data-menu]').forEach(b=>b.onclick=()=>on[b.dataset.menu]());
    const stage=box.querySelector('.menu-scene'),pair=[Q.CAST[14],Q.CAST[13]];
    const draw=()=>{
      if(!stage.clientWidth)return;const unit=stage.clientWidth<700?2:3,W=Math.ceil(stage.clientWidth/unit);
      A.arena(W,HIGH,'dusk',pair,['guard','hit']).to(stage.querySelector('canvas')).style.width=W*unit+'px';stage.style.height=HIGH*unit+'px';
    };
    draw();return {draw};
  }
  // A page inside the menu, with the way back. body is HTML.
  const page=(title,body)=>'<div class="panel menu-page"><div class="menu-head"><button data-menu-back>← Menu</button><h1>'+title+'</h1></div>'+body+'</div>';
  // choices: {setting: [label, [[value, name], ...], now]}.
  const settings=choices=>page('Settings',Object.entries(choices).map(([key,[label,list,now]])=>'<h3>'+label+'</h3><div class="choices" role="group" aria-label="'+label+'">'+list.map(([v,name])=>'<button data-setting="'+key+'" data-value="'+v+'" aria-pressed="'+(String(v)===String(now))+'">'+name+'</button>').join('')+'</div>').join('')+'<p class="muted">You can also change both during a match.</p>');
  return {mount,page,settings};
})(Art,Quick);
