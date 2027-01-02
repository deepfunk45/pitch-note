// Paired full matches. Change the defensive plan only, keeping the seed,
// level and defensive buttons identical for each triple.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const depth=p=>(p.x-P.left)/m;
function measure(plan){
  let frames=0,deep=0,line=0,regains=0,spot=0,shots=0,goals=0,breaks=0,received=0;
  let beginnerShots=0,beginnerGoals=0;
  for(let i=0;i<12;i++){
    const level=i%3,mode=(i+Math.floor(i/3))%3,wait=.75+i%6*.115;
    const s=F.make(false,level,30,Object.values(Squad.lineup(false)),Math.imul(2654435761,i)+2831);
    F.setTempo(s,1.25);F.setDefense(s,plan);F.start(s);
    const field=s.teams[0].slice(1),backs=field.slice(0,4);
    let move=null,ball=null;
    for(let t=0;t<6600&&s.phase!=='end';t++){
      if(s.phase==='half')F.start(s);
      if(s.phase==='play'){
        if(s.owner===s.user&&s.held>wait){
          const hint=F.suggestion(level?{...s,level:0}:s);
          if(hint||s.held>wait+.32)F.kick(s,hint?.kind||'pass',0);
        }
        s.press=mode===2&&s.possession===1;
        s.contain=mode===1&&s.possession===1;
      }
      const before=s.stats[0].steals;
      const carrier=s.owner?.team===1&&!s.kickoffTaker&&!s.setPiece?s.owner:null;
      const limit=carrier?-Referee.offsideLine(s,1):0;
      const origin=depth(s.ball);
      F.advance(s,1/30);
      // Freeze the line at release, even if the defence retreats on the run.
      if(carrier&&origin>=34&&origin<=69&&s.flight?.through&&s.flight.x<limit){
        breaks++;ball=s.flight;
      }
      if(ball&&s.flight!==ball){
        if(s.owner===ball.receiver&&s.previousPass===ball.from)received++;
        ball=null;
      }
      if(s.stats[0].steals>before&&s.owner?.team===0&&!s.owner.gk){
        regains++;spot+=depth(s.ball);
      }
      if(s.phase!=='play'||s.setPiece||s.possession!==1||s.kickoffTaker){
        move=null;continue;
      }
      move??=s.motionTime;
      // Compare settled lines at midfield. Count a snapshot every 0.1s.
      const x=depth(s.ball);
      if(t%3||x<38||x>62||s.motionTime-move<1.5||s.flight?.restart||
          s.flight&&s.flight.kind!=='pass'||s.owner?.gk)continue;
      frames++;deep+=Math.min(...field.map(depth));
      line+=backs.reduce((total,p)=>total+depth(p),0)/4;
    }
    assert.equal(s.phase,'end');
    shots+=s.stats[1].shots;goals+=s.score[1];
    if(level===0){beginnerShots+=s.stats[1].shots;beginnerGoals+=s.score[1]}
  }
  assert(frames>0&&regains>0);
  return {plan,frames,deep:deep/frames,line:line/frames,regains,spot:spot/regains,shots,goals,breaks,received,beginnerShots,beginnerGoals};
}
const results=F.plans.map(measure);
console.table(results);
const [normal,high,low]=results;
assert(high.deep>normal.deep&&normal.deep>low.deep);
assert(high.line-low.line>2);
