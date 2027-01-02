// Shots must stay reproducible during a held button, on release and in flight.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+name+'.js');
const F=Five,P=PitchScale,m=P.unit,mid=P.mid,dt=1/120;
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' differs from '+y);
function chance(eleven,kid,level,offset=0){
  const s=F.make(kid,level,30,eleven?Object.values(Squad.lineup(kid)):[],482);
  F.start(s);
  s.kickoffTaker=null;
  Object.assign(s.ball,{x:P.right-(eleven?16*m:215),y:mid+offset});
  Object.assign(s.user,{x:s.ball.x-(eleven?.6*m:22),y:s.ball.y});
  for(const q of s.teams[1].slice(1))q.x=400;
  return s;
}
let attempts=0;
for(const eleven of [true,false])for(const kid of [false,true])for(const level of [0,1,2]){
  const span=eleven?P.halfGoal:74;
  for(const sign of [-1,1]){
    let prev=0;
    for(const tilt of [.23,.3,.4,.5,.6,.7,.8,.9,1]){
      const s=chance(eleven,kid,level);
      F.aim(s,'shoot',.42,{y:sign*tilt});
      const off=sign*(s.aim.y-mid);
      assert(off>prev&&off<span);
      if(tilt<.25)assert(off<span*.2);
      if(tilt>=.7)assert(off>span*.67,'a diagonal should still reach the corner');
      prev=off;
    }
    const auto=chance(eleven,kid,level);
    auto.teams[1][0].y=mid+sign*span*.45;
    F.aim(auto,'shoot',0,{x:1});
    assert((auto.aim.y-mid)*sign<0,'without a lateral input aim away from the keeper');
    F.aim(auto,'shoot',0,{},null,mid);
    near(auto.aim.y,mid);
    let height=-1,speed=-1;
    for(const charge of [0,.25,.5,.75,1]){
      const s=chance(eleven,kid,level,sign*(eleven?7*m:70));
      const before={...s.ball},v={y:-sign*.68};
      F.aim(s,'shoot',charge,v);
      const a=s.aim;
      assert(a.goalZ>height&&a.speed>speed);
      height=a.goalZ;speed=a.speed;
      if(eleven&&!level&&!charge)assert(a.goalZ<.25*m&&a.speed>25*m);
      if(eleven)assert(charge===1?!a.wz:sign*a.wz>0);
      const dest=BallPhysics.sample(before,a,a.duration);
      near(dest.x,P.right);near(dest.y,a.y);near(dest.z,a.goalZ);
      assert(F.kick(s,'shoot',charge,v));
      for(const k of ['x','y','vx','vy','vz','goalZ'])near(s.flight[k],a[k]);
      for(let frame=1;frame<=12;frame++){
        F.advance(s,dt);
        const sample=BallPhysics.sample(before,a,dt*frame);
        for(const k of ['x','y','z'])near(s.ball[k],sample[k]);
      }
      attempts++;
    }
  }
}
// Opposite first touches impart opposite lateral motion. Once fully
// cushioned both finishes converge without any random error.
const touches=[-1,1].map(sign=>{
  const s=chance(true,false,1);
  const incoming={vx:0,vy:sign*12*m,vz:0};
  Object.assign(s.user,{trap:1,touchX:.6*m,touchY:0});
  BallControl.acquire(s,s.user,incoming,false);
  F.aim(s,'shoot',.5,{},null,mid);
  const y=s.aim.y;
  s.user.trap=0;
  F.aim(s,'shoot',.5,{},null,mid);
  near(s.aim.y,mid);
  return y;
});
assert(touches[0]<mid&&touches[1]>mid);
console.log('✓ Continuous placement, neutral assist, first touches and '+attempts+' predicted trajectories at all skill levels');
