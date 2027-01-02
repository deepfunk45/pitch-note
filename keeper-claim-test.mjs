import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
// Team names the defending end. Both directions use the same local coordinates.
function setup(team,level=0,side=1,kid=false){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),711);
  F.start(s);
  const goal=team?P.right:P.left,dir=team?-1:1;
  const depth=p=>(p.x-goal)*dir/m;
  const place=(p,x,y,v=0)=>Object.assign(p,{x:goal+dir*x*m,y:P.mid+side*y*m,vx:dir*v*m,vy:0});
  const def=s.teams[team],atk=s.teams[1-team],g=def[0],cb=def[2],a=atk[6],q=atk[9];
  for(const p of def.slice(1))place(p,40+p.slot,(p.slot-5)*4);
  for(const p of atk.slice(1))place(p,72+p.slot,(p.slot-5)*4);
  place(g,3,0);place(cb,7,23);place(a,30,13);place(q,15,2);
  place(s.ball,29.4,13);
  Object.assign(s,{possession:a.team,owner:a,lastTouch:a,kickoffTaker:null,user:a,held:.72});
  BallControl.acquire(s,a,null,true);
  function through(power){
    assert(!Referee.isOffside(s,a,q));
    assert(F.kick(s,'through',power,{},q));
    if(!team)s.user=cb;
  }
  function loose(x=8,y=2,v=-1){
    place(s.ball,x,y,v);
    s.user=team?q:cb;
    s.flight={kind:'loose',from:a,receiver:null,vx:s.ball.vx,vy:s.ball.vy,vz:0,elapsed:0};
    s.owner=null;
  }
  return {s,g,cb,a,q,place,depth,through,loose};
}
function advance({s,g},limit=3){
  for(let i=0;i<limit*120&&s.phase==='play'&&!s.owner;i++){
    F.advance(s,1/120);
    assert(Math.hypot(g.vx,g.vy)<=5.2*m+1e-6);
  }
  return s.owner;
}
function diagonal(u,x=36,y=21,d=10,w=-3,v=-6){
  u.place(u.a,x,y);u.place(u.s.ball,x-.6,y);u.place(u.q,d,w,v);
  u.through(1);
}
// CLAIM_GRID=1 logs a fixed set of close through balls and uncontested
// rebounds at both ends for comparison across versions.
if(process.env.CLAIM_GRID==='1')for(const team of [0,1]){
  let claims=0,advanced=0,rebounds=0;
  for(const x of [23,30,36])for(const y of [5,13,21])
    for(const d of [10,12,14])for(const w of [-3,0,3])for(const v of [-6,0]){
      const u=setup(team);
      diagonal(u,x,y,d,w,v);
      if(advance(u)===u.g){
        claims++;
        if(u.depth(u.g)>3.5)advanced++;
      }
    }
  for(const d of [6,8,10])for(const w of [-3,0,3])for(const v of [-2,0])
    for(const own of [false,true]){
      const u=setup(team);
      u.place(u.q,25,0);u.loose(d,w,v);
      if(own){u.s.possession=team;u.s.flight.from=u.s.lastTouch=u.cb}
      if(advance(u,2.5)===u.g)rebounds++;
    }
  console.log({team,through:162,claims,advanced,loose:36,rebounds});
}
for(const team of [0,1])for(const level of [0,1,2])for(const side of [-1,1]){
  const u=setup(team,level,side),{s,g,depth}=u;
  diagonal(u);
  F.advance(s,.8);
  const read=FiveAI.target(s,g);
  assert(depth(read)>4);
  const f=s.flight;
  s.flight={...f,x:500,y:P.top,receiver:u.a};
  assert.deepEqual(FiveAI.target(s,g),read,'use the visible roll, not the chosen target');
  s.flight=f;
  assert.equal(advance(u),g);
  assert(!g.feetOnly&&depth(g)>4&&depth(g)<13);
  assert(Math.hypot(s.ball.x-g.x,s.ball.y-g.y)<=g.reach+s.radius+.001);
  assert.equal(s.stats[team].saves,0);
  // A pass the runner is first to reach still sets up a shot.
  const clear=setup(team,level,side);
  clear.through(.55);
  assert.equal(advance(clear),clear.q);
}
for(const team of [0,1]){
  // A stationary ball in the box deserves attention even when the last
  // deflection came off one of the keeper's own defenders.
  for(const own of [true,false]){
    const u=setup(team,0,1,true),{s,q,g,cb,depth}=u;
    u.place(q,25,0);u.loose(8,3,0);
    if(own){s.possession=team;s.flight.from=s.lastTouch=cb}
    assert.equal(advance(u,2.4),g);
    assert(!g.feetOnly&&depth(g)>6);
  }
  // A runner reaching the ball first forces a change of plan. Leave
  // enough time for the keeper to brake before checking the retreat.
  const u=setup(team),{s,q,g,depth}=u;
  u.place(q,25,0);u.loose();
  F.advance(s,1.15);
  const direction=team?-1:1;
  assert(depth(g)>4&&direction*g.vx>3*m);
  u.place(q,10,2,-3);
  assert(depth(FiveAI.target(s,g))<2);
  F.advance(s,.35);
  assert(direction*g.vx<0);
  assert.equal(advance(u),q);

  const h=setup(team);
  h.loose();h.s.flight.elapsed=.4;
  const comesOut=()=>h.depth(FiveAI.target(h.s,h.g))>4;
  assert(comesOut());
  h.place(h.cb,9,2);
  assert(!comesOut(),'a covering defender can collect');
  h.place(h.cb,7,23);
  const roll=h.s.flight;
  for(const restart of ['corner','penalty','freeKick']){
    h.s.flight={...roll,restart};assert(!comesOut());
  }
  h.s.flight={...roll,noHandsFor:h.g};assert(!comesOut());
  h.s.flight=roll;h.s.drill='through';assert(!comesOut());
  h.s.drill=null;h.s.ball.z=2*m;assert(!comesOut());
  h.place(h.s.ball,17,0);h.s.ball.z=0;
  assert(!comesOut(),'do not chase a ball outside the area');
}
console.log('✓ XI keeper claims, weighted through balls, delayed retreat, cover and excluded restarts');
