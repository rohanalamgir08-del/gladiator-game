/* Fight Now: choosing two fighters for an exhibition, and making a fighter. Builds and wires its own page, and
   keeps the player's own fighters in this browser, apart from any career. quick.js has the rules. */
const QuickView=(function(E,Q,T,Info,A){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const KEY='bronze-banner-my-fighters',SHOWN=60;
  const MODES={balanced:'Balanced',custom:'Custom',legends:'Legends',create:'Create'};
  const LABELS={skin:'Skin',cloth:'Cloth',metal:'Metal',plume:'Plume',hair:'Hair',style:'Hairstyle'};
  const ODDS=[[.7,'You should win'],[.56,'You are the favourite'],[.44,'An even match'],[.28,'A risky match'],[0,'A long shot']];
  const face=(f,cls='')=>'<span class="portrait'+cls+'" style="background-image:url('+A.portraitURL(f)+')" aria-hidden="true"></span>';
  const copy=x=>JSON.parse(JSON.stringify(x));

  /* ---- The player's own fighters ---- */
  let mine=null,kept=true; // kept: this browser stores them.
  function load(){
    if(mine)return mine;mine=[];
    try{const list=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(list))mine=list.map(Q.clean).filter(Boolean).slice(0,Q.RULES.kept);}catch{}
    return mine;
  }
  function store(){try{localStorage.setItem(KEY,JSON.stringify(mine));kept=true;}catch{kept=false;}}

  /* The choices stay for the rest of the visit, so a match leads back to the same two.
     sides: ids; editing: the spec on the bench, or null; seen: opponents already refused. */
  let state={mode:'balanced',sides:[null,null],place:null,editing:null,seen:[],world:undefined},open={};

  /* career() gives the save or null. on: {fight(a, b, place), back, career}. edge(a, b) is a line on whose style is
     better, from game.js, and saved says whether there is a career to go to. */
  function mount(box,{career,edge,on}){
    load();
    let list,all;
    const gather=()=>{list=Q.sources(career(),mine);all=new Map(list.flatMap(x=>x.people).map(p=>[p.f.id,p]));};
    const people=id=>list.find(x=>x.id===id)?.people.map(p=>p.f)||[],side=i=>all.get(state.sides[i])?.f;
    // Whom a fair opponent may come from. A career has its whole world; the others help out if nobody there is close.
    const pool=a=>{
      if(state.mode==='legends')return people('legends');
      const world=[...people('school'),...people('world')];
      return world.some(f=>f.id!==a.id&&Math.abs(Q.chance(a,f)-.5)<=Q.RULES.fair)?world:[...world,...people('legends').filter(x=>!world.some(f=>f.id===x.id)),...people('cast')];
    };
    const any=a=>a[Math.floor(Math.random()*a.length)];
    function match(again=false){
      const a=side(0);if(again)state.seen=[...state.seen,state.sides[1]].slice(-6);else state.seen=[];
      state.sides[1]=Q.rival(a,pool(a),Math.random,state.seen)?.id??null;
    }
    // Makes sure two different fighters are standing there.
    function fill(){
      if(state.mode==='legends'&&people('legends').length>1){
        const ids=people('legends').map(f=>f.id);
        if(!state.sides.some(id=>ids.includes(id))){state.sides[0]=ids[0];match();}
      }
      if(!side(0)){state.sides[0]=(people('school')[0]||any(people('cast').slice(6,18))).id;state.sides[1]=null;}
      if(!side(1)||state.sides[0]===state.sides[1])match();
      state.place??=Q.place();
    }

    /* ---- The two fighters ---- */
    const card=i=>{
      const f=side(i),note=all.get(f.id).note;
      return '<button class="faceoff-side" data-side="'+i+'" aria-label="'+(i?'Opponent: ':'Your fighter: ')+esc(f.name)+', '+E.overall(f)+' overall. Change"><small class="who">'+(i?'Foe':'You')+'</small>'+face(f)+'<b class="ovr">'+E.overall(f)+'</b><strong>'+esc(f.name)+'</strong><span>'+E.CLASSES[f.loadout].name+'</span><small>'+T.PLAIN[f.loadout]+'</small><small class="from">'+esc(note)+'</small><em>Change</em></button>';
    };
    const compare=(a,b)=>'<div class="versus-stats">'+Object.keys(E.ATTRS).map(k=>{const [x,y]=[a.attrs[k],b.attrs[k]];return '<div><b'+(x>y?' class="more"':'')+'>'+x+'</b><i class="bar"><u style="width:'+x+'%"></u></i>'+Info.term(k)+'<i class="bar"><u style="width:'+y+'%"></u></i><b'+(y>x?' class="more"':'')+'>'+y+'</b></div>';}).join('')+'</div>';
    const known=f=>'<ul>'+Q.signature(f).map(t=>'<li><strong>'+t.name+'</strong><small>'+t.desc+'</small></li>').join('')+'</ul>';
    function versus(){
      const [a,b]=[side(0),side(1)],[,odds]=ODDS.find(([n])=>Q.chance(a,b)>=n),{venue,editor}=state.place;
      return '<div class="faceoff">'+card(0)+'<span class="vs">VS</span>'+card(1)+'</div><p class="quick-odds">'+odds+'</p><button class="primary" data-fight>Fight</button><div class="quick-acts">'+
        (state.mode==='custom'?'<button data-swap>Swap sides</button>':'<button data-again>New opponent</button>')+'<button data-any>Surprise me</button></div>'+
        '<p>'+edge(a,b)+'</p><h3>Attributes</h3>'+compare(a,b)+'<h3>Known for</h3><div class="known-for">'+known(a)+known(b)+'</div><h3>'+esc(venue)+'</h3>'+Info.editor(editor);
    }
    const needsWorld=()=>'<p>Legends are the champions of a world you have played in, each in their best year. Start a career, and '+'its great fighters wait for you here.</p><button class="primary" data-career>Start a career</button>';

    /* ---- Making a fighter ---- */
    const chips=(key,items,now)=>'<div class="choices">'+items.map(([v,name,note,off])=>'<button data-set="'+key+'" data-value="'+v+'" aria-pressed="'+(Array.isArray(now)?now.includes(v):now===v)+'"'+(off?' disabled':'')+'>'+name+(note?'<small>'+note+'</small>':'')+'</button>').join('')+'</div>';
    const fold=(key,title,note,body)=>'<details class="fold" data-part="'+key+'"'+(open[key]?' open':'')+'><summary>'+title+'<small>'+note+'</small></summary>'+body+'</details>';
    const swatch=(key,v)=>{const [r,g,b]=A.kit.RAMP[v][3];return '<button class="swatch" data-look="'+key+'" data-value="'+v+'" aria-pressed="'+(state.editing.look[key]===v)+'" aria-label="'+LABELS[key]+' '+(Q.LOOKS[key].indexOf(v)+1)+'" style="--dye:rgb('+r+','+g+','+b+')"></button>';};
    const looks=x=>Q.parts(x.loadout).map(k=>'<div class="look-row"><span>'+LABELS[k]+'</span><div>'+Q.LOOKS[k].map(v=>k==='style'?'<button data-look="style" data-value="'+v+'" aria-pressed="'+(x.look.style===v)+'">'+v[0].toUpperCase()+v.slice(1)+'</button>':swatch(k,v)).join('')+'</div></div>').join('');
    function bench(){
      const x=state.editing,f=Q.make({...x,name:x.name||'?'}),tech=Q.learnable(x.loadout),full=x.techniques.length>=Q.RULES.techniques;
      return '<div class="bench-top">'+face(f,' big')+'<div><b class="ovr" data-overall>'+E.overall(f)+'</b><small>overall</small></div></div>'+
        '<label for="quickName">Name</label><input id="quickName" type="text" maxlength="'+Q.RULES.nameLength+'" autocomplete="off" value="'+esc(x.name)+'"'+(x.error?' aria-invalid="true" aria-describedby="quickError"':'')+'>'+(x.error?'<p class="unmet" id="quickError">'+x.error+'</p>':'')+
        '<h3>Class</h3>'+chips('loadout',Object.entries(E.CLASSES).map(([k,c])=>[k,c.name,T.PLAIN[k]]),x.loadout)+'<h3>Looks</h3>'+looks(x)+
        '<h3>How good</h3>'+chips('grade',Object.entries(Q.GRADES).map(([k,g])=>[k,g.name]),x.grade)+
        fold('techniques','Techniques',x.techniques.length+' of '+Q.RULES.techniques,tech.map(({skill,techniques})=>'<h4>'+E.DISCIPLINES[skill]+'</h4>'+chips('technique',techniques.map(t=>[t.id,t.name+(t.deep?' ★':''),t.desc,!x.techniques.includes(t.id)&&(full||!Q.allowed(x.techniques,t))]),x.techniques)).join('')+'<p class="muted">★ is an expert technique. It needs one of the two before it.</p>')+
        fold('attributes','Attributes','7 numbers',Object.keys(E.ATTRS).map(k=>'<label class="share"><span>'+E.ATTRS[k]+'</span><input type="range" min="'+Q.RULES.least+'" max="'+Q.RULES.most+'" data-attr="'+k+'" value="'+x.attrs[k]+'"><output>'+x.attrs[k]+'</output></label>').join(''))+
        fold('build','Build',E.BUILDS[x.loadout][x.build].name,chips('build',Object.entries(E.BUILDS[x.loadout]).map(([k,b])=>[k,b.name,b.desc]),x.build))+
        fold('traits','Traits',x.traits.map(t=>E.TRAITS[t].name).join(', ')||'none',chips('trait',Object.keys(E.TRAITS).filter(t=>!['prodigy','quick','showman'].includes(t)).map(t=>[t,E.TRAITS[t].name,E.TRAITS[t].desc,x.traits.length>=Q.RULES.traits&&!x.traits.includes(t)]),x.traits))+
        '<button class="primary" data-save>Save and fight</button><div class="quick-acts"><button data-drop>Cancel</button>'+(mine.some(m=>m.id===x.id)?'<button data-delete>Delete</button>':'')+'</div>';
    }
    const workshop=()=>state.editing?bench():(mine.length?mine.map(x=>{const f=Q.make(x);return '<div class="free-row">'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+'</small></span><b class="ovr">'+E.overall(f)+'</b><button data-edit="'+esc(x.id)+'" aria-label="Change '+esc(f.name)+'">Edit</button><button class="primary" data-use="'+esc(x.id)+'" aria-label="Fight with '+esc(f.name)+'">Fight</button></div>';}).join(''):'<p>Choose a class, a look and what they can do. Your fighters are for Fight Now only, and never join a career.</p>')+
      (mine.length<Q.RULES.kept?'<button class="'+(mine.length?'':'primary ')+'quick-new" data-new>Create a fighter</button>':'<p class="muted">There is room for '+Q.RULES.kept+'. Delete one to make another.</p>')+(kept?'':'<p class="unmet">This browser does not store them, so they are gone when you leave.</p>');

    /* ---- The page ---- */
    function draw(focus){
      gather();const ready=state.mode!=='create'&&!(state.mode==='legends'&&people('legends').length<2);if(ready)fill();
      box.innerHTML='<div class="panel quick"><div class="menu-head"><button data-menu-back>← Menu</button><h1>Fight now</h1></div><div class="world-tabs" role="group" aria-label="Kind of match">'+Object.entries(MODES).map(([k,name])=>'<button data-mode="'+k+'" aria-pressed="'+(k===state.mode)+'">'+name+'</button>').join('')+'</div>'+(ready?versus():state.mode==='create'?workshop():needsWorld())+'</div><dialog class="picker-box" aria-label="Choose a fighter"></dialog>';
      wire();if(focus)box.querySelector(focus)?.focus({preventScroll:true});
    }
    function wire(){
      const each=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
      each('[data-menu-back]',on.back);each('[data-career]',on.career);
      each('[data-mode]',b=>{const from=state.mode;state.mode=b.dataset.mode;if(from==='legends'&&state.mode==='balanced')state.sides=[null,null];draw('[data-mode='+state.mode+']');});
      each('[data-side]',b=>choose(Number(b.dataset.side)));
      each('[data-fight]',()=>on.fight(side(0),side(1),state.place));
      each('[data-again]',()=>{match(true);state.place=Q.place();draw('[data-again]');});
      each('[data-swap]',()=>{state.sides.reverse();draw('[data-swap]');});
      each('[data-any]',()=>{const from=state.mode==='legends'?people('legends'):[...people('world'),...people('cast')];state.sides[0]=any(from.filter(f=>f.id!==state.sides[0])).id;match();state.place=Q.place();draw('[data-any]');});
      each('[data-new]',()=>{state.editing=Q.draft('own-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));draw('#quickName');box.scrollIntoView();});
      each('[data-edit]',b=>{state.editing=copy(mine.find(x=>x.id===b.dataset.edit));draw('#quickName');box.scrollIntoView();});
      each('[data-use]',b=>use(b.dataset.use));
      if(state.editing&&state.mode==='create')wireBench(each);
    }
    // Stands somebody of the player's own in the arena, against a fair opponent.
    function use(id){state.mode='balanced';state.sides=[id,null];draw('[data-fight]');box.scrollIntoView();}
    function wireBench(each){
      const change=(next,focus)=>{const {error,...rest}=next;state.editing=rest;draw(focus);},name=box.querySelector('#quickName');
      name.oninput=()=>{state.editing.name=name.value;};
      box.querySelectorAll('[data-part]').forEach(d=>d.ontoggle=()=>{open[d.dataset.part]=d.open;});
      each('[data-set]',b=>{
        const x=state.editing,v=b.dataset.value,k=b.dataset.set;
        change(k==='loadout'?Q.reclass(x,v):k==='grade'?Q.regrade(x,v):k==='build'?Q.rebuild(x,v):k==='technique'?Q.toggle(x,v):{...x,traits:x.traits.includes(v)?x.traits.filter(t=>t!==v):[...x.traits,v]},'[data-set='+k+'][data-value='+v+']');
      });
      each('[data-look]',b=>{const k=b.dataset.look,v=b.dataset.value;change({...state.editing,look:{...state.editing.look,[k]:v}},'[data-look='+k+'][data-value='+v+']');});
      // Numbers change in place, so a drag is not interrupted.
      box.querySelectorAll('[data-attr]').forEach(i=>i.oninput=()=>{state.editing.attrs[i.dataset.attr]=Number(i.value);i.nextElementSibling.textContent=i.value;box.querySelector('[data-overall]').textContent=E.overall(Q.make(state.editing));});
      each('[data-drop]',()=>{state.editing=null;draw('[data-new]');});
      each('[data-delete]',b=>{
        if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Delete for good';return;}
        const {id}=state.editing;mine=mine.filter(x=>x.id!==id);state.editing=null;state.sides=state.sides.map(x=>x===id?null:x);store();draw('[data-new]');
      });
      each('[data-save]',()=>{
        if(!state.editing.name.trim()){state.editing.error='Give your fighter a name.';return draw('#quickName');}
        const x=Q.clean(state.editing),at=mine.findIndex(m=>m.id===x.id);if(at<0)mine.push(x);else mine[at]=x;
        state.editing=null;store();use(x.id);
      });
    }

    /* ---- Choosing one of them ---- */
    function choose(i){
      const dialog=box.querySelector('dialog'),other=state.sides[1-i],of=id=>list.find(x=>x.id===id);
      let from=state.mode==='legends'&&of('legends')?'legends':list.find(x=>x.people.some(p=>p.f.id===state.sides[i]))?.id||'cast',kind='';
      const show=focus=>{
        const found=of(from).people.filter(p=>p.f.id!==other&&(!kind||p.f.loadout===kind));
        dialog.innerHTML='<header><h2>'+(i?'Choose the opponent':'Choose your fighter')+'</h2><button class="panel-close" data-close aria-label="Close">×</button></header><div class="picker-body"><div class="choices sources" role="group" aria-label="Where from">'+list.map(x=>'<button data-from="'+x.id+'" aria-pressed="'+(x.id===from)+'">'+x.name+'</button>').join('')+'</div><label class="sr-only" for="quickClass">Class</label><select id="quickClass"><option value="">Every class</option>'+Object.entries(E.CLASSES).map(([k,c])=>'<option value="'+k+'"'+(k===kind?' selected':'')+'>'+c.name+'</option>').join('')+'</select>'+
          (found.length?found.slice(0,SHOWN).map(({f,note})=>'<button class="scout-row" data-take="'+esc(f.id)+'"'+(f.id===state.sides[i]?' aria-pressed="true"':'')+'>'+face(f)+'<span class="row-main"><strong>'+esc(f.name)+'</strong><small>'+E.CLASSES[f.loadout].name+' · '+esc(note)+'</small></span><b class="ovr">'+E.overall(f)+'</b></button>').join(''):'<p class="muted">'+(from==='mine'&&!mine.length?'You have not made anybody yet. Create is at the top of the page.':'Nobody here.')+'</p>')+(found.length>SHOWN?'<p class="muted">The best '+SHOWN+' of '+found.length+'. Choose a class to see others.</p>':'')+'</div>';
        dialog.querySelectorAll('[data-from]').forEach(b=>b.onclick=()=>{from=b.dataset.from;show('[data-from='+from+']');});
        dialog.querySelector('#quickClass').onchange=e=>{kind=e.target.value;show('#quickClass');};
        dialog.querySelector('[data-close]').onclick=()=>dialog.close();
        dialog.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{
          // Choosing the opponent by hand is what Custom is for.
          state.sides[i]=b.dataset.take;if(i&&state.mode==='balanced')state.mode='custom';
          dialog.close();if(!i&&state.mode==='balanced'){gather();match();}draw('[data-side="'+i+'"]');
        });
        if(focus)dialog.querySelector(focus)?.focus({preventScroll:true});
      };
      dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
      show();dialog.showModal();
    }
    draw();return {again(){state.place=Q.place();draw();}};
  }
  return {mount};
})(Arena,Quick,TrainingView,InfoView,Art);
