/* Browser interface; Career owns the persistent rules and Arena owns simulation. */
(function(){
'use strict';
const E=Arena,C=Career,P=People,V=WorldView,M=Economy,S=SchoolView,T=TrainingView,H=HomeView,R=MapView,HV=HistoryView,Info=InfoView,Ring=Circuits,Belt=TitleView,Tour=TournamentView,Cup=CupView,Mood=Morale,Fights=FightsView,Events=EventsView,Ranks=RankingsView,Page=FighterView,Scouts=ScoutView,Feast=FeastView,Stones=FameView,Card=CardView,$=id=>document.getElementById(id);
let save=null,canSave=true,storageWarning='',selected,releasing=false,bargain={},warnedSkip=false,view='homeView';
Art.during(()=>save);
let worldView=V.start(),ranksView=Ranks.start(),marketView=Scouts.start();
let training=T.start();
let home={place:null,open:false},cameFrom='rosterView',cameAt=null; // The building looked into, and where Back leads from a fighter: the page, and {y, pick} for how far down and whose list of opponents was open.
let waiting=false; // A match that stands still while the Guide is open.
let match=null,found=false,narrator=null,bookingId=null,timer=null,paused=false,inCorner=false,restedRound=0,hold=0,queue=[],shown=[];
// The version of the game, from the address of this file.
const BUILD=document.currentScript.src.split('?v=')[1]||'';
let mapView=null;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---- Storing the career being played ----
   It is in localStorage, which an iPhone limits to about 2.5 million characters, some twenty busy years. A career
   that no longer fits goes to IndexedDB instead and leaves localStorage, so whatever is in localStorage is current. */
let storing=0,stashed=false,failed=false;
/* Only one tab plays at a time. Every store leaves the name of its tab, so any other tab sees that the career has moved
   on without it, stops saving and says so. */
const OPEN='bronze-banner-open',TAB=Math.random().toString(36).slice(2,10);
let holding=false,elsewhere=false,writes=0;
function claim(){try{localStorage.setItem(OPEN,TAB+' '+ ++writes);holding=true;}catch{holding=false;}}
const others=text=>!!text&&text.split(' ')[0]!==TAB;
function standAside(){
  if(elsewhere)return;
  elsewhere=true;if(match&&!match.done&&!paused)$('pause').click();clearTimeout(timer);$('elsewhere').showModal();
}
// Whether another tab has taken over. A tab that was asleep may have missed the message, so look before every store.
function moved(){
  if(!elsewhere&&holding)try{if(others(localStorage.getItem(OPEN)))standAside();}catch{}
  return elsewhere;
}
addEventListener('storage',e=>{if(e.key===OPEN&&others(e.newValue))standAside();});
$('elsewhere').addEventListener('cancel',e=>e.preventDefault());
$('elsewhere').querySelector('button').onclick=()=>location.reload();
async function store(s){
  if(moved())return;
  claim();
  const text=C.pack(s),mine=++storing;
  try{localStorage.setItem(C.SAVE,text);}
  catch{
    await Backup.stash(text);stashed=true;
    if(mine===storing)try{localStorage.removeItem(C.SAVE);}catch{}
    return;
  }
  if(stashed){stashed=false;Backup.unstash().catch(()=>{});}
}
function persist(){
  if(moved())return;
  if(!canSave){$('saveStatus').textContent=storageWarning||'Progress is session only.';return;}
  store(save).then(()=>{failed=false;$('saveStatus').textContent='Progress saved on this browser.';},()=>{
    $('saveStatus').textContent='Could not save; storage may be full or blocked.';
    if(!failed)notice('This browser could not save your progress. To keep it, save a backup file under School, Careers.');
    failed=true;
  });
}
let noticeTimer=null;
// At the school and in training the message floats over the page and then fades.
function notice(message=''){
  const box=$('notice'),floats=['trainingView','homeView','marketView','feastView','courtView'].includes(view);clearTimeout(noticeTimer);
  box.textContent=message;box.classList.toggle('floating',floats);
  if(message&&floats)noticeTimer=setTimeout(()=>{box.textContent='';},5000);
}
// fn may return a message to show.
function action(fn){try{const message=fn();persist();renderHall();notice(typeof message==='string'?message:'');}catch(err){notice(err.message);}}
const f=id=>C.fighter(save,id);
const record=id=>{const r=C.record(save,id);return r.win+'W · '+r.loss+'L · '+r.draw+'D';};
const readiness=id=>C.readyWeek(save,id)>save.week?'Recovering · W'+C.readyWeek(save,id):f(id).retireWeek!==null?'Ready · last season is '+P.lastYear(f(id)):'Ready';
const weeksUntil=n=>n<=1?'next week':'in '+n+' weeks';
// What needs attention about a fighter, for the list. The two most pressing, if any; the rest is on their page.
function notes(a){
  const up=C.upcoming(save,a.id)[0],rest=C.readyWeek(save,a.id)-save.week,ready=T.ready(a),say=(tone,text)=>'<div class="card-note '+tone+'">'+text+'</div>';
  return [Belt.tag(save,a)&&say('',Belt.tag(save,a)),
    a.retireWeek!==null?say('loss',P.lastYear(a)===P.yearOf(save.week)?'Last season':'Retires after next year'):M.inTalks(save,a)&&say('loss','Contract ends this year'),a.turn&&say(a.turn[0]==='slump'?'loss':'win',Spirit.TURNS[a.turn[0]].name),Mood.band(a).tone==='low'&&say('loss',S.morale(a)),
    a.path&&a.path.kind!=='heir'&&C.inSchool(save,a.id)&&say('',a.path.kind==='child'?(a.path.on?a.path.wins+' of '+Gate.RULES.child.need+' wins to earn the name':'Fights in a parent’s helmet'):a.path.kind==='captive'?a.path.done+' of '+a.path.need+' matches to freedom':S.coin(Gate.left(a))+' of debt left'),
    rest>0?say('muted','Resting, back '+weeksUntil(rest)):up&&say('muted','Fights '+(up.week===save.week?'this week':weeksUntil(up.week-save.week))),ready?say('win',ready+' upgrade'+(ready===1?'':'s')+' ready'):T.worth(a)&&say('win','XP to spend')].filter(Boolean).slice(0,2).join('');
}
// Parts of a page folded away stay as the player left them for the rest of the visit.
// Those marked data-wide start open where there is room for them.
const folds={};
function wireFolds(box){box.querySelectorAll('[data-fold]').forEach(d=>{d.open=folds[d.dataset.fold]??('wide' in d.dataset&&innerWidth>=900);d.ontoggle=()=>{folds[d.dataset.fold]=d.open;};});}
// extra: more lines under the name. peek: in the arena, where a tap opens the small profile.
function top(a,extra='',peek=false){
  const face='class="portrait" style="background-image:url('+Art.portraitURL(a)+')"';
  return '<div class="fighter-top">'+(peek?Art.helmed(a):'<button type="button" '+face+' data-zoom aria-label="A closer look at '+esc(a.name)+'"></button>')+'<div class="fighter-identity">'+(peek?'<button type="button" class="link fighter-name" data-peek="'+esc(a.id)+'">'+esc(a.name)+'</button>':'<div class="fighter-name">'+esc(a.name)+'</div>')+Page.nick(a)+'<div class="class-label">'+Info.role(a)+' · <span class="nowrap">Age '+a.age+'</span></div><div class="stars">'+S.stars(save,a)+'</div>'+extra+'</div><div class="rating">'+E.overall(a)+'<small>'+Info.term('overall','OVR')+'</small></div></div>';
}
const traits=a=>Info.nature(a,M.known(save,a));
function stats(a){return '<div class="profile-stats">'+Object.entries(a.attrs).map(([k,v])=>'<div><span>'+Info.term(k)+'</span><strong>'+v+'</strong></div>').join('')+'</div>';}
/* ---- Getting around: five parts, some with pages of their own ---- */
const VIEWS=['homeView','wallView','tableView','courtView','feastView','rosterView','calendarView','eventsView','championsView','mapView','titlesView','toursView','cupView','profileView','trainingView','schoolView','careersView','marketView','ranksView','worldView'];
const PARTS={
  school:['School','homeView',['....#....','...###...','..#####..','.#######.','#########','.#.#.#.#.','.#.#.#.#.','.#.#.#.#.','#########']],
  fighters:['Fighters','rosterView',['..##.##..','.#######.','.#######.','#########','.#..#..#.','.#..#..#.','.###.###.','..##.##..','...#.#...']],
  matches:['Matches','calendarView',['#.......#','##.....##','.##...##.','..##.##..','...###...','..##.##..','#.#...#.#','.#.....#.','#.#...#.#']],
  market:['Recruit','marketView',['...###...','..#...#..','...###...','..#####..','.##.#.##.','.#.###.#.','.##.#.##.','.#######.','..#####..']],
  ranks:['Rankings','ranksView',['....#....','...###...','..#####..','....#....','...###...','######...','######.##','#########','#########']],
  world:['World','worldView',['..#####..','.#..#..#.','#...#...#','#########','#...#...#','#########','#...#...#','.#..#..#.','..#####..']]
};
const PART_OF={homeView:'school',wallView:'school',tableView:'school',courtView:'school',feastView:'school',schoolView:'school',careersView:'school',rosterView:'fighters',trainingView:'fighters',profileView:'fighters',eventsView:'matches',championsView:'matches',mapView:'matches',calendarView:'matches',titlesView:'matches',toursView:'matches',cupView:'matches',marketView:'market',ranksView:'ranks',worldView:'world'};
const icon=rows=>'<svg viewBox="0 0 9 9" aria-hidden="true">'+rows.map((r,y)=>[...r].map((c,x)=>c==='#'?'<rect x="'+x+'" y="'+y+'" width="1.03" height="1.03"/>':'').join('')).join('')+'</svg>';
$('gamenav').innerHTML=Object.entries(PARTS).map(([k,[name,first,shape]])=>'<button data-view="'+first+'" data-part="'+k+'">'+icon(shape)+'<span>'+name+'</span></button>').join('');
// Saved careers are rarely needed, so on a phone their tab is only a picture.
document.querySelector('#subnav [data-view=careersView]').innerHTML=icon(['.#######.','.#.....#.','.#.###.#.','.#.....#.','.#######.','.#######.','.##.####.','.##.####.','.#######.'])+'<span>Careers</span>';
// A fighter's page is their profile or their own training. Both share one head with tabs.
const onFighter=()=>view==='profileView'||view==='trainingView'&&!!training.fighter;
function show(name){
  // While a year is being closed there is only the ceremony, and the fighters it names.
  const closing=!!(save.feast||save.fair||newYear);document.body.classList.toggle('at-feast',closing);
  if(closing&&!['profileView','trainingView','courtView'].includes(name))name='feastView';
  view=name;const part=PART_OF[view];
  for(const id of VIEWS)$(id).hidden=id!==view;
  document.body.classList.toggle('at-home',view==='homeView');document.body.classList.toggle('on-fighter',onFighter());document.body.classList.toggle('on-upgrades',onFighter()&&view==='trainingView');
  document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===part));
  const pages=[...document.querySelectorAll('[data-in]')];
  pages.forEach(b=>{b.hidden=b.dataset.in!==part;b.setAttribute('aria-pressed',b.dataset.view===(['titlesView','toursView','cupView'].includes(view)?'eventsView':view));});
  $('subnav').hidden=onFighter()||pages.every(b=>b.hidden);
  renderFighterHead();scene.run(view==='homeView');
  if(view==='feastView')renderFeast();if(view==='mapView')land.draw();if(view==='wallView')renderWall();if(view==='tableView')renderTable();if(view==='courtView')renderCourt();if(view==='toursView')drawTours();if(view==='cupView')drawCup();if(view==='championsView')renderChampions();if(view==='ranksView')renderRankings();if(view==='worldView')renderWorld();if(view==='schoolView')renderSchool();if(view==='careersView')renderCareers();if(view==='marketView')renderMarket();
}
function visit(name){if(name==='trainingView')return openTraining(null);show(name);window.scrollTo(0,0);}
function leaveFor(){if(!onFighter()){cameFrom=view;cameAt={y:scrollY,pick:$('picker').open?picking:null};}}
function goBack(){
  const at=cameAt;cameAt=null;notice();visit(cameFrom);
  if(at){if(at.pick&&C.inSchool(save,at.pick))pickOpponent(at.pick);window.scrollTo(0,at.y);}
}
/* ---- Any name or portrait opens that fighter ----
   A portrait carries data-who and a name data-profile. Where leaving would lose something, in a match, over a list of
   opponents or while a Cup team is being put together, a small profile opens over the page instead. */
