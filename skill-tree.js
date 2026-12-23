/* Connected progression view. Uses the same career training rules as other controls. */
(function(root,factory){
  if(typeof module==='object' && module.exports)module.exports=factory(require('./engine.js'));
  else root.SkillTree=factory(root.Arena);
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function branches(f){
    const all=E.TECHNIQUES[f.loadout],advanced=all.find(t=>t.requires),primary=all.find(t=>t.id===advanced.requires),alternate=all.find(t=>t!==primary&&t!==advanced);
    return {primary,alternate,advanced,skills:[...new Set(all.map(t=>t.skill))]};
  }
  function skillNode(f,key,points,required){
    const v=f.skills[key],effective=E.proficiency(f,key),inc=Math.min(99-v,E.has(f,'prodigy')?2:1);
    return '<article class="tree-node tree-skill"><span class="tree-type">Discipline</span><strong>'+esc(E.DISCIPLINES[key])+'</strong><span class="tree-value">'+v+' / 99'+(effective>v?' · +'+(effective-v)+' bonus':'')+'</span><div class="tree-progress" role="progressbar" aria-label="'+esc(E.DISCIPLINES[key])+'" aria-valuenow="'+v+'" aria-valuemin="0" aria-valuemax="99"><i style="width:'+(v/99*100)+'%"></i></div>'+(required===undefined?'':'<span class="tree-requirement '+(effective>=required?'met':'unmet')+'">'+(effective>=required?'Requirement met':'Requirement not met')+' · '+effective+'/'+required+'</span>')+'<button data-kind="skill" data-key="'+esc(key)+'" '+(v>=99||points<1?'disabled':'')+'>'+ (v>=99?'Maximum':'+'+inc+' proficiency · 1 pt')+'</button></article>';
  }
  function techniqueNode(f,t,points){
    const n=E.level(f,t),next=E.nextTechnique(f,t),blocked=!next.allowed&&n!==3;
    return '<article class="tree-node tree-tech stage-'+n+(blocked?' gated':'')+'"><span class="tree-type">Technique</span><strong>'+esc(t.name)+'</strong><span class="tree-stage">'+E.LEVELS[n]+'</span><div class="tree-mastery" aria-label="'+n+' of 3 mastery stages">'+[1,2,3].map(i=>'<i class="'+(i<=n?'filled':'')+'"></i>').join('')+'</div><p>'+esc(t.desc)+'</p>'+(blocked?'<small class="tree-requirement unmet">'+esc(next.reason)+'</small>':'')+'<button data-kind="technique" data-key="'+esc(t.id)+'" '+(!next.allowed||points<next.cost?'disabled':'')+'>'+esc(next.allowed?next.reason+' · '+next.cost+' pts':n===3?'Mastered':'Unavailable')+'</button></article>';
  }
  const line=(extra='')=>'<div aria-hidden="true" class="tree-line '+extra+'"></div>';
  const pair=(left,right,extra='')=>'<div class="tree-pair '+extra+'">'+left+right+'</div>';
  function render(f,points){
    const {primary,alternate,advanced}=branches(f);
    const ready=E.level(f,primary)>=1,qualified=E.proficiency(f,advanced.skill)>=advanced.minSkill;
    return '<section class="skill-tree" aria-label="'+esc(E.CLASSES[f.loadout].name)+' skill tree"><div class="tree-heading"><h3>'+esc(E.CLASSES[f.loadout].name)+' skill tree</h3><span>'+points+' training pts</span></div><p class="tree-help">Train disciplines and advance techniques. Dotted lines show related skills; solid lines show unlock requirements.</p>'+
      pair(skillNode(f,primary.skill,points),skillNode(f,alternate.skill,points))+
      pair(line('related'),line('related'))+
      pair(techniqueNode(f,primary,points),techniqueNode(f,alternate,points))+
      pair(line('requirement '+(ready?'met':'unmet')),skillNode(f,advanced.skill,points,advanced.minSkill),'tree-extra')+
      '<div class="tree-merge" aria-hidden="true"><i class="'+(ready?'met':'unmet')+'"></i><i class="'+(qualified?'met':'unmet')+'"></i><b class="'+(ready&&qualified?'met':'unmet')+'"></b></div>'+
      '<div class="tree-final"><p class="tree-unlock-label">Requires '+esc(primary.name)+' (learned) + '+esc(E.DISCIPLINES[advanced.skill])+' '+advanced.minSkill+'</p>'+techniqueNode(f,advanced,points)+'</div></section>';
  }
  return {branches,render};
});
