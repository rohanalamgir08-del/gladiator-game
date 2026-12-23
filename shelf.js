/* Careers put aside while another one is played. The current career stays in localStorage, where it always was;
   the others go to IndexedDB, which has room for them. Every function returns a promise. */
const Shelf=(function(){
  'use strict';
  const NAME='bronze-banner-shelf',STORE='careers',MOST=5;
  const open=()=>new Promise((done,fail)=>{
    const ask=indexedDB.open(NAME,1);
    ask.onupgradeneeded=()=>ask.result.createObjectStore(STORE,{keyPath:'id',autoIncrement:true});
    ask.onsuccess=()=>done(ask.result);ask.onerror=()=>fail(ask.error);
  });
  // Runs one request, and answers only once it is safely stored.
  async function run(mode,fn){
    const db=await open();
    try{return await new Promise((done,fail)=>{
      const t=db.transaction(STORE,mode),ask=fn(t.objectStore(STORE));
      t.oncomplete=()=>done(ask.result);t.onerror=t.onabort=()=>fail(t.error||ask.error);
    });}finally{db.close();}
  }
  const all=()=>run('readonly',x=>x.getAll());
  // [{id, name, line, saved}], latest first, without the careers themselves.
  const list=async()=>(await all()).map(({id,name,line,saved})=>({id,name,line,saved})).sort((a,b)=>b.saved-a.saved);
  // swap: another career leaves the shelf right after, so there may be one too many for a moment.
  async function put(name,line,text,swap=false){
    if(!swap&&(await list()).length>=MOST)throw Error('There is room for '+MOST+' careers put aside. Delete one first.');
    return run('readwrite',x=>x.add({name,line,text,saved:Date.now()}));
  }
  const read=async id=>(await run('readonly',x=>x.get(id)))?.text;
  const remove=id=>run('readwrite',x=>x.delete(id));
  return {MOST,list,put,read,remove};
})();
