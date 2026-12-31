// Local, per-profile practice diary. Only bounded, validated data gets restored.
window.Journey=(()=>{
  'use strict';
  const key=kid=>'pitch-note:days:1:'+(kid?'kid':'adult');
  const storage=new Map();
  const day=()=>window.practice.today();
  const bounded=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;
  const validCourse=(kid,c)=>kid?window.practice.isKid(c):c==='intro'||c==='advanced';
  function load(k){
    if(storage.has(k))return storage.get(k);
    try{return JSON.parse(localStorage.getItem(k))}catch{return null}
  }
  function save(k,value){
    try{localStorage.setItem(k,JSON.stringify(value));storage.delete(k);return true}
    catch{storage.set(k,value);return false}
  }
  function read(kid,today=day()){
    const data=load(key(kid))||{},days={};
    for(let d=today-89;d<=today;d++){
      const r=data[d];
      if(!r||!validCourse(kid,r.c)||!bounded(r.i,11))continue;
      days[d]={c:r.c,i:r.i,studied:r.studied===true,mask:bounded(r.mask,7)?r.mask:0,
        plays:bounded(r.plays,99999)?r.plays:0,wins:bounded(r.wins,99999)?r.wins:0,
        answers:bounded(r.answers,99999)?r.answers:0,drills:bounded(r.drills,1023)?r.drills:0};
    }
    return days;
  }
  // Keep a day's menu fixed. A wrong answer should not change the assignment mid-session.
  function plan(kid,state,course,today=day()){
    const days=read(kid,today);
    const current=days[today];
    // A first visit in an earlier release can have an untouched basic assignment.
    const switchLevel=kid&&current&&course!==current.c&&!(current.studied||current.mask||current.plays||current.answers);
    if(!current||switchLevel){
      const rec=window.Playbook.read(kid),lessons=[];
      const tracks=kid?[course]:[course,course==='intro'?'advanced':'intro'];
      for(const c of tracks){
        const r=state[c];
        for(let i=0;i<12;i++){
          const type=window.Playbook.byLesson[c][i],score=rec.scores[type];
          const overdue=window.practice.due(r,i,today);
          const priority=r.retry.includes(i)?100:overdue?85:score.miss?68:
            score.due&&score.due<=today?56:r.passed.includes(i)&&!window.practice.complete(r,i)?48:
            !window.practice.complete(r,i)?30:10;
          const recent=[1,2,3].find(n=>days[today-n]?.c===c&&days[today-n]?.i===i);
          const weight=priority-(recent?(4-recent)*5:0)-(c===course?0:12)
            -(r.last===i?0:1)-i/100;
          lessons.push({c,i,weight});
        }
      }
      const {c,i}=lessons.sort((a,b)=>b.weight-a.weight)[0];
      days[today]={c,i,mask:0,plays:0,wins:0,answers:0,drills:0};
      save(key(kid),days);
    }
    const row=days[today];
    return {...row,day:today,type:window.Playbook.byLesson[row.c][row.i],days};
  }
  function note(kid,state,course,action,index,ok=true,today=day()){
    const {days,type}=plan(kid,state,course,today),r=days[today];
    if(action==='match'){r.plays++}
    else if(action==='play'){
      r.plays++;
      if(ok){r.wins++;r.drills|=1<<index;if(type===index)r.mask|=4}
    }else{
      if(action==='quiz')r.answers++;
      if(action==='lesson')r.studied=true;
      if(ok&&r.c===course&&r.i===index)r.mask|=action==='quiz'?2:1;
    }
    return save(key(kid),days);
  }
  const sessionKey=kid=>key(kid)+':set';
  // The restart point is a layout, never a partially executed kick or held control.
  function resume(kid,today=day()){
    const a=load(sessionKey(kid));
    if(!a||a.day!==today||!validCourse(kid,a.course)||!(a.solo===null||bounded(a.solo,8)))return null;
    if(!Array.isArray(a.results)||!Array.isArray(a.history)||!a.history.length||a.history.length>5||
      a.results.length>=5||![0,1].includes(a.history.length-a.results.length))return null;
    if(!a.history.every(n=>bounded(n,8)&&(a.solo===null||n===a.solo))||
       !a.results.every(b=>typeof b==='boolean')||!bounded(a.seed,0xffffffff)||!bounded(a.rank,3))return null;
    if(!Array.isArray(a.details)||a.details.length!==a.results.length||
      !a.details.every(x=>x&&bounded(x.seed,0xffffffff)&&bounded(x.rank,3)&&typeof x.live==='boolean'&&
      bounded(x.time,8640000)&&['goal','save','post','wide','tackle','block','cut','offside','practice','won','lost','late'].includes(x.kind)))return null;
    const validCode=c=>c===undefined||(typeof c==='string'&&/^(?:g[0-9]{1,2}|[0-9]{1,2}(?:-[0-9]{1,2}){0,2})$/.test(c));
    if(!validCode(a.teamCode)||!a.details.every(x=>validCode(x.teamCode)))return null;
    return a;
  }
  function checkpoint(s,course,solo,history,results,details){
    const k=sessionKey(s.kid);
    if(results.length===5)return save(k,null);
    return save(k,{day:day(),course,solo,history:[...history],results:[...results],details:[...details],seed:s.seed,rank:s.rank,teamCode:s.teamCode});
  }
  return {plan,note,read,resume,checkpoint,key};
})();
