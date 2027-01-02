// Direct passes at different points in the stride. No aim command or
// queued action is sent before the exact step on which the ball leaves.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','players','player-rig','footwork','aerial-motion','ground-motion'])
  await import('./'+n+'.js')
const g=PitchScale,m=g.unit,dt=1/120,batch=PlayerRig.create()
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function inspect(s,p,t){
  batch.begin()
  const body=batch.add(p,t,null,{eleven:true,pixelHeight:210,watch:Math.atan2(s.ball.y-p.y,s.ball.x-p.x)})
  const {vertices:v,vertexCount:count}=batch.end()
  const x=(s.ball.x-500)/m,y=(s.ball.z+g.ball)/m,z=(s.ball.y-g.mid)/m
  let gap=Infinity
  for(let i=0;i<count*9;i+=9){
    assert(v[i+1]>=-.0001,'boot below turf')
    gap=Math.min(gap,(x-v[i])**2+(y-v[i+1])**2+(z-v[i+2])**2)
  }
  const feet=body.legs.map(({boot:{o,f,u}})=>({
    x:o.x+.183*f.x-.081*u.x,y:o.y+.183*f.y-.081*u.y,z:o.z+.183*f.z-.081*u.z}))
  return {feet,gap:Math.sqrt(gap)-g.ball/m}
}
let count=0,maxMove=0,maxGap=0,minOverlap=0
for(const [ticks,pace,bearing,kind] of [
   [42,1,0],[68,1,.95],[90,1,-1.07],[116,1,1.73],
   [100,.47,-.66],[152,.47,.79],[182,.47,2.35],
   [97,1,2.86],[109,1,-3.03],[130,1,2.56],
   [82,1,.72,'through'],[73,.75,-.56,'through'],[68,0,-2.64]]){
  const kid=bearing>0
  const s=Five.make(kid,1,30,Object.values(Squad.lineup(kid)),282)
  Five.start(s)
  s.kickoffTaker=null
  const p=s.user,q=s.teams[0][6]
  for(const u of s.players)if(u!==p)Object.assign(u,{x:u.team?840:160,y:130+u.slot*38})
  Five.direction(s,pace,0);s.dash=pace>.92
  for(let i=0;i<ticks;i++)Five.advance(s,dt)
  assert.equal(s.owner,p)
  assert(!s.aim)
  Object.assign(q,{x:p.x+13*m*Math.cos(bearing),y:p.y+13*m*Math.sin(bearing),vx:0,vy:0})
  const last=inspect(s,p,1),stamp=s.motionTime
  const ball=[s.ball.x,s.ball.y,s.ball.z]
  assert(Five.kick(s,kind||'pass',.5,{},q))
  assert.equal(s.motionTime,stamp)
  assert.equal(s.owner,null)
  assert.equal(s.flight.from,p)
  assert.equal(s.flight.receiver,q)
  assert.equal(p.kick,1)
  assert.deepEqual([s.ball.x,s.ball.y,s.ball.z],ball)
  const hit=inspect(s,p,1)
  const step=Math.max(...last.feet.map((v,i)=>dist(v,hit.feet[i])))
  let gap=hit.gap
  for(let i=1;i<=9;i++){
    Five.advance(s,dt)
    gap=Math.min(gap,inspect(s,p,1+i*dt).gap)
  }
  assert(step<.26,'sudden switch of feet after '+ticks+' ticks')
  assert(Math.abs(hit.gap)<.02,'missed contact after '+ticks+' ticks')
  assert(gap>-.035,'foot crossed the outgoing pass')
  maxMove=Math.max(maxMove,step)
  maxGap=Math.max(maxGap,Math.abs(hit.gap))
  minOverlap=Math.min(minOverlap,gap)
  count++
}
console.log({count,maxMove,maxGap,minOverlap})
