// Standalone world-space checks. Run with node rig-test.mjs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import samples from './rig-samples.cjs'
import measurement from './rig-measure.cjs'
const {measure,d}=measurement,{unit:m,ball:r}=PitchScale
const src=readFileSync(new URL('./player-rig.js',import.meta.url),'utf8')
for(const globals of [{},{PitchScale},{PitchScale,FootballerMotion:{}}]){
  vm.runInNewContext(src,{window:globals})
  assert.equal(globals.PlayerRig,undefined)
}
const batch=PlayerRig.create(),defaultActor={x:500,y:344,dx:1,dy:0,num:8}
const freeze=o=>{
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
    Object.freeze(o)
    for(const v of Object.values(o))freeze(v)
  }
  return o
}
const xyz=(a,b,c)=>Math.sqrt(a*a+b*b+c*c)
function inspect({vertexCount:n,indexCount:k,vertices:v,indices:t},winding=false){
  assert.ok(v instanceof Float32Array&&t instanceof Uint32Array)
  assert.ok(n>0&&n*9<=v.length&&k>0&&k<=t.length&&!(k%3))
  for(let i=0;i<9*n;i+=9){
    for(let j=0;j<9;j++)assert.ok(Number.isFinite(v[i+j]),'finite vertex')
    const normal=xyz(v[i+3],v[i+4],v[i+5])
    assert.ok(Math.abs(normal-1)<.00001,'normal is unit length')
    for(let j=6;j<9;j++)assert.ok(v[i+j]>=0&&v[i+j]<=1,'sRGB range')
    assert.ok(v[i+1]>=-.0001,'above the turf')
  }
  for(let j=0;j<k;j+=3){
    const a=t[j]*9,b=t[j+1]*9,c=t[j+2]*9
    assert.ok(Math.max(a,b,c)<n*9)
    if(!winding)continue
    const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2]
    const u=v[c]-v[a],f=v[c+1]-v[a+1],w=v[c+2]-v[a+2]
    const nx=y*w-z*f,ny=z*u-x*w,nz=x*f-y*u
    assert.ok(xyz(nx,ny,nz)>1e-8,'nondegenerate triangle')
    assert.ok((v[a+3]+v[b+3]+v[c+3])*nx+(v[a+4]+v[b+4]+v[c+4])*ny+
      (v[a+5]+v[b+5]+v[c+5])*nz>0,'counterclockwise outer face')
  }
}
batch.begin()
assert.equal(batch.end().indexCount,0)
const origin=batch.add(freeze({...defaultActor,x:500+4*m,y:344-6*m}),0)
assert.ok(d(origin.root,{x:4,y:0,z:-6})<1e-9)
assert.ok(origin.head.f.x>.98)
for(const gk of [false,true]){
  let previous=0
  for(const pixelHeight of [12,56,130,320]){
    batch.begin()
    const rig=batch.add({...defaultActor,gk},1,null,{pixelHeight})
    inspect(batch.end(),true)
    assert.ok(batch.end().indexCount>previous);previous=batch.end().indexCount
    assert.ok(rig.head.o.y>1.52&&rig.head.o.y<1.78)
  }
}
const team=Array.from({length:22},(_,i)=>freeze({
  p:{...defaultActor,x:500+(i-11)*3*m,y:344+(i%3-1)*m*10,team:i%2,num:i+1,gk:i<2,
    step:i*.32,speed:i%4*.25,vx:31,vy:0},
  pose:{pixelHeight:220,watch:.52}
}))
function fullBatch(){
  batch.begin()
  for(const {p,pose} of team)batch.add(p,3,null,pose)
  return batch.end()
}
const first=fullBatch()
inspect(first)
const v=first.vertices,i=first.indices,vc=first.vertexCount,ic=first.indexCount
assert.ok(vc>16384&&ic>65536,'exercise growth of both arrays')
const vertices=v.slice(0,vc*9),indices=i.slice(0,ic)
batch.begin();batch.add(defaultActor)
const second=fullBatch()
assert.equal(second.vertices,v);assert.equal(second.indices,i)
assert.deepEqual(vertices,second.vertices.slice(0,vc*9))
assert.deepEqual(indices,second.indices.slice(0,ic))
console.log('✓ missing hooks, pitch transform, four detail levels, CCW triangles, 22-player buffer reuse, deterministic output')
const run=samples.run(),receive=samples.receive()
for(const scene of [run,receive]){
  const frames=scene.frames.map(f=>measure(freeze(f)))
  for(const frame of frames){
    assert.ok(frame.ground>=-.0001)
    for(const [arm,fore,thigh,calf] of frame.limbs){
      assert.ok(arm>.28&&arm<.33&&fore>.24&&fore<.3)
      assert.ok(thigh>.404&&thigh<.485&&calf>.388&&calf<.465)
    }
  }
  if(scene.hit)assert.ok(frames[scene.hit].toe<r/m+.026)
}
for(const side of [-1,1])for(const kid of [false,true]){
  for(const [a,z,h,angle=0] of [[.6,.12,0],[0,.94,0],[-.36,.44,1],[-.36,.44,1.06,-side*.74],[.42,.6,.5],[.41,.1,1.51]]){
    const {frames,hit}=samples.shoot(a,z*side,h,angle,kid)
    const before=measure(frames[hit-1]),at=measure(freeze(frames[hit])),after=measure(frames[hit+1])
    const strike='toe'+(side>0?1:0),plant='toe'+(side>0?0:1)
    assert.ok(frames[hit].p.strike.side===side)
    if(h>1.22){
      assert.ok(at.head>.18&&at.head<.237)
      assert.ok(after.head>at.head+.08)
    }else{
      assert.ok(at.toe>r/m-.006&&at.toe<r/m+.023)
      assert.ok(after.toe>r/m+.085)
      assert.ok(d(at.positions[strike],after.positions[strike])>.035)
      assert.ok(d(at.positions[plant],before.positions[plant])<.006)
      assert.ok(d(at.positions[plant],after.positions[plant])<.006)
    }
    assert.deepEqual(measure(frames[hit]),at)
  }
}
for(let j=0;j<16;j++){
  const angle=j*Math.PI/8,ball={x:500,y:344,z:1.86*m}
  const p={...defaultActor,dx:Math.cos(angle),dy:Math.sin(angle),throwIn:true}
  const a=measure({p,t:0,ball,pose:{ball}})
  assert.ok(a.glove>r/m&&a.glove<r/m+.03)
  assert.ok(Math.abs(a.ground)<.0001)
}
console.log('✓ sprint and cut, first touch, mirrored shot, volley, planted foot, header and 16 throw-in directions')
let catches=0,parries=0,misses=0,maxGlove=0,maxHeadMotion=0,maxGloveMotion=0
for(const team of [0,1])for(const side of [-1,1]){
  for(const [w,h] of [[0,0],[.5,.65],[.5,1.3],[1.6,.65],[1.65,1.8],[3,.8]]){
    const scene=samples.keeper(w*side,h,team),{hit,kind}=scene
    const frames=scene.frames.map(measure)
    for(let j=0;j<frames.length;j++){
      assert.ok(frames[j].ground>=-.0001,'no sinking on a low dive')
      if(!j)continue
      const a=frames[j-1].positions,b=frames[j].positions
      for(const key of ['head','hand0','hand1','toe0','toe1','knee0','knee1']){
        const delta=d(a[key],b[key])
        assert.ok(delta<.275,key+' continuity at 120 Hz')
        if(key==='head')maxHeadMotion=Math.max(maxHeadMotion,delta)
        if(key.startsWith('hand'))maxGloveMotion=Math.max(maxGloveMotion,delta)
      }
    }
    if(hit<0){assert.equal(kind,'miss');misses++;continue}
    const impact=frames[hit]
    assert.ok(impact.glove>=r/m-.001&&impact.glove<r/m+.051)
    maxGlove=Math.max(maxGlove,impact.glove)
    if(kind==='catch'){catches++;assert.ok(frames[hit+20].glove<.17)}
    else {assert.equal(kind,'parry');parries++}
    const replay=scene.replay()
    for(const at of [hit+12,hit,hit+12]){
      const a=frames[at].positions,b=measure(replay(at)).positions
      for(const k of ['hand0','hand1','head'])assert.ok(d(a[k],b[k])<.025,'same save when scrubbing')
    }
  }
}
assert.ok(catches>=8&&parries>=4&&misses>=4)
console.log('✓ '+catches+' catches, '+parries+' parries, '+misses+' misses, landings and reverse replay seeks')
console.log({maxGlove,maxHeadMotion,maxGloveMotion})
