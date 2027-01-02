// Inspect the rendered strands at two zoom levels, independently of the
// goal camera, so a camera shift cannot count as net movement.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./soccer.js');
await import('./five-field.js');
const noop=()=>{};
let path,frames,meshes,zoom;
const ctx={
  save:noop,restore:noop,closePath:noop,fill:noop,setTransform:noop,
  beginPath(){path=[]},moveTo(x,y){path.push(x,y)},lineTo(x,y){path.push(x,y)},
  stroke(){
    if(this.strokeStyle==='#fff')frames.push(path);
    if(this.strokeStyle==='#f5faff92')meshes.push(path);
  }
};
window.Broadcast={create:()=>({
  pt:({x,y})=>({x,y,k:zoom}),players:noop,begin:()=>ctx,lens:{height:640}
})};
const draw=makeFiveField({},false);
function capture(s,reduced=false){
  frames=[];meshes=[];
  draw(s,0,reduced);
  assert.equal(meshes.length,2);
  return {frames,net:meshes[1-s.scorer],other:meshes[s.scorer]};
}
for(zoom of [1,3])for(const scorer of [0,1]){
  const s={eleven:true,phase:'goal',scorer,net:{},ball:{x:500,y:344,z:0}};
  const still=capture(s);
  for(const i of [0,4,8,12]){
    const w=s.net.waves=new Float32Array(16);
    w.set([.5,.5,0,29],i);
    const onset=capture(s);
    w[i+2]=.065;
    const peak=capture(s);
    assert.deepEqual(peak.frames,still.frames);
    assert.deepEqual(peak.other,still.other);
    assert.equal(peak.net.length,onset.net.length);
    const delta=peak.net.map((n,j)=>Math.abs(n-onset.net[j]));
    assert(delta.every(Number.isFinite)&&delta.some(n=>n>1));
    assert(delta.filter(n=>n>.1).length<delta.length/4);
    s.ball.y+=20;
    assert.deepEqual(capture(s),peak);
    assert.deepEqual(capture(s,true),still);
    w[i+2]=1.2;
    assert.deepEqual(capture(s),still);
  }
}
console.log('✓ Local net deformation on four panels, fixed posts, decay and reduced motion at either end');
