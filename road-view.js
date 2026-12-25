/* The road from the Pits to the Colosseum: where each of the player's fighters stands on it, and the letters that
   call them to the next level. Builds HTML only; game.js wires the buttons. circuits.js has the rules, and
   career.js the qualifying match. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./economy.js'),require('./circuits.js'),require('./career.js'));
  else root.RoadView=factory(root.Arena,root.People,root.Economy,root.Circuits,root.Career,Art,Venues); // The drawings exist only in a browser.
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,M,Ring,C,A,Venues){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const face=f=>A?'<span class="portrait" data-who="'+esc(f.id)+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>':'';
  const away=(s,week)=>{const n=week-s.week;return n<1?'this week':n===1?'next week':'in '+n+' weeks';};

  /* ---- The letters ---- */
  // Who writes, and what. f is called, x would be the opponent.
  const LETTERS=[null,
    {from:o=>'From the arena in '+o.region,text:(f,x)=>'They talk about '+f+' in the taverns here. Bring them before a real crowd, against '+x+'. Whoever beats one of ours has earned a place.'},
    {from:o=>'From the master of '+o.venue,text:(f,x)=>'Thousands will come to see whether '+f+' is as good as people say. '+x+' has a place with us and does not mean to lose face. Win, and there is one for you.'},
    {from:()=>'By order of the emperor’s editor',text:(f,x)=>f+' is called to the Colosseum. One match, against '+x+'. Win, and the gates stay open.'}];
  // What the Colosseum means to this school, or ''.
  function history(s,level){
    const n=level===3?C.sinceColosseum(s):0;
    return n===Infinity?'Nobody from your school has ever had a place there.':n>=3?'It is '+n+' years since a fighter of your school had a place there.':'';
  }
  // What the match may cost them: something important soon after it.
  function late(s,f,o){
    const x=C.atStake(s,f.id,o.week).find(x=>x.late),what={title:'title match',tour:'tournament match',cup:'Schools Cup tie'};
    return x?'<p class="unmet">There is a '+what[x.kind]+' in week '+x.week+', and they may not be rested for it.</p>':'';
  }
  function letter(s,f){
    const n=Ring.reached(f)+1,x=Ring.LEVELS[n],o=C.qualifier(s,f.id),g=o&&s.fighters[o.opponentId],past=history(s,n);
    return '<section class="summons s-'+x.id+'" aria-label="Summons"><p class="belt">Summons</p><h2>'+(n===3?'The Colosseum calls':'A place in '+x.place)+'</h2>'+
      (o?'<blockquote><small>'+esc(LETTERS[n].from(o))+'</small><p>'+esc(LETTERS[n].text(f.name,g.name))+'</p></blockquote><div class="bout"><div>'+face(f)+'<button class="link" data-profile="'+esc(f.id)+'">'+esc(f.name)+'</button><small>'+E.overall(f)+' overall</small><small>Age '+f.age+'</small></div><span>against</span><div>'+face(g)+'<button class="link" data-profile="'+esc(g.id)+'">'+esc(g.name)+'</button><small>'+E.overall(g)+' overall</small><small>Age '+g.age+'</small></div></div>'
        :'<p>'+face(f)+esc(f.name)+' has earned a qualifying match. No date suits yet. Look again next week.</p>')+
      (past?'<p class="belt">'+past+'</p>':'')+
      (o?'<p>'+(o.circuit===3?'The Colosseum':esc(o.venue))+', '+away(s,o.week)+'. After a defeat they can be called again '+Ring.RULES.again.lost+' weeks later.</p>'+late(s,f,o)+'<button class="primary" data-summons-yes="'+esc(f.id)+'">Answer the summons</button>':'')+
      '<button data-summons-no="'+esc(f.id)+'">Not yet</button><small>Not yet: they stay in '+Ring.LEVELS[n-1].place+', and can be called again in '+Ring.RULES.again.lost+' weeks.</small></section>';
  }
  const letters=s=>C.called(s).map(f=>letter(s,f)).join('');

  // The same letters on the Matches page, folded, so the matches stay in sight.
  const notes=s=>C.called(s).map(f=>'<details class="called"><summary>'+face(f)+'<span><strong>'+esc(f.name)+'</strong> is called to '+Ring.LEVELS[Ring.reached(f)+1].place+'</span></summary>'+letter(s,f)+'</details>').join('');

  /* ---- The road ---- */
  let picture=null;
  const road=()=>{if(!picture&&A){const {p,spots}=Venues.road(180,245),cv=document.createElement('canvas');p.to(cv);picture={url:cv.toDataURL(),spots};}return picture;};
  // The one thing to know about a fighter on the road.
  function step(s,f){
    const n=Ring.reached(f),b=s.bookings.find(b=>b.qualifier&&b.status==='booked'&&b.fighterId===f.id);
    if(b)return {tone:'met',text:'Qualifying match '+away(s,b.week)};
    if(f.summons)return {tone:'met',text:'Called to '+Ring.LEVELS[n+1].place};
    if(Ring.slipping(s,f).near)return {tone:'unmet',text:'One more loss, and they go back a level'};
    if(n===Ring.LEVELS.length-1)return {tone:'',text:'At the end of the road'};
    const open=Ring.missing(s,f,n+1,M.rank(s,f));
    if(open.length)return {tone:'',text:'Needs '+open.map(x=>x.text[0].toLowerCase()+x.text.slice(1)).join(', ')};
    return {tone:'',text:(f.climb||0)>s.week?'Can be called again from week '+f.climb:'Will be called soon'};
  }
  const people=(s,n)=>C.roster(s).filter(f=>Ring.reached(f)===n).sort((a,b)=>E.overall(b)-E.overall(a));
  // The best few of a level stand on the picture; the list below has everybody.
  const SHOWN=3;
  function page(s){
    const pic=road(),levels=Ring.LEVELS.map((x,n)=>({x,n,list:people(s,n)}));
    return (pic?'<div class="road" style="background-image:url('+pic.url+')">'+levels.map(({x,n,list})=>'<div class="road-stop" style="left:'+pic.spots[n][0]*100+'%;top:'+pic.spots[n][1]*100+'%"><div>'+list.slice(0,SHOWN).map(f=>'<button data-profile="'+esc(f.id)+'" aria-label="'+esc(f.name)+'">'+face(f)+'</button>').join('')+(list.length>SHOWN?'<b>+'+(list.length-SHOWN)+'</b>':'')+'</div><span>'+x.name+'</span></div>').join('')+'</div>':'')+letters(s)+
      [...levels].reverse().map(({x,list})=>'<h3 class="road-level"><span class="circuit c-'+x.id+'">'+x.name+'</span><small>'+x.rest.join('–')+' weeks of rest</small></h3>'+(list.map(f=>{const t=step(s,f);return '<button class="world-row" data-profile="'+esc(f.id)+'">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small'+(t.tone?' class="'+t.tone+'"':'')+'>'+esc(t.text)+'</small></span><span class="row-side"><strong>'+E.overall(f)+'</strong></span></button>';}).join('')||'<p class="muted">Nobody yet.</p>')).join('');
  }
  // After a qualifying match, or a loss too many. r is what career.js returned.
  function result(f,r,b){
    if(r.promoted!==null)return '<p class="promoted"><strong>'+(r.promoted===3?'A place in the Colosseum':'Qualified: '+Ring.LEVELS[r.promoted].name)+'</strong> '+esc(f.name)+' now fights in '+Ring.LEVELS[r.promoted].place+'.</p>';
    if(b.qualifier)return '<p class="loss">Not this time. '+esc(f.name)+' stays in '+Ring.LEVELS[Ring.reached(f)].place+', and can be called again in '+Ring.RULES.again.lost+' weeks.</p>';
    return r.fell?'<p class="loss">'+Ring.RULES.slip.losses+' defeats in '+Ring.RULES.slip.of+' matches. '+esc(f.name)+' goes back to '+Ring.LEVELS[Ring.reached(f)].place+'.</p>':'';
  }
  return {letters,notes,page,step,result};
});
