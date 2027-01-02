// Winger deliveries from both corners of the XI. All claims still pass
// through the normal 120 Hz sweep against the attackers, posts and line.
import assert from 'node:assert/strict';
import {setup} from './keeper-cross-grid.mjs';
const P=PitchScale,m=P.unit,dt=1/120;
const near=(a,b,d=.0001)=>assert(Math.abs(a-b)<d,a+' vs '+b);
const ball={depth:3,offset:-2,power:.85,seed:1283};
const fast={depth:4.5,offset:0,power:.85,seed:1296};
const tick=(s,n)=>{for(let j=0;j<n;j++)Five.advance(s,dt)};
const decide=o=>FiveAI.target(o.s,o.g).claim;
// Altering the target and receiver after release cannot change the read.
// There is just one decision after the visual delay. A goalkeeper must
// not turn an early "stay" into a solution straight through a teammate.
for(const team of [0,1]){
  const o=setup({...ball,team});
  tick(o.s,35);
  assert(!decide(o));
  tick(o.s,2);
  const read=decide(o);
  assert(read&&read.at>1.35&&read.z<2.6);
  const clone=()=>({...o.s,flight:{...o.f}});
  const alt=clone();
  Object.assign(alt.flight,{receiver:o.atk[2],x:500,y:220,meet:{x:500,y:180}});
  assert.deepEqual(FiveAI.target(alt,o.g).claim,FiveAI.target(clone(),o.g).claim);
  for(const patch of [{noHandsFor:o.g},{loft:false},{from:o.def[4]},{bounces:1},
      {restart:'throwIn'},{restart:'kickoff'},{vy:0},{vz:-10*m}]){
    const wrong=clone();Object.assign(wrong.flight,patch);
    assert(!FiveAI.target(wrong,o.g).claim,JSON.stringify(Object.keys(patch)));
  }
  for(const patch of [{drill:true},{owner:o.cf},{setPiece:{kind:'corner'}}]){
    assert(!FiveAI.target({...clone(),...patch},o.g).claim);
  }
  const coverage=clone(),blocker=o.def[2],place={x:blocker.x,y:blocker.y};
  blocker.x=(o.g.x+read.x)*.5;blocker.y=(o.g.y+read.y)*.5;
  assert(!FiveAI.target(coverage,o.g).claim);
  Object.assign(blocker,place);
  assert(!FiveAI.target(coverage,o.g).claim);
  assert(decide(o),'different flights keep independent decisions');
}
let punches=0,holds=0;
function play(service,team,side){
  const {s,f,g,b,d,lat}=setup({...service,team,side});
  const start={x:g.x,y:g.y},initial=s.shotLog.length;
  let peak=0,hit=0,prior;
  while(s.flight===f&&hit++<300){
    prior={x:g.x,y:g.y,z:g.leap?.z||0};
    Five.advance(s,dt);
    peak=Math.max(peak,g.leap?.z||0);
    assert(Math.hypot(g.x-prior.x,g.y-prior.y)<.051*m,'teleported to landing spot');
    assert(Math.abs((g.leap?.z||0)-prior.z)<.03,'jump discontinuity');
  }
  assert(hit<300&&peak>.25&&peak<=.36);
  assert(Math.hypot(start.x-g.x,start.y-g.y)>1.5*m);
  assert(g.leap?.gloves&&b.z>2.2*m&&b.z<2.7*m);
  assert.equal(s.stats[team].saves,0);
  assert.equal(s.shotLog.length,initial);
  assert.equal(s.lastTouch,g);
  const result=[hit,d(g),lat(g),d(b),lat(b),b.z,peak];
  if(service===fast){
    punches++;
    assert.equal(s.flight?.punchedBy,g);
    assert.equal(s.flight.kind,'loose');
    assert.equal(s.owner,null);
    assert.equal(s.flight.ignore,g);
    assert(!g.parry&&g.punch);
    const q=s.flight;
    assert(q.vz>0&&q.vx*(team?-1:1)>6*m&&Math.hypot(q.vx,q.vy,q.vz)<27*m);
    result.push((team?-1:1)*q.vx,side*q.vy,q.vz);
    const depth=d(b);tick(s,28);
    assert(d(b)>depth+1);
    tick(s,30);assert(!g.punch&&!g.leap);
  }else{
    holds++;
    assert.equal(s.owner,g);
    assert(g.contact?.claim&&!g.feetOnly&&!g.parry);
    const x=g.x,y=g.y,vx=g.vx,vy=g.vy;
    tick(s,12);
    near(g.x,x+dt*vx*12);near(g.y,y+dt*vy*12);
    for(let i=0;i<50;i++){
      assert.equal(s.owner,g);
      const last=b.z;Five.advance(s,dt);
      assert(Math.abs(last-b.z)<.11*m);
    }
    assert(!g.leap&&!g.contact);near(b.z,0);
    tick(s,25);
    assert.equal(s.flight?.kind,'pass');assert.equal(s.flight.from,g);
  }
  return result;
}
for(const service of [ball,fast]){
  let base;
  for(const team of [0,1])for(const side of [-1,1]){
    const a=play(service,team,side);
    if(base)a.forEach((v,i)=>near(v,base[i]));
    else base=a;
  }
}
for(const o of [{...ball,kid:true,level:0},{...fast,level:0},{...ball,depth:11}]){
  const u=setup(o);let jump=false;
  for(let j=0;j<300&&u.s.flight===u.f;j++){
    tick(u.s,1);jump||=!!u.g.leap?.gloves;
  }
  assert(!jump&&u.s.owner!==u.g&&!u.g.punch);
}
console.log('✓ XI crosses, visual delay, obstacles, backpass, release after landing and mirrored catches and punches',
  {holds,punches});
