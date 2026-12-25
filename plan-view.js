/* The corner: choosing a fight plan before a match and changing it between rounds.
   Builds and wires its own panel; game.js decides when to show it and what to do with the plan. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./info-view.js'));
  else root.PlanView=factory(root.Arena,root.InfoView);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,Info){
  'use strict';
  const START={quick:50,heavy:20,defend:20,regroup:10}; // Where the sliders begin when switched to Custom.
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let advanced=false; // Stays as the player left it for the rest of the visit.
  // Whole shares that add up to 100. With a key, that one takes the given value and the
  // others split what is left in the same proportions as before.
  function balance(shares,key,value){
    const keys=Object.keys(E.KINDS).filter(k=>k!==key),left=100-(key?value:0),sum=keys.reduce((n,k)=>n+shares[k],0);
    const exact=keys.map(k=>left*(sum?shares[k]/sum:1/keys.length)),out=exact.map(Math.floor);
    // Rounding down leaves a few points over. They go to the largest remainders.
    const spare=left-out.reduce((a,b)=>a+b,0);
    keys.map((_,i)=>i).sort((a,b)=>(exact[b]-out[b])-(exact[a]-out[a])).slice(0,spare).forEach(i=>out[i]++);
    return Object.fromEntries(Object.keys(E.KINDS).map(k=>[k,k===key?value:out[keys.indexOf(k)]]));
  }
  function summary(shares){
    if(!shares)return '';
    const top=Object.keys(shares).reduce((a,b)=>shares[b]>shares[a]?b:a);
    return E.KINDS[top]+' '+shares[top]+'%';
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
  // What the corner reads in the editor's face so far.
  function mood(match){
    const n=E.favour(match),name=match.sides[n>0?0:1].fighter.name;
    return n?(Math.abs(n)>1?'clearly favours ':'seems to favour ')+name:'has not chosen a favourite';
  }
  function situation(key,shares){
    const x=E.SITUATIONS[key];
    return '<fieldset class="orders" data-orders="'+key+'"><legend>'+x.name+'</legend><div class="orders-head"><span class="muted">'+x.desc+'</span><strong data-summary>'+summary(shares)+'</strong></div><div class="orders-mode"><button type="button" data-mode="auto" aria-pressed="'+!shares+'">Fighter decides</button><button type="button" data-mode="custom" aria-pressed="'+!!shares+'">You decide</button></div>'+
      (shares?Object.entries(E.KINDS).map(([k,name])=>'<label class="share"><span>'+Info.term(k,name)+'</span><input type="range" min="0" max="100" step="1" data-share="'+k+'" value="'+shares[k]+'"><output>'+shares[k]+'%</output></label>').join(''):'')+'</fieldset>';
  }
  /* options: title, lines (HTML), fighter, plan, last (the plan of an earlier match, offered with one tap), go (button text), onGo(plan), and optionally
     back (button text) with onBack(). */
  function mount(box,options){
    const plan=E.cleanPlan(options.plan),{fighter}=options;
    // Older saves hold shares that need not add up to 100.
    for(const k of Object.keys(plan.custom))plan.custom[k]=balance(plan.custom[k]);
    const last=options.last&&E.cleanPlan(options.last),same=()=>last&&JSON.stringify(last)===JSON.stringify(E.cleanPlan(plan));
    function draw(focus){
      const keeps=Math.round(E.discipline(fighter)*100);
      box.innerHTML='<h2>'+esc(options.title)+'</h2>'+options.lines+
        '<h3>'+Info.term('pace')+'</h3><div class="paces" role="group" aria-label="Pace">'+Object.entries(E.PACES).map(([k,p])=>'<button type="button" data-pace="'+k+'" aria-pressed="'+(k===plan.pace)+'">'+p.name+'</button>').join('')+'</div><p class="pace-note">'+E.PACES[plan.pace].desc+'</p>'+(last&&!same()?'<button type="button" data-last-plan>Use the plan from last time: '+label(last)+'</button>':'')+
        '<button type="button" data-advanced aria-expanded="'+advanced+'">Advanced '+(advanced?'▴':'▾')+(Object.keys(plan.custom).length?' · '+Object.keys(plan.custom).length+' set':'')+'</button>'+
        (advanced?'<p class="muted">Set how often to do what in each situation. “Fighter decides” follows the pace. The four bars always add up to 100%, so moving one moves the rest. If several apply, the highest on this list counts. Repeating one move makes it easier to read.</p>'+Object.keys(E.SITUATIONS).map(k=>situation(k,plan.custom[k])).join('')+
        '<p class="muted">With '+fighter.attrs.iq+' Combat IQ'+(E.has(fighter,'impulsive')?' and an Impulsive nature':'')+', '+esc(fighter.name)+' keeps to a plan about '+keeps+'% of the time.</p>':'')+
        '<button type="button" class="primary" data-go>'+esc(options.go)+'</button>'+(options.back?'<button type="button" class="back" data-back>'+esc(options.back)+'</button>':'');
      box.querySelectorAll('[data-pace]').forEach(b=>b.onclick=()=>{plan.pace=b.dataset.pace;draw('[data-pace='+plan.pace+']');});
      if(last&&!same())box.querySelector('[data-last-plan]').onclick=()=>{plan.pace=last.pace;plan.custom=structuredClone(last.custom);for(const k of Object.keys(plan.custom))plan.custom[k]=balance(plan.custom[k]);draw('[data-go]');};
      box.querySelector('[data-advanced]').onclick=()=>{advanced=!advanced;draw('[data-advanced]');};
      box.querySelectorAll('[data-orders]').forEach(area=>{
        const key=area.dataset.orders;
        area.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
          if(b.dataset.mode==='auto')delete plan.custom[key];else plan.custom[key]??={...START};
          draw('[data-orders='+key+'] [data-mode='+b.dataset.mode+']');
        });
        // The four shares always add up to 100, so moving one slider moves the others. It works from the
        // shares as they were when the drag began, so dragging back undoes it, and updates in place.
        let start=plan.custom[key];
        const inputs=area.querySelectorAll('[data-share]');
        inputs.forEach(input=>{
          input.oninput=()=>{
            const shares=plan.custom[key]=balance(start,input.dataset.share,+input.value);
            inputs.forEach(x=>{const v=shares[x.dataset.share];if(x!==input)x.value=v;x.nextElementSibling.textContent=v+'%';});
            area.querySelector('[data-summary]').textContent=summary(shares);
          };
          input.onchange=()=>{start=plan.custom[key];};
        });
      });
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
  return {mount,history,shape,mood,balance,calls};
});
