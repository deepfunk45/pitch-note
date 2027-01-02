// Standard XI. Same release timings as passing-input-test, plus a second
// sample of 96 timings. Record the actual shooter, including buffered shots.
// Run this same file in both the baseline and the candidate.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,forward={x:1,y:0};
const mirror=process.argv.includes('--other-side');
for(const [start,count] of [[0,48],[450,96]]){
  const totals={start,count,mirror,linked:0,shots:0,goals:0,shooters:{}};
  for(let i=0;i<count;i++){
    const s=F.make(false,1,30,Object.values(Squad.lineup(false)),Math.imul(i+start,2654435761)+2831);
    F.start(s);F.setTempo(s,1.25);
    let seed=(i+start)*82371;
    const timing=[.9,1.2,1.1].map(t=>{
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return Math.round((t+(i?(seed/4294967296-.5)*.52:0))*60);
    });
    let due=timing[0],n=0,pending;
    function act(kind){
      if(F.kick(s,kind,0,forward)&&s.flight?.kind==='shot'){
        const shirt=s.flight.from.num;
        totals.shooters[shirt]=(totals.shooters[shirt]||0)+1;
      }
    }
    function received(){
      if(pending&&pending.player===s.owner)act(pending.kind);
      pending=null;
    }
    F.kick(s,'pass',0,{},mirror?s.teams[0][7]:null);F.direction(s,1,0);
    for(let frame=0;frame<1020&&s.phase==='play'&&!s.possession&&!s.setPiece;frame++){
      if(frame>=due){
        const shoot=n>=2&&Math.hypot(P.right-s.ball.x,P.mid-s.ball.y)<=22*m;
        const kind=shoot?'shoot':'pass';
        if(s.flight?.kind==='pass')pending={kind,player:s.flight.receiver};
        else act(kind);
        if(shoot){F.direction(s,0,0);due=Infinity}
        else due=frame+timing[Math.min(++n,2)];
      }
      F.advance(s,1/60,received);
      if(s.stats[0].shots&&s.owner)break;
    }
    totals.linked+=+(s.stats[0].completed>=3);
    totals.shots+=s.stats[0].shots;totals.goals+=s.score[0];
  }
  assert.equal(totals.shots,Object.values(totals.shooters).reduce((a,b)=>a+b,0));
  console.log(totals);
}
