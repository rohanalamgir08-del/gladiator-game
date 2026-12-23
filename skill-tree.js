/* Connected progression view. Uses the same career training rules as other controls. */
(function(root,factory){
  if(typeof module==='object' && module.exports)module.exports=factory(require('./engine.js'),require('./people.js'));
  else root.SkillTree=factory(root.Arena,root.People);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function branches(f){
    const all=E.TECHNIQUES[f.loadout],advanced=all.find(t=>t.requires),primary=all.find(t=>t.id===advanced.requires),alternate=all.find(t=>t!==primary&&t!==advanced);
    return {primary,alternate,advanced,skills:[...new Set(all.map(t=>t.skill))]};
  }
  function skillNode(f,key,points,required){
    const v=f.skills[key],effective=E.proficiency(f,key),next=P.quote(f,'skill',key),cap=Math.max(v,P.skillCap(f));
    return '<article class="tree-node tree-skill"><span class="tree-type">Discipline</span><strong>'+esc(E.DISCIPLINES[key])+'</strong><span class="tree-value">'+v+' / '+cap+(effective>v?' · +'+(effective-v)+' bonus':'')+'</span><div class="tree-progress" role="progressbar" aria-label="'+esc(E.DISCIPLINES[key])+'" aria-valuenow="'+v+'" aria-valuemin="0" aria-valuemax="99"><i style="width:'+(v/99*100)+'%"></i></div>'+(required===undefined?'':'<span class="tree-requirement '+(effective>=required?'met':'unmet')+'">'+(effective>=required?'Requirement met':'Requirement not met')+' · '+effective+'/'+required+'</span>')+'<button data-kind="skill" data-key="'+esc(key)+'" '+(next.error||points<1?'disabled':'')+'>'+ (next.error?'Limit reached':'+'+next.amount+' proficiency · 1 pt')+'</button></article>';
  }
  // A path is a permanent either/or choice, so its first purchase asks twice.
  function techniqueNode(f,t,points,confirming){
    const n=E.level(f,t),next=E.nextTechnique(f,t),blocked=!next.allowed&&n!==3,afford=next.allowed&&points>=next.cost;
    const choosing=t.excludes&&n===0,sure=choosing&&afford&&confirming===t.id;
    const label=next.allowed?(choosing?'Choose path':next.reason)+' · '+next.cost+(next.cost===1?' pt':' pts'):n===3?'Mastered':next.closed?'Path closed':'Unavailable';
    const button='<button data-kind="technique" data-key="'+esc(t.id)+'" '+(choosing&&!sure?'data-choose ':'')+(afford?'':'disabled')+'>'+esc(sure?'Confirm · '+next.cost+(next.cost===1?' pt':' pts'):label)+'</button>';
    return '<article class="tree-node tree-tech stage-'+n+(blocked?' gated':'')+(next.closed?' closed':'')+'"><span class="tree-type">'+(t.excludes?'Path':t.foundation?'Foundation':'Technique')+'</span><strong>'+esc(t.name)+'</strong><span class="tree-stage">'+E.LEVELS[n]+'</span><div class="tree-mastery" role="img" aria-label="'+n+' of 3 mastery stages">'+[1,2,3].map(i=>'<i class="'+(i<=n?'filled':'')+'"></i>').join('')+'</div><p>'+esc(t.desc)+'</p>'+(blocked?'<small class="tree-requirement unmet">'+esc(next.reason)+'</small>':'')+(sure?'<small class="tree-requirement unmet" role="alert">This closes '+esc(E.technique(f,t.excludes).name)+' for good.</small>':'')+button+(sure?'<button data-choose-cancel>Not yet</button>':'')+'</article>';
  }
  const line=(extra='')=>'<div aria-hidden="true" class="tree-line '+extra+'"></div>';
  const pair=(left,right,extra='')=>'<div class="tree-pair '+extra+'">'+left+right+'</div>';
  const tabs=f=>['signature',...E.treesFor(f)];
  const techniquesIn=(f,tab)=>tab==='signature'?E.TECHNIQUES[f.loadout]:E.DISCIPLINE_TREES[tab];
  const canAdvance=(f,points,tab)=>techniquesIn(f,tab).some(t=>{const n=E.nextTechnique(f,t);return n.allowed&&n.cost<=points;});
  function tabBar(f,points,current){
    return '<div class="tree-tabs" role="group" aria-label="Skill trees">'+tabs(f).map(k=>{
      const ready=canAdvance(f,points,k);
      return '<button data-tree-tab="'+k+'" aria-pressed="'+(k===current)+'"><span>'+esc(k==='signature'?'Signature':E.DISCIPLINES[k])+'</span><small>'+(k==='signature'?esc(E.CLASSES[f.loadout].name):E.proficiency(f,k))+(ready?' <b>▲<span class="sr-only"> technique available</span></b>':'')+'</small></button>';
    }).join('')+'</div>';
  }
  function disciplineTree(f,key,points,confirming){
    const [root,left,right]=E.DISCIPLINE_TREES[key];
    const open=E.level(f,root)>=left.requiresStage&&E.proficiency(f,key)>=left.minSkill,known=E.level(f,root)>0;
    const arm=t=>E.level(f,t)>0||(open&&!E.nextTechnique(f,t).closed)?'met':'unmet';
    return '<div class="tree-final">'+skillNode(f,key,points)+line('requirement '+(known?'met':'unmet'))+techniqueNode(f,root,points)+'</div>'+
      '<div class="tree-fork" aria-hidden="true"><b class="'+(open?'met':'unmet')+'"></b><i class="'+arm(left)+'"></i><i class="'+arm(right)+'"></i></div>'+
      '<p class="tree-unlock-label">Choose one path. Needs '+esc(root.name)+' ('+E.LEVELS[left.requiresStage].toLowerCase()+') and '+esc(E.DISCIPLINES[key])+' '+left.minSkill+'</p>'+
      pair(techniqueNode(f,left,points,confirming),techniqueNode(f,right,points,confirming));
  }
  function signatureTree(f,points){
    const {primary,alternate,advanced}=branches(f);
    const ready=E.level(f,primary)>=1,qualified=E.proficiency(f,advanced.skill)>=advanced.minSkill;
    return pair(skillNode(f,primary.skill,points),skillNode(f,alternate.skill,points))+
      pair(line('related'),line('related'))+
      pair(techniqueNode(f,primary,points),techniqueNode(f,alternate,points))+
      pair(line('requirement '+(ready?'met':'unmet')),skillNode(f,advanced.skill,points,advanced.minSkill),'tree-extra')+
      '<div class="tree-merge" aria-hidden="true"><i class="'+(ready?'met':'unmet')+'"></i><i class="'+(qualified?'met':'unmet')+'"></i><b class="'+(ready&&qualified?'met':'unmet')+'"></b></div>'+
      '<div class="tree-final"><p class="tree-unlock-label">Requires '+esc(primary.name)+' (learned) + '+esc(E.DISCIPLINES[advanced.skill])+' '+advanced.minSkill+'</p>'+techniqueNode(f,advanced,points)+'</div>';
  }
  // view: {tab, confirming}. tab is 'signature' or a discipline the class has.
  function render(f,points,view={}){
    const tab=tabs(f).includes(view.tab)?view.tab:'signature',signature=tab==='signature',root=!signature&&E.DISCIPLINE_TREES[tab][0];
    const help=signature?'The moves this class chooses between in a match. Dotted lines show related skills; solid lines show unlock requirements.':
      root.name+' is learned free at '+root.minSkill+' proficiency. Practice it to open one of two paths. Later stages strengthen the effect.';
    return '<section class="skill-tree" aria-label="'+esc(E.CLASSES[f.loadout].name)+' skill trees"><div class="tree-heading"><h3>Skill trees</h3><span>'+points+' training pts</span></div>'+tabBar(f,points,tab)+
      '<h4 class="tree-title">'+esc(signature?E.CLASSES[f.loadout].name+' signature techniques':E.DISCIPLINES[tab])+'</h4><p class="tree-help">'+esc(help)+'</p>'+
      (signature?signatureTree(f,points):disciplineTree(f,tab,points,view.confirming))+'</section>';
  }
  return {branches,tabs,render};
});
