// The same XI camera should keep its geometry and ball contest at either
// resolution. Supply display timestamps without tying the tests to CPU speed.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['squad','soccer','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+file+'.js');
const noop=()=>{};
const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})
},{get:(target,key)=>target[key]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
window.drawStadium=window.drawMatchBall=noop;
const kit=new Map(),scale=new Map();
window.drawFootballer=(c,p,t,k,hit,pose)=>{kit.set(p.source,pose.pixelHeight);scale.set(p.source,k)};
function scene(width=1000){
  const s=Five.make(false,1,30,Object.values(Squad.lineup(false)),17);
  Five.start(s);s.clock=2;
  const canvas={clientWidth:width,clientHeight:.64*width,getContext:()=>ctx,dataset:{}};
  const cam=Broadcast.create(canvas,false,true);
  let t=1;
  function frame(dt=1/60){
    t+=dt;kit.clear();scale.clear();
    cam.begin(s,t,false,-1);
    cam.players(s,t,s.user,false,()=>({}));
  }
  return {s,canvas,cam,frame};
}
for(const [width,normal,low] of [[1000,2000,1000],[670,1500,1000],[390,1000,800]]){
  const {s,canvas,frame}=scene(width);
  for(let i=0;i<30;i++)frame(.065);
  assert.equal(canvas.width,normal,'waiting for the kick is intentionally idle');
  s.kickoffTaker=null;
  for(let i=0;i<15;i++){frame(.8);frame();frame()}
  assert.equal(canvas.width,normal,'isolated delays must not downsample');
  for(let i=0;i<17;i++)frame(1/30);
  assert.equal(canvas.width,normal);
  frame(1/30);assert.equal(canvas.width,low,'sustained slow play');
  for(let i=0;i<30;i++)frame(.6);
  assert.equal(canvas.width,low,'only downsample once');
}
{
  const {s,canvas,frame}=scene();
  s.kickoffTaker=null;
  frame();frame(.31);frame(.55);
  assert.equal(canvas.width,2000);
  s.setPiece={kind:'corner',team:0};
  for(let i=0;i<22;i++)frame(.3);
  assert.equal(canvas.width,2000,'waiting for a dead ball is excluded');
  s.setPiece=null;
  frame();frame(.18);frame(.58);
  assert.equal(canvas.width,2000,'a restart clears old stalls');
  frame(.32);
  assert.equal(canvas.width,1000,'mixed stalls must not cancel each other');
}
const {s,canvas,cam,frame}=scene();
s.kickoffTaker=null;
const [keeper,other,near,receiver,kicker,duel]=s.teams[1];
for(const [i,p] of [keeper,other,near,receiver,kicker,duel].entries())
  Object.assign(p,{x:s.ball.x+(p===near?40:90),y:s.ball.y+6*i});
s.aim={receiver};kicker.kick=.4;duel.tackle=.1;
frame();
const first=new Map(scale);
const before=cam.pt(s.ball);
assert(kit.get(other)>34);
frame(.65);frame(.65);assert.equal(canvas.width,2000);
frame();frame(.66);frame(.69);assert.equal(canvas.width,2000,'stall count must reset');
frame(.61);
assert.equal(canvas.width,1000,'three consecutive stalls trigger the fallback');
assert.deepEqual(scale,first);assert.deepEqual(cam.pt(s.ball),before);
assert.equal(kit.get(other),33);
for(const p of [keeper,s.user,near,receiver,kicker,duel])assert(kit.get(p)>34);
const place=metres=>{other.x=s.ball.x+metres*PitchScale.unit;frame()};
place(9);assert.equal(kit.get(other),33);
place(7);assert(kit.get(other)>34);
place(9);assert(kit.get(other)>34);
place(11);assert.equal(kit.get(other),33);
s.aim=null;s.flight={kind:'pass',from:s.user,receiver:other,x:other.x,y:other.y,range:90,elapsed:0};
frame();assert(kit.get(other)>34,'receiver regains full detail immediately');
s.flight=null;s.owner=other;frame();assert(kit.get(other)>34);
s.owner=s.user;frame();assert.equal(kit.get(other),33);
s.phase='goal';frame();assert(kit.get(other)>34,'goal celebration');
s.phase='replay';frame();assert(kit.get(other)>34,'replay');
s.phase='play';s.drill='corner';frame();assert(kit.get(other)>34,'drills');
console.log('✓ Slow XI rendering, isolated delays, close play, hysteresis, scale, replays and drills');
