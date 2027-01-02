import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','net-physics'])await import('./'+name+'.js');
const g=PitchScale,m=g.unit,r=g.ball,dt=1/120;
function shot(team,vx,vy=0,vz=0,z=0,y=0){
  const dir=team?-1:1;
  const net={x:(team?g.left:g.right)+dir*(r+g.halfLine),y:g.mid+y*m,z:z*m,
    vx:vx*m*dir,vy:vy*m,vz:vz*m};
  return {eleven:true,scorer:team,radius:r,net,ball:{...net,angle:0}};
}
const depth=s=>s.scorer?g.left-s.ball.x:s.ball.x-g.right;
const speed=b=>Math.hypot(b.vx,b.vy,b.vz)/m;
function run(s,steps,observe=()=>{}){
  const b=s.ball;
  const slope=.22*g.netDepth/(g.goalHeight+g.postR);
  for(let i=0;i<steps;i++){
    NetPhysics.step(s,dt);
    const back=g.netDepth-(b.z+r)*slope-r*Math.hypot(1,slope);
    assert(depth(s)>=r+g.halfLine-1e-7&&depth(s)<=back+1e-7);
    assert(Math.abs(b.y-g.mid)+r<=g.halfGoal+1e-7);
    assert(b.z>=0&&b.z+2*r<=g.goalHeight+1e-7);
    assert(Number.isFinite(b.angle)&&Number.isFinite(s.net.ripple));
    observe(b,i);
  }
}
for(const team of [0,1]){
  const dir=team?-1:1;
  // A hard finish travels freely, stretches the back and returns slowly.
  const hard=shot(team,31);
  run(hard,4,b=>{assert(dir*b.vx>30*m);assert.equal(hard.net.ripple,0)});
  assert.equal(hard.net.waves,undefined);
  let deepest=0,rebound=0,ripple=0;
  run(hard,188,b=>{
    deepest=Math.max(deepest,depth(hard));
    rebound=Math.min(rebound,dir*b.vx);
    ripple=Math.max(ripple,hard.net.ripple);
  });
  assert(deepest>1.85*m&&rebound<0&&rebound>-3*m&&ripple>0);
  const w=hard.net.waves;
  assert.equal(w.length,16);assert.equal(w[0],.5);
  assert(w[1]<.06&&w[2]>1&&w[3]>25&&w.slice(4).every(v=>v===0));
  assert(speed(hard.ball)<1e-6&&Math.abs(hard.net.ripple)<.01);
  // A slow roll may never reach the mesh.
  const slow=shot(team,1);
  run(slow,190,b=>{assert(dir*b.vx>=0);assert.equal(slow.net.ripple,0)});
  assert(speed(slow.ball)===0&&depth(slow)<.5*m);
  assert.equal(slow.net.waves,undefined);
  for(const side of [-1,1]){
    const wide=shot(team,3,side*10,0,.9,side*3.1);
    let sideHit=false;
    run(wide,330,b=>{if(b.vy*side<0&&depth(wide)<m)sideHit=true});
    assert(sideHit&&speed(wide.ball)<1e-5);
    const k=side<0?8:12,hit=wide.net.waves;
    assert(hit[k]<.4&&hit[k+1]>.3&&hit[k+1]<.5&&hit[k+3]>8);
    assert.equal(hit[side<0?15:11],0);
    run(shot(team,38,side*14,5,2.21,side*3.54),200);
  }
  // A rising ball can strike the roof before the rear. A falling ball
  // hits the grass, rebounds below its starting height, then settles.
  const roof=shot(team,5,0,10,1);
  run(roof,25);
  assert(roof.ball.vz<0&&depth(roof)<1.3*m&&roof.net.ripple>0);
  assert(roof.net.waves[7]>7&&roof.net.waves[3]===0);
  const two=shot(team,7,0,10,1);
  run(two,25);
  const origin=two.net.waves.slice(4,6);
  run(two,60);
  assert.deepEqual(two.net.waves.slice(4,6),origin);
  assert(two.net.waves[3]>0&&two.net.waves[6]>two.net.waves[2]);
  const drop=shot(team,.6,0,-2,1.7);
  let hop=false;
  run(drop,200,b=>{
    assert(b.z<1.7*m);
    if(b.vz>0)hop=true;
  });
  assert(hop&&drop.ball.z===0&&speed(drop.ball)<1e-6);
}
const legacy=shot(0,25);legacy.eleven=false;
const start={...legacy.ball};NetPhysics.step(legacy,dt);
assert.deepEqual(legacy.ball,start);
assert.equal(legacy.net.waves,undefined);
console.log('✓ XI net travel, damped rear and side impacts, roof, grass, containment and settling at both ends');