const over=()=>!$('arena').hidden||view==='cupView'||['picker','risk','deal','peek'].some(id=>$(id).open);
const look=id=>over()?peek(id):openProfile(id);
document.addEventListener('click',e=>{
  const at=e.target.closest?.('[data-peek],[data-who]'),button=at?.closest('button');
  // A portrait inside a button belongs to what that button does.
  if(at&&inCareer()&&(!button||button===at))look(at.dataset.peek||at.dataset.who);
});
function peek(id){
  const box=$('peek'),a=f(id),own=C.inSchool(save,id),live=!$('arena').hidden,wait=live&&!!match&&!match.done&&!paused&&!inCorner;
  if(wait)$('pause').click(); // A match waits meanwhile.
  box.innerHTML='<header><span class="portrait" style="background-image:url('+Art.portraitURL(a)+')" aria-hidden="true"></span><h2><span data-name="'+esc(id)+'">'+esc(a.name)+'</span><small>'+E.CLASSES[a.loadout].name+' · Age '+a.age+'</small></h2><button class="panel-close" aria-label="Close">×</button></header><div class="picker-body peek-body"><div class="peek-sum"><b class="up-ovr">'+E.overall(a)+'<small>overall</small></b><div>'+Page.nick(a)+'<div class="stars">'+S.stars(save,a)+'</div><p>'+esc(own?'Your school':V.schoolName(save,a.schoolId))+'</p><p class="muted">'+record(id)+(own&&!live?' · '+readiness(id):'')+'</p></div></div>'+
    '<div class="trait-list">'+traits(a)+'</div>'+stats(a)+Scouting.report(save,a,own?null:live?f(match.sides[0].fighter.id):null)+'<h3>Best skills</h3><p>'+E.trainedBy(a).map(k=>[E.DISCIPLINES[k],E.proficiency(a,k)]).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([name,n])=>name+' <b>'+n+'</b>').join(', ')+'</p>'+(live?'':'<button class="primary" data-full>Open the full page</button>')+'</div>';
  box.querySelector('.panel-close').onclick=()=>box.close();
  if(!live)box.querySelector('[data-full]').onclick=()=>{const {scrollY:y}=window;leaveFor();const back=cameAt;for(const d of ['peek','risk','deal','picker'])if($(d).open)$(d).close();openProfile(id);if(back)cameAt=back;};
  box.onclick=e=>{if(e.target===box)box.close();};
  box.onclose=()=>{if(wait&&paused)$('pause').click();};
  if(!box.open)box.showModal();
}
// The names of the player's own fighters have a colour of their own, on every page.
const ownNames=new CSSStyleSheet();document.adoptedStyleSheets=[...document.adoptedStyleSheets,ownNames];
function markOwn(){
  const list=C.roster(save).map(x=>JSON.stringify(x.id));
  ownNames.replaceSync(list.length?list.flatMap(id=>['.link[data-profile='+id+']','.link[data-peek='+id+']','[data-name='+id+']']).join()+'{color:var(--yours)}':'');
}
function openProfile(id){
  leaveFor();
  selected=id;releasing=false;bargain={};training.fighter=null;view='profileView';renderHall();window.scrollTo(0,0);
}
// The portrait on its own, as large as the screen allows. A click on the picture puts the helmet on and off; one anywhere else puts it away.
function zoom(a,on=false){
  const box=$('zoom'),has=Art.hasHelmet(a),mood=Expression.of(a,save),picture='<img src="'+Art.portraitURL(a,3,on?'down':'')+'" alt="">';
  box.innerHTML='<button type="button" class="panel-close" aria-label="Close">X</button>'+(has?'<button type="button" class="try-helmet">'+picture+'<span>'+(on?'Tap to take the helmet off':'Tap to put the helmet on')+'</span></button>':picture)+'<h2>'+esc(a.name)+'</h2>'+Page.nick(a)+'<p>'+Temper.TEMPERS[Temper.of(a)].name+' · Age '+a.age+'</p>'+(on||!mood.why?'':'<p class="muted">'+mood.name+': '+esc(mood.why)+'.</p>');
  box.setAttribute('aria-label',a.name);box.onclick=()=>box.close();
  const turn=box.querySelector('.try-helmet');if(turn)turn.onclick=e=>{e.stopPropagation();zoom(a,!on);box.querySelector('.try-helmet').focus();};
  if(!box.open)box.showModal();
}
/* ---- The street wall outside ---- */
const renderWall=()=>WallView.mount($('wallView'),save,{profile:openProfile,meetings:(a,b)=>showMeetings(f(a),f(b))});
let wallWidth=0;addEventListener('resize',()=>{if(view==='wallView'&&innerWidth!==wallWidth){wallWidth=innerWidth;renderWall();}});
/* ---- The school's table ---- */
const supper={pick:null};
function renderTable(){
  const box=$('tableView');SupperView.mount(box,save,supper);
  box.querySelectorAll('[data-seat]').forEach(b=>b.onclick=()=>{supper.pick=b.dataset.seat;renderTable();[...box.querySelectorAll('.seat[data-seat]')].find(x=>x.dataset.seat===supper.pick)?.focus({preventScroll:true});});
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  box.querySelectorAll('[data-cup]').forEach(b=>b.onclick=()=>action(()=>{const n=C.shareCup(save,b.dataset.cup);return 'You share a cup with '+f(b.dataset.cup).name+'. Morale '+(n>0?'+':'')+n+'.';}));
  box.querySelectorAll('[data-peace]').forEach(b=>b.onclick=()=>action(()=>{const [x,y]=C.makePeace(save,b.dataset.peace);return x.name+' and '+y.name+' drink from one cup. The quarrel is over.';}));
}
let tableWidth=0;addEventListener('resize',()=>{if(view==='tableView'&&innerWidth!==tableWidth){tableWidth=innerWidth;renderTable();}});
/* ---- The courtyard with its statues ---- */
let court=Stones.start();
function renderCourt(reach=true){
  const box=$('courtView'),before=box.querySelector('.yard-scroll')?.scrollLeft||0;
  box.innerHTML=(save.feast||save.fair||newYear?'<button data-leave>← The end of the year</button>':'')+Stones.courtyard(save,court);Stones.draw(box,save,court);court.cloth=false;
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  // Shows the page again with a change, and the focus where it was.
  const set=(change,focus)=>{Object.assign(court,change);renderCourt();box.querySelector(focus)?.focus({preventScroll:true});},make=(key,value)=>set({making:{...court.making,[key]:value}},'[data-'+key+'="'+value+'"]');
  if(!court.making){const sc=box.querySelector('.yard-scroll');if(reach)sc.scrollLeft=before;Stones.look(box,court.open,reach&&before>0);}
  on('[data-leave]',()=>visit('feastView'));on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-spot]',b=>set({open:Number(b.dataset.spot)},'[data-spot="'+b.dataset.spot+'"]'));
  on('[data-all-makers]',()=>set({all:true},'[data-make]'));
  on('[data-make]',b=>{set({making:Stones.begin(save,b.dataset.make)},'.making-name');window.scrollTo(0,0);});
  on('[data-unmake]',()=>set({making:null},'[data-make]'));
  on('[data-stone]',b=>make('stone',b.dataset.stone));on('[data-pose]',b=>make('pose',b.dataset.pose));on('[data-line]',b=>make('line',Number(b.dataset.line)));
  on('[data-raise]',()=>action(()=>{const {id}=court.making;C.raiseStatue(save,court.making);court={...Stones.start(),open:save.fame.statues.length-1,cloth:true};window.scrollTo(0,0);return f(id).name+' stands in your courtyard.';}));
}
function showMeetings(a,b){
  const box=$('meetings');box.innerHTML=WallView.meetings(save,a,b);
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(x=>x.onclick=()=>{box.close();fn(x);});
  on('.panel-close',()=>{});on('[data-profile]',x=>openProfile(x.dataset.profile));on('[data-match]',x=>goFight(x.dataset.match,false));
  box.onclick=e=>{if(e.target===box)box.close();};box.showModal();
}
function renderFighterHead(){
  $('fighterHead').hidden=!onFighter();if(!onFighter()){$('fighterStrip').replaceChildren();return;}
  const a=f(selected),own=C.inSchool(save,selected);
  $('fighterBack').textContent='← '+({homeView:'School',wallView:'Wall',tableView:'Table',courtView:'Courtyard',feastView:'The end of the year',rosterView:'Roster',trainingView:'Training',schoolView:'Money',marketView:'Recruit',ranksView:'Rankings',worldView:'World',mapView:'Map',calendarView:'Matches',eventsView:'Big events',titlesView:'Titles',toursView:'Tournaments',cupView:'Schools Cup'}[cameFrom]);
  const upgrades=view==='trainingView',strip=$('fighterStrip'),at=strip.scrollLeft;strip.innerHTML=upgrades?T.strip(C.roster(save).map(x=>f(x.id)),a.id):'';strip.scrollLeft=at;
  strip.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{notice();openTraining(b.dataset.open);$('fighterStrip').querySelector('[aria-pressed=true]').focus({preventScroll:true});});
  $('fighterCard').innerHTML=upgrades?'<div class="up-who"><div><div class="fighter-name">'+esc(a.name)+'</div><div class="class-label">'+Info.word('class:'+a.loadout,'role')+' <small>'+T.PLAIN[a.loadout]+' · <span class="nowrap">Age '+a.age+'</span></small></div></div><b class="up-ovr">'+E.overall(a)+'<small>overall</small></b><div class="up-xp"><strong id="xpBalance">'+a.xp.toLocaleString('en-US')+' XP</strong><small>to spend</small></div></div>':top(a,'<div class="record">'+record(a.id)+(own?' · '+readiness(a.id):'')+'</div>'+(own?'<strong id="xpBalance">'+a.xp.toLocaleString('en-US')+' XP</strong>':''))+'<div class="trait-list">'+traits(a)+'</div>'+(own&&Fights.choices(save,a.id,save.week).length?'<button class="primary quick-one" data-quick>Fight now</button>':'')+(!own&&(a.status==='active'||Follow.has(save,a.id))?'<button class="follow" data-follow aria-pressed="'+Follow.has(save,a.id)+'">'+(Follow.has(save,a.id)?'✓ Following':'Follow')+'</button>':'');
  $('fighterCard').querySelectorAll('[data-follow]').forEach(b=>b.onclick=()=>{
    action(()=>C.follow(save,a.id)?'You will hear when something big happens to '+a.name+'.':'You no longer follow '+a.name+'.');$('fighterCard').querySelector('[data-follow]')?.focus({preventScroll:true});
  });
  $('fighterCard').querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>zoom(a));
  $('fighterCard').querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>fightNow(a.id));
  $('fighterTabs').hidden=!own;
  $('fighterTabs').innerHTML=own?'<button data-tab="profile" aria-pressed="'+(view==='profileView')+'">Profile</button>'+T.tabs(a,view==='trainingView'?training.tab:null):'';
  $('fighterTabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
    const tab=b.dataset.tab;notice();
    if(tab==='profile')openProfile(selected);else openTraining(selected);
    $('fighterTabs').querySelector('[data-tab='+tab+']').focus({preventScroll:true});
  });
}
// Next or previous fighter of the school, staying on the same tab.
function stepFighter(by){
  const list=C.roster(save),i=list.findIndex(x=>x.id===selected),next=list[((i<0?by>0?-1:0:i)+by+list.length)%list.length].id;
  notice();if(view==='trainingView')openTraining(next);else openProfile(next);
}
/* ---- The end of a year: feast-view.js has the steps ---- */
let newYear=null; // {steps, gone} while the last step is read.
let ceremony={picking:null,fresh:false}; // Whose last match is being arranged, and whether the stones have only just been dropped.
// Free agents are shown on their own page, or inside the ceremony while a year begins.
const gate=()=>$('fair')||$('market');
function renderFeast(){
  const box=$('feastView'),{fair}=save,steps=newYear?.steps||fair?.steps||Feast.steps(save),step=newYear?'ahead':fair?'market':steps[save.feast.step]||'year';
  box.classList.toggle('wide',step==='market');
  box.innerHTML=Feast.page(save,{step,steps,gone:newYear?.gone,...ceremony});ceremony.fresh=false;
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  const turn=()=>{window.scrollTo(0,0);box.querySelector('h2').focus({preventScroll:true});};
  if(step==='market')renderMarket();
  const open=()=>{C.openYear(save);save.fair.steps=steps;marketView=Scouts.start();keepWeek(save);};
  // On to the next round. After the last one, or when the rest is skipped, comes the last step.
  const round=all=>{const {gone}=save.fair;marketView.pick=null;do C.nextRound(save);while(all&&save.fair);if(!save.fair)newYear={steps,gone:gone.filter(id=>!C.inSchool(save,id))};};
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-renew]',b=>signOn(b.dataset.renew,Number(b.dataset.years)));
  on('[data-bargain-with]',b=>{openProfile(b.dataset.bargainWith);$('membership').scrollIntoView();window.scrollBy(0,-80);});
  on('[data-last]',b=>{ceremony.picking=b.dataset.last;renderFeast();box.querySelector('[data-foe]').focus({preventScroll:true});});
  on('[data-foe]',b=>{
    const a=f(ceremony.picking),card=b.closest('.feast-farewell');ceremony.picking=null;
    try{C.lastMatch(save,a.id,b.dataset.foe);persist();}catch(err){return notice(err.message);}
    // The result stands and is saved before it is shown.
    box.querySelector('.feast-foot').hidden=true;Stones.play(card,save,a,()=>{renderHall();window.scrollTo(0,0);});card.scrollIntoView({block:'start'});
  });
  on('[data-statue]',b=>{court={...Stones.start(),making:Stones.begin(save,b.dataset.statue)};visit('courtView');});
  on('[data-stone-for]',b=>{save.fame.ballot.mine[b.dataset.stoneFor]=b.dataset.white==='true';persist();renderFeast();[...box.querySelectorAll('[data-stone-for]')].find(x=>x.dataset.stoneFor===b.dataset.stoneFor&&x.dataset.white===b.dataset.white).focus({preventScroll:true});});
  on('[data-feast]',b=>{
    if(newYear){newYear=null;home={place:null,open:true};view='homeView';action(()=>{});window.scrollTo(0,0);return;}
    action(()=>{
      const to=b.dataset.feast;
      if(save.fair)round(to==='skip');
      else if(to==='back')save.feast.step--;
      else if(to==='next'&&step==='vote'&&!save.fame.ballot.white){C.voteStones(save);ceremony.fresh=true;}
      else if(to==='next'&&steps[save.feast.step+1]!=='market')save.feast.step++;
      // One warning before contracts run out; the button there goes ahead.
      else if(to==='skip'&&!warnedSkip&&C.talks(save).length){warnedSkip=true;save.feast.step=steps.indexOf('contracts');return 'These contracts end now. Renew them here, or let them leave.';}
      else{open();if(to==='skip')round(true);}
    });turn();
  });
}
/* ---- The school grounds ---- */
const scene=H.scene($('scene'),()=>save.school.facilities,()=>H.time(save),spots=>document.querySelectorAll('#signs .sign').forEach(b=>{const [x,y]=spots[b.dataset.place];const half=b.offsetWidth/2+4;b.style.left='clamp('+half+'px,'+x*100+'%,100% - '+half+'px)';b.style.top=y*100+'%';b.classList.toggle('above',b.dataset.place==='gate');}));
function lookInto(change){Object.assign(home,change);renderHome();if(home.open)$('homePanel').focus({preventScroll:true});}
function editArms(){
  const box=$('heraldry'),h=save.school,original={...h,heraldry:null};
  const wins=SchoolsCup.wins(save,c=>c.school===h.id).length;
  let draft=Emblem.arms(h);
  const label=k=>k[0].toUpperCase()+k.slice(1);
  const options=(key,keys)=>keys.map(k=>'<option value="'+k+'">'+label(k)+'</option>').join('');
  const select=(key,title,keys)=>'<label>'+title+'<select data-arm="'+key+'">'+options(key,keys)+'</select></label>';
  const paints=Object.keys(Emblem.PAINT);
  box.innerHTML='<div class="arms-preview"><div></div><section><h2 id="armsTitle">'+esc(h.name)+'</h2><p>'+esc(h.region)+' · '+wins+' Schools Cup '+(wins===1?'win':'wins')+'</p><p>Each win adds a star, up to five.</p></section></div>'+
    '<div class="arms-signs" role="group" aria-label="Emblem"></div>'+
    '<div class="arms-fields">'+select('one','Tunic & field',paints)+select('two','Second colour',paints)+select('field','Pattern',Emblem.fields)+select('trim','Trim',Emblem.trims)+'</div>'+
    '<div class="arms-actions"><button data-original>Original</button><button data-cancel>Cancel</button><button data-apply>Save colours</button></div>';
  const signs=box.querySelector('.arms-signs');
  for(const k of new Set([draft.base,...Object.keys(Emblem.OWN)])){
    const button=document.createElement('button');button.dataset.sign=k;
    button.setAttribute('aria-label',k===draft.base?'Founding emblem':label(k));
    button.onclick=()=>{draft.sign=k;preview();};signs.append(button);
  }
  function preview(){
    const sample={...h,heraldry:draft};
    box.querySelector('.arms-preview div').replaceChildren(Emblem.banner(save,sample));
    for(const btn of signs.children){
      const sign=btn.dataset.sign;
      btn.setAttribute('aria-pressed',sign===draft.sign);
      btn.innerHTML=Emblem.html({...h,heraldry:{...draft,sign}});
    }
    for(const sel of box.querySelectorAll('[data-arm]')){
      const key=sel.dataset.arm;sel.value=draft[key];
      sel.style.borderLeftColor=Emblem.PAINT[draft[key]]?.[1]||'var(--gold)';
    }
  }
  box.querySelectorAll('[data-arm]').forEach(sel=>sel.onchange=()=>{draft[sel.dataset.arm]=sel.value;preview();});
  box.querySelector('[data-original]').onclick=()=>{draft=Emblem.arms(original);preview();};
  box.querySelector('[data-cancel]').onclick=()=>box.close();
  box.querySelector('[data-apply]').onclick=()=>{
    box.close();if(moved()||save.school!==h)return;
    const {one,two,field,trim,sign}=draft;
    h.heraldry={one,two,field,trim,sign};
    persist();renderHall();
  };
  preview();box.showModal();box.scrollTop=0;
}
function renderHome(){
  const box=$('homeView');
  const labels=H.signs(save,null);
  if($('signs').dataset.labels!==labels){$('signs').innerHTML=labels;$('signs').dataset.labels=labels;scene.redraw();}
  document.querySelectorAll('#signs .sign').forEach(b=>b.setAttribute('aria-pressed',b.dataset.place===home.place));
  $('scene').setAttribute('aria-label','Your gladiator school, '+{day:'by day',dusk:'at dusk',night:'at night'}[H.time(save)]);
  $('homePanel').classList.toggle('open',home.open);$('homePanel').classList.toggle('inside',!!home.place);
  $('homeInfo').innerHTML=home.place?H.place(save,home.place):H.week(save,met);
  const name=$('homeName');
  name.innerHTML=Emblem.html(save.school)+'<span>'+esc(save.school.name)+'</span><small>✎</small>';
  name.setAttribute('aria-label',save.school.name+' · Edit school colours');
  name.onclick=editArms;
  document.body.classList.toggle('to-do',H.time(save)!=='night');
  $('weekStrip').innerHTML=H.strip(save);renderDigest();
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  on('[data-place]',b=>lookInto({place:b.dataset.place,open:true}));
  on('[data-spend]',b=>{notice();openTraining(b.dataset.spend);});
  on('[data-week]',()=>lookInto({place:null,open:true}));
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-to]',b=>{notice();if(b.dataset.group)marketView={...Scouts.start(),group:b.dataset.group};visit(b.dataset.to);});
  on('[data-match]',b=>goFight(b.dataset.match,false));
  on('[data-upgrade]',b=>upgrade(b.dataset.upgrade));
  wireTitles(box);
  on('[data-visit]',visitGate);
  on('[data-decide]',b=>{action(()=>C.decide(save,Number(b.dataset.decide)));$('homePanel').focus({preventScroll:true});if(C.dilemma(save))$('homePanel').scrollTop=0;});
}
/* ---- Somebody at the gate: gate-view.js tells the scene ---- */
let met=null; // The visitor the player has opened the gate to, who is not introduced twice.
const knocking=()=>{const d=C.dilemma(save);return d?.step==='knock'?d.people[0]:null;};
function visitGate(){
  const id=knocking();if(!id)return;notice();
  GateView.open($('visit'),save,{seen:met===id,met:()=>{met=id;renderHome();},decide:i=>{const said=C.decide(save,i);persist();renderHall();return said;}});
}
const upgrade=key=>action(()=>{C.upgradeFacility(save,key);return M.FACILITIES[key].name+' is now level '+M.level(save,key)+'.';});
const yearLeft=n=>n?n+' week'+(n===1?'':'s')+' left':'last week';
function renderHall(){
  markOwn();
  $('weekTitle').textContent='Week '+save.week;
  const tie=Cup.waiting(save),due=C.due(save).length,roster=C.roster(save),open=H.signable(save).length,recruits=document.querySelector('[data-part=market]');
  // How many free agents would sign today, on the bar at the bottom.
  recruits.querySelector('.recruit-badge')?.remove();if(open)recruits.insertAdjacentHTML('beforeend','<b class="recruit-badge" aria-label="'+open+' ready to sign">'+open+'</b>');
  $('yearLine').innerHTML='<span>'+esc(save.school.name)+' · </span>Year '+P.yearOf(save.week)+' · '+yearLeft(P.YEAR_WEEKS-P.weekOfYear(save.week));
  $('weekNote').textContent=tie?'Your Schools Cup tie is this week. Finish it before next week.':due?due+' booked match'+(due===1?'':'es')+' to complete or cancel before next week.':'No match is waiting. Find one above, or move to the next week.';
  $('advance').disabled=due>0||tie;$('advance').title=tie?'Finish your Schools Cup tie first':due?'Finish this week’s matches first':'';
  $('summary').innerHTML=[['spend',S.coin(M.spare(save))],['wages',M.wages(save,save.school.id)+' / '+M.limit(save)],['supporters',S.mood(save.school.fans)],['ready',roster.filter(a=>C.readyWeek(save,a.id)<=save.week).length+' of '+roster.length]].map(([k,v])=>'<div class="metric"><span>'+Info.term(k)+'</span><strong>'+v+'</strong></div>').join('');
  $('rosterCount').textContent=C.places(save);
  $('roster').innerHTML=roster.map(base=>{const a=f(base.id);
    return '<button class="fighter-card" data-profile="'+a.id+'">'+'<span class="portrait" style="background-image:url('+Art.portraitURL(a)+')" aria-hidden="true"></span><span class="fighter-identity"><span class="fighter-name">'+esc(a.name)+'</span>'+Page.nick(a)+'<span class="class-label">'+E.CLASSES[a.loadout].name+' · <span>Age '+a.age+'</span></span><span class="class-label style-line">'+Manner.name(a)+'</span><span class="record">'+record(a.id).replaceAll(' · ',' ')+'</span><span class="stars"><span>'+S.stars(save,a)+'</span><b>'+a.xp.toLocaleString('en-US')+' XP</b></span>'+notes(a)+'</span><span class="card-side"><strong class="rating">'+E.overall(a)+'<span class="sr-only"> overall</span></strong>'+R.levelBadge(a)+'</span></button>';
  }).join('');
  $('roster').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  renderHome();renderCalendar();renderEvents();renderMap();renderTitles();renderTours();renderCup();renderProfile();renderTraining();
  show(view);
}
// What changed for the player's own fighters when the week turned.
function renderDigest(){
  const own=save.news.filter(n=>n.own&&n.week===save.week).map(n=>'<li>'+esc(n.text)+'</li>');
  const talks=C.talks(save),names=list=>list.map(x=>'<button class="link" data-profile="'+x.id+'">'+esc(x.name)+'</button>').join(', ');
  if(talks.length)own.push('<li>Contracts ending with this year: '+names(talks)+'.</li>');
  if(save.school.money<0)own.push('<li>Your school is '+S.coin(-save.school.money)+' in debt.</li>');
  const grown=save.digest.filter(d=>C.inSchool(save,d.id)).map(d=>'<li>'+esc(f(d.id).name)+': '+Object.entries(d.change).map(([k,v])=>(k==='xp'?'XP':E.ATTRS[k])+' '+(v>0?'+':'−')+Math.abs(v)).join(', ')+'</li>');
  const told=Follow.heard(save).sort((a,b)=>b.weight-a.weight),word=told.slice(0,HEARD).map(x=>'<li><button class="link" data-profile="'+esc(x.f.id)+'">'+esc(x.f.name)+'</button>: '+esc(x.line)+'</li>');
  if(told.length>HEARD)word.push('<li>'+(told.length-HEARD)+' more under World, then <button class="link" data-followed>Following</button>.</li>');
  $('digest').hidden=!own.length&&!grown.length&&!word.length;
  $('digest').innerHTML=(own.length||grown.length?'<h3>This week at your school</h3><ul>'+own.join('')+grown.join('')+'</ul>':'')+(word.length?'<h3>Word of those you follow</h3><ul>'+word.join('')+'</ul>':'');
  $('digest').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  $('digest').querySelectorAll('[data-followed]').forEach(b=>b.onclick=()=>{Object.assign(worldView,{tab:'followed',school:null});visit('worldView');});
}
/* ---- Beyond the school: those the player follows ---- */
const FOLLOWED=5,HEARD=4; // Shown before "show more", and lines of news in one week.
function renderFollowed(){
  const box=$('followed'),latest=new Map(Follow.list(save).map(x=>[x.id,Follow.events(save,x)[0]])),meets=x=>Follow.next(save,x)?.week??Infinity;
  const list=Follow.list(save).sort((a,b)=>meets(a)-meets(b)||(latest.get(b.id)?.week??-Infinity)-(latest.get(a.id)?.week??-Infinity)||E.overall(b)-E.overall(a));
  const row=x=>{
    const now=latest.get(x.id),b=Follow.next(save,x);
    return '<button class="world-row" data-profile="'+esc(x.id)+'"><span class="portrait" style="background-image:url('+Art.portraitURL(x)+')" aria-hidden="true"></span><span class="row-main"><strong>'+esc(x.name)+'</strong><small>'+(x.status==='retired'?'Retired':E.CLASSES[x.loadout].name+' · Age '+x.age+' · '+esc(V.schoolName(save,x.schoolId)))+(Follow.former(save,x)?' · Once yours':'')+'</small>'+
      (b?'<small class="unmet">Meets '+esc(f(b.fighterId).name)+(b.week===save.week?' this week':' in week '+b.week)+'</small>':now?'<small class="followed-news">'+esc(now.line)+'</small>':'')+'</span><span class="row-side"><strong>'+E.overall(x)+'</strong></span></button>';
  };
  box.innerHTML='<h3>Beyond your school</h3><p class="muted">None of them fight for you. Whoever leaves you is followed from then on, and you can follow anybody else from their page.</p>'+list.slice(0,FOLLOWED).map(row).join('')+(list.length>FOLLOWED?'<details class="unfold"><summary>Show '+(list.length-FOLLOWED)+' more</summary>'+list.slice(FOLLOWED).map(row).join('')+'</details>':'')+(list.length?'':'<p>You follow nobody yet.</p>');
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
}
function renderSchool(){
  const box=$('school');box.innerHTML=S.school(save);wireFolds(box);
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  box.querySelectorAll('[data-upgrade]').forEach(b=>b.onclick=()=>upgrade(b.dataset.upgrade));
  box.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>visit(b.dataset.to));
  // The contract is what the player came for.
  box.querySelectorAll('[data-star]').forEach(b=>b.onclick=()=>{openProfile(b.dataset.star);const deal=$('membership').querySelector('details');if(deal)deal.open=true;$('membership').scrollIntoView();window.scrollBy(0,-80);});
}
function renderMarket(){
  const box=gate(),was=box.querySelector('.scout-line')?.scrollLeft;
  folds.compare??=innerWidth>=900;box.innerHTML=Scouts.page(save,marketView);wireFolds(box);
  $('marketRoom').textContent=C.roster(save).length+' of '+C.RULES.rosterMax+' places · '+Math.floor(save.school.reports)+' scouts’ report'+(Math.floor(save.school.reports)===1?'':'s');
  const line=box.querySelector('.scout-line'),on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  const set=(change,focus)=>{Object.assign(marketView,change);renderMarket();if(focus)box.querySelector(focus)?.focus({preventScroll:true});};
  if(line){
    drawLine();line.scrollLeft=was??0;
    // Whoever has stepped forward is always in sight.
    const b=box.querySelector('.scout-stand[aria-pressed=true]'),left=b.offsetLeft-(line.clientWidth-b.offsetWidth)/2;
    line.scrollTo({left,behavior:was===undefined||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  on('[data-group]',b=>set({group:b.dataset.group,pick:null},'[data-group='+b.dataset.group+']'));
  on('[data-stand]',b=>set({pick:b.dataset.stand},'.scout-stand[aria-pressed=true]'));
  on('[data-pick-row]',b=>{set({pick:b.dataset.pickRow},'.scout-row[aria-pressed=true]');box.querySelector('.scout-stage').scrollIntoView({block:'center'});});
  on('[data-step-line]',b=>{const list=Scouts.line(save,marketView).list,i=list.findIndex(x=>x.f.id===marketView.pick);set({pick:list[(i+Number(b.dataset.stepLine)+list.length)%list.length].f.id},'[data-step-line="'+b.dataset.stepLine+'"]');});
  on('[data-years]',b=>set({years:Number(b.dataset.years)},'[data-years="'+b.dataset.years+'"]'));
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-talk]',b=>{openProfile(b.dataset.talk);bargain={extra:true};renderProfile();$('membership').scrollIntoView();window.scrollBy(0,-80);});
  on('[data-scout]',b=>scout(b.dataset.scout));
  on('[data-sign-now]',b=>signOn(b.dataset.signNow,marketView.years));
  box.querySelectorAll('[data-market]').forEach(x=>x.onchange=()=>set({[x.dataset.market]:x.value,pick:null},'[data-market='+x.dataset.market+']'));
}
function drawLine(){const box=gate().querySelector('.scout-line');if(box&&['marketView','feastView'].includes(view))Scouts.draw(box,Scouts.line(save,marketView).list.map(x=>x.f),marketView.pick,H.time(save));}
// Asks once more, signs, and shows that it has happened.
function signOn(id,years,how={}){
  const box=$('deal'),own=C.inSchool(save,id),knew=M.known(save,f(id)),on=(key,fn)=>{const b=box.querySelector('[data-deal='+key+']');if(b)b.onclick=fn;};
  box.innerHTML=S.deal(save,f(id),years,how);box.onclick=e=>{if(e.target===box)box.close();};
  on('no',()=>box.close());
  on('yes',()=>{
    let t=null;
    action(()=>{t=C.sign(save,id,years,how);bargain={};return f(id).name+(own?' renews':' joins your school')+' to the end of year '+t.until+' for '+S.coin(t.wage)+' a week.';});
    if(!t)return box.close();
    box.innerHTML=S.agreed(save,f(id),t,own,!knew);on('done',()=>box.close());on('page',()=>{box.close();openProfile(id);});box.scrollTop=0;box.querySelector('h2').focus();
  });
  box.showModal();
}
const scout=id=>action(()=>{
  const known=C.scout(save,id);
  return known.name+' can reach '+S.potential(save,known)+' overall'+(known.hiddenTraits.length?', and is '+P.HIDDEN[known.hiddenTraits[0]].name.toLowerCase()+': '+P.HIDDEN[known.hiddenTraits[0]].desc:', with no hidden trait.');
});
function renderWorld(){
  const box=$('world');box.innerHTML=V.render(save,worldView)+(worldView.tab==='schools'&&worldView.school?Belt.school(save,worldView.school)+Tour.school(save,worldView.school)+Cup.honours(save,worldView.school):'');
  if(worldView.tab==='followed')renderFollowed();
  const set=(change,focus)=>{Object.assign(worldView,change);renderWorld();box.querySelector(focus)?.focus({preventScroll:true});};
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-world-tab]',b=>set({tab:b.dataset.worldTab,school:null},'[data-world-tab='+b.dataset.worldTab+']'));
  on('[data-school]',b=>{set({tab:'schools',school:b.dataset.school||null},'[data-school]');window.scrollTo(0,0);});
  on('[data-past]',b=>set({past:b.dataset.past},'[data-past='+b.dataset.past+']'));
  on('[data-name]',b=>set({name:b.dataset.name},'[data-name="'+b.dataset.name+'"]'));
  on('[data-all-news]',()=>set({allNews:!worldView.allNews},'[data-all-news]'));
  on('[data-more]',()=>set({shown:worldView.shown+V.PAGE},'[data-more]'));
  box.querySelectorAll('[data-filter]').forEach(x=>x.onchange=()=>set({[x.dataset.filter]:x.value,shown:V.PAGE},'[data-filter='+x.dataset.filter+']'));
}
function renderRankings(){
  const box=$('ranks');box.innerHTML=Ranks.render(save,ranksView);
  const set=(change,focus)=>{Object.assign(ranksView,change);renderRankings();box.querySelector(focus)?.focus({preventScroll:true});};
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  on('[data-profile]',b=>openProfile(b.dataset.profile));
  on('[data-rank-tab]',b=>set({tab:b.dataset.rankTab,shown:Ranks.PAGE},'[data-rank-tab='+b.dataset.rankTab+']'));
  on('[data-rank-by]',b=>set({by:b.dataset.rankBy},'[data-rank-by='+b.dataset.rankBy+']'));
  on('[data-rank-more]',()=>set({shown:ranksView.shown+Ranks.PAGE},'[data-rank-more]'));
  on('[data-rank-school]',b=>{Object.assign(worldView,{tab:'schools',school:b.dataset.rankSchool});visit('worldView');});
  box.querySelectorAll('[data-rank-list]').forEach(x=>x.onchange=()=>set({list:x.value,shown:Ranks.PAGE},'[data-rank-list]'));
}
// How a grudge between one of the player's fighters and an opponent reads, or ''.
function grudgeLine(id,rivalId,heat,seats=heat){
  const feud=C.feud(save,rivalId),bad=feud?'<div class="grudge"><strong>'+C.HEAT[feud]+'</strong> '+esc(V.schoolName(save,f(rivalId).schoolId))+' and your school'+(heat?'':' · crowd takings +'+Math.round(seats*M.GRUDGE_CROWD*100)+'%')+'</div>':'';
  if(!heat)return bad;
  const a=f(id),[w,l,d]=a.met[rivalId]||[0,0,0];
  return '<div class="grudge"><strong>'+P.GRUDGES[heat]+'</strong> '+esc(a.name)+(w===l?' is level ':w>l?' leads ':' trails ')+w+'–'+l+(d?' with '+d+' drawn':'')+' · crowd takings +'+Math.round(seats*M.GRUDGE_CROWD*100)+'%</div>'+bad;
}
// Booking, cancelling and starting matches work the same on the map and the schedule.
function wireMatches(box){
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  on('[data-profile]',b=>look(b.dataset.profile));
  on('[data-book]',b=>askFirst(b.dataset.with,C.offers(save).find(o=>o.id===b.dataset.book)?.week,()=>{let x=null;action(()=>{x=C.book(save,b.dataset.with,b.dataset.book);return f(x.fighterId).name+' will fight '+f(x.opponentId).name+' in week '+x.week+'.';});if(x)showDraw([x],[]);}));
  on('[data-call]',b=>askFirst(b.dataset.with,C.offers(save).find(o=>o.id===b.dataset.call)?.week,()=>{let x=null;action(()=>{x=C.challenge(save,b.dataset.with,b.dataset.call,b.dataset.foe);return f(x.fighterId).name+' calls out '+f(x.opponentId).name+'. They meet in week '+x.week+'.';});if(x)showDraw([x],[]);}));
  on('[data-cancel]',b=>action(()=>{const text=C.cancel(save,b.dataset.cancel);return text||'Booking cancelled.';}));
  wireTitles(box);
  on('[data-play]',b=>goFight(b.dataset.play,false));
  on('[data-sim]',b=>goFight(b.dataset.sim,true));
  on('[data-to]',b=>{notice();visit(b.dataset.to);});
  on('[data-spar]',b=>action(()=>{const x=C.spar(save,b.dataset.for,b.dataset.spar);return x?x.name+' will play the opponent in the training yard.':'No sparring partner for this match.';}));
  return on;
}
function wireTitles(box){
  box.querySelectorAll('[data-title-yes]').forEach(b=>b.onclick=()=>action(()=>{const x=C.acceptTitle(save,b.dataset.titleYes);return f(x.fighterId).name+' will fight for the title in week '+x.week+'. You can choose a sparring partner on the match.';}));
  box.querySelectorAll('[data-summons-yes]').forEach(b=>b.onclick=()=>action(()=>{const x=C.answerSummons(save,b.dataset.summonsYes);return f(x.fighterId).name+' will fight '+f(x.opponentId).name+' at '+(x.circuit===3?'the ':'')+x.venue+' in week '+x.week+'.';}));
  box.querySelectorAll('[data-summons-no]').forEach(b=>b.onclick=()=>action(()=>C.putOffSummons(save,b.dataset.summonsNo)));
  box.querySelectorAll('[data-title-no]').forEach(b=>b.onclick=()=>action(()=>C.refuseTitle(save,b.dataset.titleNo)));
}
let titleView={open:null};
function renderTitles(){
  const box=$('titles');box.innerHTML=Belt.page(save,titleView);wireTitles(box);
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  box.querySelectorAll('[data-keep]').forEach(d=>d.ontoggle=()=>{if(d.open)titleView.open=d.dataset.keep;else if(titleView.open===d.dataset.keep)titleView.open=null;});
}
// Everybody who holds something now. The rest about each competition is one tap away.
function renderChampions(){
  const box=$('champions');box.innerHTML=Champions.page(save);
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
  box.querySelectorAll('[data-champion-school]').forEach(b=>b.onclick=()=>{Object.assign(worldView,{tab:'schools',school:b.dataset.championSchool});visit('worldView');});
  box.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{notice();if(b.dataset.tour)Object.assign(tourView,{key:b.dataset.tour,round:null});visit(b.dataset.to);});
}
let tourView={open:null,key:null,round:null};
function renderTours(){
  const box=$('tours');box.innerHTML=Tour.page(save,tourView);const on=wireMatches(box);
  // The board changes in place, so the page does not jump.
  const set=(change,focus)=>{Object.assign(tourView,change);renderTours();$('tourBoard').querySelector(focus)?.focus({preventScroll:true});};
  on('[data-tour]',b=>{set({key:b.dataset.tour,round:null},'[data-tour="'+b.dataset.tour+'"]');if(!b.closest('#tourBoard'))$('tourBoard').scrollIntoView({block:'start'});});
  on('[data-round]',b=>set({round:Number(b.dataset.round)},'[data-round="'+b.dataset.round+'"]'));
  on('[data-train]',b=>{notice();openTraining(b.dataset.train);});
  on('[data-find]',b=>findMatch(b.dataset.find));
  on('[data-withdraw]',b=>action(()=>C.withdraw(save,b.dataset.withdraw)));
  box.querySelectorAll('[data-keep]').forEach(d=>d.ontoggle=()=>{if(d.open)tourView.open=d.dataset.keep;else if(tourView.open===d.dataset.keep)tourView.open=null;});
  drawTours();
}
const drawTours=()=>drawStage($('tourScene'),$('tourSign'),Tour);
function drawCup(){
  $('cupScene').hidden=!Cup.scenic(save,cupView);if(!$('cupScene').hidden)drawStage($('cupScene'),$('cupSign'),Cup);
  const day=$('dayScene');if(!day||!day.parentNode.clientWidth)return;
  const wide=day.parentNode.clientWidth,unit=wide<700?2:3,schools=[save.school,...Object.values(save.schools)];
  RaceArt.day(Math.ceil(wide/unit),(cupView.day?save.race.pick.field.map(id=>schools.find(h=>h.id===id)):schools.slice(0,8)).map(Emblem.colour)).to(day);day.style.width=Math.ceil(wide/unit)*unit+'px';
}
/* ---- The Schools Cup ---- */
let cupView=Cup.start();
function renderCup(){
  const box=$('schoolsCup');box.innerHTML=Cup.page(save,cupView);const on=wireMatches(box);
  const set=(change,focus)=>{Object.assign(cupView,change);renderCup();box.querySelector(focus)?.focus({preventScroll:true});};
  on('[data-find]',b=>findMatch(b.dataset.find));
  on('[data-cup-school]',b=>{Object.assign(worldView,{tab:'schools',school:b.dataset.cupSchool});visit('worldView');});
  on('[data-cup-round]',b=>set({round:Number(b.dataset.cupRound)},'[data-cup-round="'+b.dataset.cupRound+'"]'));
  on('[data-cup-jump]',()=>{$('cupTeam').scrollIntoView({block:'start'});$('cupTeam').focus({preventScroll:true});});
  // Everything that only changes what the page shows: the tab, the school, who is picked. See race-view.js.
  on('[data-race]',b=>{
    const [key,...rest]=b.dataset.race.split(':'),value=rest.join(':')||null;
    if(key==='day')return cupDay(value);
    if(key==='versus')Object.assign(cupView,{school:null,tab:'line',pair:value});
    else cupView[key]=key==='at'?Number(value):value;
    if(key==='school'||key==='versus')cupView.explain=false;
    if(key==='tab')Object.assign(cupView,{school:null,day:null,pair:null,explain:false});
    if(key==='pick'){const was=scrollY;renderCup();window.scrollTo(0,was);}else renderCup();
    if(['tab','school','versus'].includes(key))window.scrollTo(0,0);else box.querySelector('[data-race="'+CSS.escape(b.dataset.race)+'"]')?.focus({preventScroll:true});
  });
  box.querySelectorAll('[data-race-pair]').forEach(x=>x.onchange=()=>{cupView.pair=x.value||null;renderCup();box.querySelector('[data-race-pair]')?.focus({preventScroll:true});});
  on('[data-cup-choose]',b=>{cupView.pick=null;action(()=>{C.cupChoose(save,b.dataset.cupChoose);});$('schoolsCup').querySelector('#cupTeam,.tour-lead')?.scrollIntoView({block:'nearest'});});
  on('[data-cup-finish]',()=>{action(()=>{C.finishTie(save);return save.news.find(n=>n.own&&/Cup/.test(n.text))?.text;});window.scrollTo(0,0);});
  on('[data-cup-declining]',b=>set({declining:!!b.dataset.cupDeclining},'[data-cup-declining]'));
  on('[data-cup-decline]',()=>action(()=>{cupView.declining=false;return C.declineCup(save);}));
  box.querySelectorAll('[data-keep]').forEach(d=>d.ontoggle=()=>{if(d.open)cupView.open=d.dataset.keep;else if(cupView.open===d.dataset.keep)cupView.open=null;});
  drawCup();
}
// Selection day: the seal breaks, the parchment unfolds, and a tap shows the end of it at once.
let unsealing=0;
function cupDay(stage){
  clearTimeout(unsealing);cupView.day=stage;
  if(stage==='open'){save.race.pick.seen=true;persist();unsealing=setTimeout(()=>{if(cupView.day==='open')cupDay('done');},matchMedia('(prefers-reduced-motion: reduce)').matches?0:3200);renderHall();}
  else{const page=$('schoolsCup').querySelector('.day.open');if(page&&stage==='done'){page.classList.replace('open','done');page.querySelector('.reveal').removeAttribute('data-race');page.querySelector('.reveal').onclick=null;page.querySelector('.after .primary').focus({preventScroll:true});}else renderCup();}
}
// The drawn arena at the top of a page: stage says who stands in it, and how.
function drawStage(box,label,page){
  if(!box.clientWidth)return;
  const unit=box.clientWidth<700?2:3,W=Math.ceil(box.clientWidth/unit),HIGH=88,{fighters,poses,sign}=page.stage(save);
  Art.arena(W,HIGH,H.fightTime(save,false),fighters,poses).to(box.querySelector('canvas')).style.width=W*unit+'px';
  box.style.height=HIGH*unit+'px';label.textContent=sign;box.querySelector('canvas').setAttribute('aria-label',fighters.length?fighters.map(x=>x.name).join(' against ')+' in the arena':'The empty arena');
}
/* ---- Matches: your fighters week by week, and choosing an opponent ---- */
let fights=Fights.start();
function renderCalendar(){
  const box=$('calendar');box.innerHTML=Fights.page(save,fights,x=>{
    // The biggest match, until the player says otherwise.
    const {due}=x,left=C.tripsLeft(save),at=save.uid+' '+save.week;if(week.at!==at)week={at,picks:[],chosen:false,plans:{}};
    const open=Card.order(save,due).filter(b=>!C.wasThere(save,b));
    week.picks=week.picks.filter(k=>open.some(b=>C.tripKey(b)===k)).slice(0,left);if(!week.chosen&&open.length&&left)week.picks=[C.tripKey(open.at(-1))];
    return Card.board(save,{...x,seen:there,viewing,settings:{speeds:SPEEDS,feeds:Object.entries(FEEDS).map(([k,[name]])=>[k,name])},open:fights.watching,plans:week.plans});
  });
  const on=wireMatches(box),again=(sel,fn)=>on(sel,b=>{fn(b);renderCalendar();box.querySelector(sel.slice(0,-1)+'="'+b.getAttribute(sel.slice(1,-1))+'"]')?.focus({preventScroll:true});});
  on('[data-fight-week]',b=>{fights.week=Number(b.dataset.fightWeek);renderCalendar();box.querySelector('[data-fight-week="'+fights.week+'"]').focus({preventScroll:true});});
  on('[data-pick]',b=>pickOpponent(b.dataset.pick));
  on('[data-quick]',b=>fightNow(b.dataset.quick));
  on('[data-add]',b=>askFirst(b.dataset.add,save.week,()=>addFair(b.dataset.add)));
  on('[data-add-all]',addAll);on('[data-start-card]',startCard);
  // One more than there is time for takes the place of the first.
  again('[data-go-to]',b=>{const id=b.dataset.goTo;if(C.wasThere(save,{id,cup:id==='cup'}))return;week.chosen=true;week.picks=week.picks.includes(id)?week.picks.filter(x=>x!==id):[...week.picks,id].slice(-C.tripsLeft(save));});
  on('[data-watch]',b=>{const {watch,value}=b.dataset;setViewing({[watch]:watch==='speed'?Number(value):value});renderCalendar();box.querySelector('[data-watch='+watch+'][aria-pressed=true]').focus({preventScroll:true});});
  box.querySelectorAll('[data-orders-for]').forEach(x=>x.onchange=()=>{week.plans[x.dataset.ordersFor]=x.value?JSON.parse(x.value):null;});
  on('[data-find]',b=>findMatch(b.dataset.find));
  box.querySelectorAll('[data-keep]').forEach(d=>d.ontoggle=()=>{fights[d.dataset.keep]=d.open;});
}
let picking=null; // Whose list of opponents is open.
function pickOpponent(id){
  picking=id;const box=$('picker');box.innerHTML=Fights.picker(save,id,fights.week);wireMatches(box);
  // Every button but a name closes the list, after doing what it says.
  box.querySelectorAll('button:not([data-profile])').forEach(b=>{const act=b.onclick;b.onclick=e=>{box.close();act?.(e);};});
  box.showModal();
}
$('picker').onclick=e=>{if(e.target===$('picker'))$('picker').close();};
// Goes to the first week in which this fighter has somebody to meet.
function findMatch(id){
  const week=Fights.firstWeek(save,id);visit('calendarView');
  if(!week)return notice(f(id).name+' has no match to enter in the next '+C.RULES.horizon+' weeks.');
  notice();fights.week=week;renderCalendar();pickOpponent(id);
}
function renderEvents(){const box=$('events');box.innerHTML=Events.page(save);wireMatches(box);}
/* ---- The map ---- */
const land=R.map($('land'),()=>H.time(save),places=>document.querySelectorAll('#mapSigns .sign').forEach(b=>{const [x,y]=places[b.dataset.region];b.style.left=x*100+'%';b.style.top='calc('+y*100+'% + 16px)';}));
function renderMap(){
  const box=$('mapPanel');$('mapSigns').innerHTML=R.signs(save,mapView);box.innerHTML=R.page(save,mapView);land.draw();
  const set=(change,focus)=>{Object.assign(mapView,change);renderMap();const x=focus&&$('mapView').querySelector(focus);x?.focus({preventScroll:true});return x;};
  document.querySelectorAll('#mapSigns .sign').forEach(b=>b.onclick=()=>set({region:mapView.region===b.dataset.region?null:b.dataset.region,open:null},'#mapSigns [data-region="'+b.dataset.region+'"]'));
  const on=wireMatches(box);
  on('[data-region]',()=>{set({region:null,open:null});$('mapView').scrollIntoView();});
  on('[data-event]',b=>{const id=b.dataset.event,top=b.getBoundingClientRect().top,x=set({open:mapView.open===id?null:id},'[data-event="'+id+'"]');if(x)window.scrollBy(0,x.getBoundingClientRect().top-top);});
  box.querySelectorAll('[data-map]').forEach(x=>x.onchange=()=>set({[x.dataset.map]:x.value,open:null},'[data-map='+x.dataset.map+']'));
}
function renderProfile(){
  const a=f(selected),own=C.inSchool(save,selected);
  const group=(label,list)=>list.length?'<optgroup label="'+label+'">'+list.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</optgroup>':'';
  $('profileSelect').innerHTML=group('School',C.roster(save))+group('Former members',Object.values(save.fighters).filter(x=>x.id!==a.id&&(C.formerMember(save,x.id)||x.moves.some(m=>m.type==='retired'&&m.schoolId===save.school.id))))+(own?'':group('Viewing',[a]));
  $('profileSelect').value=selected;
  $('profile').innerHTML=Page.voice(save,a)+Page.overview(save,a,own&&Ring.reached(a)<Ring.LEVELS.length-1?R.next(save,a):'')+Page.path(save,a)+Page.growth(save,a)+Page.spirit(save,a)+Page.vow(save,a)+KeepView.shelf(save,a)+SupperView.ties(save,a);KeepView.wire($('profile'),save,a);
  $('profile').querySelectorAll('[data-call-out]').forEach(b=>b.onclick=()=>action(()=>{const m=C.callOut(save,a.id);return a.name+' will meet '+f(m.opponentId).name+' in week '+m.week+'.';}));
  $('profile').querySelectorAll('[data-set-free]').forEach(b=>b.onclick=()=>{action(()=>C.setFree(save,a.id));if(C.dilemma(save)){const said=$('notice').textContent;show('homeView');notice(said);$('weekStrip').querySelector('[data-week]')?.click();}});
  renderMembership(a,own);
  $('career').innerHTML=Page.career(save,a);Page.wire($('career'));wireFolds($('career'));
  $('career').querySelectorAll('[data-meetings]').forEach(b=>b.onclick=()=>showMeetings(a,f(b.dataset.meetings)));
  for(const box of [$('profile'),$('career')])box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>openProfile(b.dataset.profile));
}
function renderMembership(a,own){
  const box=$('membership');box.hidden=a.status!=='active';if(box.hidden)return;
  // Folded to one line unless there is something to decide, or the player opened it for this fighter.
  const open=releasing||!a.schoolId||own&&a.retireWeek===null&&M.inTalks(save,a)||box.dataset.fighter===a.id&&!!box.querySelector('details')?.open;
  let html=own?S.moralePanel(save,a):'';
  html+=S.contract(save,a,bargain);
  if(own){
    const error=C.releaseError(save,a.id),pending=save.bookings.some(b=>b.status==='booked'&&b.fighterId===a.id);
    html+=releasing
      ?'<p>Release '+esc(a.name)+'? '+S.parting(save,a)+' They will be for hire, any school can sign them, and they keep their record and development.'+(Vow.open(a)?.kind==='home'?' <strong class="loss">They have sworn never to leave your school.</strong> The others lose '+-Vow.RULES.left+' morale and supporters '+-Vow.RULES.leftFans+'.':'')+SupperView.warning(save,a)+(pending?' Matches booked with them will be cancelled.':'')+'</p><div class="booking-actions"><button id="confirmRelease" class="primary">Release '+esc(a.name)+'</button><button id="keepFighter">Keep</button></div>'
      :'<button id="askRelease" '+(error?'disabled':'')+'>Release from school</button>'+(error?'<p class="muted">'+esc(error)+'</p>':'');
  }
  box.dataset.fighter=a.id;box.innerHTML='<details class="deal"'+(open?' open':'')+'><summary><strong>'+(own?'Contract and morale':'Contract')+'</strong><small>'+S.contractLine(save,a)+'</small>'+(own?S.morale(a):'')+'</summary>'+html+'</details>';
  const on=(id,fn)=>{if($(id))$(id).onclick=fn;};
  on('askRelease',()=>{releasing=true;renderProfile();$('confirmRelease').focus();});
  on('keepFighter',()=>{releasing=false;renderProfile();$('askRelease').focus();});
  on('confirmRelease',()=>{releasing=false;action(()=>C.release(save,a.id));});
  box.querySelectorAll('[data-sign]').forEach(b=>b.onclick=()=>signOn(a.id,Number(b.dataset.sign),bargain));
  box.querySelectorAll('[data-bargain]').forEach(x=>x.onchange=()=>{const key=x.dataset.bargain;bargain={...bargain,[key]:x.checked};renderProfile();box.querySelector('[data-bargain='+key+']')?.focus({preventScroll:true});});
  box.querySelectorAll('[data-scout]').forEach(b=>b.onclick=()=>scout(a.id));
}
/* ---- The main menu ----
   Four screens stand beside the arena: the menu, the start of a career, the career itself, and the search for an opponent. */
