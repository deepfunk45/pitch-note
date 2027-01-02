// Render data only. No DOM, installed browser or match clock required.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
for(const n of ['soccer','players','player-rig','world-camera','world-shaders','pitch-geometry','match-world'])
  await import('./'+n+'.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} differs from ${b}`);
const nets=PitchGeometry.nets(),ball=PitchGeometry.ball();
for(const mesh of [nets,ball]){
  const {vertices,indices,coarse}=mesh;
  assert(coarse instanceof Uint16Array&&coarse.length<indices.length*.35);
  for(const list of [coarse,indices]){
    assert.equal(list.length%3,0);
    assert(list.every(i=>i<65536&&12*i<vertices.length));
  }
}
for(const list of [nets.indices,nets.coarse]){
  for(const side of [-1,1]){
    const panels=new Set(),rear=[],roof=[],start=side<0?0:list.length/2;
    for(const i of new Set(list.subarray(start,start+list.length/2))){
      const [x,y,z,,,,,,,u,v,id]=nets.vertices.subarray(12*i,12*i+12);
      assert(x*side>=52.49&&x*side<=54.71&&y>=0&&y<=2.501);
      panels.add(id);
      if(id===1&&v===1)rear.push([x,y,z]);
      if(id===2&&v===1)roof.push([x,y,z]);
      if(id===2&&v===0){near(x,side*52.5);near(y,2.5)}
      if(id>=3&&u===0)near(x,side*52.5);
    }
    const sort=(a,b)=>a[2]-b[2];
    assert.deepEqual(panels,new Set([1,2,3,4]));
    assert.deepEqual(rear.sort(sort),roof.sort(sort),'roof and rear share a tension line');
    near(rear[0][1],2.5);near(rear.at(-1)[1],2.5);
    assert(rear.some(p=>p[1]<2.45),'slack between the stays');
  }
}
// Record the GL draw ranges and uniforms of an actual match-world instance.
const noop=()=>{},draws=[],uniforms={},surface={style:{},addEventListener:noop,
  removeEventListener:noop,setAttribute:noop,remove:noop};
const gl=new Proxy({
  getContextAttributes:()=>({stencil:true}),isContextLost:()=>false,
  getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,name)=>name,
  get drawingBufferWidth(){return surface.width},get drawingBufferHeight(){return surface.height},
  uniform1i(name,n){uniforms[name]=n},
  drawElements(type,n,format,start){draws.push({layer:uniforms.layer,shadow:!!uniforms.shadow,n,start})}
},{get:(o,k)=>o[k]??noop});
surface.getContext=()=>gl;
const canvas={ownerDocument:{createElement:()=>surface},dataset:{},
  parentElement:{classList:{add:noop,remove:noop}},after:noop};
const world=MatchWorld.create(canvas),g=PitchScale,{rig,camera}=world;
const p=Object.freeze({x:500,y:g.mid,dx:1,dy:0,num:9,team:0});
const s={ball:{x:500,y:g.mid,z:0},phase:'play',radius:g.ball};
const draw=(height,look,width=1200)=>{
  draws.length=0;
  world.resize(width,width*.64,1.5,640);
  camera.eye.set([look,height,0]);camera.forward.set([0,-1,0]);
  camera.up.set([0,0,-1]);camera.right.set([1,0,0]);camera.lens.set([2,3.125,0,0]);
  world.render(s,1,false,null);
  return layer=>draws.filter(d=>d.layer===layer&&!d.shadow);
};
rig.begin();
rig.add(p,0,null,{pixelHeight:78});
let batch=rig.end();
assert.equal(batch.contacts,2);
const prior=batch.feet.slice(0,12);
assert(prior.every(Number.isFinite)&&prior[2]>.1&&prior[8]>.1);
rig.add({...p,x:700},0,null,{pixelHeight:78});
assert.deepEqual(rig.end().feet.slice(0,12),prior,'the next rig must not move the first feet');
let layer=draw(12,0);
assert.equal(layer(8).length,1,'all contacts share one draw');
assert.equal(layer(3).length,0,'no goal in the camera frustum');
assert.equal(layer(4)[0].n,ball.indices.length);
rig.begin();
rig.add(p,0,null,{pixelHeight:9});
assert.equal(rig.end().contacts,0);
layer=draw(220,0,640);
assert.equal(layer(8).length,0);
assert.equal(layer(3)[0].n,nets.coarse.length);
assert.equal(layer(4)[0].n,ball.coarse.length);
s.ball.z=g.unit;
for(const side of [-1,1]){
  layer=draw(12,side*53.5);
  assert.equal(layer(8).length,0,'no ground contact during a high flight');
  const [net]=layer(3);
  assert.equal(net.n,nets.indices.length/2);
  assert.equal(net.start,side<0?0:nets.indices.length,'byte offset into the packed 16-bit range');
}
world.dispose();
console.log('✓ XI net seams, near/far buffers, both goal lines, sole and ball contact shadows');
