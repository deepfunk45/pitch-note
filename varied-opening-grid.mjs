// Paired XI validation with separate match seeds and independent dwell
// durations per possession, alternating the opening outlet. No defensive input.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
     'body-physics','net-physics','five'])await import('./'+n+'.js');
const samples=[],F=Five,members=Object.values(Squad.lineup(false)),first=10100,count=48;
const keys=['goals','shots','passes','completed','saves','parries','corners'];
for(let i=0;i<count;i++){
  const seed=Math.imul(first+i,2654435761)+2831;
  let timer=Math.imul(first+i,82371)>>>0;
  function next(){
    timer=(Math.imul(timer,1664525)+1013904223)>>>0;
    return .75+timer/4294967296*.575;
  }
  const s=F.make(false,1,30,members,seed);
  F.start(s);F.setTempo(s,1.25);
  let wait=next(),opposite=i%2,firstAction=true;
  let restart=null;
  const corners=[0,0];
  for(let n=0;n<6500&&s.phase!=='end';n++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
      const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0});
      if(hint||s.held>wait+.32){
        const receiver=firstAction&&opposite?(s.bySlot?.[0]??s.teams[0])[7]:null;
        if(F.kick(s,hint?.kind||'pass',0,{},receiver)){
          firstAction=false;wait=next();
        }
      }
    }
    F.advance(s,1/30);
    if(s.setPiece!==restart){
      restart=s.setPiece;
      if(restart?.kind==='corner')corners[restart.team]++;
    }
  }
  assert.equal(s.phase,'end');
  samples.push({i,opposite,seed,sides:s.stats.map((a,t)=>({...a,goals:s.score[t],corners:corners[t]}))});
}
for(const side of [0,1])for(const outlet of [0,1,null]){
 const group=samples.filter(r=>outlet===null||r.opposite===outlet);
 console.log(JSON.stringify({side,outlet,matches:group.length,
   ...Object.fromEntries(keys.map(k=>[k,group.reduce((n,row)=>n+row.sides[side][k],0)]))}));
}