const SCREENS=['menu','start','hall','search','card','arena'];
let menu=null,loadPage=false; // The drawn menu, and whether Load career is open in it.
function screen(name){
  for(const id of SCREENS)$(id).hidden=id!==name;
  if(name!=='hall'){document.body.classList.remove('at-home','on-fighter','on-upgrades');scene.run(false);}
  if(name!=='menu'){menu=null;loadPage=false;$('menu').replaceChildren();}
  window.scrollTo(0,0);
}
// Whether the player is in their career, rather than in front of it.
const inCareer=()=>!!save&&['hall','arena','card'].some(id=>!$(id).hidden);
function openMenu(focus){
  asked=null;deskError='';loadPage=false;screen('menu');
  menu=MenuView.mount($('menu'),{career:save&&{name:save.school.name,line:careerLine(save)},warning:canSave?'':storageWarning,on:{resume,fresh:()=>openStart(true),load:openLoad,settings:openSettings}});
  if(focus)$('menu').querySelector('[data-menu='+focus+']')?.focus();
}
function resume(){
  enter(save);if(save.legacyImported)notice('Prototype progress imported. Older exhibition details may be incomplete.');
}
function menuPage(html,from){menu=null;$('menu').innerHTML=html;$('menu').querySelector('[data-menu-back]').onclick=()=>openMenu(from);}
function openSettings(){
  menuPage(MenuView.settings({speed:['Match speed',SPEEDS.map(n=>[n,n+'×']),viewing.speed],corner:['Stop at corner breaks',Object.entries(Card.CORNERS),viewing.corner],feed:['Commentary',Object.entries(FEEDS).map(([k,[name]])=>[k,name]),viewing.feed]}),'settings');
  $('menu').querySelectorAll('[data-setting]').forEach(b=>b.onclick=()=>{
    const {setting,value}=b.dataset;setViewing({[setting]:setting==='speed'?Number(value):value});openSettings();$('menu').querySelector('[data-setting='+setting+'][aria-pressed=true]').focus();
  });
}
async function openLoad(){
  loadPage=true;let shelf=[],copies=[],trouble='';
  try{shelf=await Shelf.list();}catch{trouble='This browser does not let the game keep more than one career.';}
  try{copies=await Backup.list();}catch{}
  if(!loadPage)return;
  const leaves=broken!==null?'It takes the place of the career that cannot be read. Save that one as a file first if you want to keep it.':save?'The career you are playing is put aside, so you can return to it.':'';
  menuPage(MenuView.page('Load career',CareersView.load({shelf,busy:shelf.length?save?.school.name:'',broken:broken!==null,trouble,ask:asked,copies,error:deskError,leaves})),'load');
  const box=$('menu');
  box.querySelectorAll('[data-broken-file]').forEach(b=>b.onclick=()=>Backup.give('bronze-banner-unreadable-career.json',broken));
  box.querySelectorAll('[data-continue]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await fromShelf(Number(b.dataset.continue));}catch{deskError='That career could not be opened. Nothing was changed.';openLoad();}});
  wireRestore(box,openLoad);
}
/* ---- Careers: starting one, and putting one aside for another ---- */
// Opens a career on the screen as if the game had just been loaded.
function enter(s){
  starting?.stop();starting=null;asked=null;deskError='';deleting=null;
  s.uid??=newUid();s.build=BUILD;s.backup??={from:s.week,file:null};
  save=s;selected=(C.roster(save)[0]||Object.values(save.fighters)[0]).id;
  mapView=R.start(save);fights=Fights.start();worldView=V.start();ranksView=Ranks.start();marketView=Scouts.start();training=T.start();tourView={open:null,key:null,round:null};titleView={open:null};cupView=Cup.start();
  court=Stones.start();ceremony={picking:null,fresh:false};home={place:null,open:false};cameFrom='rosterView';releasing=false;bargain={};warnedSkip=false;newYear=null;match=null;view=s.feast||s.fair?'feastView':'homeView';$('signs').dataset.levels='';
  $('start').replaceChildren();$('careers').replaceChildren();screen('hall');renderHall();persist();notice();window.scrollTo(0,0);
  const left=C.begunFight(save);if(left)startMatch(left.id,false);
}
const newUid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const weekLine=week=>'Year '+P.yearOf(week)+', week '+P.weekOfYear(week);
const careerLine=s=>weekLine(s.week)+' · '+s.school.region+' · Reputation '+Math.round(s.school.reputation);
const putAside=swap=>Shelf.put(save.school.name,careerLine(save),C.pack(save),swap);
/* A copy in the background: before the first week, after every Next week, and before a new version of the game
   touches a career. */
let lasting=false;
function keepCopy(s,kind,text){
  const info={uid:s.uid,kind,week:s.week,name:s.school.name,line:weekLine(s.week)};
  // Asks the browser not to clear the game when it runs short of room.
  if(!lasting){lasting=true;navigator.storage?.persist?.().catch(()=>{});}
  return Backup.keep(info,text).catch(()=>{});
}
const keepWeek=s=>setTimeout(()=>keepCopy(s,P.weekOfYear(s.week)===1?'year':'week',C.pack(s)));
// Reads a stored career. If another version of the game wrote it, it is kept as it was.
function opened(text){
  const s=C.open(text);s.uid??=newUid();
  if(s.build!==BUILD)keepCopy(s,'update',text);
  return s;
}
// Puts the career on screen aside and opens another. If anything fails, everything stays as it was.
async function switchTo(other,swap=false){
  let kept=null;
  if(save)try{kept=await putAside(swap);}catch(err){throw Error('Your current career could not be put aside, so nothing was changed. '+(err?.message||''));}
  // Opening another career is the player's word that the one that cannot be read may go.
  if(broken!==null)canSave=true;
  try{if(canSave)await store(other);}catch{
    if(broken!==null)canSave=false;
    if(kept!==null)await Shelf.remove(kept);
    throw Error('This browser has no room to store that career, so nothing was changed.');
  }
  broken=null;if(canSave)storageWarning='';
  enter(other);
}
let starting=null,broken=null;
// fromMenu says where the way back leads: to the menu, or to the career that is being played.
function openStart(fromMenu=false){
  screen('start');
  starting=StartView.mount($('start'),{warning:canSave?'':storageWarning,cancel:fromMenu?'Main menu':undefined,onCancel:fromMenu?()=>{starting=null;$('start').replaceChildren();openMenu('fresh');}:save&&(()=>enter(save)),onBegin:async made=>{
    if(save&&canSave){
      try{await putAside();}catch(err){throw Error('Your current career could not be put aside, so nothing was changed. '+(err?.message||''));}
    }
    LessonView.begin(made);enter(made);keepWeek(made);
  }});
  if(!save)renderRestore(broken!==null);
}
/* The Careers page, and the same way to restore a career on the start screen. asked: the restored career waiting
   for a yes, {text, name, line, saved, file}. */
let deleting=null,asked=null,deskError='',drawing=0;
async function renderCareers(){
  const mine=++drawing;let shelf=[],copies=[],trouble='';
  try{shelf=await Shelf.list();}catch{trouble='This browser does not let the game keep more than one career.';}
  try{copies=(await Backup.list()).filter(x=>x.uid===save.uid);}catch{}
  if(mine!==drawing)return;
  const box=$('careers'),filed=save.backup.file;
  box.innerHTML=CareersView.render({name:save.school.name,line:careerLine(save),filed:filed&&weekLine(filed),shelf,most:Shelf.MOST,canStart:canSave,deleting,trouble,ask:asked,copies,error:deskError,leaves:'The career you are playing is put aside, so you can return to it.'});
  if($('newCareer'))$('newCareer').onclick=()=>openStart();$('careers').querySelector('[data-to-menu]').onclick=()=>openMenu('resume');
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(Number(Object.values(b.dataset)[0])));
  on('[data-save-file]',async()=>{
    const s=save;if(!await giveFile(s,C.pack(s)))return;
    s.backup={from:s.week,file:s.week};if(s===save){persist();notice('Backup file made. Keep it somewhere safe.');renderCareers();}
  });
  on('[data-shelf-file]',async id=>{
    try{const text=await Shelf.read(id);if(await giveFile(JSON.parse(text),text))notice('Backup file made. Keep it somewhere safe.');}
    catch{notice('That career could not be saved as a file.');}
  });
  on('[data-keep-career]',()=>{deleting=null;renderCareers();});
  on('[data-delete]',async id=>{
    if(deleting!==id){deleting=id;return renderCareers();}
    deleting=null;let uid=null;try{uid=JSON.parse(await Shelf.read(id)).uid;}catch{}
    await Shelf.remove(id);if(uid&&uid!==save.uid)await Backup.forget(uid).catch(()=>{});
    renderCareers();
  });
  on('[data-continue]',async id=>{
    try{await fromShelf(id);}catch{notice('That career could not be opened. This one is unchanged.');renderCareers();}
  });
  wireRestore(box,renderCareers);
}
// Opens a career that was put aside. It leaves the shelf only when both are safely stored.
async function fromShelf(id){
  const text=await Shelf.read(id);if(!text)throw Error('Missing career.');
  await switchTo(opened(text),true);await Shelf.remove(id);
}
const giveFile=(s,text)=>Backup.give(Backup.fileName(s.school.name,P.yearOf(s.week),P.weekOfYear(s.week)),Backup.wrap(s.school.name,text));
async function renderRestore(open=true){
  let copies=[];if(open)try{copies=await Backup.list();}catch{}
  const box=$('startRestore');if(save||!box)return;
  box.hidden=false;box.innerHTML=CareersView.start({open,broken:broken!==null,ask:asked,copies,error:deskError,leaves:broken!==null?'It takes the place of the career that cannot be read. Save that one as a file first if you want to keep it.':''});
  box.querySelectorAll('[data-show-restore]').forEach(b=>b.onclick=()=>renderRestore());
  box.querySelectorAll('[data-broken-file]').forEach(b=>b.onclick=()=>Backup.give('bronze-banner-unreadable-career.json',broken));
  wireRestore(box,renderRestore);
}
function wireRestore(box,redraw){
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b)),input=box.querySelector('[data-file-input]');if(!input)return;
  // Looks at a career before asking, so a damaged one is never opened.
  const look=async(get,file)=>{
    asked=null;deskError='';
    try{
      const {text,saved}=await get();let s;
      try{s=C.open(text);}catch(err){throw /newer version/.test(err.message)?err:Error('This career is damaged and cannot be opened.');}
      asked={text,file,saved,name:s.school.name,line:careerLine(s)};
    }catch(err){deskError=err?.message||'That career could not be read.';}
    await redraw();
    const at=box.querySelector('.career-ask,[role=alert]');at?.scrollIntoView({block:'center'});at?.focus({preventScroll:true});
  };
  on('[data-choose-file]',()=>input.click());
  input.onchange=()=>{const file=input.files[0];if(file)look(async()=>Backup.unwrap(await file.text()),true);};
  on('[data-copy]',b=>look(async()=>{
    const about=(await Backup.list()).find(x=>x.key===b.dataset.copy),text=about&&await Backup.read(about.key);
    if(!text)throw Error('That copy is no longer there.');return {text,saved:about.saved};
  },false));
  on('[data-not-now]',()=>{asked=null;redraw();});
  on('[data-open-career]',async b=>{
    b.disabled=true;
    try{
      // A career of its own from here on, with its own copies, even if it began as part of another.
      const s=C.open(asked.text);s.uid=newUid();if(asked.file)s.backup={from:s.week,file:s.week};
      await switchTo(s);notice('Welcome back to '+s.school.name+'.');
    }catch(err){deskError=err.message;asked=null;redraw();}
  });
}
/* ---- Training ---- */
function openTraining(id){
  if(id){leaveFor();selected=id;releasing=false;bargain={};renderProfile();}
  Object.assign(training,{fighter:id,node:null});renderTraining();show('trainingView');window.scrollTo(0,0);
}
function renderTraining(){
  const list=C.roster(save).map(x=>f(x.id)),box=$('trainingView');
  if(!list.some(x=>x.id===training.fighter))training.fighter=null;
  box.innerHTML=T.render(list,{...training,sign:key=>C.toSignature(f(training.fighter),key)});
  // Redraw after a change of view, keeping keyboard focus on the control that was used.
  const set=(change,focus)=>{Object.assign(training,change);renderTraining();box.querySelector(focus)?.focus({preventScroll:true});};
  const on=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b));
  // The details panel sits over the bottom of the map, so keep the tapped node above it.
  const reveal=()=>{const node=box.querySelector('.up-board [aria-pressed=true]'),panel=box.querySelector('.up-panel');if(node&&panel&&innerWidth<900){const hidden=node.getBoundingClientRect().bottom+12-panel.getBoundingClientRect().top;if(hidden>0)window.scrollBy(0,hidden);}};
  const act=(fn,focus)=>{action(fn);box.querySelector(focus)?.focus({preventScroll:true});};
  on('[data-open]',b=>{notice();openTraining(b.dataset.open||null);});
  on('[data-node]',b=>{const node=b.dataset.node||null;if(!node)training.branch=box.querySelector('[data-branch][aria-pressed=true]').dataset.branch;set({node},'[data-node="'+node+'"]');reveal();});
  on('[data-branch]',b=>set({branch:b.dataset.branch,node:null},'[data-branch='+b.dataset.branch+']'));
  on('[data-train]',b=>act(()=>{let text='';for(let i=Number(b.dataset.times)||1;i;i--)text=C.train(save,training.fighter,...b.dataset.train.split(':'))||text;return text;},'[data-train="'+b.dataset.train+'"]'+(b.dataset.times?'[data-times]':'')));
  box.querySelectorAll('[data-sign]').forEach(x=>x.onsubmit=e=>{e.preventDefault();act(()=>C.nameMove(save,training.fighter,x.dataset.sign,x.querySelector('input').value),'[data-node][aria-pressed=true]');});
  on('[data-goal]',b=>act(()=>C.setGoal(save,training.fighter,b.dataset.goal||null),'[data-goal]'));
  on('[data-train-goal]',b=>act(()=>C.trainGoal(save,b.dataset.trainGoal),'[data-train-goal="'+b.dataset.trainGoal+'"]'));
  on('[data-train-all]',()=>act(()=>C.trainAll(save),'[data-train-all]'));
  box.querySelectorAll('[data-auto]').forEach(x=>x.onchange=()=>act(()=>C.setAuto(save,training.fighter,x.checked),'[data-auto]'));
}
// What the crowd shouts as they walk in, one voice for each; see renown.js.
function cries(){
  const box=$('arenaScene'),turn=save.week;box.querySelectorAll('.cry').forEach(x=>x.remove());
  match.sides.forEach((x,i)=>{const k=C.renown(save,save.fighters[x.fighter.id]),p=document.createElement('p');p.className='cry '+k.tone+(i?' theirs':'');p.textContent=k.shouts[turn%k.shouts.length];p.setAttribute('aria-hidden','true');box.append(p);});
}
// The two fighters in the arena: at dusk while they fight, at night once the week's matches are done.
const arenaView=ArenaView.create($('arenaScene'));
const METERS=['condition','stamina','momentum'];
// shown is what the viewer has seen so far; it catches up with the match card by card.
function renderMeters(){
  shown=gauges(match);
  $('fighters').innerHTML=match.sides.map(s=>'<div class="combatant">'+top(s.fighter,'',true)+METERS.map(k=>'<div class="bar"><div class="meter-label"><span>'+Info.term(k)+'</span><strong data-value="'+k+'"></strong></div><div class="meter '+k+'" role="progressbar" aria-label="'+esc(s.fighter.name)+' '+k+'" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>').join('')+'</div>').join('');
  updateMeters();
}
// Changes numbers in place, so the bars can move.
function updateMeters(){
  $('fighters').querySelectorAll('.combatant').forEach((box,i)=>METERS.forEach(k=>{
    const v=Math.round(shown[i][k]),bar=box.querySelector('.meter.'+k);
    box.querySelector('[data-value='+k+']').textContent=v;bar.setAttribute('aria-valuenow',v);bar.firstElementChild.style.width=v+'%';
  }));
}
// How far apart they stand decides which attacks are of use, so it is always on the screen.
const APART=['FAR APART','MIDDLE DISTANCE','CLOSE'];
function showClock(left,round=match.round,dist=0){$('turnCount').textContent='ROUND '+round+' OF '+E.RULES.rounds+' · '+(left?E.clock(left)+' LEFT':round<E.RULES.rounds?'BREAK':'TIME')+(left?' · '+APART[dist]:'');}

