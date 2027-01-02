// Close-up character, expression and mesh checks. No renderer or assets needed.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const name of ['soccer','players','player-rig'])await import('./'+name+'.js')
const batch=PlayerRig.create()
const actor=(num,team=0)=>({x:500,y:PitchScale.mid,num,team,dx:1,dy:0})
function inspect(p,pixelHeight=210,motionTime=1,t=1,extra={}){
  batch.begin()
  const {head:{o,r,u,f},cut}=batch.add(p,t,null,{pixelHeight,motionTime,...extra})
  const {vertices:v,vertexCount}=batch.end()
  let jaw=0,crown=0,upper=-1,lower=1,teeth=0
  for(let j=0;j<vertexCount*9;j+=9){
    const a=v[j]-o.x,b=v[j+1]-o.y,c=v[j+2]-o.z
    const x=a*r.x+b*r.y+c*r.z,y=a*u.x+b*u.y+c*u.z,z=a*f.x+b*f.y+c*f.z
    if(Math.abs(x)>.127||z<-.13||z>.13||y<-.122)continue
    if(y>crown)crown=y
    if(y>-.096&&y<-.084&&z>-.01)jaw=Math.max(jaw,Math.abs(x))
    if(Math.abs(x)<.035&&z>.095&&y<-.05&&y>-.081)teeth=Math.max(teeth,v[j+7])
    if(z>.09&&x>.014&&x<.05&&Math.abs(y)<.008&&v[j+7]>.6){
      upper=Math.max(upper,y)
      lower=Math.min(lower,y)
    }
  }
  return {jaw,crown,cut,teeth,aperture:upper-lower}
}
function frame(p,size,time,t=1){
  inspect(p,size,time,t)
  const {vertices:v,vertexCount,indices:i,indexCount}=batch.end()
  return [v.slice(0,9*vertexCount),i.slice(0,indexCount)]
}
// These shirts shared the same haircut and face in the earlier mesh.
for(const [a,b] of [[actor(9),actor(23)],[actor(22),actor(3,1)]]){
  const A=inspect(a),B=inspect(b)
  assert.equal(A.cut,B.cut)
  assert(Math.abs(A.jaw-B.jaw)+Math.abs(A.crown-B.crown)>.009)
}
const p=actor(8),neutral=inspect(p),happy=inspect(p,210,1,1,{goalAge:.81,hero:true,outcome:1,reaction:1})
assert(happy.teeth>neutral.teeth+.2)
let closed=1,wide=0,seeks=0
const replay=[]
for(let i=0;i<140;i++){
  const t=i/30,{aperture}=inspect(p,210,t)
  assert(aperture>0)
  closed=Math.min(closed,aperture)
  wide=Math.max(wide,aperture)
  if(i%12===0)replay.push([t,frame(p,210,t)])
}
assert(closed<.0012&&wide>.006)
for(const [t,expect] of replay.reverse()){
  frame(actor(32,1),120,t*2)
  assert.deepEqual(frame(p,210,t),expect)
  seeks++
}
for(const height of [32,64,122,210]){
  // Freezing animation must also freeze the eyes.
  assert.deepEqual(frame(p,height,.16,0),frame(p,height,2.72,0))
}
const shirts=[1,35,22,17,27,8,40,28,23,9,11,1,3,4,5,2,6,8,10,11,9,7]
const budgets=[[28,8460,14516],[65,16790,28172],[110,30626,50212],[205,42316,68076]]
const results=[]
for(const [pixelHeight,maxVertices,maxTriangles] of budgets){
  batch.begin()
  for(const [j,n] of shirts.entries()){
    batch.add({...actor(n,j<11?0:1),gk:j%11===0},1,null,{pixelHeight})
  }
  const {vertexCount:n,indexCount:k}=batch.end()
  assert(n<=maxVertices&&k/3<=maxTriangles)
  if(pixelHeight<86)assert(n===maxVertices&&k/3===maxTriangles)
  results.push([pixelHeight,n,k/3])
}
console.log({seeks,closed,wide,results})
