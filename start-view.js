/* The start of a career: the years before it go by, then the player chooses a school. It builds the page,
   handles its buttons and hands the finished save to onBegin; career.js and starts.js have the rules. */
const StartView=(function(E,P,M,W,C,H,HV,Starts,D,A,S,Home,House,Emblem){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {plural}=H,BEST=5,PLAIN={training:1,medical:1};
  // The tile that is not a school of this world yet: its name and what it is like.
  const OWN=['Your own school','Choose its name, town, emblem and colours. A few unknown fighters, little money, and everything to prove.'];
  // What a career there is like, by stars.
  const CAREERS=[[5,'Stay on top'],[4,'Chase the top'],[3,'Break out of the middle'],[2,'Rebuild'],[0,'Start from the bottom']];
  const face=f=>'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const stat=(k,v)=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>';

  // warning is a line shown above everything, if there is one.
  function mount(box,{onBegin,onCancel,cancel='Back to my career',warning=''}){
    // open: 'own' or the id of a school. inside: on a phone, its full page is shown in place of the tiles.
    let s,past,open=null,picked=null,inside=false,ratings={},story=[],timer=null,busy=false,error='';
    let own={name:'',region:D.REGIONS[0].id,town:'',emblem:Object.keys(Emblem.OWN)[0]};
    box.innerHTML='<div class="scene start-scene"><canvas role="img" aria-label="A gladiator school"></canvas><p id="startSign"></p><div id="startStage"></div><button class="help" data-guide="" aria-label="Open the Guide">?</button></div><div class="panel start-restore" id="startRestore" hidden></div><div class="panel start-panel" id="startPage" tabindex="-1"></div>';
    const page=box.querySelector('#startPage'),stage=box.querySelector('#startStage'),scene=Home.scene(box.querySelector('canvas'),()=>levels(),()=>s&&!past?'day':'night',()=>{});
    const alarm=warning?'<p class="unmet" role="alert">'+esc(warning)+'</p>':'';
    const levels=()=>past||!picked?PLAIN:Starts.terms(picked).facilities;
    const sign=text=>{const x=box.querySelector('#startSign');x.textContent=text;x.hidden=!text;};
    const stop=()=>{clearTimeout(timer);scene.run(false);};

    /* ---- The years go by ---- */
    function raise(){
      s=C.blank();past=W.past(s);story=[];open=picked=null;inside=false;error='';stage.innerHTML='';scene.run(true);turn();
    }
    function turn(){
      const next=past.next();
      if(next.done){past=null;own.town=C.freeTowns(s,own.region)[0];return choose();}
      story.unshift([next.value,H.headline(s,next.value)]);
      const done=story.length/W.RULES.pastYears;sign('Year '+next.value);
      page.innerHTML='<h1>Before your time</h1>'+alarm+'<p class="muted">'+W.RULES.pastYears+' years of matches are being fought, so the world you enter has champions, grudges and legends of its own.</p><div class="meter" role="progressbar" aria-label="Years played" aria-valuemin="0" aria-valuemax="'+W.RULES.pastYears+'" aria-valuenow="'+story.length+'"><i style="width:'+done*100+'%"></i></div><ol class="chronicle">'+story.slice(0,6).map(([y,text])=>'<li><strong>'+y+'</strong> '+esc(text)+'</li>').join('')+'</ol>';
      timer=setTimeout(turn,0);
    }

    /* ---- The choice ---- */
    // The best fighters of a school.
    const people=list=>'<div class="recruits">'+[...list].sort((a,b)=>E.overall(b)-E.overall(a)).slice(0,BEST).map(f=>'<div>'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+(HV.build(f)?' · '+HV.build(f):'')+' · '+f.age+(f.record&&P.bouts(f)?' · '+W.total(f.record):'')+'</small></span><strong class="overall">'+E.overall(f)+'</strong></div>').join('')+'</div>';
    // The aim as it will read once the career has begun; about is what begin() in career.js will note down.
    const aim=(kind,about={})=>{const a=Starts.TWISTS[about.twist]?.aim||Starts.AIMS[kind];return '<div class="aim"><h3>Your first aim: '+a.title.toLowerCase()+'</h3><p>'+esc(typeof a.text==='function'?a.text({...s,school:about.h||s.school,start:about}):a.text)+'</p></div>';};
    const special=x=>Starts.TWISTS[Starts.twist(s,x)];
    const money=(x,wages=x?x.wages:0)=>{const t=Starts.terms(x,wages),f=t.facilities;return stat('First budget',S.coin(t.budget))+stat('Treasury',S.coin(t.treasury))+stat('Supporters',S.mood(t.fans))+Object.entries(M.FACILITIES).map(([k,x])=>stat(x.name,'Level '+f[k])).join('');};
    // What a school hands over, in the numbers that decide the first year. The purse in the ratings only says how rich it is.
    const spare=(x,t=Starts.terms(x,x.wages))=>t.budget-x.wages*P.YEAR_WEEKS;
    const ending=x=>x.people.filter(f=>f.contract.until<=P.yearOf(s.week)).length;
    const takeover=x=>'<div class="profile-stats takeover">'+stat('To spend',S.coin(spare(x)))+stat('Wages',x.wages+' / '+M.limitFor(ratings[x.h.id].stars))+stat('Fighters',x.people.length+' of '+C.RULES.rosterMax)+stat('Average age',x.people.length?Math.round(x.people.reduce((a,f)=>a+f.age,0)/x.people.length):'None')+stat('Contracts ending',ending(x))+stat('Champions',x.champions.length)+'</div>';
    function schoolCard(x){
      const {h}=x,kind=H.kind(x),twist=Starts.twist(s,x),t=special(x),foe=House.foe(s,h),taste=House.taste(h),lore=H.lore(h),leaving=ending(x);
      return '<p class="muted">'+esc(h.town)+', '+esc(h.region)+(lore?' · founded in year '+lore.founded:'')+' · number '+x.rank+' by reputation</p>'+(t?'<div class="twist"><h3>'+t.name+'</h3><p>'+esc(t.text(s,x))+'</p></div>':'')+(lore?'<p>'+lore.story+'</p>':'')+'<ul class="facts">'+H.facts(s,x).map(t=>'<li>'+esc(t)+'</li>').join('')+(taste?'<li>'+taste.name+'. Its supporters come to see '+taste.kind(h)+'.</li>':'')+(foe?'<li>'+House.HEAT[House.heat(s,h,foe)]+' of '+esc(foe.name)+'.</li>':'')+'</ul>'+
        '<h3>What you take over</h3><div class="inside-only">'+takeover(x)+'</div><div class="profile-stats">'+stat('Reputation',Math.round(h.reputation)+' · #'+x.rank)+stat('Average overall',x.average)+money(x)+'</div><h3>Best fighters</h3>'+people(x.people)+(leaving?'<p class="muted">'+plural(leaving,'contract')+' '+(leaving===1?'ends':'end')+' this year. You decide who stays.</p>':'')+aim(kind,{twist,h,who:t?.who?.(x).id||null,foe:foe?.id||null})+'<button class="primary" data-begin>Take over '+esc(h.name)+'</button>';
    }
    const options=(all,now)=>all.map(x=>'<option'+(x===now?' selected':'')+'>'+esc(x)+'</option>').join('');
    function colours(){
      const design=Emblem.arms(school('own')),paints=Object.keys(Emblem.PAINT);
      const select=(key,title,keys)=>{
        const swatch=Emblem.PAINT[design[key]]?.[1]||'var(--gold)';
        return '<label>'+title+'<select data-arm="'+key+'" style="border-left-color:'+swatch+'">'+options(keys,design[key])+'</select></label>';
      };
      return '<div class="arms-fields">'+select('one','Tunic & field',paints)+select('two','Second colour',paints)+select('field','Pattern',Emblem.fields)+select('trim','Trim',Emblem.trims)+'</div><p class="muted">Your emblem and colours are permanent once you open the gates.</p>';
    }
    const ownCard=()=>{
      const r=s.regions.find(r=>r.id===own.region),n=Starts.OWN;
      return '<p>'+OWN[1]+'</p><label for="ownName">Name of the school</label><input id="ownName" type="text" maxlength="'+C.NAME_LENGTH+'" autocomplete="off" placeholder="House of the…" value="'+esc(own.name)+'"'+(error?' aria-invalid="true" aria-describedby="ownError"':'')+'>'+(error?'<p class="unmet" id="ownError">'+esc(error)+'</p>':'')+
        '<fieldset class="crests"><legend>Emblem</legend>'+Object.keys(Emblem.OWN).map(k=>'<button data-crest="'+k+'" aria-pressed="'+(k===own.emblem)+'" aria-label="'+k[0].toUpperCase()+k.slice(1)+'">'+Emblem.html({...school('own'),emblem:k})+'</button>').join('')+'</fieldset>'+colours()+'<label for="ownRegion">Region</label><select id="ownRegion">'+options(D.REGIONS.map(x=>x.id),own.region)+'</select><p class="muted">'+esc(r.desc)+' Known for '+r.classes.map(c=>E.CLASSES[c].name).join(' and ')+'.</p><label for="ownTown">Town</label><select id="ownTown">'+options(C.freeTowns(s,own.region),own.town)+'</select>'+
        '<h3>What you begin with</h3><p>'+n.beginners+' beginners of '+n.ages[0]+' to '+n.ages[1]+' from your region, and up to '+n.hands+' experienced hands nobody else has signed. You meet them when the gates open.</p><div class="profile-stats">'+stat('Reputation',Starts.NEW.reputation)+money(null).replace('First budget','Budget besides wages')+'</div>'+aim('own')+'<button class="primary" data-begin>Open the gates</button>';
    };
    /* The select screen: a tile for every school, one row for each region. The chosen school opens right under
       its row, with its stars and best-known fighters. */
    const school=id=>id==='own'?{id,region:own.region,emblem:own.emblem,heraldry:own.heraldry}:s.schools[id];
    const title=id=>id==='own'?(own.name.trim()||OWN[0]):school(id).name;
    const tile=id=>'<button class="tile" data-pick="'+esc(id)+'" aria-pressed="'+(id===open)+'" aria-label="'+esc(title(id))+(ratings[id]?', '+ratings[id].stars+' out of 5 stars':'')+'">'+Emblem.html(school(id))+(ratings[id]?HV.stars(ratings[id].stars):'<strong>New</strong>')+'</button>';
    const row=(name,ids)=>'<h3>'+name+'</h3><div class="tiles">'+ids.map(tile).join('')+'</div>'+(ids.includes(open)?'<div class="chosen" aria-live="polite">'+chosen()+'</div>':'');
    const rows=()=>[...s.regions.map(r=>[esc(r.id),Object.keys(s.schools).filter(id=>s.schools[id].region===r.id).sort((a,b)=>ratings[b].score-ratings[a].score)]),['Start fresh',['own']]];
    function chosen(){
      const t=picked&&special(picked);
      return '<p class="career">'+(CAREERS.find(([n])=>(ratings[open]?.stars||0)>=n)[1])+'</p><h2>'+esc(title(open))+'</h2><p class="pitch">'+(picked?(t?'<strong>'+t.name+'</strong><br>':'')+esc(H.situation(picked))+'.'+(H.nearTop(picked)&&ratings[open].stars<=2.5?' The name is bigger than what is left behind it.':''):OWN[1])+'</p>'+(open==='own'?'':HV.ratings(ratings[open].numbers)+takeover(picked)+'<div class="notables">'+H.notables(s,picked).map(({f,why})=>'<div>'+face(f)+'<b>'+E.overall(f)+'</b><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+', '+f.age+'</small><small class="why">'+why+'</small></div>').join('')+'</div>')+'<div class="start-act"><button data-inside>'+(open==='own'?'Set it up':'Look inside')+'</button>'+(open==='own'?'':'<button class="primary" data-begin>Choose</button>')+'</div>';
    }
    const detail=()=>open==='own'?ownCard():schoolCard(picked);
    function choose(){
      ratings=H.ratings(s);
      open=rows()[0][1][0];
      const draw=focus=>{
        picked=s.schools[open]?H.school(s,s.schools[open]):null;sign('');scene.redraw();
        stage.innerHTML=Emblem.html(school(open),'big')+(ratings[open]?'<p class="school-stars">'+HV.stars(ratings[open].stars)+'</p>':'');
        page.innerHTML='<div class="start-grid'+(inside?' inside':'')+'"><section class="select"><h1>Choose your school</h1><p class="muted">Each school keeps its crest and colours. Start fresh to choose your own.</p>'+alarm+rows().map(r=>row(...r)).join('')+'<p class="muted start-age">It is year '+P.yearOf(s.week)+', and the records go back '+W.RULES.pastYears+' years. '+age()+'</p><div class="start-foot"><button data-again>Make another world</button>'+(onCancel?'<button data-cancel>'+cancel+'</button>':'')+'</div></section><section class="start-detail" id="startDetail" tabindex="-1" aria-label="Your choice"><button class="start-back" data-out>← All schools</button><h2>'+esc(title(open))+'</h2>'+(ratings[open]?HV.ratings(ratings[open].numbers):'')+detail()+'</section>'+(error&&open!=='own'?'<p class="unmet" role="alert">'+esc(error)+'</p>':'')+'</div>';
        const on=(sel,fn)=>page.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
        const turnPage=to=>{inside=to;error='';draw(to?'#startDetail':'[data-pick][aria-pressed=true]');box.scrollIntoView();};
        // The tile stays under the finger while the row that was open above it closes.
        on('[data-pick]',b=>{const was=b.getBoundingClientRect().top;open=b.dataset.pick;error='';draw('[data-pick="'+open+'"]');window.scrollBy(0,page.querySelector('[data-pick="'+open+'"]').getBoundingClientRect().top-was);});
        on('[data-inside]',()=>turnPage(true));on('[data-out]',()=>turnPage(false));
        on('[data-crest]',b=>{own.emblem=b.dataset.crest;draw('[data-crest='+own.emblem+']');});
        on('[data-again]',raise);on('[data-cancel]',()=>{stop();onCancel();});on('[data-begin]',begin);
        const name=page.querySelector('#ownName');
        if(name){
          page.querySelectorAll('[data-arm]').forEach(sel=>sel.onchange=()=>{
            const key=sel.dataset.arm;
            own.heraldry={...own.heraldry,[key]:sel.value};
            draw('[data-arm='+key+']');
          });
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
          const made=C.begin(structuredClone(s),open==='own'?{kind:'own',...own}:{kind:'take',id:picked.h.id});
          await onBegin(made);stop();
        }catch(err){error=err.message;draw();}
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
  return {mount};
})(Arena,People,Economy,World,Career,History,HistoryView,Starts,WorldData,Art,SchoolView,HomeView,Schools,Emblem);
