/* The corner: the orders for a match, given before it or changed between rounds. Three orders, all optional, and plans that
   were kept can be used again. Builds and wires its own panel; game.js decides when to show it and what to do with the plan. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./info-view.js'),require('./scouting.js'));
  else root.PlanView=factory(root.Arena,root.InfoView,root.Scouting);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,Info,Scouting){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const same=(a,b)=>JSON.stringify(E.cleanPlan(a))===JSON.stringify(E.cleanPlan(b));
  // A plan in a few words, for reports and lists.
  const SAYS={press:'attack more',wait:'let them come',far:'stay far away',middle:'middle distance',close:'get close',cut:'cut',thrust:'thrust',smash:'smash',control:'tie them up'};
  function label(plan){
    const words=plan?Object.keys(E.ORDERS).map(k=>SAYS[plan[k]]).filter(Boolean):[];
    return words.length?words[0][0].toUpperCase()+words.join(', ').slice(1):'Own judgement';
  }
  // Plans over a match, with equal neighbours joined: "Attack more in rounds 1–2, Own judgement in round 3".
  function history(plans){
    const runs=[];
    plans.map(label).forEach((name,i)=>{const last=runs[runs.length-1];if(last&&last.name===name)last.to=i+1;else runs.push({name,from:i+1,to:i+1});});
    return runs.map(r=>r.name+' in round'+(r.from===r.to?' '+r.from:'s '+r.from+'–'+r.to)).join('; ');
  }
  // What the corner can see of a fighter. Same bands for both sides.
  function shape(s){
    const c=s.condition,b=s.stamina;
    return (c>75?'hardly marked':c>50?'worn':c>35?'hurting':'badly hurt')+', '+(b>=65?'breathing easily':b>=40?'breathing hard':'close to spent');
  }
  // What the corner reads in the editor's face so far.
  function mood(match){
    const n=E.favour(match),name=match.sides[n>0?0:1].fighter.name;
    return n?(Math.abs(n)>1?'clearly favours ':'seems to favour ')+name:'has not chosen a favourite';
  }
  const group=(plan,k)=>'<fieldset class="orders"><legend>'+Info.term('order-'+k,E.ORDERS[k].name)+'</legend><div class="order-row'+(Object.keys(E.ORDERS[k].choices).length===4?' four':'')+'">'+Object.entries(E.ORDERS[k].choices).map(([v,name])=>'<button type="button" data-order="'+k+':'+v+'" aria-pressed="'+(plan[k]===v)+'">'+name+'</button>').join('')+'</div></fieldset>';
  /* options: title, lines (HTML), fighter, plan, go (button text), onGo(plan), kept (plans that can be used again: [{name, plan}], a
     name only for the one from last time), onKeep(plan) and onForget(plan), and optionally back (button text) with onBack(). */
  function mount(box,options){
    const plan=E.cleanPlan(options.plan),{fighter}=options;let kept=options.kept||[];
    function draw(focus){
      const others=kept.filter(x=>!same(x.plan,plan)),mine=kept.some(x=>!x.name&&same(x.plan,plan));
      box.innerHTML='<h2>'+esc(options.title)+'</h2>'+options.lines+'<h3>Your orders</h3><p class="muted">All optional. Without orders, '+esc(fighter.name.split(' ')[0])+' fights the way that comes naturally.</p>'+
        Object.keys(E.ORDERS).map(k=>group(plan,k)).join('')+
        '<div class="concerns" aria-live="polite">'+Scouting.concerns(fighter,plan).map(t=>'<p class="concern"><b>Tactical concern</b> '+esc(t)+'</p>').join('')+'</div>'+
        (others.length||E.hasPlan(plan)?'<div class="kept"><small>Plans you kept</small>'+others.map(x=>'<span><button type="button" data-use="'+kept.indexOf(x)+'">'+(x.name?esc(x.name)+': ':'')+label(x.plan)+'</button>'+(x.name?'':'<button type="button" class="forget" data-forget="'+kept.indexOf(x)+'" aria-label="Forget the plan '+label(x.plan)+'">×</button>')+'</span>').join('')+
          (E.hasPlan(plan)?'<button type="button" data-keep-plan'+(mine?' disabled':'')+'>'+(mine?'✓ Kept':'Keep this plan')+'</button>':'')+'</div>':'')+
        '<button type="button" class="primary" data-go>'+esc(options.go)+'</button>'+(options.back?'<button type="button" class="back" data-back>'+esc(options.back)+'</button>':'');
      box.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.order.split(':');plan[k]=v;draw('[data-order="'+b.dataset.order+'"]');});
      box.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{Object.assign(plan,E.cleanPlan(kept[b.dataset.use].plan));draw('[data-go]');});
      box.querySelectorAll('[data-forget]').forEach(b=>b.onclick=()=>{kept=options.onForget(kept[b.dataset.forget].plan);draw('[data-go]');});
      const keep=box.querySelector('[data-keep-plan]');if(keep)keep.onclick=()=>{kept=options.onKeep(E.cleanPlan(plan));draw('[data-go]');};
      box.querySelector('[data-go]').onclick=()=>options.onGo(E.cleanPlan(plan));
      if(options.back)box.querySelector('[data-back]').onclick=options.onBack;
      if(focus)box.querySelector(focus)?.focus({preventScroll:true});
    }
    draw();
  }
  /* Whether this break is one the player should not miss: {key, text}, or null. big: there is more at stake than in an
     ordinary match. For those who only want to be asked when it matters. */
  function calls(match,big){
    const [a,b]=match.sides,name=a.fighter.name.split(' ')[0],hit=match.rounds.at(-1).stats[1].knockdowns;
    if(hit)return {key:'down',text:name+' was knocked down.'};
    if(a.condition<=45&&a.condition<b.condition)return {key:'hurt',text:name+' is getting hurt.'};
    if(a.stamina+E.breakGain(a)<45)return {key:'tired',text:name+' is running out of breath.'};
    if(match.round===E.RULES.rounds-1&&E.favour(match)<=0)return {key:'close',text:'The last round decides, and the editor is not on your side yet.'};
    return big?{key:'big',text:'A lot is at stake.'}:null;
  }
  return {mount,label,same,history,shape,mood,calls};
});
