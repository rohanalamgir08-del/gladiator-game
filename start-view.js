/* The start of a career: the years before it go by, then the player chooses a school. It builds the page,
   handles its buttons and hands the finished save to onBegin; career.js and starts.js have the rules. */
const StartView=(function(E,P,M,W,C,H,HV,Starts,D,A,S,Home,House){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {plural}=H,BEST=5,PLAIN={training:1,medical:1,arena:1};
  /* Each way to begin: a title and what it is like. fallen, powerhouse, underdog and other are schools of this
     world, chosen by openings in starts.js, and lead with what is special about them. */
  const WAYS={
    own:['Found your own school','Choose its name and town. A few unknown fighters, little money, and everything to prove.'],
    fallen:['Rebuild a school','It was somebody once.'],
    powerhouse:['Lead a school at the top','Everybody wants to beat it.'],
    underdog:['Rise from the provinces','Far from the capital.'],
    other:['Something different','A school unlike the others.'],
    ember:['School of the Ember','Eight familiar fighters in the capital, and a middling start. The simplest way in.'],
    any:['Choose any school','See all sixteen schools of this world and pick one.']
  };
  const face=f=>'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const stat=(k,v)=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>';

  function mount(box,{onBegin,onCancel}){
    let s,past,open=null,picked=null,other=null,story=[],timer=null,busy=false,error='';
    let own={name:'',region:D.REGIONS[0].id,town:''};
    box.innerHTML='<div class="scene start-scene"><canvas role="img" aria-label="A gladiator school"></canvas><p id="startSign"></p></div><div class="panel start-panel" id="startPage" tabindex="-1"></div>';
    const page=box.querySelector('#startPage'),scene=Home.scene(box.querySelector('canvas'),()=>levels(),()=>s&&!past?'day':'night',()=>{});
    const levels=()=>past||!open||!picked?PLAIN:Starts.terms(picked).facilities;
    const sign=text=>{box.querySelector('#startSign').textContent=text;};
    const stop=()=>{clearTimeout(timer);scene.run(false);};

    /* ---- The years go by ---- */
    function raise(){
      s=C.blank();past=W.past(s);story=[];open=picked=other=null;error='';scene.run(true);turn();
    }
    function turn(){
      const next=past.next();
      if(next.done){past=null;own.town=C.freeTowns(s,own.region)[0];return choose();}
      story.unshift([next.value,H.headline(s,next.value)]);
      const done=story.length/W.RULES.pastYears;sign('Year '+next.value);
      page.innerHTML='<h1>Before your time</h1><p class="muted">'+W.RULES.pastYears+' years of matches are being fought, so the world you enter has champions, grudges and legends of its own.</p><div class="meter" role="progressbar" aria-label="Years played" aria-valuemin="0" aria-valuemax="'+W.RULES.pastYears+'" aria-valuenow="'+story.length+'"><i style="width:'+done*100+'%"></i></div><ol class="chronicle">'+story.slice(0,6).map(([y,text])=>'<li><strong>'+y+'</strong> '+esc(text)+'</li>').join('')+'</ol>';
      timer=setTimeout(turn,0);
    }

    /* ---- The choice ---- */
    // The best fighters of a school, or the eight of the School of the Ember.
    const people=list=>'<div class="recruits">'+[...list].sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,BEST).map(f=>'<div>'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+(HV.build(f)?' · '+HV.build(f):'')+' · '+f.age+(f.record&&P.bouts(f)?' · '+W.total(f.record):'')+'</small></span><strong class="overall">'+E.overall(f)+'</strong></div>').join('')+'</div>';
    // The aim as it will read once the career has begun; about is what begin() in career.js will note down.
    const aim=(kind,about={})=>{const a=Starts.TWISTS[about.twist]?.aim||Starts.AIMS[kind];return '<div class="aim"><h3>Your first aim: '+a.title.toLowerCase()+'</h3><p>'+esc(typeof a.text==='function'?a.text({...s,school:about.h||s.school,start:about}):a.text)+'</p></div>';};
    const special=x=>Starts.TWISTS[Starts.twist(s,x)];
    const money=(x,wages=x?x.wages:0)=>{const t=Starts.terms(x,wages),f=t.facilities;return stat('First budget',S.coin(t.budget))+stat('After a year of wages',S.coin(t.budget-wages*P.YEAR_WEEKS))+stat('Treasury',S.coin(t.treasury))+stat('Supporters',S.mood(t.fans))+Object.entries(M.FACILITIES).map(([k,x])=>stat(x.name,'Level '+f[k])).join('');};
    function schoolCard(x){
      const {h}=x,kind=H.kind(x),twist=Starts.twist(s,x),t=special(x),foe=House.foe(s,h),taste=House.taste(h),lore=H.lore(h),leaving=x.people.filter(f=>f.contract.until<=P.yearOf(s.week)).length;
      return '<p class="eyebrow">'+H.KINDS[kind]+'</p><h2>'+esc(h.name)+'</h2><p class="muted">'+esc(h.town)+', '+esc(h.region)+(lore?' · founded in year '+lore.founded:'')+'</p>'+(t?'<div class="twist"><h3>'+t.name+'</h3><p>'+esc(t.text(s,x))+'</p></div>':'')+(lore?'<p>'+lore.story+'</p>':'')+'<ul class="facts">'+H.facts(s,x).map(t=>'<li>'+esc(t)+'</li>').join('')+(taste?'<li>'+taste.name+'. Its supporters come to see '+taste.kind(h)+'.</li>':'')+(foe?'<li>'+House.HEAT[House.heat(s,h,foe)]+' of '+esc(foe.name)+'.</li>':'')+'</ul>'+
        '<h3>What you take over</h3><div class="profile-stats">'+stat('Reputation',Math.round(h.reputation)+' · #'+x.rank)+stat('Fighters',x.people.length+' · average '+x.average)+stat('Wages',x.wages+' of '+M.RULES.wageLimit)+money(x)+'</div><h3>Best fighters</h3>'+people(x.people)+(leaving?'<p class="muted">'+plural(leaving,'contract')+' '+(leaving===1?'ends':'end')+' this year. You decide who stays.</p>':'')+aim(kind,{twist,h,who:t?.who?.(x).id||null,foe:foe?.id||null})+'<button class="primary" data-begin>Take over '+esc(h.name)+'</button>';
    }
    const emberCard=()=>{
      return '<p class="eyebrow">The original start</p><h2>School of the Ember</h2><p>'+WAYS.ember[1]+' These eight are the same in every world; everybody they meet is not.</p><div class="profile-stats">'+stat('Reputation','35')+stat('First budget',S.coin(M.RULES.firstBudget))+'</div><h3>Best fighters</h3>'+people(E.ROSTER)+aim('ember')+'<button class="primary" data-begin>Begin at the School of the Ember</button>';
    };
    const options=(all,now)=>all.map(x=>'<option'+(x===now?' selected':'')+'>'+esc(x)+'</option>').join('');
    const ownCard=()=>{
      const r=s.regions.find(r=>r.id===own.region),n=Starts.OWN;
      return '<p class="eyebrow">A new name</p><h2>Found your own school</h2><p>'+WAYS.own[1]+'</p><label for="ownName">Name of the school</label><input id="ownName" type="text" maxlength="'+C.NAME_LENGTH+'" autocomplete="off" placeholder="House of the…" value="'+esc(own.name)+'"'+(error?' aria-invalid="true" aria-describedby="ownError"':'')+'>'+(error?'<p class="unmet" id="ownError">'+esc(error)+'</p>':'')+
        '<label for="ownRegion">Region</label><select id="ownRegion">'+options(D.REGIONS.map(x=>x.id),own.region)+'</select><p class="muted">'+esc(r.desc)+' Known for '+r.classes.map(c=>E.CLASSES[c].name).join(' and ')+'.</p><label for="ownTown">Town</label><select id="ownTown">'+options(C.freeTowns(s,own.region),own.town)+'</select>'+
        '<h3>What you begin with</h3><p>'+n.beginners+' beginners of '+n.ages[0]+' to '+n.ages[1]+' from your region, and up to '+n.hands+' experienced hands nobody else has signed. You meet them when the gates open.</p><div class="profile-stats">'+stat('Reputation',Starts.NEW.reputation)+money(null).replace('First budget','Budget besides wages').replace(stat('After a year of wages',S.coin(Starts.NEW.extra)),'')+'</div>'+aim('own')+'<button class="primary" data-begin>Open the gates</button>';
    };
    const allSchools=()=>'<h2>Every school in this world</h2><p class="muted">By reputation. Choose one to look inside.</p>'+Object.values(s.schools).map(h=>H.school(s,h)).sort((a,b)=>a.rank-b.rank).map(x=>'<button class="world-row" data-other="'+esc(x.h.id)+'"><span class="rank-place">'+x.rank+'</span><span class="row-main"><strong>'+esc(x.h.name)+'</strong><small>'+esc(x.h.region)+' · Reputation: '+H.standing(x).toLowerCase()+'</small>'+(special(x)?'<small class="nature">'+special(x).name+'</small>':'')+'<small class="situation">'+esc(H.situation(x))+'</small></span><span class="row-side"><strong>'+x.average+'</strong><small>average</small></span></button>').join('');
    function detail(){
      if(open==='own')return ownCard();
      if(open==='ember')return emberCard();
      if(open==='any'&&!other)return allSchools();
      return (open==='any'?'<button data-other="">← All schools</button>':'')+schoolCard(picked);
    }
    function choose(){
      const best=Starts.openings(s);
      const pick=()=>{picked=open==='any'?other&&H.school(s,s.schools[other]):best[open]||null;};
      const draw=focus=>{
        pick();sign('Year '+P.yearOf(s.week));scene.redraw();
        page.innerHTML='<div class="start-grid'+(open?' chosen':'')+'"><div class="ways"><h1>Where does your story begin?</h1><p class="muted">The records go back '+W.RULES.pastYears+' years. '+age()+'</p>'+Object.entries(WAYS).map(([k,[title,text]])=>'<button class="way" data-way="'+k+'" aria-pressed="'+(k===open)+'">'+(best[k]?'<small>'+title+'</small><strong>'+(special(best[k])?.name||H.KINDS[H.kind(best[k])])+'</strong><b>'+esc(best[k].h.name)+', '+esc(best[k].h.region)+'</b><small>'+esc(H.situation(best[k]))+'.</small>':'<strong>'+title+'</strong><small>'+text+'</small>')+'</button>').join('')+'<div class="start-foot"><button data-again>Make another world</button>'+(onCancel?'<button data-cancel>Back to my career</button>':'')+'</div></div><section class="start-detail" id="startDetail" tabindex="-1" aria-label="Your choice">'+(open?'<button class="start-back" data-way="">← All ways to begin</button>'+detail():'<p class="muted">Choose a way to begin to see what it offers.</p>')+(error&&open!=='own'?'<p class="unmet" role="alert">'+esc(error)+'</p>':'')+'</section></div>';
        const on=(sel,fn)=>page.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b)),go=change=>{change();error='';draw('#startDetail');page.scrollIntoView();};
        on('[data-way]',b=>go(()=>{open=b.dataset.way||null;other=null;}));
        on('[data-other]',b=>go(()=>{other=b.dataset.other||null;}));
        on('[data-again]',raise);on('[data-cancel]',()=>{stop();onCancel();});on('[data-begin]',begin);
        const name=page.querySelector('#ownName');
        if(name){
          name.oninput=()=>{own.name=name.value;};
          page.querySelector('#ownRegion').onchange=e=>{own.region=e.target.value;own.town=C.freeTowns(s,own.region)[0];draw('#ownRegion');};
          page.querySelector('#ownTown').onchange=e=>{own.town=e.target.value;};
        }
        if(focus)page.querySelector(focus)?.focus({preventScroll:true});
      };
      async function begin(){
        if(busy)return;error='';
        if(open==='own'&&(error=C.nameError(s,own.name)))return draw('#ownName');
        busy=true;
        try{
          // On a copy, so a career that cannot be stored leaves the choice as it was.
          const made=C.begin(structuredClone(s),open==='own'?{kind:'own',...own}:open==='ember'?{kind:'ember'}:{kind:'take',id:picked.h.id});
          await onBegin(made);stop();
        }catch(err){error=err.message;draw('#startDetail');}
        busy=false;
      }
      draw();
    }
    // One line about the world so far.
    function age(){
      const last=H.ages(s).at(-1),grand=s.titles.grand.holder&&s.fighters[s.titles.grand.holder];
      return (last?'The last ten years belonged to '+esc(s.schools[last.id].name)+'. ':'')+(grand?esc(grand.name)+(grand.schoolId?' of '+esc(s.schools[grand.schoolId].name):'')+' is Imperial Grand Champion.':'');
    }
    raise();return {stop};
  }
  return {mount,WAYS};
})(Arena,People,Economy,World,Career,History,HistoryView,Starts,WorldData,Art,SchoolView,HomeView,Schools);
