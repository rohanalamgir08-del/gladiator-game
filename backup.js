/* Keeping careers safe: backup files the player saves, the copies the game makes by itself, and room for a career
   that has outgrown localStorage. Copies are in IndexedDB, in a database of their own. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Backup=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  /* ---- Backup files ----
     One career as text: {game, format, saved, name, career}. A bare career is read too. */
  const GAME='Bronze & Banner',FORMAT=1;
  const wrap=(name,text,saved=Date.now())=>'{"game":'+JSON.stringify(GAME)+',"format":'+FORMAT+',"saved":'+saved+',"name":'+JSON.stringify(name)+',"career":'+text+'}';
  // The career inside a file, as text, and when the file was made (null if it does not say).
  function unwrap(text){
    let x=null;try{x=JSON.parse(text);}catch{}
    if(x?.game===GAME&&x.format>FORMAT)throw Error('This backup comes from a newer version of the game. Reload the page to update the game, then try again.');
    if(x?.game===GAME&&x.career&&typeof x.career==='object')return {text:JSON.stringify(x.career),saved:Number.isFinite(x.saved)?x.saved:null};
    if(x&&Number.isInteger(x.version))return {text,saved:null};
    throw Error('This file is damaged, or is not a Bronze & Banner backup.');
  }
  // "School of Dawn", 302, 5 becomes bronze-banner-school-of-dawn-year-302-week-5.json.
  const fileName=(name,year,week)=>'bronze-banner-'+(name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'career')+'-year-'+year+'-week-'+week+'.json';
  // Hands a file to the player: the share sheet on a phone that takes such files, a download elsewhere.
  // Answers whether it was handed over; false means the player closed the share sheet.
  async function give(name,text){
    const file=new File([text],name,{type:'application/json'});
    if(matchMedia('(pointer: coarse)').matches&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file]});return true;}
      catch(err){if(err.name==='AbortError')return false;}
    }
    const url=URL.createObjectURL(file),a=document.createElement('a');
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    return true;
  }

  /* ---- Automatic copies ----
     about: {key, uid, kind, week, name, line, saved}, without the career. texts: the careers, by the same key.
     uid tells careers apart. kind: 'week', 'year' (the first week of a year) or 'update' (before a new version
     of the game opened the career). */
  const KEEP={week:2,year:2,update:1},CAREERS=8;
  // The keys of the copies that newer ones have replaced, and of careers not played for longest.
  function spare(list){
    const newest=[...list].sort((a,b)=>b.saved-a.saved||b.week-a.week),uids=[...new Set(newest.map(x=>x.uid))].slice(0,CAREERS),seen={};
    return newest.filter(x=>!uids.includes(x.uid)||(seen[x.uid+x.kind]=(seen[x.uid+x.kind]||0)+1)>KEEP[x.kind]).map(x=>x.key);
  }
  const NAME='bronze-banner-copies',NOW='now';
  const open=()=>new Promise((done,fail)=>{
    const ask=indexedDB.open(NAME,1);
    ask.onupgradeneeded=()=>{ask.result.createObjectStore('about',{keyPath:'key'});ask.result.createObjectStore('texts');};
    ask.onsuccess=()=>done(ask.result);ask.onerror=()=>fail(ask.error);
  });
  // Answers only once everything is safely stored. fn may return a request, whose result is the answer.
  async function run(mode,fn){
    const db=await open();
    try{return await new Promise((done,fail)=>{
      const t=db.transaction(['about','texts'],mode),ask=fn(t.objectStore('about'),t.objectStore('texts'));
      t.oncomplete=()=>done(ask?.result);t.onerror=t.onabort=()=>fail(t.error||ask?.error||Error('Storage is not available.'));
    });}finally{db.close();}
  }
  const drop=(about,texts,keys)=>{for(const k of keys){about.delete(k);texts.delete(k);}};
  function keep(info,text){
    const x={...info,key:info.uid+':'+info.kind+':'+info.week,saved:Date.now()};
    return run('readwrite',(about,texts)=>{
      about.put(x);texts.put(text,x.key);
      const all=about.getAll();all.onsuccess=()=>drop(about,texts,spare(all.result));
    });
  }
  // Latest first.
  const list=async()=>(await run('readonly',about=>about.getAll())).sort((a,b)=>b.saved-a.saved);
  const read=key=>run('readonly',(about,texts)=>texts.get(key));
  const forget=uid=>run('readwrite',(about,texts)=>{const all=about.getAll();all.onsuccess=()=>drop(about,texts,all.result.filter(x=>x.uid===uid).map(x=>x.key));});

  /* ---- The career being played, when it no longer fits in localStorage ---- */
  const stash=text=>run('readwrite',(about,texts)=>{texts.put(text,NOW);});
  const stashed=()=>read(NOW);
  const unstash=()=>run('readwrite',(about,texts)=>{texts.delete(NOW);});
  return {wrap,unwrap,fileName,give,spare,keep,list,read,forget,stash,stashed,unstash};
});
