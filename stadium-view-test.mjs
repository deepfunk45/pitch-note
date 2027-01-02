// Work in screen coordinates and trace only dynamic presentation. The
// stand must never put a pole in play, consult the game RNG or change picks.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','stadium','broadcast','players'])await import('./'+n+'.js');
const g=PitchScale,{roof,supporters}=drawStadium,noop=()=>{};
for(const x of [g.left,500,g.right]){
  assert.equal(roof.shade({x,y:g.mid}),0);
  for(const y of [g.top,g.bottom])assert(roof.shade({x,y})>.7);
  assert.equal(roof.shade({x,y:roof.north(x)}),.5);
}
let stack=[],points=[],scarves=[],inks=[],images=[];
const c=new Proxy({
  globalAlpha:1,
  save(){stack.push([this.globalAlpha,this.fillStyle])},
  restore(){[this.globalAlpha,this.fillStyle]=stack.pop()},
  translate(x,y){points.push([x,y])},
  moveTo(x,y){assert(Number.isFinite(x+y))},
  lineTo(x,y){points.push([x,y])},
  fillRect(){scarves.push(this.fillStyle)},
  fill(){inks.push([this.fillStyle,this.globalAlpha])},
  drawImage(...args){images.push(args)},
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})
},{get:(o,k)=>o[k]??noop});
function scene(t,team,age){
  points=[];scarves=[];inks=[];
  supporters(c,Broadcast.project,640,t,team,age);
  assert.equal(stack.length,0);assert.equal(c.globalAlpha,1);
  return {points,scarves,inks};
}
const initial=scene(1,null,-1);
assert(initial.points.length>0&&!initial.scarves.length);
assert.notDeepEqual(initial,scene(1.5,null,-1));
assert.deepEqual(initial,scene(1,0,.04));
const goal=scene(3,0,1.5);
assert(goal.scarves.includes('#3c92ec')&&!goal.scarves.includes('#ff8f44'));
const away=scene(3,1,1.5);
assert(away.scarves.includes('#ff8f44')&&!away.scarves.includes('#3c92ec'));
assert.deepEqual(goal,scene(3,0,1.5),'seek backwards and forwards');
points=[];
supporters(c,({x,y})=>({x:3*(x-500)+500,y:3*(y-344)+300,k:3}),600,0,0,2);
assert.equal(points.length,0,'no flags in the centre of the pitch');
globalThis.document={createElement:()=>({getContext:()=>c})};
globalThis.Path2D=class {};
c.createLinearGradient=c.createRadialGradient=()=>({addColorStop:noop});
for(const pixelHeight of [28,55]){
  function actor(y){
    inks=[];
    const p={x:500,y:300,team:0,num:9,step:0,dx:1,dy:0,source:{x:500,y}};
    drawFootballer(c,p,1,1,null,{eleven:true,pixelHeight});
    assert.equal(c.globalAlpha,1);
    return inks.find(([color])=>color==='#07192552')[1];
  }
  assert.equal(actor(344),1);
  assert(actor(g.top)<.25);
}
const canvas={clientWidth:1000,clientHeight:470,dataset:{immersive:'true'},getContext:()=>c};
const cam=Broadcast.create(canvas,false,true,true);
const s={eleven:true,phase:'goal',scorer:0,ball:{x:500,y:g.mid}};
cam.begin(s,0,true,-1); // Populate the static field and side textures once.
function reduced(t){
  points=[];images=[];scarves=[];
  cam.begin(s,t,true,t);
  assert.equal(images.length,3,'two cropped banks behind the field');
  assert.deepEqual(scarves,['#081731']); // Only the dark backdrop.
  const q=cam.pt(s.ball),p=cam.lens.inverse(q.x,q.y);
  assert(Math.hypot(p.x-500,p.y-g.mid)<1e-6);
  return points;
}
assert.deepEqual(reduced(.15),reduced(2));
assert.equal(stack.length,0);
console.log('✓ Wide stands, replay seeks, flag culling, team celebrations, roof shadows and reduced motion');
