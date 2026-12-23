/* The start of a career: the years before it go by, then the player chooses a school. It builds the page,
   handles its buttons and hands the finished save to onBegin; career.js and starts.js have the rules. */
const StartView=(function(E,P,M,W,C,H,HV,Starts,D,A,S,Home,House,Emblem){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {plural}=H,BEST=5,PLAIN={training:1,medical:1,arena:1};
  // The two tiles that are not schools of this world: a name and what it is like.
  const OTHERS={
    ember:['School of the Ember','Eight familiar fighters in the capital, and a middling start. The simplest way in.'],
    own:['Your own school','Choose its name, town and emblem. A few unknown fighters, little money, and everything to prove.']
  };
  // What a career there is like, by stars.
  const CAREERS=[[5,'Stay on top'],[4,'Chase the top'],[3,'Break out of the middle'],[2,'Rebuild'],[0,'Start from the bottom']];
  const face=f=>'<span class="portrait" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const stat=(k,v)=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>';

  function mount(box,{onBegin,onCancel}){
    // open: 'own', 'ember' or the id of a school. inside: on a phone, its full page is shown in place of the tiles.
    let s,past,open=null,picked=null,inside=false,ember=null,ratings={},story=[],timer=null,busy=false,error='';
    let own={name:'',region:D.REGIONS[0].id,town:'',emblem:Object.keys(Emblem.OWN)[0]};
    box.innerHTML='<div class="scene start-scene"><canvas role="img" aria-label="A gladiator school"></canvas><p id="startSign"></p><div id="startStage"></div></div><div class="panel start-panel" id="startPage" tabindex="-1"></div>';
    const page=box.querySelector('#startPage'),stage=box.querySelector('#startStage'),scene=Home.scene(box.querySelector('canvas'),()=>levels(),()=>s&&!past?'day':'night',()=>{});
    const levels=()=>past||!picked?PLAIN:Starts.terms(picked).facilities;
    const sign=text=>{const x=box.querySelector('#startSign');x.textContent=text;x.hidden=!text;};
    const stop=()=>{clearTimeout(timer);scene.run(false);};

    /* ---- The years go by ---- */
    function raise(){
      s=C.blank();past=W.past(s);story=[];open=picked=ember=null;inside=false;error='';stage.innerHTML='';scene.run(true);turn();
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
      return '<p class="muted">'+esc(h.town)+', '+esc(h.region)+(lore?' · founded in year '+lore.founded:'')+' · number '+x.rank+' by reputation</p>'+(t?'<div class="twist"><h3>'+t.name+'</h3><p>'+esc(t.text(s,x))+'</p></div>':'')+(lore?'<p>'+lore.story+'</p>':'')+'<ul class="facts">'+H.facts(s,x).map(t=>'<li>'+esc(t)+'</li>').join('')+(taste?'<li>'+taste.name+'. Its supporters come to see '+taste.kind(h)+'.</li>':'')+(foe?'<li>'+House.HEAT[House.heat(s,h,foe)]+' of '+esc(foe.name)+'.</li>':'')+'</ul>'+
        '<h3>What you take over</h3><div class="profile-stats">'+stat('Reputation',Math.round(h.reputation)+' · #'+x.rank)+stat('Fighters',x.people.length+' · average '+x.average)+stat('Wages',x.wages+' of '+M.RULES.wageLimit)+money(x)+'</div><h3>Best fighters</h3>'+people(x.people)+(leaving?'<p class="muted">'+plural(leaving,'contract')+' '+(leaving===1?'ends':'end')+' this year. You decide who stays.</p>':'')+aim(kind,{twist,h,who:t?.who?.(x).id||null,foe:foe?.id||null})+'<button class="primary" data-begin>Take over '+esc(h.name)+'</button>';
    }
    const emberCard=()=>{
      return '<p>'+OTHERS.ember[1]+' These eight are the same in every world; everybody they meet is not.</p><div class="profile-stats">'+stat('Reputation','35')+stat('First budget',S.coin(M.RULES.firstBudget))+'</div><h3>Best fighters</h3>'+people(E.ROSTER)+aim('ember')+'<button class="primary" data-begin>Begin at the School of the Ember</button>';
    };
    const options=(all,now)=>all.map(x=>'<option'+(x===now?' selected':'')+'>'+esc(x)+'</option>').join('');
    const ownCard=()=>{
      const r=s.regions.find(r=>r.id===own.region),n=Starts.OWN;
      return '<p>'+OTHERS.own[1]+'</p><label for="ownName">Name of the school</label><input id="ownName" type="text" maxlength="'+C.NAME_LENGTH+'" autocomplete="off" placeholder="House of the…" value="'+esc(own.name)+'"'+(error?' aria-invalid="true" aria-describedby="ownError"':'')+'>'+(error?'<p class="unmet" id="ownError">'+esc(error)+'</p>':'')+
        '<fieldset class="crests"><legend>Emblem</legend>'+Object.keys(Emblem.OWN).map(k=>'<button data-crest="'+k+'" aria-pressed="'+(k===own.emblem)+'" aria-label="'+k[0].toUpperCase()+k.slice(1)+'">'+Emblem.html({id:'own',region:own.region,emblem:k})+'</button>').join('')+'</fieldset><label for="ownRegion">Region</label><select id="ownRegion">'+options(D.REGIONS.map(x=>x.id),own.region)+'</select><p class="muted">'+esc(r.desc)+' Known for '+r.classes.map(c=>E.CLASSES[c].name).join(' and ')+'.</p><label for="ownTown">Town</label><select id="ownTown">'+options(C.freeTowns(s,own.region),own.town)+'</select>'+
        '<h3>What you begin with</h3><p>'+n.beginners+' beginners of '+n.ages[0]+' to '+n.ages[1]+' from your region, and up to '+n.hands+' experienced hands nobody else has signed. You meet them when the gates open.</p><div class="profile-stats">'+stat('Reputation',Starts.NEW.reputation)+money(null).replace('First budget','Budget besides wages').replace(stat('After a year of wages',S.coin(Starts.NEW.extra)),'')+'</div>'+aim('own')+'<button class="primary" data-begin>Open the gates</button>';
    };
    /* The select screen: a tile for every school, one row for each region. The chosen school opens right under
       its row, with its stars and best-known fighters. */
    const school=id=>id==='own'?{id,region:own.region,emblem:own.emblem}:id==='ember'?ember.school:s.schools[id];
    const title=id=>id==='own'?(own.name.trim()||OTHERS.own[0]):school(id).name;
    const tile=id=>'<button class="tile" data-pick="'+esc(id)+'" aria-pressed="'+(id===open)+'" aria-label="'+esc(title(id))+(ratings[id]?', '+ratings[id].stars+' out of 5 stars':'')+'">'+Emblem.html(school(id))+(ratings[id]?HV.stars(ratings[id].stars):'<strong>New</strong>')+'</button>';
    const row=(name,ids)=>'<h3>'+name+'</h3><div class="tiles">'+ids.map(tile).join('')+'</div>'+(ids.includes(open)?'<div class="chosen" aria-live="polite">'+chosen()+'</div>':'');
    const rows=()=>[...s.regions.map(r=>[esc(r.id),Object.keys(s.schools).filter(id=>s.schools[id].region===r.id).sort((a,b)=>ratings[b].score-ratings[a].score)]),['Start fresh',Object.keys(OTHERS)]];
    function chosen(){
      const world=open==='ember'?ember:s,t=picked&&special(picked);
      return '<p class="career">'+(CAREERS.find(([n])=>(ratings[open]?.stars||0)>=n)[1])+'</p><h2>'+esc(title(open))+'</h2><p class="pitch">'+(picked?(t?'<strong>'+t.name+'</strong><br>':'')+esc(H.situation(picked))+'.'+(picked.rank<=H.RULES.top*2&&ratings[open].stars<=2.5?' The name is bigger than what is left behind it.':''):OTHERS[open][1])+'</p>'+(open==='own'?'':HV.ratings(ratings[open].numbers)+'<div class="notables">'+H.notables(world,picked||H.school(world,world.school)).map(({f,why})=>'<div>'+face(f)+'<b>'+E.overall(f)+'</b><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+', '+f.age+'</small><small class="why">'+why+'</small></div>').join('')+'</div>')+'<div class="start-act"><button data-inside>'+(open==='own'?'Set it up':'Look inside')+'</button>'+(open==='own'?'':'<button class="primary" data-begin>Choose</button>')+'</div>';
    }
    const detail=()=>open==='own'?ownCard():open==='ember'?emberCard():schoolCard(picked);
    function choose(){
      ember=C.begin(structuredClone(s),{kind:'ember'});ratings={...H.ratings(s),ember:H.ratings(ember).ember};
      open=rows()[0][1][0];
      const draw=focus=>{
        picked=s.schools[open]?H.school(s,s.schools[open]):null;sign('');scene.redraw();
        stage.innerHTML=Emblem.html(school(open),'big')+(ratings[open]?'<p class="school-stars">'+HV.stars(ratings[open].stars)+'</p>':'');
        page.innerHTML='<div class="start-grid'+(inside?' inside':'')+'"><section class="select"><h1>Choose your school</h1>'+rows().map(r=>row(...r)).join('')+'<p class="muted start-age">It is year '+P.yearOf(s.week)+', and the records go back '+W.RULES.pastYears+' years. '+age()+'</p><div class="start-foot"><button data-again>Make another world</button>'+(onCancel?'<button data-cancel>Back to my career</button>':'')+'</div></section><section class="start-detail" id="startDetail" tabindex="-1" aria-label="Your choice"><button class="start-back" data-out>← All schools</button><h2>'+esc(title(open))+'</h2>'+(ratings[open]?HV.ratings(ratings[open].numbers):'')+detail()+'</section>'+(error&&open!=='own'?'<p class="unmet" role="alert">'+esc(error)+'</p>':'')+'</div>';
        const on=(sel,fn)=>page.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
        const turnPage=to=>{inside=to;error='';draw(to?'#startDetail':'[data-pick][aria-pressed=true]');box.scrollIntoView();};
        // The tile stays under the finger while the row that was open above it closes.
        on('[data-pick]',b=>{const was=b.getBoundingClientRect().top;open=b.dataset.pick;error='';draw('[data-pick="'+open+'"]');window.scrollBy(0,page.querySelector('[data-pick="'+open+'"]').getBoundingClientRect().top-was);});
        on('[data-inside]',()=>turnPage(true));on('[data-out]',()=>turnPage(false));
        on('[data-crest]',b=>{own.emblem=b.dataset.crest;draw('[data-crest='+own.emblem+']');});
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
