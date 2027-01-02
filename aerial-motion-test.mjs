// Live XI corners, contested headers and direct volleys. No DOM, network
// or GPU. Use the same projected gestures and vertices as the 3D match.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const name of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match-replay','players','player-rig','footwork','aerial-motion','five-field']){
  await import('./'+name+'.js')
}
const F=Five,g=PitchScale,m=g.unit,dt=1/120,animation=AerialMotion
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function corner({seed=0,level=0,side=-1,target,power=.55}={}){
  const s=F.make(false,level,45,Object.values(Squad.lineup(false)),Math.imul(seed+1,2654435769))
  F.start(s)
  // Let the referee award a normal corner after the last defender's touch.
  const from=s.teams[1][3]
  Object.assign(s,{owner:null,kickoffTaker:null,lastTouch:from,possession:1,
    flight:{from,kind:'shot',vx:190,vy:0,vz:0,elapsed:1,drag:0}})
  Object.assign(s.ball,{x:g.right+s.radius+g.halfLine-.1,y:g.mid+side*18*m,z:0})
  F.advance(s,.81)
  assert.equal(s.setPiece.kind,'corner')
  assert(F.kick(s,'loft',power,{},target?s.teams[0][target]:null))
  return s
}
const fallback=corner()
F.advance(fallback,1.61)
assert(!fallback.players.some(p=>p.air),'a 2D client must skip the XI animation track')
const batch=PlayerRig.create()
const noop=()=>{},mock=new Proxy({},{get:(o,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):noop})
let current
Broadcast.create=()=>({pt:({x,y})=>({x,y,k:1}),lens:{height:640},spatial:true,begin:()=>mock,
  players(s,t,source,live,gesture){
    const ball={x:(s.ball.x-500)/m,y:((s.ball.z||0)+g.ball)/m,z:(s.ball.y-g.mid)/m}
    current=s.players.map(p=>{
      if(!p.air)return
      const pose={...gesture(p),eleven:true,pixelHeight:220,watch:Math.atan2(s.ball.y-p.y,s.ball.x-p.x)}
      if(p===s.owner&&!s.flight)pose.ball=s.ball
      batch.begin()
      const b=batch.add(p,t,null,pose)
      const toes=b.legs.map(({boot:{o,u,f}})=>({x:o.x+.183*f.x-.081*u.x,
        y:o.y+.183*f.y-.081*u.y,z:o.z+.183*f.z-.081*u.z}))
      const points=[b.head.o,b.hip,...toes,...b.legs.map(l=>l.knee),...b.arms.map(a=>a.hand)].map(v=>({...v}))
      const [head]=points,d=distance(head,ball),front=b.head.f
      const gaze=((ball.x-head.x)*front.x+(ball.y-head.y)*front.y+(ball.z-head.z)*front.z)/d
      const {vertices:v,vertexCount:n}=batch.end()
      let nearest=Infinity,floor=Infinity
      for(let j=0;j<9*n;j+=9){
        nearest=Math.min(nearest,(v[j]-ball.x)**2+(v[j+1]-ball.y)**2+(v[j+2]-ball.z)**2)
        floor=Math.min(floor,v[j+1])
      }
      assert(floor>=-1e-6&&Number.isFinite(nearest),'invalid or underground mesh')
      return {points,gaze,d,gap:Math.sqrt(nearest)-g.ball/m,lift:p.air.lift,head:p.air.head}
    })
  }})
const paint=makeFiveField({},false)
const mechanics=s=>[s.clock,s.phase,s.players.indexOf(s.owner),s.ball.x,s.ball.y,s.ball.z,
  ...s.players.flatMap(p=>[p.x,p.y,p.vx,p.vy,p.kick,p.trap,p.leap?.z])]
let events=0,headers=0,leaps=0,seeks=0,worstGap=0,worstSeek=0,maxStep=0
function exercise(params){
  const s=corner(params),control=corner(params),pass=s.flight,rec=MatchReplay.recorder(s)
  const frames=[]
  let hit,actor
  const shoot=q=>{
    if(q.owner&&q.owner===q.user&&q.phase==='play'&&!q.setPiece){
      F.aim(q,'shoot',.88);F.kick(q,'shoot',.88)
    }
  }
  const step=(q,i,record)=>F.advance(q,dt,()=>{
    if(q===s){actor=s.players.indexOf(s.owner);hit=i}
    if(!params.delay)shoot(q)
  },record)
  for(let i=1;i<=400;i++){
    step(s,i,rec.tick)
    window.AerialMotion=undefined
    step(control,i)
    window.AerialMotion=animation
    if(hit&&i===hit+params.delay){shoot(s);shoot(control)}
    assert.deepEqual(mechanics(s),mechanics(control),'animation changed the match')
    if(i>90){
      paint(s,i*dt,false)
      frames[i]=current
    }
    if(s.phase!=='play'||hit&&i-hit===38)break
  }
  assert(hit&&actor>=0&&s.flight!==pass,'the corner must reach an outfield player')
  const pose=t=>frames[hit+t]?.[actor]
  const focus=pose(0)
  assert(focus&&focus.gaze>.96,'face the ball at contact')
  assert(Math.abs(focus.gap)<.025,'surface of the ball must meet the mesh')
  worstGap=Math.max(worstGap,Math.abs(focus.gap))
  if(focus.head){
    headers++
    assert(Math.abs(focus.d-(g.ball/m+.111))<.003,'forehead contact')
  }
  if(focus.lift>.02){
    leaps++
    assert(focus.points[2].y>=focus.lift-.002&&focus.points[3].y>=focus.lift-.002,'both legs must leave the turf')
  }
  if(params.delay&&!focus.head)assert(Math.abs(pose(params.delay).gap)<.03,'delayed release missed the boot')
  for(let t=-21;t<=26;t++){
    const a=pose(t-1),b=pose(t)
    if(!a||!b)continue
    const step=Math.max(...a.points.map((v,j)=>distance(v,b.points[j])))
    maxStep=Math.max(maxStep,step)
    assert(step<.23,'one tick moved a joint '+step+' m at '+t)
  }
  // Close a real recording, even when a defender blocked this delivery.
  if(s.phase!=='goal'){
    s.phase='goal';s.scorer=0;s.goals.push({team:0,num:s.players[actor].num})
  }
  rec.tick()
  const clip=rec.clips.get(0)
  const player=MatchReplay.player({dataset:{angle:'track'}},clip)
  const seek=t=>{
    const left=clip.line-hit-t
    player.draw(player.duration-(left+Math.min(left,120))*dt)
    return current[actor].points
  }
  const times=[0,-15.5,1.25,17,-7,4.75,12]
  const shots=times.map(seek)
  for(let k=0;k<focus.points.length;k++)worstSeek=Math.max(worstSeek,distance(shots[0][k],focus.points[k]))
  assert(worstSeek<.0003,'contact changed in the replay')
  for(let i=times.length;i--;){
    assert.deepEqual(seek(times[i]),shots[i],'pose must be independent of the previous seek')
    seeks++
  }
  events++
}
exercise({seed:1,power:1})
exercise({seed:1,side:1,power:.82})
exercise({seed:0,delay:11})
exercise({seed:2,target:6,power:1})
exercise({seed:2,power:.82})
exercise({seed:2,power:.15,delay:11})
exercise({seed:1,target:10,power:.45,level:2})
assert(headers>0)
console.log({events,headers,leaps,seeks,worstGap,worstSeek,maxStep})
