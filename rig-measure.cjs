const q=require('./rig-samples.cjs')
const batch=PlayerRig.create(),m=PitchScale.unit
const point=b=>({x:(b.x-500)/m,y:(b.z+PitchScale.ball)/m,z:(b.y-PitchScale.mid)/m})
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const f=n=>Math.round(1000*n)/1000
function measure(fr){
 batch.begin()
 const a=batch.add(fr.p,fr.t,fr.contact,fr.pose),b=point(fr.ball),s=batch.end()
 const positions={head:a.head.o,hip:a.hip}
 let ground=Infinity,base
 for(let i=0;i<s.vertexCount;i++)if(s.vertices[i*9+1]<ground){ground=s.vertices[i*9+1];base=i}
 const limbs=[]
 for(let i=0;i<2;i++){
   const arm=a.arms[i],leg=a.legs[i]
   positions['hand'+i]=arm.hand
   positions['knee'+i]=leg.knee
   positions['toe'+i]=leg.toe
   limbs.push([d(arm.shoulder,arm.elbow),d(arm.elbow,arm.wrist),d(leg.hip,leg.knee),d(leg.knee,leg.ankle)])
 }
 const glove=Math.min(...a.arms.map(o=>d(o.hand,b))),toe=Math.min(...a.legs.map(l=>d(l.toe,b)))
 const head=d(a.head.o,b)
 return {positions:structuredClone(positions),ground,base,glove,toe,head,limbs}
}
function metrics(scene,name,verbose=false){
 const frames=scene.frames.map(measure),at=scene.hit
 const maxStep=(...keys)=>{
   let m=-1,j=-1
   for(let i=1;i<frames.length;i++)for(const key of keys){
      const s=d(frames[i-1].positions[key],frames[i].positions[key])
      if(s>m){m=s;j=i}
   }
   return f(m)+'@'+j
 }
 let y=Infinity,base,index
 const limbs=[0,0,0,0]
 for(let i=0;i<frames.length;i++){
   const a=frames[i]
   if(a.ground<y){y=a.ground;base=a.base;index=i}
   for(const side of a.limbs)for(let j=0;j<4;j++)limbs[j]=Math.max(limbs[j],side[j])
   if(verbose)console.log(i,'toe',f(a.toe),'glove',f(a.glove),'head',f(a.head),'floor',f(a.ground),'hip',Object.values(a.positions.hip).map(f).join(' '),'hands',Object.values(a.positions.hand0).map(f).join(' '))
 }
 console.log(name,scene.kind||'',at,at>=0?'gap(H,G,T) '+[frames[at].head,frames[at].glove,frames[at].toe].map(f).join('/'):'','floor',f(y)+'@'+index+'#'+base,'moves',maxStep('head'),maxStep('hand0','hand1'),maxStep('toe0','toe1'),maxStep('knee0','knee1'),'maxbones',limbs.map(f).join('/'))
}
if(require.main===module){
 for(const [o,h] of [[0,0],[.5,.65],[.5,1.3],[1.6,.65],[1.65,1.8],[3,.8],[-1.65,.65],[-1.65,1.8]])metrics(q.keeper(o,h),'save '+o+' '+h)
 for(const [x,z,y] of [[.6,.12,0],[0,.94,0],[-.36,.44,1],[.42,.6,.5],[.41,.1,1.51]])metrics(q.shoot(x,z,y),'shoot '+x+' '+z+' '+y)
 metrics(q.receive(),'receive');metrics(q.run(),'run')
}
module.exports={measure,metrics,d,point}
