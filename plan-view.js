/* The corner: choosing a fight plan before a match and changing it between rounds.
   Builds and wires its own panel; game.js decides when to show it and what to do with the plan. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.PlanView=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const START={quick:50,heavy:20,defend:20,regroup:10}; // Where the sliders begin when switched to Custom.
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let advanced=false; // Stays as the player left it for the rest of the visit.
  // Sliders are relative, so show what each one comes to out of 100.
  function percents(shares){
    const sum=Object.values(shares).reduce((a,b)=>a+b,0);
    return Object.fromEntries(Object.keys(E.KINDS).map(k=>[k,sum?Math.round(shares[k]/sum*100):0]));
  }
  function summary(shares){
    if(!shares)return 'Auto';
    const p=percents(shares),top=Object.keys(p).reduce((a,b)=>p[b]>p[a]?b:a);
    return p[top]?E.KINDS[top]+' '+p[top]+'%':'All at zero: Auto';
  }
  // One line naming a plan, for reports.
  function label(plan){
    if(!plan)return E.PACES.own.name;
    return E.PACES[plan.pace].name+(Object.keys(plan.custom).length?' with your own orders':'');
  }
  // Plans over a match, with equal neighbours joined: "Pressing in rounds 1–2, Guarded in round 3".
  function history(plans){
    const runs=[];
    plans.map(label).forEach((name,i)=>{const last=runs[runs.length-1];if(last&&last.name===name)last.to=i+1;else runs.push({name,from:i+1,to:i+1});});
    return runs.map(r=>r.name+' in round'+(r.from===r.to?' '+r.from:'s '+r.from+'–'+r.to)).join(', ');
  }
  // What the corner can see of a fighter. Same bands for both sides.
  function shape(s){
    const c=s.condition,b=s.stamina;
    return (c>75?'hardly marked':c>50?'worn':c>35?'hurting':'badly hurt')+', '+(b>=65?'breathing easily':b>=40?'breathing hard':'close to spent');
  }
  // The corner's own count of the rounds, by who most judges would favour.
  function count(match,i){
    const sides=match.rounds.filter(r=>r.cards).map(r=>Math.sign(r.cards.reduce((n,c)=>n+Math.sign(c[i]-c[1-i]),0)));
    const won=sides.filter(x=>x>0).length,lost=sides.filter(x=>x<0).length,level=sides.length-won-lost;
    return 'Our count of the rounds: '+won+' won, '+lost+' lost'+(level?', '+level+' level':'')+'. The judges may see it differently.';
  }
  function situation(key,shares){
    const x=E.SITUATIONS[key],p=shares&&percents(shares);
    return '<fieldset class="orders" data-orders="'+key+'"><legend>'+x.name+'</legend><div class="orders-head"><span class="muted">'+x.desc+'</span><strong data-summary>'+summary(shares)+'</strong></div><div class="orders-mode"><button type="button" data-mode="auto" aria-pressed="'+!shares+'">Auto</button><button type="button" data-mode="custom" aria-pressed="'+!!shares+'">Custom</button></div>'+
      (shares?Object.entries(E.KINDS).map(([k,name])=>'<label class="share"><span>'+name+'</span><input type="range" min="0" max="100" step="5" data-share="'+k+'" value="'+shares[k]+'"><output>'+p[k]+'%</output></label>').join(''):'')+'</fieldset>';
  }
  /* options: title, lines (HTML), fighter, plan, go (button text), onGo(plan), and optionally
     back (button text) with onBack(). */
  function mount(box,options){
    const plan=E.cleanPlan(options.plan),{fighter}=options;
    function draw(focus){
      const keeps=Math.round(E.discipline(fighter)*100);
      box.innerHTML='<h2>'+esc(options.title)+'</h2>'+options.lines+
        '<h3>Pace</h3><div class="paces" role="group" aria-label="Pace">'+Object.entries(E.PACES).map(([k,p])=>'<button type="button" data-pace="'+k+'" aria-pressed="'+(k===plan.pace)+'">'+p.name+'</button>').join('')+'</div><p class="pace-note">'+E.PACES[plan.pace].desc+'</p>'+
        '<button type="button" data-advanced aria-expanded="'+advanced+'">Advanced '+(advanced?'▴':'▾')+(Object.keys(plan.custom).length?' · '+Object.keys(plan.custom).length+' set':'')+'</button>'+
        (advanced?'<p class="muted">Set how often to do what in each situation. Auto follows the pace. If several apply, the highest on this list counts. Repeating one move makes it easier to read.</p>'+Object.keys(E.SITUATIONS).map(k=>situation(k,plan.custom[k])).join(''):'')+
        '<p class="muted">With '+fighter.attrs.iq+' Combat IQ'+(E.has(fighter,'impulsive')?' and an Impulsive nature':'')+', '+esc(fighter.name)+' keeps to a plan about '+keeps+'% of the time.</p>'+
        '<button type="button" class="primary" data-go>'+esc(options.go)+'</button>'+(options.back?'<button type="button" class="back" data-back>'+esc(options.back)+'</button>':'');
      box.querySelectorAll('[data-pace]').forEach(b=>b.onclick=()=>{plan.pace=b.dataset.pace;draw('[data-pace='+plan.pace+']');});
      box.querySelector('[data-advanced]').onclick=()=>{advanced=!advanced;draw('[data-advanced]');};
      box.querySelectorAll('[data-orders]').forEach(area=>{
        const key=area.dataset.orders;
        area.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
          if(b.dataset.mode==='auto')delete plan.custom[key];else plan.custom[key]??={...START};
          draw('[data-orders='+key+'] [data-mode='+b.dataset.mode+']');
        });
        // Sliders update the numbers in place, so dragging is never interrupted by a redraw.
        area.querySelectorAll('[data-share]').forEach(input=>input.oninput=()=>{
          plan.custom[key][input.dataset.share]=+input.value;const p=percents(plan.custom[key]);
          area.querySelectorAll('[data-share]').forEach(x=>{x.nextElementSibling.textContent=p[x.dataset.share]+'%';});
          area.querySelector('[data-summary]').textContent=summary(plan.custom[key]);
        });
      });
      box.querySelector('[data-go]').onclick=()=>options.onGo(E.cleanPlan(plan));
      if(options.back)box.querySelector('[data-back]').onclick=options.onBack;
      if(focus)box.querySelector(focus)?.focus({preventScroll:true});
    }
    draw();
  }
  return {mount,history,shape,count,percents};
});
