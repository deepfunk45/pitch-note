// Wind-up, late changes of target, release and follow-through. The control
// match runs the same commands and clock with the visual layer disabled.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const key of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','players','player-rig','footwork','aerial-motion','ground-motion'])
  await import('./'+key+'.js')
const F=Five,g=PitchScale,m=g.unit,dt=1/120,rig=PlayerRig.create(),motion=GroundMotion
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const far=(a,b)=>Math.max(...a.map((v,i)=>d(v,b[i])))
const key=s=>[s.phase,s.clock,s.motionTime,s.players.indexOf(s.owner),s.score[0],s.score[1],
  s.ball.x,s.ball.y,s.ball.z,s.flight?.vx,s.flight?.vy,s.flight?.vz,s.aim?.x,s.aim?.y,
  ...s.players.flatMap(p=>[p.x,p.y,p.vx,p.vy,p.kick,p.trap,p.tackle,p.recover])]
function pose(s,p){
  rig.begin()
  const body=rig.add(p,1,null,{eleven:true,pixelHeight:215,motionTime:s.motionTime,
    ball:s.owner===p?s.ball:null,load:s.aim?.power||0,watch:Math.atan2(s.ball.y-p.y,s.ball.x-p.x)})
  const {vertices:v,vertexCount:n}=rig.end()
  const x=(s.ball.x-500)/m,y=(s.ball.z+g.ball)/m,z=(s.ball.y-g.mid)/m
  let nearest=Infinity
  for(let j=0;j<n*9;j+=9){
    assert(v[j+1]>=-.0001)
    nearest=Math.min(nearest,(v[j]-x)**2+(v[j+1]-y)**2+(v[j+2]-z)**2)
  }
  const toes=body.legs.map(({boot:{o,f,u}})=>({
    x:o.x+.183*f.x-.081*u.x,y:o.y+.183*f.y-.081*u.y,z:o.z+.183*f.z-.081*u.z}))
  return {toes,side:p.ground?.side,hands:body.arms.map(a=>({...a.hand})),gap:Math.sqrt(nearest)-g.ball/m}
}
function start(angle,range,offset,kid){
  const s=F.make(kid,1,30,Object.values(Squad.lineup(kid)),842)
  F.start(s)
  s.kickoffTaker=null
  const p=s.user
  for(const q of s.players)if(q!==p)Object.assign(q,{x:q.team?(q.gk?g.right-6:460):235,y:150+q.slot*34})
  Object.assign(p,{x:g.right-range*m,y:g.mid+offset*m,dx:Math.cos(angle),dy:Math.sin(angle)})
  Object.assign(s.ball,{x:p.x+.6*m*p.dx,y:p.y+.6*m*p.dy,z:0})
  BallControl.acquire(s,p,null,true)
  return s
}
let count=0,ticks=0,maxStep=0,maxNext=0,maxHand=0,maxGap=0,pins=0
for(const [hold,range,offset,angle,pace,before,change] of [
  [36,7,1,0,.49,52,35],[36,7,-1,0,.49,52,35],[43,8,0,0,0,27,21],
  [18,15,-5,.66,.51,41,15],[21,9,0,0,.43,37,20],[12,14,4,-.36,.55,40,6],
  [1,17,4,-.3,.57,49],[0,18,0,0,1,24],[3,13,-3,.47,.58,40],
  [32,16,0,0,0,30],[55,18,1,.12,1,57,32],[81,17,-6,.47,0,35],
  [112,13,-2,.34,.17,30,109]]){
  const a=start(angle,range,offset,count%2===1),b=start(angle,range,offset,count%2===1)
  const p=a.user
  function both(act){
    act(a)
    window.GroundMotion=undefined
    try{act(b)}finally{window.GroundMotion=motion}
    assert.deepEqual(key(a),key(b))
    ticks++
  }
  both(s=>{
    F.direction(s,pace*Math.cos(angle),pace*Math.sin(angle))
    s.dash=pace>.9
    F.advance(s,before*dt)
  })
  const cmd=(s,i,end=false)=>{
    const power=Math.min(.92,.15+i*.021),v=change==null?{}:{x:1,y:(i<change?1:-1)*(offset<0?-1:1)}
    if(end)assert(F.kick(s,'shoot',power,v))
    else{F.aim(s,'shoot',power,v);F.advance(s,dt)}
  }
  let prev=pose(a,p),foot
  for(let i=0;i<hold;i++){
    both(s=>cmd(s,i))
    const fresh=pose(a,p)
    if(i===0)foot=fresh.side
    assert.equal(fresh.side,foot,'changed the standing leg while loading')
    maxHand=Math.max(maxHand,far(prev.hands,fresh.hands))
    prev=fresh
  }
  const stamp=a.motionTime,ball=[a.ball.x,a.ball.y,a.ball.z]
  both(s=>cmd(s,hold,true))
  assert.equal(a.motionTime,stamp)
  assert.deepEqual([a.ball.x,a.ball.y,a.ball.z],ball)
  assert.equal(a.flight.from,p)
  assert.equal(a.owner,null)
  const hit=pose(a,p)
  if(hold>=10)assert.equal(hit.side,foot)
  maxStep=Math.max(maxStep,far(prev.toes,hit.toes))
  maxHand=Math.max(maxHand,far(prev.hands,hit.hands))
  maxGap=Math.max(maxGap,Math.abs(hit.gap))
  const support=hit.side>0?0:1
  let previous=hit
  for(let i=1;i<=6;i++){
    both(s=>F.advance(s,dt))
    const fresh=pose(a,p)
    if(i===1)maxNext=Math.max(maxNext,far(prev.toes,fresh.toes))
    const toe=previous.toes[support],next=fresh.toes[support]
    if(toe.y<.0085&&next.y<.0085){
      assert(Math.hypot(next.x-toe.x,next.z-toe.z)<.001,'sliding support')
      pins++
    }
    previous=fresh
  }
  count++
}
console.log({count,ticks,maxStep,maxNext,maxHand,maxGap,pins})
assert(maxStep<.251&&maxNext<.26&&maxHand<.2&&maxGap<.02&&pins>18)
