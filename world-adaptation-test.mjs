// Drive the live WebGL quality controller with presentation timestamps.
// The GL recorder renders no pixels. Slow and fast hosts run the same tests.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
for(const n of ['soccer','players','player-rig','world-camera','world-shaders','pitch-geometry','match-world'])
  await import('./'+n+'.js');

const noop=()=>{},play=Object.freeze({phase:'play',clock:2});
globalThis.devicePixelRatio=2;
function scene(auto=false){
  const gl=new Proxy({getContextAttributes:()=>({stencil:true}),isContextLost:()=>false,
    getShaderParameter:()=>true,getProgramParameter:()=>true},{get:(o,k)=>o[k]??noop});
  const surface={style:{},addEventListener:noop,removeEventListener:noop,
    setAttribute:noop,remove:noop,getContext:()=>gl};
  const canvas={ownerDocument:{createElement:()=>surface},dataset:{},
    parentElement:{classList:{add:noop,remove:noop}},after:noop};
  const world=MatchWorld.create(canvas,auto);
  world.resize(390,421,1,1080);
  let t=0,ok=true;
  world.adapt(play,t);
  return {world,surface,get ok(){return ok},get time(){return t},
    frame(gap,s=play){if(ok){t+=gap;ok=world.adapt(s,t)}},
    run(n,gap,s){for(let i=0;i<n;i++)this.frame(gap,s)}};
}

for(const hz of [29,30,60,90,120]){
  const q=scene();
  q.run(hz/2,1/hz);q.frame(.8);q.run(hz*12,1/hz);
  assert.equal(q.world.detail,0,'one interruption at '+hz+'Hz');
  assert.equal(q.surface.width,780);q.world.dispose();
}
{
  const q=scene();
  q.run(3,1/6);q.run(120,1/60);
  assert.equal(q.world.detail,0,'ignore an isolated startup burst that immediately recovers');
  q.world.dispose();
}
for(const auto of [true,false]){
  const q=scene(auto),hz=auto?20:10;
  q.run(hz*12,1/hz);
  assert.equal(q.world.detail,2);
  assert(q.ok,'no rounding down at exactly '+hz+' Hz');
  q.world.dispose();
}
for(const idle of [{kickoffTaker:{}},{setPiece:{}},{replay:{}},{drill:true},{clock:0},{phase:'goal'}]){
  const q=scene();
  q.run(2,.3);
  q.run(18,.3,{...play,...idle});q.run(2,.3);
  assert.equal(q.world.detail,0,'exclude '+Object.keys(idle)[0]);
  q.world.visible(false);q.world.visible(true);q.run(2,.3);
  assert.equal(q.world.detail,0,'switching renderer clears earlier gaps');
  q.world.dispose();
}
{
  const q=scene(true),w=q.world,p={x:513,y:364};
  const base={height:1080,zoom:2.4,point:()=>({x:530,y:580,k:2.4}),inverse:()=>({x:500,y:344,k:2.4})};
  w.camera.adjust(base,{...play,ball:p},false,false,0);
  const before=w.camera.point(p);
  q.run(8,1/15);
  assert.equal(w.detail,1,'regular low cadence gets an early first step');
  assert.equal(q.surface.width,608);
  q.run(120,1/60);
  assert.equal(w.detail,1,'sustained recovery stops the reductions');
  q.run(26,1/15);
  assert.equal(w.detail,2);
  assert.equal(q.surface.width,460);
  assert.equal(q.surface.style.width,'390px');
  assert.deepEqual(w.camera.point(p),before);
  const touch=w.camera.inverse(before.x,before.y);
  assert(Math.hypot(touch.x-p.x,touch.y-p.y)<.001);
  q.run(24,1/15);assert(!q.ok,'auto eventually leaves a slow 3D surface');
  w.dispose();
}
{
  const q=scene();
  q.run(6,.25);
  assert.equal(q.world.detail,2,'cut pixel load for a sustained 4 Hz presentation');
  q.run(90,1/15);
  assert.equal(q.world.detail,2);
  assert(q.ok,'manual 3D remains available above 10 Hz');
  q.run(24,.125);assert(!q.ok,'manual 3D escapes sustained single digit rates');
  q.world.dispose();
}
{
  const q=scene();
  q.run(10,.25);
  assert(!q.ok,'leave 3D promptly when the lowest tier is still at 4 Hz');
  q.world.dispose();
}
{
  const q=scene();
  q.run(12,.98);
  assert(!q.ok,'repeated gaps above 850 ms must not trap a very slow device');
  q.world.dispose();
}
console.log('3D rendering cadence, interruptions, fallback and touch geometry passed');