/* ---- Live playback ----
   One exchange becomes a few cards, shown one at a time. An ordinary card stays as long as it takes to read. Before a
   big blow everything holds its breath, the blow lands slowly, and then there is time to take it in. A higher speed
   hurries the big ones much less; what it does to the small ones is in QUICK. */
const HOLD={plain:1000,guard:1300,edge:1300,story:1600,score:1300,hurt:1900,big:2600,down:3400,bell:1600,end:2200,finish:3200};
const READ={score:[450,13],edge:[600,13],story:[700,13],guard:[400,11],plain:[400,10]}; // Milliseconds, and more for each letter, up to HOLD.
const LULL={big:450,down:650,finish:650},SLOWLY=.55; // The breath before a blow, and how fast the drawing then moves.
const stay=line=>{const kind=FeedView.tier(line),r=READ[kind];return Math.max(r?Math.min(HOLD[kind],r[0]+r[1]*(line.text.length+(line.detail||'').length/2)):HOLD[kind],line.star||line.sign?1300:0);};
const weighty=line=>FeedView.tier(line)==='hurt'||FeedView.tier(line) in LULL;
const FEEDS={highlights:['Highlights',['hurt','big','down','bell','end','finish']],play:['Play by play',['guard','score','hurt','big','down','edge','story','bell','end','finish']],all:['All actions',Object.keys(HOLD)]};
const SPEEDS=[1,1.5,2,4],VIEW_KEY='bronze-banner-viewing',OLD_VIEW_KEY='bronze-banner-match-view';
/* Playback choices belong to the viewer, not to a career. Under the old key, Highlights was where everybody began, so
   it is not taken for a choice. */
