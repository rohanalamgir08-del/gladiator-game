const test=require('node:test'),assert=require('node:assert/strict'),E=require('../engine'),C=require('../career'),T=require('../skill-tree');
test('each class tree displays every existing technique, correct skill and actual unlock rule',()=>{
  for(const a of E.ROSTER){
    const b=T.branches(a),html=T.render(a,20);
    assert.equal(b.primary.id,b.advanced.requires);
    assert.equal(b.skills.length,3);
    for(const t of E.TECHNIQUES[a.loadout]){
      assert.equal(html.split('data-kind="technique" data-key="'+t.id+'"').length,2);
      assert(html.includes(t.name));assert(html.includes(E.LEVELS[E.level(a,t)]));
    }
    for(const k of b.skills){assert(html.includes('data-kind="skill" data-key="'+k+'"'));assert(html.includes(E.DISCIPLINES[k]));}
    assert(html.includes('Requires '+b.primary.name+' (learned) + '+E.DISCIPLINES[b.advanced.skill]+' '+b.advanced.minSkill));
  }
});
test('displayed technique availability follows career training, including unlock and affordability',()=>{
  const s=C.fresh(),id='cassian';s.fighters[id].points=20;
  let a=C.fighter(s,id),b=T.branches(a);
  assert.equal(E.level(a,b.advanced),0);
  assert(E.nextTechnique(a,b.advanced).allowed);
  assert(T.render(a,20).includes('data-kind="technique" data-key="citadel" >Learned · 2 pts'));
  assert(T.render(a,0).includes('data-kind="technique" data-key="citadel" disabled'));
  C.train(s,id,'technique',b.advanced.id);
  a=C.fighter(s,id);
  assert.equal(E.level(a,b.advanced),1);
  assert(T.render(a,C.points(s,id)).includes('data-kind="technique" data-key="citadel" >Practiced · 3 pts'));
  a={...a,skills:{...a.skills,shield:30},techniques:{...a.techniques,citadel:0}};
  assert(!E.nextTechnique(a,b.advanced).allowed);
  assert(T.render(a,20).includes('data-kind="technique" data-key="citadel" disabled'));
  assert(T.render(a,20).includes('Requirement not met'));
});
