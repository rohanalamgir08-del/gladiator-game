const test=require('node:test'),assert=require('node:assert/strict'),M=require('../economy'),C=require('../career'),V=require('../scout-view'),Can=require('../potential'),E=require('../engine');
const WORLD=C.fresh(1),fresh=()=>structuredClone(WORLD),bad=/undefined|NaN|\bnull\b|\[object/;
test('every tab and order renders, and names are escaped',()=>{
  const s=fresh();C.market(s)[0].name='<b>& x';
  for(const group of Object.keys(V.TABS))for(const sort of Object.keys(V.SORTS)){const html=V.page(s,{...V.start(),group,sort});assert(!bad.test(html),group+' '+sort);assert(!html.includes('<b>& x'));}
});
test('affordable are exactly those the player could sign now without going into debt',()=>{
  for(const money of [0,700,1900]){
    const s=fresh();s.school.money=money;const shown=new Set(V.line(s,V.start()).list.map(x=>x.f.id));
    for(const f of C.market(s)){
      const copy=structuredClone(s),extra=!!C.terms(s,f.id,1).need.extra;let ok=true;
      try{C.sign(copy,f.id,1,{extra});ok=M.spare(copy)>=0;}catch{ok=false;}
      assert.equal(shown.has(f.id),ok,f.name+' with '+money);
      if(ok)assert.equal(V.deal(s,f).left,M.spare(copy),f.name);
    }
  }
});
test('a full school can afford nobody and is told why',()=>{
  const s=fresh();while(C.roster(s).length<C.RULES.rosterMax)C.join(s,C.market(s).sort((a,b)=>M.wage(a)-M.wage(b))[0].id);
  assert.equal(V.line(s,V.start()).list.length,0);assert.match(V.page(s,V.start()),/Your school is full/);
});
test('whoever stepped forward stays until they are no longer in the list',()=>{
  const s=fresh(),view={...V.start(),group:'all'},{list}=V.line(s,view);view.pick=list[2].f.id;
  V.line(s,view);assert.equal(view.pick,list[2].f.id);C.join(s,view.pick);V.line(s,view);assert.equal(view.pick,list[0].f.id);
});
test('how somebody grows is told only once they are scouted',()=>{
  const s=fresh(),f=C.market(s).find(x=>x.age<=23&&x.potential>E.overall(x)+2),name=Can.STYLES[Can.style(f)].name,html=()=>V.page(s,{...V.start(),group:'all',pick:f.id});
  assert(!html().includes(name));f.scouted=true;assert(html().includes(name));
});