function loadViewing(){
  let v=null;try{v=JSON.parse(localStorage.getItem(VIEW_KEY));if(!v){v=JSON.parse(localStorage.getItem(OLD_VIEW_KEY));if(v?.feed==='highlights')v.feed='play';}}catch{}
  return {speed:SPEEDS.includes(v?.speed)?v.speed:1,feed:Object.hasOwn(FEEDS,v?.feed||'')?v.feed:'play',corner:Object.hasOwn(Card.CORNERS,v?.corner||'')?v.corner:'matters'};
}
function setViewing(change){
  Object.assign(viewing,change);try{localStorage.setItem(VIEW_KEY,JSON.stringify(viewing));}catch{}
  showViewing();
}
function showViewing(){
  $('speed').textContent='Speed: '+viewing.speed+'×';$('feed').dataset.feed=viewing.feed;$('feed').dataset.speed=viewing.speed;countHidden();
}
// Says what the feed shows, and how many lines that leaves out so far.
function countHidden(){
  const hidden=[...$('feed').children].filter(p=>p.dataset.quiet?.split(' ').includes(viewing.feed)||viewing.feed==='play'&&p.dataset.gone?.split(' ').includes(String(viewing.speed))).length;
  $('feedMode').textContent=FEEDS[viewing.feed][0]+(hidden?' (+'+hidden+')':'')+' ▾';
}
// The feed follows the newest line, unless the viewer has scrolled up to read.
let following=true;
function toNewest(){$('feed').scrollTop=$('feed').scrollHeight;following=true;$('feedNewest').hidden=true;}
const viewing=loadViewing();
// A signature, or a mastered move that did something special, is always worth showing.
const visible=(line,feed=viewing.feed)=>FEEDS[feed][1].includes(FeedView.tier(line))||!!line.sign||!!line.star&&line.tone==='edge';
/* Play by play tells every exchange, also those that end on a shield. From 2× on it leaves out small ones, so that the rest stays readable. pace is how fast that rest
   goes, set so that a match takes about as long as it would with everything hurried; mastered moves always stay. The other two feeds show what
   they always do, only faster: Highlights has little to leave out, and All actions means all. */
