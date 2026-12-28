/* Expressions: what somebody's face shows. A temper gives each fighter a face of their own on ordinary days, and what is
   going on in their career changes it for a while, in the way of that temper. art.js draws it: a face that has a painting
   of the expression shows that, and any other one moves its brows and the corners of the mouth by a pixel or two.
   Nothing is stored: an expression follows from the career as it stands. It never touches a fight. No randomness, no browser. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./people.js'),require('./temper.js'),require('./morale.js'));
  else root.Expression=factory(root.Arena,root.People,root.Temper,root.Morale);
})(typeof globalThis!=='undefined'?globalThis:this,function(E,P,Temper,Mood){
  'use strict';
  /* What can be painted for a face, as a whole portrait of the same person (faces in art/portraits/pieces.json). Five are
     enough for everything below. */
  const LOOKS={
    soft:'a relaxed smile with the mouth closed',
    grin:'a broad, real smile that shows the upper teeth',
    fierce:'furrowed brows, an intense stare and a tight mouth',
    guarded:'narrowed, watchful eyes and a closed, level mouth',
    low:'a discouraged face, with heavy eyelids and the corners of the mouth down'
  };
  /* looks: the paintings that will do, best first. For a face without one of them: brow tilts the brows, down towards the
     nose below zero, and smile bends the mouth, down below zero. */
  const FACES={
    // Ordinary days.
    composed:{name:'Composed',looks:[],brow:-.8,smile:0},
    warm:{name:'Calm',looks:[],brow:.6,smile:.6},
    bright:{name:'Enthusiastic',looks:['grin','soft'],brow:1,smile:1.3},
    deadpan:{name:'Deadpan',looks:[],brow:0,smile:0},
    cocky:{name:'Cocky',looks:['grin','soft'],brow:-.5,smile:1.4},
    guarded:{name:'Guarded',looks:['guarded'],brow:-.6,smile:-.6},
    kind:{name:'Warm',looks:['soft'],brow:1,smile:.9},
    fierce:{name:'Fierce',looks:['fierce'],brow:-1.9,smile:-1},
    // While something is going on.
    sure:{name:'Confident',looks:['soft'],brow:-.5,smile:.8},
    happy:{name:'Happy',looks:['grin','soft'],brow:.6,smile:1.6},
    focused:{name:'Focused',looks:['fierce','guarded'],brow:-1.5,smile:-.4},
    frustrated:{name:'Frustrated',looks:['fierce'],brow:-1.7,smile:-1.2},
    discouraged:{name:'Discouraged',looks:['low'],brow:1.5,smile:-1.3},
    displeased:{name:'Displeased',looks:['guarded','fierce'],brow:-.9,smile:-1.2},
    uneasy:{name:'Apprehensive',looks:['low','guarded'],brow:1.2,smile:-.6},
    content:{name:'Content',looks:['soft'],brow:.4,smile:.9},
    wistful:{name:'Wistful',looks:['low'],brow:1,smile:-.6}
  };
  // The face of each temper on ordinary days, and how it takes things. What is not named here is in USUAL.
  const USUAL={title:'happy',rival:'focused',hurt:'uneasy',losing:'discouraged',unhappy:'displeased',winning:'sure',rested:'content',missing:'wistful'};
  const WAYS={
    proud:{day:'composed',losing:'frustrated'},
    humble:{day:'warm',winning:'kind',unhappy:'discouraged'},
    eager:{day:'bright',winning:'bright'},
    dry:{day:'deadpan',title:'content'},
    boastful:{day:'cocky',winning:'cocky',losing:'frustrated'},
    wary:{day:'guarded'},
    gentle:{day:'kind',winning:'kind',unhappy:'discouraged'},
    fiery:{day:'fierce',losing:'frustrated',hurt:'frustrated',unhappy:'frustrated'}
  };
  /* When things count. title: weeks a new title is felt. ahead: weeks before a match with a rival. run: wins or losses in a
     row, and lately: weeks after the last of them. hurt: weeks after a knockout. proven: the share of wins with which
     somebody looks back content. */
  const RULES={title:4,ahead:1,run:3,lately:12,hurt:6,proven:.55};
  const run=f=>{const first=f.recent[0]?.[2],end=f.recent.findIndex(r=>r[2]!==first);return [first,end<0?f.recent.length:end];};
  const active=b=>b.status==='booked';
  /* What is going on: [a key of USUAL, why in words], or null on ordinary days. The most pressing thing comes first.
     s: the save, or null where there is none, such as in Fight now. */
  function cause(s,f){
    if(f.status==='retired'){const n=P.bouts(f);return !n||f.record.win/n>=RULES.proven?['rested','']:['missing',''];}
    if(s){
      const won=f.marks.some(m=>(m[0]==='laurel'||m[0]==='torque')&&m[1]!==null&&m[1]<=s.week&&s.week-m[1]<=RULES.title);
      if(won)return ['title','has just won a title'];
      for(const b of s.bookings)if(active(b)&&b.week>=s.week&&b.week-s.week<=RULES.ahead&&(b.fighterId===f.id||b.opponentId===f.id)){
        const foe=b.fighterId===f.id?b.opponentId:b.fighterId;
        if(P.grudge(f,foe)&&s.fighters[foe])return ['rival','is about to face '+s.fighters[foe].name+' again'];
      }
    }
    const [result,n]=run(f),last=f.recent[0],since=s&&last?s.week-last[0]:0,turn=f.turn?.[0];
    if(last&&result==='loss'&&last[3]==='knockout'&&since<=RULES.hurt)return ['hurt','is getting over a knockout'];
    if(turn==='slump')return ['losing','is in a slump'];
    if(result==='loss'&&n>=RULES.run&&since<=RULES.lately)return ['losing','has lost '+n+' in a row'];
    if(s&&f.schoolId===s.school.id&&Mood.band(f).tone==='low')return ['unhappy','is unhappy at your school'];
    if(turn)return ['winning','is having the time of a career'];
    if(result==='win'&&n>=RULES.run&&since<=RULES.lately)return ['winning','has won '+Math.max(n,f.streak)+' in a row'];
    return null;
  }
  // The expression of somebody now: {key, name, looks, brow, smile, why}. why is empty on ordinary days.
  function of(f,s=null){
    const way=WAYS[Temper.of(f)],[what,why]=cause(s,f)||['day',''],key=way[what]||USUAL[what];
    return {key,...FACES[key],why};
  }
  return {LOOKS,FACES,USUAL,WAYS,RULES,cause,of};
});
