// Height is the clearance below the ball, in the same world units as x/y.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const g=PitchScale,u=g.unit,dt=1/120,F=Five;
const near=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
function make(kid=false,level=0){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),932);
  F.start(s);return s;
}
for(const kid of [false,true]){
  // Pin an opponent in the path of two passes to the same wing. The ball
  // should pass above the defender only when the player requests a loft.
  for(const kind of ['loft','pass']){
    const s=make(kid),q=s.teams[0][8],defender=s.teams[1][6];
    const block={x:(q.x+s.ball.x)/2,y:(q.y+s.ball.y)/2,vx:0,vy:0};
    F.aim(s,kind,.6,{},q);
    const a=s.aim;assert.equal(a.receiver,q);
    assert(F.kick(s,kind,.6,{},q));
    const f=s.flight;
    assert.equal(f.kind,'pass');assert.equal(f.loft,kind==='loft');
    assert.equal(s.stats[0].lofts,kind==='loft'?1:0);
    let peak=0;
    while(s.clock<3&&s.flight){
      Object.assign(defender,block);
      F.advance(s,dt);
      peak=Math.max(peak,s.ball.z);
      assert(s.ball.z>=0&&Number.isFinite(s.ball.z));
    }
    if(kind==='loft'){
      assert.equal(s.owner,q);assert.equal(s.stats[0].completed,1);
      assert(peak>3*u);near(peak,a.peak,.002);
      near(a.duration,Math.sqrt(8*f.peak/(9.81*u)));
      near(a.x,f.x);near(a.y,f.y);near(a.drag,f.drag);
      assert(s.ball.z>0);
      F.advance(s,.25);near(s.ball.z,0);
    }else{
      assert.equal(s.owner,defender);near(peak,0);
    }
  }
  // Move the intended receiver away to let the ball bounce. Verify the
  // landing spot, time, energy loss and upward velocity on the first hop.
  const s=make(kid),q=s.teams[0][8];
  F.kick(s,'loft',.6,{},q);
  const f=s.flight,vz=f.vz;
  while(s.clock<3&&s.flight&&!f.bounces){
    Object.assign(q,{x:180,y:144});F.advance(s,dt);
  }
  assert.equal(f.bounces,1);near(f.duration,s.clock,dt);
  assert(Math.hypot(f.x-s.ball.x,f.y-s.ball.y)<.2*u);
  assert(f.vz>0&&f.vz<vz/2);assert(s.ball.z>0);
  // Wide players can cross without having to pick a distant shirt on a phone.
  for(const side of [-1,1]){
    const a=make(kid),p=a.teams[0][side<0?8:10];
    a.user=a.owner=p;
    p.x=813;p.y=g.mid+side*170;a.ball.x=p.x+4;a.ball.y=p.y;
    a.teams[0][9].x=792;
    F.aim(a,'loft',.55);
    assert.equal(a.aim.receiver.roleId,'cf');
  }
  const b=make(kid);F.aim(b,'loft',.6,{x:0,y:1});
  assert(b.aim.receiver.y>b.ball.y);
  F.aim(b,'loft',.6,{x:0,y:-1});
  assert(b.aim.receiver.y<b.ball.y);
}
for(const team of [0,1]){
  // Fire toward the goal from the same position at several heights.
  function fire(z,x=910){
    const s=make(),p=s.teams[team][9];
    s.owner=null;s.lastTouch=p;s.possession=team;
    Object.assign(s.ball,{x:team?1000-x:x,y:g.mid,z:z*u});
    s.flight={from:p,kind:'shot',vx:(team?-25:25)*u,vy:0,vz:0,elapsed:0};
    return s;
  }
  const high=fire(3);F.advance(high,.07);
  assert.equal(high.score[team],0);assert.equal(high.notice,'goalKick');
  near(high.ball.z,0);
  const inside=fire(2.17);F.advance(inside,.07);
  assert.equal(inside.score[team],1);assert.equal(inside.phase,'goal');
  assert(inside.ball.z>0&&inside.ball.z+2*inside.radius<g.goalHeight);
  F.advance(inside,1.7);near(inside.ball.z,0);
  const bar=fire(2.39);F.advance(bar,.04);
  assert.equal(bar.score[team],0);assert.equal(bar.notice,'bar');
  assert.equal(bar.flight.kind,'loose');assert(bar.flight.vx*(team?-1:1)<0);
  assert(bar.flight.vz<0);
  // An unobstructed keeper can save around head height, not above reach.
  const stop=fire(2.12,871);F.advance(stop,.08);
  assert.equal(stop.stats[1-team].saves,1);assert(stop.owner.gk);
  near(stop.owner.contact.z,stop.ball.z);assert(stop.ball.z>2*u);
  F.advance(stop,.5);near(stop.ball.z,0);
  const clear=fire(3,871);F.advance(clear,.09);
  assert(!clear.owner);assert.equal(clear.stats[1-team].saves,0);
  F.advance(clear,.2);assert.equal(clear.notice,'goalKick');
}
// A direct free kick has time to dip beyond the wall. Ordinary shots follow
// a faster, flatter arc. On both, preview and release share the same launch.
for(const free of [false,true]){
  const s=make(),d=22;
  s.ball.x=g.right-d*u;s.user.x=s.ball.x-.6*u;
  if(free)F.practice(s,'fk');
  F.aim(s,'shoot',.6);
  const {vz,drag,speed,goalZ}=s.aim;
  assert(F.kick(s,'shoot',.6));
  near(s.flight.vz,vz);near(Math.hypot(s.flight.vx,s.flight.vy),speed);
  assert(goalZ>0&&goalZ+2*g.ball<g.goalHeight);
  const t=-Math.log1p(-9.15*u*drag/speed)/drag;
  const z=t*(vz/u-4.905*t);
  assert.equal(z>1.78,free);
  if(free)assert.equal(s.flight.restart,'freeKick');
}
for(const kid of [true,false])for(const level of [0,1,2]){
  const s=make(kid,level);
  F.practice(s,'loft');
  assert(F.kick(s,'loft',.6));
  assert.equal(s.flight.receiver.roleId,'cf');
  while(s.clock<3&&s.phase==='play'&&s.flight)F.advance(s,dt);
  assert.equal(s.owner,s.teams[0][9]);
  // A first-time finish keeps the current height of an incoming cross.
  const height=s.ball.z;
  assert(F.kick(s,'shoot',.6));
  near(s.ball.z,height);
  F.advance(s,.02);assert(s.ball.z>0);
  const pk=make(kid,level);
  F.practice(pk,'pk');assert.equal(F.kick(pk,'loft',1),false);
  assert.equal(pk.stats[0].lofts,0);assert(F.kick(pk,'shoot',.6));
  assert.equal(pk.flight.restart,'penalty');
}
console.log('✓ Loft over a defender, blocked ground pass, wing crosses, bounce, shot height, free kick, keeper, bar and net');
