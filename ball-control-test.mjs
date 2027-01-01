// Isolate foot contacts from defenders, touchlines and pass selection.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./soccer.js');
await import('./ball-control.js');
const B=BallControl,m=PitchScale.unit,dt=1/120;
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
const speed=b=>Math.hypot(b.vx,b.vy)/m;
function make(dash=false){
  const p={x:0,y:0,vx:0,vy:0,dx:1,dy:0,step:0,speed:0,team:0};
  const s={user:p,owner:p,dash,flight:null,ball:{x:.6*m,y:0,z:0}};
  B.acquire(s,p,null,true);
  return s;
}
function move(s,pace=0,angle=0){
  const p=s.user,b=s.ball;
  p.ox=p.x;p.oy=p.y;
  p.dx=Math.cos(angle);p.dy=Math.sin(angle);
  p.vx=pace*m*p.dx;p.vy=pace*m*p.dy;
  p.speed=Math.min(1,pace/7.5);
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  p.step+=Math.PI*pace*dt/(.72+1.28*p.speed);
  B.carry(s,p,dt);
  assert.equal(s.owner,p);assert.equal(s.flight,null);
  return Math.hypot(b.x-p.x,b.y-p.y)/m;
}
function run(dash){
  const s=make(dash),b=s.ball,pace=dash?8.2:5.9;
  for(let i=0;i<120;i++)near(move(s),.6);
  for(let i=1;i<=240;i++)assert(move(s,Math.min(i*6.8*dt,pace))<1.1);
  let taps=0,reach=0;
  for(let i=0;i<240;i++){
    const old=speed(b),x=b.x,vx=b.vx;
    const d=move(s,pace);
    if(speed(b)>old)taps++;
    else{
      // Coast freely between touches at 1.8 metres per second squared.
      near(old-speed(b),1.8*dt);
      near(b.x-x,(b.vx+vx)*.5*dt);
    }
    reach+=d/240;
  }
  assert(taps>=3&&taps<=8);
  // Brake, turn around and accelerate. The ball lags without disappearing
  // through the feet, or being placed instantly on the opposite side.
  for(let i=1;i<=120;i++)move(s,Math.max(0,pace-i*9.5*dt));
  for(let i=1;i<=240;i++){
    const x=b.x,y=b.y;
    const d=move(s,Math.min(i*6.8*dt,pace),Math.min(Math.PI,i*10*dt));
    assert(d>.35&&d<1.1);
    assert(Math.hypot(b.x-x,b.y-y)<13*m*dt);
  }
  assert(b.x<s.owner.x);
  for(let i=1;i<=360;i++)move(s,Math.max(0,pace-i*9.5*dt),Math.PI);
  near(speed(b),0);
  return {reach,taps};
}
const jog=run(false),sprint=run(true);
assert(sprint.reach>jog.reach+.12&&sprint.taps<jog.taps);

for(const side of [-1,1]){
  const s=make(),p=s.user,b=s.ball;
  p.touchX=b.x;p.touchY=0;p.touchZ=b.z=1.1*m;
  B.acquire(s,p,{vx:0,vy:side*19*m,vz:-6*m},false);
  near(b.z,1.1*m);assert(b.vy*side>0&&speed(b)<3);
  move(s);
  assert(b.y*side>0&&b.vz<0&&b.z>m);
  for(let i=1;i<36;i++){move(s);assert(b.z>=0)}
  near(b.z,0);near(b.vz,0);near(b.y,0);near(speed(b),0);

  p.team=side>0?0:1;p.gk=true;p.touchX=b.x=side*.3*m;
  p.touchY=b.y=.8*m;p.touchZ=b.z=2.1*m;p.contact={};
  B.acquire(s,p,{vx:-side*24*m,vy:0,vz:-m},false);
  for(let i=1;i<=54;i++){
    p.saveAge=i*dt;move(s);
    near(p.contact.x,b.x);near(p.contact.y,b.y);near(p.contact.z,b.z);
    if(i<=9)near(b.z,2.1*m);
  }
  near(b.z,0);near(b.vz,0);near(b.x,side*.6*m*18/22);
}
console.log('✓ Foot impulses, rolling drag, sprint spacing, braking, turns, airborne reception and keeper grip');