const QUICK={1.5:{pace:1.5,gone:[]},2:{pace:1.7,gone:['guard']},4:{pace:2.2,gone:['guard','score','edge','story']}};
const gone=(line,speed=viewing.speed)=>!line.star&&!line.sign&&!!QUICK[speed]?.gone.includes(FeedView.tier(line));
const watched=line=>visible(line)&&!(viewing.feed==='play'&&gone(line)),pace=()=>viewing.feed==='play'&&QUICK[viewing.speed]?.pace||viewing.speed;
function feedLine(line,stamp=''){
  const {text,detail,star,sign}=line,p=document.createElement('p');p.className='say '+FeedView.tier(line);
  p.dataset.quiet=Object.keys(FEEDS).filter(k=>!visible(line,k)).join(' ');
  p.dataset.gone=SPEEDS.filter(n=>gone(line,n)).join(' ');
  if(stamp){const time=document.createElement('span');time.className='stamp';time.textContent=stamp;p.append(time,' ');}
  if(star||sign){const b=document.createElement('b');b.className=sign?'sig':'star';b.textContent=sign||'★ Mastered '+star;p.append(b,' ');}
  tellApart(p,text);
  if(detail){const small=document.createElement('small');small.textContent=detail;p.append(' ',small);}
  return p;
}
// The player's fighter is named in their colour, in the commentary too.
function tellApart(p,text){
  const [a,b]=match?match.sides.map(s=>s.fighter.name):['',''],[x,y]=[a,b].map(n=>n.split(' ')[0]),name=x===y?a:text.includes(a)?a:x;
  if(!name)return p.append(text);
  text.split(name).forEach((part,i)=>{if(i){const s=document.createElement('span');s.className='yours';s.textContent=name;p.append(s);}p.append(part);});
}
// Runs the next exchange and lines up its cards.
function nextExchange(){queue=exchange(match,narrator);}
function exchange(match,narrator){
  const e=E.step(match),stamp='R'+e.round+' '+E.clock(e.left);
  const lines=narrator.narrate(e);
  return lines.map((line,i)=>({line,stamp:line.tone==='bell'?'':stamp,left:e.left,round:e.round,dist:line.dist??e.dist,meters:i===lines.length-1?e.meters:null}));
}
function showCard({line,stamp,left,round,meters,dist},quiet){
  const box=feedLine(line,stamp);$('feed').append(box);
  if(quiet)return;
  countHidden();if(following)toNewest();
  if(watched(line))FeedView.arrive(box,FeedView.tier(line),$('arena'));
  showClock(left,round,dist);
  if(line.loss){
    shown[line.loss.fighter].condition=Math.max(0,shown[line.loss.fighter].condition-line.loss.amount);
    if(['hurt','down'].includes(line.tone)){
      const box=$('fighters').children[line.loss.fighter];box.classList.remove('struck');void box.offsetWidth;box.classList.add('struck');
    }
  }
  if(meters)shown=meters.map(m=>({...m}));
  // Cards the viewer has switched off are too short to act out.
  arenaView.play(watched(line)?line.act:null,watched(line)?line.loss:null,FeedView.tier(line) in LULL?SLOWLY*Math.sqrt(pace()):pace(),shown,dist);
  updateMeters();
}
function tick(){
  if(!match||paused||inCorner)return;
  if(!queue.length){
    if(match.done)return finishMatch();
    if(match.rounds.length===match.round&&restedRound<match.round){
      // Only somebody in the corner is asked, not whoever was called in to see the end.
      const stop=C.wasThere(save,booking())?viewing.corner:'never',call=stop==='never'?null:PlanView.calls(match,Card.big(booking()));
      if(call||stop==='always')return cornerBreak(call);
      restedRound=match.round;C.fightRound(booking(),match.round+1);persist();
    }
    nextExchange();
  }
  const next=queue[0],lull=visible(next.line)&&LULL[FeedView.tier(next.line)];
  if(lull&&!hushed){hushed=heavy=true;$('arenaScene').classList.add('hush');hold=lull;return schedule();}
  hushed=false;$('arenaScene').classList.remove('hush');queue.shift();showCard(next);
  // Cards the viewer has switched off take almost no time.
  heavy=weighty(next.line);hold=watched(next.line)?stay(next.line):60;schedule();
}
let hushed=false,heavy=false; // Whether a blow is about to land, and whether what is on now deserves its time at any speed.
function schedule(){clearTimeout(timer);if(!paused&&!inCorner)timer=setTimeout(tick,hold/(heavy?Math.sqrt(pace()):pace()));}
function closeCorner(){inCorner=false;$('corner').hidden=true;$('feedPanel').hidden=false;$('arena').classList.add('live');toNewest();$('pause').disabled=$('speed').disabled=false;}
function openCorner(options){
  inCorner=true;clearTimeout(timer);$('pause').disabled=$('speed').disabled=true;
  const fighter=match.sides[0].fighter;
  // The plan of last time first, then those the player kept.
  const kept=()=>[...(options.last?[{name:'Last time',plan:options.last}]:[]),...C.keptPlans(save).filter(p=>!options.last||!PlanView.same(p,options.last)).map(plan=>({plan}))];
  PlanView.mount($('corner'),{fighter,plan:match.sides[0].plan,...options,kept:kept(),onKeep:p=>{C.keepPlan(save,p);persist();return kept();},onForget:p=>{C.forgetPlan(save,p);persist();return kept();},onGo:plan=>{
    E.setPlan(match,0,plan);if(match.turn){C.fightRound(booking(),match.round+1,plan);}else{C.travel(save,booking());C.setBattlePlan(save,fighter.id,plan);begin(plan);}persist();closeCorner();options.then();
  }});
  $('arena').classList.remove('live');$('corner').hidden=false;$('corner').focus({preventScroll:true});
}
// Who has been standing in for whom in the training yard before a big match, or ''.
function prepared(at,a,b){
  const line=(x,who,foe)=>x&&x[1]>=.25?'<li>'+esc(who.name)+' has trained with '+esc(x[0].name)+', who fights '+Scouting.likeness(x[1])+' '+esc(foe.name.split(' ')[0])+'.</li>':'',{mine,theirs}=C.helpers(save,at),lines=line(mine,a,b)+line(theirs,b,a);
  return lines?'<h4>In the training yard</h4><ul>'+lines+'</ul>':'';
}
function beforeMatch(){
  $('feedPanel').hidden=true;$('fighters').classList.add('waiting'); // The bars are all full, so they wait for the fight.
  const [a,b]=match.sides.map(s=>s.fighter),then=()=>{found=false;$('fighters').classList.remove('waiting');showFight();arenaView.run(true);schedule();};
  const b0=booking(),stakes=found?Fights.found(save,b0):'';
  openCorner({title:found?'A fair match':'Plan the match',go:'Enter the arena',back:found?'Do not fight':card?'Back':fromCup()?'Back to the tie':fromTour()?'Back to the tournament':'Back to matches',onBack:()=>{closeCorner();if(found){C.cancel(save,bookingId);found=false;persist();}if(card)return nextOnCard();leaveArena();},then,
    lines:stakes+grudgeLine(a.id,b.id,...[C.grudge,C.crowdHeat].map(fn=>fn(save,b0)))+(a.start?'<p class="unmet">'+esc(a.name)+' has not fully recovered, and starts with '+a.start.condition+' condition and '+a.start.stamina+' stamina.</p>':'')+'<p><button type="button" class="link" data-peek="'+esc(b.id)+'">'+esc(b.name)+'</button> '+Page.nick(b)+' · '+Info.role(b)+' · Age '+b.age+' · '+record(b.id)+'<br><b>'+E.overall(b)+' overall</b> · '+Ring.LEVELS[Ring.reached(b)].name+'</p><p>'+traits(b)+'</p>'+Scouting.report(save,f(b.id),f(a.id),b0)+prepared(b0,a,b)+Info.editor(host()),last:E.hasPlan(E.cleanPlan(a.battlePlan))?a.battlePlan:null});
}
function cornerBreak(call){
  if(!match||match.done||paused)return;
  restedRound=match.round;
  const [a,b]=match.sides,line=s=>'<li><strong data-name="'+esc(s.fighter.id)+'">'+esc(s.fighter.name)+'</strong>: '+PlanView.shape(s)+'. <span class="muted">Condition '+s.condition+', stamina '+Math.round(s.stamina)+' +'+E.breakGain(s)+' in the break</span></li>';
  openCorner({title:'Corner break after round '+match.round,go:'Start round '+(match.round+1),then:()=>{showFight();schedule();},lines:(call?'<p class="call">'+esc(call.text)+'</p>':'')+'<ul>'+line(a)+line(b)+Scouting.corner(match).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+Info.editor(host(),PlanView.mood(match))});
  $('corner').scrollIntoView();
}
// On a phone, start at the arena: the fighters, their bars and the newest line fit on one screen.
function showFight(){if(innerWidth<=540)$('arenaScene').scrollIntoView();else window.scrollTo(0,0);}
// The editor of the match being fought.
const booking=()=>save.bookings.find(b=>b.id===bookingId);
const host=()=>Ring.editor(booking());
// A tournament match leads back to its bracket, a Cup match to its tie, any other to the schedule.
const fromTour=()=>!!booking()?.tour,fromCup=()=>!!booking()?.cup;
function leaveArena(){
  if(fromTour())Object.assign(tourView,{key:booking().tour,round:null});
  match=null;arenaView.run(false);
  screen('hall');view=fromCup()?'cupView':fromTour()?'toursView':'calendarView';renderHall();window.scrollTo(0,0);
}
// fair: Fight Now found it, so whoever turns back did not mean to book it.
// at once: with the plan already given, as on the fight card.
function startMatch(id,instant,fair=false,atOnce=false){
  if(match&&!match.done)return;
  try{match=begun(save.bookings.find(b=>b.id===id));}catch(err){delete save.bookings.find(b=>b.id===id)?.fight;notice(err.message);return;}
  // Every match begins with the fighter's own judgement. The plan of last time is only offered.
  bookingId=id;found=fair;const at=booking();if(at.fight)return goOn(at);
  enterArena((at.qualifier?'Qualifying match · ':'')+(at.cup||at.tour?Ring.where(at,at.cup?Cup.label(at):Tour.label(at)):Ring.where(at)));
  if(instant)skip();else if(atOnce){C.travel(save,booking());begin(match.sides[0].plan);persist();watchOn();}else beforeMatch();
}
// The match is on. From here every blow follows from the seed, so loading the page again does not undo it.
function begin(plan){match.rng=E.seeded(C.beginFight(save,bookingId,plan).seed);}
// Back to a match that was left halfway, at the start of the round it was in.
function goOn(b){
  const tape=[],round=b.fight.round;delete b.fight.word;
  enterArena(Ring.where(b));E.catchUp(match,b.fight,m=>tape.push(...exchange(m,narrator)));
  for(const c of tape)showCard(c,true);
  $('feed').append(feedLine({text:'You left during this match. It goes on from '+(round>1?'the start of round '+round:'the first blow')+'.',tone:'bell'}));
  restedRound=match.rounds.length;shown=gauges(match);updateMeters();if(tape.length)showClock(tape.at(-1).left);
  persist();watchOn();
}
/* Before a match that could cost something bigger, ask. then() goes on. Whoever has said yes is not asked again about
   the same match week for the same reasons, and nobody is while the tutorial leads the way to a first match. */
