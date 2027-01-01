// Compare analytic predictions with actual trajectories and game outcomes.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five,B=BallPhysics,P=PitchScale,m=P.unit,r=P.ball,dt=1/120;
function make(kid=false,seed=101){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),seed);
  F.start(s);return s;
}
function fire(team,x,y,z=0,v=25,vz=0){
  const s=make(),p=s.teams[team][9];
  s.owner=null;s.lastTouch=p;s.possession=team;
  Object.assign(s.ball,{x:team?1000-x:x,y:P.mid+y*m,z:z*m});
  s.flight={from:p,kind:'shot',vx:(team?-v:v)*m,vy:0,vz:vz*m,elapsed:0,drag:.065};
  return s;
}
const near=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol,x+' vs '+y);
const energy=f=>f.vx**2+f.vy**2+f.vz**2+2/3*r*r*(f.wx**2+f.wy**2+f.wz**2);
for(const kid of [true,false]){
  for(const x of [-1,0,1]){
    const s=make(kid);
    F.practice(s,'fk');
    const b={...s.ball};
    F.aim(s,'shoot',.6,{x});
    const a=s.aim;
    const target=B.sample(b,a,a.duration);
    near(target.x,a.x);near(target.y,a.y);near(target.z,a.goalZ);
    const half=B.sample(b,a,a.duration/2);
    if(x)assert(x*((a.y+b.y)/2-half.y)>2*m);
    F.kick(s,'shoot',.6,{x});
    near(s.flight.wz,a.wz);
    assert(s.lastShotKmh>=70&&s.lastShotKmh<85);
    for(let i=1;i<=120;i++){
      const p=B.sample(b,a,i*dt);
      F.advance(s,dt);
      near(s.ball.x,p.x);near(s.ball.y,p.y);near(s.ball.z,p.z);
    }
  }
  const s=make(kid);
  F.practice(s,'loft');F.kick(s,'loft',.55);
  assert(s.flight.wz);
  const p=B.sample(s.ball,s.flight,s.flight.duration);
  near(p.x,s.flight.x);near(p.y,s.flight.y);near(p.z,0);
  const volley=make(kid);
  Object.assign(volley.ball,{x:P.right-.8*m,y:P.mid+P.corner,z:1.78*m});
  F.kick(volley,'shoot',1,{y:1});
  assert(volley.flight.vz>=-12*m&&volley.lastShotKmh<125);
}
for(const team of [0,1]){
  const central=fire(team,871,0);
  F.advance(central,.08);
  assert(central.owner.gk);
  assert.equal(central.stats[1-team].saves,1);
  const parry=fire(team,871,.8);
  F.advance(parry,.08);
  assert(!parry.owner);
  assert.equal(parry.lastTouch,parry.teams[1-team][0]);
  assert.equal(parry.flight.kind,'loose');
  assert(parry.flight.vy>8*m);
  assert.equal(parry.stats[1-team].parries,1);
  const corner=fire(team,871,1);
  F.advance(corner,.6);
  assert.equal(corner.notice,'corner');assert.equal(corner.possession,team);
  assert.equal(corner.stats[1-team].saves,1);
  // A last-second shot grazes the glove, then the post, and goes in.
  const finish=fire(team,871,1.08),number=finish.lastTouch.num;
  finish.clock=29.94;
  F.advance(finish,.55);
  assert.deepEqual(finish.events.slice(-3),['parry','post','goal']);
  assert.deepEqual(finish.goals,[{team,num:number,own:false,clock:30}]);
  assert.equal(finish.stats[1-team].saves,0);
  // The entire sphere cleared the frame before rising behind it.
  const rising=fire(team,P.right-.5*m,0,2.05,25,7);
  F.advance(rising,4*dt);
  assert.equal(rising.phase,'goal');
  const block=fire(team,871,0,0,29);
  Object.assign(block.teams[1-team][4],{x:team?119:881,y:P.mid});
  F.advance(block,.025);
  assert.equal(block.stats[1-team].blocks,1);
  assert.equal(block.flight.kind,'loose');
  assert(block.flight.vx*(team?-1:1)<0);
  const teammate=fire(team,831,0);
  Object.assign(teammate.teams[team][4],{x:team?161:839,y:P.mid});
  F.advance(teammate,.035);
  assert.equal(teammate.notice,'deflect');
  assert.equal(teammate.flight.kind,'loose');
  const glance=fire(team,831,.81);
  Object.assign(glance.teams[1-team][4],{x:team?159:841,y:P.mid});
  Object.assign(glance.flight,{kind:'pass',range:120,travel:0});
  F.advance(glance,.035);
  assert.equal(glance.notice,'deflect');assert(glance.flight.vy>0);
  assert.equal(glance.stats[1-team].blocks,0);
  // Contact at 1/4 tick. Position at the end must include the rebound.
  const edge=P.right-P.postR-r;
  const post=fire(team,edge-24*m*dt/4,3.72,0,24);
  F.advance(post,dt);
  assert.equal(post.notice,'post');
  const pos=team?1000-post.ball.x:post.ball.x;
  assert(pos<edge-.09*m&&pos>edge-.11*m);
}
// Slipping, rolling and rest are dissipative. Check a split rolling step
// against a single one. No backwards creep at the instant it comes to rest.
const origin={x:0,y:0,z:0};
const launch={vx:B.groundSpeed(18*m,1.2),vy:0};
const end=B.ground(origin,launch,1.2);
near(end.x,18*m);
let ball={...origin,...launch};
for(let i=0;i<144;i++)ball=B.ground(ball,ball,dt);
near(ball.x,end.x);near(ball.vx,end.vx);
const stopped=B.ground(ball,ball,20);
near(stopped.vx,0);near(stopped.wy,0);near(B.ground(stopped,stopped,4).x,stopped.x);
let seed=8457;
function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/2147483648-1}
for(let i=0;i<3000;i++){
  const f={vx:30*m*rand(),vy:18*m*rand(),vz:-12*m*Math.abs(rand()),
    wx:110*rand(),wy:110*rand(),wz:110*rand()};
  const n=Math.hypot(f.vx,f.vy,f.vz);
  const a=energy(f);
  B.impulse(f,{nx:-f.vx/n,ny:-f.vy/n,nz:-f.vz/n},.68,.2);
  assert(energy(f)<a);
  f.vz=0;
  const next=B.ground(origin,f,.5+.5*rand());
  assert(energy(next)<=energy(f)+1e-7);
}
function run(frames){
  const s=fire(0,871,1.08);
  for(const ticks of frames)F.advance(s,ticks*dt);
  return {score:s.score,events:s.events,ball:s.ball,clock:s.clock};
}
const exact=run(Array(120).fill(1));
for(const frames of [Array(60).fill(2),Array(30).fill(4),[8,1,19,6,4,41,28,13]])
  assert.deepEqual(run(frames),exact);
console.log('✓ XI curved trajectories, finite roll, spin, energy, blocks, parries, corners, late goals and frame pacing');
