// Check the instant of contact separately from the subsequent turn.
// A new stick direction is not allowed to drag the pass to its target.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const near=(a,b)=>assert(Math.abs(a-b)<.001,a+' differs from '+b);
function meet(kid,level,tempo,kind,x,y,dash=false,instantly=false){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),282);
  F.setTempo(s,tempo);F.start(s);s.kickoffTaker=null;
  for(const q of s.teams[1])Object.assign(q,{x:840,y:150+q.slot*28});
  const p=s.teams[0][6];
  Object.assign(p,{x:500+13*m,y:P.mid});
  assert(F.kick(s,kind,0,{},p));
  const release=[s.flight.vx,s.flight.vy];
  F.direction(s,x,y);s.dash=dash;
  let t=0;
  while(s.flight&&s.phase==='play'&&t++<420)F.advance(s,1/(120*tempo));
  assert.equal(s.owner,p);
  const contact=[s.ball.x,s.ball.y,s.ball.z,p.x,p.y,t];
  const face=[p.dx,p.dy];
  if(instantly){
    assert(F.kick(s,'pass',.47,{},s.teams[0][9]));
    assert.equal(s.flight.from,p);
    assert.deepEqual([s.ball.x,s.ball.y,s.ball.z],contact.slice(0,3));
    return;
  }
  const b=s.ball;
  for(let i=0;i<27;i++){
    F.advance(s,1/(120*tempo));
    assert(s.owner===p);
    const gap=Math.hypot(b.x-p.x,b.y-p.y)/m;
    assert(gap>.42&&gap<1.1,'trap cut through the standing leg or teleported');
    assert(Math.hypot(b.vx-p.vx,b.vy-p.vy)/m<13);
  }
  return {release,contact,face,dx:(b.x-p.x)/m,dy:(b.y-p.y)/m,heading:[p.dx,p.dy],arc:s.ballControl.arc};
}
let scenarios=0;
for(const kid of [false,true])for(const tempo of F.tempos)for(const level of [0,1,2]){
  for(const kind of ['pass','through']){
    const run=(...v)=>meet(kid,level,tempo,kind,...v);
    const straight=run(1,0),still=run(0,0),dead=run(.15,0),sprint=run(1,0,true);
    assert.equal(still.arc,undefined);assert.equal(dead.arc,undefined);
    assert(straight.dx>0&&straight.heading[0]>.95);
    assert(sprint.dx>straight.dx);
    if(kind==='through')assert(straight.face[0]>.7,'do not turn a sprint into backpedalling');
    for(const side of [-1,1]){
      const turn=run(0,side);
      assert(turn.dy*side>.6&&turn.face[1]*side>.7);
      assert(turn.heading[1]*side>.95);
      near(turn.dx,0);
      for(const a of [turn,straight,sprint]){
        assert.deepEqual(a.release,still.release);
        assert.deepEqual(a.contact,still.contact);
      }
      run(0,side,false,true);
      scenarios++;
    }
  }
}
console.log('✓ '+scenarios+' directional first touches, both feet, same contact, moving through balls and one-touch returns');
