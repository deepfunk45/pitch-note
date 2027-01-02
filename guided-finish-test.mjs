// Follow easy-mode suggestions with a neutral tap. These fixed routes
// check accessibility and a repeatable finish, not live-player win rates.
// GUIDED_GRID=1 exercises the two slower release timings as well.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,seeds=process.env.GUIDED_GRID==='1'?6:4;
const bins=[16,20,24,Infinity].map(limit=>({limit,shots:0,goals:0}));

function play(kid,plan,seed){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),Math.imul(2654435761,seed)+2831);
  F.setTempo(s,1.25);F.setPlan(s,plan);F.start(s);
  const wait=.75+seed*.115;
  let shot=null,scored=false,attempted=false;
  for(let frame=0;frame<6600&&s.phase!=='end';frame++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
      const hint=F.suggestion(s);
      if(hint||s.held>wait+.32){
        const open=!s.drill&&!s.setPiece&&!s.kickoffTaker&&!s.ballControl?.corner;
        const kicked=F.kick(s,hint?.kind||'pass',0);
        if(kicked&&open&&hint?.kind==='shoot'&&s.flight.kind==='shot'){
          const range=Math.hypot(P.right-s.ball.x,P.mid-s.ball.y)/P.unit;
          const bin=bins.find(b=>range<b.limit);
          bin.shots++;attempted=true;
          shot={bin,flight:s.flight,score:s.score[0]};
        }
      }
    }
    F.advance(s,1/30);
    if(!shot)continue;
    // Count an immediate deflection into the net, but not a new shot
    // after another player gains control or the game restarts.
    if(s.score[0]>shot.score){
      shot.bin.goals++;scored=true;shot=null;
    }else if(s.phase!=='play'||(s.flight!==shot.flight&&s.flight?.shotBy!==shot.flight.from)){
      shot=null;
    }
  }
  assert.equal(s.phase,'end');
  return {attempted,scored};
}

const results=[];
for(const kid of [true,false])for(const plan of F.plans){
  const games=Array.from({length:seeds},(_,i)=>play(kid,plan,i));
  results.push({kid,plan,games:seeds,withShot:games.filter(g=>g.attempted).length,
    withGoal:games.filter(g=>g.scored).length});
}
console.log('Guided XI open play',results);
console.log('Goals/shots by range (m)',bins.map(({goals,shots},i)=>
  ['<16','16–20','20–24','24+'][i]+' '+goals+'/'+shots).join(', '));
for(const r of results){
  assert(r.withShot>r.games/2&&r.withGoal>0,'Easy XI needs accessible shots and goals '+JSON.stringify(r));
}
const shots=bins[0].shots+bins[1].shots,goals=bins[0].goals+bins[1].goals;
assert(goals>0&&goals<shots,'Guided shots from under 20 m scored '+goals+'/'+shots);
