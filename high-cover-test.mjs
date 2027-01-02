// During the pass the spare CB respects visible runs behind the line.
// Nothing in this decision can read the intended receiver or landing point.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
for(const kid of [false,true])for(const side of [-1,1]){
  const s=F.make(kid,1,30,Object.values(Squad.lineup(kid)),65);
  Formations.set(s,2);F.setDefense(s,1);F.start(s);
  const [a,r]=s.bySlot,p=a[5],runner=r[9];
  const x=n=>P.left+n*m;
  s.kickoffTaker=s.owner=null;s.possession=1;
  s.flight={kind:'pass',from:r[8],vx:-16*m,vy:side*6*m,elapsed:.4,through:true};
  s.challengers=[a[2],r[9]];
  Object.assign(s.ball,{x:x(54),y:P.mid+side*5*m});
  for(const q of r)q.x=x(62);
  a[2].x=x(50);a[3].x=x(44);p.x=x(43);
  const target=()=>FiveAI.target(s,p).x;
  const near=n=>assert(Math.abs(target()-x(n))<.01);
  near(40.5);
  s.flight.receiver=runner;s.flight.meet={x:x(9),y:P.mid};
  near(40.5);
  p.x=x(38);near(38); // hold position, never rush forward
  p.x=x(43);
  runner.x=x(45);runner.y=P.mid+side*6*m;runner.vx=-6*m;
  near(38.2);
  runner.vx=0;near(40.5);
  runner.x=x(29);const deep=target();assert(deep<x(34));
  runner.x=x(62);near(40.5);
  s.flight.loft=true;assert.equal(target(),deep);s.flight.loft=false;
  s.flight.vx=4*m;assert.equal(target(),deep);s.flight.vx=-16*m;
  a[2].sentOff=true;assert.equal(target(),deep);a[2].sentOff=false;
  s.marking={lanes:[],highLine:true};s.marking.lanes[5]=runner;
  const mark=target();s.flight.loft=true;assert.equal(target(),mark);
  s.flight.loft=false;s.marking=null;
  s.ball.x=x(32);const box=target();s.flight.vx=2*m;assert.equal(target(),box);
  s.ball.x=x(54);
  for(const plan of [0,2]){
    F.setDefense(s,plan);s.flight.vx=-16*m;
    const normal=target();s.flight.vx=3*m;assert.equal(target(),normal);
  }
}
console.log('✓ Spare defender holds depth, reacts to runs, respects marks, dismissals, low block and crowded box');
