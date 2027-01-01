/* Retired physique mechanic. Kept only for old standalone tools and tests.
   Main-game artwork uses the canonical muscular frame directly. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Body=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const standard={name:'Muscular',price:{}};
  return {TYPES:{muscular:standard},USUAL:{},of:()=> 'muscular',type:()=>standard};
});
