// Observe the receiver before first contact so the trap itself cannot pass
// the movement check. Keep the same inputs across profiles and match speeds.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+file+'.js');

const F=Five,m=PitchScale.unit;
function receive(small,kid,tempo,scene){
  const s=F.make(kid,1,30,small?[]:Object.values(Squad.lineup(kid)),556);
  F.setTempo(s,tempo);
  F.start(s);
  const cpu=scene==='cpu',through=scene==='through',loft=scene==='loft';
  const open=through||loft||scene==='short';
  if(cpu){
    s.phase='half';s.clock=s.seconds;F.start(s);
  }
  const from=s.owner,q=cpu?s.kickoffWing:s.teams[0][small?2:6];
  if(open){
    // A forward diagonal to a stationary teammate in an uncontested lane.
    s.kickoffTaker=null;
    for(const p of s.teams[1])Object.assign(p,{x:850,y:120+p.slot*40});
    Object.assign(q,small?{x:620,y:220}:{x:500+12*m,y:344-5*m});
  }
  const label=JSON.stringify({small,kid,tempo,scene});
  const x=q.x,y=q.y,dx=s.ball.x-x,dy=s.ball.y-y,d=Math.hypot(dx,dy);
  assert.equal(Math.hypot(q.vx,q.vy),0);
  if(cpu){
    for(let i=0;i<60&&!s.flight;i++)F.advance(s,1/120);
  }else{
    assert(F.kick(s,through||loft?scene:'pass',.47,{},q));
    assert.equal(s.user,q);
  }
  assert.equal(s.flight?.receiver,q);
  assert.deepEqual([q.x,q.y],[x,y],'no movement at release');
  let progress=0,steps=0,facing=0,receives=0,inAir=0;
  const tick=1/(120*tempo);
  for(let i=0;i<360&&s.flight?.kind==='pass'&&!receives;i++){
    const oldX=q.x,oldY=q.y;
    F.advance(s,tick,()=>{
      receives++;
      assert(s.owner===q,label+' intended teammate should get the ball');
      if(scene==='short')assert(F.kick(s,'pass',.5,{},from),'one-touch return');
    });
    const distance=Math.hypot(q.x-oldX,q.y-oldY);
    assert(distance<=(small?300:8.4*m)/120+1e-6,label+' receiver jumped');
    if(!receives){
      if(distance>1e-5)steps++;
      if(s.ball.z>0)inAir=Math.max(inAir,Math.hypot(q.x-x,q.y-y));
      progress=through?q.x-x:((q.x-x)*dx+(q.y-y)*dy)/d;
      facing=(q.dx*dx+q.dy*dy)/d;
    }
  }
  assert.equal(receives,1,label);
  assert.equal(s.stats[from.team].completed,1);
  assert(steps>=4&&q.step>0,label+' needs visible strides before first touch');
  if(loft){
    // Give a lofted receiver room to adjust sideways or take a run-up.
    assert(inAir>(small?3:.18*m),label+' move while the ball is in the air');
  }else if(through){
    assert(progress>(small?32:2*m),label+' run into space on a through pass');
  }else{
    assert(progress>(small?6:.4*m)&&progress<d*.35,label+' step towards the ball');
    if(!open)assert(facing>0,label+' face the incoming ball');
  }
  if(scene==='short')assert(s.flight?.from===q&&s.flight.receiver===from);
}
for(const small of [false,true])for(const kid of [false,true])for(const tempo of F.tempos)
  for(const scene of ['kickoff','short','through','loft','cpu'])receive(small,kid,tempo,scene);

// The runner should stay in motion when crossing the lane or running
// straight ahead. The pass preview must agree with the released ball.
for(const tempo of F.tempos)for(const [x,y,speed] of [[24,0,7.25],[0,16,6.8],[0,-14,6.8]]){
  const s=F.make(false,1,30,Object.values(Squad.lineup(false)),556);
  F.setTempo(s,tempo);F.start(s);s.kickoffTaker=null;
  for(const p of s.teams[1])Object.assign(p,{x:850,y:120+p.slot*40});
  const q=s.teams[0][6],start=500+x*m;
  Object.assign(q,{x:start,y:344+y*m,vx:speed*m,vy:0});
  F.aim(s,'pass',.47,{},q);
  const aim=s.aim;
  assert(F.kick(s,'pass',.47,{},q));
  assert.deepEqual([s.flight.x,s.flight.y],[aim.x,aim.y]);
  for(let i=0;i<360&&s.flight?.kind==='pass';i++){
    F.advance(s,1/(120*tempo));
    assert(q.vx>.2*m,'runner should not stop or reverse before reception');
  }
  assert.equal(s.owner,q);
  assert(q.x>start+2*m);
}
console.log('✓ XI and 5v5 receivers meet ground passes, adjust to lobs, run onto through balls and return first-time passes at all match speeds');
