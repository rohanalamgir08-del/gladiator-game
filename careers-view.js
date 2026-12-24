/* The Careers page: the career being played, those put aside, backup files and automatic copies. It only builds
   HTML; game.js handles the buttons. */
const CareersView=(function(){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const KINDS={week:'Start of the week',year:'Start of the year',update:'Before the game was updated'};
  const when=t=>new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
  const row=(name,small,buttons)=>'<div class="career-row"><span class="row-main"><strong>'+esc(name)+'</strong>'+small.map(x=>'<small>'+esc(x)+'</small>').join('')+'</span><span class="career-acts">'+buttons+'</span></div>';
  // Asked before a restored career opens. leaves: what happens to the one on screen.
  const question=(ask,leaves)=>'<div class="career-ask" role="group" aria-label="Open this career?" tabindex="-1"><h3>Open this career?</h3><p><strong>'+esc(ask.name)+'</strong><br>'+esc(ask.line)+(ask.saved?'<br>Saved '+when(ask.saved):'')+'</p>'+(leaves?'<p class="muted">'+leaves+'</p>':'')+'<div class="career-acts"><button class="primary" data-open-career>Open it</button><button data-not-now>Not now</button></div></div>';
  // Choosing a file, and the copies the game made.
  function restore({ask,copies,leaves,error}){
    return (error?'<p class="unmet" role="alert">'+esc(error)+'</p>':'')+(ask?question(ask,leaves):'')+
      '<p class="muted">Pick a backup file saved from this game, on this or another device.</p><button data-choose-file>Choose a backup file</button><input type="file" data-file-input hidden aria-label="Backup file">'+
      (copies.length?'<h3>Automatic copies</h3><p class="muted">The game keeps these in this browser, in case something goes wrong.</p>'+copies.map(x=>row(x.line,[KINDS[x.kind]+' · '+x.name,'Saved '+when(x.saved)],'<button data-copy="'+esc(x.key)+'" aria-label="Open the copy from '+esc(x.line)+'">Open</button>')).join(''):'');
  }
  function render({name,line,filed,shelf,most,canStart,deleting,trouble,...rest}){
    return '<h3 class="first">Playing now</h3>'+row(name,[line,filed?'Last backup file: '+filed:'No backup file yet'],'<button data-to-menu>Main menu</button><button class="primary" data-save-file>Save a backup file</button>')+
      '<p class="muted">Careers are kept only in this browser, and clearing its data deletes them. Safari can also do that by itself if you stay away for a week or more. A backup file is safe from both, and lets you move to another phone or computer.</p>'+
      '<h3>Put aside</h3>'+(trouble?'<p class="unmet">'+trouble+'</p>':shelf.map(x=>row(x.name,[x.line],deleting===x.id?'<button data-delete="'+x.id+'" class="primary">Delete for good</button><button data-keep-career>Keep</button>':'<button data-continue="'+x.id+'">Continue</button><button data-shelf-file="'+x.id+'" aria-label="Save a backup file of '+esc(x.name)+'">Back up</button><button data-delete="'+x.id+'" aria-label="Delete '+esc(x.name)+'">Delete</button>')).join('')+
      '<p class="muted">Starting again puts this career aside, and you can return to it here.</p><button id="newCareer"'+(canStart&&shelf.length<most?'':' disabled')+'>Start another career</button>'+(shelf.length>=most?'<p class="muted">Delete a career to make room.</p>':''))+
      '<h3>Restore a career</h3>'+restore(rest);
  }
  // Loading a career from the main menu. busy: the career being played, which is put aside first, or ''.
  const load=({shelf,busy,broken,trouble,...rest})=>(busy?'<p class="muted">'+esc(busy)+' is put aside when you open another.</p>':'')+(broken?'<p class="unmet">Your career is still in this browser, but the game cannot read it. You can save it as a file, and open a backup or an automatic copy instead.</p><button data-broken-file>Save the unreadable career as a file</button>':'')+
    '<h3>Put aside</h3>'+(trouble?'<p class="unmet">'+trouble+'</p>':shelf.length?shelf.map(x=>row(x.name,[x.line],'<button class="primary" data-continue="'+x.id+'" aria-label="Continue '+esc(x.name)+'">Continue</button>')).join(''):'<p class="muted">No other careers yet.</p>')+'<h3>From a backup</h3>'+restore(rest);
  // On the start screen, for somebody without a career in this browser. broken: a career is there but cannot be read.
  const start=({open,broken,...rest})=>open?'<h2>Restore a career</h2>'+(broken?'<p class="unmet">Your career is still in this browser, but the game cannot read it. You can save it as a file, and open a backup or an automatic copy instead.</p><button data-broken-file>Save the unreadable career as a file</button>':'')+restore(rest):'<div class="career-again"><span>Played before?</span><button data-show-restore>Restore a career</button></div>';
  return {render,load,start};
})();