const agreed=new WeakMap();
function askFirst(id,week,then){
  const who=save.fighters[id],html=Fights.risk(save,id,week),reasons=week+C.atStake(save,id,week).map(x=>x.kind+x.key+x.week).join();
  if(!html||save.lesson?.step||agreed.get(who)===reasons)return then();
  const box=$('risk');box.innerHTML=html;box.onclick=e=>{if(e.target===box)box.close();};
  box.querySelector('[data-risk=no]').onclick=()=>box.close();
  box.querySelector('[data-risk=yes]').onclick=()=>{box.close();agreed.set(who,reasons);then();};
  box.showModal();
}
// Starts a booked match. The big ones are what the others are asked about.
function goFight(id,instant){
  const b=save.bookings.find(b=>b.id===id),go=()=>startMatch(id,instant);
  if(b&&!instant&&!C.canGo(save,b)){visit('calendarView');return notice('You have been at two matches this week. A messenger can bring word of this one.');}
  if(!b||b.title||b.tour||b.cup||b.qualifier)go();else askFirst(b.fighterId,b.week,go);
}
const fightNow=id=>askFirst(id,save.week,()=>C.tripsLeft(save)?seekFight(id):addFair(id));
// Without time to be there, the match waits with the others of the week.
function addFair(id){
  visit('calendarView');let x=null;
  action(()=>{try{x=C.bookFairest(save,id);}catch(err){wary([id]);throw err;}return f(x.fighterId).name+' will fight '+f(x.opponentId).name+'.';});
  if(x)showDraw([x]);else renderCalendar();
}
// Remembers whom the scouts found only bad matchups for, so that the list of this week says so.
function wary(ids){const {week:at,ids:known}=fights.wary;fights.wary={week:save.week,ids:[...(at===save.week?known:[]),...ids.filter(id=>C.onlyBad(save,id))]};}
// The rivals who flip by while an opponent is found: those closest in strength.
const passing=(id,not)=>C.rivals(save).filter(x=>!not.includes(x.id)).sort((x,y)=>Math.abs(E.overall(x)-E.overall(f(id)))-Math.abs(E.overall(y)-E.overall(f(id)))).slice(0,12);
/* Shows matches that have just been booked. passed: who flips by; none when the player picked the opponent. after: about
   those left out. The tutorial points at the page underneath, so it goes without. */
function showDraw(list,passed=passing(list[0].fighterId,list.map(b=>b.opponentId)),after=''){
  if(save.lesson?.step)return;
  SearchView.reveal($('draw'),{pairs:list.map(b=>({fighter:f(b.fighterId),foe:f(b.opponentId),note:Fights.odds(save,f(b.fighterId),f(b.opponentId),b)+(b.week===save.week?'':' in week '+b.week)})),passed,record,title:list.length===1?'Match booked':list.length+' matches booked',after});
}
// Fight Now: finds a fair match for one fighter, shows the search, and goes on to the match. Nothing is stored until it begins.
function seekFight(id){
  let b;try{b=C.bookFairest(save,id);}catch(err){wary([id]);notice(err.message);return;}
  found=true;notice();screen('search');
  SearchView.mount($('search'),{fighter:f(id),foe:f(b.opponentId),passed:passing(id,[b.opponentId]),record,then:()=>startMatch(b.id,false,true)});
}
// Puts a new match on screen.
function enterArena(place){
  restedRound=0;clearTimeout(timer);paused=false;queue=[];hold=600;hushed=heavy=false;$('arenaScene').classList.remove('hush');
  screen('arena');$('result').hidden=true;
  $('pause').disabled=$('speed').disabled=$('skip').disabled=false;$('pause').textContent='Pause';showViewing();
  $('matchPlace').textContent=place.toUpperCase();
  $('matchTitle').textContent=match.sides.map(s=>s.fighter.name).join(' vs ');
  narrator=Commentary.create(match,Math.random,host().name);const intro=narrator.intro();$('feed').replaceChildren(feedLine(intro));countHidden();toNewest();renderMeters();showClock(E.RULES.roundSeconds);arenaView.start(match.sides.map(s=>s.fighter),H.fightTime(save,false),Ring.stage(booking()));cries();
  window.scrollTo(0,0);
}
function skip(){
  if(!match||match.done&&!queue.length)return;
  clearTimeout(timer);closeCorner();hushed=heavy=false;$('arenaScene').classList.remove('hush');
  do{while(queue.length)showCard(queue.shift(),true);if(!match.done)nextExchange();}while(queue.length);
  finishMatch();
}
// The strikes that mattered most, as they were recorded.
function keyMoments(){
  const list=E.moments(match),name=i=>esc(match.sides[i].fighter.name);
  return list.length?'<ul class="moments">'+list.map(m=>'<li><span class="stamp">R'+m.round+' '+E.clock(m.left)+'</span> '+name(m.fighter)+(m.down?' floors ':m.counter?' counters ':' hurts ')+name(1-m.fighter)+' <small>'+E.techniqueName(match.sides[m.fighter].fighter,m.technique)+' · −'+m.amount+' condition</small></li>').join('')+'</ul>':'';
}
// Who gave the palm, and why. A match that was stopped needs no verdict.
function verdict(){
  const why=Commentary.reason(match),{name}=host();if(E.isEarly(match.method))return '';
  const crowd={agrees:'The crowd agrees.',divided:'Not everybody in the stands agrees.',disagrees:'The crowd saw it the other way.',decides:''}[E.verdict(match)?.crowd];
  return '<div class="verdict">'+IconArt.html('palm',48)+'<p><strong>'+esc(name)+(why?' gives the palm to '+esc(match.sides[match.winner].fighter.name):' keeps the palm')+'</strong><br>'+(why?esc(why[0].toUpperCase()+why.slice(1))+'. '+crowd:'Neither stood above the other.')+'</p></div>';
}
// What happened in each round.
function roundTable(){
  const {rounds}=match,cell=pair=>pair.join('–');
  const row=(label,cells,last)=>'<tr><th scope="row">'+label+'</th>'+cells.map(c=>'<td>'+c+'</td>').join('')+'<td>'+last+'</td></tr>';
  const facts=[['Clean hits','landed'],['Heavy blows','significant'],['Damage','pressure'],['Knockdowns','knockdowns']];
  return '<p class="muted">'+match.sides.map(s=>esc(s.fighter.name)).join(' – ')+'</p><table class="result-table rounds"><thead><tr><th scope="col"><span class="sr-only">Statistic</span></th>'+rounds.map(r=>'<th scope="col">R'+r.round+'</th>').join('')+'<th scope="col">Total</th></tr></thead><tbody>'+
    facts.map(([label,k])=>row(label,rounds.map(r=>cell(r.stats.map(x=>x[k]))),cell(match.sides.map(s=>s.stats[k])))).join('')+'</tbody></table>'+
    '<p>Your plan: '+PlanView.history(rounds.map(r=>r.plans[0]))+'.</p>';
}
// A mastered move that has worked often enough may carry a name.
function signReady(x){
  const id=C.readyToSign(x);
  return id?'<p class="win">★ '+esc(x.name)+'’s '+E.techniqueName(x,id)+' can become a signature. Give it a name under Upgrades.</p>':'';
}
// How it ended, told in a sentence from the player's side.
function told(outcome){
  const won=outcome==='win',[mine,theirs]=match.sides.map(s=>s.stats.landed);
  const why={knockout:won?'Knocked them down, and they did not get up.':'Was knocked down and did not get up.',umpire:won?'The umpire stopped it to protect the opponent.':'The umpire stopped it to protect your fighter.',spent:won?'The opponent had nothing left to give.':'Had nothing left to give.',yield:won?'The opponent was worn down and yielded.':'Was worn down and yielded.'}[match.method]; // A verdict has its own words, from the editor.
  return '<div class="told"><h3>Why</h3><p>Landed '+mine+' clean hit'+(mine===1?'':'s')+' and took '+theirs+'.</p>'+(why?'<p>'+why+'</p>':'')+'</div>';
}
// seats: the level of bad blood that drew a bigger crowd. Prizes are paid into the budget and crowds into the treasury.
function rewards(earned,income,rest,seats){
  const tile=(n,what)=>'<div><strong>'+n+'</strong><span>'+what+'</span></div>';
  return '<div class="takings">'+tile('+'+earned,'XP')+tile('+'+S.coin(income.prize+income.crowd+(income.patron||0)),'earned')+tile(rest>0?rest+' week'+(rest===1?'':'s'):'None','of rest')+'</div><p class="pay">'+[['Prize',income.prize,'budget'],['Crowd'+(seats?' (+'+Math.round(seats*M.GRUDGE_CROWD*100)+'% for bad blood)':''),income.crowd,'treasury'],['Patron',income.patron,'budget']].filter(x=>x[1]).map(([what,n,to])=>'<span>'+what+' <strong>'+S.coin(n)+'</strong> to your '+to+'</span>').join('')+'</p>';
}
const fold=(key,title,body)=>body?'<details class="fold" data-fold="'+key+'"><summary>'+title+'</summary>'+body+'</details>':'';
const FACTS=[['Clean hits','landed'],['Heavy blows','significant'],['Attacks','attempts'],['Blocked','blocks'],['Stepped away','steps'],['Stood firm','stands'],['Countered','counters'],['Damage','pressure'],['Knockdowns','knockdowns']];
// Every count of the match for both sides, and what stood out.
function numbers([a,b]){
  return '<table class="result-table"><thead><tr><th scope="col">Statistic</th><th scope="col">'+esc(a.fighter.name)+'</th><th scope="col">'+esc(b.fighter.name)+'</th></tr></thead><tbody>'+FACTS.map(([label,k])=>'<tr><th scope="row">'+label+'</th><td>'+a.stats[k]+'</td><td>'+b.stats[k]+'</td></tr>').join('')+'<tr><th>Final condition</th><td>'+a.condition+'</td><td>'+b.condition+'</td></tr><tr><th>Final stamina</th><td>'+Math.round(a.stamina)+'</td><td>'+Math.round(b.stamina)+'</td></tr></tbody></table><h3>What stood out</h3><ul>'+E.factors(match).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
}
const headline=(outcome,crown)=>'<p class="outcome '+outcome+'">'+(crown?'Champion':{win:'You won',loss:'You lost',draw:'A draw'}[outcome])+'</p>'+(match.winner===null?'':'<div class="winner '+outcome+'">'+Art.helmed(match.sides[match.winner].fighter,'up')+'</div>')+'<p class="eyebrow">'+esc(E.ending(E.summary(match)).toUpperCase())+'</p><h2 class="result-title '+(crown?'crown':outcome)+'">'+(match.winner===null?'A draw':esc(match.sides[match.winner].fighter.name)+' wins')+'</h2>'+verdict();
const endPoses=()=>match.winner===null?['rest','rest']:[0,1].map(i=>E.isEarly(match.method)?i===match.winner?'win':match.method==='knockout'?'down':'hurt':i===match.winner?'palm':'rest');
function finishMatch(){
  if(replay)return endReplay();
  clearTimeout(timer);$('pause').disabled=$('speed').disabled=$('skip').disabled=true;
  renderMeters();$('turnCount').textContent='FINISHED';$('arena').classList.remove('live');countHidden();toNewest();
  const {html}=settle();arenaView.finish(endPoses(),H.fightTime(save,true));
  if(card){timer=setTimeout(nextOnCard,POSE);return;}
  $('result').innerHTML=html+'<button id="back" class="primary">'+(fromCup()?'Return to the tie':fromTour()?'Return to the tournament':'Return to schedule')+'</button>';
  wireFolds($('result'));$('result').hidden=false;$('back').onclick=leaveArena;$('result').focus();
}
// Writes the result of the match into the career, and onto the card if there is one. Returns the full report.
function settle(tape=null){
  const {helper,way,turned,outcome,earned,lesson,called,income,trained,seats,grew,moved,promoted,fell,title:honour,tour,cup,vow,marks,keeps,style,learned}=C.complete(save,bookingId,match);
  const [a,b]=match.sides,at=booking(),me=f(a.fighter.id),near=C.wasThere(save,at);
  persist();
  const html=headline(outcome,outcome==='win'&&(honour?.champion===a.fighter.id||!!tour?.won||!!cup?.over&&cup.won&&cup.round===2))+rewards(earned,income,C.readyWeek(save,a.fighter.id)-save.week,seats)+Fights.taught(lesson,outcome,b.fighter)+(called?Fights.named(called,outcome==='win',b.fighter):'')+(way?'<p class="way-note">'+esc(way)+'</p>':'')+(helper?'<p class="way-note">'+esc(helper.name)+(helper.like>=.5?outcome==='win'?' was a good stand-in for '+esc(b.fighter.name.split(' ')[0])+', and shares the win.':' was a good stand-in for '+esc(b.fighter.name.split(' ')[0])+', but it was not enough.':' did what they could in the training yard.')+' +'+helper.xp+' XP.</p>':'')+(style?'<p class="style-note"><strong>'+esc(me.name)+' is a '+E.Styles.title(style).toLowerCase()+' now.</strong> '+E.Styles.described(style)+'</p>':'')+(learned?'<p class="style-note"><strong>You learned something about '+esc(me.name)+'.</strong> '+Scouting.moment(me)+'</p>':'')+(trained?'<p class="win">'+esc(trained)+'</p>':'')+(vow?'<div class="vow-end">'+Page.tablet(save,f(a.fighter.id))+(vow==='kept'?'<p>'+esc(a.fighter.name)+' keeps the vow. Morale +'+Vow.RULES.kept+', popularity +'+Vow.RULES.fame+', and the supporters cheer.</p>':'<p>'+esc(a.fighter.name)+' was stopped. The vow is over.</p>')+'</div>':'')+Page.turned(save,f(a.fighter.id),turned)+signReady(f(a.fighter.id))+Page.marked(save,f(a.fighter.id),marks)+KeepView.fresh(save,me,keeps)+Page.voice(save,f(a.fighter.id),true)+WallView.reply(save,f(a.fighter.id),f(b.fighter.id),outcome)+told(outcome)+(honour?Belt.result(save,save.bookings.find(x=>x.id===bookingId),honour):'')+(tour?Tour.result(save,save.bookings.find(x=>x.id===bookingId),tour,income.purse):'')+(cup?Cup.result(save,cup):'')+RoadView.result(f(a.fighter.id),{promoted,fell},save.bookings.find(x=>x.id===bookingId))+(moved?'<p class="'+(moved>0?'win':'loss')+'">'+esc(a.fighter.name)+'’s potential '+(moved>0?'rises':'falls')+' to '+M.potential(save,f(a.fighter.id))[1]+'.</p>':'')+(grew?'<p class="grudge"><strong>'+P.GRUDGES[grew]+'</strong> '+esc(a.fighter.name)+' and '+esc(b.fighter.name)+' will draw a bigger crowd next time.</p>':'')+'<div class="folds">'+fold('moments','Key moments',keyMoments())+fold('rounds','Round by round',roundTable())+fold('numbers','All the numbers',numbers(match.sides))+'</div>';
  if(card)card.done.push({name:me.name,label:Card.name(me),foe:b.fighter.name,face:Card.face(me,outcome==='win'?'up':''),venue:at.venue,outcome,how:E.ending(E.summary(match)),xp:earned,coins:income.prize+income.crowd+(income.patron||0),rest:Math.max(0,C.readyWeek(save,me.id)-save.week),html,tape,
    story:tape?Messenger.tell(match,tape.about,toldLately):null,quote:near||tape?recall(me,at,outcome,near):'',
    notes:[honour?.champion===me.id&&['gold','Champion'],tour?.won&&['gold','Wins the tournament'],style&&['gold','Now a '+E.Styles.title(style).toLowerCase()],learned&&['','You learned something'],promoted!==null&&['win','Reaches '+Ring.LEVELS[promoted].place],fell&&['loss','Drops to '+Ring.LEVELS[Ring.reached(me)].place],turned&&[turned==='slump'?'loss':'win',Spirit.TURNS[turned]?.name||'Out of the slump'],vow&&[vow==='kept'?'win':'loss',vow==='kept'?'Keeps a vow':'A vow is broken'],moved&&[moved>0?'win':'loss','Potential '+(moved>0?'rises':'falls')],grew>1&&['','Now '+P.GRUDGES[grew].toLowerCase()],keeps.length&&['','Will remember this'],near&&['gold','Glad you came']].filter(Boolean)});
  return {html};
}
// What a fighter says about where you were.
function recall(a,b,outcome,near){
  const first=P.bouts(a)===1,other=card.with.join(' and ');
  if(near)return first?'You came to my first fight.':outcome==='loss'?'At least you were there for it.':Card.big(b)?'I looked over, and you were in my corner.':'I fight better when you are watching.';
  if(!other)return first?'It was my first fight. You stayed home.':'';
  return first?'It was my first fight. You were with '+other+'.':Card.big(b)&&outcome!=='win'?'You were with '+other+' when I lost.':Card.big(b)?'You should have seen it. You were with '+other+'.':'';
}
/* ---- The matches of a week, one after another ----
   card: {with: first names of those the player went to see, done: results so far, far: matches fought out of sight, word:
   the one that word comes of, called: whether it has}. Every match is stored as it ends, so leaving halfway loses
   nothing but the report. */
