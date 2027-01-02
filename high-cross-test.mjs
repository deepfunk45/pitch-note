// Curved XI deliveries. Exercise the real release, swept impact, reception,
// a buffered finish and the ordinary controls after an aerial challenge.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+name+'.js');
const F=Five,g=PitchScale,m=g.unit,dt=1/120;
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
function game(seed=0,kid=false,level=0){
  const s=F.make(kid,level,45,Object.values(Squad.lineup(kid)),Math.imul(seed+1,2654435769));
  F.start(s);return s;
}
function corner(seed,side,kid=false,level=0){
  const s=game(seed,kid,level),from=s.teams[1][3];
  Object.assign(s,{owner:null,kickoffTaker:null,lastTouch:from,possession:1,
    flight:{from,kind:'shot',vx:190,vy:0,vz:0,elapsed:1,drag:0}});
  Object.assign(s.ball,{x:g.right+s.radius+g.halfLine-.1,y:g.mid+side*18*m,z:0});
  F.advance(s,.81);
  assert.equal(s.setPiece?.kind,'corner');return s;
}
function deliver(s,power,shoot){
  F.aim(s,'loft',power);const plan=s.aim;
  assert(F.kick(s,'loft',power));
  const f=s.flight,b=s.ball,q=f.receiver;
  for(const key of ['x','y','duration','vx','vy','vz','wz'])near(f[key],plan[key]);
  const end=BallPhysics.sample(b,f,f.duration);
  near(end.x,f.x);near(end.y,f.y);near(end.z,0);
  assert(Math.hypot(f.vx,f.vy)<=30*m+1e-6);
  if(f.meet?.height){
    const at=BallPhysics.sample(b,f,f.meet.time);
    near(at.x,f.meet.x);near(at.y,f.meet.y);near(at.z/m,f.meet.height);
    assert(at.vz<0&&f.meet.time<f.duration);
  }
  let attempt,peak=0;
  const finish=()=>{
    if(s.owner!==q)return;
    const z=b.z;
    F.aim(s,'shoot',.83);const plan=s.aim;
    assert(F.kick(s,'shoot',.83));attempt=s.flight;
    for(const key of ['x','y','vx','vy','vz'])near(attempt[key],plan[key]);
    near(b.z,z);near(q.strike.height,b.z/m);
  };
  for(let tick=0;tick<375&&s.flight===f&&!f.bounces;tick++){
    F.advance(s,dt,shoot?finish:null);
    const j=q.leap;
    if(!j)continue;
    near(j.z,Math.max(0,4.905*j.time*(j.duration-j.time)));
    assert(j.z<=j.peak+.0001&&j.peak<.5);
    if(j.z>0){
      peak=Math.max(peak,j.z);
    }
  }
  const rival=s.teams[1].find(p=>p.leap?.z>0&&Math.hypot(p.x-q.x,p.y-q.y)<1.2*m);
  return {s,q,f,peak,attempt,rival,z:b.z/m};
}
// A leap moves the whole contact volume. A substep of a rebound must
// start at the interpolated height, with no extra reach on the ground.
{
  const q={x:500,y:g.mid,reach:.9*m,team:1},s={players:[q],radius:g.ball};
  const b={...q,z:1.96*m};
  assert.equal(Impact.first(s,b,b),null);
  q.leap={oz:.12,z:.24};
  const h=Impact.first(s,b,b,.25,.5);
  assert.equal(h.part,'head');near(h.t,.5);near(h.nz,1);
  q.leap={oz:.12,z:0};
  assert.equal(Impact.first(s,b,b),null);
}
// A blocked shot rebounds off a moving player. The impulse includes the
// velocity at take-off, not just the change in the height of the collider.
function rebound(vz){
  const s=game(),q=s.teams[1][3],from=s.teams[0][9];
  for(const p of s.players){p.x=p.ox=200;p.y=p.oy=g.mid}
  Object.assign(q,{x:500,ox:500,leap:{z:.24,oz:.24-vz*dt,vz}});
  Object.assign(s.ball,{x:500-.04*m,y:g.mid,z:2.04*m});
  Object.assign(s,{owner:null,kickoffTaker:null,lastTouch:from,
    flight:{from,kind:'shot',vx:14*m,vy:0,vz:-10*m,elapsed:.5,drag:.065}});
  BallPhysics.step(s,dt,{message:()=>{}});
  assert.equal(s.flight.kind,'loose');assert.equal(s.lastTouch,q);
  assert.equal(s.stats[1].blocks,1);
  return s.flight.vz/m;
}
const down=rebound(-1),still=rebound(0),up=rebound(1);
assert(up>still&&still>down);
// No jump on a switch from midfield. A short, low cross remains playable
// on the volley. A high one can be headed or brought down and carried.
{
  const s=game();
  assert(F.kick(s,'loft',1,{},s.teams[0][8]));
  assert(!s.flight.meet?.height);
}
for(const kid of [false,true])for(const level of [0,1,2]){
  const s=game(401,kid,level);F.practice(s,'loft');
  const low=deliver(s,.1,true);
  assert(low.attempt&&low.z>0&&low.z<1.22&&!low.peak);
  const a=game(401,kid,level);F.practice(a,'loft');
  const high=deliver(a,1,false);
  assert.equal(a.owner,high.q);
  assert(high.peak>.1&&high.z>1.78&&a.ballControl.header);
  const q=high.q,vx=q.vx,vy=q.vy;
  F.direction(a,1,0);F.advance(a,dt);
  near(q.vx,vx);near(q.vy,vy);
  assert(a.ball.z/m<high.z&&a.ball.z>0);
  F.advance(a,.48);
  assert(!q.leap&&q.vx>vx);
  if(level<2){assert.equal(a.owner,q);near(a.ball.z,0)}
}
// Both flags: a runner and his marker can jump independently. Either
// side may touch it first. Only an actual reception enables a finish.
for(const power of [.55,.82,1])for(const seed of [0,2,5,31]){
  const [a,b]=[-1,1].map(side=>deliver(corner(seed,side),power,true));
  near(a.z,b.z);near(a.peak,b.peak);
  assert.equal(Boolean(a.attempt),Boolean(b.attempt));
  if(a.attempt){
    near(a.attempt.vx,b.attempt.vx);near(a.attempt.vy,-b.attempt.vy);
    near(a.attempt.vz,b.attempt.vz);
    assert.equal(!!a.q.strike.head,!!a.s.ballControl.header);
    const v=Math.hypot(a.attempt.vx,a.attempt.vy)/m;
    assert(a.q.strike.head?v>=9&&v<24:v>20);
  }
  if(power===.82&&seed===2){
    assert(a.attempt&&a.peak>.15&&a.rival&&a.z>1.78);
    assert(Math.abs(a.q.leap.z-a.rival.leap.z)>.005);
  }
  if(power===.55&&seed===31){
    assert(!a.attempt&&a.s.owner?.team===1&&a.s.ballControl.header);
  }
}
console.log('✓ XI dropping crosses, standing and jumping headers, shoulder duels, first touch, landing, both flanks and profiles');