let lastWord={}; // Whose career and which week the last word of a match came in. Kept for the visit, like the next one.
const toldLately=new Set(); // Lines of the messengers, so that they do not repeat themselves.
const POSE=1500; // Milliseconds the end of a match stays before the next thing.
let card=null,replay=null,week={at:'',picks:[],chosen:false,plans:{}}; // at: the career and week this is about; picks: which matches the player goes to (tripKey in career.js); plans: a pace for each fighter.
const there=b=>C.wasThere(save,b)||week.picks.includes(C.tripKey(b)); // A match that was left halfway needs no second journey.
function addAll(){
  let made=[],left=[];
  action(()=>{
    const {saved,over,bad,...x}=C.bookAll(save),names=list=>list.map(f=>f.name.split(' ')[0]).join(', '),n=x.made.length;made=x.made;
    fights.wary={week:save.week,ids:bad.map(f=>f.id)};
    left=[over.length&&'No match left this week for '+names(over)+'. Whoever has waited longest goes first.',bad.length&&'Only bad matchups for '+names(bad)+', so they sit this week out unless you choose somebody.',saved.length&&'Left out, with something bigger coming up: '+names(saved)+'.'].filter(Boolean);
    return [n+' match'+(n===1?'':'es')+' added.',...left].join(' ');
  });
  if(made.length)showDraw(made,undefined,left.map(t=>'<p>'+esc(t)+'</p>').join(''));
}
function startCard(){
  notice();const due=C.due(save);
  card={with:due.filter(there).map(b=>f(b.fighterId).name.split(' ')[0]),done:[],far:new Map(),word:null,called:false};
  // Of everything out of sight, word comes of one match at most: the one with most to tell.
  const word=Messenger.worth(due.filter(b=>!there(b)).map(send).filter(Boolean),lastWord.uid===save.uid?save.week-lastWord.week:Infinity);
  if(word){card.word=word.id;lastWord={uid:save.uid,week:save.week};}
  nextOnCard();
}
function begun(b){const m=E.createMatch(...C.matchup(save,b.id),Math.random,Ring.editor(b).taste),plan=week.plans[b.fighterId];if(plan)E.setPlan(m,0,plan);return m;}
const gauges=m=>m.sides.map(s=>({condition:s.condition,stamina:s.stamina,momentum:E.upper(s)}));
// Fights a match out of sight, as far as the moment somebody should hear about. tape: every line of it, to watch it back.
function send(b){
  let m;try{m=begun(b);}catch(err){notice(err.message);return null;}
  const x={id:b.id,match:m,seed:Math.floor(Math.random()*4294967296)|0,start:gauges(m),tape:[],call:null,narrator:Commentary.create(m,Math.random,Ring.editor(b).name),about:Messenger.about(save,b)};
  if(b.fight)E.catchUp(m,b.fight,m=>x.tape.push(...exchange(m,x.narrator)));else m.rng=E.seeded(x.seed);
  while(!m.done&&!x.call){x.tape.push(...exchange(m,x.narrator));x.call=Messenger.urgent(m,x.about);}
  card.far.set(b.id,x);return x;
}
function resolveFar(b){
  const x=card.far.get(b.id)||send(b);if(!x)return false;
  while(!x.match.done)x.tape.push(...exchange(x.match,x.narrator));
  match=x.match;bookingId=b.id;found=false;settle(x);match=null;return true;
}
// First where the player is, then word of one match, then the rest.
function nextOnCard(){
  clearTimeout(timer);arenaView.run(false);match=null;
  for(;;){
    const due=Card.order(save,C.due(save)),here=due.find(b=>there(b)&&C.canGo(save,b));
    if(here)return showNext(here);
    const b=due.find(b=>b.id===card.word)||due[0];if(!b)return showReport();
    if(b.id===card.word&&!card.called){card.called=true;return showWord(b);}
    if(!resolveFar(b))return leaveCard();
  }
}
function showWord(b){
  const box=$('card'),x=card.far.get(b.id);screen('card');box.innerHTML=Card.word(save,b,x.call.text);
  if(!b.fight){C.beginFight(save,b.id,x.match.sides[0].plan,{seed:x.seed,word:true});persist();}
  box.querySelector('[data-word=no]').onclick=()=>{if(resolveFar(b))nextOnCard();else leaveCard();};
  box.querySelector('[data-word=yes]').onclick=()=>{
    match=x.match;bookingId=b.id;found=false;enterArena(Ring.where(b));narrator=x.narrator;restedRound=match.rounds.length;
    for(const c of x.tape)showCard(c,true);
    delete b.fight.word;C.fightRound(b,match.rounds.length+1);persist();
    shown=gauges(match);updateMeters();showClock(x.tape.at(-1).left);watchOn();
  };
  box.querySelector('h1').focus({preventScroll:true});
}
// Straight to the fight, without the corner before it.
function watchOn(){$('fighters').classList.remove('waiting');$('feedPanel').hidden=false;$('corner').hidden=true;inCorner=false;$('arena').classList.add('live');countHidden();toNewest();showFight();arenaView.run(true);schedule();}
function showNext(b){
  const box=$('card'),on=(sel,fn)=>{box.querySelector(sel).onclick=fn;};
  const turned=card.turned===b.id;card.turned=b.id; // Coming back from the plan, the cards are face up already.
  screen('card');box.innerHTML=Card.between(save,b,{record,back:turned?null:f=>{const h=V.schoolOf(save,f);return h?Emblem.html(h):IconArt.html('sword',72);},word:Follow.former(save,f(b.opponentId))?Follow.voice(save,f(b.opponentId),'before',f(b.fighterId)):'',odds:Fights.odds(save,f(b.fighterId),f(b.opponentId),b)});
  box.querySelector('.faceoff').onclick=e=>e.currentTarget.classList.remove('turning');
  on('[data-card-go]',()=>startMatch(b.id,false,false,true));on('[data-card-plan]',()=>startMatch(b.id,false));
  on('[data-card-skip]',()=>{if(resolveFar(b))nextOnCard();else leaveCard();});on('[data-card-leave]',leaveCard);
  box.querySelector('h1').focus({preventScroll:true});
}
function leaveCard(){card=null;match=null;screen('hall');view='calendarView';renderHall();window.scrollTo(0,0);}
function showReport(){
  const box=$('card'),{done}=card;screen('card');card=null;
  box.innerHTML=Card.report(done,{week:save.week,next:Cup.waiting(save)?'To the Schools Cup':C.yearEnds(save)?'End the year':'Next week',coin:S.coin});wireFolds(box);
  box.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>watchBack(done[b.dataset.back].tape));
  box.querySelector('[data-card-home]').onclick=()=>{screen('hall');view='homeView';home={place:null,open:false};renderHall();window.scrollTo(0,0);};
  box.querySelector('[data-card-next]').onclick=()=>{const cup=Cup.waiting(save);screen('hall');view=cup?'cupView':'homeView';renderHall();if(!cup)$('advance').click();window.scrollTo(0,0);};
  box.querySelector('h1').focus({preventScroll:true});
}
// Plays a match that is over once more, from its lines. Nothing is counted twice.
function watchBack(x){
  replay={at:scrollY};match=x.match;bookingId=x.id;found=false;enterArena('Watched back · '+Ring.where(booking()));
  shown=x.start.map(m=>({...m}));updateMeters();queue=[...x.tape];watchOn();
}
function endReplay(){
  arenaView.finish(endPoses(),H.fightTime(save,true));const {at}=replay;replay=null;
  timer=setTimeout(()=>{match=null;arenaView.run(false);screen('card');window.scrollTo(0,at);},POSE);
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{notice();
  // Matches leads back to a Cup tie of this week, with the team as it was left. Pressed once more it opens the fights.
  if(b.dataset.part==='matches'&&PART_OF[view]!=='matches'&&save&&Cup.waiting(save))return visit('cupView');
  if(b.dataset.view==='homeView')home={place:null,open:false};visit(b.dataset.view);if(view==='homeView')renderHome();});
$('profileSelect').onchange=()=>{const id=$('profileSelect').value;if(view==='trainingView'&&C.inSchool(save,id))openTraining(id);else openProfile(id);};
$('fighterBack').onclick=goBack;
$('fighterHead').querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>stepFighter(Number(b.dataset.step)));
$('homeClose').onclick=()=>lookInto({place:null,open:false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&view==='homeView'&&home.open)lookInto({place:null,open:false});});
$('advance').onclick=()=>{action(()=>{
  // The last week of a year ends with the ceremony, which goes on to the next.
  if(C.yearEnds(save)){C.closeYear(save);warnedSkip=false;view='feastView';window.scrollTo(0,0);return;}
  // The panel at the school then shows what happened.
  Object.assign(tourView,{key:null,round:null});Object.assign(cupView,{round:null,tab:null,at:null,school:null,pair:null,meet:false,pick:null,day:null}); // A new week opens on the tournament that matters now.
  C.advance(save);keepWeek(save);view='homeView';home={place:null,open:true};window.scrollTo(0,0);
});if(view==='homeView'&&!save.lesson?.step&&knocking()!==met)visitGate();};
$('pause').onclick=()=>{paused=!paused;clearTimeout(timer);$('pause').textContent=paused?'Resume':'Pause';if(!paused)schedule();};
$('speed').onclick=()=>{setViewing({speed:SPEEDS[(SPEEDS.indexOf(viewing.speed)+1)%SPEEDS.length]});schedule();};
$('skip').onclick=skip;
$('feedMode').onclick=()=>{const keys=Object.keys(FEEDS);setViewing({feed:keys[(keys.indexOf(viewing.feed)+1)%keys.length]});toNewest();};
$('feedNewest').onclick=toNewest;
$('feed').onscroll=()=>{const box=$('feed');following=box.scrollHeight-box.scrollTop-box.clientHeight<40;$('feedNewest').hidden=following;};
addEventListener('resize',()=>{menu?.draw();if(match){arenaView.redraw();if(following)toNewest();}if(!inCareer())return;drawTours();drawCup();drawLine();});
Info.start(document);
GuideView.start(document,{save:()=>inCareer()?save:null,
  onOpen(){waiting=!!match&&!match.done&&!paused&&!inCorner&&!$('arena').hidden;if(waiting)$('pause').click();},
  onClose(){if(waiting&&paused)$('pause').click();waiting=false;},
  onLesson(){LessonView.begin(save);persist();if(!match)visit('homeView');}});
// While a match that Fight now found has not begun, its booking must not be stored.
LessonView.start(document,{changed:()=>{if(!found)persist();},state:()=>({save:inCareer()?save:null,
  ui:{view,fighter:training.fighter,picker:$('picker').open,match:$('arena').hidden?null:match,corner:inCorner,card:$('card').hidden?null:$('card').querySelector('.card-report')?'report':$('card').querySelector('.word')?'word':'next',before:!match?.turn,result:!$('result').hidden}})});
(async function boot(){
  let text=null;
  try{
    text=localStorage.getItem(C.SAVE);
    if(!text)try{text=await Backup.stashed()||null;stashed=!!text;}catch{}
    if(text)save=opened(text);else if(C.saved(localStorage))save=C.load(localStorage);
  }catch{
    canSave=false;broken=text;if(!text)try{broken=[C.SAVE_V4,C.SAVE_V3,C.SAVE_V2,C.LEGACY].map(k=>localStorage.getItem(k)).find(Boolean)||null;}catch{}
    storageWarning='Existing storage could not be read. This session will not overwrite it.';
  }
  // A page loaded again goes on where the player was, unless the game has been updated meanwhile.
  const again=performance.getEntriesByType('navigation')[0]?.type==='reload'&&(!save?.build||save.build===BUILD);
  if(save&&again)resume();else if(broken!==null)openStart(true);else openMenu();
})();
})();
